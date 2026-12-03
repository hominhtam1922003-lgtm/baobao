import {
  getSyncState,
  onSyncState,
  type SyncState,
} from '../services/cloudSync';
import type {
  LearnerGoal,
  LearnerLevel,
  SettingsRecord,
} from '../services/db';
import { refreshMyPublicProfile } from '../services/friends';
import {
  GOAL_OPTIONS,
  LEVEL_OPTIONS,
  TRACK_LABELS,
  deriveTrack,
  shouldShowOnboarding,
} from '../services/onboarding';
import { ensureSettings, saveSettings } from '../services/srsEngine';
import { escapeHtml } from '../utils/html';
import { drawChibiCharacter, drawPetBao } from '../world2d/characterRenderer';
import {
  loadSavedChibiAvatar,
  markCharacterCreated,
  presetAvatarForGender,
  saveChibiAvatar,
  type AvatarGender,
  type ChibiAvatarConfig,
} from '../world2d/types';

/**
 * Popup GIỚI THIỆU BẢN THÂN sau khi đăng nhập (user chốt 01/12/2026):
 * hiện 1 lần cho mỗi tài khoản — ngay khi trạng thái tài khoản thành
 * 'ready' mà settings chưa có onboarding. Người học đặt tên luôn tại
 * đây (khỏi vào Hồ sơ), chọn trình độ + mục tiêu học → hệ thống suy
 * ra TẦNG GIÁO TRÌNH (xem services/onboarding.ts) và lưu vào
 * settings — settings đi theo sao lưu + đồng bộ mây như mọi cài đặt
 * khác, nên điền 1 máy là mọi máy theo.
 *
 * - Modal CỨNG kiểu cổng chào: không nút đóng, không bấm ra ngoài,
 *   không Esc. Nhưng mọi lựa chọn đều có mặc định hợp lý + tên được
 *   điền sẵn (tên Google nếu có) → 1 chạm "Bắt đầu học" là xong.
 * - Khách (signed-out) KHÔNG bao giờ thấy popup này.
 * - z-index 70: nằm DƯỚI cổng chào (80) và màn hình mã OTP (90) —
 *   đang xác minh email thì OTP phủ lên trên, xong mới tới popup này.
 *
 * Cờ QA: localStorage 'baobao-force-onboarding' = '1' ép mở popup 1
 * lần bất kể trạng thái đăng nhập — chỉ để cổng kiểm Playwright chụp
 * được popup (môi trường kiểm không có tài khoản thật). Cờ tự xoá
 * ngay khi popup mở; điền xong cũng chỉ lưu lựa chọn của chính máy đó.
 */
const FORCE_KEY = 'baobao-force-onboarding';

let obEl: HTMLElement | null = null;
/** Popup đang mở là do cờ QA ép mở — khi đó sự kiện signed-out về
 *  trễ của Firebase KHÔNG đóng popup (môi trường kiểm không có tài
 *  khoản thật, trạng thái đăng nhập luôn là signed-out). User thật
 *  không bao giờ có cờ này nên luật "đăng xuất thì đóng popup" với
 *  họ vẫn nguyên vẹn. */
let forcedOpen = false;

function closeOnboarding(): void {
  obEl?.remove();
  obEl = null;
  forcedOpen = false;
}

