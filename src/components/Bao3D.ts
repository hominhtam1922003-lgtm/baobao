import { renderBaoPhoto, wireBaoPhoto } from './BaoPhoto';
import { escapeHtml } from '../utils/html';
import type { BaoWardrobe } from '../services/db';

const base = import.meta.env.BASE_URL;

/* =====================================================================
 * ÁNH XẠ TỦ ĐỒ → MÔ HÌNH 3D (cấu trúc mở cho catalog mở rộng)
 *
 * Tủ đồ chia 6 mục, nhưng CHỈ mục (1) đổi mô hình 3D:
 *
 * (1) ĐỒ BỘ (slot `outfit` của BaoWardrobe, cộng với nơ anh đào ở slot
 *     `hat`): mỗi bộ là MỘT file GLB riêng — tra bảng OUTFIT_MODELS bên
 *     dưới qua outfitSetKeyForWardrobe(). Thêm bộ mới = sinh GLB, bỏ vào
 *     public/models/, thêm 1 dòng vào bảng + 1 nhánh vào hàm tra.
 *
 * (2)–(6) ĐỒ LẺ — KHÔNG đổi GLB, mô hình giữ nguyên bộ đang mặc:
 *     (2) head  ← slot `hat`     (nơ, vương miện, mũ…)
 *     (3) face  ← slot `glasses` (kính, má hồng…)
 *     (4) hand  ← slot `prop`    (quạt, đèn lồng, trà sữa…)
 *     (5) shoes ← slot `shoes`   (MỤC MỚI — schema BaoWardrobe hiện CHƯA
 *         có slot này; cần bổ sung ở db.ts + shopCatalog trong đợt riêng,
 *         đợt này chỉ khai báo sẵn ở ACCESSORY_SLOTS, chưa đụng schema)
 *     (6) bg    ← slot `bg`      (nền sau lưng Bao)
 *     Các mục này hiển thị bằng ẢNH MÓN + ẢNH BAO-ĐANG-MẶC trong Tiệm/Tủ
 *     đồ (đường ảnh hiện có: ITEM_ART ở ShopScreen, public/items/* và
 *     public/bao/set-*), trạng thái đang đeo lưu theo từng slot trong
 *     BaoWardrobe (mỗi slot đeo tối đa 1 món).
 * ===================================================================== */

/** Khóa bộ đồ có GLB riêng. */
export type BaoOutfitSetKey =
  | 'tet'
  | 'sakura'
  | 'hocsinh'
  | 'muadong'
  | 'kungfu'
  | 'pyjama'
  | 'thethao'
  | 'daubep';

/** (1) ĐỒ BỘ → file GLB trong public/models/. */
export const OUTFIT_MODELS: Record<BaoOutfitSetKey, string> = {
  tet: 'models/bao-tet.glb',
  sakura: 'models/bao-sakura.glb',
  hocsinh: 'models/bao-hocsinh.glb',
  muadong: 'models/bao-muadong.glb',
  kungfu: 'models/bao-kungfu.glb',
  pyjama: 'models/bao-pyjama.glb',
  thethao: 'models/bao-thethao.glb',
  daubep: 'models/bao-daubep.glb',
};

/** Bộ mặc định khi file GLB của bộ đang chọn chưa được sinh. */
export const FALLBACK_OUTFIT_SET: BaoOutfitSetKey = 'sakura';

/**
 * (2)–(6) ĐỒ LẺ: chỉ để tra cứu/hiển thị, KHÔNG nạp GLB.
 * `wardrobeSlot` là khóa trong BaoWardrobe ('shoes' chưa tồn tại trong
 * schema hiện tại — khai báo trước để catalog mở rộng dùng ngay).
 */
export const ACCESSORY_SLOTS = [
  { key: 'head', wardrobeSlot: 'hat', labelVi: 'Đồ đội đầu' },
  { key: 'face', wardrobeSlot: 'glasses', labelVi: 'Kính & mặt' },
  { key: 'hand', wardrobeSlot: 'prop', labelVi: 'Phụ kiện tay' },
  { key: 'shoes', wardrobeSlot: 'shoes', labelVi: 'Giày' },
  { key: 'bg', wardrobeSlot: 'bg', labelVi: 'Nền' },
] as const;

export type BaoAccessorySlotKey = (typeof ACCESSORY_SLOTS)[number]['key'];

