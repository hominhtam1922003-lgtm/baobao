import { openDB, deleteDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Card } from 'ts-fsrs';
import type { CardFacet, ExampleSentence, ReviewRating } from '../types/curriculum';

export interface SrsCardRecord {
  key: string;
  itemId: string;
  facet: CardFacet;
  hanzi: string;
  pinyin: string;
  meaningVi: string;
  example?: ExampleSentence;
  audio?: string;
  tags?: string[];
  isWeakWriting?: boolean;
  lastRating?: ReviewRating;
  card: Card;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewLogRecord {
  id?: number;
  key: string;
  facet: CardFacet;
  rating: string;
  state: number;
  reviewedAt: string;
  elapsedMs: number;
}

export type BaoAccessory =
  | 'none'
  | 'bamboo-hat'
  | 'red-scarf'
  | 'tea-beret'
  | 'star-glasses'
  | 'lantern-pin'
  | 'explorer-cap'
  | 'crown';

export type WardrobeSlot =
  | 'hat'
  | 'outfit'
  | 'glasses'
  | 'prop'
  | 'bg'
  | 'xe'
  | 'nha'
  | 'shoes'
  | 'pose';

export interface BaoWardrobe {
  hat: string;
  outfit: string;
  glasses: string;
  prop: string;
  bg: string;
  xe: string;
  nha: string;
  shoes: string;
  pose?: string;
}

export interface ProgressRecord {
  id: 'main';
  xp: number;
  coins?: number;
  /** Tổng Ngọc (Ngọc nạp + Ngọc Khóa) — giữ nguyên key để tương thích ngược dữ liệu cũ. */
  jadeCoins?: number;
  /** Ngọc nạp (mua bằng tiền thật — mua được mọi món & tính EXP VIP). */
  jadePaid?: number;
  /** Ngọc Khóa (ngọc free từ bán cá siêu hiếm, mã quà, Sổ Mùa — chỉ mua món gắn cờ Ngọc Khóa OK). */
  jadeLocked?: number;
  /** Điểm EXP VIP tích lũy (1.000đ nạp = 1 EXP VIP hoặc quy đổi từ Ngọc). */
  vipExp?: number;
  /** Các mốc quà lên cấp VIP (1..8) đã nhận. */
  vipClaimedLevels?: number[];
  /** Hạn hiệu lực Study Pass / Pass Tháng 30 ngày (ISO date string). */
  studyPassUntil?: string;
  /** Mã mùa Sổ Mùa hiện tại (`YYYY-MM` giờ VN). */
  passSeasonId?: string;
  /** XP tích lũy cho Sổ Mùa hiện tại (tự tăng mỗi lần học bài + điểm danh). */
  passXp?: number;
  /** Các mốc hàng Miễn phí đã nhận trong mùa hiện tại. */
  passClaimedFree?: number[];
  /** Các mốc hàng Pass Tháng đã nhận trong mùa hiện tại. */
  passClaimedPaid?: number[];
  /** Các ngày đã điểm danh Sổ Mùa (`YYYY-MM-DD`). */
  passCheckinDates?: string[];
  /** Biên lai mua đồ/đổi quà đã ký HMAC từ Cloudflare Worker. */
  shopReceipts?: string[];
  totalCoinsEarned?: number;
  redeemedCodes?: string[];
  dailyXp?: number;
  dailyXpDate?: string;
  /** Làn 2 (N-028): Tổng Xu đã nhận từ các màn học trong ngày (trần 600 Xu/ngày chống farm lặp bài). */
  dailyLearningCoins?: number;
  dailyLearningCoinsDate?: string;
  dailyGoalClaimedDate?: string;
  streak: number;
  bestStreak: number;
  freezesLeft: number;
  activeDates: string[];
  frozenDates?: string[];
  celebratedMilestones?: number[];
  completedLessons: string[];
  completedStories?: string[];
  totalReviews?: number;
  lessonProgress: Record<string, number>;
  storyBookmarks: Record<string, number>;
  unlockedAccessories: string[];
  equippedAccessory: BaoAccessory;
  ownedItems?: string[];
  wardrobe?: BaoWardrobe;
  badges: string[];
  // ── Thành tựu V3 (109 huy hiệu) — mọi trường đều optional để bản ghi cũ
  // không vỡ; srsEngine.ensureProgress tự bù giá trị mặc định khi thiếu.
  /** Id các thành tựu ĐÃ mở khoá (hệ mới, tách khỏi `badges` cũ). */
  unlockedAchievements?: string[];
  /** Id các thành tựu đã hiện toast ăn mừng (mỗi cái ăn mừng đúng 1 lần). */
  celebratedAchievements?: string[];
  /** Tối đa 3 huy hiệu ĐÃ MỞ được ghim trưng bày dưới tên ở Hồ sơ. */
  showcaseBadges?: string[];
  /** Số câu nghe trả lời ĐÚNG tích luỹ (ListeningScreen cộng theo phiên). */
  listeningCorrect?: number;
  /** Số chữ Hán viết hoàn thành quiz tích luỹ (WritingScreen cộng, dedupe theo chữ/phiên). */
  writingCorrect?: number;
  /** Điểm nói cao nhất từng đạt (0–100). Chưa có màn chấm điểm nói đang chạy → giữ 0. */
  speakingBest?: number;
  /** Số lượt nói đạt ≥ 80 điểm. Chưa có nguồn dữ liệu thật → giữ 0. */
  speakingHighCount?: number;
  /** Tổng Xu đã KIẾM được — gương của totalCoinsEarned (cập nhật cùng lúc). */
  xuEarnedTotal?: number;
  /** Tổng Xu đã TIÊU ở Tiệm (cộng giá món mỗi lần mua thật). */
  xuSpentTotal?: number;
  /** Số dư Xu cao nhất từng chạm tới (cho thành tựu "Bao két sắt"). */
  peakCoins?: number;
  /** Số lần quay lại học sau khi nghỉ ≥ 7 ngày. */
  comebackCount?: number;
  /** Số ngày "hoàn hảo": học đủ 4 loại bài (từ vựng/hội thoại · đọc · nghe · viết) trong 1 ngày. */
  perfectDayCount?: number;
  /** Ngày đang gom các loại bài cho "ngày hoàn hảo" (ISO date). */
  perfectDayKindsDate?: string;
  /** Các loại bài đã học trong perfectDayKindsDate: 'vocab' | 'read' | 'listen' | 'write'. */
  perfectDayKinds?: string[];
  /** Ngày đã được tính perfectDayCount (chống cộng trùng trong cùng ngày). */
  perfectDayCountedDate?: string;
  /** Số ngày đã đạt mục tiêu XP ngày (đếm lần nhận thưởng mục tiêu ngày). */
  dailyGoalMetCount?: number;
  /** Số phiên học đêm (bắt đầu ≥ 23h, tối đa 1 lần/ngày). */
  nightSessions?: number;
  lastNightSessionDate?: string;
  /** Số phiên học sáng sớm (bắt đầu < 6h, tối đa 1 lần/ngày). */
  earlySessions?: number;
  lastEarlySessionDate?: string;
  /** Số bạn bè hiện tại (ProfileScreen ghi nhận mỗi lần nạp danh sách bạn). */
  friendCount?: number;
  /** Danh sách id các loài cá đã mở khóa trong Sổ Cá Hán Tự (cho 2 huy hiệu sưu tầm 30 Sông / 51 Biển). */
  fishDexIds?: string[];
  /** Dữ liệu Nhà Riêng & Nội Thất (10 nhà mới, bố trí lưới phòng, 3 lớp bề mặt, Kho Nội Thất). */
  housing?: unknown;
  skillXp: {
    giaoTiep: number;
    doc: number;
    nghe: number;
    viet: number;
  };
  updatedAt: string;
}

/** Trình độ người học tự khai ở popup giới thiệu sau đăng nhập. */
export type LearnerLevel = 'chua-biet' | 'co-ban' | 'gioi';

/** Mục tiêu học người học chọn ở popup giới thiệu sau đăng nhập. */
export type LearnerGoal = 'giao-tiep' | 'luyen-thi' | 'thuong-mai';

/**
 * Tầng giáo trình: mỗi tầng là một bộ giáo trình riêng phù hợp trình
 * độ + mục tiêu. 'co-ban' dùng content/curriculum.json hiện tại;
 * 'nang-cao' và 'bct' có file riêng (đợt sản xuất nội dung sau — file
 * chưa có thì contentLoader tự quay về file cơ bản).
 */
export type CurriculumTrack = 'co-ban' | 'nang-cao' | 'bct';

/** Dữ liệu popup giới thiệu bản thân — điền 1 lần sau khi đăng nhập. */
export interface OnboardingRecord {
  name: string;
  level: LearnerLevel;
  goal: LearnerGoal;
  track: CurriculumTrack;
  doneAt: string;
}

export interface SettingsRecord {
  id: 'user';
  learnerName: string;
  dailyGoalMinutes: 5 | 10 | 20;
  pinyinMode: 'all' | 'new' | 'off';
  /** Bật: ẩn nghĩa tiếng Việt cạnh câu chữ Hán (hội thoại/đóng vai/lựa chọn), thay bằng pinyin hiện sẵn. Mặc định tắt. */
  hideViShowPinyin?: boolean;
  sfxEnabled: boolean;
  reducedMotion: boolean;
  hanziSize: 'sm' | 'md' | 'lg';
  /** Giao diện sáng hoặc tối (Dark Mode). Mặc định 'light'. */
  theme?: 'light' | 'dark';
  /** Popup giới thiệu sau đăng nhập đã điền chưa — null/chưa có = chưa điền. */
  onboarding?: OnboardingRecord | null;
  /** Tầng giáo trình đang áp dụng (suy ra từ onboarding). Mặc định 'co-ban'. */
  track?: CurriculumTrack;
  updatedAt: string;
}

/** Một "ngăn" dữ liệu riêng của một chủ sở hữu (khách hoặc 1 tài khoản). */
export interface SlotRecord {
  id: string;
  json: string;
  updatedAt: string;
}

export interface BaoBaoDB extends DBSchema {
  cards: {
    key: string;
    value: SrsCardRecord;
    indexes: { 'by-facet': CardFacet; 'by-updated': string };
  };
  reviewLog: {
    key: number;
    value: ReviewLogRecord;
    indexes: { 'by-key': string; 'by-date': string };
  };
  progress: {
    key: string;
    value: ProgressRecord;
  };
  settings: {
    key: string;
    value: SettingsRecord;
  };
  slots: {
    key: string;
    value: SlotRecord;
  };
}

const DB_NAME = 'yubao-world-v2';
const LEGACY_DB_NAME = 'baobao-db';
const LEGACY_CLEAN_FLAG = 'yubao-world-v2-clean';
const DB_VERSION = 2;

/**
 * Dọn sạch dữ liệu cục bộ của app Yubao cũ đúng 1 lần khi mở game mới:
 * - Xoá IndexedDB cũ (`baobao-db`)
 * - Xoá các khóa localStorage cũ (`baobao-*`)
 * - Giữ nguyên phiên đăng nhập Firebase Auth và dữ liệu game mới (`yubao-world2d-*`).
 */
export function purgeLegacyYubaoLocalData(): void {
  if (typeof window === 'undefined') return;
  try {
    if (localStorage.getItem(LEGACY_CLEAN_FLAG) === '1') return;
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('baobao-')) keysToRemove.push(k);
    }
    for (const k of keysToRemove) localStorage.removeItem(k);
    if (typeof indexedDB !== 'undefined' && typeof indexedDB.deleteDatabase === 'function') {
      indexedDB.deleteDatabase(LEGACY_DB_NAME);
    }
    localStorage.setItem(LEGACY_CLEAN_FLAG, '1');
  } catch {
    // Bỏ qua nếu môi trường chặn storage
  }
}

let dbPromise: Promise<IDBPDatabase<BaoBaoDB>> | null = null;

export function getDb(): Promise<IDBPDatabase<BaoBaoDB>> {
  if (!dbPromise) {
    dbPromise = openDB<BaoBaoDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('cards')) {
          const cards = db.createObjectStore('cards', { keyPath: 'key' });
          cards.createIndex('by-facet', 'facet');
          cards.createIndex('by-updated', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('reviewLog')) {
          const logs = db.createObjectStore('reviewLog', { keyPath: 'id', autoIncrement: true });
          logs.createIndex('by-key', 'key');
          logs.createIndex('by-date', 'reviewedAt');
        }
        if (!db.objectStoreNames.contains('progress')) {
          db.createObjectStore('progress', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('slots')) {
          db.createObjectStore('slots', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

export async function resetDbForTests(): Promise<void> {
  if (dbPromise) {
    const db = await dbPromise;
    db.close();
    dbPromise = null;
  }
  await deleteDB(DB_NAME);
}
