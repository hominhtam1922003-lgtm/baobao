import type { BaoMood } from './BaoMascot';
import { renderBaoStage } from './BaoStage';
import type { BaoWardrobe } from '../services/db';
import type { BaoTapEvent } from '../services/bao3d/types';
import type { Bao3DController } from '../services/bao3d/engine';
import { probeGlbAsset } from '../services/bao3d/probeGlb';
import { escapeHtml } from '../utils/html';

export interface Bao3DStageHandle {
  /** Phần tử DOM bền vững: có thể gắn lại vào DOM sau mỗi lần render mà không mất WebGL. */
  element: HTMLElement;
  update: (wardrobe: BaoWardrobe, mood: BaoMood, chromas?: Record<string, string>) => void;
  setChroma: (itemId: string, chromaId: string) => void;
  resetView: () => void;
  capturePhoto: (caption?: { zh: string; py: string; vi: string }) => string | null;
  dispose: () => void;
}

export interface MountBao3DStageOpts {
  height?: number;
  wardrobe: BaoWardrobe;
  mood?: BaoMood;
  chromas?: Record<string, string>;
  reducedMotion?: boolean;
  interactive?: boolean;
  onTap?: (ev: BaoTapEvent) => void;
  onPhotoCapture?: (dataUrl: string) => void;
  getCaption?: () => { zh: string; py: string; vi: string } | undefined;
}

const CHROMA_STORAGE_KEY = 'yubao-bao-chromas-v1';
const STAGE_MODE_STORAGE_KEY = 'yubao-stage-mode';

/**
 * Mặc định hiển thị 2D cho đến khi đã đặt file `public/models/bao-master.glb`
 * (hoặc người dùng tự bấm chuyển sang 3D).
 */
export function loadStageModePreference(): '3d' | '2d' {
  try {
    const saved = localStorage.getItem(STAGE_MODE_STORAGE_KEY);
    if (saved === '3d' || saved === '2d') return saved;
  } catch {
    // Bỏ qua khi trình duyệt chặn localStorage
  }
  return '2d';
}

/**
 * Nếu người dùng chưa từng tự khóa chế độ 2D và file `public/models/bao-master.glb`
 * đã tồn tại, tự động nâng lên chế độ 3D chính thức.
 */
export async function shouldAutoEnable3D(): Promise<boolean> {
  try {
    const saved = localStorage.getItem(STAGE_MODE_STORAGE_KEY);
    if (saved === '2d' || saved === '3d') return false;
  } catch {
    // Bỏ qua
  }
  return probeGlbAsset();
}

