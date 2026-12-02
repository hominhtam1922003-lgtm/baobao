import type { BaoMood } from './BaoMascot';
import { renderBaoStage } from './BaoStage';
import type { BaoWardrobe } from '../services/db';
import type { BaoInteractivePose, BaoTapEvent } from '../services/bao3d/types';
import type { Bao3DController } from '../services/bao3d/engine';
import { BAO_POSE_PRESETS } from '../services/bao3d/poseController';
import { POSE_TO_ITEM_ID } from '../services/shopCatalog';
import { probeGlbAsset } from '../services/bao3d/probeGlb';
import { escapeHtml } from '../utils/html';

export interface Bao3DStageHandle {
  /** Phần tử DOM bền vững: có thể gắn lại vào DOM sau mỗi lần render mà không mất WebGL. */
  element: HTMLElement;
  update: (wardrobe: BaoWardrobe, mood: BaoMood, chromas?: Record<string, string>) => void;
  setChroma: (itemId: string, chromaId: string) => void;
  setPose: (pose: BaoInteractivePose, emitQuote?: boolean) => void;
  setUnlockedPoses: (poses: Set<BaoInteractivePose> | null) => void;
  toggleVehicleRide: () => boolean;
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
  initialPose?: BaoInteractivePose;
  /** Danh sách tư thế đã mở khóa (null/undefined = mở toàn bộ cho màn Demo 3D). */
  unlockedPoses?: Set<BaoInteractivePose> | null;
  /** Mở sẵn thanh chọn Pose ngay dưới sân khấu (rất tiện cho Tiệm Bao & Demo 3D). */
  showPoseBar?: boolean;
  onTap?: (ev: BaoTapEvent) => void;
  onLockedPoseClick?: (pose: BaoInteractivePose, shopItemId: string) => void;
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
  let activePose: BaoInteractivePose = opts.initialPose ?? 'idle';
  let unlockedPoses: Set<BaoInteractivePose> | null = opts.unlockedPoses ? new Set(opts.unlockedPoses) : null;
  let poseBarOpen = !!opts.showPoseBar;
  let ridingVehicle = false;
  let hasVehicle = !!opts.wardrobe.xe && opts.wardrobe.xe !== 'none';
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

  // Thanh nút nổi: Nút lên/xuống xe + Bộ Pose + Đặt lại góc + Chụp ảnh Photo Booth
  const hud = document.createElement('div');
  hud.className = 'bao-3d-hud';
  hud.innerHTML = `
    <div class="bao-3d-hud-left">
      <button type="button" class="bao-3d-ride-btn" data-bao3d-ride style="display:${hasVehicle && opts.interactive !== false ? 'inline-flex' : 'none'};" aria-label="Lên hoặc xuống xe cùng Bao" title="Bấm để Bao lên lái xe hoặc xuống sân">🚗 Lên xe</button>
    </div>
    <div class="bao-3d-actions">
      ${
        opts.interactive !== false
          ? `<button type="button" class="bao-3d-icon-btn ${poseBarOpen ? 'is-active' : ''}" data-bao3d-pose-toggle aria-label="Mở bộ tư thế (Pose) của Bao" title="Chọn tư thế / Hành động của Bao">🎭</button>
             <button type="button" class="bao-3d-icon-btn" data-bao3d-expand aria-label="Phóng to sân khấu Bao 3D" title="Phóng to sân khấu để ngắm nhà, xe & thử đồ rộng rãi">⛶</button>`
          : ''
      }
      <button type="button" class="bao-3d-icon-btn" data-bao3d-reset aria-label="Đặt lại góc nhìn Bao" title="Đặt lại góc nhìn">↻</button>
      <button type="button" class="bao-3d-icon-btn" data-bao3d-photo aria-label="Chụp ảnh Bao khoe bạn bè" title="Chụp ảnh Photo Booth">📸</button>
    </div>
  `;

