/**
 * Bộ dựng Nhân vật Người Chibi 2D Khớp Động (Chuẩn Style Brief Hướng 1 — Viền #352832 & Cel-Shading Ấm):
 * - Viền nâu đậm #352832, nét đều bo tròn đầu nét (tuyệt đối không dùng #000000).
 * - Đổ bóng cel-shading 2–3 tông ấm (base + bóng 1 lớp + highlight nhỏ), bảng màu pastel ấm đồng bộ 26 tòa nhà mới.
 * - Tỉ lệ chuẩn khuôn duyệt: đầu/thân nam ≈ 43.1%, nữ ≈ 45.7%, pivot chân (0.5, 1.0), trục cổ headAnchor.
 * - Giữ trọn 126+ món thời trang & chuyển động thật 60fps (đi/chạy/đạp xe/ngồi xe/phi kiếm).
 */

import { drawPetSpriteIfAvailable } from './assetLoader';
import { getComposedV4Character } from './v4CharacterCompositor';
import {
  facingToSpriteDir,
  type AvatarGender,
  type ChibiAvatarConfig,
  type FacingDir,
  type LeftPropId,
  type PetSpecies,
  type RiderPose,
  type RightPropId,
  type SpriteDir,
  type TwoHandPropId,
  type WorldEmote,
} from './types';

export const RIG_INK = '#352832';
const INK = RIG_INK;
const INK_SOFT = 'rgba(53, 40, 50, 0.30)';
const LINE_OUTLINE = 1.85;
const LINE_INNER = 1.25;

/** Thông số tỉ lệ chuẩn khuôn đã duyệt (Pivot chân (0.5, 1.0), trục cổ headAnchor). */
export const RIG_PROPORTIONS = {
  male: {
    legTopY: -19.2,
    shoulderY: -42.8,
    headAnchorY: -46.2,
    headScale: 0.875, // đầu 35.0 / tổng 81.2 = 43.1%
    totalHeight: 81.2,
    headRatio: 35.0 / 81.2,
  },
  female: {
    legTopY: -18.0,
    shoulderY: -40.0,
    headAnchorY: -43.2,
    headScale: 0.91, // đầu 36.4 / tổng 79.6 = 45.7%
    totalHeight: 79.6,
    headRatio: 36.4 / 79.6,
  },
} as const;

/** Làn 6: Cache CanvasGradient theo ctx để loại bỏ tạo gradient lặp 60 lần/giây trên mỗi nhân vật */
const GRADIENT_CACHE = new WeakMap<CanvasRenderingContext2D, Map<string, CanvasGradient>>();

function cachedGradient(
  ctx: CanvasRenderingContext2D,
  key: string,
  factory: () => CanvasGradient,
): CanvasGradient {
  let map = GRADIENT_CACHE.get(ctx);
  if (!map) {
    map = new Map<string, CanvasGradient>();
    GRADIENT_CACHE.set(ctx, map);
  }
  let g = map.get(key);
  if (!g) {
    if (map.size > 400) map.clear();
    g = factory();
    map.set(key, g);
  }
  return g;
}

export interface CharacterRenderOpts {
  dir: FacingDir;
  pose: RiderPose;
  walking: boolean;
  time: number;
  phase?: number;
  pedalAngle?: number;
  emote?: WorldEmote;
  scale?: number;
  hideShadow?: boolean;
  hideShoes?: boolean;
  hideProp?: boolean;
  /** Kỹ thuật kẹp lớp (Z-Order) khi ngồi lái xe: 'farLimbs' vẽ tay/chân bên xa SAU thân xe; 'main' vẽ thân + đầu + tay/chân bên gần TRƯỚC thân xe */
  renderLayer?: 'all' | 'farLimbs' | 'main';
  /** Bật chế độ phát trực tiếp 46 strip khuôn thân V4 (`public/characters/sheets/`) để đối chiếu chuyển động trước khi có gói lớp đồ. */
  useBaseSpriteFrame?: boolean;
}

interface OutfitPalette {
  topMain: string;
  topShade: string;
  topTrim: string;
  bottomMain: string;
  bottomShade: string;
  isDressFemale: boolean;
  isHanfu: boolean;
  isQipao: boolean;
  isTang: boolean;
  isCyber?: boolean;
  isRoyal?: boolean;
  sleeveWide: boolean;
}

const OUTFIT_PALETTES: Record<ChibiAvatarConfig['outfit'], OutfitPalette> = {
  modern_mint: {
    topMain: '#FFF7E8',
    topShade: '#E9D9C3',
    topTrim: '#45B89E',
    bottomMain: '#3D6E6B',
    bottomShade: '#2B514F',
    isDressFemale: false,
    isHanfu: false,
    isQipao: false,
    isTang: false,
    sleeveWide: false,
  },
  hanfu_blue: {
    topMain: '#C7E4F6',
    topShade: '#97C5E3',
    topTrim: '#FFF8EE',
    bottomMain: '#4B6B91',
    bottomShade: '#354F70',
    isDressFemale: true,
    isHanfu: true,
    isQipao: false,
    isTang: false,
    sleeveWide: true,
  },
  hanfu_sakura: {
    topMain: '#FCE0E6',
    topShade: '#E9B2C0',
    topTrim: '#FFF8F4',
    bottomMain: '#A85772',
    bottomShade: '#823D56',
    isDressFemale: true,
    isHanfu: true,
    isQipao: false,
    isTang: false,
    sleeveWide: true,
  },
  qipao_red: {
    topMain: '#E25B6F',
    topShade: '#BA3F54',
    topTrim: '#F6CC63',
    bottomMain: '#47394F',
    bottomShade: '#33283B',
    isDressFemale: true,
    isHanfu: false,
    isQipao: true,
    isTang: false,
    sleeveWide: false,
  },
  tang_gold: {
    topMain: '#D84E60',
    topShade: '#AE3648',
    topTrim: '#F6CC63',
    bottomMain: '#3E394F',
    bottomShade: '#2C283B',
    isDressFemale: false,
    isHanfu: false,
    isQipao: false,
    isTang: true,
    sleeveWide: false,
  },
  school_navy: {
    topMain: '#476594',
    topShade: '#334C75',
    topTrim: '#FFF8EE',
    bottomMain: '#374A6B',
    bottomShade: '#273652',
    isDressFemale: true,
    isHanfu: false,
    isQipao: false,
    isTang: false,
    sleeveWide: false,
  },
  kungfu_jade: {
    topMain: '#3B9682',
    topShade: '#297263',
    topTrim: '#F6CC63',
    bottomMain: '#2C6157',
    bottomShade: '#1F4840',
    isDressFemale: false,
    isHanfu: false,
    isQipao: false,
    isTang: true,
    sleeveWide: false,
  },
  street_pink: {
    topMain: '#F8B5C4',
    topShade: '#DF8FA4',
    topTrim: '#FFF8F0',
    bottomMain: '#4C5A7E',
    bottomShade: '#374261',
    isDressFemale: false,
    isHanfu: false,
    isQipao: false,
    isTang: false,
    sleeveWide: false,
  },
  hoodie_panda: {
    topMain: '#FFF9F0',
    topShade: '#E6DDD0',
    topTrim: '#403442',
    bottomMain: '#43394A',
    bottomShade: '#312838',
    isDressFemale: false,
    isHanfu: false,
    isQipao: false,
    isTang: false,
    sleeveWide: false,
  },
  sweater_bear: {
    topMain: '#E4B689',
    topShade: '#C69364',
    topTrim: '#FFF4E2',
    bottomMain: '#694D3E',
    bottomShade: '#4E372B',
    isDressFemale: false,
    isHanfu: false,
    isQipao: false,
    isTang: false,
    sleeveWide: false,
  },
  blazer_cream: {
    topMain: '#FDF2DE',
    topShade: '#E3D0B5',
    topTrim: '#C94D62',
    bottomMain: '#4B465E',
    bottomShade: '#363247',
    isDressFemale: true,
    isHanfu: false,
    isQipao: false,
    isTang: false,
    sleeveWide: false,
  },
  kimono_indigo: {
    topMain: '#4B6A94',
    topShade: '#354F73',
    topTrim: '#C4E4F5',
    bottomMain: '#34445E',
    bottomShade: '#253247',
    isDressFemale: true,
    isHanfu: true,
    isQipao: false,
    isTang: false,
    sleeveWide: true,
  },
  street_cyber: {
    topMain: '#3E4761',
    topShade: '#2B3247',
    topTrim: '#5CE0C6',
    bottomMain: '#30374D',
    bottomShade: '#222738',
    isDressFemale: false,
    isHanfu: false,
    isQipao: false,
    isTang: false,
    isCyber: true,
    sleeveWide: false,
  },
  royal_scholar: {
    topMain: '#D4485B',
    topShade: '#A63143',
    topTrim: '#F6CC63',
    bottomMain: '#42354C',
    bottomShade: '#2F2538',
    isDressFemale: true,
    isHanfu: true,
    isQipao: false,
    isTang: false,
    isRoyal: true,
    sleeveWide: true,
  },
  dunhuang_silk: {
    topMain: '#F2BC63',
    topShade: '#D39741',
    topTrim: '#45B89E',
    bottomMain: '#C95A63',
    bottomShade: '#9C3F48',
    isDressFemale: true,
    isHanfu: true,
    isQipao: false,
    isTang: false,
    isRoyal: true,
    sleeveWide: true,
  },
  cheongsam_jade: {
    topMain: '#48B59C',
    topShade: '#328C78',
    topTrim: '#F7D774',
    bottomMain: '#2F6B60',
    bottomShade: '#214E46',
    isDressFemale: true,
    isHanfu: false,
    isQipao: true,
    isTang: false,
    sleeveWide: false,
  },
  hanfu_midnight: {
    topMain: '#4A5785',
    topShade: '#343E66',
    topTrim: '#F7D88B',
    bottomMain: '#323859',
    bottomShade: '#242945',
    isDressFemale: true,
    isHanfu: true,
    isQipao: false,
    isTang: false,
    sleeveWide: true,
  },
  detective_trench: {
    topMain: '#DCB98D',
    topShade: '#BA9468',
    topTrim: '#6A4938',
    bottomMain: '#524642',
    bottomShade: '#3C322F',
    isDressFemale: false,
    isHanfu: false,
    isQipao: false,
    isTang: false,
    sleeveWide: false,
  },
  sporty_panda: {
    topMain: '#FFF9EF',
    topShade: '#E3DCD0',
    topTrim: '#45B89E',
    bottomMain: '#3D4459',
    bottomShade: '#2B3142',
    isDressFemale: false,
    isHanfu: false,
    isQipao: false,
    isTang: false,
    sleeveWide: false,
  },
  maid_cafe_rose: {
    topMain: '#F29AB0',
    topShade: '#D4738C',
    topTrim: '#FFF8F4',
    bottomMain: '#FFF4F6',
    bottomShade: '#EBD6DC',
    isDressFemale: true,
    isHanfu: false,
    isQipao: false,
    isTang: false,
    sleeveWide: false,
  },
};

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function shadeHex(hex: string, factor: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  if (factor < 1) {
    // Cel-shading ấm: hơi kéo bóng về tông nâu-mận ấm (#5E3644) thay vì tối xám đục
    const t = Math.min(1, (1 - factor) * 1.15);
    const warmR = Math.round(r * factor * 0.88 + 94 * t * 0.45);
    const warmG = Math.round(g * factor * 0.84 + 54 * t * 0.36);
    const warmB = Math.round(b * factor * 0.85 + 68 * t * 0.40);
    r = Math.max(0, Math.min(255, warmR));
    g = Math.max(0, Math.min(255, warmG));
    b = Math.max(0, Math.min(255, warmB));
  } else {
    // Highlight ấm: kéo nhẹ về kem sáng #FFF6E6
    const t = Math.min(0.65, (factor - 1) * 1.1);
    r = Math.max(0, Math.min(255, Math.round(r + (255 - r) * t)));
    g = Math.max(0, Math.min(255, Math.round(g + (246 - g) * t)));
    b = Math.max(0, Math.min(255, Math.round(b + (230 - b) * t)));
  }
  return `rgb(${r},${g},${b})`;
}

