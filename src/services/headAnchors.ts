/**
 * Neo đầu cho ảnh cảnh xe cưỡi (chốt 30/11, rà lại 01/12): món gắn trên
 * ĐẦU (mũ, kính) theo được sang ảnh cưỡi xe — mỗi ảnh cảnh ghi 1 khung
 * đầu (tâm + bề ngang + đỉnh, theo tỉ lệ ảnh), app tự co lớp mũ/kính
 * theo tỉ lệ nó ngồi trên đầu ở pose đứng rồi đặt lên.
 *
 * Số đo khung đầu từng ảnh cảnh: đo bằng mắt trên ảnh art 700×700.
 * Hình học mũ/kính: bbox alpha của lớp trên canvas 640×640 của pose
 * đứng (bao-base.webp), đo bằng script. Đầu Bao ở pose đứng: bề ngang
 * 287px (kể cả tai), tâm x = 320.5, đỉnh y = 113.
 */

export interface HeadAnchor {
  /** Tâm đầu, tỉ lệ bề ngang ảnh cảnh. */
  cx: number;
  /** Đỉnh đầu, tỉ lệ bề cao ảnh cảnh. */
  top: number;
  /** Bề ngang đầu gồm tai, tỉ lệ bề ngang ảnh cảnh. */
  width: number;
  /** Kính chỉ theo được khi mắt mở + mặt hướng thẳng. */
  eyesOpen: boolean;
}

export const HEAD_ANCHORS: Record<string, HeadAnchor> = {
  'xe-dap': { cx: 0.514, top: 0.083, width: 0.43, eyesOpen: false },
  'xe-may': { cx: 0.505, top: 0.085, width: 0.4, eyesOpen: true },
  'xe-hoi': { cx: 0.465, top: 0.175, width: 0.45, eyesOpen: true },
  'xe-lua': { cx: 0.28, top: 0.31, width: 0.38, eyesOpen: true },
  'thuyen-rong': { cx: 0.5, top: 0.235, width: 0.42, eyesOpen: true },
  'khinh-khi-cau': { cx: 0.475, top: 0.515, width: 0.33, eyesOpen: true },
};

/** Đầu Bao ở pose đứng trên canvas 640×640 (đo từ alpha của bao-base). */
export const STANDING_HEAD = { width: 287, cx: 320.5, top: 113 };

export interface ItemGeometry {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Bbox alpha của từng lớp mũ/kính trên canvas 640×640. */
export const HEAD_ITEM_GEOMETRY: Record<string, ItemGeometry> = {
  'bamboo-hat': { x: 120, y: 48, w: 404, h: 208 },
  'sakura-bow': { x: 226, y: 73, w: 194, h: 111 },
  'tea-beret': { x: 194, y: 62, w: 191, h: 115 },
  'bunny-ears': { x: 181, y: 9, w: 292, h: 270 },
  'chef-hat': { x: 217, y: 16, w: 205, h: 155 },
  'explorer-cap': { x: 188, y: 75, w: 272, h: 180 },
  'grad-cap': { x: 202, y: 80, w: 224, h: 120 },
  crown: { x: 237, y: 50, w: 173, h: 97 },
  'panda-earmuffs': { x: 134, y: 110, w: 370, h: 201 },
  'tiger-hat': { x: 173, y: 63, w: 295, h: 201 },
  'jade-hairpin': { x: 342, y: 110, w: 119, h: 91 },
  'winter-fur-hat': { x: 139, y: 52, w: 365, h: 311 },
  'dragon-headband': { x: 187, y: 130, w: 267, h: 97 },
  'zhuangyuan-hat': { x: 65, y: 49, w: 513, h: 161 },
  'star-glasses': { x: 182, y: 181, w: 278, h: 111 },
  'round-scholar': { x: 183, y: 199, w: 274, h: 86 },
  'cool-shades': { x: 184, y: 199, w: 272, h: 84 },
  'heart-blush': { x: 209, y: 265, w: 225, h: 44 },
  'plum-sticker': { x: 208, y: 262, w: 43, h: 41 },
};

export interface HeadOverlay {
  /** Vị trí/kích thước của ẢNH LỚP full-canvas, theo % của ảnh cảnh (vuông). */
  leftPct: number;
  topPct: number;
  widthPct: number;
}

/**
 * Tính chỗ đặt ảnh lớp (full-canvas 640) lên ảnh cảnh xe để phần mũ/kính
 * trong lớp khớp đúng khung đầu của ảnh cảnh. Trả undefined khi món
 * không có hình học hoặc ảnh cảnh không có neo đầu. Kính (slot glasses)
 * chỉ theo khi ảnh cảnh mở mắt — caller tự lọc theo `eyesOpen`.
 */
export function headOverlayFor(itemId: string, sceneId: string): HeadOverlay | undefined {
  const anchor = HEAD_ANCHORS[sceneId];
  const g = HEAD_ITEM_GEOMETRY[itemId];
  if (!anchor || !g) return undefined;
  const imgW = anchor.width * (640 / STANDING_HEAD.width);
  const relW = g.w / STANDING_HEAD.width;
  const relTop = (g.y - STANDING_HEAD.top) / STANDING_HEAD.width;
  const relCx = (g.x + g.w / 2 - STANDING_HEAD.cx) / STANDING_HEAD.width;
  const hatLeft = anchor.cx + relCx * anchor.width - (relW * anchor.width) / 2;
  const hatTop = anchor.top + relTop * anchor.width;
  return {
    leftPct: (hatLeft - (g.x / 640) * imgW) * 100,
    topPct: (hatTop - (g.y / 640) * imgW) * 100,
    widthPct: imgW * 100,
  };
}