  // Thanh chọn nhanh tư thế tương tác cho Bao (hiển thị khóa 🔒 cho tư thế bán trong Tiệm)
  const poseDock = document.createElement('div');
  poseDock.className = `bao-3d-pose-dock ${poseBarOpen ? 'is-open' : ''}`;
  poseDock.setAttribute('role', 'toolbar');
  poseDock.setAttribute('aria-label', 'Bộ tư thế tương tác của Bao');
  poseDock.innerHTML = BAO_POSE_PRESETS.map(
    (p) =>
      `<button type="button" class="bao-3d-pose-pill ${activePose === p.id ? 'is-active' : ''}" data-bao3d-pose="${escapeHtml(p.id)}" title="${escapeHtml(p.vi)}"><span aria-hidden="true">${p.emoji}</span><span>${escapeHtml(p.label)}</span><span class="bao-3d-pose-lock" aria-hidden="true">🔒</span></button>`,
  ).join('');

  const isPoseAllowed = (p: BaoInteractivePose): boolean => !unlockedPoses || unlockedPoses.has(p);

  const hint = document.createElement('div');
  hint.className = 'bao-3d-hint';
  const syncHintAndHud = () => {
    const rideBtn = hud.querySelector<HTMLButtonElement>('[data-bao3d-ride]');
    if (rideBtn) {
      rideBtn.style.display = hasVehicle && opts.interactive !== false ? 'inline-flex' : 'none';
      rideBtn.classList.toggle('is-riding', ridingVehicle);
      rideBtn.textContent = ridingVehicle ? '⬇️ Xuống xe' : '🚗 Lên xe';
    }
    const poseToggle = hud.querySelector<HTMLButtonElement>('[data-bao3d-pose-toggle]');
    if (poseToggle) {
      poseToggle.classList.toggle('is-active', poseBarOpen);
    }
    poseDock.classList.toggle('is-open', poseBarOpen && opts.interactive !== false);
    poseDock.querySelectorAll<HTMLButtonElement>('[data-bao3d-pose]').forEach((btn) => {
      const pid = btn.dataset.bao3dPose as BaoInteractivePose | undefined;
      const locked = pid ? !isPoseAllowed(pid) : false;
      btn.classList.toggle('is-active', pid === activePose);
      btn.classList.toggle('is-locked', locked);
      const preset = BAO_POSE_PRESETS.find((x) => x.id === pid);
      if (preset) {
        btn.title = locked ? `Mở khóa "${preset.label}" tại Tiệm Bao (mục Tư thế)` : preset.vi;
      }
    });
    hint.style.display = poseBarOpen && opts.interactive !== false ? 'none' : '';
    if (opts.interactive === false) {
      hint.textContent = 'Kéo để ngắm Bao 360°';
    } else if (ridingVehicle) {
      hint.textContent = 'Bao đang lái xe vi vu! Chạm xe để xuống sân 🚗';
    } else if (hasVehicle && latestWardrobe.nha && latestWardrobe.nha !== 'none') {
      hint.textContent = 'Chạm Bao, xe, nhà hoặc sân để chơi cùng! ✨';
    } else if (hasVehicle) {
      hint.textContent = 'Chạm Bao để chơi hoặc chạm xe để lên lái! 🚗';
    } else if (latestWardrobe.nha && latestWardrobe.nha !== 'none') {
      hint.textContent = 'Chạm Bao, chạm nhà hoặc bấm 🎭 đổi tư thế! ✨';
    } else {
      hint.textContent = 'Vuốt đầu - Nhấn đúp xoay 360° - Bấm 🎭 đổi tư thế!';
    }
  };
  syncHintAndHud();

  root.appendChild(canvasHost);
  root.appendChild(hud);
  if (opts.interactive !== false) {
    root.appendChild(poseDock);
  }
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

