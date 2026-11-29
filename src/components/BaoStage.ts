import type { BaoWardrobe } from '../services/db';
import { getShopItem } from '../services/shopCatalog';
import { itemArtFor } from '../services/itemArt';
import { escapeHtml } from '../utils/html';

export interface BaoStageLayers {
  /** Ảnh nền: nhà đang dùng, nếu không có thì khung nền đang dùng. */
  backdrop?: string;
  /** Ảnh Bao chính: xe đang dùng (Bao đang đi xe), nếu không có thì bộ đồ đang mặc, cuối cùng là Bao gốc. */
  foreground: string;
  xeId?: string;
  nhaId?: string;
}

export function baoStageLayers(wardrobe: BaoWardrobe): BaoStageLayers {
  const xe = wardrobe.xe && wardrobe.xe !== 'none' ? wardrobe.xe : undefined;
  const nha = wardrobe.nha && wardrobe.nha !== 'none' ? wardrobe.nha : undefined;
  const bg = wardrobe.bg && wardrobe.bg !== 'none' ? wardrobe.bg : undefined;
  const outfit = wardrobe.outfit && wardrobe.outfit !== 'none' ? wardrobe.outfit : undefined;
  const backdrop = (nha ? itemArtFor(nha) : undefined) ?? (bg ? itemArtFor(bg) : undefined);
  const foreground =
    (xe ? itemArtFor(xe) : undefined) ?? (outfit ? itemArtFor(outfit) : undefined) ?? 'bao/bao-goc.webp';
  return { backdrop, foreground, xeId: xe, nhaId: nha };
}

/**
 * Sân khấu của Bao theo tủ đồ đang dùng: nhà/khung nền làm phông,
 * Bao hiện đúng bộ đồ hoặc đang đi chiếc xe đã chọn. Đây là nơi đồ
 * mua trong Tiệm "sống" — ở Tiệm (mặc thử), Hồ sơ và hero Bản đồ.
 */
export function renderBaoStage(
  wardrobe: BaoWardrobe,
  opts?: { height?: number; chips?: boolean },
): string {
  const base = import.meta.env.BASE_URL;
  const height = opts?.height ?? 240;
  const { backdrop, foreground, xeId, nhaId } = baoStageLayers(wardrobe);
  const names = [xeId, nhaId]
    .filter((id): id is string => Boolean(id))
    .map((id) => getShopItem(id)?.nameVi)
    .filter((n): n is string => Boolean(n));
  const chips =
    opts?.chips === false || names.length === 0
      ? ''
      : `<div style="position:absolute;left:10px;bottom:10px;display:flex;gap:6px;flex-wrap:wrap;max-width:92%;">${names
          .map(
            (n) =>
              `<span class="chip" style="background:rgba(255,251,243,.94);font-size:11px;">${escapeHtml(n)}</span>`,
          )
          .join('')}</div>`;
  return `<div class="bao-stage" style="position:relative;width:100%;border-radius:20px;overflow:hidden;border:2px solid var(--border);min-height:${height}px;background:${
    backdrop
      ? `center/cover no-repeat url('${base}${backdrop}')`
      : 'linear-gradient(160deg,#FFF3D6 0%,#D9F6EF 100%)'
  };display:flex;align-items:flex-end;justify-content:center;">
    <img src="${base}${foreground}" alt="Gấu trúc Bao" loading="lazy" style="height:${height - 18}px;max-width:92%;object-fit:contain;filter:drop-shadow(0 10px 14px rgba(90,60,20,.28));" />
    ${chips}
  </div>`;
}
