import { escapeHtml } from '../utils/html';
import { renderBaoSvg, type BaoMood } from './BaoMascot';

interface BaoFrame {
  mood: BaoMood;
  line: string;
}

/**
 * Bộ khung hình Bao 2D khi người học chạm hoặc vuốt: các biểu cảm của con
 * Bao 2D gốc (vẫy tay, cười, nghĩ...) kèm câu thoại khớp đúng biểu cảm.
 */
const FRAMES: BaoFrame[] = [
  { mood: 'wave', line: 'Chào bạn! Cùng Bao đi khắp Trung Quốc nhé!' },
  { mood: 'happy', line: 'Rất vui được gặp bạn! Hôm nay mình học thật vui nhé!' },
  { mood: 'celebrate', line: 'Học tiếng Trung vui quá đi! Cười một cái lấy sức nào!' },
  { mood: 'love', line: 'Cổ vũ bạn nè — cố lên, bạn làm được!' },
  { mood: 'happy', line: 'Bạn học giỏi lắm! Cứ thế phát huy nhé!' },
  { mood: 'think', line: 'Ồ! Từ mới hôm nay hay ghê, thử khám phá xem!' },
  { mood: 'think', line: 'Bài khó một chút thôi, mình cùng gỡ từng bước nhé.' },
  { mood: 'happy', line: 'Buồn ngủ rồi à? Nghỉ một chút, mai mình học tiếp nhé!' },
];

/**
 * Bao tương tác bản 2D gốc: chạm hoặc vuốt để đổi biểu cảm; nút nhảy dùng
 * chuyển động CSS trên chính hình Bao 2D, không dùng ảnh chụp/model khối.
 */
export function renderBaoPhoto(opts: { size?: number } = {}): string {
  const size = opts.size ?? 150;
  return `
    <div class="bao-photo" data-bao-photo-wrap data-bao-size="${size}" style="width:${size + 56}px;max-width:100%;">
      <div class="bao-photo-bubble" data-bao-line>${escapeHtml(FRAMES[0].line)}</div>
      <button type="button" class="bao-photo-btn" data-bao-photo aria-label="Chạm vào Bao để chơi cùng">
        <span class="bao-photo-img" data-bao-img style="width:${size}px;height:${size}px;aspect-ratio:auto;display:flex;align-items:center;justify-content:center;">${renderBaoSvg({ size, mood: FRAMES[0].mood })}</span>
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
  const imgHost = scope.querySelector<HTMLElement>('[data-bao-img]');
  const line = scope.querySelector<HTMLElement>('[data-bao-line]');
  const host = scope.querySelector<HTMLElement>('[data-bao-photo-wrap]');
  const size = Number(host?.dataset.baoSize ?? 150) || 150;
  const actionButtons = Array.from(scope.querySelectorAll<HTMLButtonElement>('[data-bao-photo-action]'));
  let idx = 0;
  let pointerStart: { id: number; x: number } | null = null;
  let suppressClick = false;
  let danceTimer = 0;

  const setFrame = (next: number, bounce = true): void => {
    idx = (next + FRAMES.length) % FRAMES.length;
    const frame = FRAMES[idx];
    if (imgHost) {
      imgHost.innerHTML = renderBaoSvg({ size, mood: frame.mood, label: `Bao gấu trúc — ${frame.line}` });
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
