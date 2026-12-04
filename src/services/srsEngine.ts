import {
  createEmptyCard,
  fsrs,
  generatorParameters,
  Rating,
  State,
  type Grade,
  type RecordLogItem,
} from 'ts-fsrs';
import type { CardFacet, ExampleSentence, ReviewRating } from '../types/curriculum';
import { validateDisplayName } from '../world2d/chatModeration';
import {
  getDb,
  type BaoAccessory,
  type BaoWardrobe,
  type ProgressRecord,
  type SettingsRecord,
  type SrsCardRecord,
  type WardrobeSlot,
} from './db';
import { DEFAULT_WARDROBE, getItemJadePrice, getOwnedItemIds, getShopItem, resolveWardrobe } from './shopCatalog';
import {
  ACHIEVEMENT_BY_ID,
  TIER_REWARDS,
  buildAchievementStats,
  evaluateAchievements,
  getCurriculaSync,
  loadAllCurricula,
} from './achievements';
import * as cloudSync from './cloudSync';
import { isGuest } from './cloudSync';
import {
  getJadeBreakdown,
  getLimitedOpenCache,
  isLimitedItemOpen,
  redeemGiftWithServer,
  refreshLimitedStatus,
  validateShopPurchaseWithServer,
} from './shopApi';
import {
  checkinPassWithServer,
  claimPassRewardWithServer,
  claimVipRewardWithServer,
  spendJadeWithServer,
  spendSalonGenderChangeWithServer,
  type ServerBillingWallet,
} from './billingApi';
import {
  getCurrentSeasonId,
  getTodayYmdVn,
  PASS_XP_PER_LEVEL,
  SEASON_PASS_TIERS,
} from './seasonPass';
import { computeVipProgress, getVipXuBonusPct, VIP_TIERS } from './vip';

export type { SrsCardRecord };
export type QueueFilter = 'due' | 'weak' | 'story' | 'writing' | 'all';

const params = generatorParameters({
  request_retention: 0.9,
  maximum_interval: 365,
  enable_fuzz: true,
  learning_steps: ['1m', '10m'],
  relearning_steps: ['10m'],
});

const scheduler = fsrs(params);

const RATING_MAP: Record<ReviewRating, Grade> = {
  Again: Rating.Again,
  Hard: Rating.Hard,
  Good: Rating.Good,
  Easy: Rating.Easy,
};

export interface CreateCardInput {
  itemId: string;
  facet: CardFacet;
  hanzi: string;
  pinyin: string;
  meaningVi: string;
  example?: ExampleSentence;
  audio?: string;
  tags?: string[];
  isWeakWriting?: boolean;
}

export function cardKey(itemId: string, facet: CardFacet): string {
  return `${itemId}::${facet}`;
}

export function createOrGetCard(input: CreateCardInput, now = new Date()): SrsCardRecord {
  const iso = now.toISOString();
  return {
    key: cardKey(input.itemId, input.facet),
    itemId: input.itemId,
    facet: input.facet,
    hanzi: input.hanzi,
    pinyin: input.pinyin,
    meaningVi: input.meaningVi,
    example: input.example,
    audio: input.audio,
    tags: input.tags ?? [],
    isWeakWriting: input.isWeakWriting ?? false,
    card: createEmptyCard(now),
    createdAt: iso,
    updatedAt: iso,
  };
}

export function formatIntervalVi(due: Date, now: Date): string {
  const diffMin = Math.max(1, Math.round((due.getTime() - now.getTime()) / 60000));
  if (diffMin < 60) return `${diffMin} phút`;
  const diffHours = Math.round(diffMin / 60);
  if (diffHours < 24) return `${diffHours} giờ`;
  const diffDays = Math.round(diffHours / 24);
  if (diffDays < 30) return `${diffDays} ngày`;
  const diffMonths = Math.round(diffDays / 30);
  return `${diffMonths} tháng`;
}

export function previewIntervals(record: SrsCardRecord, now = new Date()): Record<ReviewRating, string> {
  const normalizedCard = {
    ...record.card,
    due: new Date(record.card.due),
    last_review: record.card.last_review ? new Date(record.card.last_review) : undefined,
  };
  const scheduling = scheduler.repeat(normalizedCard, now);
  return {
    Again: formatIntervalVi((scheduling[Rating.Again] as RecordLogItem).card.due, now),
    Hard: formatIntervalVi((scheduling[Rating.Hard] as RecordLogItem).card.due, now),
    Good: formatIntervalVi((scheduling[Rating.Good] as RecordLogItem).card.due, now),
    Easy: formatIntervalVi((scheduling[Rating.Easy] as RecordLogItem).card.due, now),
  };
}

export function reviewSrsCard(record: SrsCardRecord, rating: ReviewRating, now = new Date()) {
  const normalizedCard = {
    ...record.card,
    due: new Date(record.card.due),
    last_review: record.card.last_review ? new Date(record.card.last_review) : undefined,
  };
  const scheduling = scheduler.repeat(normalizedCard, now);
  const chosen = scheduling[RATING_MAP[rating]] as RecordLogItem;
  const updatedCard: SrsCardRecord = {
    ...record,
    card: chosen.card,
    lastRating: rating,
    isWeakWriting: record.facet === 'writing' ? rating === 'Again' || rating === 'Hard' : record.isWeakWriting,
    updatedAt: now.toISOString(),
  };
  return {
    updatedCard,
    log: chosen.log,
  };
}

export function isWeakCard(record: SrsCardRecord): boolean {
  return (
    record.lastRating === 'Again' ||
    record.card.lapses > 0 ||
    record.card.state === State.Relearning ||
    (record.card.difficulty > 7.2 && record.card.reps > 0)
  );
}

export function filterQueue(cards: SrsCardRecord[], filter: QueueFilter, now = new Date()): SrsCardRecord[] {
  if (filter === 'all') {
    // Ôn tập nhanh: MỌI thẻ đã học (thẻ chỉ tồn tại khi đã học bài tương ứng),
    // trộn ngẫu nhiên trên bản sao — không sort theo hạn, không đột biến gốc.
    const shuffled = [...cards];
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }
  const nowMs = now.getTime();
  return cards
    .filter((rec) => {
      const dueMs = new Date(rec.card.due).getTime();
      if (filter === 'due') return dueMs <= nowMs;
      if (filter === 'weak') return isWeakCard(rec);
      if (filter === 'story') return (rec.tags ?? []).includes('story');
      if (filter === 'writing') return rec.facet === 'writing' && (rec.isWeakWriting || dueMs <= nowMs);
      return false;
    })
    .sort((a, b) => new Date(a.card.due).getTime() - new Date(b.card.due).getTime());
}

export const BAO_ACCESSORIES: { id: BaoAccessory; label: string; reqXp: number; desc: string }[] = [
  { id: 'none', label: 'Mặc định', reqXp: 0, desc: 'Bộ lông gấu trúc nguyên bản' },
  { id: 'bamboo-hat', label: 'Nón lá', reqXp: 30, desc: 'Quà mở màn hành trình' },
  { id: 'red-scarf', label: 'Khăn đào', reqXp: 80, desc: 'Ấm áp giao tiếp mỗi ngày' },
  { id: 'tea-beret', label: 'Mũ trà xanh', reqXp: 140, desc: 'Phong cách quán trà phố cổ' },
  { id: 'star-glasses', label: 'Kính sao', reqXp: 220, desc: 'Sành điệu tập đọc & nghe' },
  { id: 'lantern-pin', label: 'Huy hiệu đèn lồng', reqXp: 340, desc: 'Rực rỡ lễ hội cuối tuần' },
  { id: 'explorer-cap', label: 'Mũ thám hiểm', reqXp: 500, desc: 'Bứt phá chặng nâng cao' },
  { id: 'crown', label: 'Vương miện', reqXp: 800, desc: 'Nhà du hành tinh thông' },
];

export const BAO_BADGES: { id: string; title: string; hint: string }[] = [
  { id: 'first-lesson', title: 'Bước chân đầu tiên', hint: 'Hoàn thành bài học đầu tiên' },
  { id: 'four-skills', title: 'Đủ 4 kỹ năng', hint: 'Hoàn thành 4 bài học' },
  { id: 'story-reader', title: 'Mọt truyện phố cổ', hint: 'Hoàn thành ít nhất 1 chương truyện dài kỳ' },
  { id: 'srs-50', title: 'Trí nhớ bền bỉ', hint: 'Ôn tập 50 lượt flashcard FSRS' },
  { id: 'stage-1-master', title: 'Chinh phục Chặng 1', hint: 'Vượt qua Kiểm tra Chặng 1' },
  { id: 'stage-2-master', title: 'Chinh phục Chặng 2', hint: 'Vượt qua Kiểm tra Chặng 2' },
  { id: 'stage-3-master', title: 'Chinh phục Chặng 3', hint: 'Vượt qua Kiểm tra Chặng 3' },
  { id: 'stage-4-master', title: 'Chinh phục Chặng 4', hint: 'Vượt qua Kiểm tra Chặng 4' },
  { id: 'streak-7', title: 'Ngọn lửa 7 ngày', hint: 'Giữ streak 7 ngày liên tiếp' },
  { id: 'streak-30', title: 'Thói quen 30 ngày', hint: 'Giữ streak 30 ngày liên tiếp' },
  { id: 'xp-100', title: 'Nhà du hành chăm chỉ', hint: 'Đạt 100 XP tích luỹ' },
  { id: 'xp-500', title: 'Cao thủ 500 XP', hint: 'Đạt 500 XP tích luỹ' },
];

export function evaluateUnlockedAccessories(xp: number): BaoAccessory[] {
  return BAO_ACCESSORIES.filter((a) => a.id !== 'none' && xp >= a.reqXp).map((a) => a.id);
}

export function evaluateBadges(opts: {
  completedLessons: string[];
  streak: number;
  xp: number;
  completedStories?: string[];
  totalReviews?: number;
}): string[] {
  const badges = new Set<string>();
  const done = new Set(opts.completedLessons);
  if (done.size >= 1) badges.add('first-lesson');
  if (done.size >= 4) badges.add('four-skills');
  if ((opts.completedStories?.length ?? 0) >= 1) badges.add('story-reader');
  if ((opts.totalReviews ?? 0) >= 50) badges.add('srs-50');
  if (done.has('stage-1-test')) badges.add('stage-1-master');
  if (done.has('stage-2-test')) badges.add('stage-2-master');
  if (done.has('stage-3-test')) badges.add('stage-3-master');
  if (done.has('stage-4-test')) badges.add('stage-4-master');
  if (opts.streak >= 7) badges.add('streak-7');
  if (opts.streak >= 30) badges.add('streak-30');
  if (opts.xp >= 100) badges.add('xp-100');
  if (opts.xp >= 500) badges.add('xp-500');
  return Array.from(badges);
}

