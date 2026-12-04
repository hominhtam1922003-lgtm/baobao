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
  emblem: string;
  xuBonusPct: number;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  badgeGlow: string;
  shimmer?: boolean;
  prismatic?: boolean;
  reward: VipTierReward;
}

/**
 * 15 mốc VIP Yubao (khớp 100% với `VIP_TIERS` trên Cloudflare Worker).
 * Cách tích điểm:
 * - Mọi giao dịch nạp tiền (mua Ngọc, Pass Tháng hoặc Sổ VVIP): 1.000đ = +1 điểm VIP.
 * - Hoặc tích lũy đủ số Ngọc tương ứng (tự tính theo giá trị lớn hơn giữa điểm nạp và Ngọc hiện có).
 */
export const VIP_TIERS: readonly VipTierSpec[] = [
  {
    level: 1,
    minExp: 29,
    titleVi: 'Tân Thủ Ngọc',
    emblem: '🥉',
    xuBonusPct: 5,
    badgeBg: 'linear-gradient(135deg,#B45309 0%,#EA8A2F 55%,#FCD34D 100%)',
    badgeText: '#FFFFFF',
    badgeBorder: '#92400E',
    badgeGlow: '0 3px 10px rgba(234, 138, 47, 0.35)',
    reward: { xu: 120, jade: 10, freezes: 0 },
  },
  {
    level: 2,
    minExp: 59,
    titleVi: 'Trúc Xanh',
    emblem: '🎋',
    xuBonusPct: 10,
    badgeBg: 'linear-gradient(135deg,#047857 0%,#10B981 55%,#6EE7B7 100%)',
    badgeText: '#FFFFFF',
    badgeBorder: '#065F46',
    badgeGlow: '0 3px 12px rgba(16, 185, 129, 0.4)',
    reward: { xu: 200, jade: 20, freezes: 1 },
  },
  {
    level: 3,
    minExp: 150,
    titleVi: 'Thanh Long',
    emblem: '💠',
    xuBonusPct: 15,
    badgeBg: 'linear-gradient(135deg,#1D4ED8 0%,#0EA5E9 55%,#7DD3FC 100%)',
    badgeText: '#FFFFFF',
    badgeBorder: '#1E40AF',
    badgeGlow: '0 3px 14px rgba(14, 165, 233, 0.45)',
    shimmer: true,
    reward: { xu: 300, jade: 35, freezes: 1 },
  },
  {
    level: 4,
    minExp: 300,
    titleVi: 'Kim Lân',
    emblem: '🔮',
    xuBonusPct: 20,
    badgeBg: 'linear-gradient(135deg,#5B21B6 0%,#8B5CF6 52%,#E879F9 100%)',
    badgeText: '#FFFFFF',
    badgeBorder: '#4C1D95',
    badgeGlow: '0 4px 16px rgba(139, 92, 246, 0.48)',
    shimmer: true,
    reward: { xu: 450, jade: 55, freezes: 2 },
  },
  {
    level: 5,
    minExp: 500,
    titleVi: 'Phượng Hoàng',
    emblem: '🔥',
    xuBonusPct: 25,
    badgeBg: 'linear-gradient(135deg,#B91C1C 0%,#F97316 50%,#FDE047 100%)',
    badgeText: '#FFFFFF',
    badgeBorder: '#991B1B',
    badgeGlow: '0 4px 18px rgba(249, 115, 22, 0.52)',
    shimmer: true,
    reward: { xu: 650, jade: 80, freezes: 2 },
  },
  {
    level: 6,
    minExp: 800,
    titleVi: 'Nguyệt Vương',
    emblem: '🌙',
    xuBonusPct: 30,
    badgeBg: 'linear-gradient(135deg,#9D174D 0%,#EC4899 48%,#8B5CF6 100%)',
    badgeText: '#FFFBEB',
    badgeBorder: '#FDE68A',
    badgeGlow: '0 4px 18px rgba(236, 72, 153, 0.52)',
    shimmer: true,
    reward: { xu: 900, jade: 110, freezes: 3 },
  },
  {
    level: 7,
    minExp: 1200,
    titleVi: 'Tinh Vân',
    emblem: '✨',
    xuBonusPct: 35,
    badgeBg: 'linear-gradient(135deg,#1E1B4B 0%,#3B82F6 50%,#38BDF8 100%)',
    badgeText: '#F0F9FF',
    badgeBorder: '#93C5FD',
    badgeGlow: '0 4px 20px rgba(59, 130, 246, 0.55)',
    shimmer: true,
    reward: { xu: 1200, jade: 150, freezes: 3 },
  },
  {
    level: 8,
    minExp: 1800,
    titleVi: 'Bạch Hổ',
    emblem: '🐯',
    xuBonusPct: 40,
    badgeBg: 'linear-gradient(135deg,#334155 0%,#94A3B8 50%,#F8FAFC 100%)',
    badgeText: '#0F172A',
    badgeBorder: '#CBD5E1',
    badgeGlow: '0 4px 20px rgba(148, 163, 184, 0.58)',
    shimmer: true,
    reward: { xu: 1500, jade: 200, freezes: 4 },
  },
  {
    level: 9,
    minExp: 2500,
    titleVi: 'Chu Tước',
    emblem: '🦅',
    xuBonusPct: 45,
    badgeBg: 'linear-gradient(135deg,#7F1D1D 0%,#DC2626 48%,#FB923C 100%)',
    badgeText: '#FFFBEB',
    badgeBorder: '#FBBF24',
    badgeGlow: '0 4px 22px rgba(220, 38, 38, 0.58)',
    shimmer: true,
    reward: { xu: 1900, jade: 260, freezes: 4 },
  },
  {
    level: 10,
    minExp: 3500,
    titleVi: 'Huyền Vũ',
    emblem: '🛡️',
    xuBonusPct: 50,
    badgeBg: 'linear-gradient(135deg,#064E3B 0%,#0D9488 50%,#34D399 100%)',
    badgeText: '#ECFDF5',
    badgeBorder: '#FCD34D',
    badgeGlow: '0 4px 22px rgba(13, 148, 136, 0.58)',
    shimmer: true,
    reward: { xu: 2400, jade: 330, freezes: 5 },
  },
  {
    level: 11,
    minExp: 5000,
    titleVi: 'Thiên Long',
    emblem: '⚡',
    xuBonusPct: 55,
    badgeBg: 'linear-gradient(120deg,#06B6D4 0%,#6366F1 35%,#EC4899 70%,#F59E0B 100%)',
    badgeText: '#FFFFFF',
    badgeBorder: '#FEF08A',
    badgeGlow: '0 4px 22px rgba(99, 102, 241, 0.6)',
    shimmer: true,
    prismatic: true,
    reward: { xu: 3000, jade: 420, freezes: 5 },
  },
  {
    level: 12,
    minExp: 7000,
    titleVi: 'Tinh Hoàng',
    emblem: '🌟',
    xuBonusPct: 60,
    badgeBg: 'linear-gradient(135deg,#78350F 0%,#D97706 45%,#FDE047 100%)',
    badgeText: '#FFFBEB',
    badgeBorder: '#FEF08A',
    badgeGlow: '0 4px 24px rgba(217, 119, 6, 0.64)',
    shimmer: true,
    reward: { xu: 3800, jade: 520, freezes: 6 },
  },
  {
    level: 13,
    minExp: 10000,
    titleVi: 'Cửu Thiên',
    emblem: '🌌',
    xuBonusPct: 65,
    badgeBg: 'linear-gradient(120deg,#1E1B4B 0%,#7C3AED 36%,#EC4899 72%,#38BDF8 100%)',
    badgeText: '#FFFFFF',
    badgeBorder: '#E879F9',
    badgeGlow: '0 4px 24px rgba(124, 58, 237, 0.65)',
    shimmer: true,
    prismatic: true,
    reward: { xu: 4800, jade: 650, freezes: 7 },
  },
  {
    level: 14,
    minExp: 15000,
    titleVi: 'Thánh Hoàng',
    emblem: '🏆',
    xuBonusPct: 72,
    badgeBg: 'linear-gradient(135deg,#831843 0%,#E11D48 42%,#F59E0B 82%,#FEF08A 100%)',
    badgeText: '#FFFBEB',
    badgeBorder: '#FDE047',
    badgeGlow: '0 4px 26px rgba(225, 29, 72, 0.66)',
    shimmer: true,
    reward: { xu: 6000, jade: 850, freezes: 8 },
  },
  {
    level: 15,
    minExp: 22000,
    titleVi: 'Chí Tôn Bao',
    emblem: '👑',
    xuBonusPct: 80,
    badgeBg: 'linear-gradient(125deg,#09090B 0%,#27272A 32%,#B45309 64%,#FDE047 86%,#18181B 100%)',
    badgeText: '#FEF08A',
    badgeBorder: '#F59E0B',
    badgeGlow: '0 4px 28px rgba(245, 158, 11, 0.75)',
    shimmer: true,
    prismatic: true,
    reward: { xu: 8000, jade: 1200, freezes: 10 },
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

/**
 * Làn 1.5 (N-022): Tính tiến độ VIP chỉ từ `vipExp` (tích lũy nạp tiền) và `jadePaid` (Ngọc nạp thật).
 * TUYỆT ĐỐI KHÔNG truyền Ngọc Khóa / tổng `jadeCoins` vào tham số thứ 2!
 */
export function computeVipProgress(vipExpRaw = 0, jadePaidRaw = 0): VipProgressInfo {
  const vipExp = Math.max(0, Math.floor(Number(vipExpRaw) || 0));
  const jadePaid = Math.max(0, Math.floor(Number(jadePaidRaw) || 0));
  const effectiveExp = Math.max(vipExp, jadePaid);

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
  const cls = [
    'vip-badge',
    `vip-lv-${tier.level}`,
    tier.shimmer ? 'is-shimmer' : '',
    tier.prismatic ? 'is-prismatic' : '',
  ]
    .filter(Boolean)
    .join(' ');
  const pad = compact ? '3px 9px' : '4px 11px';
  const fs = compact ? '11.5px' : '12.5px';
  return `<span class="${cls}" style="padding:${pad};font-size:${fs};background:${tier.badgeBg};color:${tier.badgeText};border-color:${tier.badgeBorder};box-shadow:${tier.badgeGlow};">${tier.emblem} VIP ${tier.level}${compact ? '' : ` — ${escapeHtml(tier.titleVi)}`}</span>`;
}

/**
 * Huy hiệu VIP nổi bật hiển thị ngay dưới tên người học trong Hồ sơ.
 * Mỗi cấp VIP 1..15 có biểu tượng, dải màu ánh kim, hào quang và hiệu ứng lướt sáng riêng;
 * khi ở VIP 0 vẫn hiện khung gọn gàng dẫn thẳng tới trang Đặc quyền VIP.
 */
export function renderVipProfileCrestHtml(vip: VipProgressInfo): string {
  if (!vip.currentTier) {
    return `<button type="button" class="vip-crest vip-lv-0" data-open-vip title="Xem đặc quyền VIP 1 — VIP ${VIP_MAX_LEVEL}">
      <span class="vip-crest-emblem">👑</span>
      <span class="vip-crest-main"><strong>VIP 0</strong> · ${vip.effectiveExp}/29 EXP</span>
      <span class="vip-crest-cta">Đặc quyền VIP →</span>
    </button>`;
  }
  const t = vip.currentTier;
  const cls = [
    'vip-crest',
    `vip-lv-${t.level}`,
    t.shimmer ? 'is-shimmer' : '',
    t.prismatic ? 'is-prismatic' : '',
  ]
    .filter(Boolean)
    .join(' ');
  return `<button type="button" class="${cls}" data-open-vip title="Đặc quyền VIP ${t.level} — ${escapeHtml(t.titleVi)} (+${t.xuBonusPct}% Xu học bài)" style="background:${t.badgeBg};color:${t.badgeText};border-color:${t.badgeBorder};box-shadow:${t.badgeGlow};">
    <span class="vip-crest-emblem">${t.emblem}</span>
    <span class="vip-crest-main"><strong>VIP ${t.level}</strong> · ${escapeHtml(t.titleVi)}</span>
    <span class="vip-crest-bonus">+${t.xuBonusPct}% Xu</span>
  </button>`;
}
