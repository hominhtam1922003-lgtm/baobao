import { getDb, type ProgressRecord, type ReviewLogRecord, type SettingsRecord, type SrsCardRecord } from './db';

const AUTO_BACKUP_KEY = 'yubao-world-v2-auto-backup';
let memoryAutoBackup: string | null = null;

/** Đánh dấu mốc dữ liệu sạch của game Yubao World 2D — bỏ qua bản sao lưu từ app cũ. */
export const CURRENT_GAME_EPOCH = 'yubao-world-2d-v1';

export interface BackupPayload {
  version: 1;
  gameEpoch?: string;
  exportedAt: string;
  stores: {
    cards: SrsCardRecord[];
    reviewLog: ReviewLogRecord[];
    progress: ProgressRecord[];
    settings: SettingsRecord[];
  };
}

/** Kiểm tra bản sao lưu JSON có thuộc kỷ nguyên game mới hay là dữ liệu app Yubao cũ. */
export function isCurrentEpochBackup(rawJson: string): boolean {
  try {
    const parsed = JSON.parse(rawJson) as { gameEpoch?: unknown };
    return parsed?.gameEpoch === CURRENT_GAME_EPOCH;
  } catch {
    return false;
  }
}

export async function exportBackupJson(): Promise<string> {
  const db = await getDb();
  const [cards, reviewLog, progress, settings] = await Promise.all([
    db.getAll('cards'),
    db.getAll('reviewLog'),
    db.getAll('progress'),
    db.getAll('settings'),
  ]);
  const payload: BackupPayload = {
    version: 1,
    gameEpoch: CURRENT_GAME_EPOCH,
    exportedAt: new Date().toISOString(),
    stores: { cards, reviewLog, progress, settings },
  };
  return JSON.stringify(payload, null, 2);
}

export function getAutoBackup(): string | null {
  try {
    if (typeof localStorage !== 'undefined' && typeof localStorage.getItem === 'function') {
      return localStorage.getItem(AUTO_BACKUP_KEY) ?? memoryAutoBackup;
    }
  } catch {
    // ignore storage errors
  }
  return memoryAutoBackup;
}

function validateBackup(data: unknown): data is BackupPayload {
  if (!data || typeof data !== 'object') return false;
  const obj = data as Record<string, unknown>;
  if (obj.version !== 1) return false;
  if (!obj.stores || typeof obj.stores !== 'object') return false;
  const stores = obj.stores as Record<string, unknown>;
  return (
    Array.isArray(stores.cards) &&
    Array.isArray(stores.reviewLog) &&
    Array.isArray(stores.progress) &&
    Array.isArray(stores.settings)
  );
}

const FORBIDDEN_RECORD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function isNonNegativeFinite(v: unknown): boolean {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0;
}

function isOptionalNonNegativeFinite(v: unknown): boolean {
  return v === undefined || isNonNegativeFinite(v);
}

function sanitizeNumberMap(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (FORBIDDEN_RECORD_KEYS.has(k)) continue;
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
      out[k] = v;
    }
  }
  return out;
}

function sanitizeStringMap(raw: unknown): Record<string, string> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (FORBIDDEN_RECORD_KEYS.has(k)) continue;
    if (typeof v === 'string') out[k] = v;
  }
  return out;
}