export function createDefaultProgress(now = new Date()): ProgressRecord {
  return {
    id: 'main',
    xp: 0,
    coins: 20,
    totalCoinsEarned: 20,
    redeemedCodes: [],
    dailyXp: 0,
    dailyXpDate: todayIsoDate(now),
    streak: 0,
    bestStreak: 0,
    freezesLeft: 2,
    activeDates: [],
    frozenDates: [],
    celebratedMilestones: [],
    completedLessons: [],
    completedStories: [],
    totalReviews: 0,
    lessonProgress: {},
    storyBookmarks: {},
    unlockedAccessories: [],
    equippedAccessory: 'none',
    ownedItems: [],
    wardrobe: { ...DEFAULT_WARDROBE },
    badges: [],
    unlockedAchievements: [],
    celebratedAchievements: [],
    showcaseBadges: [],
    listeningCorrect: 0,
    writingCorrect: 0,
    speakingBest: 0,
    speakingHighCount: 0,
    xuEarnedTotal: 20,
    xuSpentTotal: 0,
    peakCoins: 20,
    comebackCount: 0,
    perfectDayCount: 0,
    perfectDayKindsDate: '',
    perfectDayKinds: [],
    perfectDayCountedDate: '',
    dailyGoalMetCount: 0,
    nightSessions: 0,
    lastNightSessionDate: '',
    earlySessions: 0,
    lastEarlySessionDate: '',
    friendCount: 0,
    skillXp: { giaoTiep: 0, doc: 0, nghe: 0, viet: 0 },
    updatedAt: now.toISOString(),
  };
}

export function getCoins(progress: ProgressRecord): number {
  return typeof progress.coins === 'number' ? progress.coins : Math.max(20, Math.round(progress.xp * 1.2));
}

export function createDefaultSettings(now = new Date()): SettingsRecord {
  return {
    id: 'user',
    learnerName: 'Bạn mới',
    dailyGoalMinutes: 10,
    pinyinMode: 'new',
    hideViShowPinyin: false,
    sfxEnabled: true,
    reducedMotion: false,
    hanziSize: 'md',
    onboarding: null,
    track: 'co-ban',
    updatedAt: now.toISOString(),
  };
}

/**
 * Kế hoạch trừ Xu khỏi ví — hàm thuần dùng CHUNG cho mọi đường
 * tiêu Xu (Tiệm mua đồ, đổi tên…): đủ tiền mới trừ, số dư sau trừ
 * tính sẵn để caller ghi thẳng vào progress.
 */
export function planCoinSpend(
  balance: number,
  amount: number
): { ok: boolean; balanceAfter: number } {
  if (balance < amount) return { ok: false, balanceAfter: balance };
  return { ok: true, balanceAfter: balance - amount };
}

/** Phí đổi tên trong Cài đặt (Xu). */
export const NAME_CHANGE_COST = 99;

export interface NameChangePlan {
  ok: boolean;
  /** Có trừ Xu hay không — chỉ true khi đổi tên thật sự diễn ra. */
  charge: boolean;
  balanceAfter: number;
  error?: string;
}

/**
 * Tính trước một lần đổi tên — hàm thuần để test: tên rỗng / trùng
 * tên cũ / thiếu Xu đều KHÔNG trừ tiền và báo lý do rõ ràng.
 */
export function planNameChange(
  currentName: string,
  newNameRaw: string,
  balance: number,
  cost: number = NAME_CHANGE_COST
): NameChangePlan {
  const newName = newNameRaw.trim();
  if (!newName) {
    return { ok: false, charge: false, balanceAfter: balance, error: 'Hãy nhập tên mới nhé.' };
  }
  const nameCheck = validateDisplayName(newName);
  if (!nameCheck.allowed) {
    return {
      ok: false,
      charge: false,
      balanceAfter: balance,
      error: nameCheck.messageVi ?? 'Tên nhân vật không hợp lệ.',
    };
  }
  if (newName === currentName.trim()) {
    return {
      ok: false,
      charge: false,
      balanceAfter: balance,
      error: 'Tên mới trùng tên hiện tại — không cần đổi đâu.',
    };
  }
  const spend = planCoinSpend(balance, cost);
  if (!spend.ok) {
    return {
      ok: false,
      charge: false,
      balanceAfter: balance,
      error: `Chưa đủ Xu (cần ${cost}, bạn đang có ${balance}). Học thêm để kiếm Xu nhé!`,
    };
  }
  return { ok: true, charge: true, balanceAfter: spend.balanceAfter };
}

/**
 * Đổi tên người học — tốn NAME_CHANGE_COST Xu, trừ qua đúng cơ
 * chế ví mà Tiệm đang dùng (planCoinSpend + ghi progress). Chỉ trừ
 * đúng 1 lần khi đổi thật; mọi trường hợp từ chối đều giữ nguyên ví
 * và tên. Tên mới lưu qua saveSettings như cơ chế tên hiện có.
 */
export async function renameLearner(
  newNameRaw: string
): Promise<{ ok: boolean; error?: string; progress: ProgressRecord; settings?: SettingsRecord }> {
  const db = await getDb();
  const [cur, settings] = await Promise.all([ensureProgress(), ensureSettings()]);
  const plan = planNameChange(settings.learnerName, newNameRaw, getCoins(cur));
  if (!plan.ok) {
    return { ok: false, error: plan.error, progress: cur };
  }
  const next: ProgressRecord = {
    ...cur,
    coins: plan.balanceAfter,
    updatedAt: new Date().toISOString(),
  };
  await db.put('progress', next);
  const nextSettings = await saveSettings({ learnerName: newNameRaw.trim() });
  return { ok: true, progress: next, settings: nextSettings };
}

/**
 * Bù các trường thành tựu V3 cho bản ghi cũ — migration an toàn: chỉ điền
 * khi trường đang thiếu (undefined), không đụng dữ liệu đã có.
 */
export function withAchievementDefaults(p: ProgressRecord): { progress: ProgressRecord; changed: boolean } {
  const next: ProgressRecord = { ...p };
  let changed = false;
  const fillNum = (key: 'listeningCorrect' | 'writingCorrect' | 'speakingBest' | 'speakingHighCount' | 'xuSpentTotal' | 'comebackCount' | 'perfectDayCount' | 'dailyGoalMetCount' | 'nightSessions' | 'earlySessions' | 'friendCount') => {
    if (typeof next[key] !== 'number') {
      next[key] = 0;
      changed = true;
    }
  };
  const fillStr = (key: 'perfectDayKindsDate' | 'perfectDayCountedDate' | 'lastNightSessionDate' | 'lastEarlySessionDate') => {
    if (typeof next[key] !== 'string') {
      next[key] = '';
      changed = true;
    }
  };
  if (!Array.isArray(next.unlockedAchievements)) { next.unlockedAchievements = []; changed = true; }
  if (!Array.isArray(next.celebratedAchievements)) { next.celebratedAchievements = []; changed = true; }
  if (!Array.isArray(next.showcaseBadges)) { next.showcaseBadges = []; changed = true; }
  if (!Array.isArray(next.perfectDayKinds)) { next.perfectDayKinds = []; changed = true; }
  fillNum('listeningCorrect');
  fillNum('writingCorrect');
  fillNum('speakingBest');
  fillNum('speakingHighCount');
  fillNum('xuSpentTotal');
  fillNum('comebackCount');
  fillNum('perfectDayCount');
  fillNum('dailyGoalMetCount');
  fillNum('nightSessions');
  fillNum('earlySessions');
  fillNum('friendCount');
  fillStr('perfectDayKindsDate');
  fillStr('perfectDayCountedDate');
  fillStr('lastNightSessionDate');
  fillStr('lastEarlySessionDate');
  if (typeof next.xuEarnedTotal !== 'number') {
    next.xuEarnedTotal = p.totalCoinsEarned ?? getCoins(p);
    changed = true;
  }
  if (typeof next.peakCoins !== 'number') {
    next.peakCoins = getCoins(p);
    changed = true;
  }
  return { progress: next, changed };
}

export async function ensureProgress(): Promise<ProgressRecord> {
  const db = await getDb();
  const existing = await db.get('progress', 'main');
  if (existing) {
    const { progress, changed } = withAchievementDefaults(existing);
    if (changed) await db.put('progress', progress);
    return progress;
  }
  const fresh = createDefaultProgress();
  await db.put('progress', fresh);
  return fresh;
}

export async function ensureSettings(): Promise<SettingsRecord> {
  const db = await getDb();
  const existing = await db.get('settings', 'user');
  if (existing) return existing;
  const fresh = createDefaultSettings();
  await db.put('settings', fresh);
  return fresh;
}

export async function saveSettings(patch: Partial<SettingsRecord>): Promise<SettingsRecord> {
  const db = await getDb();
  const cur = await ensureSettings();
  const next: SettingsRecord = {
    ...cur,
    ...patch,
    id: 'user',
    updatedAt: new Date().toISOString(),
  };
  await db.put('settings', next);
  return next;
}

export async function addCardToSrs(input: CreateCardInput): Promise<SrsCardRecord> {
  const db = await getDb();
  const key = cardKey(input.itemId, input.facet);
  const existing = await db.get('cards', key);
  if (existing) {
    const mergedTags = Array.from(new Set([...(existing.tags ?? []), ...(input.tags ?? [])]));
    const updated: SrsCardRecord = {
      ...existing,
      tags: mergedTags,
      example: existing.example ?? input.example,
      audio: existing.audio ?? input.audio,
      updatedAt: new Date().toISOString(),
    };
    await db.put('cards', updated);
    return updated;
  }
  const fresh = createOrGetCard(input);
  await db.put('cards', fresh);
  return fresh;
}

export async function getAllCards(): Promise<SrsCardRecord[]> {
  const db = await getDb();
  return db.getAll('cards');
}

