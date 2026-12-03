/**
 * Bộ dựng nhân vật 2D Paper-Doll cho Bao.
 * Tận dụng 100% ảnh đất nặn thật `public/bao/bao-base.webp` và 50+ lớp `public/layers/*.webp`
 * trong `ITEM_LAYER`. Mỗi tổ hợp wardrobe được cache thành 1 offscreen canvas 256×256,
 * nên dù có 30 Bao cùng chạy nhảy / lái xe trên Phố vẫn giữ 60 FPS cực nhẹ!
 */

import type { BaoWardrobe, WardrobeSlot } from '../db';
import { itemLayerFor } from '../itemArt';

const LAYER_ORDER: WardrobeSlot[] = ['shoes', 'outfit', 'prop', 'glasses', 'hat'];
const SPRITE_SIZE = 256;

const imageCache = new Map<string, HTMLImageElement>();
const compositeCache = new Map<string, HTMLCanvasElement>();
let onAssetReadyCallback: (() => void) | null = null;

export function setSpriteAssetReadyListener(cb: (() => void) | null) {
  onAssetReadyCallback = cb;
}

function getBaseUrl(): string {
  return import.meta.env.BASE_URL ?? '/';
}

function loadImage(relPath: string): HTMLImageElement | null {
  const cached = imageCache.get(relPath);
  if (cached) {
    return cached.complete && cached.naturalWidth > 0 ? cached : null;
  }
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    // Xóa cache composite để vẽ lại đầy đủ lớp khi ảnh mới tải xong
    compositeCache.clear();
    onAssetReadyCallback?.();
  };
  img.src = `${getBaseUrl()}${relPath}`;
  imageCache.set(relPath, img);
  return null;
}

export function wardrobeCacheKey(w: Partial<BaoWardrobe>): string {
  return LAYER_ORDER.map((s) => `${s}:${w[s] ?? 'none'}`).join('|');
}

/** Tải trước ảnh Bao gốc + danh sách layer cần dùng. */
export function preloadWardrobeSprites(wardrobes: Partial<BaoWardrobe>[]) {
  loadImage('bao/bao-base.webp');
  for (const w of wardrobes) {
    for (const slot of LAYER_ORDER) {
      const id = w[slot];
      const layer = itemLayerFor(id);
      if (layer) loadImage(layer);
    }
  }
}

/**
 * Trả về canvas 256×256 đã ghép sẵn Bao + toàn bộ phụ kiện đang mặc.
 * Nếu ảnh đang tải sẽ tự động fallback vẽ những lớp đã tải xong và tự cập nhật khi tải xong.
 */
export function getComposedBaoCanvas(wardrobe: Partial<BaoWardrobe>): HTMLCanvasElement {
  const key = wardrobeCacheKey(wardrobe);
  const hit = compositeCache.get(key);
  if (hit) return hit;

  const off = document.createElement('canvas');
  off.width = SPRITE_SIZE;
  off.height = SPRITE_SIZE;
  const ctx = off.getContext('2d');
  if (!ctx) return off;

  let allReady = true;
  const baseImg = loadImage('bao/bao-base.webp');
  if (baseImg) {
    ctx.drawImage(baseImg, 0, 0, SPRITE_SIZE, SPRITE_SIZE);
  } else {
    allReady = false;
    // Placeholder gấu tròn nhỏ trong lúc tải ảnh đầu tiên (~20ms)
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(SPRITE_SIZE / 2, SPRITE_SIZE / 2, 70, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const slot of LAYER_ORDER) {
    const id = wardrobe[slot];
    const layerPath = itemLayerFor(id);
    if (!layerPath) continue;
    const img = loadImage(layerPath);
    if (img) {
      ctx.drawImage(img, 0, 0, SPRITE_SIZE, SPRITE_SIZE);
    } else {
      allReady = false;
    }
  }

  if (allReady) {
    if (compositeCache.size > 80) compositeCache.clear();
    compositeCache.set(key, off);
  }
  return off;
}