export async function importBackupJson(rawJson: string): Promise<{ ok: boolean; error?: string }> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'File sao lưu không phải JSON hợp lệ.' };
  }

  if (!validateBackup(parsed)) {
    return { ok: false, error: 'Cấu trúc file sao lưu không đúng định dạng BaoBao v1.' };
  }

  // Save current state as automatic safety snapshot before overwriting
  const currentSnapshot = await exportBackupJson();
  memoryAutoBackup = currentSnapshot;
  try {
    if (typeof localStorage !== 'undefined' && typeof localStorage.setItem === 'function') {
      localStorage.setItem(AUTO_BACKUP_KEY, currentSnapshot);
    }
  } catch {
    // ignore quota error on localStorage fallback
  }

  const db = await getDb();
  const tx = db.transaction(['cards', 'reviewLog', 'progress', 'settings'], 'readwrite');
  await Promise.all([
    tx.objectStore('cards').clear(),
    tx.objectStore('reviewLog').clear(),
    tx.objectStore('progress').clear(),
    tx.objectStore('settings').clear(),
  ]);

  for (const c of parsed.stores.cards) {
    if (c && typeof c.key === 'string') await tx.objectStore('cards').put(c);
  }
  for (const r of parsed.stores.reviewLog) {
    if (r && typeof r.key === 'string') await tx.objectStore('reviewLog').put(r);
  }
  for (const p of parsed.stores.progress) {
    if (
      p &&
      p.id === 'main' &&
      isNonNegativeFinite(p.xp) &&
      isNonNegativeFinite(p.streak) &&
      isNonNegativeFinite(p.bestStreak) &&
      isNonNegativeFinite(p.freezesLeft) &&
      isOptionalNonNegativeFinite(p.coins) &&
      isOptionalNonNegativeFinite(p.jadeCoins) &&
      isOptionalNonNegativeFinite(p.vipExp) &&
      isOptionalNonNegativeFinite(p.passXp) &&
      p.skillXp &&
      isNonNegativeFinite(p.skillXp.giaoTiep) &&
      isNonNegativeFinite(p.skillXp.doc) &&
      isNonNegativeFinite(p.skillXp.nghe) &&
      isNonNegativeFinite(p.skillXp.viet)
    ) {
      const cleanWardrobe = sanitizeStringMap(p.wardrobe);
      const cleanProgress: ProgressRecord = {
        ...p,
        lessonProgress: sanitizeNumberMap(p.lessonProgress),
        storyBookmarks: sanitizeNumberMap(p.storyBookmarks),
        ...(cleanWardrobe ? { wardrobe: cleanWardrobe as unknown as ProgressRecord['wardrobe'] } : {}),
      };
      await tx.objectStore('progress').put(cleanProgress);
    } else {
      tx.abort();
      await tx.done.catch(() => {});
      return { ok: false, error: 'Dữ liệu tiến độ trong file bị hỏng hoặc sai kiểu số.' };
    }
  }
  for (const s of parsed.stores.settings) {
    if (s && s.id === 'user') await tx.objectStore('settings').put(s);
  }

  await tx.done;
  return { ok: true };
}

// ── GỘP hai bản sao lưu khi đồng bộ mây ─────────────────────────────────
// Bài học 01/12/2026: cơ chế cũ so XP rồi tải bản mây ĐÈ TOÀN BỘ bản máy.
// Mọi thay đổi 0-XP (điển hình: nút Pass khôi phục tiến độ) hoà XP với bản
// mây cũ → bị đè mất ngay ở lần tải lại trang sau đó. Từ nay đồng bộ luôn
// GỘP: trường tiến độ đơn điệu (bài đã xong, bộ đếm…) lấy HỢP/MAX của cả
// hai bản — đã học xong thì không bao giờ mất; trường tuỳ chọn/cấu hình
// lấy theo bản ghi có updatedAt mới hơn.

type AnyRecord = Record<string, unknown>;

function asPayload(raw: string): BackupPayload | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    return validateBackup(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function unionStrings(a: unknown, b: unknown): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const v of [...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])]) {
    if (typeof v === 'string' && !seen.has(v)) {
      seen.add(v);
      out.push(v);
    }
  }
  return out;
}

function unionNumbers(a: unknown, b: unknown): number[] {
  const out: number[] = [];
  const seen = new Set<number>();
  for (const v of [...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])]) {
    if (typeof v === 'number' && !seen.has(v)) {
      seen.add(v);
      out.push(v);
    }
  }
  return out;
}

function maxNum(a: unknown, b: unknown): number {
  const x = typeof a === 'number' && Number.isFinite(a) ? a : 0;
  const y = typeof b === 'number' && Number.isFinite(b) ? b : 0;
  return Math.max(x, y);
}

function maxRecord(a: unknown, b: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  const keys = new Set([
    ...Object.keys((a as AnyRecord) ?? {}),
    ...Object.keys((b as AnyRecord) ?? {}),
  ]);
  for (const k of keys) {
    if (FORBIDDEN_RECORD_KEYS.has(k)) continue;
    out[k] = maxNum((a as AnyRecord)?.[k], (b as AnyRecord)?.[k]);
  }
  return out;
}

const UNION_FIELDS = [
  'completedLessons',
  'completedStories',
  'redeemedCodes',
  'activeDates',
  'frozenDates',
  'unlockedAccessories',
  'ownedItems',
  'badges',
  'unlockedAchievements',
  'celebratedAchievements',
  'shopReceipts',
  'passCheckinDates',
] as const;

const MAX_FIELDS = [
  'xp',
  'coins',
  'jadeCoins',
  'vipExp',
  'totalCoinsEarned',
  'xuEarnedTotal',
  'xuSpentTotal',
  'peakCoins',
  'totalReviews',
  'listeningCorrect',
  'writingCorrect',
  'speakingBest',
  'speakingHighCount',
  'comebackCount',
  'perfectDayCount',
  'dailyGoalMetCount',
  'nightSessions',
  'earlySessions',
  'friendCount',
  'bestStreak',
  'freezesLeft',
] as const;

