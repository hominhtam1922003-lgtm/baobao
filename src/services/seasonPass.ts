import type { BaoWardrobe } from './db';
import { DEFAULT_WARDROBE } from './shopCatalog';

export const PASS_XP_PER_LEVEL = 80;
export const PASS_MAX_LEVEL = 40;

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
  id: 'pass-monthly' | 'pass-vvip' | 'jade-60' | 'jade-150' | 'jade-360' | 'jade-800';
  kind: 'pass' | 'jade';
  titleVi: string;
  subtitleVi: string;
  amountVnd: number;
  jadeAmount?: number;
  bonusJade?: number;
  bonusLevels?: number;
  vipExp: number;
  bonusTag?: string;
  featured?: boolean;
}

export const BILLING_PACKS: BillingPackSpec[] = [
  {
    id: 'pass-monthly',
    kind: 'pass',
    titleVi: 'Pass Tháng (30 ngày)',
    subtitleVi: 'Mở khóa toàn bộ 40 mốc hàng Pass: Full Set 5 món Nguyệt Thần + 4 món 3D + tặng ngay 60 Ngọc Tre',
    amountVnd: 59000,
    bonusJade: 60,
    bonusLevels: 0,
    vipExp: 59,
    bonusTag: 'PHỔ BIẾN',
    featured: true,
  },
  {
    id: 'pass-vvip',
    kind: 'pass',
    titleVi: 'Sổ VVIP Siêu Tốc (+20 Cấp)',
    subtitleVi: 'Mở Pass 30 ngày + tăng thẳng +20 Cấp Sổ Mùa ngay lập tức + tặng 150 Ngọc Tre + 149 EXP VIP',
    amountVnd: 149000,
    bonusJade: 150,
    bonusLevels: 20,
    vipExp: 149,
    bonusTag: '👑 VVIP +20 CẤP',
    featured: true,
  },
  {
    id: 'jade-60',
    kind: 'jade',
    titleVi: 'Túi 60 Ngọc Tre',
    subtitleVi: 'Mở nhanh vật phẩm Huyền thoại yêu thích + cộng 29 EXP VIP',
    amountVnd: 29000,
    jadeAmount: 60,
    vipExp: 29,
  },
  {
    id: 'jade-150',
    kind: 'jade',
    titleVi: 'Rương 150 Ngọc Tre',
    subtitleVi: 'Gồm 135 Ngọc + tặng thêm 15 Ngọc (+11%) + cộng 59 EXP VIP',
    amountVnd: 59000,
    jadeAmount: 150,
    vipExp: 59,
    bonusTag: '+11% THƯỞNG',
    featured: true,
  },
  {
    id: 'jade-360',
    kind: 'jade',
    titleVi: 'Kho Báu 360 Ngọc Tre',
    subtitleVi: 'Gồm 300 Ngọc + tặng thêm 60 Ngọc (+20%) + cộng 129 EXP VIP',
    amountVnd: 129000,
    jadeAmount: 360,
    vipExp: 129,
    bonusTag: '+20% THƯỞNG',
  },
  {
    id: 'jade-800',
    kind: 'jade',
    titleVi: 'Đại Tiệc 800 Ngọc Tre',
    subtitleVi: 'Gồm 600 Ngọc + tặng thêm 200 Ngọc (+33%) + cộng 249 EXP VIP',
    amountVnd: 249000,
    jadeAmount: 800,
    vipExp: 249,
    bonusTag: '+33% SIÊU HỜI',
  },
];

