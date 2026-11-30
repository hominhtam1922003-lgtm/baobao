import type { BaoWardrobe, WardrobeSlot } from '../services/db';
import { getShopItem } from '../services/shopCatalog';
import { itemArtFor, itemLayerFor, isEmptyBg } from '../services/itemArt';
import { HEAD_ANCHORS, headOverlayFor } from '../services/headAnchors';
import { escapeHtml } from '../utils/html';

export interface BaoStageLayers {
  /** Ảnh phông phía sau: nhà hoặc khung nền (chỉ dùng khi ảnh chính không phải cảnh). */
  backdrop?: string;
  /** Ảnh chính giữa sân khấu. */
  main: string;
  /** Mọi món đang áp dụng (để hiện chip tên). */
  applied: { id: string; name: string; slot: WardrobeSlot }[];
}

const SLOT_PRIORITY: WardrobeSlot[] = ['nha', 'xe', 'bg', 'outfit', 'hat', 'glasses', 'prop', 'shoes'];
/** Thứ tự xếp lớp trong suốt lên Bao gốc: giày dưới cùng, mũ trên cùng. */
const LAYER_ORDER: WardrobeSlot[] = ['shoes', 'outfit', 'prop', 'glasses', 'hat'];
const SCENE_SLOTS: WardrobeSlot[] = ['nha', 'xe', 'bg'];

export function baoStageLayers(wardrobe: BaoWardrobe, focusId?: string): BaoStageLayers {
  const applied: BaoStageLayers['applied'] = [];
  for (const slot of SLOT_PRIORITY) {
    const id = wardrobe[slot];
    if (id && id !== 'none') {
      const item = getShopItem(id);
      if (item) applied.push({ id, name: item.nameVi, slot });
    }
  }
  let main: string | undefined;
  if (focusId) {
    const art = itemArtFor(focusId);
    if (art) main = art;
  }
  if (!main) {
    for (const slot of SLOT_PRIORITY) {
      const id = wardrobe[slot];
      if (!id || id === 'none') continue;
      const art = itemArtFor(id);
      if (art) {
        main = art;
        break;
      }
    }
  }
  if (!main) main = 'bao/bao-clay.webp';
  return { backdrop: undefined, main, applied };
}

/**
 * Sân khấu của Bao theo tủ đồ. Luật ghép (chốt sau khi user bắt lỗi
 * "phụ kiện không tương tác được với nhau" 30/11):
 * 1. Đang xem thử chính món cảnh (nhà/xe/nền) → hiện ảnh cảnh đó một mình.
 * 2. Có BẤT KỲ món mặc được nào đã có lớp → XẾP LỚP lên Bao gốc; cảnh
 *    KHÔNG được nuốt phụ kiện. Nền thuộc nhóm cảnh trống (không có Bao
 *    vẽ sẵn trong ảnh) thì làm phông sau lưng Bao.
 * 3. Không có lớp nào mà có cảnh → hiện ảnh cảnh (Bao ở trong cảnh).
 * 4. Còn lại → ảnh Bao mặc sẵn / ảnh mặt theo tâm trạng như trước.
 */
