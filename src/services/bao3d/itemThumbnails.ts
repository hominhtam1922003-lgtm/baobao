import * as THREE from 'three';
import type { WardrobeSlot } from '../db';
import { loadModularGlb } from './assetLoader';
import { getBao3DSpec } from './catalog3d';
import { disposeObject3D } from './clayMaterial';
import { buildProceduralItem, buildProceduralOutfitSleeves } from './proceduralItems';

const THUMB_SIZE = 208;
const thumbCache = new Map<string, string>();
const inFlight = new Map<string, Promise<string | null>>();

let sharedRenderer: THREE.WebGLRenderer | null = null;
let sharedScene: THREE.Scene | null = null;
let sharedCamera: THREE.PerspectiveCamera | null = null;
let renderQueue: Promise<void> = Promise.resolve();

function ensureThumbStudio(): {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
} | null {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;
  if (sharedRenderer && sharedScene && sharedCamera) {
    return { renderer: sharedRenderer, scene: sharedScene, camera: sharedCamera };
  }
  try {
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'default',
    });
    renderer.setPixelRatio(1);
    renderer.setSize(THUMB_SIZE, THUMB_SIZE, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;

    const scene = new THREE.Scene();
    const hemi = new THREE.HemisphereLight(0xfffbf2, 0xdff2ea, 1.35);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff7ea, 1.45);
    key.position.set(2.4, 3.2, 3.2);
    scene.add(key);

    const fill = new THREE.DirectionalLight(0xe6f7ff, 0.78);
    fill.position.set(-2.5, 1.6, 2.0);
    scene.add(fill);

    const rim = new THREE.DirectionalLight(0xffe6cc, 0.55);
    rim.position.set(0, 2.0, -2.8);
    scene.add(rim);

    const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 40);

    sharedRenderer = renderer;
    sharedScene = scene;
    sharedCamera = camera;
    return { renderer, scene, camera };
  } catch {
    return null;
  }
}

export function getCachedItemThumb(itemId: string): string | undefined {
  return thumbCache.get(itemId);
}

/**
 * Dựng & chụp ảnh studio 3D tách riêng DUY NHẤT món đồ (không có Bao)
 * khớp 100% với model 3D thật (GLB hoặc procedural PBR + tay áo/đôi giày) để hiển thị trong Tiệm Bao.
 */
export function renderItemStudioThumbnail(
  itemId: string,
  slot: WardrobeSlot,
): Promise<string | null> {
  const cached = thumbCache.get(itemId);
  if (cached) return Promise.resolve(cached);

  const existing = inFlight.get(itemId);
  if (existing) return existing;

  const task = new Promise<string | null>((resolve) => {
    renderQueue = renderQueue.then(async () => {
      const again = thumbCache.get(itemId);
      if (again) {
        resolve(again);
        return;
      }

      const studio = ensureThumbStudio();
      if (!studio) {
        resolve(null);
        return;
      }

      const spec = getBao3DSpec(itemId);
      let displayObj: THREE.Group | null = null;

      try {
        let baseObj: THREE.Group | null = null;
        if (spec?.glbPath) {
          baseObj = await loadModularGlb(spec.glbPath, { metallic: spec.metallic });
        }
        if (!baseObj) {
          baseObj = buildProceduralItem(itemId);
        }
        if (!baseObj) {
          resolve(null);
          return;
        }

        const root = new THREE.Group();

        if (slot === 'shoes') {
          // Hiển thị trọn đôi giày đặt chéo góc đẹp mắt (nếu GLB đã có sẵn cả đôi thì giữ nguyên)
          const hasPair =
            !!baseObj.getObjectByName('shoe_L') ||
            !!baseObj.getObjectByName('shoe_R') ||
            !!baseObj.getObjectByName('Shoe_L');
          if (hasPair) {
            root.add(baseObj);
          } else {
            const left = baseObj;
            const right = left.clone(true);
            if (spec?.glbPath && spec?.glbFit?.mirrorRight !== false) {
              right.scale.x *= -1;
            }
            left.position.set(-0.11, 0, 0.01);
            left.rotation.y = 0.22;
            right.position.set(0.11, 0, -0.02);
            right.rotation.y = -0.18;
            root.add(left, right);
          }
        } else if (slot === 'outfit' && !spec?.glbPath && spec?.socket !== 'socket_back') {
          // Hiển thị trọn áo kèm 2 tay áo 3D đồng trục đúng hướng xương tay (không có thân Bao)
          root.add(baseObj);
          const sleeves = buildProceduralOutfitSleeves(itemId, true);
          if (sleeves) {
            const dirL = new THREE.Vector3(-0.12, -0.071, 0.04).normalize();
            const dirR = new THREE.Vector3(0.12, -0.071, 0.04).normalize();
            sleeves.left.position.set(-0.3, 0.038, 0.026);
            sleeves.left.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dirL);
            sleeves.right.position.set(0.3, 0.038, 0.026);
            sleeves.right.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dirR);
            root.add(sleeves.left, sleeves.right);
          }
        } else {
          root.add(baseObj);
        }

        // Góc chụp 3/4 chuẩn studio cho từng loại vật phẩm
        const angleMap: Record<WardrobeSlot, { ry: number; rx: number }> = {
          hat: { ry: 0.34, rx: 0.16 },
          outfit: { ry: 0.24, rx: 0.08 },
          glasses: { ry: 0.2, rx: 0.06 },
          prop: { ry: 0.36, rx: 0.1 },
          shoes: { ry: 0.38, rx: 0.24 },
          xe: { ry: 0.62, rx: 0.2 },
          nha: { ry: 0.45, rx: 0.18 },
          bg: { ry: 0, rx: 0 },
          pose: { ry: 0, rx: 0 },
        };
        const ang = angleMap[slot] ?? { ry: 0.35, rx: 0.14 };
        root.rotation.set(ang.rx, ang.ry, 0);

        // Căn tâm hình học và tự tính khoảng cách camera vừa khít 82% khung ảnh
        root.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(root);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z, 0.05);

        const pivot = new THREE.Group();
        root.position.sub(center);
        pivot.add(root);
        displayObj = pivot;

        studio.scene.add(pivot);
        const dist = (maxDim * 0.5) / Math.tan(THREE.MathUtils.degToRad(15)) * 1.24;
        studio.camera.position.set(0, maxDim * 0.06, dist);
        studio.camera.lookAt(0, 0, 0);
        studio.renderer.clear();
        studio.renderer.render(studio.scene, studio.camera);

        const dataUrl = studio.renderer.domElement.toDataURL('image/png');
        thumbCache.set(itemId, dataUrl);
        resolve(dataUrl);
      } catch {
        resolve(null);
      } finally {
        if (displayObj && sharedScene) {
          sharedScene.remove(displayObj);
          disposeObject3D(displayObj);
        }
        inFlight.delete(itemId);
        await new Promise<void>((r) => window.setTimeout(r, 0));
      }
    });
  });

  inFlight.set(itemId, task);
  return task;
}
