/**
 * Bộ dựng Nhân vật Người Chibi 2D Cao Cấp (Studio Anime Chibi — Full 126+ Món Thời Trang & Phụ Kiện):
 * - 14 Kiểu tóc, 8 Kiểu mắt, 7 Kiểu mặt, 8 Kính & Mặt, 12 Mũ/Đầu
 * - 14 Áo/Váy, 8 Quần/Chân váy rời, 8 Giày/Chân
 * - 9 Phụ kiện Tay Trái, 8 Phụ kiện Tay Phải, 6 Phụ kiện 2 Tay (chuẩn logic đảo 180° khi xoay Sau!)
 * - 11 Phụ kiện Lưng (Cánh, Balo, Kiếm lưng, Dải lụa tiên, Phản lực Cyber) & 9 Hào quang (Aura)
 * - Đồng bộ đạp xe vòng tròn (`pedalAngle`), 5 loài Pet đồng hành & 5 NPC Linh vật.
 */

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

const INK = '#3B2A2E';
const INK_SOFT = 'rgba(59, 42, 46, 0.34)';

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
    topMain: '#FFFBF2',
    topShade: '#EAE1D2',
    topTrim: '#15B89A',
    bottomMain: '#2C6E6A',
    bottomShade: '#1D4F4C',
    isDressFemale: false,
    isHanfu: false,
    isQipao: false,
    isTang: false,
    sleeveWide: false,
  },
  hanfu_blue: {
    topMain: '#BDE7FF',
    topShade: '#7BC3F0',
    topTrim: '#FFFFFF',
    bottomMain: '#385C8A',
    bottomShade: '#264166',
    isDressFemale: true,
    isHanfu: true,
    isQipao: false,
    isTang: false,
    sleeveWide: true,
  },
  hanfu_sakura: {
    topMain: '#FFDCE8',
    topShade: '#F4A2BF',
    topTrim: '#FFF9FB',
    bottomMain: '#A6466A',
    bottomShade: '#7F3150',
    isDressFemale: true,
    isHanfu: true,
    isQipao: false,
    isTang: false,
    sleeveWide: true,
  },
  qipao_red: {
    topMain: '#F24D6D',
    topShade: '#C72C4B',
    topTrim: '#FFD452',
    bottomMain: '#352A3F',
    bottomShade: '#231B2B',
    isDressFemale: true,
    isHanfu: false,
    isQipao: true,
    isTang: false,
    sleeveWide: false,
  },
  tang_gold: {
    topMain: '#E33B59',
    topShade: '#B62440',
    topTrim: '#FFD452',
    bottomMain: '#2D2B42',
    bottomShade: '#1D1B2E',
    isDressFemale: false,
    isHanfu: false,
    isQipao: false,
    isTang: true,
    sleeveWide: false,
  },
  school_navy: {
    topMain: '#31528D',
    topShade: '#203866',
    topTrim: '#FFFFFF',
    bottomMain: '#24375C',
    bottomShade: '#182642',
    isDressFemale: true,
    isHanfu: false,
    isQipao: false,
    isTang: false,
    sleeveWide: false,
  },
  kungfu_jade: {
    topMain: '#1E8E78',
    topShade: '#146656',
    topTrim: '#FFD452',
    bottomMain: '#185449',
    bottomShade: '#0F3B33',
    isDressFemale: false,
    isHanfu: false,
    isQipao: false,
    isTang: true,
    sleeveWide: false,
  },
  street_pink: {
    topMain: '#FFAAC0',
    topShade: '#E87B9A',
    topTrim: '#FFFFFF',
    bottomMain: '#3D4B73',
    bottomShade: '#2A3554',
    isDressFemale: false,
    isHanfu: false,
    isQipao: false,
    isTang: false,
    sleeveWide: false,
  },
  hoodie_panda: {
    topMain: '#FFFFFF',
    topShade: '#E4E2EC',
    topTrim: '#2D283A',
    bottomMain: '#2E2A3B',
    bottomShade: '#1E1B28',
    isDressFemale: false,
    isHanfu: false,
    isQipao: false,
    isTang: false,
    sleeveWide: false,
  },
  sweater_bear: {
    topMain: '#E3B07E',
    topShade: '#C48A55',
    topTrim: '#FFF4E2',
    bottomMain: '#5C4033',
    bottomShade: '#3E2A21',
    isDressFemale: false,
    isHanfu: false,
    isQipao: false,
    isTang: false,
    sleeveWide: false,
  },
  blazer_cream: {
    topMain: '#FFF6E5',
    topShade: '#E6D6BC',
    topTrim: '#C93552',
    bottomMain: '#3D3B54',
    bottomShade: '#282638',
    isDressFemale: true,
    isHanfu: false,
    isQipao: false,
    isTang: false,
    sleeveWide: false,
  },
  kimono_indigo: {
    topMain: '#36588A',
    topShade: '#223B61',
    topTrim: '#AEE8FF',
    bottomMain: '#23324D',
    bottomShade: '#172133',
    isDressFemale: true,
    isHanfu: true,
    isQipao: false,
    isTang: false,
    sleeveWide: true,
  },
  street_cyber: {
    topMain: '#2D3652',
    topShade: '#1B2136',
    topTrim: '#3DF2D0',
    bottomMain: '#1E253B',
    bottomShade: '#121729',
    isDressFemale: false,
    isHanfu: false,
    isQipao: false,
    isTang: false,
    isCyber: true,
    sleeveWide: false,
  },
  royal_scholar: {
    topMain: '#D92E4C',
    topShade: '#A31A34',
    topTrim: '#FFD452',
    bottomMain: '#2D2338',
    bottomShade: '#1D1626',
    isDressFemale: true,
    isHanfu: true,
    isQipao: false,
    isTang: false,
    isRoyal: true,
    sleeveWide: true,
  },
  dunhuang_silk: {
    topMain: '#F5B841',
    topShade: '#D48A22',
    topTrim: '#20B59A',
    bottomMain: '#C94452',
    bottomShade: '#962B38',
    isDressFemale: true,
    isHanfu: true,
    isQipao: false,
    isTang: false,
    isRoyal: true,
    sleeveWide: true,
  },
  cheongsam_jade: {
    topMain: '#23B596',
    topShade: '#15826B',
    topTrim: '#FFE066',
    bottomMain: '#1A5E52',
    bottomShade: '#104038',
    isDressFemale: true,
    isHanfu: false,
    isQipao: true,
    isTang: false,
    sleeveWide: false,
  },
  hanfu_midnight: {
    topMain: '#38467A',
    topShade: '#212B54',
    topTrim: '#FFE28A',
    bottomMain: '#1E2444',
    bottomShade: '#131730',
    isDressFemale: true,
    isHanfu: true,
    isQipao: false,
    isTang: false,
    sleeveWide: true,
  },
  detective_trench: {
    topMain: '#D8B282',
    topShade: '#B38B5A',
    topTrim: '#5C3A28',
    bottomMain: '#423834',
    bottomShade: '#2E2623',
    isDressFemale: false,
    isHanfu: false,
    isQipao: false,
    isTang: false,
    sleeveWide: false,
  },
  sporty_panda: {
    topMain: '#FFFDF8',
    topShade: '#E0E5EE',
    topTrim: '#15B89A',
    bottomMain: '#2B3247',
    bottomShade: '#1C2233',
    isDressFemale: false,
    isHanfu: false,
    isQipao: false,
    isTang: false,
    sleeveWide: false,
  },
  maid_cafe_rose: {
    topMain: '#FF8FAB',
    topShade: '#E26286',
    topTrim: '#FFFFFF',
    bottomMain: '#FFF7FA',
    bottomShade: '#F2DCE4',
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
  const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((n & 255) * factor)));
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

  let fillA = '#66EDD0';
  let fillB = '#E8FFFA';
  let strokeC = '#168571';
  const isDevil = wing === 'devil_violet';
  if (wing === 'angel_white') {
    fillA = '#EBF4FF';
    fillB = '#FFFFFF';
    strokeC = '#7D9AC2';
  } else if (wing === 'paper_crane') {
    fillA = '#FFD7A8';
    fillB = '#FFF8EB';
    strokeC = '#B36C32';
  } else if (wing === 'phoenix_gold') {
    fillA = '#FF6647';
    fillB = '#FFE470';
    strokeC = '#992212';
  } else if (isDevil) {
    fillA = '#5A3A8A';
    fillB = '#9F7AE0';
    strokeC = '#2E1B4D';
  }

  const drawOneWing = (side: 1 | -1, scaleX = 1) => {
    ctx.save();
    ctx.scale(side * scaleX, 1);
    ctx.rotate(flap);
    const grad = cachedGradient(ctx, `wing:${fillB}:${fillA}`, () => {
      const g = ctx.createLinearGradient(0, -18, 36, 12);
      g.addColorStop(0, fillB);
      g.addColorStop(1, fillA);
      return g;
    });
    ctx.fillStyle = grad;
    ctx.strokeStyle = strokeC;
    ctx.lineWidth = 1.45;
    ctx.lineJoin = 'round';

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
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(3, -2);
      ctx.quadraticCurveTo(21, -24, 39, -15);
      ctx.quadraticCurveTo(32, -2, 15, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255,255,255,0.62)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(7, -3);
      ctx.quadraticCurveTo(20, -14, 31, -11);
      ctx.stroke();

      ctx.strokeStyle = strokeC;
      ctx.lineWidth = 1.45;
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

function makeHairGradient(ctx: CanvasRenderingContext2D, base: string, yTop = -82, yBot = -18) {
  return cachedGradient(ctx, `hair:${base}:${yTop}:${yBot}`, () => {
    const g = ctx.createLinearGradient(0, yTop, 0, yBot);
    g.addColorStop(0, shadeHex(base, 1.16));
    g.addColorStop(0.45, base);
    g.addColorStop(0.82, shadeHex(base, 0.88));
    g.addColorStop(1, shadeHex(base, 0.78));
    return g;
  });
}

function drawAnimeHairShine(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, startA: number, endA: number) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, r, startA, startA + (endA - startA) * 0.42);
  ctx.stroke();
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.arc(cx, cy, r, startA + (endA - startA) * 0.56, endA);
  ctx.stroke();
  ctx.restore();
}

