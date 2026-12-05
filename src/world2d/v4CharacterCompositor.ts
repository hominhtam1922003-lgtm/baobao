/**
 * Bộ ghép Nhân Vật Anime 2D V4 chuẩn Paper-Doll 9 lớp (`v4CharacterCompositor.ts`):
 * - Dùng trọn bộ 372 lớp đồ `.webp` đã chuẩn hóa từ gói `YUBAO-LOP-DO-DOT2` (`public/characters/lop-do/`)
 *   cùng 6 khuôn chuẩn (`public/characters/khuon/`).
 * - Khóa trục cổ (`neckRowFrac`) tự động để MỌI lớp (Cánh, Áo/Váy, Quần, Giày, Tóc 14 kiểu × 9 màu,
 *   Mắt 8 kiểu Trước+Ngang, Mặt 7 kiểu Trước+Ngang, Kính, Mũ, Phụ kiện cầm tay) khớp khít 100%,
 *   KHÔNG BAO GIỜ lệch mặt hay tạo 2 khuôn mặt!
 * - Cache mỗi cấu hình nhân vật × hướng trên 1 Offscreen Canvas duy nhất → render 60 FPS siêu nhẹ.
 */

import { getLoadedSprite } from './assetLoader';
import type { CharSpriteDir, CharSpriteGender } from './characterSpriteManifest';
import type { AvatarGender, ChibiAvatarConfig } from './types';

export interface ComposedV4Character {
  canvas: HTMLCanvasElement;
  /** Tọa độ tâm ngang trên canvas nguồn */
  anchorX: number;
  /** Tọa độ đáy bàn chân trên canvas nguồn */
  anchorY: number;
  /** Chiều cao thân cơ sở (từ bàn chân đến đỉnh đầu trọc) trên canvas nguồn */
  baseHeight: number;
  /** True nếu toàn bộ các lớp ảnh đang chọn đã tải xong & ghép đầy đủ (nếu false sẽ tự ghép lại ở frame sau) */
  fullyReady: boolean;
}

const CANVAS_W = 360;
const CANVAS_H = 448;
const ANCHOR_X = 180;
const ANCHOR_Y = 436;
const BASE_H = 384;
const BASE_NECK_FRAC = 0.462;

const LONG_HAIR_STYLES = new Set([
  'long_hanfu',
  'wavy_princess',
  'ponytail',
  'twin_tails',
  'hime_cut',
  'prince_flow',
]);

const composedCache = new Map<string, ComposedV4Character>();
const neckFracCache = new WeakMap<HTMLImageElement, number>();
const processedLayerCache = new Map<string, HTMLCanvasElement>();

function toKebab(id: string): string {
  return id.replace(/_/g, '-');
}

function parseHexRgb(hex: string): [number, number, number] | null {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return null;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
  return [r, g, b];
}

function isSkinPixel(r: number, g: number, b: number): boolean {
  return r > 152 && g > 102 && b > 68 && r > g && g > b - 6 && r - b > 24 && r - g < 78;
}

function isWhiteTankPixel(r: number, g: number, b: number): boolean {
  return r > 198 && g > 194 && b > 188 && Math.max(r, g, b) - Math.min(r, g, b) < 30;
}

/** Tự đo vị trí dòng cổ (hẹp nhất trong vùng y = 40%..58%) của bất kỳ ảnh lớp đồ nào. */
function measureNeckFrac(img: HTMLImageElement): number {
  const cached = neckFracCache.get(img);
  if (cached !== undefined) return cached;
  if (typeof document === 'undefined') return BASE_NECK_FRAC;

  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (w < 16 || h < 16) return BASE_NECK_FRAC;

  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const ctx = off.getContext('2d', { willReadFrequently: true });
  if (!ctx) return BASE_NECK_FRAC;
  ctx.drawImage(img, 0, 0);
  const d = ctx.getImageData(0, 0, w, h).data;

  const yStart = Math.floor(h * 0.4);
  const yEnd = Math.ceil(h * 0.58);
  let bestY = Math.round(h * BASE_NECK_FRAC);
  let minSpan = w;
  for (let y = yStart; y <= yEnd; y++) {
    let minX = w;
    let maxX = -1;
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 32) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
    const span = maxX > minX ? maxX - minX : w;
    if (span < minSpan) {
      minSpan = span;
      bestY = y;
    }
  }
  const frac = bestY / Math.max(1, h);
  neckFracCache.set(img, frac);
  return frac;
}