export async function commitReview(record: SrsCardRecord, rating: ReviewRating, elapsedMs = 2000): Promise<SrsCardRecord> {
  const db = await getDb();
  const now = new Date();
  const { updatedCard, log } = reviewSrsCard(record, rating, now);
  const curProg = await ensureProgress();
  const nextReviews = (curProg.totalReviews ?? 0) + 1;
  const mergedBadges = Array.from(
    new Set([
      ...curProg.badges,
      ...evaluateBadges({
        completedLessons: curProg.completedLessons,
        streak: curProg.streak,
        xp: curProg.xp,
        completedStories: curProg.completedStories,
        totalReviews: nextReviews,
      }),
    ])
  );
  // Thành tựu V3: lượt ôn cũng là điểm ghi nhận — đánh giá trên bản ghi
  // sắp lưu (totalReviews đã tăng) để huy hiệu Ôn tập mở đúng lúc.
  const prospective: ProgressRecord = {
    ...curProg,
    totalReviews: nextReviews,
    badges: mergedBadges,
    updatedAt: now.toISOString(),
  };
  const applied = applyAchievements(prospective, { guest: isGuest() });
  const tx = db.transaction(['cards', 'reviewLog', 'progress'], 'readwrite');
  await tx.objectStore('cards').put(updatedCard);
  await tx.objectStore('reviewLog').add({
    key: updatedCard.key,
    facet: updatedCard.facet,
    rating,
    state: log.state,
    reviewedAt: now.toISOString(),
    elapsedMs,
  });
  await tx.objectStore('progress').put(applied.progress);
  await tx.done;
  emitAchievementsUnlocked(applied.newlyUnlocked);
  return updatedCard;
}

