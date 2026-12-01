import { escapeHtml } from '../utils/html';

export interface VipTierReward {
  xu: number;
  jade: number;
  freezes: number;
}

export interface VipTierSpec {
  level: number;
  minExp: number;
  titleVi: string;
  xuBonusPct: number;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  reward: VipTierReward;
}

/**
 * 8 mốc VIP Yubao (khớp 100% với `VIP_TIERS` trên Cloudflare Worker).
 * Cách tích điểm:
 * - Mọi giao dịch nạp tiền (mua Ngọc Tre hoặc mua Sổ Mùa / Pass Tháng): 1.000đ = +1 điểm VIP.
 * - Hoặc tích lũy đủ số Ngọc Tre tương ứng (tự tính theo giá trị lớn hơn giữa điểm nạp và Ngọc Tre hiện có).
 */
export const VIP_TIERS: readonly VipTierSpec[] = [
  {
    level: 1,
    minExp: 29,
    titleVi: 'Tân Thủ Ngọc',
    xuBonusPct: 5,
    badgeBg: 'linear-gradient(135deg,#CD7F32,#F59E0B)',
    badgeText: '#FFFFFF',
    badgeBorder: '#B45309',
    reward: { xu: 120, jade: 10, freezes: 0 },
  },
  {
    level: 2,
    minExp: 59,
    titleVi: 'Trúc Xanh',
    xuBonusPct: 10,
    badgeBg: 'linear-gradient(135deg,#10B981,#059669)',
    badgeText: '#FFFFFF',
    badgeBorder: '#047857',
    reward: { xu: 200, jade: 20, freezes: 1 },
  },
  {
    level: 3,
    minExp: 150,
    titleVi: 'Thanh Long',
    xuBonusPct: 15,
    badgeBg: 'linear-gradient(135deg,#0EA5E9,#2563EB)',
    badgeText: '#FFFFFF',
    badgeBorder: '#1D4ED8',
    reward: { xu: 350, jade: 35, freezes: 1 },
  },
  {
    level: 4,
    minExp: 300,
    titleVi: 'Kim Lân',
    xuBonusPct: 20,
    badgeBg: 'linear-gradient(135deg,#8B5CF6,#6D28D9)',
    badgeText: '#FFFFFF',
    badgeBorder: '#5B21B6',
    reward: { xu: 550, jade: 60, freezes: 2 },
  },
  {
    level: 5,
    minExp: 600,
    titleVi: 'Phượng Hoàng',
    xuBonusPct: 25,
    badgeBg: 'linear-gradient(135deg,#F59E0B,#EF4444)',
    badgeText: '#FFFFFF',
    badgeBorder: '#DC2626',
    reward: { xu: 850, jade: 100, freezes: 2 },
  },
  {
    level: 6,
    minExp: 1000,
    titleVi: 'Nguyệt Vương',
    xuBonusPct: 30,
    badgeBg: 'linear-gradient(135deg,#EC4899,#9333EA)',
    badgeText: '#FFFBEB',
    badgeBorder: '#7E22CE',
    reward: { xu: 1200, jade: 150, freezes: 3 },
  },
  {
    level: 7,
    minExp: 1800,
    titleVi: 'Thiên Long',
    xuBonusPct: 35,
    badgeBg: 'linear-gradient(135deg,#06B6D4,#6366F1,#EC4899)',
    badgeText: '#FFFFFF',
    badgeBorder: '#4F46E5',
    reward: { xu: 1800, jade: 220, freezes: 4 },
  },
  {
    level: 8,
    minExp: 3000,
    titleVi: 'Chí Tôn Bao',
    xuBonusPct: 40,
    badgeBg: 'linear-gradient(135deg,#18181B,#3F3F46,#F59E0B)',
    badgeText: '#FDE68A',
    badgeBorder: '#F59E0B',
    reward: { xu: 3000, jade: 350, freezes: 5 },
  },
];

export const VIP_MAX_LEVEL = VIP_TIERS[VIP_TIERS.length - 1].level;

export interface VipProgressInfo {
  level: number;
  effectiveExp: number;
  currentTier: VipTierSpec | null;
  nextTier: VipTierSpec | null;
  xuBonusPct: number;
  pct: number;
  remainingToNext: number;
}

export function computeVipProgress(vipExpRaw = 0, jadeCoinsRaw = 0): VipProgressInfo {
  const vipExp = Math.max(0, Math.floor(Number(vipExpRaw) || 0));
  const jade = Math.max(0, Math.floor(Number(jadeCoinsRaw) || 0));
  const effectiveExp = Math.max(vipExp, jade);

  let currentTier: VipTierSpec | null = null;
  for (const tier of VIP_TIERS) {
    if (effectiveExp >= tier.minExp) currentTier = tier;
  }

  const level = currentTier ? currentTier.level : 0;
  const nextTier = VIP_TIERS.find((t) => t.level === level + 1) ?? null;
  const prevMin = currentTier ? currentTier.minExp : 0;
  const pct = !nextTier
    ? 100
    : Math.max(0, Math.min(100, Math.round(((effectiveExp - prevMin) / Math.max(1, nextTier.minExp - prevMin)) * 100)));

  return {
    level,
    effectiveExp,
    currentTier,
    nextTier,
    xuBonusPct: currentTier ? currentTier.xuBonusPct : 0,
    pct,
    remainingToNext: nextTier ? Math.max(0, nextTier.minExp - effectiveExp) : 0,
  };
}

export function getVipXuBonusPct(vipExp = 0, jadeCoins = 0): number {
  return computeVipProgress(vipExp, jadeCoins).xuBonusPct;
}

export function renderVipBadgeHtml(level: number, compact = false): string {
  const tier = VIP_TIERS.find((t) => t.level === level);
  if (!tier) return '';
  const pad = compact ? '2px 8px' : '4px 10px';
  const fs = compact ? '11.5px' : '12.5px';
  return `<span class="vip-badge" style="display:inline-flex;align-items:center;gap:4px;padding:${pad};border-radius:999px;font-size:${fs};font-weight:900;background:${tier.badgeBg};color:${tier.badgeText};border:1.5px solid ${tier.badgeBorder};box-shadow:0 2px 8px rgba(0,0,0,0.14);white-space:nowrap;">👑 VIP ${tier.level}${compact ? '' : ` — ${escapeHtml(tier.titleVi)}`}</span>`;
}
