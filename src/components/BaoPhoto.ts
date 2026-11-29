import { escapeHtml } from '../utils/html';

const base = import.meta.env.BASE_URL;

interface BaoFrame {
  img: string;
  line: string;
}

/**
 * Bộ khung hình Bao đất nặn khi người học chạm hoặc vuốt: ảnh chính (Set Tết
 * vẫy tay, chắp tay chào) rồi các biểu cảm đất nặn đã có trong ứng dụng.
 * Câu thoại chỉ nói đúng điều ảnh thật thể hiện.
 */
const FRAMES: BaoFrame[] = [
  { img: 'bao/bao-tet.webp', line: 'Chào bạn! Cùng Bao đi khắp Trung Quốc nhé!' },
  { img: 'bao/bao-chao.webp', line: 'Rất vui được gặp bạn! Hôm nay mình học thật vui nhé!' },
  { img: 'bao/face-laugh.webp', line: 'Học tiếng Trung vui quá đi! Cười một cái lấy sức nào!' },
  { img: 'bao/face-wink.webp', line: 'Nháy mắt cổ vũ bạn nè — cố lên, bạn làm được!' },
  { img: 'bao/face-happy.webp', line: 'Bạn học giỏi lắm! Cứ thế phát huy nhé!' },
  { img: 'bao/face-surprised.webp', line: 'Ồ! Từ mới hôm nay hay ghê, thử khám phá xem!' },
  { img: 'bao/face-sad.webp', line: 'Hơi buồn một chút thôi… ôm Bao một cái rồi mình học tiếp nhé!' },
  { img: 'bao/face-sleepy.webp', line: 'Buồn ngủ rồi… nghỉ ngơi cho khoẻ, mai mình học tiếp nhé!' },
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
 * Bao tương tác dùng bộ ảnh Bao đất nặn: chạm hoặc vuốt để đổi biểu cảm;
 * nút nhảy dùng ảnh thật và chuyển động CSS, không dựng model khối.
 */
export function renderBaoPhoto(opts: { size?: number } = {}): string {
  const size = opts.size ?? 150;
  return `
    <div class="bao-photo" data-bao-photo-wrap style="width:${size + 56}px;max-width:100%;">
      <div class="bao-photo-bubble" data-bao-line>${escapeHtml(FRAMES[0].line)}</div>
      <button type="button" class="bao-photo-btn" data-bao-photo aria-label="Chạm vào Bao để chơi cùng">
        <img class="bao-photo-img" data-bao-img src="${base}${FRAMES[0].img}" alt="Bao gấu trúc đang vẫy tay" draggable="false" style="width:${size}px;" />
      </button>
      <div class="bao-photo-actions" aria-label="Chơi cùng Bao">
        <button type="button" class="bao-photo-action" data-bao-photo-action="pet">♡ Vuốt ve</button>
        <button type="button" class="bao-photo-action" data-bao-photo-action="dance">♬ Nhảy nào</button>
      </div>
      <div class="bao-photo-hint">Chạm hoặc vuốt Bao để đổi biểu cảm ✨</div>
    </div>
  `;
}

export function wireBaoPhoto(
  scope: ParentNode,
  opts: { reducedMotion?: boolean; onTap?: () => void } = {},
): () => void {
  const btn = scope.querySelector<HTMLButtonElement>('[data-bao-photo]');
  if (!btn) return () => undefined;
  preloadFrames();
  const img = scope.querySelector('[data-bao-img]') as HTMLImageElement | null;
  const line = scope.querySelector<HTMLElement>('[data-bao-line]');
  const host = scope.querySelector<HTMLElement>('[data-bao-photo-wrap]');
  const actionButtons = Array.from(scope.querySelectorAll<HTMLButtonElement>('[data-bao-photo-action]'));
  let idx = 0;
  let pointerStart: { id: number; x: number } | null = null;
  let suppressClick = false;
  let danceTimer = 0;

  const setFrame = (next: number, bounce = true): void => {
    idx = (next + FRAMES.length) % FRAMES.length;
    const frame = FRAMES[idx];
    if (img) {
      img.src = `${base}${frame.img}`;
      img.alt = `Bao gấu trúc — ${frame.line}`;
    }
    if (line) line.textContent = frame.line;
    if (bounce && !opts.reducedMotion) {
      btn.classList.remove('is-bouncing');
      void btn.offsetWidth;
      btn.classList.add('is-bouncing');
    }
    opts.onTap?.();
  };

  const onPhotoClick = (): void => {
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    setFrame(idx + 1);
  };
  const onPointerDown = (event: PointerEvent): void => {
    if (!event.isPrimary) return;
    pointerStart = { id: event.pointerId, x: event.clientX };
    btn.setPointerCapture(event.pointerId);
  };
  const onPointerUp = (event: PointerEvent): void => {
    if (!pointerStart || pointerStart.id !== event.pointerId) return;
    const delta = event.clientX - pointerStart.x;
    pointerStart = null;
    if (Math.abs(delta) < 28) return;
    suppressClick = true;
    window.setTimeout(() => { suppressClick = false; }, 0);
    setFrame(idx + (delta < 0 ? 1 : -1));
  };
  const onPointerCancel = (): void => { pointerStart = null; };
  const onActionClick = (event: Event): void => {
    const action = (event.currentTarget as HTMLElement).dataset.baoPhotoAction;
    if (action === 'dance') {
      setFrame(idx, false);
      if (host && !opts.reducedMotion) {
        host.classList.remove('is-dancing');
        void host.offsetWidth;
        host.classList.add('is-dancing');
        window.clearTimeout(danceTimer);
        danceTimer = window.setTimeout(() => host.classList.remove('is-dancing'), 1500);
      }
      if (line) line.textContent = 'Bao đang nhảy cùng bạn ♬';
      return;
    }
    setFrame(idx + 1);
  };

  btn.addEventListener('click', onPhotoClick);
  btn.addEventListener('pointerdown', onPointerDown);
  btn.addEventListener('pointerup', onPointerUp);
  btn.addEventListener('pointercancel', onPointerCancel);
  actionButtons.forEach((button) => button.addEventListener('click', onActionClick));

  return () => {
    window.clearTimeout(danceTimer);
    btn.removeEventListener('click', onPhotoClick);
    btn.removeEventListener('pointerdown', onPointerDown);
    btn.removeEventListener('pointerup', onPointerUp);
    btn.removeEventListener('pointercancel', onPointerCancel);
    actionButtons.forEach((button) => button.removeEventListener('click', onActionClick));
  };
}
