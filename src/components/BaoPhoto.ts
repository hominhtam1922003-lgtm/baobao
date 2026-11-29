import { escapeHtml } from '../utils/html';

const base = import.meta.env.BASE_URL;

interface BaoFrame {
  img: string;
  line: string;
}

/**
 * Chuỗi khung hình Bao 3D khi người học chạm vào: ảnh chính (Set Tết vẫy tay,
 * chắp tay chào) rồi tới các biểu cảm cắt từ bảng 6 biểu cảm đã duyệt.
 * Câu thoại chỉ nói đúng điều ảnh thật thể hiện.
 */
const FRAMES: BaoFrame[] = [
  { img: 'bao/bao-tet.webp', line: 'Chào bạn! Mình là Bao — cùng mình đi khắp Trung Quốc và học tiếng Trung nhé!' },
  { img: 'bao/bao-chao.webp', line: 'Rất vui được gặp bạn! Hôm nay mình học thật vui nhé!' },
  { img: 'bao/face-laugh.webp', line: 'Học tiếng Trung vui quá đi! Cười một cái lấy sức nào!' },
  { img: 'bao/face-wink.webp', line: 'Nháy mắt cổ vũ bạn nè — cố lên, bạn làm được!' },
  { img: 'bao/face-happy.webp', line: 'Bạn học giỏi lắm! Cứ thế phát huy nhé!' },
  { img: 'bao/face-surprised.webp', line: 'Ồ! Từ mới hôm nay hay ghê, thử khám phá xem!' },
  { img: 'bao/face-sad.webp', line: 'Bài khó một chút thôi, mình cùng gỡ từng bước nhé.' },
  { img: 'bao/face-sleepy.webp', line: 'Buồn ngủ rồi à? Nghỉ một chút, mai mình học tiếp nhé!' },
];

let preloaded = false;
function preloadFrames(): void {
  if (preloaded) return;
  preloaded = true;
  for (const frame of FRAMES) {
    const img = new Image();
    img.src = `${base}${frame.img}`;
  }
}

/**
 * Bao 3D tương tác: bong bóng thoại ở trên + ảnh Bao ở dưới.
 * Chạm vào Bao → ảnh nảy, đổi biểu cảm và luân phiên câu thoại (wireBaoPhoto).
 */
export function renderBaoPhoto(opts: { size?: number } = {}): string {
  const size = opts.size ?? 150;
  return `
    <div class="bao-photo" style="width:${size + 56}px;max-width:100%;">
      <div class="bao-photo-bubble" data-bao-line>${escapeHtml(FRAMES[0].line)}</div>
      <button type="button" class="bao-photo-btn" data-bao-photo aria-label="Chạm vào Bao để chơi cùng">
        <img class="bao-photo-img" data-bao-img src="${base}${FRAMES[0].img}" alt="Gấu trúc Bao 3D" draggable="false" style="width:${size}px;" />
      </button>
      <div class="bao-photo-hint">Chạm vào Bao nhé! 💕</div>
    </div>
  `;
}

export function wireBaoPhoto(
  scope: ParentNode,
  opts: { reducedMotion?: boolean; onTap?: () => void } = {},
): void {
  const btn = scope.querySelector('[data-bao-photo]');
  if (!btn) return;
  preloadFrames();
  const img = scope.querySelector('[data-bao-img]') as HTMLImageElement | null;
  const line = scope.querySelector('[data-bao-line]');
  let idx = 0;
  btn.addEventListener('click', () => {
    idx = (idx + 1) % FRAMES.length;
    if (img) img.src = `${base}${FRAMES[idx].img}`;
    if (line) line.textContent = FRAMES[idx].line;
    if (!opts.reducedMotion) {
      btn.classList.remove('is-bouncing');
      void (btn as HTMLElement).offsetWidth;
      btn.classList.add('is-bouncing');
    }
    opts.onTap?.();
  });
}