export function renderBaoStage(
  wardrobe: BaoWardrobe,
  opts?: { height?: number; chips?: boolean; focusId?: string; moodSrc?: string; mood?: string },
): string {
  const base = import.meta.env.BASE_URL;
  const height = opts?.height ?? 240;
  const { main, applied } = baoStageLayers(wardrobe, opts?.focusId);

  const focusItem = opts?.focusId ? getShopItem(opts.focusId) : undefined;
  const focusIsScene = !!focusItem && SCENE_SLOTS.includes(focusItem.slot);
  const focusArt = opts?.focusId ? itemArtFor(opts.focusId) : undefined;

  const layerSrcs: string[] = [];
  for (const slot of LAYER_ORDER) {
    const id = wardrobe[slot];
    if (!id || id === 'none') continue;
    const layer = itemLayerFor(id);
    if (layer) layerSrcs.push(layer);
  }

  let sceneSrc: string | undefined;
  for (const slot of SCENE_SLOTS) {
    const id = wardrobe[slot];
    if (!id || id === 'none') continue;
    const art = itemArtFor(id);
    if (art) {
      sceneSrc = art;
      break;
    }
  }

  const bgId = wardrobe.bg;
  const bgBackdrop =
    bgId && bgId !== 'none' && isEmptyBg(bgId) ? itemArtFor(bgId) : undefined;

  const focusNoArt =
    opts?.focusId && !itemArtFor(opts.focusId) && !itemLayerFor(opts.focusId)
      ? getShopItem(opts.focusId)?.nameVi
      : undefined;
  const ribbon = focusNoArt
    ? `<div style="position:absolute;top:10px;left:50%;transform:translateX(-50%);background:rgba(255,251,243,.95);border:1.5px dashed var(--review);color:var(--ink);border-radius:999px;padding:4px 12px;font-size:12px;font-weight:700;white-space:nowrap;">Đang thử: ${escapeHtml(focusNoArt)} · ảnh đang vẽ</div>`
    : '';
  const chips =
    opts?.chips === false || applied.length === 0
      ? ''
      : `<div style="position:absolute;left:10px;bottom:10px;display:flex;gap:6px;flex-wrap:wrap;max-width:92%;">${applied
          .map(
            (a) =>
              `<span class="chip" style="background:rgba(255,251,243,.94);font-size:11px;">${escapeHtml(a.name)}</span>`,
          )
          .join('')}</div>`;

  const singleImg = (src: string) =>
    `<img class="bao-stage-center" src="${base}${src}" alt="Gấu trúc Bao" loading="lazy" style="height:${height - 18}px;max-width:92%;object-fit:contain;filter:drop-shadow(0 10px 14px rgba(90,60,20,.28));" />`;

  // Ảnh cảnh xe cưỡi: mũ (và kính khi mắt mở) đang mặc THEO ĐƯỢC lên đầu
  // Bao trong ảnh cảnh nhờ neo đầu — xem services/headAnchors.ts.
  const sceneWithHeadItems = (sceneSrc: string, sceneId: string): string => {
    const overlays: string[] = [];
    const anchor = HEAD_ANCHORS[sceneId];
    const candidates: { id?: string; glasses?: boolean }[] = [
      { id: wardrobe.hat },
      { id: wardrobe.glasses, glasses: true },
    ];
    for (const c of candidates) {
      if (!c.id || c.id === 'none') continue;
      if (c.glasses && !anchor?.eyesOpen) continue;
      const layer = itemLayerFor(c.id);
      const geo = headOverlayFor(c.id, sceneId);
      if (!layer || !geo) continue;
      overlays.push(
        `<img src="${base}${layer}" alt="" loading="lazy" style="position:absolute;left:${geo.leftPct.toFixed(2)}%;top:${geo.topPct.toFixed(2)}%;width:${geo.widthPct.toFixed(2)}%;max-width:none;" />`,
      );
    }
    if (overlays.length === 0) return singleImg(sceneSrc);
    return `<div class="bao-stage-center" style="position:relative;height:${height - 18}px;aspect-ratio:1/1;max-width:92%;filter:drop-shadow(0 10px 14px rgba(90,60,20,.28));">
      <img src="${base}${sceneSrc}" alt="Gấu trúc Bao" loading="lazy" style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;" />
      ${overlays.join('')}
    </div>`;
  };

  let center: string;
  let containerBg = 'linear-gradient(160deg,#FFF3D6 0%,#D9F6EF 100%)';
  if (focusIsScene && focusArt) {
    center =
      focusItem?.slot === 'xe' && opts?.focusId
        ? sceneWithHeadItems(focusArt, opts.focusId)
        : singleImg(focusArt);
  } else if (layerSrcs.length > 0) {
    const layers = layerSrcs
      .map(
        (src) =>
          `<img src="${base}${src}" alt="" loading="lazy" style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;" />`,
      )
      .join('');
    center = `<div class="bao-stage-center" style="position:relative;height:${height - 18}px;aspect-ratio:1/1;filter:drop-shadow(0 10px 14px rgba(90,60,20,.28));">
      <img src="${base}bao/bao-base.webp" alt="Gấu trúc Bao" loading="lazy" style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;" />
      ${layers}
    </div>`;
    if (bgBackdrop) containerBg = `center/cover no-repeat url('${base}${bgBackdrop}')`;
  } else if (sceneSrc) {
    center = singleImg(sceneSrc);
  } else {
    const mainSrc = main === 'bao/bao-clay.webp' && opts?.moodSrc ? opts.moodSrc : main;
    center = singleImg(mainSrc);
  }

  return `<div class="bao-stage${opts?.mood ? ` mood-${opts.mood}` : ''}" style="position:relative;width:100%;border-radius:20px;overflow:hidden;border:2px solid var(--border);min-height:${height}px;background:${containerBg};display:flex;align-items:flex-end;justify-content:center;">
    ${center}
    ${ribbon}
    ${chips}
  </div>`;
}