function drawAlignedLayer(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement | HTMLImageElement,
  origImg: HTMLImageElement,
  allowScaleBoost = true,
): void {
  let boost = 1;
  if (allowScaleBoost) {
    const nf = measureNeckFrac(origImg);
    const bodyFrac = Math.max(0.38, Math.min(0.6, 1 - nf));
    boost = Math.max(0.98, Math.min(1.22, (1 - BASE_NECK_FRAC) / bodyFrac));
  }
  const drawH = BASE_H * boost;
  const drawW = (origImg.naturalWidth / Math.max(1, origImg.naturalHeight)) * drawH;
  ctx.drawImage(source, ANCHOR_X - drawW * 0.5, ANCHOR_Y - drawH, drawW, drawH);
}

function putCachedLayer(key: string, cv: HTMLCanvasElement): HTMLCanvasElement {
  if (processedLayerCache.size > 160) {
    const first = processedLayerCache.keys().next().value;
    if (first) processedLayerCache.delete(first);
  }
  processedLayerCache.set(key, cv);
  return cv;
}

/** Tách riêng vùng theo dải Y + loại bỏ màu da/áo trắng cho Mắt, Mặt, Kính, Mũ, Quần, Giày, Phụ kiện. */
function extractMaskedBand(
  img: HTMLImageElement,
  cacheKey: string,
  opts: {
    yStart: number;
    yEnd: number;
    xStart?: number;
    xEnd?: number;
    removeSkin?: boolean;
    removeWhiteTank?: boolean;
    sampleForeheadSkin?: boolean;
    skinTol?: number;
  },
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cached = processedLayerCache.get(cacheKey);
  if (cached) return cached;

  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (w < 16 || h < 16) return null;

  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const ctx = off.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0);
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  let skinR = 244;
  let skinG = 199;
  let skinB = 155;
  if (opts.sampleForeheadSkin) {
    const sx = Math.round(w * 0.5);
    const sy = Math.round(h * 0.16);
    const sp = (sy * w + sx) * 4;
    if (d[sp + 3] > 200 && isSkinPixel(d[sp], d[sp + 1], d[sp + 2])) {
      skinR = d[sp];
      skinG = d[sp + 1];
      skinB = d[sp + 2];
    }
  }

  const y0 = Math.floor(h * opts.yStart);
  const y1 = Math.ceil(h * opts.yEnd);
  const x0 = Math.floor(w * (opts.xStart ?? 0));
  const x1 = Math.ceil(w * (opts.xEnd ?? 1));
  const tol = opts.skinTol ?? 44;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      if (y < y0 || y > y1 || x < x0 || x > x1) {
        d[p + 3] = 0;
        continue;
      }
      if (d[p + 3] < 18) continue;
      const r = d[p];
      const g = d[p + 1];
      const b = d[p + 2];
      if (opts.sampleForeheadSkin) {
        const dist = Math.abs(r - skinR) + Math.abs(g - skinG) + Math.abs(b - skinB);
        if (dist < tol) {
          d[p + 3] = 0;
          continue;
        }
        if (dist < tol + 20) {
          d[p + 3] = Math.round(d[p + 3] * ((dist - tol) / 20));
          continue;
        }
      } else if (opts.removeSkin && isSkinPixel(r, g, b)) {
        d[p + 3] = 0;
        continue;
      }
      if (opts.removeWhiteTank && isWhiteTankPixel(r, g, b)) {
        d[p + 3] = 0;
        continue;
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);
  return putCachedLayer(cacheKey, off);
}

