import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { normalizeLoadedVinylMaterials } from './clayMaterial';
import {
  clearProbeGlbCache,
  MASTER_BAO_GLB_PATH,
  probeGlbAsset,
  resolveBaoGlbUrl,
} from './probeGlb';

export { MASTER_BAO_GLB_PATH, probeGlbAsset };

interface CachedGltfEntry {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  hasSkinnedMesh: boolean;
}

const gltfCache = new Map<string, Promise<CachedGltfEntry>>();
let sharedLoader: GLTFLoader | null = null;

function getGltfLoader(): GLTFLoader {
  if (sharedLoader) return sharedLoader;
  const loader = new GLTFLoader();
  const draco = new DRACOLoader();
  draco.setDecoderPath(`${import.meta.env.BASE_URL}draco/`);
  loader.setDRACOLoader(draco);
  sharedLoader = loader;
  return loader;
}

function loadCachedGltf(url: string): Promise<CachedGltfEntry> {
  let pending = gltfCache.get(url);
  if (!pending) {
    pending = getGltfLoader()
      .loadAsync(url)
      .then((gltf: GLTF) => {
        let hasSkinnedMesh = false;
        gltf.scene.traverse((obj) => {
          if (obj instanceof THREE.SkinnedMesh) hasSkinnedMesh = true;
        });
        return {
          scene: gltf.scene,
          animations: gltf.animations ?? [],
          hasSkinnedMesh,
        };
      })
      .catch((err) => {
        gltfCache.delete(url);
        throw err;
      });
    gltfCache.set(url, pending);
  }
  return pending;
}

function cloneEntryScene(entry: CachedGltfEntry): THREE.Group {
  const cloned = entry.hasSkinnedMesh
    ? (SkeletonUtils.clone(entry.scene) as THREE.Group)
    : entry.scene.clone(true);

  cloned.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.material = Array.isArray(obj.material)
        ? obj.material.map((m) => m.clone())
        : obj.material.clone();
    }
  });
  return cloned;
}

/** Tải nhân vật Bao Master (.glb có xương Mixamo hoặc tĩnh từ TRELLIS). */
export async function loadCharacterGlb(
  pathOrUrl = MASTER_BAO_GLB_PATH,
): Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] } | null> {
  const exists = await probeGlbAsset(pathOrUrl);
  if (!exists) return null;

  try {
    const entry = await loadCachedGltf(resolveBaoGlbUrl(pathOrUrl));
    const instance = cloneEntryScene(entry);
    normalizeLoadedVinylMaterials(instance, { isCharacter: true });
    return {
      scene: instance,
      animations: entry.animations.map((clip) => clip.clone()),
    };
  } catch {
    return null;
  }
}

/**
 * Tải model phụ kiện / trang phục .glb (hỗ trợ cả rigid mesh lẫn SkinnedMesh).
 * Tự chuẩn hóa chất liệu nhựa mịn Pop Mart và giữ ánh kim khi cần.
 */
export async function loadModularGlb(
  pathOrUrl: string,
  opts?: { metallic?: boolean; chromaHex?: string },
): Promise<THREE.Group | null> {
  const url = resolveBaoGlbUrl(pathOrUrl);
  try {
    const entry = await loadCachedGltf(url);
    const instance = cloneEntryScene(entry);
    normalizeLoadedVinylMaterials(instance, opts);
    return instance;
  } catch {
    return null;
  }
}

export function clearGlbCache(): void {
  gltfCache.clear();
  clearProbeGlbCache();
}