export function loadSavedChromas(): Record<string, string> {
  try {
    const raw = localStorage.getItem(CHROMA_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function saveChromas(chromas: Record<string, string>): void {
  try {
    localStorage.setItem(CHROMA_STORAGE_KEY, JSON.stringify(chromas));
  } catch {
    // Bỏ qua khi trình duyệt chặn localStorage
  }
}

/**
 * Tạo sân khấu Bao 3D bền vững (lazy-load Three.js để không làm nặng các màn học).
 * Nếu thiết bị không hỗ trợ WebGL, tự động hiển thị sân khấu 2D cũ mà không lỗi.
 */
export function createBao3DStage(opts: MountBao3DStageOpts): Bao3DStageHandle {
  const height = opts.height ?? 268;
  let latestWardrobe: BaoWardrobe = { ...opts.wardrobe };
  let latestMood: BaoMood = opts.mood ?? 'happy';
  let latestChromas: Record<string, string> = { ...(opts.chromas ?? {}) };
  let controller: Bao3DController | null = null;
  let disposed = false;
  let fallback2D = false;
  let fallbackMissingGlb = false;

  const root = document.createElement('div');
  root.className = 'bao-3d-shell';
  root.style.height = `${height}px`;

  const canvasHost = document.createElement('div');
  canvasHost.className = 'bao-3d-canvas-host';
  canvasHost.style.background = 'linear-gradient(160deg,#FFF3D6 0%,#D9F6EF 100%)';

  const loadingEl = document.createElement('div');
  loadingEl.className = 'bao-3d-loading';
  loadingEl.innerHTML = '<span>🐼 Đang mở sân khấu Bao 3D...</span>';
  canvasHost.appendChild(loadingEl);

  // Thanh nút nổi: Đặt lại góc + Chụp ảnh Photo Booth
  const hud = document.createElement('div');
  hud.className = 'bao-3d-hud';
  hud.innerHTML = `
    <span class="bao-3d-badge" data-bao3d-badge title="Kéo ngang để xoay 360 độ">✨ 3D 360°</span>
    <div class="bao-3d-actions">
      <button type="button" class="bao-3d-icon-btn" data-bao3d-reset aria-label="Đặt lại góc nhìn Bao" title="Đặt lại góc nhìn">↻</button>
      <button type="button" class="bao-3d-icon-btn" data-bao3d-photo aria-label="Chụp ảnh Bao khoe bạn bè" title="Chụp ảnh Photo Booth">📸</button>
    </div>
  `;

  const hint = document.createElement('div');
  hint.className = 'bao-3d-hint';
  hint.textContent = opts.interactive === false ? 'Kéo để ngắm Bao 360°' : 'Kéo xoay 360° - Chạm Bao để chơi cùng! 💕';

  root.appendChild(canvasHost);
  root.appendChild(hud);
  root.appendChild(hint);

  const renderFallback = (missingMasterGlb = false) => {
    fallback2D = true;
    fallbackMissingGlb = missingMasterGlb;
    root.innerHTML = `
      ${renderBaoStage(latestWardrobe, { height, mood: latestMood })}
      ${
        missingMasterGlb
          ? `<div class="bao-3d-hint" style="bottom:8px;">Chưa có <code>public/models/bao-master.glb</code> - đang hiển thị 2D (đã tắt bản đất nặn cũ)</div>`
          : ''
      }
    `;
  };

  hud.querySelector('[data-bao3d-reset]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    controller?.resetView();
  });

  hud.querySelector('[data-bao3d-photo]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!controller) return;
    const dataUrl = controller.capturePhoto(opts.getCaption?.());
    if (opts.onPhotoCapture) {
      opts.onPhotoCapture(dataUrl);
      return;
    }
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `yubao-bao-${Date.now()}.png`;
    a.click();
  });

  void probeGlbAsset()
    .then((hasMasterGlb) => {
      if (disposed) return;
      if (!hasMasterGlb) {
        // Không rơi về bản đất nặn ghép cục cũ nữa — chỉ chạy 3D khi đã có bao-master.glb thật
        renderFallback(true);
        return;
      }
      return import('../services/bao3d/engine').then(({ Bao3DController: EngineCtor, isWebGLAvailable }) => {
        if (disposed) return;
        if (!isWebGLAvailable()) {
          renderFallback(false);
          return;
        }
        loadingEl.remove();
        try {
          controller = new EngineCtor(canvasHost, {
            height,
            wardrobe: latestWardrobe,
            mood: latestMood,
            chromas: latestChromas,
            reducedMotion: opts.reducedMotion,
            interactive: opts.interactive,
            onTap: opts.onTap,
            onReady: (info) => {
              const badge = hud.querySelector<HTMLElement>('[data-bao3d-badge]');
              if (!badge) return;
              badge.textContent = info.hasSkeleton ? '✨ 3D Master' : '✨ 3D Pop Mart';
              badge.title = 'Đang chạy model thật public/models/bao-master.glb';
            },
          });
        } catch {
          renderFallback(false);
        }
      });
    })
    .catch(() => {
      if (!disposed) renderFallback(false);
    });

  return {
    element: root,
    update(wardrobe, mood, chromas) {
      const moodChanged = mood !== latestMood;
      latestWardrobe = { ...wardrobe };
      latestMood = mood;
      if (chromas) latestChromas = { ...chromas };
      if (fallback2D) {
        renderFallback(fallbackMissingGlb);
        return;
      }
      if (controller) {
        void controller.syncWardrobe(latestWardrobe, latestChromas, true);
        controller.setMood(latestMood, moodChanged);
      }
    },
    setChroma(itemId, chromaId) {
      latestChromas[itemId] = chromaId;
      controller?.setItemChroma(itemId, chromaId);
    },
    resetView() {
      controller?.resetView();
    },
    capturePhoto(caption) {
      if (!controller) return null;
      return controller.capturePhoto(caption);
    },
    dispose() {
      disposed = true;
      controller?.dispose();
      controller = null;
      root.remove();
    },
  };
}

/** Tạo thanh chọn bảng màu Chroma cho các món đang mặc có hỗ trợ đổi màu. */
export function renderChromaBarHtml(
  items: { id: string; nameVi: string; chromas: { id: string; label: string; hex: string }[] }[],
  selectedChromas: Record<string, string>,
): string {
  if (items.length === 0) return '';
  return `
    <div class="bao-chroma-bar">
      <div class="bao-chroma-title">🎨 Đổi màu Chroma (0đ):</div>
      <div class="bao-chroma-list">
        ${items
          .map((item) => {
            const active = selectedChromas[item.id] ?? item.chromas[0].id;
            return `<div class="bao-chroma-row">
              <span class="bao-chroma-name">${escapeHtml(item.nameVi)}:</span>
              <div class="bao-chroma-swatches">
                ${item.chromas
                  .map(
                    (c) => `<button type="button" class="bao-chroma-dot ${active === c.id ? 'is-active' : ''}" data-chroma-item="${escapeHtml(item.id)}" data-chroma-id="${escapeHtml(c.id)}" title="${escapeHtml(c.label)}" aria-label="Đổi màu ${escapeHtml(item.nameVi)} sang ${escapeHtml(c.label)}" style="background:${escapeHtml(c.hex)};"></button>`,
                  )
                  .join('')}
              </div>
            </div>`;
          })
          .join('')}
      </div>
    </div>
  `;
}