function openOnboarding(opts: {
  settings: SettingsRecord;
  displayName: string | null;
}): void {
  if (obEl) return;
  const { settings } = opts;
  const prefill =
    opts.displayName?.trim() ||
    (settings.learnerName && settings.learnerName !== 'Bạn mới'
      ? settings.learnerName
      : '');
  let level: LearnerLevel = 'chua-biet';
  let goal: LearnerGoal = 'giao-tiep';
  let avatarDraft: ChibiAvatarConfig = loadSavedChibiAvatar();
  let previewRaf: number | null = null;

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.style.zIndex = '70';
  backdrop.style.height = '100dvh';
  backdrop.innerHTML = `
    <div class="modal-card" role="dialog" aria-modal="true" aria-label="Giới thiệu bản thân" style="width:min(460px, calc(100vw - 32px));max-width:calc(100vw - 32px);max-height:92dvh;overflow-y:auto;">
      <div style="text-align:center;">
        <canvas data-ob-avatar width="160" height="126" style="width:160px;height:126px;display:block;margin:0 auto 6px;"></canvas>
        <h2 style="margin:0 0 4px;">Chào mừng đến với Yubao World!</h2>
        <p style="margin:0 0 12px;font-size:13.5px;color:var(--ink-muted);">Chọn nhân vật <strong>Nam</strong> hoặc <strong>Nữ</strong>, đặt tên và chọn lộ trình học tiếng Trung của bạn.</p>
      </div>

      <div style="font-size:14px;font-weight:800;margin-bottom:6px;">Chọn nhân vật của bạn</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:14px;" role="group" aria-label="Chọn nhân vật Nam hoặc Nữ">
        <button type="button" class="btn btn-soft" data-ob-gender="male" aria-pressed="false" style="justify-content:center;">Nhân vật Nam</button>
        <button type="button" class="btn btn-soft" data-ob-gender="female" aria-pressed="false" style="justify-content:center;">Nhân vật Nữ</button>
      </div>

      <label for="ob-name" style="display:block;font-size:14px;font-weight:800;margin-bottom:6px;">Tên của bạn</label>
      <input type="text" id="ob-name" data-ob-name value="${escapeHtml(prefill)}" placeholder="Bạn tên là gì?" aria-label="Tên của bạn" autocomplete="name" maxlength="40" style="width:100%;font-size:16px;font-weight:700;border:1.5px solid var(--border);border-radius:12px;padding:10px 12px;background:var(--bg);margin-bottom:16px;" />

      <div style="font-size:14px;font-weight:800;margin-bottom:6px;">Trình độ hiện tại của bạn</div>
      <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:16px;" role="group" aria-label="Trình độ hiện tại">
        ${LEVEL_OPTIONS.map(
          (o) => `
          <button type="button" class="btn btn-soft" data-ob-level="${o.id}" aria-pressed="false" style="width:100%;justify-content:flex-start;text-align:left;">
            <span style="display:flex;flex-direction:column;line-height:1.25;">
              <span>${escapeHtml(o.label)}</span>
              <span data-ob-hint style="font-size:12px;font-weight:600;color:var(--ink-muted);">${escapeHtml(o.hint)}</span>
            </span>
          </button>`
        ).join('')}
      </div>

      <div style="font-size:14px;font-weight:800;margin-bottom:6px;">Bạn muốn học gì?</div>
      <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:12px;" role="group" aria-label="Mục tiêu học">
        ${GOAL_OPTIONS.map(
          (o) => `
          <button type="button" class="btn btn-soft" data-ob-goal="${o.id}" aria-pressed="false" style="width:100%;justify-content:flex-start;text-align:left;">
            <span style="display:flex;flex-direction:column;line-height:1.25;">
              <span>${escapeHtml(o.label)}</span>
              <span data-ob-hint style="font-size:12px;font-weight:600;color:var(--ink-muted);">${escapeHtml(o.hint)}</span>
            </span>
          </button>`
        ).join('')}
      </div>

      <p data-ob-track-hint style="margin:0 0 12px;font-size:13.5px;font-weight:700;color:var(--read-ink);"></p>
      <div data-ob-msg style="font-size:13px;font-weight:700;margin-bottom:8px;min-height:18px;color:var(--comm-ink);"></div>
      <button type="button" class="btn btn-comm" data-ob-start style="width:100%;">Bắt đầu học 🚀</button>
    </div>`;
  document.body.appendChild(backdrop);
  obEl = backdrop;

  const obCanvas = backdrop.querySelector('[data-ob-avatar]') as HTMLCanvasElement | null;
  const obCtx = obCanvas?.getContext('2d') ?? null;
  const animateObAvatar = (ts: number) => {
    if (!backdrop.isConnected) return;
    if (obCtx && obCanvas) {
      obCtx.clearRect(0, 0, obCanvas.width, obCanvas.height);
      const t = ts / 1000;
      drawChibiCharacter(obCtx, avatarDraft, 66, 114, { dir: 'down', pose: 'walk', walking: false, time: t, scale: 1.15 });
      drawPetBao(obCtx, 118, 116, { dir: 'down', species: avatarDraft.petSpecies, skin: avatarDraft.petSkin, walking: false, time: t, scale: 0.95 });
    }
    previewRaf = requestAnimationFrame(animateObAvatar);
  };
  previewRaf = requestAnimationFrame(animateObAvatar);

  const hint = backdrop.querySelector('[data-ob-track-hint]') as HTMLElement | null;
  const paintSelection = () => {
    // Nút đang chọn có nền vàng (btn-review): dòng gợi ý phải dùng
    // mực đậm — màu muted trên nền vàng chỉ đạt 3.47:1, axe bắt lỗi
    // color-contrast (đã đo thật ở cổng QA).
    const paintBtn = (b: HTMLElement, on: boolean) => {
      b.setAttribute('aria-pressed', String(on));
      b.className = `btn ${on ? 'btn-review' : 'btn-soft'}`;
      const hintEl = b.querySelector('[data-ob-hint]') as HTMLElement | null;
      if (hintEl) hintEl.style.color = on ? 'var(--ink)' : 'var(--ink-muted)';
    };
    backdrop.querySelectorAll<HTMLElement>('[data-ob-gender]').forEach((b) => {
      paintBtn(b, b.dataset.obGender === avatarDraft.gender);
    });
    backdrop.querySelectorAll<HTMLElement>('[data-ob-level]').forEach((b) => {
      paintBtn(b, b.dataset.obLevel === level);
    });
    backdrop.querySelectorAll<HTMLElement>('[data-ob-goal]').forEach((b) => {
      paintBtn(b, b.dataset.obGoal === goal);
    });
    if (hint) {
      hint.textContent = `📚 Giáo trình dành cho bạn: ${TRACK_LABELS[deriveTrack(level, goal)]}`;
    }
  };
  backdrop.querySelectorAll<HTMLElement>('[data-ob-gender]').forEach((b) => {
    b.addEventListener('click', () => {
      const g = (b.dataset.obGender as AvatarGender) ?? 'female';
      avatarDraft = presetAvatarForGender(g);
      paintSelection();
    });
  });
  backdrop.querySelectorAll<HTMLElement>('[data-ob-level]').forEach((b) => {
    b.addEventListener('click', () => {
      level = b.dataset.obLevel as LearnerLevel;
      paintSelection();
    });
  });
  backdrop.querySelectorAll<HTMLElement>('[data-ob-goal]').forEach((b) => {
    b.addEventListener('click', () => {
      goal = b.dataset.obGoal as LearnerGoal;
      paintSelection();
    });
  });
  paintSelection();

  const startBtn = backdrop.querySelector('[data-ob-start]') as HTMLButtonElement | null;
  startBtn?.addEventListener('click', async () => {
    const nameInput = backdrop.querySelector('[data-ob-name]') as HTMLInputElement | null;
    const name = nameInput?.value.trim() || prefill || 'Bạn mới';
    const track = deriveTrack(level, goal);
    if (startBtn) startBtn.disabled = true;
    try {
      saveChibiAvatar(avatarDraft);
      markCharacterCreated();
      await saveSettings({
        learnerName: name,
        track,
        onboarding: {
          name,
          level,
          goal,
          track,
          doneAt: new Date().toISOString(),
        },
      });
      if (previewRaf !== null) cancelAnimationFrame(previewRaf);
      // Tên mới lên hồ sơ công khai Bạn bè (no-op nếu chưa đăng nhập).
      void refreshMyPublicProfile().catch(() => {});
      // Báo các màn đang mở nạp lại dữ liệu (tên + tầng giáo trình).
      try {
        window.dispatchEvent(new Event('baobao-account-changed'));
      } catch {
        // môi trường không có window thì bỏ qua
      }
      closeOnboarding();
    } catch {
      const msg = backdrop.querySelector('[data-ob-msg]') as HTMLElement | null;
      if (msg) msg.textContent = 'Chưa lưu được — kiểm tra lại rồi bấm Bắt đầu học nhé.';
      if (startBtn) startBtn.disabled = false;
    }
  });

  setTimeout(() => {
    (backdrop.querySelector('[data-ob-name]') as HTMLInputElement | null)?.focus();
  }, 50);
}

async function maybeOpen(state: SyncState): Promise<void> {
  if (obEl) return;
  let forced = false;
  if (import.meta.env.DEV) {
    try {
      forced = localStorage.getItem(FORCE_KEY) === '1';
    } catch {
      forced = false;
    }
  }
  if (!forced && state.kind !== 'ready') return;
  const settings = await ensureSettings().catch(() => null);
  if (!settings || obEl) return;
  if (!forced && !shouldShowOnboarding(state, settings)) return;
  if (forced) {
    try {
      localStorage.removeItem(FORCE_KEY);
    } catch {
      // bỏ qua
    }
    forcedOpen = true;
  }
  openOnboarding({
    settings,
    displayName: state.kind === 'ready' ? state.user.displayName : null,
  });
}

export function initOnboardingGate(): void {
  // onSyncState gọi ngay 1 lần với trạng thái hiện tại rồi theo dõi
  // tiếp — 'ready' tới (đăng nhập xong / đồng bộ xong) là xét mở.
  onSyncState((s) => {
    if (s.kind === 'signed-out' && !forcedOpen) closeOnboarding();
    void maybeOpen(s);
  });
  void maybeOpen(getSyncState());
}