/**
 * Tra bộ đồ (đồ bộ) từ tủ đồ hiện tại:
 * - Đeo nơ anh đào (hat = 'sakura-bow') → bộ 'sakura' (áo Tết + nơ).
 * - Áo 'tang-suit' (Đường trang/Set Tết) → 'tet'; 'school-uniform' →
 *   'hocsinh'; 'mint-sweater' → 'muadong'; 'bamboo-cape' → 'kungfu'
 *   (khớp ảnh bộ ITEM_ART ở ShopScreen).
 * - Chưa mặc gì / món chưa có bộ GLB → 'tet' (bộ nền), và tầng nạp mô
 *   hình tự rơi tiếp về FALLBACK_OUTFIT_SET nếu file chưa tồn tại.
 * Các bộ pyjama/thethao/daubep đã có khóa sẵn trong OUTFIT_MODELS nhưng
 * catalog hiện chưa có món nào trỏ tới (chưa gắn món ở Tiệm) — khi gắn
 * món chỉ cần thêm nhánh tra ở đây.
 */
export function outfitSetKeyForWardrobe(wardrobe?: Partial<BaoWardrobe> | null): BaoOutfitSetKey {
  if (!wardrobe) return 'tet';
  if (wardrobe.hat === 'sakura-bow') return 'sakura';
  switch (wardrobe.outfit) {
    case 'tang-suit':
      return 'tet';
    case 'school-uniform':
      return 'hocsinh';
    case 'mint-sweater':
      return 'muadong';
    case 'bamboo-cape':
      return 'kungfu';
    default:
      return 'tet';
  }
}

/** Câu thoại khi chạm Bao 3D: tiếng Việt thân thiện + chút tiếng Trung cho bé. */
const TAP_LINES: string[] = [
  'Chào bạn! Mình là Bao 3D nè!',
  'Học tiếng Trung cùng Bao nhé — 你好 (nǐ hǎo)!',
  'Bạn giỏi lắm! Cố lên nào — 加油 (jiā yóu)!',
  'Chạm nữa đi, Bao thích lắm!',
  'Hôm nay mình đi tới đâu tiếp theo nhỉ?',
  'Gấu trúc tiếng Trung là 熊猫 (xióng māo) đó!',
  'Học xong mình ăn bánh bao nhé!',
  'Kéo nhẹ để xoay Bao, chạm để Bao nhảy nè!',
];

const GREETING_LINE = 'Chào bạn! Bao 3D tới rồi nè — kéo để xoay, chạm để chơi cùng Bao!';

/**
 * Khung Bao 3D cho hero: lớp ảnh renderBaoPhoto hiển thị ngay (đồng thời
 * là fallback bền vững), lớp 3D ẩn nằm chồng lên và chỉ hiện khi GLB nạp
 * thành công. WebGL lỗi/thiếu → giữ nguyên lớp ảnh, trang không vỡ.
 */
export function renderBao3D(opts: { size?: number; wardrobe?: Partial<BaoWardrobe> | null } = {}): string {
  const size = opts.size ?? 160;
  const stageH = Math.round(size * 1.25);
  return `
    <div class="bao-3d-host" data-bao3d-host>
      <div data-bao3d-photo>${renderBaoPhoto({ size })}</div>
      <div class="bao-3d-layer" data-bao3d-layer hidden>
        <div class="bao-photo" style="width:${size + 56}px;max-width:100%;">
          <div class="bao-photo-bubble" data-bao3d-line>${escapeHtml(GREETING_LINE)}</div>
          <div class="bao-3d-stage" data-bao3d-stage style="height:${stageH}px;" role="img" aria-label="Bao gấu trúc 3D — kéo để xoay, chạm để chơi cùng Bao">
            <div class="bao-3d-fx" data-bao3d-fx aria-hidden="true"></div>
          </div>
          <div class="bao-photo-actions" aria-label="Chơi cùng Bao">
            <button type="button" class="bao-photo-action" data-bao3d-action="pet">♡ Vuốt ve</button>
            <button type="button" class="bao-photo-action" data-bao3d-action="dance">♬ Nhảy nào</button>
          </div>
          <div class="bao-photo-hint">Kéo để xoay Bao · chạm để Bao nhảy ✨</div>
        </div>
      </div>
    </div>
  `;
}