  hud.querySelector('[data-bao3d-ride]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    controller?.toggleVehicleRide(true);
  });

  hud.querySelector('[data-bao3d-pose-toggle]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    poseBarOpen = !poseBarOpen;
    syncHintAndHud();
  });

  poseDock.addEventListener('pointerdown', (e) => e.stopPropagation());
  poseDock.querySelectorAll<HTMLButtonElement>('[data-bao3d-pose]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const p = btn.dataset.bao3dPose as BaoInteractivePose | undefined;
      if (!p) return;
      if (!isPoseAllowed(p)) {
        const shopId = POSE_TO_ITEM_ID[p] ?? '';
        if (opts.onLockedPoseClick && shopId) {
          opts.onLockedPoseClick(p, shopId);
        } else {
          try {
            sessionStorage.setItem('baobao-shop-tab', 'pose');
          } catch {
            // Bỏ qua khi bị chặn sessionStorage
          }
          window.location.hash = '#/shop';
        }
        return;
      }
      activePose = p;
      controller?.setPose(p, true);
      syncHintAndHud();
    });
  });

  let theaterBackdrop: HTMLElement | null = null;
  let originalParent: Node | null = null;
  let originalNextSibling: Node | null = null;

  const setExpanded = (expand: boolean) => {
    const expandBtn = hud.querySelector<HTMLButtonElement>('[data-bao3d-expand]');
    if (expand && !theaterBackdrop) {
      originalParent = root.parentNode;
      originalNextSibling = root.nextSibling;
      const backdrop = document.createElement('div');
      backdrop.className = 'bao-3d-theater-backdrop';
      backdrop.addEventListener('click', (ev) => {
        if (ev.target === backdrop) setExpanded(false);
      });
      root.classList.add('is-expanded');
      root.dataset.bao3dExpanded = '1';
      root.setAttribute('role', 'dialog');
      root.setAttribute('aria-modal', 'true');
      root.setAttribute('aria-label', 'Sân khấu Bao 3D toàn màn hình');
      backdrop.appendChild(root);
      document.body.appendChild(backdrop);
      theaterBackdrop = backdrop;
      if (expandBtn) {
        expandBtn.textContent = '✕';
        expandBtn.classList.add('is-active');
        expandBtn.title = 'Thu nhỏ lại sân khấu (Esc)';
        expandBtn.setAttribute('aria-label', 'Đóng toàn màn hình sân khấu Bao 3D');
      }
      window.addEventListener('keydown', onTheaterKeyDown);
    } else if (!expand && theaterBackdrop) {
      window.removeEventListener('keydown', onTheaterKeyDown);
      root.classList.remove('is-expanded');
      delete root.dataset.bao3dExpanded;
      root.removeAttribute('role');
      root.removeAttribute('aria-modal');
      root.removeAttribute('aria-label');
      if (originalParent && originalParent.isConnected) {
        if (originalNextSibling && originalNextSibling.parentNode === originalParent) {
          originalParent.insertBefore(root, originalNextSibling);
        } else {
          originalParent.appendChild(root);
        }
      }
      theaterBackdrop.remove();
      theaterBackdrop = null;
      originalParent = null;
      originalNextSibling = null;
      if (expandBtn) {
        expandBtn.textContent = '⛶';
        expandBtn.classList.remove('is-active');
        expandBtn.title = 'Phóng to sân khấu để ngắm nhà, xe & thử đồ rộng rãi';
        expandBtn.setAttribute('aria-label', 'Phóng to sân khấu Bao 3D');
      }
    }
  };

  const onTheaterKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') setExpanded(false);
  };

  hud.querySelector('[data-bao3d-expand]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    setExpanded(!theaterBackdrop);
  });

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
            initialPose: activePose,
            onTap: opts.onTap,
            onStateChange: (st) => {
              activePose = st.pose;
              ridingVehicle = st.ridingVehicle;
              hasVehicle = st.hasVehicle;
              syncHintAndHud();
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
      hasVehicle = !!latestWardrobe.xe && latestWardrobe.xe !== 'none';
      if (chromas) latestChromas = { ...chromas };
      if (fallback2D) {
        renderFallback(fallbackMissingGlb);
        return;
      }
      syncHintAndHud();
      if (controller) {
        void controller.syncWardrobe(latestWardrobe, latestChromas, true);
        controller.setMood(latestMood, moodChanged);
      }
    },
    setChroma(itemId, chromaId) {
      latestChromas[itemId] = chromaId;
      controller?.setItemChroma(itemId, chromaId);
    },
    setPose(pose, emitQuote = true) {
      activePose = pose;
      controller?.setPose(pose, emitQuote);
      syncHintAndHud();
    },
    setUnlockedPoses(poses) {
      unlockedPoses = poses ? new Set(poses) : null;
      syncHintAndHud();
    },
    toggleVehicleRide() {
      if (!controller) return false;
      return controller.toggleVehicleRide(true);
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
      setExpanded(false);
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