function laterIsoDate(a: unknown, b: unknown): string | undefined {
  const sa = typeof a === 'string' && Number.isFinite(Date.parse(a)) ? a : undefined;
  const sb = typeof b === 'string' && Number.isFinite(Date.parse(b)) ? b : undefined;
  if (!sa) return sb;
  if (!sb) return sa;
  return Date.parse(sa) >= Date.parse(sb) ? sa : sb;
}

function mergeProgress(a: ProgressRecord, b: ProgressRecord): ProgressRecord {
  const ra = a as unknown as AnyRecord;
  const rb = b as unknown as AnyRecord;
  // "Winner" cho trường tuỳ chọn = bản có updatedAt mới hơn (hoà thì XP cao hơn).
  const aTime = typeof ra.updatedAt === 'string' ? ra.updatedAt : '';
  const bTime = typeof rb.updatedAt === 'string' ? rb.updatedAt : '';
  const winner = aTime !== bTime ? (aTime > bTime ? ra : rb) : maxNum(ra.xp, 0) >= maxNum(rb.xp, 0) ? ra : rb;
  const merged: AnyRecord = { ...winner };

  for (const f of UNION_FIELDS) merged[f] = unionStrings(ra[f], rb[f]);
  merged.celebratedMilestones = unionNumbers(ra.celebratedMilestones, rb.celebratedMilestones);
  merged.vipClaimedLevels = unionNumbers(ra.vipClaimedLevels, rb.vipClaimedLevels).sort((x, y) => x - y);
  for (const f of MAX_FIELDS) merged[f] = maxNum(ra[f], rb[f]);

  // Chống nhân bản Xu khi tiêu ở thiết bị A rồi gộp với thiết bị B chưa đồng bộ:
  // khi có phát sinh chi tiêu (xuSpentTotal > 0), số dư không vượt (tổng kiếm - tổng tiêu).
  const mergedEarned = Math.max(
    maxNum(ra.xuEarnedTotal, rb.xuEarnedTotal),
    maxNum(ra.totalCoinsEarned, rb.totalCoinsEarned),
  );
  const mergedSpent = maxNum(ra.xuSpentTotal, rb.xuSpentTotal);
  if (mergedSpent > 0 && mergedEarned > 0) {
    merged.coins = Math.max(0, Math.min(maxNum(ra.coins, rb.coins), mergedEarned - mergedSpent));
  }

  // Chống nhân bản lá chắn đóng băng khi đã dùng ở 1 thiết bị rồi gộp với thiết bị cũ:
  // trừ số ngày đóng băng mới phát sinh trong hợp nhất vào từng phía trước khi lấy max.
  const frozenA = Array.isArray(ra.frozenDates) ? ra.frozenDates.filter((v) => typeof v === 'string') : [];
  const frozenB = Array.isArray(rb.frozenDates) ? rb.frozenDates.filter((v) => typeof v === 'string') : [];
  const mergedFrozen = merged.frozenDates as string[];
  const adjFreezesA = Math.max(0, maxNum(ra.freezesLeft, 0) - Math.max(0, mergedFrozen.length - frozenA.length));
  const adjFreezesB = Math.max(0, maxNum(rb.freezesLeft, 0) - Math.max(0, mergedFrozen.length - frozenB.length));
  merged.freezesLeft = Math.max(adjFreezesA, adjFreezesB);

  merged.skillXp = maxRecord(ra.skillXp, rb.skillXp);
  merged.lessonProgress = maxRecord(ra.lessonProgress, rb.lessonProgress);
  merged.storyBookmarks = maxRecord(ra.storyBookmarks, rb.storyBookmarks);
  merged.updatedAt = aTime > bTime ? aTime : bTime;

  const laterPassUntil = laterIsoDate(ra.studyPassUntil, rb.studyPassUntil);
  if (laterPassUntil) merged.studyPassUntil = laterPassUntil;

  // Sổ Mùa: cùng mùa thì gộp max passXp + hợp nhất các mốc đã nhận; khác mùa thì giữ mùa mới hơn.
  const aSeason = typeof ra.passSeasonId === 'string' ? ra.passSeasonId : '';
  const bSeason = typeof rb.passSeasonId === 'string' ? rb.passSeasonId : '';
  if (aSeason && bSeason && aSeason !== bSeason) {
    const src = aSeason > bSeason ? ra : rb;
    merged.passSeasonId = src.passSeasonId;
    merged.passXp = maxNum(src.passXp, 0);
    merged.passClaimedFree = unionNumbers(src.passClaimedFree, []).sort((x, y) => x - y);
    merged.passClaimedPaid = unionNumbers(src.passClaimedPaid, []).sort((x, y) => x - y);
  } else if (aSeason || bSeason) {
    merged.passSeasonId = aSeason || bSeason;
    merged.passXp = maxNum(ra.passXp, rb.passXp);
    merged.passClaimedFree = unionNumbers(ra.passClaimedFree, rb.passClaimedFree).sort((x, y) => x - y);
    merged.passClaimedPaid = unionNumbers(ra.passClaimedPaid, rb.passClaimedPaid).sort((x, y) => x - y);
  }

  // dailyXp: cùng ngày thì lấy max; khác ngày thì lấy của ngày mới hơn.
  const aDate = typeof ra.dailyXpDate === 'string' ? ra.dailyXpDate : '';
  const bDate = typeof rb.dailyXpDate === 'string' ? rb.dailyXpDate : '';
  if (aDate && bDate && aDate !== bDate) {
    const src = aDate > bDate ? ra : rb;
    merged.dailyXp = src.dailyXp;
    merged.dailyXpDate = src.dailyXpDate;
  } else {
    merged.dailyXp = maxNum(ra.dailyXp, rb.dailyXp);
    merged.dailyXpDate = aDate || bDate;
  }

  // Huy hiệu ghim: giữ của winner nhưng chỉ cái đã mở (trong hợp nhất).
  if (Array.isArray(merged.showcaseBadges)) {
    const unlocked = new Set(merged.unlockedAchievements as string[]);
    merged.showcaseBadges = (merged.showcaseBadges as string[]).filter((id) => unlocked.has(id)).slice(0, 3);
  }

  return merged as unknown as ProgressRecord;
}

