import type { BaoWardrobe, WardrobeSlot } from '../services/db';
import { getShopItem } from '../services/shopCatalog';
import { itemArtFor, itemLayerFor } from '../services/itemArt';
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
  let mainSlot: WardrobeSlot | undefined;
  if (focusId) {
    const art = itemArtFor(focusId);
    if (art) {
      main = art;
      mainSlot = getShopItem(focusId)?.slot;
    }
  }
  if (!main) {
    for (const slot of SLOT_PRIORITY) {
      const id = wardrobe[slot];
      if (!id || id === 'none') continue;
      const art = itemArtFor(id);
      if (art) {
        main = art;
        mainSlot = slot;
        break;
      }
    }
  }
  if (!main) main = 'bao/bao-goc.webp';
  void mainSlot;
  // Không dùng ảnh cảnh làm phông sau một ảnh Bao khác: mỗi ảnh cảnh đã có Bao
  // ở trong đó, chồng lên sẽ thành hai Bao. Sân khấu chỉ có MỘT ảnh chính:
  // có nhà/xe/nền thì Bao "vào" cảnh đó, chưa có cảnh thì hiện bộ đồ đang mặc.
  return { backdrop: undefined, main, applied };
}

/**
 * Sân khấu của Bao theo tủ đồ. Ba chế độ:
 * 1. Có nhà/xe/nền đã trang bị → hiện ảnh cảnh (Bao ở trong cảnh).
 * 2. Có món mặc được đã có LỚP trong suốt → xếp chồng từng lớp lên Bao gốc:
 *    mặc/gỡ/đổi món nào là Bao đổi đúng món đó, các món khác giữ nguyên.
 * 3. Chưa có lớp → ảnh Bao mặc sẵn như trước (tương thích ngược).
 */
export function renderBaoStage(
  wardrobe: BaoWardrobe,
  opts?: { height?: number; chips?: boolean; focusId?: string; moodSrc?: string },
): string {
  const base = import.meta.env.BASE_URL;
  const height = opts?.height ?? 240;
  const { backdrop, main, applied } = baoStageLayers(wardrobe, opts?.focusId);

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
  if (opts?.focusId) {
    const fSlot = getShopItem(opts.focusId)?.slot;
    const fArt = itemArtFor(opts.focusId);
    if (fArt && fSlot && SCENE_SLOTS.includes(fSlot)) sceneSrc = fArt;
  }

  const layerSrcs: string[] = [];
  for (const slot of LAYER_ORDER) {
    const id = wardrobe[slot];
    if (!id || id === 'none') continue;
    const layer = itemLayerFor(id);
    if (layer) layerSrcs.push(layer);
  }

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

  let center: string;
  if (!sceneSrc && layerSrcs.length > 0) {
    const layers = layerSrcs
      .map(
        (src) =>
          `<img src="${base}${src}" alt="" loading="lazy" style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;" />`,
      )
      .join('');
    center = `<div style="position:relative;height:${height - 18}px;aspect-ratio:1/1;filter:drop-shadow(0 10px 14px rgba(90,60,20,.28));">
      <img src="${base}bao/bao-goc.webp" alt="Gấu trúc Bao" loading="lazy" style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;" />
      ${layers}
    </div>`;
  } else {
    const mainSrc = main === 'bao/bao-goc.webp' && opts?.moodSrc ? opts.moodSrc : main;
    center = `<img src="${base}${sceneSrc ?? mainSrc}" alt="Gấu trúc Bao" loading="lazy" style="height:${height - 18}px;max-width:92%;object-fit:contain;filter:drop-shadow(0 10px 14px rgba(90,60,20,.28));" />`;
  }

  return `<div class="bao-stage" style="position:relative;width:100%;border-radius:20px;overflow:hidden;border:2px solid var(--border);min-height:${height}px;background:${
    backdrop
      ? `center/cover no-repeat url('${base}${backdrop}')`
      : 'linear-gradient(160deg,#FFF3D6 0%,#D9F6EF 100%)'
  };display:flex;align-items:flex-end;justify-content:center;">
    ${center}
    ${ribbon}
    ${chips}
  </div>`;
}