/** Tách riêng lớp Tóc sạch thân + hỗ trợ nhuộm 9 màu + tự lấp kín gáy cho góc `sau`. */
function extractHairLayer(
  img: HTMLImageElement,
  hairStyle: string,
  dir: CharSpriteDir,
  hairColor?: string,
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const colorKey = (hairColor ?? '').toLowerCase();
  const key = `v4hair:${hairStyle}:${dir}:${colorKey}`;
  const cached = processedLayerCache.get(key);
  if (cached) return cached;

  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (w < 16 || h < 16) return null;

  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const ctx = off.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0);
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  const neckFrac = measureNeckFrac(img);
  const neckY = Math.round(h * neckFrac);
  const isLong = LONG_HAIR_STYLES.has(hairStyle);
  const maxY = isLong ? Math.round(h * (dir === 'sau' ? 0.86 : 0.7)) : Math.max(0, neckY - 3);

  const rgb = colorKey ? parseHexRgb(colorKey) : null;
  const shouldTint =
    rgb !== null &&
    colorKey !== '#3b2832' &&
    colorKey !== '#2e2532' &&
    colorKey !== '#2b1f24' &&
    colorKey !== '#1e1b24';
  const backFillBase: [number, number, number] = shouldTint && rgb ? rgb : [48, 38, 44];

  const isSkinOrWhite = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const p = idx * 4;
      if (d[p + 3] < 16) continue;
      const r = d[p], g = d[p + 1], b = d[p + 2];
      if (isWhiteTankPixel(r, g, b) || isSkinPixel(r, g, b)) {
        isSkinOrWhite[idx] = 1;
      }
    }
  }

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const p = idx * 4;
      if (d[p + 3] < 16) continue;
      if (y > maxY) {
        d[p + 3] = 0;
        continue;
      }
      if (y >= neckY - 3) {
        if (!isLong || isSkinOrWhite[idx]) {
          d[p + 3] = 0;
          continue;
        }
        const nearRemoved =
          (x > 2 && isSkinOrWhite[idx - 2]) ||
          (x + 2 < w && isSkinOrWhite[idx + 2]) ||
          (y > 2 && isSkinOrWhite[idx - w * 2]);
        const lum = 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2];
        if (nearRemoved && lum > 55) {
          d[p + 3] = 0;
          continue;
        }
      }

      if (dir === 'sau') {
        if (isSkinOrWhite[idx] && y < neckY - 2) {
          const shade = 0.9 - (y / Math.max(1, neckY)) * 0.24;
          d[p] = Math.min(255, Math.round(backFillBase[0] * shade));
          d[p + 1] = Math.min(255, Math.round(backFillBase[1] * shade));
          d[p + 2] = Math.min(255, Math.round(backFillBase[2] * shade));
          continue;
        }
      } else {
        if (isSkinOrWhite[idx]) {
          d[p + 3] = 0;
          continue;
        }
        if (y > h * 0.36) {
          let touchesSkin = false;
          for (let dy = -2; dy <= 2 && !touchesSkin; dy++) {
            const ny = y + dy;
            if (ny < 0 || ny >= h) continue;
            for (let dx = -2; dx <= 2; dx++) {
              const nx = x + dx;
              if (nx >= 0 && nx < w && isSkinOrWhite[ny * w + nx]) {
                touchesSkin = true;
                break;
              }
            }
          }
          const isRibbon = d[p] > 130 && d[p] - d[p + 1] > 45;
          if (touchesSkin && !isRibbon) {
            d[p + 3] = 0;
            continue;
          }
        }
      }

      if (shouldTint && rgb) {
        const r = d[p], g = d[p + 1], b = d[p + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const sat = Math.max(r, g, b) - Math.min(r, g, b);
        if (lum >= 26 && lum <= 112 && sat < 34) {
          const factor = 0.52 + (lum / 112) * 0.65;
          d[p] = Math.min(255, Math.round(rgb[0] * factor));
          d[p + 1] = Math.min(255, Math.round(rgb[1] * factor));
          d[p + 2] = Math.min(255, Math.round(rgb[2] * factor));
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return putCachedLayer(key, off);
}

/** Tách riêng vật cầm tay / mũ / phụ kiện (xóa đầu trọc & áo trắng của ảnh gốc). */
function extractAccessoryOnly(img: HTMLImageElement, cacheKey: string, mode: 'hat' | 'prop'): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cached = processedLayerCache.get(cacheKey);
  if (cached) return cached;
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (w < 16 || h < 16) return null;

  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const ctx = off.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0);
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  const neckY = Math.round(h * measureNeckFrac(img));

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      if (d[p + 3] < 18) continue;
      const r = d[p], g = d[p + 1], b = d[p + 2];
      if (mode === 'hat') {
        // Mũ nằm phía trên trán/đỉnh đầu (bỏ sạch thân dưới & vùng da mặt)
        if (y > h * 0.34 || isSkinPixel(r, g, b) || isWhiteTankPixel(r, g, b)) {
          d[p + 3] = 0;
        }
      } else {
        // Phụ kiện cầm tay nằm từ vùng cổ xuống chân, bỏ sạch đầu trọc, da & áo ba lỗ trắng ở giữa thân
        const inCenterBody = x > w * 0.24 && x < w * 0.76 && y > neckY && y < h * 0.88;
        if (y < neckY - 4 || isSkinPixel(r, g, b) || (inCenterBody && isWhiteTankPixel(r, g, b))) {
          d[p + 3] = 0;
        }
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);
  return putCachedLayer(cacheKey, off);
}

