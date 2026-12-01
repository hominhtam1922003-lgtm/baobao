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

export type WardrobeSlot = 'hat' | 'outfit' | 'glasses' | 'prop' | 'bg' | 'xe' | 'nha' | 'shoes';

export interface BaoWardrobe {
  hat: string;
  outfit: string;
  glasses: string;
  prop: string;
  bg: string;
  xe: string;
  nha: string;
  shoes: string;
}

export interface ProgressRecord {
  id: 'main';
  xp: number;
  coins?: number;
  /** Ngọc Tre (tiền tệ cao cấp cho đồ Huyền thoại / Study Pass ở giai đoạn thương mại). */
  jadeCoins?: number;
  /** Điểm EXP VIP tích lũy (1.000đ nạp = 1 EXP VIP hoặc quy đổi từ Ngọc Tre). */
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

const DB_NAME = 'baobao-db';
const DB_VERSION = 2;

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