/** 40 mốc Sổ Mùa — đồng bộ 100% với `SEASON_PASS_TIERS` trên Cloudflare Worker. */
export const SEASON_PASS_TIERS: PassTierSpec[] = [
  { level: 1, free: { xu: 30 }, paid: { xu: 60, jade: 10 } },
  { level: 2, free: { xu: 30 }, paid: { xu: 65, jade: 10 } },
  { level: 3, free: { xu: 35 }, paid: { xu: 70, jade: 15 } },
  { level: 4, free: { xu: 35 }, paid: { xu: 75, jade: 15 } },
  { level: 5, free: { jade: 10 }, paid: { jade: 20, itemId: 'moon-boots' } },
  { level: 6, free: { xu: 40 }, paid: { xu: 80, jade: 15 } },
  { level: 7, free: { xu: 40 }, paid: { xu: 85, jade: 15 } },
  { level: 8, free: { freezes: 1 }, paid: { xu: 90, freezes: 1 } },
  { level: 9, free: { xu: 45 }, paid: { xu: 95, jade: 15 } },
  { level: 10, free: { jade: 10 }, paid: { xu: 80, itemId: 'boba-tea' } },
  { level: 11, free: { xu: 45 }, paid: { xu: 100, jade: 15 } },
  { level: 12, free: { xu: 50 }, paid: { xu: 100, jade: 20 } },
  { level: 13, free: { xu: 50 }, paid: { xu: 110, jade: 15 } },
  { level: 14, free: { xu: 55 }, paid: { xu: 110, freezes: 1 } },
  { level: 15, free: { jade: 10 }, paid: { jade: 25, itemId: 'moon-glasses' } },
  { level: 16, free: { xu: 55 }, paid: { xu: 120, jade: 15 } },
  { level: 17, free: { xu: 60 }, paid: { xu: 120, jade: 20 } },
  { level: 18, free: { xu: 60 }, paid: { xu: 130, jade: 15 } },
  { level: 19, free: { xu: 65 }, paid: { xu: 130, jade: 20 } },
  { level: 20, free: { jade: 10 }, paid: { xu: 100, itemId: 'red-sneakers' } },
  { level: 21, free: { xu: 65 }, paid: { xu: 140, jade: 20 } },
  { level: 22, free: { freezes: 1 }, paid: { xu: 140, freezes: 1 } },
  { level: 23, free: { xu: 70 }, paid: { xu: 150, jade: 20 } },
  { level: 24, free: { xu: 70 }, paid: { xu: 150, jade: 20 } },
  { level: 25, free: { jade: 15 }, paid: { jade: 25, itemId: 'moon-staff' } },
  { level: 26, free: { xu: 75 }, paid: { xu: 160, jade: 20 } },
  { level: 27, free: { xu: 75 }, paid: { xu: 160, jade: 25 } },
  { level: 28, free: { xu: 80 }, paid: { xu: 170, jade: 20 } },
  { level: 29, free: { xu: 80 }, paid: { xu: 170, freezes: 1 } },
  { level: 30, free: { jade: 15 }, paid: { xu: 120, itemId: 'bamboo-hat' } },
  { level: 31, free: { xu: 85 }, paid: { xu: 180, jade: 25 } },
  { level: 32, free: { xu: 85 }, paid: { xu: 180, jade: 25 } },
  { level: 33, free: { xu: 90 }, paid: { xu: 190, jade: 25 } },
  { level: 34, free: { freezes: 1 }, paid: { xu: 190, freezes: 1 } },
  { level: 35, free: { jade: 15 }, paid: { jade: 30, itemId: 'moon-robe' } },
  { level: 36, free: { xu: 95 }, paid: { xu: 200, jade: 25 } },
  { level: 37, free: { xu: 95 }, paid: { xu: 210, jade: 25 } },
  { level: 38, free: { xu: 100 }, paid: { xu: 150, itemId: 'xe-may' } },
  { level: 39, free: { xu: 110 }, paid: { xu: 240, jade: 30 } },
  { level: 40, free: { xu: 150, jade: 20 }, paid: { xu: 300, jade: 40, itemId: 'moon-crown' } },
];

export const MOON_SET_ITEM_IDS = [
  'moon-boots',
  'moon-glasses',
  'moon-staff',
  'moon-robe',
  'moon-crown',
] as const;

export const PASS_BONUS_NORMAL_ITEM_IDS = [
  'boba-tea',
  'red-sneakers',
  'bamboo-hat',
  'xe-may',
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