export function todayIsoDate(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function computeStreak(dates: string[], refDate = new Date(), frozenDates: string[] = []): number {
  const activeSet = new Set(dates);
  const frozenSet = new Set(frozenDates);
  const hasCovered = (iso: string) => activeSet.has(iso) || frozenSet.has(iso);

  const cursor = new Date(refDate);
  const todayIso = todayIsoDate(cursor);
  // If user hasn't studied today yet, start checking streak continuity from yesterday
  if (!hasCovered(todayIso)) {
    cursor.setDate(cursor.getDate() - 1);
  }

  let streak = 0;
  while (hasCovered(todayIsoDate(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function getTodayXp(progress: ProgressRecord, now = new Date()): number {
  return progress.dailyXpDate === todayIsoDate(now) ? (progress.dailyXp ?? 0) : 0;
}

export async function equipAccessory(acc: ProgressRecord['equippedAccessory']): Promise<ProgressRecord> {
  const db = await getDb();
  const cur = await ensureProgress();
  const wardrobe = resolveWardrobe(cur);
  const item = acc !== 'none' ? getShopItem(acc) : undefined;
  if (item) {
    wardrobe[item.slot] = item.id;
  } else if (acc === 'none') {
    wardrobe.hat = 'none';
  }
  const next: ProgressRecord = {
    ...cur,
    equippedAccessory: acc,
    wardrobe,
    updatedAt: new Date().toISOString(),
  };
  await db.put('progress', next);
  return next;
}

/**
 * PASS ngày hành trình: đánh dấu một loạt bài học là đã hoàn thành mà
 * KHÔNG cộng XP/Xu — dùng để khôi phục tiến độ khi bản cập nhật app
 * làm người học mất dấu những ngày đã học. Vẫn đi qua recordStudyActivity
 * (điểm ghi nhận trung tâm) với mức thưởng 0 để streak, huy hiệu và
 * lessonProgress nhất quán như khi học thật.
 */
export async function passLessons(lessonIds: string[]): Promise<ProgressRecord> {
  let progress = await ensureProgress();
  for (const id of lessonIds) {
    if (!progress.completedLessons.includes(id)) {
      progress = await recordStudyActivity({ xpEarned: 0, coinsEarned: 0, completedLessonId: id, skipAchievements: true });
    }
  }
  return progress;
}

export async function getSignedInIdToken(): Promise<string | null> {
  try {
    if (typeof cloudSync.getFirebaseIdToken !== 'function') return null;
    return await cloudSync.getFirebaseIdToken();
  } catch {
    return null;
  }
}

function appendShopReceipt(existing: string[] | undefined, receipt: string | undefined): string[] | undefined {
  if (!receipt) return existing;
  const list = existing ? existing.slice() : [];
  if (!list.includes(receipt)) list.push(receipt);
  return list.length > 200 ? list.slice(-200) : list;
}

/** Thông báo khi món LIMITED đang đóng (chưa tới đợt mở bán sự kiện). */
export const LIMITED_CLOSED_MESSAGE =
  'Món này là món giới hạn — chỉ mở bán trong sự kiện. Chờ sự kiện nhé!';

/**
 * Món limited chỉ mua được khi Worker (GET /shop/limited) báo đang mở bán.
 * Chưa có dữ liệu thì đọc 1 lần; đọc lỗi → khoá (fail-closed, khớp Worker
 * chặn cứng bằng lỗi 'limited-closed').
 */
async function ensureLimitedOpen(itemId: string): Promise<boolean> {
  if (getLimitedOpenCache() == null) {
    await refreshLimitedStatus();
  }
  return isLimitedItemOpen(itemId);
}

export async function buyShopItem(
  itemId: string
): Promise<{ ok: boolean; error?: string; progress: ProgressRecord }> {
  const db = await getDb();
  const cur = await ensureProgress();
  // Chặn cứng ở tầng xử lý: khách (chưa đăng nhập) không mua sắm được,
  // kể cả khi giao diện Tiệm bị lách qua.
  if (isGuest()) {
    return { ok: false, error: 'Bạn ơi, đăng nhập để mua sắm cho Bao nhé!', progress: cur };
  }
  const item = getShopItem(itemId);
  if (!item) return { ok: false, error: 'Không tìm thấy vật phẩm.', progress: cur };
  if (item.exclusiveSource === 'monthly-pass') {
    return {
      ok: false,
      error: 'Món này là quà độc quyền Sổ Mùa (Pass Tháng) — mở mục Sổ Mùa để nhận nhé!',
      progress: cur,
    };
  }

  const owned = getOwnedItemIds(cur);
  if (owned.has(item.id)) {
    const updated = await equipWardrobeItem(item.slot, item.id);
    return { ok: true, progress: updated };
  }

  // Món Ngọc (xe/nhà): rẽ sang đường trừ Ngọc trên sổ cái server —
  // tuyệt đối không trừ Xu thay thế, cũng không gọi validate-purchase
  // cho món Ngọc (Worker trả 'not-xu-purchasable').
  if (item.currency === 'jade') {
    return buyShopItemWithJade(item.id);
  }

  // Món LIMITED bán bằng Xu: chỉ mua được khi Worker báo đang mở bán.
  if (item.limited && !(await ensureLimitedOpen(item.id))) {
    return { ok: false, error: LIMITED_CLOSED_MESSAGE, progress: cur };
  }

  const balance = getCoins(cur);
  const spend = planCoinSpend(balance, item.price);
  if (!spend.ok) {
    return {
      ok: false,
      error: `Cần thêm ${item.price - balance} Xu nữa nhé! Học thêm 1 bài là đủ ngay!`,
      progress: cur,
    };
  }

  let receipt: string | undefined;
  let nextCoins = spend.balanceAfter;
  const idToken = await getSignedInIdToken();
  if (idToken) {
    const serverRes = await validateShopPurchaseWithServer({ idToken, itemId: item.id, balance });
    if (serverRes.mode === 'server') {
      if (!serverRes.ok && serverRes.error !== 'already-owned') {
        const msg =
          serverRes.error === 'limited-closed'
            ? LIMITED_CLOSED_MESSAGE
            : serverRes.error === 'insufficient-funds'
              ? `Cần thêm ${item.price - balance} Xu nữa nhé! Học thêm 1 bài là đủ ngay!`
              : serverRes.error === 'unauthorized'
                ? 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại nhé!'
                : 'Giao dịch chưa được máy chủ xác thực. Vui lòng thử lại nhé!';
        return { ok: false, error: msg, progress: cur };
      }
      receipt = serverRes.receipt;
      if (typeof serverRes.nextBalance === 'number' && Number.isFinite(serverRes.nextBalance)) {
        nextCoins = Math.max(0, Math.floor(serverRes.nextBalance));
      }
    }
  }

  owned.add(item.id);
  const wardrobe: BaoWardrobe = { ...resolveWardrobe(cur), [item.slot]: item.id };
  const next: ProgressRecord = {
    ...cur,
    coins: nextCoins,
    xuSpentTotal: (cur.xuSpentTotal ?? 0) + item.price,
    ownedItems: Array.from(owned),
    wardrobe,
    shopReceipts: appendShopReceipt(cur.shopReceipts, receipt),
    updatedAt: new Date().toISOString(),
  };
  await db.put('progress', next);
  return { ok: true, progress: next };
}

/** Chuẩn hoá mã quà tặng người dùng nhập (bảng mã thật chỉ nằm trên Worker, không nhúng plaintext ở client). */
export function normalizeGiftCode(raw: string): string {
  return raw.trim().toLowerCase();
}

export async function redeemGiftCode(
  rawCode: string
): Promise<{ ok: boolean; error?: string; amount?: number; jadeAmount?: number; progress: ProgressRecord }> {
  const db = await getDb();
  const cur = await ensureProgress();
  // Khách không nhận Xu từ mã quà. Kiểm tra TRƯỚC khi đối chiếu mã
  // để mã không bị "đốt" oan — đăng nhập xong dùng lại mã vẫn được.
  if (isGuest()) {
    return { ok: false, error: 'Đăng nhập để nhận Xu từ mã quà nhé!', progress: cur };
  }
  const code = normalizeGiftCode(rawCode);
  if (!code) {
    return { ok: false, error: 'Nhập mã quà tặng trước khi bấm nhận nhé.', progress: cur };
  }
  const redeemed = cur.redeemedCodes ?? [];
  if (redeemed.includes(code)) {
    return { ok: false, error: 'Mã này bạn đã dùng rồi.', progress: cur };
  }

  const idToken = await getSignedInIdToken();
  if (!idToken) {
    return {
      ok: false,
      error: 'Cần kết nối tài khoản để đổi mã quà tặng — vui lòng đăng nhập lại nhé!',
      progress: cur,
    };
  }

  const serverRes = await redeemGiftWithServer({ idToken, code });
  if (!serverRes.ok) {
    const err =
      serverRes.error === 'already-redeemed'
        ? 'Mã này bạn đã dùng rồi.'
        : serverRes.error === 'gift-rate-limit'
          ? 'Bạn đã thử quá nhiều mã trong 1 giờ — đợi một lát rồi thử lại nhé!'
          : serverRes.error === 'unauthorized'
            ? 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại nhé!'
            : serverRes.error === 'network-error' || serverRes.error === 'worker-unavailable'
              ? 'Không kết nối được máy chủ kiểm tra mã. Kiểm tra mạng rồi thử lại nhé!'
              : 'Mã chưa đúng, kiểm tra lại nhé.';
    return { ok: false, error: err, progress: cur };
  }

  const amount = typeof serverRes.rewardXu === 'number' ? serverRes.rewardXu : 0;
  const jadeAmount = typeof serverRes.rewardJade === 'number' ? serverRes.rewardJade : 0;
  const rewardItems = Array.isArray(serverRes.rewardItems) ? serverRes.rewardItems : [];
  const receipt = serverRes.receipt;

  const owned = getOwnedItemIds(cur);
  for (const itemId of rewardItems) {
    if (getShopItem(itemId)) owned.add(itemId);
  }
  const balance = getCoins(cur);
  const nextTotalEarned = (cur.totalCoinsEarned ?? balance) + amount;
  const nextJadeCoins =
    typeof serverRes.wallet?.jadeCoins === 'number' && Number.isFinite(serverRes.wallet.jadeCoins)
      ? Math.max(0, Math.floor(serverRes.wallet.jadeCoins))
      : (cur.jadeCoins ?? 0) + jadeAmount;
  const next: ProgressRecord = {
    ...cur,
    coins: balance + amount,
    totalCoinsEarned: nextTotalEarned,
    xuEarnedTotal: nextTotalEarned,
    peakCoins: Math.max(cur.peakCoins ?? 0, balance + amount),
    ownedItems: Array.from(owned),
    jadeCoins: nextJadeCoins,
    redeemedCodes: [...redeemed, code],
    shopReceipts: appendShopReceipt(cur.shopReceipts, receipt),
    updatedAt: new Date().toISOString(),
  };
  await db.put('progress', next);
  return { ok: true, amount, jadeAmount, progress: next };
}

export async function equipWardrobeItem(slot: WardrobeSlot, itemId: string): Promise<ProgressRecord> {
  const db = await getDb();
  const cur = await ensureProgress();
  const owned = getOwnedItemIds(cur);
  if (itemId !== 'none' && !owned.has(itemId)) {
    return cur;
  }
  const wardrobe: BaoWardrobe = { ...resolveWardrobe(cur), [slot]: itemId };
  const next: ProgressRecord = {
    ...cur,
    wardrobe,
    updatedAt: new Date().toISOString(),
  };
  await db.put('progress', next);
  return next;
}

export async function resetWardrobe(): Promise<ProgressRecord> {
  const db = await getDb();
  const cur = await ensureProgress();
  const next: ProgressRecord = {
    ...cur,
    equippedAccessory: 'none',
    wardrobe: { ...DEFAULT_WARDROBE },
    updatedAt: new Date().toISOString(),
  };
  await db.put('progress', next);
  return next;
}

export async function useStreakFreeze(): Promise<ProgressRecord> {
  const db = await getDb();
  const cur = await ensureProgress();
  if (cur.freezesLeft <= 0) return cur;

  const activeSet = new Set(cur.activeDates);
  const frozenList = [...(cur.frozenDates ?? [])];
  const frozenSet = new Set(frozenList);

  // Pick the most recent uncovered day (yesterday first, else walk back 1-7 days, else today) to protect streak continuity
  let targetIso = '';
  const probe = new Date();
  for (let offset = 1; offset <= 7; offset++) {
    probe.setTime(Date.now() - offset * 86400000);
    const iso = todayIsoDate(probe);
    if (!activeSet.has(iso) && !frozenSet.has(iso)) {
      targetIso = iso;
      break;
    }
  }
  if (!targetIso) {
    targetIso = todayIsoDate();
  }
  frozenSet.add(targetIso);
  const nextFrozen = Array.from(frozenSet).sort();
  const streak = computeStreak(cur.activeDates, new Date(), nextFrozen);
  const badges = Array.from(
    new Set([
      ...cur.badges,
      ...evaluateBadges({
        completedLessons: cur.completedLessons,
        streak,
        xp: cur.xp,
        completedStories: cur.completedStories,
        totalReviews: cur.totalReviews,
      }),
    ])
  );
  const next: ProgressRecord = {
    ...cur,
    freezesLeft: cur.freezesLeft - 1,
    frozenDates: nextFrozen,
    streak,
    bestStreak: Math.max(cur.bestStreak, streak),
    badges,
    updatedAt: new Date().toISOString(),
  };
  await db.put('progress', next);
  return next;
}

export async function markMilestoneCelebrated(milestone: number): Promise<void> {
  const db = await getDb();
  const cur = await ensureProgress();
  const set = new Set(cur.celebratedMilestones ?? []);
  set.add(milestone);
  await db.put('progress', { ...cur, celebratedMilestones: Array.from(set), updatedAt: new Date().toISOString() });
}

export async function setStoryBookmark(readingId: string, step = 1): Promise<void> {
  const db = await getDb();
  const cur = await ensureProgress();
  const next: ProgressRecord = {
    ...cur,
    storyBookmarks: { ...cur.storyBookmarks, [readingId]: step },
    updatedAt: new Date().toISOString(),
  };
  await db.put('progress', next);
}

// ── THÀNH TỰU V3 — engine mở khoá ────────────────────────────────────────
// srsEngine KHÔNG import tầng giao diện: khi có huy hiệu mới, nó bắn sự
// kiện window 'yubao:achievements-unlocked'; lớp toast toàn cục
// (components/AchievementToasts) lắng nghe và chỉ hiện ở điểm ngắt tự nhiên.

export const ACHIEVEMENTS_UNLOCKED_EVENT = 'yubao:achievements-unlocked';

function emitAchievementsUnlocked(ids: string[]): void {
  if (ids.length === 0) return;
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent(ACHIEVEMENTS_UNLOCKED_EVENT, { detail: { ids } }));
    }
  } catch {
    /* môi trường không có window (unit test) — bỏ qua */
  }
}

export interface AchievementApplyResult {
  progress: ProgressRecord;
  newlyUnlocked: string[];
}

/**
 * Đánh giá thành tựu trên một bản ghi SẮP ghi (chưa lưu DB): mở khoá mọi
 * huy hiệu đủ điều kiện và cộng thưởng theo tầng qua đúng đường Xu/XP hiện
 * có (coins + totalCoinsEarned + xuEarnedTotal — KHÔNG cộng dailyXp).
 * Chạy vòng lặp tới điểm cố định: thưởng XP vừa cộng có thể mở tiếp huy
 * hiệu XP, và huy hiệu vừa mở được tính vào "mở N thành tựu khác" (meta).
 * KHÁCH: bỏ qua toàn bộ — không mở khoá, không thưởng, không toast.
 */
export function applyAchievements(cur: ProgressRecord, opts: { guest: boolean }): AchievementApplyResult {
  if (opts.guest) return { progress: cur, newlyUnlocked: [] };
  const curricula = getCurriculaSync();
  const unlocked = new Set(cur.unlockedAchievements ?? []);
  const newly: string[] = [];
  let xp = cur.xp;
  let coins = getCoins(cur);
  let totalEarned = cur.totalCoinsEarned ?? coins;
  let working: ProgressRecord = {
    ...cur,
    xp,
    coins,
    totalCoinsEarned: totalEarned,
    xuEarnedTotal: totalEarned,
    peakCoins: Math.max(cur.peakCoins ?? 0, coins),
  };
  for (let round = 0; round < 12; round += 1) {
    const stats = buildAchievementStats(working, curricula, unlocked.size);
    const fresh = evaluateAchievements(stats, unlocked);
    if (fresh.length === 0) break;
    for (const a of fresh) {
      unlocked.add(a.id);
      newly.push(a.id);
      const reward = TIER_REWARDS[a.tier];
      xp += reward.xp;
      coins += reward.coins;
      totalEarned += reward.coins;
    }
    working = {
      ...working,
      xp,
      coins,
      totalCoinsEarned: totalEarned,
      xuEarnedTotal: totalEarned,
      peakCoins: Math.max(working.peakCoins ?? 0, coins),
      unlockedAchievements: Array.from(unlocked),
    };
  }
  if (newly.length === 0) return { progress: cur, newlyUnlocked: [] };
  return { progress: working, newlyUnlocked: newly };
}

/** Đánh dấu các thành tựu đã hiện toast ăn mừng (mỗi cái ăn mừng đúng 1 lần). */
export async function markAchievementsCelebrated(ids: string[]): Promise<ProgressRecord> {
  const db = await getDb();
  const cur = await ensureProgress();
  const celebrated = new Set(cur.celebratedAchievements ?? []);
  let changed = false;
  for (const id of ids) {
    if (ACHIEVEMENT_BY_ID.has(id) && !celebrated.has(id)) {
      celebrated.add(id);
      changed = true;
    }
  }
  if (!changed) return cur;
  const next: ProgressRecord = {
    ...cur,
    celebratedAchievements: Array.from(celebrated),
    updatedAt: new Date().toISOString(),
  };
  await db.put('progress', next);
  return next;
}

/**
 * Ghim showcase: tối đa 3 huy hiệu, CHỈ huy hiệu ĐÃ MỞ mới ghim được —
 * id khoá/chưa mở bị loại ở tầng xử lý này (giao diện cũng không cho chọn).
 */
export async function setShowcaseBadges(ids: string[]): Promise<ProgressRecord> {
  const db = await getDb();
  const cur = await ensureProgress();
  const unlocked = new Set(cur.unlockedAchievements ?? []);
  const clean: string[] = [];
  for (const id of ids) {
    if (unlocked.has(id) && ACHIEVEMENT_BY_ID.has(id) && !clean.includes(id)) clean.push(id);
    if (clean.length >= 3) break;
  }
  const next: ProgressRecord = { ...cur, showcaseBadges: clean, updatedAt: new Date().toISOString() };
  await db.put('progress', next);
  return next;
}

/** Ghi nhận số bạn bè hiện tại (ProfileScreen gọi sau khi nạp danh sách bạn). */
export async function noteFriendCount(count: number): Promise<ProgressRecord> {
  const cur = await ensureProgress();
  const base: ProgressRecord = { ...cur, friendCount: Math.max(0, Math.floor(count) || 0) };
  const { progress, newlyUnlocked } = applyAchievements(base, { guest: isGuest() });
  const db = await getDb();
  const next: ProgressRecord = { ...progress, updatedAt: new Date().toISOString() };
  await db.put('progress', next);
  emitAchievementsUnlocked(newlyUnlocked);
  return next;
}

/**
 * Nạp meta cả 3 tầng rồi đánh giá lại toàn bộ thành tựu — panel Thành tựu
 * và Hồ sơ gọi khi mở, để huy hiệu hành trình/tầng (cần meta) mở đúng lúc.
 */
export async function checkAchievements(): Promise<ProgressRecord> {
  await loadAllCurricula().catch(() => undefined);
  const cur = await ensureProgress();
  const { progress, newlyUnlocked } = applyAchievements(cur, { guest: isGuest() });
  if (newlyUnlocked.length === 0) return cur;
  const db = await getDb();
  const next: ProgressRecord = { ...progress, updatedAt: new Date().toISOString() };
  await db.put('progress', next);
  emitAchievementsUnlocked(newlyUnlocked);
  return next;
}

export async function recordStudyActivity(opts: {
  xpEarned: number;
  coinsEarned?: number;
  skill?: 'giaoTiep' | 'doc' | 'nghe' | 'viet' | 'all';
  completedLessonId?: string;
  completedStoryId?: string;
  lessonRatio?: number;
  /** Số câu nghe trả lời đúng trong phiên vừa học (ListeningScreen đếm). */
  listeningCorrectAdd?: number;
  /** Số chữ Hán viết xong quiz trong phiên vừa học (WritingScreen đếm, dedupe theo chữ). */
  writingCorrectAdd?: number;
  /** Bỏ qua đánh giá thành tựu (nút Pass khôi phục tiến độ — im lặng, không thưởng). */
  skipAchievements?: boolean;
}): Promise<ProgressRecord> {
  const db = await getDb();
  const [cur, settings] = await Promise.all([ensureProgress(), ensureSettings()]);
  // KHÁCH (chưa đăng nhập): việc học vẫn được ghi nhận đầy đủ (hoàn
  // thành bài, streak, ngày hoạt động) nhưng XP và Xu cộng 0 —
  // tích lũy chỉ dành cho tài khoản đã đăng nhập. Mọi màn hình cộng
  // thưởng đều đi qua hàm trung tâm này nên chỉ cần chặn tại đây.
  const guest = isGuest();
  const xpEarned = guest ? 0 : opts.xpEarned;
  const today = todayIsoDate();
  // Quay lại sau kỳ nghỉ dài: ngày học gần nhất cách hôm nay ≥ 7 ngày
  // (bộ đếm cho thành tựu "Bao tái xuất / Bao không bỏ cuộc").
  const prevLastActive = cur.activeDates.length ? cur.activeDates[cur.activeDates.length - 1] : undefined;
  let comebackCount = cur.comebackCount ?? 0;
  if (prevLastActive && prevLastActive < today) {
    const gapDays = Math.round((Date.parse(today) - Date.parse(prevLastActive)) / 86400000);
    if (gapDays >= 7) comebackCount += 1;
  }
  const dates = Array.from(new Set([...cur.activeDates, today])).sort();
  const frozenDates = cur.frozenDates ?? [];
  const streak = computeStreak(dates, new Date(), frozenDates);
  const prevDaily = cur.dailyXpDate === today ? (cur.dailyXp ?? 0) : 0;
  const nextDaily = prevDaily + xpEarned;

  // Virtual currency (Xu) calculation + VIP bonus (+5%..+40% khi học thật)
  // Làn 2 (N-028): Giảm thưởng làm lại bài cũ (5 Xu thay vì 20 Xu) + trần Xu học 600 Xu/ngày chống farm lặp Review/Listening!
  const MAX_DAILY_LEARNING_XU = 600;
  const isFirstCompletion = Boolean(opts.completedLessonId && !cur.completedLessons.includes(opts.completedLessonId));
  const rawBaseCoins = guest
    ? 0
    : typeof opts.coinsEarned === 'number'
      ? opts.coinsEarned
      : opts.completedLessonId
        ? isFirstCompletion
          ? 40
          : 5
        : Math.max(5, Math.round(xpEarned * 0.8));
  const vipBonusPct = !guest && rawBaseCoins > 0 ? getVipXuBonusPct(cur.vipExp ?? 0, getJadeBreakdown(cur).paid) : 0;
  const uncappedBaseCoins = vipBonusPct > 0 ? Math.round(rawBaseCoins * (1 + vipBonusPct / 100)) : rawBaseCoins;
  const prevDailyLearnCoins = cur.dailyLearningCoinsDate === today ? (cur.dailyLearningCoins ?? 0) : 0;
  const remainingDailyLearnCoins = Math.max(0, MAX_DAILY_LEARNING_XU - prevDailyLearnCoins);
  // Chỉ áp trần 600 Xu/ngày lên thưởng học tự nhiên / làm lại bài (không cắt khoản `coinsEarned` định sẵn từ test/sự kiện)
  const applyDailyLearnCap = typeof opts.coinsEarned !== 'number';
  const baseCoins = applyDailyLearnCap ? Math.min(uncappedBaseCoins, remainingDailyLearnCoins) : uncappedBaseCoins;
  const nextDailyLearnCoins = applyDailyLearnCap ? prevDailyLearnCoins + baseCoins : prevDailyLearnCoins;

  const goalXp = settings.dailyGoalMinutes * 4;
  let dailyGoalBonus = 0;
  let dailyGoalClaimedDate = cur.dailyGoalClaimedDate;
  let dailyGoalMetCount = cur.dailyGoalMetCount ?? 0;
  if (!guest && nextDaily >= goalXp && cur.dailyGoalClaimedDate !== today) {
    dailyGoalBonus = 40;
    dailyGoalClaimedDate = today;
    dailyGoalMetCount += 1;
  }

  const prevCoins = getCoins(cur);
  const totalAddedCoins = baseCoins + dailyGoalBonus;
  const nextCoins = prevCoins + totalAddedCoins;
  const nextTotalCoins = (cur.totalCoinsEarned ?? prevCoins) + totalAddedCoins;

  const nextXp = cur.xp + xpEarned;
  const unlocked = new Set([...cur.unlockedAccessories, ...evaluateUnlockedAccessories(nextXp)]);
  const completed = Array.from(
    new Set(opts.completedLessonId ? [...cur.completedLessons, opts.completedLessonId] : cur.completedLessons)
  );
  const completedStories = Array.from(
    new Set(opts.completedStoryId ? [...(cur.completedStories ?? []), opts.completedStoryId] : (cur.completedStories ?? []))
  );

  const badges = new Set([
    ...cur.badges,
    ...evaluateBadges({
      completedLessons: completed,
      streak,
      xp: nextXp,
      completedStories,
      totalReviews: cur.totalReviews,
    }),
  ]);

  const lessonProgress = { ...cur.lessonProgress };
  if (opts.completedLessonId) {
    lessonProgress[opts.completedLessonId] = 1;
  }

  const skillXp = { ...cur.skillXp };
  if (opts.skill === 'all') {
    const share = Math.round(xpEarned / 4);
    skillXp.giaoTiep += share;
    skillXp.doc += share;
    skillXp.nghe += share;
    skillXp.viet += share;
  } else if (opts.skill) {
    skillXp[opts.skill] += xpEarned;
  }

  const curSeason = getCurrentSeasonId(Date.now());
  const basePassXp = cur.passSeasonId === curSeason ? (cur.passXp ?? 0) : 0;

  // ── Bộ đếm thành tựu V3 ──────────────────────────────────────────────
  // Ngày hoàn hảo: gom loại bài đã học trong ngày (từ vựng/hội thoại ·
  // đọc · nghe · viết); đủ 4 loại thì tính 1 ngày hoàn hảo (1 lần/ngày).
  const KIND_BY_SKILL: Record<string, string> = { giaoTiep: 'vocab', doc: 'read', nghe: 'listen', viet: 'write' };
  const perfectDayKinds = cur.perfectDayKindsDate === today ? [...(cur.perfectDayKinds ?? [])] : [];
  const kindOfToday = opts.skill ? KIND_BY_SKILL[opts.skill] : undefined;
  if (kindOfToday && !perfectDayKinds.includes(kindOfToday)) perfectDayKinds.push(kindOfToday);
  let perfectDayCount = cur.perfectDayCount ?? 0;
  let perfectDayCountedDate = cur.perfectDayCountedDate ?? '';
  if (perfectDayKinds.length >= 4 && perfectDayCountedDate !== today) {
    perfectDayCount += 1;
    perfectDayCountedDate = today;
  }
  // Phiên học đêm (≥ 23h) / sáng sớm (< 6h) — tối đa 1 lần mỗi ngày.
  const hourNow = new Date().getHours();
  let nightSessions = cur.nightSessions ?? 0;
  let lastNightSessionDate = cur.lastNightSessionDate ?? '';
  if (hourNow >= 23 && lastNightSessionDate !== today) {
    nightSessions += 1;
    lastNightSessionDate = today;
  }
  let earlySessions = cur.earlySessions ?? 0;
  let lastEarlySessionDate = cur.lastEarlySessionDate ?? '';
  if (hourNow < 6 && lastEarlySessionDate !== today) {
    earlySessions += 1;
    lastEarlySessionDate = today;
  }

  const next: ProgressRecord = {
    ...cur,
    xp: nextXp,
    coins: nextCoins,
    totalCoinsEarned: nextTotalCoins,
    passSeasonId: curSeason,
    passXp: basePassXp + xpEarned,
    passClaimedFree: cur.passSeasonId === curSeason ? cur.passClaimedFree : [],
    passClaimedPaid: cur.passSeasonId === curSeason ? cur.passClaimedPaid : [],
    xuEarnedTotal: nextTotalCoins,
    peakCoins: Math.max(cur.peakCoins ?? 0, nextCoins),
    listeningCorrect: (cur.listeningCorrect ?? 0) + Math.max(0, Math.floor(opts.listeningCorrectAdd ?? 0)),
    writingCorrect: (cur.writingCorrect ?? 0) + Math.max(0, Math.floor(opts.writingCorrectAdd ?? 0)),
    comebackCount,
    perfectDayCount,
    perfectDayKindsDate: today,
    perfectDayKinds,
    perfectDayCountedDate,
    dailyGoalMetCount,
    nightSessions,
    lastNightSessionDate,
    earlySessions,
    lastEarlySessionDate,
    dailyXp: nextDaily,
    dailyXpDate: today,
    dailyLearningCoins: nextDailyLearnCoins,
    dailyLearningCoinsDate: today,
    dailyGoalClaimedDate,
    streak,
    bestStreak: Math.max(cur.bestStreak, streak),
    activeDates: dates,
    frozenDates,
    completedLessons: completed,
    completedStories,
    lessonProgress,
    unlockedAccessories: Array.from(unlocked),
    badges: Array.from(badges),
    skillXp,
    updatedAt: new Date().toISOString(),
  };
  // Đánh giá thành tựu V3 ở điểm trung tâm: mở khoá + cộng thưởng ngay
  // trong cùng bản ghi sắp lưu. Nút Pass (skipAchievements) khôi phục
  // tiến độ im lặng — không mở khoá/không thưởng tại đây; huy hiệu tương
  // ứng sẽ mở ở hoạt động học thật kế tiếp hoặc khi mở panel Thành tựu.
  if (opts.skipAchievements) {
    await db.put('progress', next);
    return next;
  }
  const applied = applyAchievements(next, { guest });
  await db.put('progress', applied.progress);
  emitAchievementsUnlocked(applied.newlyUnlocked);
  return applied.progress;
}

/**
 * Làn 1.4 (N-004): Hàng đợi khóa tuần tự cho mọi thao tác đọc-sửa-ghi ví Xu/Ngọc cục bộ
 * để chặn triệt để lỗi đua ghi (race spend/earn mất cập nhật hoặc chi vượt số dư).
 */
let walletMutexChain: Promise<unknown> = Promise.resolve();

function withWalletLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = walletMutexChain.then(fn, fn);
  walletMutexChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

/** Đồng bộ số dư Ngọc & trạng thái Sổ Mùa chính chủ từ Cloudflare Worker vào IndexedDB. */
export function syncWalletIntoProgress(
  wallet: ServerBillingWallet,
  seasonId = getCurrentSeasonId(),
): Promise<ProgressRecord> {
  return withWalletLock(async () => {
  const db = await getDb();
  const cur = await ensureProgress();
  const serverFree = Array.isArray(wallet.claimedFree?.[seasonId]) ? wallet.claimedFree[seasonId] : [];
  const serverPaid = Array.isArray(wallet.claimedPaid?.[seasonId]) ? wallet.claimedPaid[seasonId] : [];
  const mergedFree = Array.from(
    new Set([...(cur.passSeasonId === seasonId ? (cur.passClaimedFree ?? []) : []), ...serverFree])
  ).sort((a, b) => a - b);
  const mergedPaid = Array.from(
    new Set([...(cur.passSeasonId === seasonId ? (cur.passClaimedPaid ?? []) : []), ...serverPaid])
  ).sort((a, b) => a - b);
  const mergedCheckins = Array.from(
    new Set([...(cur.passCheckinDates ?? []), ...(wallet.checkinDates ?? [])])
  ).slice(-60);

  const mergedVipClaimed = Array.from(
    new Set([...(cur.vipClaimedLevels ?? []), ...(wallet.claimedVipLevels ?? [])])
  ).sort((a, b) => a - b);
  const nextJadeLocked = Math.max(0, Math.floor(wallet.jadeLocked ?? wallet.freeJadeCoins ?? 0));
  const nextJadePaid =
    typeof wallet.jadePaid === 'number'
      ? Math.max(0, Math.floor(wallet.jadePaid))
      : Math.max(0, Math.floor(wallet.jadeCoins ?? 0) - nextJadeLocked);
  const nextJade = nextJadePaid + nextJadeLocked;
  // Lấy sổ cái máy chủ làm nguồn sự thật cho EXP VIP & mốc VIP (chỉ tính Ngọc nạp, không tính Ngọc Khóa).
  const nextVipExp = Math.max(0, Math.floor(wallet.vipExp ?? 0));

  const next: ProgressRecord = {
    ...cur,
    jadeCoins: nextJade,
    jadePaid: nextJadePaid,
    jadeLocked: nextJadeLocked,
    vipExp: nextVipExp,
    vipClaimedLevels: mergedVipClaimed,
    studyPassUntil: wallet.studyPassUntil ?? cur.studyPassUntil,
    passSeasonId: seasonId,
    passClaimedFree: mergedFree,
    passClaimedPaid: mergedPaid,
    passCheckinDates: mergedCheckins,
    updatedAt: new Date().toISOString(),
  };
  await db.put('progress', next);
  return next;
  });
}

/**
 * Mua bằng Ngọc (trừ trực tiếp từ sổ cái server — không cho trừ cục bộ giả).
 * Hai dùng: (1) món Ngọc CHÍNH THỨC (xe/nhà, currency 'jade', giá trong
 * catalog) và (2) mở nhanh món Xu có giá Ngọc trong JADE_QUICK_PRICES.
 */
export async function buyShopItemWithJade(
  itemId: string,
): Promise<{ ok: boolean; error?: string; progress: ProgressRecord }> {
  const db = await getDb();
  const cur = await ensureProgress();
  if (isGuest()) {
    return { ok: false, error: 'Bạn ơi, đăng nhập để dùng Ngọc nhé!', progress: cur };
  }
  const item = getShopItem(itemId);
  if (!item) return { ok: false, error: 'Không tìm thấy vật phẩm.', progress: cur };
  // Món Ngọc chính thức: giá nằm ngay trong catalog. Món Xu: giá mở nhanh.
  // Cả hai phải khớp JADE_SHOP_PRICES phía Worker từng số.
  const jadeCost = item.currency === 'jade' ? item.price : getItemJadePrice(item.id);
  if (!jadeCost) return { ok: false, error: 'Vật phẩm này không hỗ trợ mở bằng Ngọc.', progress: cur };

  const owned = getOwnedItemIds(cur);
  if (owned.has(item.id)) {
    const updated = await equipWardrobeItem(item.slot, item.id);
    return { ok: true, progress: updated };
  }

  // Món LIMITED: khoá cứng ngoài đợt sự kiện, kể cả đường Ngọc.
  if (item.limited && !(await ensureLimitedOpen(item.id))) {
    return { ok: false, error: LIMITED_CLOSED_MESSAGE, progress: cur };
  }

  const idToken = await getSignedInIdToken();
  if (!idToken) {
    return { ok: false, error: 'Cần kết nối tài khoản để xác thực Ngọc trên máy chủ.', progress: cur };
  }

  const res = await spendJadeWithServer(idToken, item.id);
  if (!res.ok && res.error !== 'already-owned') {
    const err =
      res.error === 'limited-closed'
        ? LIMITED_CLOSED_MESSAGE
        : res.error === 'paid-jade-required'
          ? `Món này chỉ mua bằng Ngọc nạp (${jadeCost} Ngọc), không dùng Ngọc Khóa được nhé!`
          : res.error === 'insufficient-jade'
            ? item.currency === 'jade'
              ? `Cần ${jadeCost} Ngọc để mua món này — nạp thêm Ngọc ở mục Sổ Mùa nhé!`
              : `Cần ${jadeCost} Ngọc để mở nhanh món này — bạn có thể nạp ở mục Sổ Mùa hoặc tích Xu miễn phí nhé!`
            : res.error === 'unauthorized'
              ? 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại nhé!'
              : 'Chưa kết nối được sổ cái Ngọc trên máy chủ. Vui lòng thử lại sau!';
    return { ok: false, error: err, progress: cur };
  }

  owned.add(item.id);
  const wardrobe: BaoWardrobe = { ...resolveWardrobe(cur), [item.slot]: item.id };
  const nextJadeTotal = typeof res.jadeCoins === 'number' ? res.jadeCoins : Math.max(0, (cur.jadeCoins ?? 0) - jadeCost);
  const nextJadePaid = typeof res.jadePaid === 'number' ? res.jadePaid : cur.jadePaid;
  const nextJadeLocked = typeof res.jadeLocked === 'number' ? res.jadeLocked : cur.jadeLocked;
  const next: ProgressRecord = {
    ...cur,
    jadeCoins: nextJadeTotal,
    ...(typeof nextJadePaid === 'number' ? { jadePaid: nextJadePaid } : {}),
    ...(typeof nextJadeLocked === 'number' ? { jadeLocked: nextJadeLocked } : {}),
    ownedItems: Array.from(owned),
    wardrobe,
    shopReceipts: appendShopReceipt(cur.shopReceipts, res.receipt),
    updatedAt: new Date().toISOString(),
  };
  await db.put('progress', next);
  return { ok: true, progress: next };
}

/** Nhận quà 1 mốc Sổ Mùa (hàng Miễn phí hoặc hàng Pass Tháng). */
export async function claimSeasonPassTier(
  level: number,
  track: 'free' | 'paid',
  serverBonusXp = 0,
): Promise<{
  ok: boolean;
  error?: string;
  rewardText?: string;
  progress: ProgressRecord;
}> {
  const db = await getDb();
  const cur = await ensureProgress();
  if (isGuest()) {
    return { ok: false, error: 'Đăng nhập để nhận quà Sổ Mùa nhé!', progress: cur };
  }
  const seasonId = getCurrentSeasonId();
  const tier = SEASON_PASS_TIERS.find((t) => t.level === level);
  if (!tier) return { ok: false, error: 'Không tìm thấy mốc quà này.', progress: cur };

  const passXp = (cur.passSeasonId === seasonId ? (cur.passXp ?? 0) : 0) + serverBonusXp;
  if (passXp < level * PASS_XP_PER_LEVEL) {
    return { ok: false, error: `Cần đạt cấp ${level} (${level * PASS_XP_PER_LEVEL} XP mùa) để mở mốc này!`, progress: cur };
  }

  const claimedList =
    cur.passSeasonId === seasonId
      ? (track === 'paid' ? (cur.passClaimedPaid ?? []) : (cur.passClaimedFree ?? []))
      : [];
  if (claimedList.includes(level)) {
    return { ok: false, error: 'Bạn đã nhận mốc quà này rồi!', progress: cur };
  }

  const reward = track === 'paid' ? tier.paid : tier.free;
  const idToken = await getSignedInIdToken();

  let rewardXu = reward.xu ?? 0;
  let rewardJade = reward.jade ?? 0;
  let rewardFreezes = reward.freezes ?? 0;
  let rewardItemId: string | null = reward.itemId ?? null;
  let nextJade = cur.jadeCoins ?? 0;
  let receipt: string | undefined;
  let serverBacked = false;

  if (!idToken) {
    return { ok: false, error: 'Cần kết nối tài khoản để nhận quà Sổ Mùa nhé!', progress: cur };
  }

  // Đẩy tiến độ passXp mới nhất lên Firestore trước khi Worker kiểm tra hồ sơ server.
  if (typeof cloudSync.syncNow === 'function') {
    await cloudSync.syncNow().catch(() => {});
  }

  const serverRes = await claimPassRewardWithServer({
    idToken,
    seasonId,
    level,
    track,
  });
  if (!serverRes.ok) {
    const msg =
      serverRes.error === 'pass-required'
        ? 'Mốc này thuộc hàng Pass Tháng — mở khóa Pass Tháng để nhận nhé!'
        : serverRes.error === 'already-claimed'
          ? 'Bạn đã nhận mốc quà này rồi!'
          : serverRes.error === 'server-xp-not-found'
            ? 'Tiến độ học chưa đồng bộ lên mây — bấm "Đồng bộ ngay" trong Hồ sơ rồi thử lại nhé!'
            : serverRes.error === 'level-not-reached'
              ? 'XP Mùa trên máy chủ chưa đủ mốc này — đồng bộ lại tiến độ rồi thử nhé!'
              : serverRes.error === 'server-xp-unavailable' || serverRes.error === 'network-error'
                ? 'Không kiểm tra được tiến độ trên máy chủ lúc này. Kiểm tra mạng rồi thử lại nhé!'
                : 'Chưa xác thực được nhận quà trên máy chủ.';
    return { ok: false, error: msg, progress: cur };
  }
  serverBacked = true;
  rewardXu = serverRes.rewardXu ?? rewardXu;
  rewardJade = serverRes.rewardJade ?? rewardJade;
  rewardFreezes = serverRes.rewardFreezes ?? rewardFreezes;
  rewardItemId = serverRes.rewardItemId ?? rewardItemId;
  if (serverRes.wallet) nextJade = serverRes.wallet.jadeCoins;
  receipt = serverRes.receipt;

  const owned = getOwnedItemIds(cur);
  const wardrobe = resolveWardrobe(cur);
  if (rewardItemId) {
    owned.add(rewardItemId);
    const spec = getShopItem(rewardItemId);
    if (spec) wardrobe[spec.slot] = rewardItemId;
  }

  const nextFree =
    track === 'free'
      ? Array.from(new Set([...claimedList, level])).sort((a, b) => a - b)
      : (cur.passSeasonId === seasonId ? (cur.passClaimedFree ?? []) : []);
  const nextPaid =
    track === 'paid'
      ? Array.from(new Set([...claimedList, level])).sort((a, b) => a - b)
      : (cur.passSeasonId === seasonId ? (cur.passClaimedPaid ?? []) : []);

  const balance = getCoins(cur);
  const nextCoins = balance + rewardXu;
  const nextTotalEarned = (cur.totalCoinsEarned ?? balance) + rewardXu;
  const prospective: ProgressRecord = {
    ...cur,
    coins: nextCoins,
    totalCoinsEarned: nextTotalEarned,
    xuEarnedTotal: nextTotalEarned,
    peakCoins: Math.max(cur.peakCoins ?? 0, nextCoins),
    jadeCoins: serverBacked ? nextJade : (cur.jadeCoins ?? 0) + rewardJade,
    freezesLeft: cur.freezesLeft + rewardFreezes,
    ownedItems: Array.from(owned),
    wardrobe,
    passSeasonId: seasonId,
    passClaimedFree: nextFree,
    passClaimedPaid: nextPaid,
    shopReceipts: appendShopReceipt(cur.shopReceipts, receipt),
    updatedAt: new Date().toISOString(),
  };
  const applied = applyAchievements(prospective, { guest: false });
  await db.put('progress', applied.progress);
  emitAchievementsUnlocked(applied.newlyUnlocked);

  const parts: string[] = [];
  if (rewardXu > 0) parts.push(`+${rewardXu} Xu`);
  if (rewardJade > 0) parts.push(`+${rewardJade} Ngọc`);
  if (rewardFreezes > 0) parts.push(`+${rewardFreezes} Đóng băng`);
  if (rewardItemId) {
    const it = getShopItem(rewardItemId);
    parts.push(`🎁 ${it ? it.nameVi : rewardItemId}`);
  }
  return { ok: true, rewardText: parts.join(', '), progress: applied.progress };
}

/** Điểm danh Sổ Mùa hàng ngày (1 chạm/ngày): tặng Xu + 30 XP Mùa (+ Ngọc cho chủ Pass Tháng). */
export async function checkinSeasonPassDaily(): Promise<{
  ok: boolean;
  error?: string;
  rewardText?: string;
  progress: ProgressRecord;
}> {
  const db = await getDb();
  const cur = await ensureProgress();
  if (isGuest()) {
    return { ok: false, error: 'Đăng nhập để điểm danh nhận quà mỗi ngày nhé!', progress: cur };
  }
  const ymd = getTodayYmdVn();
  const seasonId = getCurrentSeasonId();
  const dates = cur.passCheckinDates ?? [];
  if (dates.includes(ymd)) {
    return { ok: false, error: 'Hôm nay bạn đã điểm danh Sổ Mùa rồi! Quay lại ngày mai nhé.', progress: cur };
  }

  let rewardXu = 15;
  let rewardJade = 0;
  let rewardPassXp = 30;
  let nextJade = cur.jadeCoins ?? 0;
  let receipt: string | undefined;
  let serverBacked = false;

  // Làn 2 (N-024): Điểm danh Pass bắt buộc xác thực trên server (không còn local-fallback đổi máy nhận lại!)
  const idToken = await getSignedInIdToken();
  if (!idToken) {
    return {
      ok: false,
      error: 'Phiên đăng nhập chưa sẵn sàng — vui lòng đăng nhập lại để điểm danh!',
      progress: cur,
    };
  }
  const serverRes = await checkinPassWithServer(idToken);
  if (!serverRes.ok) {
    return {
      ok: false,
      error:
        serverRes.error === 'already-checked-in'
          ? 'Hôm nay bạn đã điểm danh rồi!'
          : 'Chưa kết nối được máy chủ điểm danh. Bạn thử lại sau ít phút nhé!',
      progress: cur,
    };
  }
  serverBacked = true;
  rewardXu = serverRes.rewardXu ?? rewardXu;
  rewardJade = serverRes.rewardJade ?? rewardJade;
  rewardPassXp = serverRes.rewardPassXp ?? rewardPassXp;
  if (serverRes.wallet) nextJade = serverRes.wallet.jadeCoins;
  receipt = serverRes.receipt;

  const balance = getCoins(cur);
  const nextCoins = balance + rewardXu;
  const nextTotalEarned = (cur.totalCoinsEarned ?? balance) + rewardXu;
  const basePassXp = cur.passSeasonId === seasonId ? (cur.passXp ?? 0) : 0;
  // Khi đã đồng bộ với server, Worker đã cộng +rewardPassXp vào wallet.passBonusXp[seasonId];
  // không cộng thêm vào local passXp để tránh bị nhân đôi XP điểm danh (+60 thay vì +30).
  const nextPassXp = serverBacked ? basePassXp : basePassXp + rewardPassXp;
  const prospective: ProgressRecord = {
    ...cur,
    coins: nextCoins,
    totalCoinsEarned: nextTotalEarned,
    xuEarnedTotal: nextTotalEarned,
    peakCoins: Math.max(cur.peakCoins ?? 0, nextCoins),
    jadeCoins: nextJade,
    passSeasonId: seasonId,
    passXp: nextPassXp,
    passCheckinDates: [...dates, ymd].slice(-60),
    shopReceipts: appendShopReceipt(cur.shopReceipts, receipt),
    updatedAt: new Date().toISOString(),
  };
  const applied = applyAchievements(prospective, { guest: false });
  await db.put('progress', applied.progress);
  emitAchievementsUnlocked(applied.newlyUnlocked);

  const parts = [`+${rewardXu} Xu`, `+${rewardPassXp} XP Mùa`];
  if (rewardJade > 0) parts.push(`+${rewardJade} Ngọc (Pass)`);
  return { ok: true, rewardText: parts.join(', '), progress: applied.progress };
}

/** Nhận quà lên mốc VIP (1 lần duy nhất cho mỗi cấp VIP 1..15). */
export async function claimVipTierReward(level: number): Promise<{
  ok: boolean;
  error?: string;
  rewardText?: string;
  progress: ProgressRecord;
}> {
  const db = await getDb();
  const cur = await ensureProgress();
  if (isGuest()) {
    return { ok: false, error: 'Đăng nhập để nhận quà VIP nhé!', progress: cur };
  }
  const tier = VIP_TIERS.find((t) => t.level === level);
  if (!tier) return { ok: false, error: 'Không tìm thấy mốc VIP này.', progress: cur };

  const claimed = cur.vipClaimedLevels ?? [];
  if (claimed.includes(level)) {
    return { ok: false, error: `Bạn đã nhận quà VIP ${level} rồi!`, progress: cur };
  }

  const vipProg = computeVipProgress(cur.vipExp ?? 0, getJadeBreakdown(cur).paid);
  if (vipProg.effectiveExp < tier.minExp) {
    return {
      ok: false,
      error: `Cần đạt ${tier.minExp} EXP VIP (hoặc ${tier.minExp} Ngọc nạp) để mở khóa VIP ${level}!`,
      progress: cur,
    };
  }

  const idToken = await getSignedInIdToken();
  if (!idToken) {
    return { ok: false, error: 'Vui lòng đăng nhập lại để nhận quà VIP.', progress: cur };
  }

  const serverRes = await claimVipRewardWithServer(idToken, level);
  if (!serverRes.ok) {
    const err =
      serverRes.error === 'already-claimed'
        ? `Bạn đã nhận quà VIP ${level} rồi!`
        : serverRes.error === 'vip-level-not-reached'
          ? `Bạn chưa đủ EXP VIP cho mốc VIP ${level}.`
          : 'Chưa nhận được quà VIP lúc này. Bạn thử lại sau nhé!';
    return { ok: false, error: err, progress: cur };
  }

  const rewardXu = serverRes.rewardXu ?? tier.reward.xu;
  const rewardJade = serverRes.rewardJade ?? tier.reward.jade;
  const rewardFreezes = serverRes.rewardFreezes ?? tier.reward.freezes;
  const balance = getCoins(cur);
  const nextCoins = balance + rewardXu;
  const nextTotalEarned = (cur.totalCoinsEarned ?? balance) + rewardXu;
  const nextJade = serverRes.wallet ? serverRes.wallet.jadeCoins : (cur.jadeCoins ?? 0) + rewardJade;
  const nextJadePaid =
    typeof serverRes.wallet?.jadePaid === 'number'
      ? serverRes.wallet.jadePaid
      : getJadeBreakdown(cur).paid;
  const nextVipExp = Math.max(cur.vipExp ?? 0, serverRes.vipExp ?? 0, nextJadePaid);

  const prospective: ProgressRecord = {
    ...cur,
    coins: nextCoins,
    totalCoinsEarned: nextTotalEarned,
    xuEarnedTotal: nextTotalEarned,
    peakCoins: Math.max(cur.peakCoins ?? 0, nextCoins),
    jadeCoins: nextJade,
    vipExp: nextVipExp,
    freezesLeft: cur.freezesLeft + rewardFreezes,
    vipClaimedLevels: Array.from(new Set([...claimed, level])).sort((a, b) => a - b),
    shopReceipts: appendShopReceipt(cur.shopReceipts, serverRes.receipt),
    updatedAt: new Date().toISOString(),
  };
  const applied = applyAchievements(prospective, { guest: false });
  await db.put('progress', applied.progress);
  emitAchievementsUnlocked(applied.newlyUnlocked);

  const parts: string[] = [];
  if (rewardXu > 0) parts.push(`+${rewardXu} Xu`);
  if (rewardJade > 0) parts.push(`+${rewardJade} Ngọc`);
  if (rewardFreezes > 0) parts.push(`+${rewardFreezes} Đóng băng`);
  return { ok: true, rewardText: parts.join(', '), progress: applied.progress };
}

/** Thưởng Xu thật từ các hoạt động trong Yubao World 2D — đã khóa tuần tự chống race (Làn 1.4) + chặn Khách (Làn 3.1). */
export function earnWorldCoins(amount: number): Promise<ProgressRecord> {
  return withWalletLock(async () => {
    const cur = await ensureProgress();
    // Làn 3.1 (N-005): Chế độ Khách chỉ để dạo phố, KHÔNG cộng Xu vào tiến trình!
    if (isGuest()) return cur;
    const safe = Math.max(0, Math.min(500_000, Math.round(amount)));
    const db = await getDb();
    if (safe <= 0) return cur;
    const balance = getCoins(cur);
    const nextCoins = balance + safe;
    const nextEarned = (cur.totalCoinsEarned ?? balance) + safe;
    const next: ProgressRecord = {
      ...cur,
      coins: nextCoins,
      totalCoinsEarned: nextEarned,
      xuEarnedTotal: Math.max(cur.xuEarnedTotal ?? 0, nextEarned),
      peakCoins: Math.max(cur.peakCoins ?? 0, nextCoins),
      updatedAt: new Date().toISOString(),
    };
    await db.put('progress', next);
    return next;
  });
}

/** Chi Xu thật trong Yubao World 2D — đã khóa tuần tự chống race (Làn 1.4) + chặn Khách (Làn 3.1). */
export function spendWorldCoins(amount: number): Promise<{
  ok: boolean;
  coins: number;
  error?: string;
}> {
  return withWalletLock(async () => {
    const safe = Math.max(0, Math.round(amount));
    const db = await getDb();
    const cur = await ensureProgress();
    const balance = getCoins(cur);
    if (isGuest()) {
      return {
        ok: false,
        coins: balance,
        error: 'Chế độ Khách chỉ để dạo phố! Hãy đăng nhập tài khoản để mua sắm và lưu tiến trình nhé!',
      };
    }
    if (safe <= 0) return { ok: true, coins: balance };
    if (balance < safe) {
      return {
        ok: false,
        coins: balance,
        error: `Chưa đủ Xu! Cần ${safe} Xu, bạn đang có ${balance} Xu. Hãy học bài, giao hàng hoặc câu cá kiếm thêm nhé!`,
      };
    }
    const nextCoins = balance - safe;
    const next: ProgressRecord = {
      ...cur,
      coins: nextCoins,
      xuSpentTotal: (cur.xuSpentTotal ?? 0) + safe,
      updatedAt: new Date().toISOString(),
    };
    await db.put('progress', next);
    return { ok: true, coins: nextCoins };
  });
}

/**
 * Làn 1.1 (N-001): Đổi giới tính tại Salon (99 Ngọc NẠP) bắt buộc trừ trực tiếp trên Worker KV.
 * - Không cho khách hoặc trừ cục bộ không qua server → mở Sổ Mùa đồng bộ không bao giờ hoàn Ngọc!
 */
export async function purchaseSalonGenderChange(
  targetGender: 'male' | 'female',
): Promise<{
  ok: boolean;
  jade: number;
  jadePaid: number;
  jadeLocked: number;
  error?: string;
}> {
  const cur = await ensureProgress();
  const bd = getJadeBreakdown(cur);
  if (isGuest()) {
    return {
      ok: false,
      jade: bd.total,
      jadePaid: bd.paid,
      jadeLocked: bd.locked,
      error: 'Vui lòng đăng nhập tài khoản để đổi giới tính bằng Ngọc nạp tại Salon!',
    };
  }
  const idToken = await getSignedInIdToken();
  if (!idToken) {
    return {
      ok: false,
      jade: bd.total,
      jadePaid: bd.paid,
      jadeLocked: bd.locked,
      error: 'Phiên đăng nhập chưa sẵn sàng — hãy đăng nhập lại trước khi đổi giới tính!',
    };
  }
  const srv = await spendSalonGenderChangeWithServer(idToken, targetGender);
  if (!srv.ok || !srv.wallet) {
    const errMsg =
      srv.error === 'paid-jade-required'
        ? `Đổi giới tính tại Salon chỉ dùng 99 Ngọc nạp (không dùng Ngọc Khóa). Bạn đang có ${srv.jadePaid ?? bd.paid} Ngọc nạp.`
        : 'Không thể kết nối máy chủ thanh toán lúc này — giao dịch chưa bị trừ Ngọc.';
    if (srv.wallet) await syncWalletIntoProgress(srv.wallet);
    return {
      ok: false,
      jade: srv.jadeCoins ?? bd.total,
      jadePaid: srv.jadePaid ?? bd.paid,
      jadeLocked: srv.jadeLocked ?? bd.locked,
      error: errMsg,
    };
  }
  const synced = await syncWalletIntoProgress(srv.wallet);
  const nextBd = getJadeBreakdown(synced);
  return {
    ok: true,
    jade: nextBd.total,
    jadePaid: nextBd.paid,
    jadeLocked: nextBd.locked,
  };
}

/** Chi Ngọc khi sử dụng dịch vụ trong Yubao World 2D (đã bọc khóa tuần tự chống race). */
export function spendWorldJade(
  amount: number,
  opts: { allowLocked?: boolean } = { allowLocked: true },
): Promise<{
  ok: boolean;
  jade: number;
  jadePaid: number;
  jadeLocked: number;
  error?: string;
}> {
  return withWalletLock(async () => {
    const safe = Math.max(0, Math.round(amount));
    const db = await getDb();
    const cur = await ensureProgress();
    const hasSplit = typeof cur.jadePaid === 'number' || typeof cur.jadeLocked === 'number';
    const curLocked = hasSplit ? Math.max(0, Math.floor(cur.jadeLocked ?? 0)) : 0;
    const curPaid = hasSplit
      ? Math.max(0, Math.floor(cur.jadePaid ?? 0))
      : Math.max(0, Math.floor(cur.jadeCoins ?? 0));
    const total = curPaid + curLocked;
    if (isGuest()) {
      return {
        ok: false,
        jade: total,
        jadePaid: curPaid,
        jadeLocked: curLocked,
        error: 'Chế độ Khách không thể tiêu Ngọc! Hãy đăng nhập tài khoản nhé!',
      };
    }
    if (safe <= 0) return { ok: true, jade: total, jadePaid: curPaid, jadeLocked: curLocked };
    const allowLocked = opts.allowLocked !== false;
    if (total < safe) {
      return {
        ok: false,
        jade: total,
        jadePaid: curPaid,
        jadeLocked: curLocked,
        error: `Chưa đủ Ngọc! Cần 💎 ${safe} Ngọc, bạn đang có 💎 ${curPaid} Ngọc + 🔒 ${curLocked} Ngọc Khóa.`,
      };
    }
    if (!allowLocked && curPaid < safe) {
      return {
        ok: false,
        jade: total,
        jadePaid: curPaid,
        jadeLocked: curLocked,
        error: `Món này chỉ dùng Ngọc nạp! Cần 💎 ${safe} Ngọc nạp, bạn đang có 💎 ${curPaid} Ngọc nạp.`,
      };
    }
    const lockedUsed = allowLocked ? Math.min(curLocked, safe) : 0;
    const paidUsed = safe - lockedUsed;
    const nextLocked = curLocked - lockedUsed;
    const nextPaid = curPaid - paidUsed;
    const nextTotal = nextPaid + nextLocked;
    const next: ProgressRecord = {
      ...cur,
      jadeCoins: nextTotal,
      jadePaid: nextPaid,
      jadeLocked: nextLocked,
      updatedAt: new Date().toISOString(),
    };
    await db.put('progress', next);
    return { ok: true, jade: nextTotal, jadePaid: nextPaid, jadeLocked: nextLocked };
  });
}

/** Đồng bộ Sổ Cá vào ProgressRecord và tự động đánh giá 2 huy hiệu sưu tầm 30 Sông / 51 Biển. */
export async function syncFishDexToProgress(dexIds: string[]): Promise<ProgressRecord> {
  const db = await getDb();
  const cur = await ensureProgress();
  const merged = Array.from(new Set([...(cur.fishDexIds ?? []), ...dexIds])).sort();
  const prospective: ProgressRecord = {
    ...cur,
    fishDexIds: merged,
    updatedAt: new Date().toISOString(),
  };
  const applied = applyAchievements(prospective, { guest: isGuest() });
  await db.put('progress', applied.progress);
  emitAchievementsUnlocked(applied.newlyUnlocked);
  return applied.progress;
}