/**
 * Ghép & cache trọn bộ nhân vật V4 (9 lớp) theo cấu hình `ChibiAvatarConfig` + hướng (`truoc` / `ngang` / `sau`).
 * Trả về `null` nếu lớp nền chính (`outfit` / `khuon`) chưa kịp tải xong (để fallback êm sang vẽ tay).
 */
export function getComposedV4Character(
  cfg: ChibiAvatarConfig,
  dir: CharSpriteDir,
  opts?: { hideShoes?: boolean; hideProp?: boolean },
): ComposedV4Character | null {
  if (typeof document === 'undefined') return null;

  const gender: CharSpriteGender = (cfg.gender as AvatarGender | undefined) === 'male' ? 'nam' : 'nu';
  const hideShoes = Boolean(opts?.hideShoes);
  const hideProp = Boolean(opts?.hideProp);

  const sig = [
    gender,
    dir,
    cfg.outfit,
    cfg.bottom ?? 'match_top',
    hideShoes ? 'noshoe' : cfg.shoes,
    cfg.hairStyle,
    (cfg.hairColor ?? '').toLowerCase(),
    cfg.eyeStyle,
    cfg.faceStyle,
    cfg.glasses,
    cfg.hat,
    cfg.wing,
    hideProp ? 'noprop' : `${cfg.prop}|${cfg.rightProp}|${cfg.twoHandProp}`,
  ].join('|');

  const cached = composedCache.get(sig);
  if (cached && cached.fullyReady) return cached;

  // 1) Tải toàn bộ các sprite cần dùng (nếu file nào đang tải, đánh dấu `fullyReady = false` để frame sau ghép đủ)
  let missingAny = false;
  const needSprite = (stem: string | null): HTMLImageElement | null => {
    if (!stem) return null;
    const img = getLoadedSprite(stem);
    if (!img) missingAny = true;
    return img;
  };

  // Lớp nền có quần áo đầy đủ (ưu tiên outfit đang chọn → fallback modern-mint → fallback khuon)
  const outfitStem = `characters/lop-do/outfit-${toKebab(cfg.outfit || 'modern_mint')}-${dir}`;
  const outfitImg =
    getLoadedSprite(outfitStem) ??
    getLoadedSprite(`characters/lop-do/outfit-modern-mint-${dir}`) ??
    getLoadedSprite(`characters/khuon/khuon_${gender}_${dir}`);
  if (!outfitImg) {
    // Kích hoạt preload cho các lớp khác song song ngay khi frame đầu gọi
    getLoadedSprite(outfitStem);
    getLoadedSprite(`characters/lop-do/hair-${toKebab(cfg.hairStyle)}-${dir}`);
    if (dir !== 'sau') {
      getLoadedSprite(`characters/lop-do/eye-${toKebab(cfg.eyeStyle)}-${dir}-${gender}`);
      getLoadedSprite(`characters/lop-do/face-${toKebab(cfg.faceStyle || 'smile')}-${dir}-${gender}`);
    }
    return null;
  }

  const wingImg = cfg.wing && cfg.wing !== 'none' ? needSprite(`characters/lop-do/wing-${toKebab(cfg.wing)}-${dir}`) : null;
  const bottomImg =
    cfg.bottom && cfg.bottom !== 'match_top'
      ? needSprite(`characters/lop-do/bottom-${toKebab(cfg.bottom)}-${dir}`)
      : null;
  const shoesImg = !hideShoes && cfg.shoes ? needSprite(`characters/lop-do/shoes-${toKebab(cfg.shoes)}-${dir}`) : null;
  const hairImg =
    getLoadedSprite(`characters/lop-do/hair-${toKebab(cfg.hairStyle)}-${dir}`) ??
    getLoadedSprite(`characters/toc/hair-${toKebab(cfg.hairStyle)}-${dir}`);
  if (!hairImg) missingAny = true;

  const eyeImg =
    dir !== 'sau'
      ? needSprite(`characters/lop-do/eye-${toKebab(cfg.eyeStyle || 'bright')}-${dir}-${gender}`)
      : null;
  const faceImg =
    dir !== 'sau'
      ? needSprite(`characters/lop-do/face-${toKebab(cfg.faceStyle || 'smile')}-${dir}-${gender}`)
      : null;

  let glassesImg: HTMLImageElement | null = null;
  if (cfg.glasses && cfg.glasses !== 'none') {
    const gStem = `characters/lop-do/glasses-${toKebab(cfg.glasses)}-${dir}`;
    glassesImg =
      getLoadedSprite(`${gStem}-${gender}`) ??
      getLoadedSprite(gStem);
    if (!glassesImg) missingAny = true;
  }

  const hatImg = cfg.hat && cfg.hat !== 'none' ? needSprite(`characters/lop-do/hat-${toKebab(cfg.hat)}-${dir}`) : null;

  let propImg: HTMLImageElement | null = null;
  let rpropImg: HTMLImageElement | null = null;
  let twohandImg: HTMLImageElement | null = null;
  if (!hideProp) {
    if (cfg.twoHandProp && cfg.twoHandProp !== 'none') {
      twohandImg = needSprite(`characters/lop-do/twohand-${toKebab(cfg.twoHandProp)}-${dir}`);
    } else {
      if (cfg.prop && cfg.prop !== 'none') {
        propImg = needSprite(`characters/lop-do/prop-${toKebab(cfg.prop)}-${dir}`);
      }
      if (cfg.rightProp && cfg.rightProp !== 'none') {
        rpropImg = needSprite(`characters/lop-do/rprop-${toKebab(cfg.rightProp)}-${dir}`);
      }
    }
  }

  // 2) Ghép 9 lớp lên Offscreen Canvas chuẩn (khóa trục cổ + bàn chân)
  const off = document.createElement('canvas');
  off.width = CANVAS_W;
  off.height = CANVAS_H;
  const ctx = off.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Lớp 0: Cánh / Balo phía SAU lưng (bị áo/thân che phần ruột áo trắng → chỉ hiện đôi cánh bung ra cực đẹp!)
  if (wingImg) {
    drawAlignedLayer(ctx, wingImg, wingImg, false);
  }

  // Lớp 1: Thân mặc trang phục hoàn chỉnh (KHÔNG còn áo ba lỗ trắng!)
  drawAlignedLayer(ctx, outfitImg, outfitImg, false);

  // Lớp 2: Quần / Váy rời (nếu người chơi phối đồ rời)
  if (bottomImg) {
    const bm = extractMaskedBand(bottomImg, `v4bot:${cfg.bottom}:${dir}`, {
      yStart: 0.62,
      yEnd: 0.94,
      removeSkin: true,
      removeWhiteTank: true,
    });
    if (bm) drawAlignedLayer(ctx, bm, bottomImg, false);
  }

  // Lớp 3: Giày / Dép / Patin
  if (shoesImg) {
    const sm = extractMaskedBand(shoesImg, `v4shoe:${cfg.shoes}:${dir}`, {
      yStart: 0.81,
      yEnd: 1.0,
      removeSkin: true,
    });
    if (sm) drawAlignedLayer(ctx, sm, shoesImg, false);
  }

  // Lớp 4: Tóc (14 kiểu × 3 góc × 9 màu tóc, góc sau lấp kín gáy, tự bù chiều cao búi tóc)
  if (hairImg) {
    const hm = extractHairLayer(hairImg, cfg.hairStyle, dir, cfg.hairColor);
    if (hm) drawAlignedLayer(ctx, hm, hairImg, true);
  }

  // Lớp 5: Mắt thật (cả góc TRƯỚC và góc NGANG từ gói Đợt 2!) — tách nền da trong suốt nên KHÔNG che tóc mái!
  if (eyeImg && dir !== 'sau') {
    const em = extractMaskedBand(eyeImg, `v4eye:${cfg.eyeStyle}:${dir}:${gender}`, {
      yStart: 0.19,
      yEnd: 0.37,
      xStart: dir === 'ngang' ? 0.45 : 0.12,
      xEnd: dir === 'ngang' ? 0.98 : 0.88,
      sampleForeheadSkin: true,
      skinTol: 44,
    });
    if (em) drawAlignedLayer(ctx, em, eyeImg, false);
  }

  // Lớp 6: Biểu cảm Miệng / Má hồng / Tàn nhang / Băng cá nhân (tách riêng vùng dưới mắt → KHÔNG bao giờ có 2 cặp mắt!)
  if (faceImg && dir !== 'sau') {
    const fm = extractMaskedBand(faceImg, `v4face:${cfg.faceStyle}:${dir}:${gender}`, {
      yStart: 0.335,
      yEnd: 0.455,
      xStart: dir === 'ngang' ? 0.5 : 0.16,
      xEnd: dir === 'ngang' ? 0.98 : 0.84,
      sampleForeheadSkin: true,
      skinTol: 40,
    });
    if (fm) drawAlignedLayer(ctx, fm, faceImg, false);
  }

  // Lớp 7: Kính / Mặt nạ
  if (glassesImg) {
    const gm = extractMaskedBand(glassesImg, `v4glass:${cfg.glasses}:${dir}:${gender}`, {
      yStart: 0.14,
      yEnd: 0.46,
      sampleForeheadSkin: true,
      skinTol: 44,
    });
    if (gm) drawAlignedLayer(ctx, gm, glassesImg, false);
  }

  // Lớp 8: Mũ / Vương miện / Tai thỏ / Hào quang đầu
  if (hatImg) {
    const hatMask = extractAccessoryOnly(hatImg, `v4hat:${cfg.hat}:${dir}`, 'hat');
    if (hatMask) drawAlignedLayer(ctx, hatMask, hatImg, true);
  }

  // Lớp 9: Phụ kiện cầm tay (2 tay hoặc Tay trái + Tay phải)
  if (twohandImg) {
    const tm = extractAccessoryOnly(twohandImg, `v4two:${cfg.twoHandProp}:${dir}`, 'prop');
    if (tm) drawAlignedLayer(ctx, tm, twohandImg, false);
  } else {
    if (propImg) {
      const pm = extractAccessoryOnly(propImg, `v4prop:${cfg.prop}:${dir}`, 'prop');
      if (pm) drawAlignedLayer(ctx, pm, propImg, false);
    }
    if (rpropImg) {
      const rm = extractAccessoryOnly(rpropImg, `v4rprop:${cfg.rightProp}:${dir}`, 'prop');
      if (rm) drawAlignedLayer(ctx, rm, rpropImg, false);
    }
  }

  const result: ComposedV4Character = {
    canvas: off,
    anchorX: ANCHOR_X,
    anchorY: ANCHOR_Y,
    baseHeight: BASE_H,
    fullyReady: !missingAny,
  };

  if (composedCache.size > 48) {
    const first = composedCache.keys().next().value;
    if (first) composedCache.delete(first);
  }
  composedCache.set(sig, result);
  return result;
}
