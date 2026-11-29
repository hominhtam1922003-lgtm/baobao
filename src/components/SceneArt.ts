import { sceneUrl, type JourneyPlace } from '../data/journey';
import { escapeHtml } from '../utils/html';

/**
 * Khung ảnh cảnh 3D của một địa điểm hành trình.
 *
 * Luật trình bày (user chốt): CHỈ dùng file cảnh riêng /scenes/<slug>.webp.
 * Điểm chưa có file → thẻ placeholder trang trí (gradient theo chặng +
 * 📍 + tên địa điểm) nằm sẵn dưới ảnh; khi ảnh tải lỗi, wireSceneArt() sẽ
 * gắn class .is-missing để ẩn <img> và lộ placeholder. TUYỆT ĐỐI không
 * crop ảnh bản đồ lớn làm ảnh cảnh.
 */
export function sceneArtHtml(
  place: JourneyPlace,
  legIndex: number,
  opts: { alt?: string; mini?: boolean; pop?: boolean } = {},
): string {
  const cls = [
    'scene-art',
    `scene-art--leg${legIndex % 8}`,
    opts.mini ? 'scene-art--mini' : '',
    opts.pop ? 'scene-art--pop' : '',
  ]
    .filter(Boolean)
    .join(' ');
  return `<span class="${cls}">
    <span class="scene-art-ph" aria-hidden="true"><span class="scene-art-pin">📍</span><span class="scene-art-name">${escapeHtml(place.name)}</span></span>
    <img class="scene-art-img" data-scene-img src="${sceneUrl(place)}" alt="${escapeHtml(opts.alt ?? '')}" loading="lazy" />
  </span>`;
}

/**
 * Gắn lắng nghe lỗi tải ảnh cảnh trong phạm vi scope: ảnh nào 404 (chưa có
 * file) thì ẩn đi để hiện placeholder. Trả về hàm gỡ lắng nghe.
 */
export function wireSceneArt(scope: ParentNode & EventTarget): () => void {
  const markMissing = (img: HTMLImageElement) => {
    img.closest('.scene-art')?.classList.add('is-missing');
  };
  const onError = (e: Event) => {
    const t = e.target;
    if (t instanceof HTMLImageElement && t.hasAttribute('data-scene-img')) markMissing(t);
  };
  scope.addEventListener('error', onError, true);
  // Ảnh lỗi có thể đã "chết" trước khi gắn listener (cache 404) — quét lại.
  scope.querySelectorAll<HTMLImageElement>('img[data-scene-img]').forEach((img) => {
    if (img.complete && img.naturalWidth === 0) markMissing(img);
  });
  return () => scope.removeEventListener('error', onError, true);
}