// ============================================================================
// 3. TÓC SAU & TÓC TRƯỚC (14 KIỂU TÓC ANIME CHI TIẾT — LIỀN KHỐI TỈA LỚP, ZERO HỘP VUÔNG!)
// ============================================================================
function drawHairBack(ctx: CanvasRenderingContext2D, cfg: ChibiAvatarConfig, dir: SpriteDir, t: number) {
  const hs = cfg.hairStyle;
  ctx.save();
  const hairFill = makeHairGradient(ctx, cfg.hairColor, -82, -12);
  ctx.fillStyle = hairFill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.48;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const sway = Math.sin(t * 3.1) * 1.4;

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
      ctx.beginPath();
      ctx.ellipse(0, -57, 22.2, 20.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-17.5, -72, 9, 0, Math.PI * 2);
      ctx.arc(17.5, -72, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EE5270';
      ctx.beginPath();
      ctx.ellipse(-17.5, -63.5, 7, 2.6, -0.25, 0, Math.PI * 2);
      ctx.ellipse(17.5, -63.5, 7, 2.6, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (hs === 'ponytail') {
      ctx.beginPath();
      ctx.ellipse(0, -57, 22.2, 20.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -60);
      ctx.bezierCurveTo(-13 + sway, -46, -10 + sway, -28, -4 + sway, -18);
      ctx.quadraticCurveTo(sway, -14, 4 + sway, -18);
      ctx.bezierCurveTo(10 + sway, -28, 13 + sway, -46, 0, -60);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EE5270';
      roundRectPath(ctx, -5.5, -61, 11, 4.5, 2.2);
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
  ctx.lineWidth = 1.48;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const hairFill = makeHairGradient(ctx, cfg.hairColor, -82, -38);

  if (dir === 'down') {
    // Bóng mái mềm ôm trán
    ctx.fillStyle = 'rgba(130, 76, 86, 0.13)';
    ctx.beginPath();
    ctx.ellipse(0, -56, 18.2, 4.5, 0, 0, Math.PI);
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
      ctx.fill();
      ctx.stroke();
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
      ctx.fill();
      ctx.stroke();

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
      ctx.fill();
      ctx.stroke();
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
      ctx.fill();
      ctx.stroke();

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
    ctx.fill();
    ctx.stroke();

    // Tóc chỏm / nhọn / tết vương miện đặc thù từng kiểu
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

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(ex, ey, rx + 0.55, ry + 0.35, 0, 0, Math.PI * 2);
    ctx.fill();

    const irisGrad = cachedGradient(
      ctx,
      `irisF:${ex.toFixed(1)}:${ey.toFixed(1)}:${ry.toFixed(2)}:${cfg.eyeStyle}:${isMale ? 1 : 0}`,
      () => {
        const g = ctx.createLinearGradient(ex, ey - ry, ex, ey + ry);
        if (cfg.eyeStyle === 'ruby_sparkle') {
          g.addColorStop(0, '#4A0F24');
          g.addColorStop(0.55, '#C92A56');
          g.addColorStop(1, '#FF8FAB');
        } else if (cfg.eyeStyle === 'cat_eye') {
          g.addColorStop(0, '#3D260A');
          g.addColorStop(0.55, '#C98A1A');
          g.addColorStop(1, '#FFE066');
        } else if (isMale) {
          g.addColorStop(0, '#1D2238');
          g.addColorStop(0.55, cfg.eyeStyle === 'star' ? '#364A8E' : '#2E4F82');
          g.addColorStop(1, cfg.eyeStyle === 'star' ? '#75C3F8' : '#65B2EB');
        } else {
          g.addColorStop(0, '#2B1B2E');
          g.addColorStop(0.54, cfg.eyeStyle === 'star' ? '#5E3FA8' : '#5E3356');
          g.addColorStop(1, cfg.eyeStyle === 'star' ? '#B392FA' : '#C97A9A');
        }
        return g;
      },
    );
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(ex, ey + 0.2, rx, ry * 0.94, 0, 0, Math.PI * 2);
    ctx.fill();

    // Đồng tử (mắt mèo đồng tử dọc sắc nét!)
    ctx.fillStyle = 'rgba(20, 14, 28, 0.62)';
    ctx.beginPath();
    if (cfg.eyeStyle === 'cat_eye') {
      ctx.ellipse(ex, ey + 0.2, rx * 0.28, ry * 0.72, 0, 0, Math.PI * 2);
    } else {
      ctx.ellipse(ex, ey + 0.2, rx * 0.46, ry * 0.46, 0, 0, Math.PI * 2);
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

      // Tròng trắng
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(ex, ey, eyeRx + 0.55, eyeRy + 0.35, -0.05, 0, Math.PI * 2);
      ctx.fill();

      // Mống mắt lệch nhẹ về phía trước (+0.45) tạo ánh nhìn hướng về phía đường đi!
      const irisGrad = cachedGradient(
        ctx,
        `irisS:${ex.toFixed(1)}:${ey.toFixed(1)}:${eyeRy.toFixed(2)}:${cfg.eyeStyle}:${isMale ? 1 : 0}`,
        () => {
          const g = ctx.createLinearGradient(ex, ey - eyeRy, ex, ey + eyeRy);
          if (cfg.eyeStyle === 'ruby_sparkle') {
            g.addColorStop(0, '#4A0F24');
            g.addColorStop(0.55, '#C92A56');
            g.addColorStop(1, '#FF8FAB');
          } else if (cfg.eyeStyle === 'cat_eye') {
            g.addColorStop(0, '#3D260A');
            g.addColorStop(0.55, '#C98A1A');
            g.addColorStop(1, '#FFE066');
          } else if (isMale) {
            g.addColorStop(0, '#1D2238');
            g.addColorStop(0.55, cfg.eyeStyle === 'star' ? '#364A8E' : '#2E4F82');
            g.addColorStop(1, cfg.eyeStyle === 'star' ? '#75C3F8' : '#65B2EB');
          } else {
            g.addColorStop(0, '#2B1B2E');
            g.addColorStop(0.54, cfg.eyeStyle === 'star' ? '#5E3FA8' : '#5E3356');
            g.addColorStop(1, cfg.eyeStyle === 'star' ? '#B392FA' : '#C97A9A');
          }
          return g;
        },
      );
      ctx.fillStyle = irisGrad;
      ctx.beginPath();
      ctx.ellipse(ex + 0.45, ey + 0.2, eyeRx * 0.88, eyeRy * 0.92, -0.04, 0, Math.PI * 2);
      ctx.fill();

      // Đồng tử
      ctx.fillStyle = 'rgba(20, 14, 28, 0.64)';
      ctx.beginPath();
      if (cfg.eyeStyle === 'cat_eye') {
        ctx.ellipse(ex + 0.55, ey + 0.2, eyeRx * 0.26, eyeRy * 0.7, 0, 0, Math.PI * 2);
      } else {
        ctx.ellipse(ex + 0.55, ey + 0.2, eyeRx * 0.42, eyeRy * 0.46, 0, 0, Math.PI * 2);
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
  ctx.lineWidth = 1.55;
  ctx.lineJoin = 'round';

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
    const cupGrad = cachedGradient(ctx, 'prop:boba_tea', () => {
      const g = ctx.createLinearGradient(-5, -7, 5, 7);
      g.addColorStop(0, '#F3CFA4');
      g.addColorStop(1, '#D89E68');
      return g;
    });
    ctx.fillStyle = cupGrad;
    ctx.beginPath();
    ctx.moveTo(-5.5, -7);
    ctx.lineTo(5.5, -7);
    ctx.lineTo(4.1, 7.5);
    ctx.lineTo(-4.1, 7.5);
    ctx.closePath();
    ctx.fill();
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
  ctx.lineWidth = 1.55;
  ctx.lineJoin = 'round';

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

  drawAura(ctx, cfg.aura, t, false);

  if (spriteDir !== 'up') {
    drawWings(ctx, cfg.wing, spriteDir, t);
    drawHairBack(ctx, cfg, spriteDir, t);
  }

  // === CHUẨN LOGIC 180° KHI QUAY RA SAU ('up') ===
  // Tay trái (`prop`) đảo sang TRÁI (-16.2), Tay phải (`rightProp`) đảo sang PHẢI (+16.2),
  // Đồ 2 tay (`twoHandProp`) nằm trước ngực -> vẽ PHÍA SAU thân & phụ kiện lưng khi quay Sau!
  // N-116: Ẩn toàn bộ vật cầm tay ở MỌI tư thế xe (kể cả `float`) ở tầng renderer, không phụ thuộc nơi gọi
  if (spriteDir === 'up' && !opts.hideProp && !isVehiclePose) {
    if (hasTwoHand) {
      drawTwoHandProp(ctx, twoHandProp, 'up');
    } else {
      if (cfg.prop !== 'none') drawLeftProp(ctx, cfg.prop, -16.2, -20.5, true);
      if (rightProp !== 'none') drawRightProp(ctx, rightProp, 16.2, -20.5, true);
    }
  }

  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.55;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // --- Chân & 8 Kiểu Giày ---
  if (!isSeated) {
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

    const drawLeg = (lx: number, swingY: number, swingX: number, isFarSide = false) => {
      ctx.save();
      ctx.translate(lx + swingX, -15 + swingY);
      const legFill = wearSkirt || isShorts ? cfg.skinColor : bottomColor;
      ctx.fillStyle = isFarSide ? shadeHex(legFill, 0.9) : legFill;
      roundRectPath(ctx, -3.5, 0, 7.0, isRiding ? 11.5 : 13.5, 3.4);
      ctx.fill();
      ctx.stroke();
      if (!opts.hideShoes) {
        if (sh === 'high_boots_white') {
          ctx.fillStyle = isFarSide ? '#EFEAE0' : '#FFFDF9';
          roundRectPath(ctx, -3.9, 4.5, 7.8, 9.5, 2.5);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FFD046';
          ctx.fillRect(-3.5, 5.5, 7.0, 1.5);
        } else if (wearSkirt) {
          ctx.fillStyle = isFarSide ? '#EAE6E8' : '#FFFFFF';
          ctx.fillRect(-3.0, 7.2, 6.0, 3.4);
        }
        ctx.fillStyle = isFarSide ? shadeHex(shoeColor, 0.86) : shoeColor;
        // Khi đi ngang, mũi giày hơi vươn về phía trước (+x) cho tự nhiên
        const shoeLeft = spriteDir === 'side' ? -3.6 : -4.3;
        const shoeW = spriteDir === 'side' ? 9.8 : 9.2;
        roundRectPath(ctx, shoeLeft, isRiding ? 7.8 : 9.8, shoeW, 5.2, 2.6);
        ctx.fill();
        ctx.stroke();
        if (sh === 'cyber_kicks') {
          ctx.fillStyle = '#3DF2D0';
          ctx.fillRect(shoeLeft + 0.5, 13.5, shoeW - 1.0, 1.8);
        } else if (sh === 'roller_skates') {
          ctx.fillStyle = '#3B3447';
          ctx.beginPath();
          ctx.arc(shoeLeft + 2.4, 15.8, 1.8, 0, Math.PI * 2);
          ctx.arc(shoeLeft + shoeW - 2.2, 15.8, 1.8, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.fillRect(shoeLeft + 1.8, isRiding ? 8.8 : 10.8, 5.4, 1.3);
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

  // --- Cánh tay thon gọn ---
  const drawSlenderArm = (ax: number, ay: number, angle: number, isFar = false, reachLen = 11.2) => {
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(angle);
    const sleeveTop = pal.sleeveWide ? 5.6 : 5.0;
    const sleeveBot = pal.sleeveWide ? 7.4 : 5.4;
    const sleeveLen = reachLen;

    ctx.fillStyle = isFar ? pal.topShade : pal.topMain;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-sleeveTop / 2, 0);
    ctx.quadraticCurveTo(0, -2.2, sleeveTop / 2, 0);
    ctx.lineTo(sleeveBot / 2, sleeveLen);
    ctx.quadraticCurveTo(0, sleeveLen + 1.4, -sleeveBot / 2, sleeveLen);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.topTrim;
    ctx.fillRect(-sleeveBot / 2 + 0.8, sleeveLen - 2.4, sleeveBot - 1.6, 2.0);

    ctx.fillStyle = cfg.skinColor;
    ctx.beginPath();
    ctx.ellipse(0, sleeveLen + 2.2, 2.8, 2.9, 0, 0, Math.PI * 2);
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
      const backArmAngle = isSeated ? -1.04 : hasTwoHand ? -0.55 : -stride * 0.36 - 0.08;
      drawSlenderArm(3.0, -33.0, backArmAngle, true, 11.2);
    }
  } else {
    const leftScreenAngle = hasTwoHand
      ? -0.35
      : spriteDir === 'up'
        ? isRiding || isSeated
          ? 0.45
          : 0.24 - stride * 0.26
        : isRiding || isSeated
          ? 0.5
          : 0.2 + stride * 0.26;
    const rightScreenAngle = hasTwoHand
      ? 0.35
      : spriteDir === 'up'
        ? isRiding || isSeated
          ? -0.45
          : -0.24 + stride * 0.26
        : isRiding || isSeated
          ? -0.5
          : emote === 'wave' || emote === 'cheer'
            ? waveAngle
            : -0.2 - stride * 0.26;
    const armOffset = isMale ? 11.4 : 10.4;
    drawSlenderArm(-armOffset, -33.5, leftScreenAngle);
    drawSlenderArm(armOffset, -33.5, rightScreenAngle);
  }

  // --- Thân / Áo & Váy/Quần rời (HƯỚNG NGANG THU GỌN THON ĐÚNG PHỐI CẢNH 3/4-SIDE!) ---
  const isSide = spriteDir === 'side';
  const bodyCx = isSide ? -0.8 : 0;
  const bodyGrad = cachedGradient(ctx, `body:${pal.topMain}:${pal.topShade}`, () => {
    const g = ctx.createLinearGradient(0, -36, 0, -9);
    g.addColorStop(0, pal.topMain);
    g.addColorStop(1, pal.topShade);
    return g;
  });
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.55;
  const shoulderHalf = isSide ? (isMale ? 7.6 : 6.9) : isMale ? 11.6 : 10.4;
  const skirtHemHalf = isSide ? (isSeated ? 10.2 : 11.6) : isSeated ? 14 : 16.5;

  if (wearSkirt) {
    // Phần áo & váy trên
    ctx.beginPath();
    ctx.moveTo(bodyCx - shoulderHalf, -35.5);
    ctx.quadraticCurveTo(bodyCx, -37.2, bodyCx + shoulderHalf, -35.5);
    ctx.quadraticCurveTo(
      bodyCx + shoulderHalf + (isSide ? 1.8 : 1.5),
      -24,
      bodyCx + skirtHemHalf,
      isSeated ? -16 : -9.5,
    );
    ctx.quadraticCurveTo(bodyCx, isSeated ? -12.5 : -6.8, bodyCx - skirtHemHalf, isSeated ? -16 : -9.5);
    ctx.quadraticCurveTo(
      bodyCx - shoulderHalf - (isSide ? 1.2 : 1.5),
      -24,
      bodyCx - shoulderHalf,
      -35.5,
    );
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Nếu chọn chân váy rời (bottom !== 'match_top') -> phủ lớp chân váy tách màu rõ nét!
    if (bottomStyle !== 'match_top' && !isSeated) {
      ctx.fillStyle = skirtColor;
      ctx.beginPath();
      ctx.moveTo(bodyCx - shoulderHalf - 0.4, -22);
      ctx.lineTo(bodyCx + shoulderHalf + 0.4, -22);
      ctx.lineTo(bodyCx + skirtHemHalf, -9.5);
      ctx.quadraticCurveTo(bodyCx, -6.8, bodyCx - skirtHemHalf, -9.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (isPlaidSkirt) {
        ctx.strokeStyle = 'rgba(255, 212, 82, 0.55)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(bodyCx - skirtHemHalf * 0.72, -15);
        ctx.lineTo(bodyCx + skirtHemHalf * 0.72, -15);
        ctx.moveTo(bodyCx - shoulderHalf * 0.45, -22);
        ctx.lineTo(bodyCx - skirtHemHalf * 0.45, -9);
        ctx.moveTo(bodyCx + shoulderHalf * 0.45, -22);
        ctx.lineTo(bodyCx + skirtHemHalf * 0.45, -9);
        ctx.stroke();
      }
    }

    if (!isSeated) {
      ctx.strokeStyle = INK_SOFT;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(bodyCx - shoulderHalf * 0.45, -22);
      ctx.lineTo(bodyCx - skirtHemHalf * 0.48, -9.5);
      ctx.moveTo(bodyCx + shoulderHalf * 0.45, -22);
      ctx.lineTo(bodyCx + skirtHemHalf * 0.48, -9.5);
      ctx.stroke();
      ctx.strokeStyle = bottomStyle !== 'match_top' ? skirtTrim : pal.topTrim;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(bodyCx - skirtHemHalf + 1.8, -10.8);
      ctx.quadraticCurveTo(bodyCx, -8.3, bodyCx + skirtHemHalf - 1.8, -10.8);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.55;
    }
  } else {
    const isLongMaleRobe = isMale && bottomStyle === 'match_top' && (pal.isHanfu || pal.isQipao || pal.isRoyal);
    const bodyH = isLongMaleRobe && !isSeated ? 24.5 : 19.5;
    ctx.beginPath();
    ctx.moveTo(bodyCx - shoulderHalf, -35.5);
    ctx.quadraticCurveTo(bodyCx, -37.2, bodyCx + shoulderHalf, -35.5);
    ctx.lineTo(bodyCx + shoulderHalf - 0.5, -35.5 + bodyH);
    ctx.quadraticCurveTo(bodyCx, -35.5 + bodyH + 2.2, bodyCx - (shoulderHalf - 0.5), -35.5 + bodyH);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (!isSeated && !isLongMaleRobe) {
      ctx.fillStyle = bottomColor;
      roundRectPath(
        ctx,
        bodyCx - (shoulderHalf - 0.6),
        -19.5,
        (shoulderHalf - 0.6) * 2,
        isShorts ? 6.5 : 8.2,
        3.2,
      );
      ctx.fill();
      ctx.stroke();
      if (bottomStyle === 'cargo_black') {
        ctx.fillStyle = '#4B5068';
        if (isSide) {
          ctx.fillRect(bodyCx - 2, -17.5, 4.2, 4);
        } else {
          ctx.fillRect(-9, -17.5, 4, 4);
          ctx.fillRect(5, -17.5, 4, 4);
        }
      }
    } else if (isLongMaleRobe && !isSeated) {
      ctx.fillStyle = bottomColor;
      ctx.fillRect(bodyCx + (isSide ? 1.5 : -2.4), -18, isSide ? 3.5 : 4.8, 7);
    }
  }

  // Chi tiết trang trí 14 loại áo (hướng `side` dịch tâm chi tiết về mép ngực trước cho tự nhiên!)
  if (spriteDir !== 'up') {
    const detailCx = isSide ? bodyCx + 3.2 : 0;
    if (pal.isHanfu) {
      ctx.strokeStyle = pal.topTrim;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      if (isSide) {
        ctx.moveTo(bodyCx + 0.5, -35.2);
        ctx.lineTo(bodyCx + shoulderHalf - 0.4, -26.5);
      } else {
        ctx.moveTo(-5.5, -35);
        ctx.lineTo(3.8, -26);
        ctx.moveTo(5.5, -35);
        ctx.lineTo(-1.5, -28);
      }
      ctx.stroke();
      ctx.fillStyle =
        pal.isRoyal
          ? '#FFD046'
          : cfg.outfit === 'hanfu_sakura'
            ? '#EE5270'
            : cfg.outfit === 'kimono_indigo'
              ? '#EE5270'
              : '#327EB8';
      ctx.fillRect(bodyCx - (shoulderHalf - 0.2), -25.5, (shoulderHalf - 0.2) * 2, 3.6);
      ctx.fillStyle = '#FFE066';
      ctx.beginPath();
      ctx.arc(detailCx, -23.6, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#EE5270';
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.moveTo(detailCx, -21.4);
      ctx.lineTo(detailCx, -15.2);
      ctx.stroke();
    } else if (pal.isQipao || pal.isTang) {
      ctx.strokeStyle = pal.topTrim;
      ctx.lineWidth = 1.65;
      for (const ky of [-31.5, -27, -22.5]) {
        ctx.beginPath();
        ctx.moveTo(detailCx - (isSide ? 1.8 : 3.4), ky);
        ctx.lineTo(detailCx + (isSide ? 2.4 : 3.4), ky);
        ctx.stroke();
      }
    } else if (cfg.outfit === 'school_navy' || cfg.outfit === 'blazer_cream') {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      if (isSide) {
        ctx.moveTo(bodyCx + 1.2, -35.2);
        ctx.lineTo(bodyCx + shoulderHalf - 0.2, -35.2);
        ctx.lineTo(bodyCx + shoulderHalf - 0.6, -25.5);
      } else {
        ctx.moveTo(-4.8, -35.2);
        ctx.lineTo(4.8, -35.2);
        ctx.lineTo(0, -24.5);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#EE5270';
      if (isMale) {
        ctx.beginPath();
        ctx.moveTo(detailCx - 1.6, -34.5);
        ctx.lineTo(detailCx + 1.6, -34.5);
        ctx.lineTo(detailCx + 2.0, -24.5);
        ctx.lineTo(detailCx, -21.8);
        ctx.lineTo(detailCx - 2.0, -24.5);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(detailCx - (isSide ? 2.4 : 4.8), -34.5);
        ctx.lineTo(detailCx + (isSide ? 2.6 : 4.8), -34.5);
        ctx.lineTo(detailCx + (isSide ? 0.6 : 0), -28.5);
        ctx.closePath();
        ctx.fill();
      }
      if (!isSide) {
        ctx.fillStyle = '#FFD046';
        ctx.beginPath();
        ctx.arc(5.5, -28, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (cfg.outfit === 'hoodie_panda') {
      ctx.fillStyle = '#2E283A';
      roundRectPath(ctx, detailCx - (isSide ? 3.5 : 6), -27, isSide ? 7 : 12, 7, 3);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(detailCx - 1.6, -24, 1.2, 0, Math.PI * 2);
      ctx.arc(detailCx + 1.8, -24, 1.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (cfg.outfit === 'sweater_bear') {
      ctx.fillStyle = '#8F5834';
      ctx.beginPath();
      ctx.arc(detailCx, -27, isSide ? 3.4 : 4.5, 0, Math.PI * 2);
      ctx.arc(detailCx - 2.6, -30.5, 1.5, 0, Math.PI * 2);
      ctx.arc(detailCx + 2.6, -30.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (pal.isCyber) {
      ctx.strokeStyle = '#3DF2D0';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      if (isSide) {
        ctx.moveTo(bodyCx, -34.5);
        ctx.lineTo(bodyCx + shoulderHalf - 0.8, -27.5);
      } else {
        ctx.moveTo(-6.8, -34.5);
        ctx.lineTo(0, -27.5);
        ctx.lineTo(6.8, -34.5);
      }
      ctx.stroke();
      ctx.fillStyle = '#3DF2D0';
      ctx.fillRect(bodyCx - (shoulderHalf - 1), -21.5, (shoulderHalf - 1) * 2, 2.2);
    } else {
      ctx.fillStyle = pal.topTrim;
      ctx.fillRect(bodyCx - (shoulderHalf - 0.8), -21.5, (shoulderHalf - 0.8) * 2, 2.6);
      if (cfg.outfit === 'street_pink' && !isSide) {
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-3, -34.5);
        ctx.lineTo(-3, -26);
        ctx.moveTo(3, -34.5);
        ctx.lineTo(3, -26);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.55;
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
              : stride * 0.36;
      drawSlenderArm(-2.0, -33.0, frontArmAngle, false, 11.2);
    }
  }

  // Cổ nối
  ctx.fillStyle = shadeHex(cfg.skinColor, 0.93);
  ctx.fillRect(isSide ? -3.6 : -3.2, -39.2, 6.2, 4.6);

  // === ĐẦU & GƯƠNG MẶT ===
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.55;

  if (spriteDir === 'side') {
    // Khung đầu Chibi 3/4-Profile chuẩn studio: vòm gáy tròn, trán mềm, gờ mũi nhỏ xinh, má bầu & cằm gọn!
    const traceSideHead = () => {
      ctx.beginPath();
      ctx.moveTo(-1.5, -76.2);
      // Đỉnh trán & sống trán hướng về bên phải (+x)
      ctx.bezierCurveTo(11.8, -76.2, 18.6, -68.2, 18.4, -56.2);
      // Đường hõm mắt nhẹ -> gờ mũi chibi nhỏ nhắn dễ thương ở (+19.4, -48.6)
      ctx.quadraticCurveTo(18.2, -52.0, 19.4, -48.6);
      // Dưới mũi uốn vào nhẹ -> má bầu & cằm mềm
      ctx.quadraticCurveTo(18.3, -46.3, 18.0, -44.2);
      ctx.bezierCurveTo(17.4, -39.4, 12.4, -36.4, 2.2, -36.4);
      // Đường quai hàm & gáy tròn mềm phía sau (-x)
      ctx.bezierCurveTo(-11.8, -36.5, -20.5, -44.2, -21.0, -54.8);
      ctx.bezierCurveTo(-21.6, -66.8, -14.8, -76.2, -1.5, -76.2);
      ctx.closePath();
    };

    ctx.fillStyle = cfg.skinColor;
    traceSideHead();
    ctx.fill();

    // Bóng cel-shading 2 tông mảnh dưới cằm & gáy (clip theo đầu, sau đó trace lại đầu trước khi stroke!)
    ctx.save();
    traceSideHead();
    ctx.clip();
    ctx.fillStyle = shadeHex(cfg.skinColor, 0.93);
    ctx.beginPath();
    ctx.ellipse(-1.5, -35.2, 19, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Viền chuẩn #3B2A2E sắc nét bao trọn khuôn mặt nghiêng
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.55;
    traceSideHead();
    ctx.stroke();

    // Tai xinh đặt ĐÚNG LỚP PHÍA TRÊN NỀN ĐẦU (x = -5.0, y = -48.0) hở cạnh má + nét vành tai trong!
    ctx.fillStyle = cfg.skinColor;
    ctx.beginPath();
    ctx.arc(-5.0, -48.0, 3.3, Math.PI * 0.45, Math.PI * 1.58);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = shadeHex(cfg.skinColor, 0.78);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(-5.2, -48.0, 1.5, Math.PI * 0.65, Math.PI * 1.48);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.55;
  } else {
    const headGrad = cachedGradient(ctx, `head:${cfg.skinColor}`, () => {
      const g = ctx.createRadialGradient(-5, -63, 4, 0, -54, 24);
      g.addColorStop(0, cfg.skinColor);
      g.addColorStop(0.82, cfg.skinColor);
      g.addColorStop(1, shadeHex(cfg.skinColor, 0.94));
      return g;
    });
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.moveTo(0, -76.2);
    ctx.bezierCurveTo(15.5, -76.2, 21.8, -66.8, 21.0, -54.5);
    ctx.bezierCurveTo(20.4, -44.2, 11.8, -36.5, 0, -36.2);
    ctx.bezierCurveTo(-11.8, -36.5, -20.4, -44.2, -21.0, -54.5);
    ctx.bezierCurveTo(-21.8, -66.8, -15.5, -76.2, 0, -76.2);
    ctx.closePath();
    ctx.fill();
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

  // Khi quay Sau: Phụ kiện lưng (Cánh / Balo / Kiếm lưng) nằm trên lưng
  if (spriteDir === 'up') {
    drawWings(ctx, cfg.wing, spriteDir, t);
  }

  // Đồ cầm tay cho hướng Trước & Ngang (hướng Ngang đặt khớp bàn tay vươn trước!)
  if (spriteDir !== 'up' && !opts.hideProp && !isVehiclePose) {
    if (hasTwoHand) {
      drawTwoHandProp(ctx, twoHandProp, spriteDir);
    } else {
      if (cfg.prop !== 'none') {
        drawLeftProp(ctx, cfg.prop, spriteDir === 'side' ? 8.2 : 16.5, -21.2, false);
      }
      if (rightProp !== 'none') {
        drawRightProp(ctx, rightProp, spriteDir === 'side' ? -6.5 : -16.5, -20.5, false);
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
  },
) {
  const { spriteDir, flipX } = facingToSpriteDir(opts.dir);
  const species: PetSpecies = opts.species ?? 'panda';
  const scale = opts.scale ?? 1;
  const t = opts.time;
  const bob = opts.syncToVehicle && !opts.onCloud
    ? 0
    : opts.onCloud
      ? Math.sin(t * 4.5) * 4
      : species === 'dragon'
        ? -4 + Math.sin(t * 5) * 3.5
        : opts.walking
          ? -Math.abs(Math.sin(t * 12)) * 4
          : Math.sin(t * 3.5) * 1.1;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  if (!opts.hideShadow) {
    ctx.fillStyle = 'rgba(31, 27, 46, 0.16)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 13, 4.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.translate(0, bob);
  if (opts.tiltRad) ctx.rotate(opts.tiltRad);
  if (flipX) ctx.scale(-1, 1);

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
  } else if (species === 'dragon') {
    const flap = Math.sin(t * 11) * 0.25;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 9, -16);
      ctx.rotate(side * (-0.35 + flap));
      ctx.fillStyle = '#8CF5D5';
      ctx.beginPath();
      ctx.ellipse(side * 6, -3, 7, 4, side * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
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
    ctx.fillStyle = '#2E283A';
    ctx.beginPath();
    ctx.ellipse(0, -23.5, 1.9, 1.3, 0, 0, Math.PI * 2);
    ctx.fill();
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