function mergeByKey<T extends { key: string; updatedAt?: string }>(a: T[], b: T[]): T[] {
  const byKey = new Map<string, T>();
  for (const item of [...b, ...a]) {
    const prev = byKey.get(item.key);
    if (!prev || (item.updatedAt ?? '') >= (prev.updatedAt ?? '')) byKey.set(item.key, item);
  }
  return [...byKey.values()];
}

/** Nhật ký ôn tập: key là key của THẺ (không duy nhất) — hợp nhất theo
 * định danh từng lượt ôn để không nuốt mất lượt nào của cả hai phía. */
function mergeReviewLog(a: ReviewLogRecord[], b: ReviewLogRecord[]): ReviewLogRecord[] {
  const seen = new Set<string>();
  const out: ReviewLogRecord[] = [];
  for (const r of [...a, ...b]) {
    const id = `${r.key}|${r.reviewedAt}|${r.rating}|${r.state}|${r.elapsedMs}`;
    if (!seen.has(id)) {
      seen.add(id);
      out.push(r);
    }
  }
  return out;
}

function mergeSettings(a: SettingsRecord[], b: SettingsRecord[]): SettingsRecord[] {
  const pick = (arr: SettingsRecord[]) => arr.find((s) => s.id === 'user');
  const sa = pick(a);
  const sb = pick(b);
  if (!sa) return b;
  if (!sb) return a;
  const ta = (sa as unknown as AnyRecord).updatedAt as string | undefined;
  const tb = (sb as unknown as AnyRecord).updatedAt as string | undefined;
  return [(ta ?? '') >= (tb ?? '') ? sa : sb];
}

/** Gộp hai bản sao lưu JSON thành một bản không mất tiến độ của cả hai phía. */
export function mergeBackupJson(localJson: string, cloudJson: string): string {
  const local = asPayload(localJson);
  const cloud = asPayload(cloudJson);
  if (!local) return cloudJson;
  if (!cloud) return localJson;

  const lp = local.stores.progress[0];
  const cp = cloud.stores.progress[0];
  const merged: BackupPayload = {
    version: 1,
    gameEpoch: CURRENT_GAME_EPOCH,
    exportedAt: new Date().toISOString(),
    stores: {
      cards: mergeByKey(local.stores.cards, cloud.stores.cards),
      reviewLog: mergeReviewLog(local.stores.reviewLog, cloud.stores.reviewLog),
      progress: lp && cp ? [mergeProgress(lp, cp)] : local.stores.progress.length ? local.stores.progress : cloud.stores.progress,
      settings: mergeSettings(local.stores.settings, cloud.stores.settings),
    },
  };
  return JSON.stringify(merged, null, 2);
}
