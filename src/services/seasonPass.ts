import type { BaoWardrobe } from './db';
import { DEFAULT_WARDROBE } from './shopCatalog';

export const PASS_XP_PER_LEVEL = 80;
export const PASS_MAX_LEVEL = 15;

export interface PassRewardSpec {
  xu?: number;
  jade?: number;
  freezes?: number;
  itemId?: string;
}

export interface PassTierSpec {
  level: number;
  free: PassRewardSpec;
  paid: PassRewardSpec;
}

export interface BillingPackSpec {
  id: 'pass-monthly' | 'jade-60' | 'jade-150' | 'jade-360' | 'jade-800';
  kind: 'pass' | 'jade';
  titleVi: string;
  subtitleVi: string;
  amountVnd: number;
  jadeAmount?: number;
  bonusJade?: number;
  bonusTag?: string;
  featured?: boolean;
}

export const BILLING_PACKS: BillingPackSpec[] = [
  {
    id: 'pass-monthly',
    kind: 'pass',
    titleVi: 'Sổ Mùa / Pass Tháng (30 ngày)',
    subtitleVi: 'Mở toàn bộ hàng Quà Pass: Full Set 5 món 3D Nguyệt Thần + 320 Ngọc Tre + 1.300 Xu Tre + 2 Đóng băng',
    amountVnd: 59000,
    bonusJade: 60,
    bonusTag: 'ĐÁNG GIÁ NHẤT',
    featured: true,
  },
  {
    id: 'jade-60',
    kind: 'jade',
    titleVi: 'Túi 60 Ngọc Tre',
    subtitleVi: 'Thích hợp mở nhanh 1 món Huyền thoại yêu thích',
    amountVnd: 29000,
    jadeAmount: 60,
  },
  {
    id: 'jade-150',
    kind: 'jade',
    titleVi: 'Rương 150 Ngọc Tre',
    subtitleVi: 'Gồm 135 Ngọc + tặng thêm 15 Ngọc (+11%)',
    amountVnd: 59000,
    jadeAmount: 150,
    bonusTag: '+11% THƯỞNG',
    featured: true,
  },
  {
    id: 'jade-360',
    kind: 'jade',
    titleVi: 'Kho Báu 360 Ngọc Tre',
    subtitleVi: 'Gồm 300 Ngọc + tặng thêm 60 Ngọc (+20%)',
    amountVnd: 129000,
    jadeAmount: 360,
    bonusTag: '+20% THƯỞNG',
  },
  {
    id: 'jade-800',
    kind: 'jade',
    titleVi: 'Đại Tiệc 800 Ngọc Tre',
    subtitleVi: 'Gồm 600 Ngọc + tặng thêm 200 Ngọc (+33%)',
    amountVnd: 249000,
    jadeAmount: 800,
    bonusTag: '+33% SIÊU HỜI',
  },
];

/** 15 mốc Sổ Mùa — đồng bộ 100% với `SEASON_PASS_TIERS` trên Cloudflare Worker. */
export const SEASON_PASS_TIERS: PassTierSpec[] = [
  { level: 1, free: { xu: 30 }, paid: { xu: 60, jade: 15 } },
  { level: 2, free: { xu: 35 }, paid: { xu: 70, jade: 15 } },
  { level: 3, free: { xu: 40 }, paid: { jade: 20, itemId: 'moon-boots' } },
  { level: 4, free: { xu: 40 }, paid: { xu: 80, jade: 15 } },
  { level: 5, free: { jade: 10 }, paid: { xu: 90, jade: 20 } },
  { level: 6, free: { xu: 45 }, paid: { jade: 20, itemId: 'moon-glasses' } },
  { level: 7, free: { xu: 50 }, paid: { xu: 100, jade: 15 } },
  { level: 8, free: { freezes: 1 }, paid: { xu: 100, freezes: 1 } },
  { level: 9, free: { xu: 55 }, paid: { jade: 25, itemId: 'moon-staff' } },
  { level: 10, free: { jade: 10 }, paid: { xu: 120, jade: 25 } },
  { level: 11, free: { xu: 60 }, paid: { xu: 130, jade: 20 } },
  { level: 12, free: { xu: 65 }, paid: { jade: 25, itemId: 'moon-robe' } },
  { level: 13, free: { xu: 70 }, paid: { xu: 150, jade: 20 } },
  { level: 14, free: { xu: 90 }, paid: { xu: 180, freezes: 1 } },
  { level: 15, free: { xu: 100, jade: 10 }, paid: { xu: 220, jade: 25, itemId: 'moon-crown' } },
];

export const MOON_SET_ITEM_IDS = [
  'moon-boots',
  'moon-glasses',
  'moon-staff',
  'moon-robe',
  'moon-crown',
] as const;

export const MOON_SET_SHOWCASE_WARDROBE: BaoWardrobe = {
  ...DEFAULT_WARDROBE,
  hat: 'moon-crown',
  glasses: 'moon-glasses',
  outfit: 'moon-robe',
  prop: 'moon-staff',
  shoes: 'moon-boots',
  nha: 'lau-dai',
  bg: 'starry-night',
};

const VN_OFFSET_MS = 7 * 3600 * 1000;

export function getCurrentSeasonId(nowMs = Date.now()): string {
  const d = new Date(nowMs + VN_OFFSET_MS);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function getTodayYmdVn(nowMs = Date.now()): string {
  const d = new Date(nowMs + VN_OFFSET_MS);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

export function getCurrentSeasonMeta(nowMs = Date.now()): {
  seasonId: string;
  monthNumber: number;
  titleVi: string;
  titleZh: string;
  daysRemaining: number;
} {
  const d = new Date(nowMs + VN_OFFSET_MS);
  const year = d.getUTCFullYear();
  const monthIdx = d.getUTCMonth();
  const nextMonthStart = Date.UTC(year, monthIdx + 1, 1) - VN_OFFSET_MS;
  const daysRemaining = Math.max(1, Math.ceil((nextMonthStart - nowMs) / 86_400_000));
  return {
    seasonId: getCurrentSeasonId(nowMs),
    monthNumber: monthIdx + 1,
    titleVi: `Mùa ${monthIdx + 1}: Đêm Hội Nguyệt Thần`,
    titleZh: '月神盛典',
    daysRemaining,
  };
}

export function computePassProgress(passXp: number): {
  level: number;
  xpInLevel: number;
  xpForNext: number;
  pct: number;
  totalMaxXp: number;
} {
  const safe = Math.max(0, Math.floor(passXp || 0));
  const level = Math.min(PASS_MAX_LEVEL, Math.floor(safe / PASS_XP_PER_LEVEL));
  const xpInLevel = level >= PASS_MAX_LEVEL ? PASS_XP_PER_LEVEL : safe % PASS_XP_PER_LEVEL;
  const pct = Math.min(100, Math.round((xpInLevel / PASS_XP_PER_LEVEL) * 100));
  return {
    level,
    xpInLevel,
    xpForNext: PASS_XP_PER_LEVEL,
    pct,
    totalMaxXp: PASS_MAX_LEVEL * PASS_XP_PER_LEVEL,
  };
}

export function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')}đ`;
}
