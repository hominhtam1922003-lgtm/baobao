import type { BaoWardrobe, WardrobeSlot } from '../services/db';
import { getShopItem } from '../services/shopCatalog';
import { itemArtFor } from '../services/itemArt';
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
const SCENE_SLOTS: WardrobeSlot[] = ['xe', 'nha', 'bg'];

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
 * Sân khấu của Bao theo tủ đồ: ảnh chính là món nổi bật nhất đang mặc/đang dùng
 * (ưu tiên món đang mặc thử), phông sau là nhà/khung nền, chip ghi mọi món đang áp.
 * Đây là nơi đồ mua trong Tiệm "sống" — ở Tiệm (mặc thử), Hồ sơ và hero Bản đồ.
 */
export function renderBaoStage(
  wardrobe: BaoWardrobe,
  opts?: { height?: number; chips?: boolean; focusId?: string; moodSrc?: string },
): string {
  const base = import.meta.env.BASE_URL;
  const height = opts?.height ?? 240;
  const { backdrop, main, applied } = baoStageLayers(wardrobe, opts?.focusId);
  const mainSrc = main === 'bao/bao-goc.webp' && opts?.moodSrc ? opts.moodSrc : main;
  const focusNoArt =
    opts?.focusId && !itemArtFor(opts.focusId) ? getShopItem(opts.focusId)?.nameVi : undefined;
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
  return `<div class="bao-stage" style="position:relative;width:100%;border-radius:20px;overflow:hidden;border:2px solid var(--border);min-height:${height}px;background:${
    backdrop
      ? `center/cover no-repeat url('${base}${backdrop}')`
      : 'linear-gradient(160deg,#FFF3D6 0%,#D9F6EF 100%)'
  };display:flex;align-items:flex-end;justify-content:center;">
    <img src="${base}${mainSrc}" alt="Gấu trúc Bao" loading="lazy" style="height:${height - 18}px;max-width:92%;object-fit:contain;filter:drop-shadow(0 10px 14px rgba(90,60,20,.28));" />
    ${ribbon}
    ${chips}
  </div>`;
}