/**
 * Gắn hành vi cho Bao 3D. Trả disposer dọn sạch (listener, RAF, WebGL)
 * đúng chuẩn wireBaoPhoto. Lớp ảnh được wire ngay từ đầu; khi GLB nạp
 * xong mới tháo wire ảnh, ẩn lớp ảnh và bật lớp 3D.
 */
export function wireBao3D(
  scope: ParentNode,
  opts: { reducedMotion?: boolean; onTap?: () => void; wardrobe?: Partial<BaoWardrobe> | null } = {},
): () => void {
  const host = scope.querySelector<HTMLElement>('[data-bao3d-host]');
  if (!host) return () => undefined;
  const photoHost = host.querySelector<HTMLElement>('[data-bao3d-photo]');
  const layer = host.querySelector<HTMLElement>('[data-bao3d-layer]');
  const stage = host.querySelector<HTMLElement>('[data-bao3d-stage]');
  if (!photoHost || !layer || !stage) return () => undefined;

  const disposers: Array<() => void> = [];
  let photoDisposer: (() => void) | null = wireBaoPhoto(host, {
    reducedMotion: opts.reducedMotion,
    onTap: opts.onTap,
  });
  disposers.push(() => {
    photoDisposer?.();
    photoDisposer = null;
  });

  let disposed = false;
  const motionOff =
    Boolean(opts.reducedMotion) ||
    (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const setKey = outfitSetKeyForWardrobe(opts.wardrobe);
  const trySets: BaoOutfitSetKey[] =
    setKey === FALLBACK_OUTFIT_SET ? [setKey] : [setKey, FALLBACK_OUTFIT_SET];

  void initBao3D({ host, photoHost, layer, stage }, trySets, motionOff, opts, () => disposed).then(
    (cleanup) => {
      if (!cleanup) return;
      if (disposed) {
        cleanup();
        return;
      }
      // 3D sẵn sàng: tháo wire ảnh rồi mới ẩn để tránh listener mồ côi.
      photoDisposer?.();
      photoDisposer = null;
      photoHost.hidden = true;
      layer.hidden = false;
      disposers.push(cleanup);
    },
  );

  return () => {
    disposed = true;
    disposers.forEach((d) => d());
  };
}

interface Bao3DHosts {
  host: HTMLElement;
  photoHost: HTMLElement;
  layer: HTMLElement;
  stage: HTMLElement;
}

/**
 * Nạp three.js (nạp động để bundle chính nhẹ và lỗi nạp thư viện cũng
 * rơi về ảnh) + GLB theo thứ tự ưu tiên. Thành công → trả hàm dọn dẹp;
 * mọi lỗi (không WebGL, mất mạng, file chưa sinh, GLB hỏng) → null để
 * giữ lớp ảnh.
 */
async function initBao3D(
  hosts: Bao3DHosts,
  trySets: BaoOutfitSetKey[],
  motionOff: boolean,
  opts: { onTap?: () => void },
  isDisposed: () => boolean,
): Promise<(() => void) | null> {
  let THREE: typeof import('three');
  let GLTFLoaderCtor: typeof import('three/addons/loaders/GLTFLoader.js').GLTFLoader;
  try {
    THREE = await import('three');
    ({ GLTFLoader: GLTFLoaderCtor } = await import('three/addons/loaders/GLTFLoader.js'));
  } catch {
    return null;
  }
  if (isDisposed()) return null;

  const { stage } = hosts;
  let renderer: import('three').WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  } catch {
    return null;
  }
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);

  scene.add(new THREE.HemisphereLight(0xfff6e8, 0xd8c9a8, 1.15));
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.7);
  keyLight.position.set(2.5, 4, 3);
  scene.add(keyLight);
  const fillLight = new THREE.DirectionalLight(0xcfe8ff, 0.55);
  fillLight.position.set(-3, 1.5, -2);
  scene.add(fillLight);

  const pivot = new THREE.Group(); // xoay ngang/dọc theo tay người học
  const hopGroup = new THREE.Group(); // nảy lên khi được chạm
  pivot.add(hopGroup);
  scene.add(pivot);

  const loader = new GLTFLoaderCtor();
  let model: import('three').Object3D | null = null;
  for (const setKey of trySets) {
    try {
      const gltf = await loader.loadAsync(`${base}${OUTFIT_MODELS[setKey]}`);
      model = gltf.scene;
      break;
    } catch {
      model = null; // thử bộ dự phòng tiếp theo
    }
  }
  if (!model || isDisposed()) {
    renderer.dispose();
    if (model) disposeObject3D(model);
    return null;
  }

  // Canh khung: chân chạm đất (y=0), tâm ngang về 0, camera vừa toàn thân.
  const box = new THREE.Box3().setFromObject(model);
  const sizeV = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  model.position.x -= center.x;
  model.position.z -= center.z;
  model.position.y -= box.min.y;
  hopGroup.add(model);
  const modelH = Math.max(sizeV.y, 0.001);
  const modelW = Math.max(sizeV.x, 0.001);

  stage.appendChild(renderer.domElement);

  const line = hosts.layer.querySelector<HTMLElement>('[data-bao3d-line]');
  const fxLayer = hosts.layer.querySelector<HTMLElement>('[data-bao3d-fx]');
  const actionButtons = Array.from(
    hosts.layer.querySelectorAll<HTMLButtonElement>('[data-bao3d-action]'),
  );

  let raf = 0;
  let running = false;
  let inView = true;
  let lastTs = 0;
  let idleTime = 0;
  let targetRotY = 0;
  let targetRotX = 0;
  let bounceT = 1; // >= 1 nghĩa là không nảy
  let danceUntil = 0;
  let lineIdx = 0;

  const fitCamera = () => {
    const w = stage.clientWidth || 1;
    const h = stage.clientHeight || 1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const fitH = modelH * 1.1;
    const fitW = (modelW * 1.15) / camera.aspect;
    const fit = Math.max(fitH, fitW);
    const dist = fit / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    camera.position.set(0, modelH * 0.52, dist);
    camera.lookAt(0, modelH * 0.48, 0);
    camera.updateProjectionMatrix();
  };
  fitCamera();

  const renderFrame = (ts: number) => {
    if (!running) return;
    raf = requestAnimationFrame(renderFrame);
    const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
    lastTs = ts;
    idleTime += dt;

    // Tự xoay nhẹ kiểu đung đưa khi không ai chạm (tắt khi giảm chuyển động).
    let sway = 0;
    if (!motionOff && idleTime > 2.5) {
      sway = Math.sin(ts / 1600) * 0.32;
    }
    // Nhảy: xoay một vòng trong ~0,9 giây.
    let spin = 0;
    if (performance.now() < danceUntil) {
      spin = dt * (Math.PI * 2 / 0.9);
      targetRotY += spin;
    }
    pivot.rotation.y += (targetRotY + sway - pivot.rotation.y) * Math.min(1, dt * 10);
    pivot.rotation.x += (targetRotX - pivot.rotation.x) * Math.min(1, dt * 10);

    // Nảy lên khi được chạm.
    if (bounceT < 1) {
      bounceT = Math.min(1, bounceT + dt / 0.55);
      const hop = Math.sin(Math.PI * bounceT) * modelH * 0.13;
      hopGroup.position.y = hop;
      const pulse = 1 + Math.sin(Math.PI * bounceT) * 0.045;
      hopGroup.scale.set(pulse, 1 / Math.sqrt(pulse), pulse);
    } else {
      hopGroup.position.y = 0;
      hopGroup.scale.set(1, 1, 1);
    }

    renderer.render(scene, camera);
  };
  const startLoop = () => {
    if (running || isDisposed()) return;
    running = true;
    lastTs = 0;
    raf = requestAnimationFrame(renderFrame);
  };
  const stopLoop = () => {
    running = false;
    cancelAnimationFrame(raf);
  };

  // Chỉ dựng hình khi Bao đang trong khung nhìn + tab đang hiện.
  const syncLoop = () => {
    if (inView && !document.hidden) startLoop();
    else stopLoop();
  };
  const observer = new IntersectionObserver(
    (entries) => {
      inView = entries.some((e) => e.isIntersecting);
      syncLoop();
    },
    { threshold: 0.05 },
  );
  observer.observe(stage);
  const onVisibility = () => syncLoop();
  document.addEventListener('visibilitychange', onVisibility);
  const resizeObserver = new ResizeObserver(() => fitCamera());
  resizeObserver.observe(stage);

  const spawnFx = (kind: 'heart' | 'star') => {
    if (motionOff || !fxLayer) return;
    const glyphs = kind === 'heart' ? ['💗', '💖', '💗'] : ['⭐', '✨', '⭐'];
    for (let i = 0; i < 5; i++) {
      const el = document.createElement('span');
      el.className = 'bao-3d-fx-item';
      el.textContent = glyphs[i % glyphs.length];
      el.style.left = `${18 + Math.random() * 60}%`;
      el.style.setProperty('--fx-drift', `${Math.round((Math.random() - 0.5) * 56)}px`);
      el.style.animationDelay = `${Math.round(Math.random() * 160)}ms`;
      fxLayer.appendChild(el);
      window.setTimeout(() => el.remove(), 1500);
    }
  };

  const react = (kind: 'heart' | 'star') => {
    if (line) {
      line.textContent = TAP_LINES[lineIdx % TAP_LINES.length];
      lineIdx += 1;
    }
    if (!motionOff) {
      bounceT = 0;
      spawnFx(kind);
    }
    opts.onTap?.();
  };

  // Kéo để xoay, chạm nhanh để Bao phản ứng.
  let drag: { id: number; startX: number; startY: number; startRotY: number; startRotX: number; moved: boolean; downAt: number } | null = null;
  const onPointerDown = (event: PointerEvent) => {
    if (!event.isPrimary) return;
    drag = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startRotY: targetRotY,
      startRotX: targetRotX,
      moved: false,
      downAt: performance.now(),
    };
    stage.setPointerCapture(event.pointerId);
    idleTime = 0;
  };
  const onPointerMove = (event: PointerEvent) => {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (Math.abs(dx) + Math.abs(dy) > 7) drag.moved = true;
    if (!drag.moved) return;
    targetRotY = drag.startRotY + dx * 0.012;
    targetRotX = THREE.MathUtils.clamp(drag.startRotX + dy * 0.005, -0.12, 0.38);
    idleTime = 0;
  };
  const endDrag = (event: PointerEvent, cancelled: boolean) => {
    if (!drag || drag.id !== event.pointerId) return;
    const wasTap = !cancelled && !drag.moved && performance.now() - drag.downAt < 500;
    drag = null;
    idleTime = 0;
    if (wasTap) react('heart');
  };
  const onPointerUp = (event: PointerEvent) => endDrag(event, false);
  const onPointerCancel = (event: PointerEvent) => endDrag(event, true);
  stage.addEventListener('pointerdown', onPointerDown);
  stage.addEventListener('pointermove', onPointerMove);
  stage.addEventListener('pointerup', onPointerUp);
  stage.addEventListener('pointercancel', onPointerCancel);

  const onActionClick = (event: Event) => {
    const action = (event.currentTarget as HTMLElement).dataset.bao3dAction;
    idleTime = 0;
    if (action === 'dance') {
      if (line) line.textContent = 'Bao đang nhảy cùng bạn ♬';
      if (!motionOff) {
        bounceT = 0;
        danceUntil = performance.now() + 900;
        spawnFx('star');
      }
      opts.onTap?.();
      return;
    }
    react('heart');
  };
  actionButtons.forEach((b) => b.addEventListener('click', onActionClick));

  syncLoop();

  return () => {
    stopLoop();
    observer.disconnect();
    resizeObserver.disconnect();
    document.removeEventListener('visibilitychange', onVisibility);
    stage.removeEventListener('pointerdown', onPointerDown);
    stage.removeEventListener('pointermove', onPointerMove);
    stage.removeEventListener('pointerup', onPointerUp);
    stage.removeEventListener('pointercancel', onPointerCancel);
    actionButtons.forEach((b) => b.removeEventListener('click', onActionClick));
    disposeObject3D(scene);
    renderer.dispose();
    renderer.domElement.remove();
  };
}

function disposeObject3D(root: import('three').Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as import('three').Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const material = mesh.material as import('three').Material | import('three').Material[] | undefined;
    if (Array.isArray(material)) {
      material.forEach((m) => disposeMaterial(m));
    } else if (material) {
      disposeMaterial(material);
    }
  });
}

function disposeMaterial(material: import('three').Material): void {
  const record = material as unknown as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    const value = record[key];
    if (value && typeof value === 'object' && 'isTexture' in value) {
      (value as import('three').Texture).dispose();
    }
  }
  material.dispose();
}