// ============================================================================
// 1. HÀO QUANG (9 LOẠI AURA)
// ============================================================================
function drawAura(ctx: CanvasRenderingContext2D, aura: ChibiAvatarConfig['aura'], t: number, front: boolean) {
  if (aura === 'none') return;
  ctx.save();
  if (!front) {
    if (aura === 'jade_runes' || aura === 'phoenix_rings' || aura === 'galaxy_orbit') {
      ctx.strokeStyle =
        aura === 'phoenix_rings'
          ? 'rgba(255, 138, 60, 0.82)'
          : aura === 'galaxy_orbit'
            ? 'rgba(155, 114, 207, 0.82)'
            : 'rgba(61, 242, 208, 0.78)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, -2, 31, 9.8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = aura === 'galaxy_orbit' ? 'rgba(126, 224, 255, 0.78)' : 'rgba(255, 212, 82, 0.78)';
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.ellipse(0, -2, 23, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const glowColor =
      aura === 'golden_stars' || aura === 'phoenix_rings'
        ? '255, 214, 96'
        : aura === 'sakura_petals' || aura === 'rainbow_hearts' || aura === 'butterfly_dream'
          ? '255, 160, 205'
          : aura === 'frost_crystals'
            ? '130, 225, 255'
            : aura === 'dragon_flames'
              ? '255, 120, 62'
              : aura === 'music_notes' || aura === 'galaxy_orbit'
                ? '165, 138, 255'
                : '46, 213, 167';
    const grad = cachedGradient(ctx, `aura:${glowColor}`, () => {
      const g = ctx.createRadialGradient(0, -30, 5, 0, -30, 44);
      g.addColorStop(0, `rgba(${glowColor}, 0.40)`);
      g.addColorStop(1, `rgba(${glowColor}, 0)`);
      return g;
    });
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, -30, 44, 34, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const count = aura === 'dragon_flames' ? 5 : 4;
    for (let i = 0; i < count; i++) {
      const a = t * 2.1 + (i * Math.PI * 2) / count;
      const rx = Math.cos(a) * 26;
      const ry = -30 + Math.sin(a * 1.3) * 16;
      ctx.save();
      ctx.translate(rx, ry);
      if (aura === 'golden_stars') {
        ctx.fillStyle = '#FFE066';
        ctx.strokeStyle = '#C98A1A';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (aura === 'sakura_petals') {
        ctx.rotate(a);
        ctx.fillStyle = '#FF9EBB';
        ctx.beginPath();
        ctx.ellipse(0, 0, 4.2, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (aura === 'frost_crystals') {
        ctx.rotate(t + i);
        ctx.strokeStyle = '#AEEBFF';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-4, 0);
        ctx.lineTo(4, 0);
        ctx.moveTo(0, -4);
        ctx.lineTo(0, 4);
        ctx.stroke();
      } else if (aura === 'dragon_flames') {
        const rise = ((t * 28 + i * 15) % 34) - 16;
        ctx.translate(0, -rise * 0.5);
        ctx.fillStyle = i % 2 === 0 ? '#FF6B35' : '#FFD046';
        ctx.beginPath();
        ctx.moveTo(0, -5);
        ctx.quadraticCurveTo(4, 1, 0, 4);
        ctx.quadraticCurveTo(-4, 1, 0, -5);
        ctx.fill();
      } else if (aura === 'rainbow_hearts') {
        const cols = ['#FF6B8A', '#FFD046', '#4EA8DE', '#9B72CF'];
        ctx.fillStyle = cols[i % cols.length];
        ctx.font = '9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('❤', 0, 3);
      } else if (aura === 'music_notes') {
        ctx.fillStyle = i % 2 === 0 ? '#8D72CC' : '#EE5270';
        ctx.font = '800 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(i % 2 === 0 ? '♪' : '♫', 0, 3);
      } else if (aura === 'jade_runes') {
        ctx.fillStyle = '#3DF2D0';
        ctx.beginPath();
        ctx.moveTo(0, -3.5);
        ctx.lineTo(3, 0);
        ctx.lineTo(0, 3.5);
        ctx.lineTo(-3, 0);
        ctx.closePath();
        ctx.fill();
      } else if (aura === 'phoenix_rings') {
        ctx.rotate(a);
        ctx.fillStyle = i % 2 === 0 ? '#FF6B35' : '#FFE066';
        ctx.beginPath();
        ctx.ellipse(0, 0, 5.2, 2.2, 0.3, 0, Math.PI * 2);
        ctx.fill();
      } else if (aura === 'butterfly_dream') {
        const wingFlap = 0.65 + Math.abs(Math.sin(t * 10 + i)) * 0.45;
        ctx.fillStyle = i % 2 === 0 ? '#FF9EBB' : '#B8A8FF';
        ctx.beginPath();
        ctx.ellipse(-2.5, 0, 3.2 * wingFlap, 2.2, -0.3, 0, Math.PI * 2);
        ctx.ellipse(2.5, 0, 3.2 * wingFlap, 2.2, 0.3, 0, Math.PI * 2);
        ctx.fill();
      } else if (aura === 'galaxy_orbit') {
        ctx.fillStyle = i % 2 === 0 ? '#9EE7FF' : '#FFE082';
        ctx.beginPath();
        ctx.moveTo(0, -4.5);
        ctx.lineTo(1.2, -1.2);
        ctx.lineTo(4.5, 0);
        ctx.lineTo(1.2, 1.2);
        ctx.lineTo(0, 4.5);
        ctx.lineTo(-1.2, 1.2);
        ctx.lineTo(-4.5, 0);
        ctx.lineTo(-1.2, -1.2);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.rotate(a);
        ctx.fillStyle = '#19C29F';
        ctx.beginPath();
        ctx.ellipse(0, 0, 4.8, 2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
  ctx.restore();
}

// ============================================================================
// 2. PHỤ KIỆN LƯNG (11 MÓN: CÁNH · BALO · KIẾM LƯNG · DẢI LỤA · JETPACK)
// ============================================================================
function drawWings(ctx: CanvasRenderingContext2D, wing: ChibiAvatarConfig['wing'], dir: SpriteDir, t: number) {
  if (wing === 'none') return;
  const flap = Math.sin(t * 6.5) * 0.12;
  ctx.save();
  ctx.translate(0, -30);

  if (wing === 'bamboo_backpack') {
    const bx = dir === 'side' ? -13 : 0;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.fillStyle = '#D9A05B';
    roundRectPath(ctx, bx - 9, -8, 18, 20, 5);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(92, 54, 24, 0.42)';
    ctx.beginPath();
    ctx.moveTo(bx - 8, -1);
    ctx.lineTo(bx + 8, -1);
    ctx.moveTo(bx - 8, 5);
    ctx.lineTo(bx + 8, 5);
    ctx.stroke();
    // Cuộn sách thò ra từ balo tre
    ctx.fillStyle = '#FFF7DE';
    ctx.strokeStyle = INK;
    roundRectPath(ctx, bx - 6, -15, 5, 9, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#25B88E';
    ctx.beginPath();
    ctx.ellipse(bx + 5, -13, 5, 2.5, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (wing === 'panda_plush_bag') {
    const bx = dir === 'side' ? -12 : 0;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.fillStyle = '#2E283A';
    ctx.beginPath();
    ctx.arc(bx - 7, -9, 4, 0, Math.PI * 2);
    ctx.arc(bx + 7, -9, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(bx, 0, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2E283A';
    ctx.beginPath();
    ctx.arc(bx - 3.6, -1, 2.3, 0, Math.PI * 2);
    ctx.arc(bx + 3.6, -1, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FF9EBB';
    ctx.beginPath();
    ctx.arc(bx - 6, 3, 1.8, 0, Math.PI * 2);
    ctx.arc(bx + 6, 3, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (wing === 'sword_back') {
    ctx.save();
    if (dir === 'side') ctx.translate(-9, 0);
    ctx.rotate(dir === 'side' ? -0.45 : -0.68);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    // Bao kiếm xanh ngọc
    ctx.fillStyle = '#227D6D';
    roundRectPath(ctx, -3, -22, 6, 44, 3);
    ctx.fill();
    ctx.stroke();
    // Chắn kiếm vàng + chuôi kiếm
    ctx.fillStyle = '#FFD046';
    roundRectPath(ctx, -7, -23, 14, 4, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#4A3642';
    roundRectPath(ctx, -2.2, -32, 4.4, 9, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#EE5270';
    ctx.beginPath();
    ctx.arc(0, -33, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.restore();
    return;
  }

  if (wing === 'ribbon_celestial') {
    const wave = Math.sin(t * 4.5) * 4;
    ctx.strokeStyle = '#6EEBD3';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-28, 12 + wave);
    ctx.bezierCurveTo(-34, -18, -14, -30, 0, -24);
    ctx.bezierCurveTo(14, -30, 34, -18, 28, 12 - wave);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (wing === 'mech_jetpack') {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    const drawPod = (px: number) => {
      ctx.fillStyle = '#3A4668';
      roundRectPath(ctx, px - 5.5, -10, 11, 20, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#3DF2D0';
      ctx.fillRect(px - 3, -5, 6, 3);
      const flame = 7 + Math.sin(t * 18 + px) * 3;
      ctx.fillStyle = '#5BF6FF';
      ctx.beginPath();
      ctx.moveTo(px - 3.5, 10);
      ctx.lineTo(px, 10 + flame);
      ctx.lineTo(px + 3.5, 10);
      ctx.closePath();
      ctx.fill();
    };
    if (dir === 'side') {
      drawPod(-12);
    } else {
      drawPod(-11);
      drawPod(11);
    }
    ctx.restore();
    return;
  }

  let fillA = '#6EDAC4';
  let fillB = '#EEFDF8';
  const isDevil = wing === 'devil_violet';
  if (wing === 'angel_white') {
    fillA = '#DFEBF7';
    fillB = '#FFFBF5';
  } else if (wing === 'paper_crane') {
    fillA = '#F6CE9C';
    fillB = '#FFF7EA';
  } else if (wing === 'phoenix_gold') {
    fillA = '#EE7254';
    fillB = '#FCE07C';
  } else if (isDevil) {
    fillA = '#674A8F';
    fillB = '#9F80CE';
  }

  const drawOneWing = (side: 1 | -1, scaleX = 1) => {
    ctx.save();
    ctx.scale(side * scaleX, 1);
    ctx.rotate(flap);
    // Cel-shading 2 tông phẳng (base sáng + mảng bóng 1 lớp, viền nâu ấm #352832)
    ctx.fillStyle = fillB;
    ctx.strokeStyle = INK;
    ctx.lineWidth = LINE_OUTLINE * 0.88;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (isDevil) {
      ctx.beginPath();
      ctx.moveTo(3, -1);
      ctx.lineTo(22, -21);
      ctx.lineTo(38, -14);
      ctx.quadraticCurveTo(30, -3, 33, 6);
      ctx.quadraticCurveTo(22, 1, 20, 10);
      ctx.quadraticCurveTo(10, 4, 3, 7);
      ctx.closePath();
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = fillA;
      ctx.beginPath();
      ctx.moveTo(3, 1);
      ctx.lineTo(36, -6);
      ctx.lineTo(35, 12);
      ctx.lineTo(3, 12);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(3, -2);
      ctx.quadraticCurveTo(21, -24, 39, -15);
      ctx.quadraticCurveTo(32, -2, 15, 4);
      ctx.closePath();
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = fillA;
      ctx.beginPath();
      ctx.moveTo(3, 0);
      ctx.quadraticCurveTo(20, -6, 38, -12);
      ctx.lineTo(38, 8);
      ctx.lineTo(3, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255,250,242,0.72)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(8, -4);
      ctx.quadraticCurveTo(20, -14, 30, -11);
      ctx.stroke();

      ctx.fillStyle = fillA;
      ctx.strokeStyle = INK;
      ctx.lineWidth = LINE_OUTLINE * 0.88;
      ctx.beginPath();
      ctx.moveTo(3, 2);
      ctx.quadraticCurveTo(25, 4, 27, 15);
      ctx.quadraticCurveTo(13, 15, 3, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  };

  if (dir === 'side') {
    ctx.translate(-7, 0);
    drawOneWing(-1, 0.88);
  } else {
    drawOneWing(-1);
    drawOneWing(1);
  }
  ctx.restore();
}

/** Cel-shading tóc phẳng: base màu tóc nguyên bản (không gradient 3D), kết hợp 1 lớp bóng cel-shadow và highlight gọn. */
function makeHairBaseColor(base: string): string {
  return base;
}

function drawAnimeHairShine(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, startA: number, endA: number) {
  ctx.save();
  // Highlight cel-shading gọn sạch 2 mảnh cong ấm (đọc rõ ở cỡ 175px)
  ctx.strokeStyle = 'rgba(255, 248, 234, 0.44)';
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, r, startA, startA + (endA - startA) * 0.40);
  ctx.stroke();
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.arc(cx, cy, r, startA + (endA - startA) * 0.58, endA);
  ctx.stroke();
  ctx.restore();
}

// ============================================================================
// 3. TÓC SAU & TÓC TRƯỚC (14 KIỂU TÓC ANIME CHI TIẾT — LIỀN KHỐI TỈA LỚP, ZERO HỘP VUÔNG!)
// ============================================================================
function drawHairBack(ctx: CanvasRenderingContext2D, cfg: ChibiAvatarConfig, dir: SpriteDir, t: number) {
  const hs = cfg.hairStyle;
  ctx.save();
  const hairFill = makeHairBaseColor(cfg.hairColor);
  const hairShade = shadeHex(cfg.hairColor, 0.84);
  ctx.fillStyle = hairFill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = LINE_OUTLINE;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const sway = Math.sin(t * 3.1) * 1.4;

  // Helper đổ bóng cel-shading 1 lớp ấm ở phần gáy/dưới của khối tóc đang dựng path
  const fillHairCel = (shadeTopY: number) => {
    ctx.fillStyle = hairFill;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = hairShade;
    ctx.fillRect(-38, shadeTopY, 76, 62);
    ctx.restore();
    ctx.strokeStyle = INK;
    ctx.lineWidth = LINE_OUTLINE;
    ctx.stroke();
  };

  if (dir === 'up') {
    // === MẶT SAU ('Sau'): VẼ 1 SILHOUETTE LIỀN KHỐI MỀM MẠI + ĐUÔI TÓC TỈA TẦNG LỚP (KHÔNG CÓ ĐƯỜNG CẮT NGANG!) ===
    if (hs === 'long_hanfu' || hs === 'hime_cut' || hs === 'braid_crown') {
      ctx.beginPath();
      ctx.arc(0, -57.5, 22.8, Math.PI * 0.96, Math.PI * 2.04);
      ctx.bezierCurveTo(23.5, -42, 23 + sway * 0.4, -24, 19.5 + sway, -14);
      // Đuôi tóc tỉa nhọn nhiều lớp tự nhiên
      ctx.quadraticCurveTo(14 + sway, -9, 10 + sway * 0.8, -15.5);
      ctx.quadraticCurveTo(5 + sway * 0.6, -8.5, 0 + sway * 0.5, -13);
      ctx.quadraticCurveTo(-5 + sway * 0.6, -8.5, -10 + sway * 0.8, -15.5);
      ctx.quadraticCurveTo(-14 + sway, -9, -19.5 + sway, -14);
      ctx.bezierCurveTo(-23 + sway * 0.4, -24, -23.5, -42, -22.6, -54.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Nếp lọn tóc dọc tinh tế tạo độ bồng
      ctx.strokeStyle = 'rgba(55, 32, 42, 0.16)';
      ctx.lineWidth = 1.1;
      for (const lx of [-11, -3.5, 4, 11.5]) {
        ctx.beginPath();
        ctx.moveTo(lx, -48);
        ctx.quadraticCurveTo(lx + sway * 0.5, -30, lx + sway * 0.8, -15);
        ctx.stroke();
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.48;

      if (hs === 'braid_crown') {
        // Vòng tóc tết mảnh mềm + 2 bông hoa nhỏ duyên dáng ở sau đầu
        ctx.strokeStyle = shadeHex(cfg.hairColor, 0.72);
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.arc(0, -58, 17.5, Math.PI * 1.18, Math.PI * 1.82);
        ctx.stroke();
        ctx.strokeStyle = '#FFE89E';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(0, -58, 17.5, Math.PI * 1.18, Math.PI * 1.82);
        ctx.stroke();
        ctx.setLineDash([]);
        for (const [fx, fy] of [[-12, -68], [12, -68]] as const) {
          ctx.fillStyle = '#FF9EBB';
          ctx.beginPath();
          ctx.arc(fx, fy, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFE680';
          ctx.beginPath();
          ctx.arc(fx, fy, 1.3, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (hs === 'long_hanfu') {
        // Nơ lụa buộc nửa đầu cổ trang phía sau
        ctx.fillStyle = '#FF8FAB';
        ctx.beginPath();
        ctx.ellipse(-6, -48, 6, 3, -0.25, 0, Math.PI * 2);
        ctx.ellipse(6, -48, 6, 3, 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (hs === 'wavy_princess') {
      ctx.beginPath();
      ctx.arc(0, -57.5, 22.8, Math.PI * 0.96, Math.PI * 2.04);
      ctx.bezierCurveTo(26, -44, 20, -34, 24.5 + sway * 0.5, -23);
      ctx.bezierCurveTo(26 + sway, -15, 17 + sway, -9, 10 + sway * 0.8, -13);
      ctx.quadraticCurveTo(0 + sway * 0.5, -7.5, -10 + sway * 0.8, -13);
      ctx.bezierCurveTo(-17 + sway, -9, -26 + sway, -15, -24.5 + sway * 0.5, -23);
      ctx.bezierCurveTo(-20, -34, -26, -44, -22.6, -54.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(55, 32, 42, 0.15)';
      ctx.lineWidth = 1.1;
      for (const lx of [-12, 0, 12]) {
        ctx.beginPath();
        ctx.moveTo(lx, -48);
        ctx.bezierCurveTo(lx - 4, -36, lx + 4, -24, lx + sway * 0.7, -13);
        ctx.stroke();
      }
    } else if (hs === 'bob') {
      ctx.beginPath();
      ctx.arc(0, -57.5, 22.8, Math.PI * 0.94, Math.PI * 2.06);
      ctx.bezierCurveTo(24.5, -43, 21, -34, 12, -32);
      ctx.quadraticCurveTo(0, -30, -12, -32);
      ctx.bezierCurveTo(-21, -34, -24.5, -43, -22.6, -53);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (hs === 'twin_tails') {
      ctx.beginPath();
      ctx.ellipse(0, -57, 22.2, 20.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (const side of [-1, 1]) {
        ctx.fillStyle = hairFill;
        ctx.beginPath();
        ctx.moveTo(side * 16, -62);
        ctx.bezierCurveTo(side * 30 + sway, -48, side * 29 + sway, -28, side * 22 + sway * 1.2, -14);
        ctx.quadraticCurveTo(side * 16 + sway, -20, side * 14, -46);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FF7FA0';
        ctx.beginPath();
        ctx.ellipse(side * 17, -60, 4.5, 3, side * 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (hs === 'prince_flow' || hs === 'samurai_bun') {
      ctx.beginPath();
      ctx.arc(0, -57.5, 22.4, Math.PI * 0.96, Math.PI * 2.04);
      if (hs === 'prince_flow') {
        ctx.quadraticCurveTo(21, -40, 15 + sway * 0.5, -18);
        ctx.lineTo(8 + sway * 0.4, -22);
        ctx.lineTo(0 + sway * 0.3, -15);
        ctx.lineTo(-8 + sway * 0.4, -22);
        ctx.lineTo(-15 + sway * 0.5, -18);
        ctx.quadraticCurveTo(-21, -40, -22.2, -54.5);
      } else {
        ctx.quadraticCurveTo(20, -40, 14, -36);
        ctx.lineTo(7, -33);
        ctx.lineTo(0, -37);
        ctx.lineTo(-7, -33);
        ctx.lineTo(-14, -36);
        ctx.quadraticCurveTo(-20, -40, -22.2, -54.5);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -79, 7.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = hs === 'samurai_bun' ? '#EE5270' : '#15B89A';
      roundRectPath(ctx, -8.5, -74, 17, 4, 2);
      ctx.fill();
      ctx.stroke();
    } else if (hs === 'twin_bun') {
      // Mẫu chuẩn YUBAO-FIX-TOC-SAU-V2 (`hair-twin-bun-sau.webp`): khối gáy tròn mượt + 2 búi tròn có nơ ruy-băng đỏ!
      ctx.beginPath();
      ctx.ellipse(0, -57.5, 22.4, 21.0, 0, 0, Math.PI * 2);
      fillHairCel(-48);
      // Rẽ lọn gáy chữ V nhẹ giống mẫu V2
      ctx.strokeStyle = 'rgba(53, 40, 50, 0.24)';
      ctx.lineWidth = LINE_INNER;
      ctx.beginPath();
      ctx.moveTo(-7, -50);
      ctx.lineTo(0, -45.5);
      ctx.lineTo(7, -50);
      ctx.stroke();
      // 2 búi tròn cel-shading
      for (const side of [-1, 1] as const) {
        ctx.beginPath();
        ctx.arc(side * 17.8, -72, 9.0, 0, Math.PI * 2);
        fillHairCel(-70);
        // Dải nơ ruy-băng đỏ ấm quanh chân búi
        ctx.fillStyle = '#DF5266';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(side * 15.2, -64.5, 5.2, 2.4, side * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Đuôi ruy-băng ngắn rủ xuống
        ctx.beginPath();
        ctx.moveTo(side * 12.2, -63.5);
        ctx.lineTo(side * 9.5, -58.5);
        ctx.lineTo(side * 13.0, -59.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (hs === 'ponytail') {
      // Mẫu chuẩn YUBAO-FIX-TOC-SAU-V2 (`hair-ponytail-sau.webp`): gáy tròn + scrunchie hồng phồng + đuôi ngựa tỉa nhọn nhiều lớp!
      ctx.beginPath();
      ctx.ellipse(0, -57.5, 22.4, 21.0, 0, 0, Math.PI * 2);
      fillHairCel(-48);
      // Đuôi ngựa tỉa 3 ngọn mềm mại
      ctx.beginPath();
      ctx.moveTo(0, -64);
      ctx.bezierCurveTo(-12.5 + sway * 0.5, -52, -11.5 + sway, -32, -6.5 + sway, -18.5);
      ctx.quadraticCurveTo(-2.5 + sway, -22, 0.5 + sway * 0.9, -13.5);
      ctx.quadraticCurveTo(4.5 + sway, -21, 7.5 + sway, -20);
      ctx.bezierCurveTo(11.5 + sway, -33, 12.5 + sway * 0.5, -52, 0, -64);
      ctx.closePath();
      fillHairCel(-36);
      // Dây buộc scrunchie hồng đào phồng dễ thương
      ctx.fillStyle = '#F28DA0';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.55;
      ctx.beginPath();
      ctx.arc(-4.2, -64.8, 3.6, 0, Math.PI * 2);
      ctx.arc(0, -66.0, 3.8, 0, Math.PI * 2);
      ctx.arc(4.2, -64.8, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Tóc Nam ngắn / Wolf cut / Spiky / Side part: 1 khối liền mượt + gáy tỉa nhọn anime!
      const tailY = hs === 'wolf_cut' ? -26 : -33;
      ctx.beginPath();
      ctx.arc(0, -57.5, 22.4, Math.PI * 0.94, Math.PI * 2.06);
      ctx.quadraticCurveTo(22.5, -44, 18.5, -38);
      ctx.lineTo(14.5, tailY + 3);
      ctx.lineTo(9, -37.5);
      ctx.lineTo(3.5, tailY);
      ctx.lineTo(-1, -37);
      ctx.lineTo(-6.5, tailY + 1);
      ctx.lineTo(-12, -37.5);
      ctx.lineTo(-16.5, tailY + 4);
      ctx.quadraticCurveTo(-22.5, -44, -22, -53);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (hs === 'spiky' || hs === 'wolf_cut') {
        ctx.beginPath();
        ctx.moveTo(-12, -75);
        ctx.quadraticCurveTo(-7, -86, -1, -77.5);
        ctx.quadraticCurveTo(5, -88, 11, -76.5);
        ctx.quadraticCurveTo(16, -82, 16, -71);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    drawAnimeHairShine(ctx, 0, -58, 14.8, Math.PI * 1.18, Math.PI * 1.82);
  } else if (dir === 'down') {
    if (hs === 'long_hanfu' || hs === 'hime_cut' || hs === 'braid_crown') {
      ctx.beginPath();
      ctx.moveTo(-21, -55);
      ctx.bezierCurveTo(-24, -36, -23 + sway * 0.4, -22, -19 + sway * 0.6, -13);
      ctx.quadraticCurveTo(-11, -9, -5, -14);
      ctx.quadraticCurveTo(0, -10, 5, -14);
      ctx.quadraticCurveTo(11, -9, 19 + sway * 0.6, -13);
      ctx.bezierCurveTo(23 + sway * 0.4, -22, 24, -36, 21, -55);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (hs === 'wavy_princess') {
      ctx.beginPath();
      ctx.moveTo(-21, -55);
      ctx.bezierCurveTo(-27, -40, -20, -29, -24, -20);
      ctx.quadraticCurveTo(-22, -11, -12, -12);
      ctx.quadraticCurveTo(0, -8.5, 12, -12);
      ctx.quadraticCurveTo(22, -11, 24, -20);
      ctx.bezierCurveTo(20, -29, 27, -40, 21, -55);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (hs === 'twin_tails') {
      for (const side of [-1, 1]) {
        ctx.fillStyle = hairFill;
        ctx.beginPath();
        ctx.moveTo(side * 18, -62);
        ctx.bezierCurveTo(side * 30 + sway * 0.5, -44, side * 29 + sway * 0.6, -26, side * 22 + sway, -15);
        ctx.quadraticCurveTo(side * 16 + sway * 0.4, -22, side * 16, -48);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FF7FA0';
        ctx.beginPath();
        ctx.arc(side * 19, -60, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (hs === 'wolf_cut') {
      ctx.beginPath();
      ctx.moveTo(-21, -48);
      ctx.lineTo(-24, -31);
      ctx.lineTo(-14, -35);
      ctx.lineTo(14, -35);
      ctx.lineTo(24, -31);
      ctx.lineTo(21, -48);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (hs === 'prince_flow' || hs === 'samurai_bun') {
      if (hs === 'prince_flow') {
        ctx.beginPath();
        ctx.moveTo(-16, -52);
        ctx.quadraticCurveTo(-19, -36, -15, -19);
        ctx.lineTo(-7, -22);
        ctx.lineTo(0, -16);
        ctx.lineTo(7, -22);
        ctx.lineTo(15, -19);
        ctx.quadraticCurveTo(19, -36, 16, -52);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, -79, 7.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = hs === 'samurai_bun' ? '#EE5270' : '#15B89A';
      roundRectPath(ctx, -8.5, -74, 17, 4, 2);
      ctx.fill();
      ctx.stroke();
    } else if (hs === 'bob') {
      ctx.beginPath();
      ctx.moveTo(-22, -57);
      ctx.quadraticCurveTo(-24.5, -39, -15.5, -32.5);
      ctx.lineTo(15.5, -32.5);
      ctx.quadraticCurveTo(24.5, -39, 22, -57);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (hs === 'twin_bun') {
      ctx.beginPath();
      ctx.moveTo(-20.5, -57);
      ctx.quadraticCurveTo(-22, -40, -14, -34);
      ctx.lineTo(14, -34);
      ctx.quadraticCurveTo(22, -40, 20.5, -57);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-18, -72.5, 9.2, 0, Math.PI * 2);
      ctx.arc(18, -72.5, 9.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EE5270';
      ctx.beginPath();
      ctx.ellipse(-18, -64, 7, 2.6, -0.28, 0, Math.PI * 2);
      ctx.ellipse(18, -64, 7, 2.6, 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD046';
      ctx.beginPath();
      ctx.arc(-18, -64, 2, 0, Math.PI * 2);
      ctx.arc(18, -64, 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (hs === 'ponytail') {
      ctx.beginPath();
      ctx.ellipse(16, -42 + sway * 0.4, 7.2, 15, -0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else {
    // === GÓC NGHIÊNG 3/4-PROFILE ('Ngang'): KHỐI GÁY & ĐUÔI TÓC MỀM MẠI, PHỒNG TỰ NHIÊN ===
    if (hs === 'long_hanfu' || hs === 'wavy_princess' || hs === 'hime_cut' || hs === 'braid_crown') {
      ctx.beginPath();
      ctx.moveTo(-18.5, -58);
      if (hs === 'wavy_princess') {
        ctx.bezierCurveTo(-28, -46, -21, -34, -26 + sway * 0.5, -23);
        ctx.bezierCurveTo(-27 + sway * 0.8, -14, -18 + sway, -10, -12 + sway * 0.6, -13.5);
        ctx.quadraticCurveTo(-7 + sway * 0.3, -10.5, -4 + sway * 0.2, -16);
      } else {
        ctx.bezierCurveTo(-26.5, -43, -25.5 + sway * 0.5, -26, -19.5 + sway * 0.9, -13);
        ctx.quadraticCurveTo(-14 + sway * 0.6, -16.5, -10 + sway * 0.4, -12);
        ctx.quadraticCurveTo(-5.5 + sway * 0.2, -16.5, -4, -24);
      }
      ctx.quadraticCurveTo(-3.5, -38, -4.5, -54);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Nếp lọn tóc dọc tạo chiều sâu
      ctx.strokeStyle = 'rgba(59, 42, 46, 0.16)';
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(-16, -48);
      ctx.quadraticCurveTo(-18 + sway * 0.4, -32, -15 + sway * 0.7, -16);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.48;
    } else if (hs === 'bob') {
      // Đuôi tóc bob ôm gáy tròn xinh
      ctx.beginPath();
      ctx.moveTo(-19.5, -56);
      ctx.bezierCurveTo(-24, -44, -22, -35, -13.5, -33.2);
      ctx.quadraticCurveTo(-7, -33.5, -4, -39);
      ctx.lineTo(-4.5, -54);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (hs === 'prince_flow' || hs === 'samurai_bun') {
      if (hs === 'prince_flow') {
        ctx.beginPath();
        ctx.moveTo(-18.5, -55);
        ctx.bezierCurveTo(-25.5, -40, -23.5 + sway * 0.5, -24, -16.5 + sway * 0.8, -16.5);
        ctx.lineTo(-11.5 + sway * 0.5, -21);
        ctx.lineTo(-7.5 + sway * 0.3, -17.5);
        ctx.quadraticCurveTo(-5, -32, -5, -52);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      // Búi tóc cổ trang cao phía đỉnh sau đầu
      ctx.beginPath();
      ctx.arc(-6, -79.2, 7.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = hs === 'samurai_bun' ? '#EE5270' : '#15B89A';
      roundRectPath(ctx, -13.2, -74.2, 14.4, 4, 2);
      ctx.fill();
      ctx.stroke();
    } else if (hs === 'ponytail' || hs === 'twin_tails') {
      ctx.beginPath();
      ctx.moveTo(-17.5, -58);
      ctx.bezierCurveTo(-32.5, -49 + sway * 0.4, -30 + sway * 0.6, -29, -20.5 + sway, -18.5);
      ctx.quadraticCurveTo(-15.5 + sway * 0.4, -26, -15, -38);
      ctx.quadraticCurveTo(-13.5, -46, -12, -52);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EE5270';
      ctx.beginPath();
      ctx.ellipse(-18, -56.5, 3.8, 3.0, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (hs === 'twin_bun') {
      // Búi phía xa thấp thoáng + búi gần phía sau đỉnh đầu
      ctx.fillStyle = shadeHex(cfg.hairColor, 0.82);
      ctx.beginPath();
      ctx.arc(8, -73.5, 7.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = hairFill;
      ctx.beginPath();
      ctx.arc(-14, -72.5, 8.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EE5270';
      ctx.beginPath();
      ctx.ellipse(-14, -64.2, 6.4, 2.4, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD046';
      ctx.beginPath();
      ctx.arc(-14, -64.2, 1.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (hs === 'wolf_cut') {
      ctx.beginPath();
      ctx.moveTo(-19, -52);
      ctx.lineTo(-24.5, -34);
      ctx.lineTo(-16.5, -37.5);
      ctx.lineTo(-13, -29.5);
      ctx.lineTo(-7.5, -36.5);
      ctx.lineTo(-5, -50);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Tóc Nam ngắn / Spiky / Side part: gáy tỉa mềm ôm gọn sau cổ
      ctx.beginPath();
      ctx.moveTo(-19, -54);
      ctx.quadraticCurveTo(-22, -44, -18, -37);
      ctx.lineTo(-13.5, -34.5);
      ctx.lineTo(-9.5, -38);
      ctx.lineTo(-5, -45);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawHairFront(ctx: CanvasRenderingContext2D, cfg: ChibiAvatarConfig, dir: SpriteDir) {
  if (dir === 'up') return;
  const hs = cfg.hairStyle;
  const isBoyStyle =
    hs === 'boy_short' ||
    hs === 'spiky' ||
    hs === 'prince_flow' ||
    hs === 'side_part' ||
    hs === 'wolf_cut' ||
    hs === 'samurai_bun' ||
    cfg.gender === 'male';

  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = LINE_OUTLINE;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const hairFill = makeHairBaseColor(cfg.hairColor);
  const hairShade = shadeHex(cfg.hairColor, 0.85);

  const fillFrontHairCel = (shadeY: number) => {
    ctx.fillStyle = hairFill;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = hairShade;
    ctx.fillRect(-34, shadeY, 68, 42);
    ctx.restore();
    ctx.strokeStyle = INK;
    ctx.lineWidth = LINE_OUTLINE;
    ctx.stroke();
  };

  if (dir === 'down') {
    // Bóng mái cel-shading ấm ôm trán
    ctx.fillStyle = 'rgba(136, 82, 76, 0.16)';
    ctx.beginPath();
    ctx.ellipse(0, -56, 18.2, 4.2, 0, 0, Math.PI);
    ctx.fill();

    ctx.fillStyle = hairFill;

    if (hs === 'side_part') {
      // Mái dấu phẩy Hàn Quốc bảnh bao có đường tách lọn
      ctx.beginPath();
      ctx.arc(0, -58, 23, Math.PI * 0.95, Math.PI * 2.05);
      ctx.quadraticCurveTo(23.5, -47, 19.5, -43.5);
      ctx.quadraticCurveTo(18.5, -53, 14, -58);
      ctx.quadraticCurveTo(7.5, -51.5, 2.5, -61.5);
      ctx.quadraticCurveTo(-4.5, -51.5, -14.5, -58);
      ctx.quadraticCurveTo(-18.5, -53, -19.5, -43.5);
      ctx.quadraticCurveTo(-23.5, -47, -22.8, -55);
      ctx.closePath();
      fillFrontHairCel(-55.5);
    } else if (isBoyStyle) {
      // Tóc Nam tỉa tầng lớp mềm ôm thái dương (không lộ trán hói!)
      ctx.beginPath();
      ctx.arc(0, -58, 23, Math.PI * 0.95, Math.PI * 2.05);
      ctx.quadraticCurveTo(23.2, -47, 19.5, -43.5);
      ctx.quadraticCurveTo(18.8, -52.5, 16, -56.5);
      ctx.quadraticCurveTo(11.5, -51.5, 8.2, -59);
      ctx.quadraticCurveTo(3.5, -51, -1.2, -60);
      ctx.quadraticCurveTo(-7.2, -51.5, -11.5, -58);
      ctx.quadraticCurveTo(-15.8, -52.5, -17, -56.5);
      ctx.quadraticCurveTo(-18.8, -52, -19.5, -43.5);
      ctx.quadraticCurveTo(-23.2, -47, -22.8, -55);
      ctx.closePath();
      fillFrontHairCel(-55.5);

      if (hs === 'spiky' || hs === 'wolf_cut') {
        ctx.beginPath();
        ctx.moveTo(-12, -76);
        ctx.quadraticCurveTo(-7, -87, -1, -78);
        ctx.quadraticCurveTo(5, -89, 11, -77);
        ctx.quadraticCurveTo(16.5, -83, 16.5, -71);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (hs === 'boy_short') {
        ctx.beginPath();
        ctx.moveTo(-3, -79.5);
        ctx.quadraticCurveTo(2.5, -86, 9, -80);
        ctx.quadraticCurveTo(4, -81, 0.5, -78.5);
        ctx.fill();
        ctx.stroke();
      }
    } else if (hs === 'hime_cut') {
      ctx.beginPath();
      ctx.arc(0, -58, 23, Math.PI * 0.94, Math.PI * 2.06);
      ctx.lineTo(22.5, -36.5);
      ctx.lineTo(16.5, -36.5);
      ctx.lineTo(15.5, -55.5);
      ctx.quadraticCurveTo(0, -54, -15.5, -55.5);
      ctx.lineTo(-16.5, -36.5);
      ctx.lineTo(-22.5, -36.5);
      ctx.closePath();
      fillFrontHairCel(-54.5);
    } else {
      // Tóc Nữ mái thưa anime mềm ôm má + lọn mai thanh thoát!
      ctx.beginPath();
      ctx.arc(0, -58, 23, Math.PI * 0.94, Math.PI * 2.06);
      ctx.quadraticCurveTo(23.5, -44, 18.2, -37.5);
      ctx.quadraticCurveTo(17.5, -48, 15.5, -55);
      ctx.quadraticCurveTo(11, -52.5, 7.5, -58.5);
      ctx.quadraticCurveTo(3, -52, 0, -59);
      ctx.quadraticCurveTo(-3, -52, -7.5, -58.5);
      ctx.quadraticCurveTo(-11, -52.5, -15.5, -55);
      ctx.quadraticCurveTo(-17.5, -48, -18.2, -37.5);
      ctx.quadraticCurveTo(-23.5, -44, -22.8, -54.5);
      ctx.closePath();
      fillFrontHairCel(-54.5);

      if (hs === 'braid_crown') {
        // Vòng tóc tết vương miện mảnh duyên dáng + đính 2 bông hoa nhỏ (không còn 5 hạt đậu thô!)
        ctx.strokeStyle = shadeHex(cfg.hairColor, 0.72);
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.arc(0, -58, 17.8, Math.PI * 1.18, Math.PI * 1.82);
        ctx.stroke();
        ctx.strokeStyle = '#FFE89E';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(0, -58, 17.8, Math.PI * 1.18, Math.PI * 1.82);
        ctx.stroke();
        ctx.setLineDash([]);
        for (const [fx, fy] of [[-12, -69], [12, -69]] as const) {
          ctx.fillStyle = '#FF9EBB';
          ctx.beginPath();
          ctx.arc(fx, fy, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFE680';
          ctx.beginPath();
          ctx.arc(fx, fy, 1.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Sợi tỉa mảnh tạo độ tơi của tóc mái
    ctx.strokeStyle = 'rgba(55, 32, 42, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-6, -71);
    ctx.quadraticCurveTo(-7, -64, -7.5, -58.5);
    ctx.moveTo(6, -71);
    ctx.quadraticCurveTo(7, -64, 7.5, -58.5);
    ctx.stroke();

    drawAnimeHairShine(ctx, 0, -59, 15.2, Math.PI * 1.18, Math.PI * 1.82);
  } else {
    // === GÓC NGHIÊNG 3/4-PROFILE ('Ngang'): MÁI THƯA ÔM TRÁN + TÓC MAI MỀM ĐỂ LỘ RÕ MẮT, MÁ & TAI XINH ===
    // Bóng mái nhẹ trên trán
    ctx.fillStyle = 'rgba(130, 76, 86, 0.12)';
    ctx.beginPath();
    ctx.ellipse(9.5, -56.2, 9.2, 3.2, 0.08, 0, Math.PI);
    ctx.fill();

    ctx.fillStyle = hairFill;
    ctx.beginPath();
    // Vòm đỉnh đầu & gáy tròn mềm ôm sát hộp sọ nghiêng (tâm x = -1.5)
    ctx.moveTo(-21.2, -45.5);
    ctx.bezierCurveTo(-24.2, -57.5, -20.5, -74.5, -3.5, -78.8);
    ctx.bezierCurveTo(10.5, -80.2, 20.5, -71.5, 19.8, -58.8);

    // Phần mái trước rủ mềm trên chân mày (KHÔNG che rìa mắt!)
    if (hs === 'side_part') {
      ctx.quadraticCurveTo(18.2, -55.2, 14.5, -56.5);
      ctx.quadraticCurveTo(12.2, -62.5, 8.8, -56.2);
      ctx.quadraticCurveTo(4.8, -58.5, 2.2, -54.5);
    } else if (hs === 'hime_cut') {
      ctx.quadraticCurveTo(17.5, -55.8, 13.0, -56.2);
      ctx.quadraticCurveTo(8.5, -55.6, 3.8, -56.0);
      // Lọn Hime cắt bằng ngang má rất đặc trưng
      ctx.lineTo(3.2, -37.2);
      ctx.lineTo(-2.8, -37.2);
      ctx.lineTo(-3.2, -51.5);
    } else if (isBoyStyle) {
      ctx.quadraticCurveTo(18.5, -56.8, 15.2, -56.4);
      ctx.quadraticCurveTo(12.8, -60.5, 10.2, -57.0);
      ctx.quadraticCurveTo(6.8, -60.8, 3.6, -56.4);
      ctx.quadraticCurveTo(0.8, -58.5, -0.6, -53.2);
    } else {
      // Mái thưa anime mềm mại khoe trọn ánh mắt & chân mày thanh thoát
      ctx.quadraticCurveTo(18.2, -56.8, 15.2, -57.0);
      ctx.quadraticCurveTo(12.6, -60.2, 10.2, -57.2);
      ctx.quadraticCurveTo(7.0, -60.6, 3.8, -56.6);
      ctx.quadraticCurveTo(1.2, -58.4, -0.4, -52.8);
    }

    // Lọn tóc mai vén nhẹ trước tai để lộ chiếc tai xinh ở (-5.4, -48.5)
    if (hs !== 'hime_cut') {
      if (isBoyStyle) {
        ctx.quadraticCurveTo(-1.4, -47.8, -2.8, -45.2);
        ctx.quadraticCurveTo(-4.4, -48.5, -4.8, -52.6);
        ctx.quadraticCurveTo(-8.8, -52.5, -9.8, -46.8);
        ctx.quadraticCurveTo(-11.5, -40.5, -16.2, -40.2);
        ctx.quadraticCurveTo(-19.8, -41.5, -21.2, -45.5);
      } else {
        ctx.quadraticCurveTo(0.6, -44.2, -1.6, -37.8);
        ctx.quadraticCurveTo(-4.2, -41.8, -4.4, -52.2);
        ctx.quadraticCurveTo(-8.6, -52.2, -9.6, -46.2);
        ctx.quadraticCurveTo(-11.2, -39.5, -16.8, -40.5);
        ctx.quadraticCurveTo(-19.8, -42.0, -21.2, -45.5);
      }
    } else {
      ctx.quadraticCurveTo(-8.6, -52.2, -9.6, -46.2);
      ctx.quadraticCurveTo(-12.0, -39.8, -17.0, -40.8);
      ctx.quadraticCurveTo(-19.8, -42.0, -21.2, -45.5);
    }
    ctx.closePath();
    fillFrontHairCel(-55);
    if (hs === 'spiky' || hs === 'wolf_cut') {
      ctx.beginPath();
      ctx.moveTo(-10, -76.5);
      ctx.quadraticCurveTo(-4.5, -87.5, 1.5, -78.2);
      ctx.quadraticCurveTo(8, -86, 12.5, -74.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (hs === 'boy_short') {
      ctx.beginPath();
      ctx.moveTo(-4, -78.5);
      ctx.quadraticCurveTo(1.5, -85.5, 7.5, -79.2);
      ctx.quadraticCurveTo(2.5, -80.5, -0.5, -77.8);
      ctx.fill();
      ctx.stroke();
    } else if (hs === 'braid_crown') {
      ctx.strokeStyle = shadeHex(cfg.hairColor, 0.72);
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.arc(-1.5, -58, 17.6, Math.PI * 1.15, Math.PI * 1.78);
      ctx.stroke();
      ctx.strokeStyle = '#FFE89E';
      ctx.lineWidth = 1.3;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(-1.5, -58, 17.6, Math.PI * 1.15, Math.PI * 1.78);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#FF9EBB';
      ctx.beginPath();
      ctx.arc(4.5, -72.5, 3.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFE680';
      ctx.beginPath();
      ctx.arc(4.5, -72.5, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sợi tỉa mảnh tạo độ tơi của mái
    ctx.strokeStyle = 'rgba(59, 42, 46, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(8.5, -70);
    ctx.quadraticCurveTo(10.2, -63, 10.2, -56);
    ctx.moveTo(1.8, -68);
    ctx.quadraticCurveTo(3.2, -61, 3.6, -55.5);
    ctx.stroke();

    drawAnimeHairShine(ctx, -2, -59.5, 14.8, Math.PI * 1.16, Math.PI * 1.72);
  }
  ctx.restore();
}

// ============================================================================
// 4. KIỂU MẮT (8) & KIỂU MẶT (7)
// ============================================================================
function drawFace(
  ctx: CanvasRenderingContext2D,
  cfg: ChibiAvatarConfig,
  dir: SpriteDir,
  t: number,
  emote: WorldEmote,
) {
  if (dir === 'up') return;
  const isMale = cfg.gender === 'male';
  const faceStyle = cfg.faceStyle ?? 'smile';
  const blinkPhase = t % 3.8;
  const blinking = blinkPhase > 3.67;

  ctx.save();
  const drawEye = (ex: number, ey: number, radiusX: number, radiusY: number, flipLash: 1 | -1, forceWink = false) => {
    ctx.strokeStyle = cfg.hairColor === '#ECE8F5' ? '#7E768F' : INK;
    ctx.lineWidth = isMale ? 1.75 : 1.15;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (isMale) {
      ctx.moveTo(ex - radiusX * 0.95, ey - radiusY - 2.3);
      ctx.quadraticCurveTo(ex, ey - radiusY - 3.3, ex + radiusX * 0.95, ey - radiusY - 2.0);
    } else {
      ctx.moveTo(ex - radiusX * 0.85, ey - radiusY - 2.4);
      ctx.quadraticCurveTo(ex, ey - radiusY - 3.6, ex + radiusX * 0.85, ey - radiusY - 2.4);
    }
    ctx.stroke();

    if (forceWink) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(ex - 3.6, ey - 1.4);
      ctx.lineTo(ex + 2.8, ey + 0.6);
      ctx.lineTo(ex - 3.6, ey + 2.6);
      ctx.stroke();
      return;
    }

    if (blinking || cfg.eyeStyle === 'gentle' || emote === 'cheer' || emote === 'heart') {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.85;
      ctx.beginPath();
      ctx.arc(ex, ey + 1.1, radiusX * 0.95, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      return;
    }

    const ry =
      (isMale ? radiusY * 0.82 : radiusY) *
      (cfg.eyeStyle === 'cool' || cfg.eyeStyle === 'sleepy' ? 0.72 : cfg.eyeStyle === 'cat_eye' ? 0.88 : 1);
    const rx = isMale ? radiusX * 0.96 : radiusX;

    ctx.fillStyle = '#FFFDF9';
    ctx.beginPath();
    ctx.ellipse(ex, ey, rx + 0.55, ry + 0.35, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cel-shading mống mắt 2 tông ấm sắc nét (nền sáng pastel + bóng nửa trên đậm, không gradient 3D)
    const [irisDark, irisLight] =
      cfg.eyeStyle === 'ruby_sparkle'
        ? ['#7A233E', '#E87392']
        : cfg.eyeStyle === 'cat_eye'
          ? ['#694418', '#F2CA66']
          : isMale
            ? cfg.eyeStyle === 'star'
              ? ['#33497E', '#84BCE8']
              : ['#323E5C', '#6B9CC9']
            : cfg.eyeStyle === 'star'
              ? ['#513C7A', '#B599EB']
              : ['#4B3242', '#A86D7E'];

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(ex, ey + 0.2, rx, ry * 0.94, 0, 0, Math.PI * 2);
    ctx.fillStyle = irisLight;
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = irisDark;
    ctx.fillRect(ex - rx - 1, ey - ry - 1, (rx + 1) * 2, ry * 1.15);
    ctx.restore();

    // Đồng tử (mắt mèo đồng tử dọc sắc nét!)
    ctx.fillStyle = INK;
    ctx.beginPath();
    if (cfg.eyeStyle === 'cat_eye') {
      ctx.ellipse(ex, ey + 0.2, rx * 0.28, ry * 0.68, 0, 0, Math.PI * 2);
    } else {
      ctx.ellipse(ex, ey + 0.2, rx * 0.44, ry * 0.44, 0, 0, Math.PI * 2);
    }
    ctx.fill();

    // Mí lờ đờ kiểu sleepy
    if (cfg.eyeStyle === 'sleepy') {
      ctx.fillStyle = cfg.skinColor;
      ctx.fillRect(ex - rx - 1, ey - ry - 1, (rx + 1) * 2, ry * 0.72);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(ex - rx - 0.5, ey - ry * 0.28);
      ctx.lineTo(ex + rx + 0.5, ey - ry * 0.28);
      ctx.stroke();
    } else {
      ctx.strokeStyle = INK;
      ctx.lineWidth = isMale ? 1.9 : 2.15;
      ctx.beginPath();
      ctx.arc(ex, ey + 0.5, rx + 0.55, Math.PI * 1.07, Math.PI * 1.93);
      ctx.stroke();
    }

    if (!isMale || cfg.eyeStyle === 'cat_eye') {
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.moveTo(ex + flipLash * (rx + 0.2), ey - ry * 0.4);
      ctx.lineTo(ex + flipLash * (rx + (cfg.eyeStyle === 'cat_eye' ? 3.2 : 2.2)), ey - ry * 0.82);
      ctx.stroke();
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(ex - 1.35, ey - 1.45, isMale ? 1.45 : 1.65, 0, Math.PI * 2);
    ctx.arc(ex + 1.25, ey + 1.35, 0.82, 0, Math.PI * 2);
    ctx.fill();

    if (cfg.eyeStyle === 'star' || cfg.eyeStyle === 'ruby_sparkle') {
      ctx.fillStyle = '#FFE066';
      ctx.beginPath();
      ctx.arc(ex + 1.1, ey + 1.2, 1.35, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  if (dir === 'down') {
    drawEye(-8.2, -50.2, 3.7, 4.45, -1, false);
    drawEye(8.2, -50.2, 3.7, 4.45, 1, cfg.eyeStyle === 'wink');

    ctx.fillStyle = isMale ? 'rgba(255, 145, 152, 0.22)' : 'rgba(255, 130, 158, 0.42)';
    ctx.beginPath();
    ctx.ellipse(-13.2, -45.4, 3.7, 1.8, 0, 0, Math.PI * 2);
    ctx.ellipse(13.2, -45.4, 3.7, 1.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Trang điểm / chi tiết má theo kiểu mặt (`faceStyle`)
    if (faceStyle === 'blush_freckles') {
      ctx.fillStyle = 'rgba(176, 102, 74, 0.65)';
      for (const [fx, fy] of [[-14, -45], [-11.5, -44.2], [-12.8, -46], [14, -45], [11.5, -44.2], [12.8, -46]]) {
        ctx.beginPath();
        ctx.arc(fx, fy, 0.85, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (faceStyle === 'cherry_lips') {
      // Nốt ruồi lệ duyên dưới mắt phải
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(10.8, -44.2, 0.95, 0, Math.PI * 2);
      ctx.fill();
    } else if (faceStyle === 'bandage_cheek') {
      ctx.save();
      ctx.translate(12.5, -44.5);
      ctx.rotate(-0.22);
      ctx.fillStyle = '#FFF3DF';
      ctx.strokeStyle = '#C99E74';
      ctx.lineWidth = 1;
      roundRectPath(ctx, -4.5, -2.2, 9, 4.4, 1.5);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Miệng theo kiểu mặt
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (emote === 'cheer' || emote === 'dance') {
      ctx.fillStyle = '#EE5270';
      ctx.arc(0, -43.5, 3.1, 0, Math.PI);
      ctx.fill();
      ctx.stroke();
    } else if (faceStyle === 'cat_mouth') {
      ctx.moveTo(-4, -43.5);
      ctx.quadraticCurveTo(-2, -41.4, 0, -43.4);
      ctx.quadraticCurveTo(2, -41.4, 4, -43.5);
      ctx.stroke();
    } else if (faceStyle === 'smirk') {
      ctx.moveTo(-2.2, -42.8);
      ctx.quadraticCurveTo(1.5, -42.5, 4.2, -44.8);
      ctx.stroke();
    } else if (faceStyle === 'surprised') {
      ctx.fillStyle = '#F27D94';
      ctx.ellipse(0, -42.6, 2.2, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (faceStyle === 'cherry_lips') {
      ctx.fillStyle = '#F25C7A';
      ctx.beginPath();
      ctx.ellipse(0, -42.8, 3.1, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (isMale) {
      ctx.moveTo(-2.6, -43.4);
      ctx.quadraticCurveTo(0.4, -41.9, 3.1, -44.0);
      ctx.stroke();
    } else {
      ctx.arc(0, -44.8, 2.8, 0.16 * Math.PI, 0.84 * Math.PI);
      ctx.stroke();
    }
  } else {
    // === MẶT NGANG 3/4-PROFILE ('Ngang'): MẮT ANIME THU GỌN PHỐI CẢNH, ĐỒNG TỬ NHÌN TỚI TRƯỚC ===
    const ex = 10.2;
    const ey = -49.8;
    const rx = 2.95;
    const ry = 4.5;

    // Chân mày mảnh thanh thoát trên mắt
    ctx.strokeStyle = cfg.hairColor === '#ECE8F5' ? '#7E768F' : INK;
    ctx.lineWidth = isMale ? 1.75 : 1.15;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - 3.0, ey - ry - 2.3);
    ctx.quadraticCurveTo(ex + 0.5, ey - ry - 3.6, ex + 3.4, ey - ry - 2.1);
    ctx.stroke();

    if (cfg.eyeStyle === 'wink') {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(ex - 2.8, ey - 1.3);
      ctx.lineTo(ex + 2.4, ey + 0.4);
      ctx.lineTo(ex - 2.8, ey + 2.2);
      ctx.stroke();
    } else if (blinking || cfg.eyeStyle === 'gentle' || emote === 'cheer' || emote === 'heart') {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.85;
      ctx.beginPath();
      ctx.arc(ex, ey + 1.0, rx * 0.98, Math.PI * 1.14, Math.PI * 1.88);
      ctx.stroke();
    } else {
      const eyeRy =
        (isMale ? ry * 0.82 : ry) *
        (cfg.eyeStyle === 'cool' || cfg.eyeStyle === 'sleepy' ? 0.74 : cfg.eyeStyle === 'cat_eye' ? 0.88 : 1);
      const eyeRx = isMale ? rx * 0.96 : rx;

      // Tròng trắng ấm
      ctx.fillStyle = '#FFFDF9';
      ctx.beginPath();
      ctx.ellipse(ex, ey, eyeRx + 0.55, eyeRy + 0.35, -0.05, 0, Math.PI * 2);
      ctx.fill();

      // Mống mắt cel-shading 2 tông ấm lệch nhẹ về phía trước (+0.45) tạo ánh nhìn hướng về đường đi
      const [irisDarkS, irisLightS] =
        cfg.eyeStyle === 'ruby_sparkle'
          ? ['#7A233E', '#E87392']
          : cfg.eyeStyle === 'cat_eye'
            ? ['#694418', '#F2CA66']
            : isMale
              ? cfg.eyeStyle === 'star'
                ? ['#33497E', '#84BCE8']
                : ['#323E5C', '#6B9CC9']
              : cfg.eyeStyle === 'star'
                ? ['#513C7A', '#B599EB']
                : ['#4B3242', '#A86D7E'];
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(ex + 0.45, ey + 0.2, eyeRx * 0.88, eyeRy * 0.92, -0.04, 0, Math.PI * 2);
      ctx.fillStyle = irisLightS;
      ctx.fill();
      ctx.clip();
      ctx.fillStyle = irisDarkS;
      ctx.fillRect(ex - eyeRx - 1, ey - eyeRy - 1, (eyeRx + 1.5) * 2, eyeRy * 1.15);
      ctx.restore();

      // Đồng tử sắc nét (#352832)
      ctx.fillStyle = INK;
      ctx.beginPath();
      if (cfg.eyeStyle === 'cat_eye') {
        ctx.ellipse(ex + 0.55, ey + 0.2, eyeRx * 0.26, eyeRy * 0.68, 0, 0, Math.PI * 2);
      } else {
        ctx.ellipse(ex + 0.55, ey + 0.2, eyeRx * 0.42, eyeRy * 0.44, 0, 0, Math.PI * 2);
      }
      ctx.fill();

      // Mí mắt & lông mi vút về phía thái dương (-x)
      if (cfg.eyeStyle === 'sleepy') {
        ctx.fillStyle = cfg.skinColor;
        ctx.fillRect(ex - eyeRx - 1, ey - eyeRy - 1, (eyeRx + 1) * 2, eyeRy * 0.72);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(ex - eyeRx - 0.5, ey - eyeRy * 0.28);
        ctx.lineTo(ex + eyeRx + 0.5, ey - eyeRy * 0.28);
        ctx.stroke();
      } else {
        ctx.strokeStyle = INK;
        ctx.lineWidth = isMale ? 1.85 : 2.1;
        ctx.beginPath();
        ctx.arc(ex, ey + 0.4, eyeRx + 0.55, Math.PI * 1.06, Math.PI * 1.94);
        ctx.stroke();
      }

      if (!isMale || cfg.eyeStyle === 'cat_eye') {
        // Đuôi mi cong duyên dáng phía đuôi mắt trái (-x)
        ctx.lineWidth = 1.45;
        ctx.beginPath();
        ctx.moveTo(ex - eyeRx - 0.2, ey - eyeRy * 0.35);
        ctx.lineTo(ex - eyeRx - (cfg.eyeStyle === 'cat_eye' ? 3.2 : 2.2), ey - eyeRy * 0.85);
        ctx.stroke();
      }

      // Điểm sáng long lanh trong mắt
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - 0.55, ey - 1.5, isMale ? 1.3 : 1.5, 0, Math.PI * 2);
      ctx.arc(ex + 1.25, ey + 1.35, 0.75, 0, Math.PI * 2);
      ctx.fill();

      if (cfg.eyeStyle === 'star' || cfg.eyeStyle === 'ruby_sparkle') {
        ctx.fillStyle = '#FFE066';
        ctx.beginPath();
        ctx.arc(ex + 1.1, ey + 1.2, 1.25, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Má hồng đặt gọn trên gò má (dưới & hơi lùi sau mắt, không dính rìa!)
    ctx.fillStyle = isMale ? 'rgba(255, 145, 152, 0.22)' : 'rgba(255, 130, 158, 0.42)';
    ctx.beginPath();
    ctx.ellipse(6.5, -43.8, 3.4, 1.75, -0.08, 0, Math.PI * 2);
    ctx.fill();

    // Chi tiết má theo đủ 7 kiểu mặt
    if (faceStyle === 'blush_freckles') {
      ctx.fillStyle = 'rgba(176, 102, 74, 0.65)';
      for (const [fx, fy] of [[5.2, -44.2], [7.2, -43.4], [8.6, -44.5]] as const) {
        ctx.beginPath();
        ctx.arc(fx, fy, 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (faceStyle === 'cherry_lips') {
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(8.6, -43.6, 0.9, 0, Math.PI * 2);
      ctx.fill();
    } else if (faceStyle === 'bandage_cheek') {
      ctx.save();
      ctx.translate(5.5, -43.8);
      ctx.rotate(-0.18);
      ctx.fillStyle = '#FFF3DF';
      ctx.strokeStyle = '#C99E74';
      ctx.lineWidth = 1;
      roundRectPath(ctx, -3.5, -1.9, 7, 3.8, 1.4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Miệng góc nghiêng gọn gàng bên trong đường má/cằm (x = 12.2..16.2)
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.45;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (emote === 'cheer' || emote === 'dance') {
      ctx.fillStyle = '#EE5270';
      ctx.arc(13.8, -42.6, 2.5, 0, Math.PI);
      ctx.fill();
      ctx.stroke();
    } else if (faceStyle === 'cat_mouth') {
      ctx.moveTo(11.4, -42.8);
      ctx.quadraticCurveTo(13.0, -40.9, 14.3, -42.6);
      ctx.quadraticCurveTo(15.4, -41.0, 16.5, -42.7);
      ctx.stroke();
    } else if (faceStyle === 'surprised') {
      ctx.fillStyle = '#F27D94';
      ctx.ellipse(14.0, -42.3, 1.7, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (faceStyle === 'cherry_lips') {
      ctx.fillStyle = '#F25C7A';
      ctx.beginPath();
      ctx.ellipse(14.0, -42.3, 2.4, 1.5, -0.08, 0, Math.PI * 2);
      ctx.fill();
    } else if (isMale || faceStyle === 'smirk') {
      ctx.moveTo(11.8, -42.5);
      ctx.quadraticCurveTo(14.0, -41.5, 16.0, -43.3);
      ctx.stroke();
    } else {
      ctx.moveTo(11.9, -43.1);
      ctx.quadraticCurveTo(14.0, -40.9, 16.0, -43.2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ============================================================================
// 5. KÍNH & PHỤ KIỆN MẶT (8 MÓN)
// ============================================================================
function drawGlasses(ctx: CanvasRenderingContext2D, glasses: ChibiAvatarConfig['glasses'], dir: SpriteDir) {
  if (glasses === 'none' || dir === 'up') return;
  ctx.save();
  if (glasses === 'heart_blush') {
    ctx.fillStyle = '#FF5C8A';
    ctx.font = '9px sans-serif';
    ctx.textAlign = 'center';
    if (dir === 'down') {
      ctx.fillText('❤', -13.5, -42);
      ctx.fillText('❤', 13.5, -42);
    } else {
      ctx.fillText('❤', 6, -42);
    }
    ctx.restore();
    return;
  }

  if (glasses === 'fox_mask_side') {
    ctx.save();
    ctx.translate(dir === 'down' ? 14 : -4, -69);
    ctx.rotate(dir === 'down' ? 0.35 : -0.2);
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-9, -4);
    ctx.lineTo(-6, -12);
    ctx.lineTo(-1, -5);
    ctx.lineTo(1, -5);
    ctx.lineTo(6, -12);
    ctx.lineTo(9, -4);
    ctx.quadraticCurveTo(8, 5, 0, 8);
    ctx.quadraticCurveTo(-8, 5, -9, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#EE4B6A';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-5, -1);
    ctx.lineTo(-2, 0.5);
    ctx.moveTo(5, -1);
    ctx.lineTo(2, 0.5);
    ctx.stroke();
    ctx.restore();
    ctx.restore();
    return;
  }

  if (glasses === 'cyber_visor') {
    ctx.fillStyle = 'rgba(61, 242, 208, 0.55)';
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 1.6;
    if (dir === 'down') {
      roundRectPath(ctx, -16, -54.5, 32, 8.5, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.fillRect(-12, -52.5, 10, 2);
    } else {
      roundRectPath(ctx, 3.5, -54.2, 15, 8.2, 4);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(3.5, -50.2);
      ctx.lineTo(-5.2, -50.2);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (glasses === 'monocle_gold') {
    ctx.strokeStyle = '#E0A81E';
    ctx.fillStyle = 'rgba(255, 250, 215, 0.26)';
    ctx.lineWidth = 1.75;
    const mx = dir === 'down' ? 8.2 : 10.4;
    ctx.beginPath();
    ctx.ellipse(mx, -49.8, dir === 'side' ? 4.8 : 5.8, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(mx - (dir === 'side' ? 4.6 : -5.5), -47.5);
    ctx.quadraticCurveTo(mx - (dir === 'side' ? 6.8 : -8), -41.5, mx - (dir === 'side' ? 4.2 : -5), -36);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const isShades = glasses === 'cool_shades';
  const isStar = glasses === 'star_glasses';
  ctx.strokeStyle = isShades ? '#1F1B2E' : isStar ? '#1AA3E8' : '#D49A0E';
  ctx.fillStyle = isShades ? 'rgba(31, 27, 46, 0.86)' : isStar ? 'rgba(26, 163, 232, 0.22)' : 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = 1.75;

  if (dir === 'down') {
    ctx.beginPath();
    ctx.arc(-8.2, -50.2, 5.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(8.2, -50.2, 5.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-2.4, -50.2);
    ctx.lineTo(2.4, -50.2);
    ctx.stroke();
  } else {
    // Mắt kính ôm sát mắt ngang (10.4) + gọng kính gác lên tai (-5.4)
    ctx.beginPath();
    ctx.ellipse(10.4, -49.8, 4.6, 5.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(5.8, -50.0);
    ctx.lineTo(-5.2, -50.4);
    ctx.stroke();
  }
  ctx.restore();
}

// ============================================================================
// 6. MŨ & PHỤ KIỆN ĐẦU (12 MÓN)
// ============================================================================
function drawHat(ctx: CanvasRenderingContext2D, hat: ChibiAvatarConfig['hat'], dir: SpriteDir) {
  if (hat === 'none') return;
  ctx.save();
  if (dir === 'side') ctx.translate(-1.2, 0);
  ctx.strokeStyle = INK;
  ctx.lineWidth = LINE_OUTLINE;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (hat) {
    case 'crown': {
      ctx.fillStyle = '#FFD046';
      ctx.beginPath();
      ctx.moveTo(-11, -74.5);
      ctx.lineTo(-13, -87);
      ctx.lineTo(-4.5, -80.5);
      ctx.lineTo(0, -90);
      ctx.lineTo(4.5, -80.5);
      ctx.lineTo(13, -87);
      ctx.lineTo(11, -74.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EE5270';
      ctx.beginPath();
      ctx.arc(0, -79, 2.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'bamboo_hat': {
      ctx.fillStyle = '#F2C97D';
      ctx.beginPath();
      ctx.moveTo(-29, -68);
      ctx.quadraticCurveTo(0, -94, 29, -68);
      ctx.quadraticCurveTo(0, -62.5, -29, -68);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EE5270';
      ctx.fillRect(-10, -74.5, 20, 3.8);
      break;
    }
    case 'sakura_bow': {
      ctx.fillStyle = '#FF7FA0';
      ctx.beginPath();
      ctx.ellipse(-8.5, -76, 8.2, 5.2, -0.25, 0, Math.PI * 2);
      ctx.ellipse(8.5, -76, 8.2, 5.2, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFE3EC';
      ctx.beginPath();
      ctx.arc(0, -76, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'cat_ears_bell': {
      for (const side of [-1, 1]) {
        ctx.fillStyle = '#3A2E42';
        ctx.beginPath();
        ctx.moveTo(side * 6, -73);
        ctx.lineTo(side * 15, -88);
        ctx.lineTo(side * 18, -71);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FF9EBB';
        ctx.beginPath();
        ctx.moveTo(side * 8.5, -73);
        ctx.lineTo(side * 14, -83);
        ctx.lineTo(side * 16, -72);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#FFD046';
      ctx.beginPath();
      ctx.arc(12, -73, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'beret_cream': {
      ctx.fillStyle = '#FFF1D6';
      ctx.beginPath();
      ctx.ellipse(-2, -77, 21, 9, -0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#C93552';
      ctx.fillRect(-2, -88, 3, 5);
      break;
    }
    case 'cap_street': {
      ctx.fillStyle = '#2F4E86';
      ctx.beginPath();
      ctx.arc(0, -68, 22, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EE5270';
      ctx.beginPath();
      ctx.ellipse(dir === 'side' ? 12 : 4, -68, 17, 4.5, 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'halo_angel': {
      ctx.strokeStyle = '#FFD859';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.ellipse(0, -86, 15, 4.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#FFFCE0';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      break;
    }
    case 'panda_hood': {
      ctx.fillStyle = '#2E283A';
      ctx.beginPath();
      ctx.arc(-16, -79, 7, 0, Math.PI * 2);
      ctx.arc(16, -79, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, -68, 22.5, Math.PI * 0.96, Math.PI * 2.04);
      ctx.quadraticCurveTo(0, -72, -22.5, -68);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'bunny_ears': {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(-8.5, -85, 5, 13, -0.15, 0, Math.PI * 2);
      ctx.ellipse(8.5, -85, 5, 13, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FF9EBB';
      ctx.beginPath();
      ctx.ellipse(-8.5, -85, 2.3, 8.2, -0.15, 0, Math.PI * 2);
      ctx.ellipse(8.5, -85, 2.3, 8.2, 0.15, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'zhuangyuan_hat': {
      ctx.fillStyle = '#D9344E';
      roundRectPath(ctx, -15, -85, 30, 15, 5.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F5C443';
      ctx.beginPath();
      ctx.ellipse(-25, -77.5, 11, 4, -0.1, 0, Math.PI * 2);
      ctx.ellipse(25, -77.5, 11, 4, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'dragon_band': {
      ctx.fillStyle = '#F5B82E';
      roundRectPath(ctx, -18, -75, 36, 6.5, 3.5);
      ctx.fill();
      ctx.stroke();
      if (dir !== 'up') {
        ctx.fillStyle = '#EE5270';
        ctx.beginPath();
        ctx.arc(0, -77.5, 6.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
  }
  ctx.restore();
}

// ============================================================================
// 7. PHỤ KIỆN CẦM TAY TRÁI (9), TAY PHẢI (8), VÀ 2 TAY (6)
// ============================================================================
function drawLeftProp(ctx: CanvasRenderingContext2D, prop: LeftPropId, x: number, y: number, mirrorX = false) {
  if (prop === 'none') return;
  ctx.save();
  ctx.translate(x, y);
  if (mirrorX) ctx.scale(-1, 1);
  ctx.scale(0.86, 0.86);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.lineJoin = 'round';

  if (prop === 'boba_tea') {
    // Cel-shading 2 tông ấm cho ly trà sữa (bỏ gradient 3D)
    ctx.fillStyle = '#F0CAA0';
    ctx.beginPath();
    ctx.moveTo(-5.5, -7);
    ctx.lineTo(5.5, -7);
    ctx.lineTo(4.1, 7.5);
    ctx.lineTo(-4.1, 7.5);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#D9A16C';
    ctx.fillRect(0.6, -8, 6, 17);
    ctx.restore();
    ctx.stroke();
    ctx.fillStyle = '#FFF9F2';
    ctx.fillRect(-4.7, -6.4, 9.4, 3);
    ctx.fillStyle = '#E2F5FF';
    roundRectPath(ctx, -6.5, -10, 13, 3.6, 1.8);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#EE5270';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(2, -16);
    ctx.stroke();
    ctx.fillStyle = INK;
    for (const bx of [-2, 0.4, 2.2]) {
      ctx.beginPath();
      ctx.arc(bx, 4.8, 1.15, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (prop === 'red_lantern') {
    ctx.strokeStyle = '#9C6B30';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(0, -6);
    ctx.stroke();
    ctx.fillStyle = '#EE5270';
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.ellipse(0, 2, 7.2, 8.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F5C443';
    ctx.fillRect(-3.6, -7, 7.2, 2.6);
    ctx.fillRect(-3.2, 9.5, 6.4, 2.4);
  } else if (prop === 'paper_fan') {
    ctx.fillStyle = '#FFF8E8';
    ctx.beginPath();
    ctx.moveTo(0, 5);
    ctx.arc(0, 5, 11.5, -Math.PI * 0.84, -Math.PI * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(156, 107, 48, 0.45)';
    ctx.lineWidth = 0.9;
    for (const ang of [-Math.PI * 0.68, -Math.PI * 0.5, -Math.PI * 0.32]) {
      ctx.beginPath();
      ctx.moveTo(0, 5);
      ctx.lineTo(Math.cos(ang) * 11, 5 + Math.sin(ang) * 11);
      ctx.stroke();
    }
    ctx.fillStyle = '#EE5270';
    ctx.beginPath();
    ctx.arc(0, -2, 2.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (prop === 'tanghulu') {
    ctx.strokeStyle = '#9C6B30';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(0, -15);
    ctx.stroke();
    ctx.fillStyle = '#EE3D55';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    for (const ty of [-12, -6.5, -1]) {
      ctx.beginPath();
      ctx.arc(0, ty, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.arc(-1.1, ty - 1, 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#EE3D55';
    }
  } else if (prop === 'jade_flute') {
    ctx.rotate(-0.45);
    ctx.fillStyle = '#2AC99C';
    roundRectPath(ctx, -2.2, -16, 4.4, 28, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#EE5270';
    ctx.beginPath();
    ctx.arc(0, 13, 2.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (prop === 'plush_panda') {
    ctx.fillStyle = '#2E283A';
    ctx.beginPath();
    ctx.arc(-4.5, -7, 2.5, 0, Math.PI * 2);
    ctx.arc(4.5, -7, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, -1, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2E283A';
    ctx.beginPath();
    ctx.arc(-2.2, -1.5, 1.4, 0, Math.PI * 2);
    ctx.arc(2.2, -1.5, 1.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (prop === 'magic_wand') {
    ctx.strokeStyle = '#FF7FA0';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(0, -12);
    ctx.stroke();
    ctx.fillStyle = '#FFE066';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a1 = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      const a2 = a1 + Math.PI / 5;
      ctx.lineTo(Math.cos(a1) * 7, -14 + Math.sin(a1) * 7);
      ctx.lineTo(Math.cos(a2) * 3.2, -14 + Math.sin(a2) * 3.2);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (prop === 'camera_retro') {
    ctx.fillStyle = '#4A3F52';
    roundRectPath(ctx, -7, -5, 14, 10, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#8AD4FA';
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFD046';
    ctx.fillRect(3, -4, 2.5, 2);
  }
  ctx.restore();
}

function drawRightProp(ctx: CanvasRenderingContext2D, prop: RightPropId, x: number, y: number, mirrorX = false) {
  if (prop === 'none') return;
  ctx.save();
  ctx.translate(x, y);
  if (mirrorX) ctx.scale(-1, 1);
  ctx.scale(0.86, 0.86);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.lineJoin = 'round';

  if (prop === 'wooden_sword') {
    ctx.rotate(-0.35);
    ctx.fillStyle = '#D99B5E';
    ctx.beginPath();
    ctx.moveTo(-2.5, 2);
    ctx.lineTo(-2, -20);
    ctx.lineTo(0, -25);
    ctx.lineTo(2, -20);
    ctx.lineTo(2.5, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F5C443';
    roundRectPath(ctx, -6, 1, 12, 3.5, 1.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#6B3E26';
    roundRectPath(ctx, -2, 4, 4, 7, 1.5);
    ctx.fill();
    ctx.stroke();
  } else if (prop === 'scroll_calligraphy') {
    ctx.rotate(0.25);
    ctx.fillStyle = '#FFF7DE';
    roundRectPath(ctx, -4, -12, 8, 22, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#EE5270';
    ctx.fillRect(-4.5, -2, 9, 3.5);
    ctx.fillStyle = '#C98A54';
    ctx.fillRect(-5, -14, 10, 3);
    ctx.fillRect(-5, 9, 10, 3);
  } else if (prop === 'pink_umbrella') {
    ctx.strokeStyle = '#8A563C';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(-4, -30);
    ctx.stroke();
    ctx.fillStyle = '#FF9EBB';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-24, -22);
    ctx.quadraticCurveTo(-4, -44, 16, -24);
    ctx.quadraticCurveTo(-4, -27, -24, -22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (prop === 'bouquet_rose') {
    ctx.fillStyle = '#FFF1D6';
    ctx.beginPath();
    ctx.moveTo(-6, -4);
    ctx.lineTo(6, -4);
    ctx.lineTo(0, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    for (const [bx, by, col] of [[-4, -6, '#EE4B6A'], [4, -6, '#FF7FA0'], [0, -10, '#FF4D6D']] as const) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(bx, by, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (prop === 'shield_jade') {
    ctx.fillStyle = '#15B89A';
    ctx.beginPath();
    ctx.arc(0, -1, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#FFD046';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -1, 6.2, 0, Math.PI * 2);
    ctx.stroke();
  } else if (prop === 'coffee_cup') {
    ctx.fillStyle = '#FFF8EE';
    roundRectPath(ctx, -5, -6, 10, 12, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#9E663B';
    ctx.fillRect(-5, -2, 10, 4.5);
    ctx.fillStyle = '#57434E';
    roundRectPath(ctx, -6, -9, 12, 3.2, 1.5);
    ctx.fill();
    ctx.stroke();
  } else if (prop === 'microphone_star') {
    ctx.fillStyle = '#3A3448';
    roundRectPath(ctx, -2, -2, 4, 11, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFD046';
    ctx.beginPath();
    ctx.arc(0, -6, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawTwoHandProp(ctx: CanvasRenderingContext2D, prop: TwoHandPropId, dir: SpriteDir) {
  if (prop === 'none') return;
  ctx.save();
  ctx.translate(dir === 'side' ? 7 : 0, -21);
  ctx.strokeStyle = INK;
  ctx.lineWidth = LINE_OUTLINE;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (prop === 'giant_plush_bao') {
    ctx.fillStyle = '#2E283A';
    ctx.beginPath();
    ctx.arc(-8, -9, 4, 0, Math.PI * 2);
    ctx.arc(8, -9, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(0, 1, 11.5, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (dir !== 'up') {
      ctx.fillStyle = '#2E283A';
      ctx.beginPath();
      ctx.arc(-4, -1, 2.3, 0, Math.PI * 2);
      ctx.arc(4, -1, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FF9EBB';
      ctx.beginPath();
      ctx.arc(-6.5, 2.5, 1.8, 0, Math.PI * 2);
      ctx.arc(6.5, 2.5, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (prop === 'pipa_lute') {
    ctx.rotate(-0.48);
    ctx.fillStyle = '#E5B06E';
    ctx.beginPath();
    ctx.ellipse(0, 4, 8, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#9C5E2D';
    roundRectPath(ctx, -2.2, -18, 4.4, 15, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#45303C';
    ctx.fillRect(-3.5, 3, 7, 2);
  } else if (prop === 'guzheng_mini') {
    ctx.fillStyle = '#C98344';
    roundRectPath(ctx, -18, -5, 36, 10, 4);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#FFF3C4';
    ctx.lineWidth = 0.9;
    for (const sy of [-2, 0, 2]) {
      ctx.beginPath();
      ctx.moveTo(-14, sy);
      ctx.lineTo(14, sy);
      ctx.stroke();
    }
  } else if (prop === 'electric_guitar') {
    ctx.rotate(-0.42);
    ctx.fillStyle = '#EE4B6A';
    ctx.beginPath();
    ctx.moveTo(-9, 10);
    ctx.lineTo(-7, -2);
    ctx.lineTo(0, -6);
    ctx.lineTo(8, -2);
    ctx.lineTo(9, 11);
    ctx.lineTo(0, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2B2F45';
    roundRectPath(ctx, -2, -22, 4, 19, 1.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3DF2D0';
    ctx.fillRect(-4, 1, 8, 3);
  } else if (prop === 'bamboo_staff') {
    ctx.rotate(-0.22);
    ctx.fillStyle = '#25B88E';
    roundRectPath(ctx, -24, -2.5, 48, 5, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFD046';
    ctx.fillRect(-10, -2.5, 3, 5);
    ctx.fillRect(8, -2.5, 3, 5);
  }
  ctx.restore();
}

// ============================================================================
// 8. HÀM CHÍNH VẼ NHÂN VẬT CHIBI 2D (ĐẦY ĐỦ 18+ LỚP & ĐẢO HƯỚNG 180° CHUẨN)
// ============================================================================
export function drawChibiCharacter(
  ctx: CanvasRenderingContext2D,
  cfg: ChibiAvatarConfig,
  x: number,
  y: number,
  opts: CharacterRenderOpts,
) {
  const { spriteDir, flipX } = facingToSpriteDir(opts.dir);
  const scale = opts.scale ?? 1;
  const t = opts.time + (opts.phase ?? 0);

  // Mặc định dùng bộ Chibi 2D có khớp tay/chân bước đi, đạp xe, ngồi ô tô mượt mà 100%.
  // Chỉ bật thử nghiệm ghép lớp ảnh tĩnh V4 khi truyền `useBaseSpriteFrame: true` hoặc `window.__yubaoUseV4PaperDoll = true`.
  const useV4PaperDoll =
    opts.useBaseSpriteFrame === true ||
    (typeof window !== 'undefined' && Boolean((window as unknown as { __yubaoUseV4PaperDoll?: boolean }).__yubaoUseV4PaperDoll));
  if (useV4PaperDoll) {
    if (opts.renderLayer === 'farLimbs') return;
    const spDir = spriteDir === 'up' ? 'sau' : spriteDir === 'down' ? 'truoc' : 'ngang';
    const composed = getComposedV4Character(cfg, spDir, {
      hideShoes: opts.hideShoes,
      hideProp: opts.hideProp,
    });
    if (composed) {
      const targetBaseH = 92 * scale;
      const ratio = targetBaseH / composed.baseHeight;
      const drawW = composed.canvas.width * ratio;
      const drawH = composed.canvas.height * ratio;
      const anchorDx = composed.anchorX * ratio;
      const anchorDy = composed.anchorY * ratio;

      const isCar = opts.pose === 'sit_car';
      const isBike = opts.pose === 'ride_bike';
      const isMoto = opts.pose === 'ride_moto';
      const isFloat = opts.pose === 'float';
      const emote = opts.emote ?? 'none';

      let offsetY = 0;
      let tilt = 0;
      let sxScale = 1;
      let syScale = 1;

      if (isCar) {
        // Ngồi gọn trong khoang lái ô tô, cắt sạch phần chân dưới thắt lưng để không lòi dưới gầm xe
        offsetY = 26 * scale;
      } else if (isBike || isMoto) {
        // Ngồi hạ mông khớp yên xe đạp / xe máy, nghiêng nhẹ tới trước bám tay lái (KHÔNG đứng lên yên!)
        offsetY = (isBike ? 15 : 13) * scale;
        tilt = isBike ? 0.13 : 0.16;
        if (isBike && opts.walking) {
          offsetY += Math.sin(opts.pedalAngle ?? t * 10) * 1.4 * scale;
        }
      } else if (isFloat) {
        offsetY = Math.sin(t * 3.6) * 2.2 * scale;
        tilt = 0.06;
      } else if (emote === 'dance') {
        offsetY = -Math.abs(Math.sin(t * 9)) * 6.5 * scale;
        tilt = Math.sin(t * 9) * 0.09;
      } else if (emote === 'cheer') {
        offsetY = -Math.abs(Math.sin(t * 8)) * 8.0 * scale;
        syScale = 1 + Math.abs(Math.sin(t * 8)) * 0.04;
      } else if (opts.walking) {
        // Nhịp bước nhún Chibi năng động (mọi lớp áo/tóc/mắt/cánh di chuyển đồng khối mượt mà 60fps!)
        const step = Math.sin(t * 11.5);
        offsetY = -Math.abs(step) * 5.2 * scale;
        tilt = step * 0.055;
        sxScale = 1 + (1 - Math.abs(step)) * 0.025;
        syScale = 1 - (1 - Math.abs(step)) * 0.02;
      } else {
        // Đứng thở mềm mại
        const breath = Math.sin(t * 3.1);
        syScale = 1 + breath * 0.015;
        sxScale = 1 - breath * 0.008;
      }

      ctx.save();
      ctx.translate(x, y + offsetY);
      if (flipX) ctx.scale(-1, 1);
      if (tilt !== 0) ctx.rotate(tilt);
      ctx.scale(sxScale, syScale);

      if (isCar) {
        // Cắt gọn phần thân dưới hông khi ngồi trong cabin ô tô
        ctx.beginPath();
        ctx.rect(-drawW, -drawH, drawW * 2, drawH - targetBaseH * 0.34);
        ctx.clip();
      } else if (isBike || isMoto) {
        // Co nhẹ phần chân dưới khi ngồi gập gối trên xe đạp / xe máy
        ctx.beginPath();
        ctx.rect(-drawW, -drawH, drawW * 2, drawH - targetBaseH * 0.1);
        ctx.clip();
      }

      ctx.drawImage(composed.canvas, -anchorDx, -anchorDy, drawW, drawH);
      ctx.restore();
      return;
    }
  }
  const emote = opts.emote ?? 'none';
  const pal = OUTFIT_PALETTES[cfg.outfit] ?? OUTFIT_PALETTES.modern_mint;
  const isMale: boolean = (cfg.gender as AvatarGender | undefined) === 'male';
  const bottomStyle = cfg.bottom ?? 'match_top';
  const rightProp = cfg.rightProp ?? 'none';
  const twoHandProp = cfg.twoHandProp ?? 'none';
  const hasTwoHand = !opts.hideProp && twoHandProp !== 'none';

  // Xác định mặc váy hay quần dựa theo Quần/Váy rời (`bottom`)
  let wearSkirt = pal.isDressFemale && !isMale;
  let bottomColor = pal.bottomMain;
  let skirtColor = pal.topShade;
  let skirtTrim = pal.topTrim;
  let isPlaidSkirt = false;
  let isShorts = false;

  if (bottomStyle === 'jeans_blue') {
    wearSkirt = false;
    bottomColor = '#3E6BA8';
  } else if (bottomStyle === 'cargo_black') {
    wearSkirt = false;
    bottomColor = '#2A2B38';
  } else if (bottomStyle === 'shorts_khaki') {
    wearSkirt = false;
    isShorts = true;
    bottomColor = '#CFA574';
  } else if (bottomStyle === 'wide_slacks') {
    wearSkirt = false;
    bottomColor = '#343A4F';
  } else if (bottomStyle === 'pleated_white') {
    wearSkirt = true;
    skirtColor = '#FFFDF9';
    skirtTrim = '#DDE5F0';
  } else if (bottomStyle === 'pleated_plaid') {
    wearSkirt = true;
    skirtColor = '#C93854';
    skirtTrim = '#FFD046';
    isPlaidSkirt = true;
  } else if (bottomStyle === 'hanfu_skirt_jade') {
    wearSkirt = true;
    skirtColor = '#22A88B';
    skirtTrim = '#FFD452';
  }

  const isSeated = opts.pose === 'sit_car';
  const isBike = opts.pose === 'ride_bike';
  const isMoto = opts.pose === 'ride_moto';
  const isFloat = opts.pose === 'float';
  const isRiding = isBike || isMoto;
  const isVehiclePose = isSeated || isRiding || isFloat;

  // N-116: Khi ở tư thế bay `float` (Phi Kiếm) tuyệt đối KHÔNG bước đi trên không; đứng 1 chân trước 1 chân sau hơi nghiêng tới trước
  const stride = isFloat ? 0 : opts.walking ? Math.sin(t * 11) : 0;
  const pedalPhase = opts.pedalAngle ?? (opts.walking ? t * 10 : 0);
  let bobY = isBike
    ? 0 // Đồng bộ hoàn toàn theo trục nhún Y của xe đạp, không trượt khỏi yên
    : isMoto
      ? 0 // Đồng bộ hoàn toàn theo trục nhún Y của thân xe, không nhún riêng lệch pha
      : isFloat
        ? Math.sin(t * 3.8) * 1.3
        : opts.walking
          ? -Math.abs(Math.sin(t * 11)) * 4.2
          : Math.sin(t * 3) * 1.0;
  // Tư thế có trọng lượng khi lái xe máy/xe đạp: nghiêng nhẹ thân về trước hướng theo tay lái
  let bodyTilt = isMoto ? 0.175 : isBike ? 0.14 : isFloat ? 0.08 : 0;
  const renderLayer = opts.renderLayer ?? 'all';
  const onlyFarLimbs = renderLayer === 'farLimbs';
  const skipFarLimbs = renderLayer === 'main';

  if (emote === 'dance') {
    bobY = -Math.abs(Math.sin(t * 9)) * 6.5;
    bodyTilt = Math.sin(t * 9) * 0.09;
  } else if (emote === 'cheer') {
    bobY = -Math.abs(Math.sin(t * 8)) * 8.5;
  }

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  if (!opts.hideShadow) {
    ctx.fillStyle = 'rgba(32, 20, 42, 0.17)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 16.5, 5.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.translate(0, bobY);
  ctx.rotate(bodyTilt);
  if (flipX) ctx.scale(-1, 1);

  // Kỹ thuật kẹp lớp (Z-Order) cho tư thế lái xe tay ga (`renderLayer === 'farLimbs'`):
  // Chỉ vẽ riêng Tay bên xa (`farArm`) & Chân bên xa (`farLeg`) nằm PHÍA SAU thân xe!
  const drawBentMotoArm = (sx: number, sy: number, ex: number, ey: number, hx: number, hy: number, isFar: boolean) => {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const sleeveW = pal.sleeveWide ? 7.6 : 6.4;
    // Viền ngoài #3B2A2E / #352832
    ctx.strokeStyle = INK;
    ctx.lineWidth = sleeveW + 2.8;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(ex, ey, hx, hy);
    ctx.stroke();
    // Lõi tay áo gập khuỷu mềm mại
    ctx.strokeStyle = isFar ? pal.topShade : pal.topMain;
    ctx.lineWidth = sleeveW;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(ex, ey, hx, hy);
    ctx.stroke();
    // Bo cổ tay áo
    const ang = Math.atan2(hy - ey, hx - ex);
    ctx.save();
    ctx.translate(hx - Math.cos(ang) * 2.2, hy - Math.sin(ang) * 2.2);
    ctx.rotate(ang);
    ctx.fillStyle = pal.topTrim;
    ctx.fillRect(-1.5, -sleeveW * 0.42, 2.4, sleeveW * 0.84);
    ctx.restore();
    // Bàn tay ôm gọn tay nắm ghi đông
    ctx.fillStyle = isFar ? shadeHex(cfg.skinColor, 0.92) : cfg.skinColor;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(hx + 1.0, hy, 3.1, 2.9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };

  if (onlyFarLimbs && isRiding && spriteDir === 'side') {
    const sh = cfg.shoes;
    const shoeColor =
      sh === 'embroidered_red'
        ? '#EE5270'
        : sh === 'cloth_black'
          ? '#2F2A3E'
          : sh === 'boots_yellow'
            ? '#F0B229'
            : sh === 'high_boots_white'
              ? '#FFFDF9'
              : sh === 'roller_skates'
                ? '#FF7FA0'
                : sh === 'cyber_kicks'
                  ? '#242B42'
                  : sh === 'cloud_sandals'
                    ? '#8CE8D2'
                    : '#16B597';
    if (isBike) {
      // Chân đạp bên xa (khuất sau khung xe đạp)
      const px = 11.0 + Math.cos(pedalPhase + Math.PI) * 5.8;
      const py = 10.0 + Math.sin(pedalPhase + Math.PI) * 4.8;
      const kneeX = (px + 2) * 0.56 + 4.5;
      const kneeY = (-13 + py) * 0.48;
      ctx.save();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 8.0;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(1.2, -13.5);
      ctx.lineTo(kneeX, kneeY);
      ctx.lineTo(px, py);
      ctx.stroke();
      const legCol = wearSkirt || isShorts ? cfg.skinColor : bottomColor;
      ctx.strokeStyle = shadeHex(legCol, 0.84);
      ctx.lineWidth = 4.9;
      ctx.beginPath();
      ctx.moveTo(1.2, -13.5);
      ctx.lineTo(kneeX, kneeY);
      ctx.lineTo(px, py);
      ctx.stroke();
      if (!opts.hideShoes) {
        ctx.fillStyle = shadeHex(shoeColor, 0.82);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.5;
        roundRectPath(ctx, px - 3.2, py - 2.2, 9.8, 4.8, 2.4);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      // Tay bên xa bám phía xa tay lái xe đạp
      drawBentMotoArm(3.8, -32.2, 11.8, -29.0, 18.4, -33.2, true);
    } else {
      // Chân bên xa (khuất sau thân xe máy)
      const kneeX = 13.6;
      const kneeY = -6.2;
      const footX = 13.4;
      const footY = 4.2;
      ctx.save();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 8.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(1.2, -13.5);
      ctx.lineTo(kneeX, kneeY);
      ctx.lineTo(footX, footY);
      ctx.stroke();
      const legCol = wearSkirt || isShorts ? cfg.skinColor : bottomColor;
      ctx.strokeStyle = shadeHex(legCol, 0.84);
      ctx.lineWidth = 5.0;
      ctx.beginPath();
      ctx.moveTo(1.2, -13.5);
      ctx.lineTo(kneeX, kneeY);
      ctx.lineTo(footX, footY);
      ctx.stroke();
      if (!opts.hideShoes) {
        ctx.fillStyle = shadeHex(shoeColor, 0.82);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.5;
        roundRectPath(ctx, footX - 2.6, footY - 2.0, 10.2, 4.9, 2.4);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      // Tay bên xa (gập khuỷu tự nhiên, bám phía xa ghi đông)
      drawBentMotoArm(3.8, -32.2, 11.4, -29.2, 17.6, -34.2, true);
    }
    ctx.restore();
    return;
  }

  // === TỈ LỆ CHUẨN KHUÔN DUYỆT (Nam ≈ 43.1%, Nữ ≈ 45.7%) + TRỤC CỔ `headAnchor` ===
  const rig = isMale ? RIG_PROPORTIONS.male : RIG_PROPORTIONS.female;
  const useStandingRig = !isRiding && !isSeated;
  const legTopY = useStandingRig ? rig.legTopY : -15.0;
  const shoulderY = useStandingRig ? rig.shoulderY : -35.5;
  const detailShiftY = shoulderY - -35.5; // Dịch toàn bộ chi tiết cổ áo/cà vạt/đai lưng khớp chuẩn vai mới
  const headAnchorX = spriteDir === 'side' ? (isRiding ? 0.8 : -0.4) : 0;
  const headAnchorY = useStandingRig ? rig.headAnchorY : isMale ? -38.4 : -37.6;
  const headScale = rig.headScale;
  const headNod =
    isRiding
      ? -bodyTilt * 0.48
      : emote === 'dance'
        ? -bodyTilt * 0.35
        : opts.walking
          ? Math.sin(t * 11 - 0.55) * 0.032
          : Math.sin(t * 2.6) * 0.014;
  const withHeadAnchor = (drawFn: () => void) => {
    ctx.save();
    ctx.translate(headAnchorX, headAnchorY);
    if (headNod !== 0) ctx.rotate(headNod);
    ctx.scale(headScale, headScale);
    ctx.translate(0, 36.2); // Đặt cằm địa phương (-36.2) khớp tuyệt đối vào trục cổ headAnchor
    drawFn();
    ctx.restore();
  };

  drawAura(ctx, cfg.aura, t, false);

  if (spriteDir !== 'up') {
    ctx.save();
    if (detailShiftY !== 0) ctx.translate(0, detailShiftY * 0.65);
    drawWings(ctx, cfg.wing, spriteDir, t);
    ctx.restore();
    withHeadAnchor(() => drawHairBack(ctx, cfg, spriteDir, t));
  }

  // === CHUẨN LOGIC 180° KHI QUAY RA SAU ('up') ===
  // Tay trái (`prop`) đảo sang TRÁI (-16.2), Tay phải (`rightProp`) đảo sang PHẢI (+16.2),
  // Đồ 2 tay (`twoHandProp`) nằm trước ngực -> vẽ PHÍA SAU thân & phụ kiện lưng khi quay Sau!
  // N-116: Ẩn toàn bộ vật cầm tay ở MỌI tư thế xe (kể cả `float`) ở tầng renderer, không phụ thuộc nơi gọi
  const handPropY = shoulderY + 15.2;
  if (spriteDir === 'up' && !opts.hideProp && !isVehiclePose) {
    if (hasTwoHand) {
      ctx.save();
      if (detailShiftY !== 0) ctx.translate(0, detailShiftY * 0.55);
      drawTwoHandProp(ctx, twoHandProp, 'up');
      ctx.restore();
    } else {
      if (cfg.prop !== 'none') drawLeftProp(ctx, cfg.prop, -15.8, handPropY, true);
      if (rightProp !== 'none') drawRightProp(ctx, rightProp, 15.8, handPropY, true);
    }
  }

  ctx.strokeStyle = INK;
  ctx.lineWidth = LINE_OUTLINE;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // --- Chân & 8 Kiểu Giày (Chân thuôn thanh thoát giống khuôn chuẩn, pivot đáy = 0) ---
  if (!isSeated) {
    const sh = cfg.shoes;
    const shoeColor =
      sh === 'embroidered_red'
        ? '#DF566B'
        : sh === 'cloth_black'
          ? '#3E364A'
          : sh === 'boots_yellow'
            ? '#EBB344'
            : sh === 'high_boots_white'
              ? '#FFF8EE'
              : sh === 'roller_skates'
                ? '#F288A2'
                : sh === 'cyber_kicks'
                  ? '#343C54'
                  : sh === 'cloud_sandals'
                    ? '#8ADCC8'
                    : '#3EB59A';

    const drawLeg = (lx: number, swingY: number, swingX: number, isFarSide = false) => {
      const legH = Math.max(11.5, -legTopY - 1.5);
      const strideAngle = spriteDir === 'side' ? -swingX * 0.036 : 0;
      ctx.save();
      ctx.translate(lx + swingX * 0.55, legTopY + swingY);
      if (strideAngle !== 0) ctx.rotate(strideAngle);
      const legFill = wearSkirt || isShorts ? cfg.skinColor : bottomColor;
      const baseLegCol = isFarSide ? shadeHex(legFill, 0.88) : legFill;
      const shadeLegCol = shadeHex(baseLegCol, 0.88);
      // Chân thuôn nhẹ từ đùi (3.8) xuống cổ chân (2.9) y hệt khuôn chuẩn!
      const traceLeg = () => {
        ctx.beginPath();
        ctx.moveTo(-3.7, 0);
        ctx.quadraticCurveTo(0, -1.6, 3.7, 0);
        ctx.lineTo(2.9, legH);
        ctx.quadraticCurveTo(0, legH + 1.4, -2.9, legH);
        ctx.closePath();
      };
      ctx.fillStyle = baseLegCol;
      traceLeg();
      ctx.fill();
      // Cel-shading 1 lớp: bóng hắt nhẹ ngay dưới gấu váy/quần
      ctx.save();
      traceLeg();
      ctx.clip();
      ctx.fillStyle = shadeLegCol;
      ctx.fillRect(-5, -2, 10, 5.2);
      ctx.restore();
      ctx.strokeStyle = INK;
      ctx.lineWidth = LINE_OUTLINE;
      traceLeg();
      ctx.stroke();

      if (!opts.hideShoes) {
        const shoeTopY = legH - 2.6;
        if (sh === 'high_boots_white') {
          ctx.fillStyle = isFarSide ? '#E8DFD3' : '#FFF8EE';
          roundRectPath(ctx, -3.7, legH * 0.34, 7.4, legH * 0.68, 2.4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#F5C758';
          ctx.fillRect(-3.3, legH * 0.42, 6.6, 1.6);
        } else if (wearSkirt) {
          ctx.fillStyle = isFarSide ? '#E8DFE2' : '#FFFBF5';
          ctx.fillRect(-2.7, legH - 5.2, 5.4, 3.2);
        }
        ctx.fillStyle = isFarSide ? shadeHex(shoeColor, 0.86) : shoeColor;
        const shoeLeft = spriteDir === 'side' ? -3.4 : -4.1;
        const shoeW = spriteDir === 'side' ? 9.6 : 8.6;
        roundRectPath(ctx, shoeLeft, shoeTopY, shoeW, 5.0, 2.5);
        ctx.fill();
        ctx.stroke();
        if (sh === 'cyber_kicks') {
          ctx.fillStyle = '#5CE0C6';
          ctx.fillRect(shoeLeft + 0.6, shoeTopY + 3.4, shoeW - 1.2, 1.5);
        } else if (sh === 'roller_skates') {
          ctx.fillStyle = '#473D52';
          ctx.beginPath();
          ctx.arc(shoeLeft + 2.3, shoeTopY + 5.7, 1.75, 0, Math.PI * 2);
          ctx.arc(shoeLeft + shoeW - 2.1, shoeTopY + 5.7, 1.75, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = 'rgba(255, 250, 240, 0.36)';
          ctx.fillRect(shoeLeft + 1.8, shoeTopY + 1.0, 4.8, 1.3);
        }
      }
      ctx.restore();
    };

    if (isMoto && spriteDir === 'side') {
      // Xe tay ga / xe máy: đầu gối cong tự nhiên có khoảng thoáng với yếm xe, bàn chân đặt gọn trên sàn để chân
      const drawMotoLeg = (dx: number, dy: number, isFar: boolean) => {
        const kneeX = 11.2 + dx;
        const kneeY = -5.8 + dy;
        const footX = 11.2 + dx;
        const footY = 4.8 + dy;
        ctx.save();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 8.4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(0 + dx * 0.4, -13.5);
        ctx.lineTo(kneeX, kneeY);
        ctx.lineTo(footX, footY);
        ctx.stroke();
        const legCol = wearSkirt || isShorts ? cfg.skinColor : bottomColor;
        ctx.strokeStyle = isFar ? shadeHex(legCol, 0.86) : legCol;
        ctx.lineWidth = 5.2;
        ctx.beginPath();
        ctx.moveTo(0 + dx * 0.4, -13.5);
        ctx.lineTo(kneeX, kneeY);
        ctx.lineTo(footX, footY);
        ctx.stroke();
        if (!opts.hideShoes) {
          ctx.fillStyle = isFar ? shadeHex(shoeColor, 0.84) : shoeColor;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.5;
          roundRectPath(ctx, footX - 2.6, footY - 2.0, 10.4, 5.0, 2.5);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      };
      // Khi chạy ở chế độ kẹp lớp `main`, chân bên xa đã vẽ ở lớp `farLimbs` sau thân xe!
      if (!skipFarLimbs) drawMotoLeg(2.2, -0.8, true);
      drawMotoLeg(-0.4, 0.2, false);
    } else if (isBike && spriteDir === 'side') {
      const drawPedalLeg = (phaseOff: number, isFar = false) => {
        const px = 11.0 + Math.cos(pedalPhase + phaseOff) * 5.8;
        const py = 10.0 + Math.sin(pedalPhase + phaseOff) * 4.8;
        const kneeX = (px + 2) * 0.56 + 4.5;
        const kneeY = (-13 + py) * 0.48;
        ctx.save();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 8.2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(0, -13.5);
        ctx.lineTo(kneeX, kneeY);
        ctx.lineTo(px, py);
        ctx.stroke();
        const legCol = wearSkirt || isShorts ? cfg.skinColor : bottomColor;
        ctx.strokeStyle = isFar ? shadeHex(legCol, 0.84) : legCol;
        ctx.lineWidth = 5.0;
        ctx.beginPath();
        ctx.moveTo(0, -13.5);
        ctx.lineTo(kneeX, kneeY);
        ctx.lineTo(px, py);
        ctx.stroke();
        if (!opts.hideShoes) {
          ctx.fillStyle = isFar ? shadeHex(shoeColor, 0.82) : shoeColor;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.5;
          roundRectPath(ctx, px - 3.4, py - 2.2, 9.8, 4.9, 2.4);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      };
      if (!skipFarLimbs) drawPedalLeg(Math.PI, true);
      drawPedalLeg(0, false);
    } else if (spriteDir === 'side') {
      drawLeg(1.2, 0, -stride * 5.8, true);
      drawLeg(-1.4, 0, stride * 5.8, false);
    } else {
      drawLeg(-5.6, stride * 3.1, 0);
      drawLeg(5.6, -stride * 3.1, 0);
    }
  }

  // --- Cánh tay thon gọn cel-shading (ăn khớp trục vai shoulderY) ---
  const armReachStanding = isMale ? 13.8 : 12.6;
  const armPivotY = shoulderY + 2.2;
  const drawSlenderArm = (ax: number, ay: number, angle: number, isFar = false, reachLen = armReachStanding) => {
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(angle);
    const sleeveTop = pal.sleeveWide ? 5.6 : 4.8;
    const sleeveBot = pal.sleeveWide ? 7.4 : 5.2;
    const sleeveLen = reachLen;

    const traceSleeve = () => {
      ctx.beginPath();
      ctx.moveTo(-sleeveTop / 2, 0);
      ctx.quadraticCurveTo(0, -2.0, sleeveTop / 2, 0);
      ctx.lineTo(sleeveBot / 2, sleeveLen);
      ctx.quadraticCurveTo(0, sleeveLen + 1.4, -sleeveBot / 2, sleeveLen);
      ctx.closePath();
    };
    ctx.fillStyle = isFar ? pal.topShade : pal.topMain;
    traceSleeve();
    ctx.fill();
    if (!isFar) {
      ctx.save();
      traceSleeve();
      ctx.clip();
      ctx.fillStyle = pal.topShade;
      ctx.fillRect(-sleeveBot / 2 - 1, sleeveLen * 0.56, sleeveBot * 0.45 + 1, sleeveLen * 0.55);
      ctx.restore();
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = LINE_OUTLINE * 0.92;
    traceSleeve();
    ctx.stroke();

    ctx.fillStyle = pal.topTrim;
    ctx.fillRect(-sleeveBot / 2 + 0.8, sleeveLen - 2.4, sleeveBot - 1.6, 2.0);

    ctx.fillStyle = isFar ? shadeHex(cfg.skinColor, 0.90) : cfg.skinColor;
    ctx.beginPath();
    ctx.ellipse(0, sleeveLen + 2.3, 2.7, 2.85, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };

  const waveAngle = emote === 'wave' || emote === 'cheer' ? -2.25 + Math.sin(t * 14) * 0.3 : 0;

  if (spriteDir === 'side') {
    if (isRiding) {
      // Khi chạy kẹp lớp `main`, tay bên xa đã vẽ ở lớp `farLimbs` sau thân xe
      if (!skipFarLimbs) {
        drawBentMotoArm(3.8, -32.2, 11.4, -29.2, isBike ? 18.4 : 17.6, isBike ? -33.2 : -34.2, true);
      }
    } else {
      const backArmAngle = isSeated ? -1.04 : hasTwoHand ? -0.55 : -stride * 0.38 - 0.08;
      drawSlenderArm(2.8, armPivotY, backArmAngle, true, isSeated ? 11.2 : armReachStanding);
    }
  } else {
    const leftScreenAngle = hasTwoHand
      ? -0.35
      : spriteDir === 'up'
        ? isRiding || isSeated
          ? 0.45
          : 0.20 - stride * 0.26
        : isRiding || isSeated
          ? 0.5
          : 0.17 + stride * 0.26;
    const rightScreenAngle = hasTwoHand
      ? 0.35
      : spriteDir === 'up'
        ? isRiding || isSeated
          ? -0.45
          : -0.20 + stride * 0.26
        : isRiding || isSeated
          ? -0.5
          : emote === 'wave' || emote === 'cheer'
            ? waveAngle
            : -0.17 - stride * 0.26;
    const armOffset = isMale ? 10.8 : 9.6;
    drawSlenderArm(-armOffset, armPivotY, leftScreenAngle, false, isSeated ? 11.2 : armReachStanding);
    drawSlenderArm(armOffset, armPivotY, rightScreenAngle, false, isSeated ? 11.2 : armReachStanding);
  }

  // --- Thân / Áo & Váy/Quần rời (CEL-SHADING 2–3 TÔNG ẤM, KHÔNG GRADIENT 3D!) ---
  const isSide = spriteDir === 'side';
  const bodyCx = isSide ? -0.8 : 0;
  ctx.strokeStyle = INK;
  ctx.lineWidth = LINE_OUTLINE;
  const shoulderHalf = isSide ? (isMale ? 7.4 : 6.6) : isMale ? 10.8 : 9.6;
  const skirtHemHalf = isSide ? (isSeated ? 10.0 : 11.4) : isSeated ? 13.8 : 15.8;
  const skirtBottomY = isSeated ? -16 : useStandingRig ? -11.2 : -9.5;
  const waistY = useStandingRig ? shoulderY + 15.2 : -22;

  const fillTorsoCel = (traceFn: () => void, baseColor: string, shadeColor: string) => {
    ctx.fillStyle = baseColor;
    traceFn();
    ctx.fill();
    // Lớp bóng cel-shading 1 lớp ấm ở mép sau & gấu áo + vệt sáng vai nhỏ
    ctx.save();
    traceFn();
    ctx.clip();
    ctx.fillStyle = shadeColor;
    if (isSide) {
      ctx.fillRect(bodyCx - skirtHemHalf - 2, shoulderY - 3, skirtHemHalf * 0.72, 42);
    } else {
      ctx.fillRect(bodyCx + shoulderHalf * 0.42, shoulderY - 3, skirtHemHalf, 42);
    }
    ctx.fillRect(bodyCx - skirtHemHalf - 2, skirtBottomY - 4.2, skirtHemHalf * 2 + 4, 10);
    // Highlight cel nhỏ gọn trên vai đón sáng
    ctx.fillStyle = 'rgba(255, 250, 240, 0.26)';
    ctx.beginPath();
    ctx.ellipse(bodyCx - shoulderHalf * 0.34, shoulderY + 3.2, shoulderHalf * 0.36, 2.2, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = INK;
    ctx.lineWidth = LINE_OUTLINE;
    traceFn();
    ctx.stroke();
  };

  if (wearSkirt) {
    // Phần áo & váy trên
    const traceDress = () => {
      ctx.beginPath();
      ctx.moveTo(bodyCx - shoulderHalf, shoulderY);
      ctx.quadraticCurveTo(bodyCx, shoulderY - 1.8, bodyCx + shoulderHalf, shoulderY);
      ctx.quadraticCurveTo(
        bodyCx + shoulderHalf + (isSide ? 1.8 : 1.5),
        (shoulderY + skirtBottomY) * 0.5,
        bodyCx + skirtHemHalf,
        skirtBottomY,
      );
      ctx.quadraticCurveTo(bodyCx, skirtBottomY + (isSeated ? 3.5 : 2.6), bodyCx - skirtHemHalf, skirtBottomY);
      ctx.quadraticCurveTo(
        bodyCx - shoulderHalf - (isSide ? 1.2 : 1.5),
        (shoulderY + skirtBottomY) * 0.5,
        bodyCx - shoulderHalf,
        shoulderY,
      );
      ctx.closePath();
    };
    fillTorsoCel(traceDress, pal.topMain, pal.topShade);

    // Nếu chọn chân váy rời (bottom !== 'match_top') -> phủ lớp chân váy tách màu rõ nét!
    if (bottomStyle !== 'match_top' && !isSeated) {
      const traceSkirt = () => {
        ctx.beginPath();
        ctx.moveTo(bodyCx - shoulderHalf - 0.4, waistY);
        ctx.lineTo(bodyCx + shoulderHalf + 0.4, waistY);
        ctx.lineTo(bodyCx + skirtHemHalf, skirtBottomY);
        ctx.quadraticCurveTo(bodyCx, skirtBottomY + 2.6, bodyCx - skirtHemHalf, skirtBottomY);
        ctx.closePath();
      };
      fillTorsoCel(traceSkirt, skirtColor, shadeHex(skirtColor, 0.86));
      if (isPlaidSkirt) {
        ctx.strokeStyle = 'rgba(246, 204, 99, 0.60)';
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(bodyCx - skirtHemHalf * 0.72, (waistY + skirtBottomY) * 0.5);
        ctx.lineTo(bodyCx + skirtHemHalf * 0.72, (waistY + skirtBottomY) * 0.5);
        ctx.moveTo(bodyCx - shoulderHalf * 0.45, waistY);
        ctx.lineTo(bodyCx - skirtHemHalf * 0.45, skirtBottomY + 0.5);
        ctx.moveTo(bodyCx + shoulderHalf * 0.45, waistY);
        ctx.lineTo(bodyCx + skirtHemHalf * 0.45, skirtBottomY + 0.5);
        ctx.stroke();
      }
    }

    if (!isSeated) {
      ctx.strokeStyle = INK_SOFT;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(bodyCx - shoulderHalf * 0.45, waistY);
      ctx.lineTo(bodyCx - skirtHemHalf * 0.48, skirtBottomY);
      ctx.moveTo(bodyCx + shoulderHalf * 0.45, waistY);
      ctx.lineTo(bodyCx + skirtHemHalf * 0.48, skirtBottomY);
      ctx.stroke();
      ctx.strokeStyle = bottomStyle !== 'match_top' ? skirtTrim : pal.topTrim;
      ctx.lineWidth = 1.85;
      ctx.beginPath();
      ctx.moveTo(bodyCx - skirtHemHalf + 1.8, skirtBottomY - 1.3);
      ctx.quadraticCurveTo(bodyCx, skirtBottomY + 1.2, bodyCx + skirtHemHalf - 1.8, skirtBottomY - 1.3);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = LINE_OUTLINE;
    }
  } else {
    const isLongMaleRobe = isMale && bottomStyle === 'match_top' && (pal.isHanfu || pal.isQipao || pal.isRoyal);
    const bodyH = isLongMaleRobe && !isSeated ? (useStandingRig ? 27.5 : 24.5) : useStandingRig ? 22.8 : 19.5;
    const traceShirt = () => {
      ctx.beginPath();
      ctx.moveTo(bodyCx - shoulderHalf, shoulderY);
      ctx.quadraticCurveTo(bodyCx, shoulderY - 1.8, bodyCx + shoulderHalf, shoulderY);
      ctx.lineTo(bodyCx + shoulderHalf - 0.4, shoulderY + bodyH);
      ctx.quadraticCurveTo(bodyCx, shoulderY + bodyH + 2.2, bodyCx - (shoulderHalf - 0.4), shoulderY + bodyH);
      ctx.closePath();
    };
    fillTorsoCel(traceShirt, pal.topMain, pal.topShade);

    if (!isSeated && !isLongMaleRobe) {
      const hipY = shoulderY + bodyH - 3.0;
      const hipH = isShorts ? 6.5 : 8.2;
      ctx.fillStyle = bottomColor;
      roundRectPath(ctx, bodyCx - (shoulderHalf - 0.5), hipY, (shoulderHalf - 0.5) * 2, hipH, 3.2);
      ctx.fill();
      ctx.stroke();
      if (bottomStyle === 'cargo_black') {
        ctx.fillStyle = '#575B70';
        if (isSide) {
          ctx.fillRect(bodyCx - 2, hipY + 2.0, 4.2, 4);
        } else {
          ctx.fillRect(-8.5, hipY + 2.0, 3.8, 4);
          ctx.fillRect(4.7, hipY + 2.0, 3.8, 4);
        }
      }
    } else if (isLongMaleRobe && !isSeated) {
      ctx.fillStyle = bottomColor;
      ctx.fillRect(bodyCx + (isSide ? 1.5 : -2.4), legTopY - 2.5, isSide ? 3.5 : 4.8, 7);
    }
  }

  // Chi tiết trang trí 20 loại áo (tự động bám theo trục vai `detailShiftY`!)
  if (spriteDir !== 'up') {
    ctx.save();
    if (detailShiftY !== 0) ctx.translate(0, detailShiftY);
    const detailCx = isSide ? bodyCx + 3.0 : 0;
    if (pal.isHanfu) {
      ctx.strokeStyle = pal.topTrim;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      if (isSide) {
        ctx.moveTo(bodyCx + 0.5, -35.2);
        ctx.lineTo(bodyCx + shoulderHalf - 0.4, -26.5);
      } else {
        ctx.moveTo(-5.2, -35);
        ctx.lineTo(3.6, -26);
        ctx.moveTo(5.2, -35);
        ctx.lineTo(-1.4, -28);
      }
      ctx.stroke();
      ctx.fillStyle =
        pal.isRoyal
          ? '#F6CC63'
          : cfg.outfit === 'hanfu_sakura'
            ? '#DF5B72'
            : cfg.outfit === 'kimono_indigo'
              ? '#DF5B72'
              : '#4682B4';
      ctx.fillRect(bodyCx - (shoulderHalf - 0.2), -24.5, (shoulderHalf - 0.2) * 2, 3.6);
      ctx.fillStyle = '#F7D774';
      ctx.beginPath();
      ctx.arc(detailCx, -22.6, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#DF5B72';
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.moveTo(detailCx, -20.4);
      ctx.lineTo(detailCx, -14.5);
      ctx.stroke();
    } else if (pal.isQipao || pal.isTang) {
      ctx.strokeStyle = pal.topTrim;
      ctx.lineWidth = 1.65;
      for (const ky of [-31.2, -26.5, -21.8]) {
        ctx.beginPath();
        ctx.moveTo(detailCx - (isSide ? 1.8 : 3.2), ky);
        ctx.lineTo(detailCx + (isSide ? 2.2 : 3.2), ky);
        ctx.stroke();
      }
    } else if (cfg.outfit === 'school_navy' || cfg.outfit === 'blazer_cream') {
      ctx.fillStyle = '#FFF9F0';
      ctx.beginPath();
      if (isSide) {
        ctx.moveTo(bodyCx + 1.2, -35.2);
        ctx.lineTo(bodyCx + shoulderHalf - 0.2, -35.2);
        ctx.lineTo(bodyCx + shoulderHalf - 0.6, -25.5);
      } else {
        ctx.moveTo(-4.6, -35.2);
        ctx.lineTo(4.6, -35.2);
        ctx.lineTo(0, -24.5);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#DF566B';
      if (isMale) {
        ctx.beginPath();
        ctx.moveTo(detailCx - 1.5, -34.5);
        ctx.lineTo(detailCx + 1.5, -34.5);
        ctx.lineTo(detailCx + 1.9, -24.5);
        ctx.lineTo(detailCx, -21.8);
        ctx.lineTo(detailCx - 1.9, -24.5);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(detailCx - (isSide ? 2.4 : 4.5), -34.5);
        ctx.lineTo(detailCx + (isSide ? 2.5 : 4.5), -34.5);
        ctx.lineTo(detailCx + (isSide ? 0.6 : 0), -28.5);
        ctx.closePath();
        ctx.fill();
      }
      if (!isSide) {
        ctx.fillStyle = '#F6CC63';
        ctx.beginPath();
        ctx.arc(5.2, -28, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (cfg.outfit === 'hoodie_panda') {
      ctx.fillStyle = '#403442';
      roundRectPath(ctx, detailCx - (isSide ? 3.4 : 5.6), -26.5, isSide ? 6.8 : 11.2, 6.8, 3);
      ctx.fill();
      ctx.fillStyle = '#FFF9F0';
      ctx.beginPath();
      ctx.arc(detailCx - 1.5, -23.5, 1.15, 0, Math.PI * 2);
      ctx.arc(detailCx + 1.7, -23.5, 1.15, 0, Math.PI * 2);
      ctx.fill();
    } else if (cfg.outfit === 'sweater_bear') {
      ctx.fillStyle = '#8F5834';
      ctx.beginPath();
      ctx.arc(detailCx, -26.5, isSide ? 3.2 : 4.2, 0, Math.PI * 2);
      ctx.arc(detailCx - 2.4, -29.8, 1.4, 0, Math.PI * 2);
      ctx.arc(detailCx + 2.4, -29.8, 1.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (pal.isCyber) {
      ctx.strokeStyle = '#5CE0C6';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      if (isSide) {
        ctx.moveTo(bodyCx, -34.5);
        ctx.lineTo(bodyCx + shoulderHalf - 0.8, -27.5);
      } else {
        ctx.moveTo(-6.2, -34.5);
        ctx.lineTo(0, -27.5);
        ctx.lineTo(6.2, -34.5);
      }
      ctx.stroke();
      ctx.fillStyle = '#5CE0C6';
      ctx.fillRect(bodyCx - (shoulderHalf - 1), -20.5, (shoulderHalf - 1) * 2, 2.2);
    } else {
      ctx.fillStyle = pal.topTrim;
      ctx.fillRect(bodyCx - (shoulderHalf - 0.8), -20.5, (shoulderHalf - 0.8) * 2, 2.6);
      if (cfg.outfit === 'street_pink' && !isSide) {
        ctx.strokeStyle = '#FFF8F0';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-2.8, -34.5);
        ctx.lineTo(-2.8, -26);
        ctx.moveTo(2.8, -34.5);
        ctx.lineTo(2.8, -26);
        ctx.stroke();
      }
    }
    ctx.restore();
    ctx.strokeStyle = INK;
    ctx.lineWidth = LINE_OUTLINE;
  }

  if (spriteDir === 'side') {
    if (isRiding) {
      // Tay bên gần: hơi gập khuỷu tự nhiên (chếch lên hướng ghi đông), bàn tay bám chuẩn tay nắm
      drawBentMotoArm(-0.8, -32.2, 8.6, -27.8, isBike ? 17.6 : 16.4, isBike ? -32.8 : -33.8, false);
    } else {
      const holdingProp = !opts.hideProp && !isVehiclePose && cfg.prop !== 'none';
      const frontArmAngle = isSeated
        ? -1.02
        : hasTwoHand
          ? -0.45
          : emote === 'wave'
            ? waveAngle
            : holdingProp
              ? -0.46 + stride * 0.1
              : stride * 0.38;
      drawSlenderArm(-1.8, armPivotY, frontArmAngle, false, isSeated ? 11.2 : armReachStanding);
    }
  }

  // Cổ nối rõ trục `headAnchor` + bóng cel-shading hình cung tròn dưới cằm (giống hệt ảnh mẫu `khuon/`!)
  const neckW = isSide ? 6.4 : 6.8;
  const neckTopY = headAnchorY - 1.5;
  const neckBotY = shoulderY + 1.4;
  const neckLeftX = (isSide ? -3.4 : -neckW / 2) + headAnchorX * 0.4;
  ctx.fillStyle = cfg.skinColor;
  ctx.fillRect(neckLeftX, neckTopY, neckW, neckBotY - neckTopY);
  // Bóng đổ sắc cạnh từ cằm xuống cổ (1 lớp cel-shading ấm)
  ctx.fillStyle = shadeHex(cfg.skinColor, 0.85);
  ctx.beginPath();
  ctx.ellipse(neckLeftX + neckW / 2, neckTopY + 1.8, neckW * 0.52, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();
  // Viền 2 bên cổ bằng #352832 sắc nét
  ctx.strokeStyle = INK;
  ctx.lineWidth = LINE_OUTLINE * 0.85;
  ctx.beginPath();
  ctx.moveTo(neckLeftX, neckTopY + 0.8);
  ctx.lineTo(neckLeftX, neckBotY - 0.5);
  ctx.moveTo(neckLeftX + neckW, neckTopY + 0.8);
  ctx.lineTo(neckLeftX + neckW, neckBotY - 0.5);
  ctx.stroke();

  // === ĐẦU & GƯƠNG MẶT (ĐỒNG KHỐI TRÊN TRỤC CỔ `headAnchor` — TỈ LỆ NAM 43.1% / NỮ 45.7%) ===
  withHeadAnchor(() => {
    ctx.strokeStyle = INK;
    ctx.lineWidth = LINE_OUTLINE;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (spriteDir === 'side') {
      // Khung đầu Chibi góc Ngang chuẩn `khuon_nu_ngang.webp`: vòm gáy tròn đầy, trán mượt, má bầu dễ thương & cằm gọn
      const traceSideHead = () => {
        ctx.beginPath();
        ctx.moveTo(-1.5, -76.2);
        ctx.bezierCurveTo(12.2, -76.2, 18.8, -68.0, 18.5, -55.8);
        ctx.quadraticCurveTo(18.2, -51.8, 19.6, -48.2);
        ctx.quadraticCurveTo(20.0, -45.6, 18.4, -43.0);
        ctx.bezierCurveTo(17.2, -38.8, 12.2, -36.2, 2.0, -36.2);
        ctx.bezierCurveTo(-12.0, -36.2, -20.8, -43.5, -21.2, -54.6);
        ctx.bezierCurveTo(-21.8, -66.8, -14.8, -76.2, -1.5, -76.2);
        ctx.closePath();
      };

      ctx.fillStyle = cfg.skinColor;
      traceSideHead();
      ctx.fill();

      // Cel-shading 1 lớp ấm dọc gáy & dưới cằm (y hệt khối bóng trong `khuon_nu_ngang.webp`!)
      ctx.save();
      traceSideHead();
      ctx.clip();
      ctx.fillStyle = shadeHex(cfg.skinColor, 0.89);
      ctx.beginPath();
      ctx.moveTo(-22, -62);
      ctx.bezierCurveTo(-17, -48, -8, -42, 4, -39.5);
      ctx.quadraticCurveTo(14, -38.0, 21, -40);
      ctx.lineTo(22, -33);
      ctx.lineTo(-24, -33);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Viền chuẩn #352832 đều, bo tròn
      ctx.strokeStyle = INK;
      ctx.lineWidth = LINE_OUTLINE;
      traceSideHead();
      ctx.stroke();

      // Tai xinh đặt đúng lớp trên nền đầu
      ctx.fillStyle = cfg.skinColor;
      ctx.beginPath();
      ctx.arc(-5.0, -48.0, 3.3, Math.PI * 0.45, Math.PI * 1.58);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = shadeHex(cfg.skinColor, 0.78);
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.arc(-5.2, -48.0, 1.5, Math.PI * 0.65, Math.PI * 1.48);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = LINE_OUTLINE;
    } else {
      // Khung đầu Chibi Trước/Sau chuẩn `khuon_nam_truoc.webp` & `khuon_nu_truoc.webp`:
      // Trán cao tròn + 2 bên má bầu chibi phúng phính nhẹ + cằm bo mượt (KHÔNG gradient 3D!)
      const traceFrontHead = () => {
        ctx.beginPath();
        ctx.moveTo(0, -76.2);
        ctx.bezierCurveTo(15.6, -76.2, 22.0, -66.8, 21.2, -55.0);
        // Má bầu chibi đặc trưng từ khuôn duyệt
        ctx.bezierCurveTo(22.0, -46.8, 17.8, -38.8, 8.6, -36.8);
        ctx.quadraticCurveTo(0, -35.6, -8.6, -36.8);
        ctx.bezierCurveTo(-17.8, -38.8, -22.0, -46.8, -21.2, -55.0);
        ctx.bezierCurveTo(-22.0, -66.8, -15.6, -76.2, 0, -76.2);
        ctx.closePath();
      };

      ctx.fillStyle = cfg.skinColor;
      traceFrontHead();
      ctx.fill();

      // Cel-shading 1 lớp ấm sát viền cằm dưới (clip sạch bên trong khuôn đầu)
      ctx.save();
      traceFrontHead();
      ctx.clip();
      ctx.fillStyle = shadeHex(cfg.skinColor, 0.90);
      ctx.beginPath();
      ctx.ellipse(0, -34.6, 20.5, 4.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = INK;
      ctx.lineWidth = LINE_OUTLINE;
      traceFrontHead();
      ctx.stroke();
    }

    drawFace(ctx, cfg, spriteDir, t, emote);
    drawGlasses(ctx, cfg.glasses, spriteDir);

    if (spriteDir === 'up') {
      drawHairBack(ctx, cfg, spriteDir, t);
    } else {
      drawHairFront(ctx, cfg, spriteDir);
    }

    drawHat(ctx, cfg.hat, spriteDir);
  });

  // Khi quay Sau: Phụ kiện lưng (Cánh / Balo / Kiếm lưng) nằm trên lưng
  if (spriteDir === 'up') {
    ctx.save();
    if (detailShiftY !== 0) ctx.translate(0, detailShiftY * 0.65);
    drawWings(ctx, cfg.wing, spriteDir, t);
    ctx.restore();
  }

  // Đồ cầm tay cho hướng Trước & Ngang (hướng Ngang đặt khớp bàn tay vươn trước!)
  if (spriteDir !== 'up' && !opts.hideProp && !isVehiclePose) {
    if (hasTwoHand) {
      ctx.save();
      if (detailShiftY !== 0) ctx.translate(0, detailShiftY * 0.55);
      drawTwoHandProp(ctx, twoHandProp, spriteDir);
      ctx.restore();
    } else {
      if (cfg.prop !== 'none') {
        drawLeftProp(ctx, cfg.prop, spriteDir === 'side' ? 8.2 : 15.8, handPropY, false);
      }
      if (rightProp !== 'none') {
        drawRightProp(ctx, rightProp, spriteDir === 'side' ? -6.5 : -15.8, handPropY, false);
      }
    }
  }

  drawAura(ctx, cfg.aura, t, true);

  ctx.restore();
}

/**
 * Vẽ 5 Loài Pet Đồng Hành 2D (Gấu Trúc Bao · Cáo Đỏ · Corgi · Mèo Tam Thể · Tiểu Long Ngọc Bích)
 */
export function drawPetBao(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  opts: {
    dir: FacingDir;
    species?: PetSpecies;
    skin: ChibiAvatarConfig['petSkin'];
    walking: boolean;
    time: number;
    onCloud?: boolean;
    scale?: number;
    hideShadow?: boolean;
    /** Khi ngồi trên xe: khóa chặt bob = 0 để nhún 100% đồng bộ với thân xe & người lái */
    syncToVehicle?: boolean;
    /** Góc nghiêng nhẹ (rad) — dùng để gấu trúc nghiêng nhẹ áp vào lưng người lái khi ngồi yên sau */
    tiltRad?: number;
    /** Trạng thái sinh động của Linh Thú: theo chủ / tự dạo chơi / ngồi nghỉ / vui vẻ nhảy mừng */
    mood?: 'idle' | 'follow' | 'wander' | 'sit' | 'happy';
  },
) {
  const { spriteDir, flipX } = facingToSpriteDir(opts.dir);
  const species: PetSpecies = opts.species ?? 'panda';
  const scale = opts.scale ?? 1;
  const t = opts.time;
  const mood = opts.mood ?? (opts.walking ? 'follow' : 'idle');

  // Hoạt ảnh nén-giãn (squash & stretch) & nghiêng thân mượt thay vì nhảy cứng lên xuống tại chỗ!
  let bob = 0;
  let sxAnim = 1;
  let syAnim = 1;
  let swayRot = 0;
  if (opts.syncToVehicle && !opts.onCloud) {
    bob = 0;
  } else if (opts.onCloud) {
    bob = Math.sin(t * 4.5) * 4;
  } else if (species === 'dragon') {
    bob = -5 + Math.sin(t * 4.8) * 3.5;
    swayRot = Math.sin(t * 3.2) * 0.05;
  } else if (mood === 'happy') {
    const hop = Math.abs(Math.sin(t * 10.5));
    bob = -hop * 9;
    sxAnim = 1 + (0.5 - hop) * 0.16;
    syAnim = 1 - (0.5 - hop) * 0.18;
    swayRot = Math.sin(t * 10.5) * 0.12;
  } else if (opts.walking || mood === 'follow' || mood === 'wander') {
    const stride = Math.sin(t * 10.5);
    const hop = Math.abs(stride);
    bob = -hop * 3.6;
    sxAnim = 1 + (0.4 - hop) * 0.11;
    syAnim = 1 - (0.4 - hop) * 0.11;
    swayRot = stride * 0.09;
  } else if (mood === 'sit') {
    // Ngồi nghỉ thư giãn: nén thấp nhẹ nhàng, thở đều, KHÔNG nhảy tưng tưng!
    const breath = Math.sin(t * 2.1);
    bob = 2.2;
    sxAnim = 1.07 + breath * 0.025;
    syAnim = 0.89 - breath * 0.025;
  } else {
    // Đứng nghỉ tự nhiên: chỉ thở nhẹ + lắc nhẹ tinh tế, KHÔNG nhảy tại chỗ!
    const breath = Math.sin(t * 2.6);
    bob = 0;
    sxAnim = 1 - breath * 0.028;
    syAnim = 1 + breath * 0.032;
    swayRot = Math.sin(t * 1.4) * 0.025;
  }

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  if (!opts.hideShadow) {
    const shadowStretch = Math.max(0.76, 1 + bob * 0.022);
    ctx.fillStyle = 'rgba(31, 27, 46, 0.18)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 13.5 * shadowStretch, 4.6 * shadowStretch, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.translate(0, bob);
  if (opts.tiltRad) ctx.rotate(opts.tiltRad);
  if (flipX) ctx.scale(-1, 1);
  if (swayRot) ctx.rotate(swayRot);
  ctx.scale(sxAnim, syAnim);

  if (opts.onCloud) {
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#9AD4F5';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(-8, 0, 7, 0, Math.PI * 2);
    ctx.arc(0, -2, 9, 0, Math.PI * 2);
    ctx.arc(8, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.translate(0, -6);
  }

  // Ưu tiên sprite minh họa V4 trong suốt (`public/pets/pet_<species>.png/.webp`) nếu đã có file
  if (drawPetSpriteIfAvailable(ctx, species, 46)) {
    // Biểu cảm nhỏ lơ lửng khi nghỉ ngơi hoặc vui vẻ để linh thú sinh động
    if (mood === 'sit' && !opts.syncToVehicle) {
      ctx.save();
      if (flipX) ctx.scale(-1, 1);
      ctx.font = '800 10px "Baloo 2", sans-serif';
      ctx.fillStyle = 'rgba(100, 116, 139, 0.85)';
      const floatZ = (t * 12) % 14;
      ctx.globalAlpha = Math.max(0.2, 1 - floatZ / 14);
      ctx.fillText('z', 14, -38 - floatZ);
      ctx.restore();
    } else if (mood === 'happy' && !opts.syncToVehicle) {
      ctx.save();
      if (flipX) ctx.scale(-1, 1);
      ctx.font = '900 11px sans-serif';
      ctx.fillStyle = '#FF5C8A';
      ctx.fillText('♥', 12, -40 - Math.abs(Math.sin(t * 8)) * 6);
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.lineJoin = 'round';

  const palette =
    species === 'fox'
      ? { body: '#F48240', belly: '#FFF6E8', limb: '#57322D', earOut: '#F48240', earIn: '#FFF0D6' }
      : species === 'corgi'
        ? { body: '#F5B351', belly: '#FFFFFF', limb: '#FFFFFF', earOut: '#F5B351', earIn: '#FFD0DC' }
        : species === 'cat'
          ? { body: '#FFFDF8', belly: '#FFF6E8', limb: '#F2A354', earOut: '#F2A354', earIn: '#FFC2D1' }
          : species === 'rabbit'
            ? { body: '#FFFDFB', belly: '#FFF2F6', limb: '#FFE8F0', earOut: '#FFFDFB', earIn: '#FFAEC9' }
            : species === 'duck'
              ? { body: '#FFE055', belly: '#FFF6B8', limb: '#F58A28', earOut: '#FFE055', earIn: '#F58A28' }
              : species === 'parrot'
                ? { body: '#2ECC71', belly: '#FFF29C', limb: '#F59E0B', earOut: '#EF4444', earIn: '#3B82F6' }
                : species === 'turtle'
                  ? { body: '#7BD389', belly: '#E8F7B2', limb: '#5CB874', earOut: '#2E7D5B', earIn: '#469D73' }
                  : species === 'hamster'
                    ? { body: '#F6C68B', belly: '#FFF8EB', limb: '#FFE5C4', earOut: '#E8A866', earIn: '#FFC2D1' }
                    : species === 'dragon'
                      ? { body: '#2AC99C', belly: '#FFF4C2', limb: '#1FA37E', earOut: '#FFD046', earIn: '#FFE999' }
                      : { body: '#FFFFFF', belly: '#FFFFFF', limb: '#2E283A', earOut: '#2E283A', earIn: '#2E283A' };

  const wag = Math.sin(t * 7) * 0.25;
  if (species === 'fox') {
    ctx.save();
    ctx.translate(-10, -9);
    ctx.rotate(-0.4 + wag);
    ctx.fillStyle = '#F48240';
    ctx.beginPath();
    ctx.ellipse(-6, -3, 9, 5, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFF6E8';
    ctx.beginPath();
    ctx.arc(-13, -5, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (species === 'dragon' || species === 'parrot') {
    const flap = Math.sin(t * 11) * 0.28;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 9, -15);
      ctx.rotate(side * (-0.32 + flap));
      ctx.fillStyle = species === 'parrot' ? (side === 1 ? '#3B82F6' : '#EF4444') : '#8CF5D5';
      ctx.beginPath();
      ctx.ellipse(side * 6, -3, 7, 4, side * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  } else if (species === 'turtle') {
    ctx.save();
    ctx.fillStyle = '#2E7D5B';
    ctx.beginPath();
    ctx.ellipse(-2, -14, 13, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#4FB286';
    ctx.beginPath();
    ctx.ellipse(-2, -14, 7.5, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (species === 'rabbit') {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-11, -10, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (species === 'cat') {
    ctx.save();
    ctx.translate(-10, -9);
    ctx.rotate(wag);
    ctx.strokeStyle = '#F2A354';
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-10, -4, -9, -15);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
  }

  const step = opts.walking ? Math.sin(t * 12) * 2.5 : 0;
  ctx.fillStyle = palette.limb;
  ctx.beginPath();
  ctx.ellipse(-5, -3 + step, 3.8, 4.3, 0, 0, Math.PI * 2);
  ctx.ellipse(5, -3 - step, 3.8, 4.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = palette.body;
  ctx.beginPath();
  ctx.ellipse(0, -13, 11.2, 10.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (species !== 'panda') {
    ctx.fillStyle = palette.belly;
    ctx.beginPath();
    ctx.ellipse(0, -11.5, 6.2, 5.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (opts.skin === 'tet_red') {
    ctx.fillStyle = '#EE5270';
    ctx.beginPath();
    ctx.ellipse(0, -12, 10.8, 6.8, 0, 0, Math.PI);
    ctx.fill();
    ctx.stroke();
  } else if (opts.skin === 'kungfu') {
    ctx.fillStyle = '#15B89A';
    ctx.fillRect(-9.5, -16, 19, 6.5);
    ctx.strokeRect(-9.5, -16, 19, 6.5);
  } else if (opts.skin === 'moon_god') {
    ctx.fillStyle = '#6C5CE7';
    ctx.beginPath();
    ctx.ellipse(0, -12, 10.8, 6.8, 0, 0, Math.PI);
    ctx.fill();
    ctx.stroke();
  } else if (opts.skin === 'bow_pastel') {
    ctx.fillStyle = '#FF94B8';
    ctx.beginPath();
    ctx.ellipse(-4.5, -16.5, 4.5, 2.8, -0.25, 0, Math.PI * 2);
    ctx.ellipse(4.5, -16.5, 4.5, 2.8, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFE066';
    ctx.beginPath();
    ctx.arc(0, -16.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (opts.skin === 'explorer_pack') {
    ctx.fillStyle = '#D97706';
    ctx.beginPath();
    ctx.roundRect(-8.5, -17.5, 17, 7.5, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FEF3C7';
    ctx.fillRect(-3.5, -15.5, 7, 3.2);
  }

  ctx.fillStyle = palette.limb;
  ctx.beginPath();
  ctx.ellipse(-9.8, -14, 3.5, 4.8, 0.35, 0, Math.PI * 2);
  ctx.ellipse(9.8, -14, 3.5, 4.8, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (species === 'fox' || species === 'corgi' || species === 'cat') {
    const eh = species === 'corgi' ? 12 : 10;
    for (const side of [-1, 1]) {
      ctx.fillStyle = species === 'cat' && side === 1 ? '#3A2832' : palette.earOut;
      ctx.beginPath();
      ctx.moveTo(side * 4, -33);
      ctx.lineTo(side * 13, -33 - eh);
      ctx.lineTo(side * 12, -26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = palette.earIn;
      ctx.beginPath();
      ctx.moveTo(side * 6, -32);
      ctx.lineTo(side * 11, -32 - eh * 0.6);
      ctx.lineTo(side * 10.5, -27);
      ctx.closePath();
      ctx.fill();
    }
  } else if (species === 'rabbit') {
    for (const side of [-1, 1]) {
      ctx.fillStyle = palette.earOut;
      ctx.beginPath();
      ctx.ellipse(side * 6.5, -42, 4.2, 11, side * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = palette.earIn;
      ctx.beginPath();
      ctx.ellipse(side * 6.5, -41.5, 2.1, 7.2, side * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species === 'parrot') {
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.ellipse(-2, -39, 3.2, 6, -0.3, 0, Math.PI * 2);
    ctx.ellipse(3, -38.5, 2.8, 5.2, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (species === 'duck') {
    ctx.fillStyle = '#FFE055';
    ctx.beginPath();
    ctx.arc(0, -37.5, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (species === 'turtle') {
    // Rùa không có tai nhô cao
  } else if (species === 'hamster') {
    ctx.fillStyle = palette.earOut;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * 9.5, -34, 4.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = palette.earIn;
      ctx.beginPath();
      ctx.arc(side * 9.5, -34, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = palette.earOut;
    }
  } else if (species === 'dragon') {
    ctx.fillStyle = '#FFD046';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 5, -35);
      ctx.lineTo(side * 10, -45);
      ctx.lineTo(side * 11, -34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = palette.earOut;
    ctx.beginPath();
    ctx.arc(-10, -34, 4.8, 0, Math.PI * 2);
    ctx.arc(10, -34, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = palette.body;
  ctx.beginPath();
  ctx.ellipse(0, -26, 13.2, 11.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (species === 'fox' || species === 'corgi') {
    ctx.fillStyle = palette.belly;
    ctx.beginPath();
    ctx.ellipse(0, -22, 10.6, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (species === 'cat') {
    ctx.fillStyle = '#F2A354';
    ctx.beginPath();
    ctx.ellipse(-6, -33, 5, 3.5, -0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  if (spriteDir === 'down') {
    if (species === 'panda') {
      ctx.fillStyle = '#2E283A';
      ctx.beginPath();
      ctx.ellipse(-5.3, -26, 3.4, 4, -0.25, 0, Math.PI * 2);
      ctx.ellipse(5.3, -26, 3.4, 4, 0.25, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#2E283A';
      ctx.beginPath();
      ctx.arc(-5.2, -26, 2.4, 0, Math.PI * 2);
      ctx.arc(5.2, -26, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-5.3, -27, 1.25, 0, Math.PI * 2);
    ctx.arc(5.3, -27, 1.25, 0, Math.PI * 2);
    ctx.fill();
    if (species === 'duck' || species === 'parrot') {
      ctx.fillStyle = species === 'duck' ? '#F58A28' : '#F59E0B';
      ctx.beginPath();
      ctx.ellipse(0, -22.8, 4.4, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = '#2E283A';
      ctx.beginPath();
      ctx.ellipse(0, -23.5, 1.9, 1.3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255, 130, 155, 0.48)';
    ctx.beginPath();
    ctx.ellipse(-8.8, -22.5, 2.4, 1.4, 0, 0, Math.PI * 2);
    ctx.ellipse(8.8, -22.5, 2.4, 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (spriteDir === 'side') {
    ctx.fillStyle = '#2E283A';
    ctx.beginPath();
    ctx.ellipse(6.4, -26, species === 'panda' ? 3.0 : 2.2, species === 'panda' ? 3.8 : 2.4, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(6.8, -27, 1.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2E283A';
    ctx.beginPath();
    ctx.arc(12.2, -23.5, 1.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (spriteDir === 'up' && species === 'panda') {
    ctx.fillStyle = '#2E283A';
    ctx.beginPath();
    ctx.arc(0, -8, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  if (opts.skin === 'moon_god') {
    ctx.fillStyle = '#FFE066';
    ctx.beginPath();
    ctx.arc(0, -39, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (opts.skin === 'tet_red') {
    ctx.fillStyle = '#EE5270';
    ctx.fillRect(-4.5, -39, 9, 4.8);
    ctx.strokeRect(-4.5, -39, 9, 4.8);
  } else if (opts.skin === 'explorer_pack') {
    ctx.fillStyle = '#2E7D5B';
    ctx.beginPath();
    ctx.ellipse(0, -37.2, 8.5, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

export type SpecialPandaRole = 'principal' | 'driver' | 'postman' | 'fisher' | 'master' | 'classic';

/** Vẽ 5 Loài Linh Vật NPC Khác Nhau Hoàn Toàn. */
export function drawSpecialPandaNpc(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  role: SpecialPandaRole,
  time: number,
  scale = 1.44,
) {
  const bob = Math.sin(time * 2.8 + x * 0.01) * 1.3;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  ctx.fillStyle = 'rgba(31, 27, 46, 0.18)';
  ctx.beginPath();
  ctx.ellipse(0, 1, 14.5, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(0, bob);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.lineJoin = 'round';

  const fur =
    role === 'driver'
      ? { body: '#F27D3B', belly: '#FFF6E8', limb: '#4A2E2B', earOut: '#F27D3B', earIn: '#FFF0D6' }
      : role === 'postman'
        ? { body: '#F2AE4B', belly: '#FFFFFF', limb: '#FFFFFF', earOut: '#F2AE4B', earIn: '#FFD0DC' }
        : role === 'fisher'
          ? { body: '#FFFFFF', belly: '#FFF8EE', limb: '#F2A354', earOut: '#F2A354', earIn: '#FFC2D1' }
          : role === 'master'
            ? { body: '#F59F2B', belly: '#FFF2CC', limb: '#F59F2B', earOut: '#F59F2B', earIn: '#3B2A2E' }
            : { body: '#FFFFFF', belly: '#FFFFFF', limb: '#2E283A', earOut: '#2E283A', earIn: '#2E283A' };

  const tailWag = Math.sin(time * 5.2 + x) * 0.22;
  if (role === 'driver') {
    ctx.save();
    ctx.translate(-11, -10);
    ctx.rotate(-0.4 + tailWag);
    ctx.fillStyle = '#F27D3B';
    ctx.beginPath();
    ctx.ellipse(-7, -3, 10, 5.5, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFF6E8';
    ctx.beginPath();
    ctx.arc(-14, -5, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (role === 'fisher' || role === 'master') {
    ctx.save();
    ctx.translate(-10, -10);
    ctx.rotate(tailWag);
    ctx.strokeStyle = role === 'master' ? '#F59F2B' : '#F2A354';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-12, -4, -10, -16);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
  } else if (role === 'postman') {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-12, -10, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = fur.limb;
  ctx.beginPath();
  ctx.ellipse(-5.5, -3, 4, 4.2, 0, 0, Math.PI * 2);
  ctx.ellipse(5.5, -3, 4, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = fur.body;
  ctx.beginPath();
  ctx.ellipse(0, -14, 12, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (role === 'principal') {
    ctx.fillStyle = '#A8243B';
    ctx.beginPath();
    ctx.roundRect(-12, -21, 24, 15, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFD046';
    ctx.beginPath();
    ctx.moveTo(-3, -21);
    ctx.lineTo(3, -21);
    ctx.lineTo(0, -11);
    ctx.closePath();
    ctx.fill();
  } else if (role === 'driver') {
    ctx.fillStyle = '#15B89A';
    ctx.beginPath();
    ctx.roundRect(-11.5, -20, 23, 13, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#EE4B6A';
    ctx.beginPath();
    ctx.moveTo(-6, -21);
    ctx.lineTo(6, -21);
    ctx.lineTo(0, -14);
    ctx.closePath();
    ctx.fill();
  } else if (role === 'postman') {
    ctx.fillStyle = '#2B7DE9';
    ctx.beginPath();
    ctx.roundRect(-11.5, -20, 23, 13, 5);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#F59414';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-9, -20);
    ctx.lineTo(9, -8);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
  } else if (role === 'fisher') {
    ctx.fillStyle = '#5B8FB9';
    ctx.beginPath();
    ctx.roundRect(-11.5, -20, 23, 13, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFD046';
    ctx.fillRect(-11, -13, 22, 3);
  } else if (role === 'master') {
    ctx.fillStyle = '#197D68';
    ctx.beginPath();
    ctx.roundRect(-12, -21, 24, 15, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2B2638';
    ctx.fillRect(-12, -13, 24, 3.5);
  }

  const wave = Math.sin(time * 5 + x) * 0.18;
  ctx.fillStyle = fur.limb;
  ctx.beginPath();
  ctx.ellipse(-11.2, -15, 3.7, 4.8, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.save();
  ctx.translate(11.2, -16);
  ctx.rotate(-0.45 + wave);
  ctx.beginPath();
  ctx.ellipse(0, 0, 3.7, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  if (role === 'driver' || role === 'postman' || role === 'fisher') {
    const earH = role === 'postman' ? 14 : 11;
    for (const side of [-1, 1]) {
      ctx.fillStyle = role === 'fisher' && side === 1 ? '#3B2A2E' : fur.earOut;
      ctx.beginPath();
      ctx.moveTo(side * 5, -35);
      ctx.lineTo(side * 15, -35 - earH);
      ctx.lineTo(side * 14, -28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = fur.earIn;
      ctx.beginPath();
      ctx.moveTo(side * 7, -34);
      ctx.lineTo(side * 13, -34 - earH * 0.65);
      ctx.lineTo(side * 12, -29);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    ctx.fillStyle = fur.earOut;
    ctx.beginPath();
    ctx.arc(-10.5, -36, 5, 0, Math.PI * 2);
    ctx.arc(10.5, -36, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (role === 'master') {
      ctx.fillStyle = '#FFF2CC';
      ctx.beginPath();
      ctx.arc(-10.5, -36, 2.3, 0, Math.PI * 2);
      ctx.arc(10.5, -36, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.fillStyle = fur.body;
  ctx.beginPath();
  ctx.ellipse(0, -28, 14.2, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (role === 'driver' || role === 'postman') {
    ctx.fillStyle = fur.belly;
    ctx.beginPath();
    ctx.ellipse(0, -23.5, 11.8, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (role === 'fisher') {
    ctx.fillStyle = '#F2A354';
    ctx.beginPath();
    ctx.ellipse(-7, -35, 5.5, 4, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3B2A2E';
    ctx.beginPath();
    ctx.ellipse(8, -34, 4.5, 3.5, 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (role === 'master') {
    ctx.fillStyle = '#FFF2CC';
    ctx.beginPath();
    ctx.ellipse(0, -24, 9.5, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 10, -29);
      ctx.lineTo(side * 14, -28);
      ctx.moveTo(side * 10, -25);
      ctx.lineTo(side * 14, -25);
      ctx.stroke();
    }
    // B1.6: Không vẽ chữ Hán '王' lên trán pet hổ — thay bằng 2 vệt vằn hổ tự nhiên
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-4, -34.5);
    ctx.lineTo(4, -34.5);
    ctx.moveTo(-3, -31.5);
    ctx.lineTo(3, -31.5);
    ctx.stroke();
  }

  const blink = time % 4.1 > 3.95;
  if (role === 'principal' || role === 'classic') {
    ctx.fillStyle = '#2E283A';
    ctx.beginPath();
    ctx.ellipse(-5.6, -28, 3.6, 4.2, -0.22, 0, Math.PI * 2);
    ctx.ellipse(5.6, -28, 3.6, 4.2, 0.22, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#2E283A';
    ctx.beginPath();
    ctx.arc(-5.5, -28, 2.4, 0, Math.PI * 2);
    ctx.arc(5.5, -28, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (!blink) {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-5.4, -29, 1.15, 0, Math.PI * 2);
    ctx.arc(5.6, -29, 1.15, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#2E283A';
  ctx.beginPath();
  ctx.ellipse(0, -25, 2.1, 1.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(0, -24, 2.5, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  if (role === 'fisher') {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 9, -25);
      ctx.lineTo(side * 16, -26);
      ctx.moveTo(side * 9, -23);
      ctx.lineTo(side * 16, -22);
      ctx.stroke();
    }
  }
  ctx.fillStyle = 'rgba(255, 130, 155, 0.45)';
  ctx.beginPath();
  ctx.ellipse(-9.5, -24, 2.5, 1.4, 0, 0, Math.PI * 2);
  ctx.ellipse(9.5, -24, 2.5, 1.4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  if (role === 'principal') {
    ctx.strokeStyle = '#D49A0E';
    ctx.beginPath();
    ctx.arc(-5.6, -28, 4.6, 0, Math.PI * 2);
    ctx.arc(5.6, -28, 4.6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.fillStyle = '#2E283A';
    ctx.beginPath();
    ctx.moveTo(-16, -40);
    ctx.lineTo(0, -47);
    ctx.lineTo(16, -40);
    ctx.lineTo(0, -35);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#FFD046';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(11, -39);
    ctx.lineTo(13, -31);
    ctx.stroke();
  } else if (role === 'driver') {
    ctx.fillStyle = '#15B89A';
    ctx.beginPath();
    ctx.roundRect(-9, -43, 18, 7, 3.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFD046';
    ctx.beginPath();
    ctx.arc(0, -39.5, 2.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (role === 'postman') {
    ctx.fillStyle = '#F59414';
    ctx.beginPath();
    ctx.roundRect(-9, -42, 18, 7, 3.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(10, -21, 9, 6.5);
    ctx.strokeRect(10, -21, 9, 6.5);
  } else if (role === 'fisher') {
    ctx.fillStyle = '#F2C97D';
    ctx.beginPath();
    ctx.moveTo(-21, -37);
    ctx.quadraticCurveTo(0, -54, 21, -37);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (role === 'master') {
    ctx.fillStyle = '#F5B82E';
    ctx.beginPath();
    ctx.roundRect(-13, -39, 26, 5, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#EE4B6A';
    ctx.beginPath();
    ctx.arc(0, -39, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}
