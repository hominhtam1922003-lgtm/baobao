import * as THREE from 'three';
import { applyFabricTextureToMaterial, type BaoTextureKind } from './fabricTextures';

let sharedClayBump: THREE.CanvasTexture | null = null;
let sharedFaceTex: THREE.CanvasTexture | null = null;
let sharedTorsoTex: THREE.CanvasTexture | null = null;

/**
 * Texture nhiễu siêu mịn (128×128) mô phỏng độ lì mịn tự nhiên của đất nặn thủ công.
 */
function getClayBumpTexture(): THREE.CanvasTexture | null {
  if (sharedClayBump) return sharedClayBump;
  if (typeof document === 'undefined') return null;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  let seed = 4219;
  const nextRand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.floor(122 + nextRand() * 16);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  sharedClayBump = tex;
  return tex;
}

/**
 * Texture khuôn mặt đất nặn tán má hồng airbrush mịn trực tiếp lên da
 * (giống đúng chất đất nặn mềm của bao-base.webp, không còn cục má hồng nổi thô).
 * Lưu ý UV của SphereGeometry: mặt trước (+Z) nằm tại u = 0.25.
 */
export function getClayFaceTexture(): THREE.CanvasTexture | null {
  if (sharedFaceTex) return sharedFaceTex;
  if (typeof document === 'undefined') return null;

  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Nền kem đất nặn ấm nhẹ (trên sáng ấm, cằm hơi đổ bóng mềm)
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#FFFDF9');
  bg.addColorStop(0.68, '#FAF5EC');
  bg.addColorStop(1, '#EFE5D6');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Má hồng phấn tán mềm 2 bên (trục +Z là x = 0.25 * w = 128)
  const drawCheek = (cx: number, cy: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1.45, 0.92);
    const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
    grad.addColorStop(0, 'rgba(255, 134, 148, 0.72)');
    grad.addColorStop(0.45, 'rgba(255, 146, 158, 0.36)');
    grad.addColorStop(1, 'rgba(255, 158, 170, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawCheek(w * 0.155, h * 0.595);
  drawCheek(w * 0.345, h * 0.595);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  sharedFaceTex = tex;
  return tex;
}

/** Texture thân quả lê kem mịn với bóng cổ ấm nhẹ. */
export function getClayTorsoTexture(): THREE.CanvasTexture | null {
  if (sharedTorsoTex) return sharedTorsoTex;
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#E9DFCF');   // Bóng cổ mềm dưới cằm
  grad.addColorStop(0.18, '#FBF7F0');
  grad.addColorStop(0.75, '#FAF5EC');
  grad.addColorStop(1, '#EBE1D2');   // Bóng đáy bụng
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  sharedTorsoTex = tex;
  return tex;
}

export interface ClayMaterialOptions {
  color: number | string;
  roughness?: number;
  metalness?: number;
  emissive?: number | string;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
  clayBump?: boolean;
  doubleSided?: boolean;
  map?: THREE.Texture | null;
  clearcoat?: number;
  sheen?: number;
}

/**
 * Chuẩn vật liệu nhựa mịn lì Pop Mart dùng MeshPhysicalMaterial:
 * - Bề mặt trơn mịn mềm (không nhiễu đất nặn) khớp đồng bộ với `bao-master.glb`
 * - Có lớp sheen dịu và hỗ trợ clearcoat cho mắt/kính/kẹo hồ lô bóng đẹp.
 */
export function createClayMaterial(opts: ClayMaterialOptions): THREE.MeshPhysicalMaterial {
  const bump = opts.clayBump === true ? getClayBumpTexture() : null;
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(opts.color),
    roughness: opts.roughness !== undefined ? Math.min(opts.roughness, 0.68) : 0.58,
    metalness: opts.metalness ?? 0.0,
    sheen: opts.sheen ?? (opts.metalness && opts.metalness > 0.2 ? 0 : 0.18),
    sheenRoughness: 0.8,
    sheenColor: new THREE.Color(0xfff6eb),
    clearcoat: opts.clearcoat ?? 0,
    clearcoatRoughness: 0.12,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    side: opts.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
  });
  if (opts.map) {
    mat.map = opts.map;
  }
  if (bump) {
    mat.bumpMap = bump;
    mat.bumpScale = 0.0025;
  }
  if (opts.emissive !== undefined) {
    mat.emissive = new THREE.Color(opts.emissive);
    mat.emissiveIntensity = opts.emissiveIntensity ?? 0.35;
  }
  return mat;
}

const GLOSSY_PART_RE = /(eye|pupil|cornea|iris|lens|glass|gloss|highlight|bead)/i;

/**
 * Trần anisotropy cho texture của GLB tải ngoài. Engine đăng ký max thật của GPU
 * qua `setLoadedTextureAnisotropy()`; mặc định 8 (WebGL tự kẹp xuống mức GPU hỗ trợ).
 */
let loadedTextureAnisotropy = 8;

export function setLoadedTextureAnisotropy(maxAnisotropy: number): void {
  const v = Math.floor(Number(maxAnisotropy) || 0);
  if (v >= 1) loadedTextureAnisotropy = Math.min(4, v);
}

export function getLoadedTextureAnisotropy(): number {
  return loadedTextureAnisotropy;
}

const TEXTURE_SLOTS = [
  'map',
  'roughnessMap',
  'metalnessMap',
  'normalMap',
  'bumpMap',
  'emissiveMap',
  'aoMap',
  'alphaMap',
  'displacementMap',
  'lightMap',
  'clearcoatMap',
  'clearcoatRoughnessMap',
  'clearcoatNormalMap',
  'sheenColorMap',
  'sheenRoughnessMap',
  'specularIntensityMap',
  'specularColorMap',
  'transmissionMap',
  'thicknessMap',
  'iridescenceMap',
  'iridescenceThicknessMap',
] as const;

/**
 * Khôi phục lấy mẫu texture đầy đủ cho GLB tải ngoài: BẬT mipmaps (chống vỡ/nhoè
 * khi nhìn xa & xiên góc) + anisotropy cao (chống mờ xiên góc). Áp cho MỌI slot
 * texture của vật liệu, không riêng map màu.
 */
function applyLoadedTextureSampling(m: THREE.MeshStandardMaterial): void {
  const rec = m as unknown as Record<string, unknown>;
  for (const slot of TEXTURE_SLOTS) {
    const tex = rec[slot];
    if (tex instanceof THREE.Texture) {
      tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = loadedTextureAnisotropy;
      tex.needsUpdate = true;
    }
  }
}

/**
 * Chuẩn hóa toàn bộ vật liệu của một model .glb tải ngoài (từ TRELLIS/Mixamo/Blender)
 * theo chất liệu nhựa mịn lì Pop Mart (Soft-Matte Vinyl):
 * - Bề mặt trơn mịn (không hạt nhiễu đất nặn), ánh sáng mềm đều
 * - Tự giữ độ bóng long lanh cho mắt / kính và ánh kim cho phụ kiện kim loại.
 */
export function normalizeLoadedVinylMaterials(
  root: THREE.Object3D,
  opts?: { metallic?: boolean; chromaHex?: string; isCharacter?: boolean },
): void {
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const objName = obj.name || '';
    for (const m of mats) {
      if (!(m instanceof THREE.MeshStandardMaterial)) continue;
      const matName = m.name || '';
      const isGlossyEye = GLOSSY_PART_RE.test(objName) || GLOSSY_PART_RE.test(matName);
      // Lưu ý: file .glb từ TRELLIS.2 thường đặt metallicFactor = 1 kèm metalnessMap
      // (kênh Blue mới chứa độ kim loại thật), nên chỉ coi là kim loại khi đánh dấu metallic hoặc không dùng map.
      const isMetal = !!opts?.metallic || (m.metalness >= 0.45 && !m.metalnessMap);

      if (isGlossyEye && !opts?.metallic) {
        m.roughness = 0.08;
        m.metalness = 0.0;
        m.envMapIntensity = 1.1;
        if (m instanceof THREE.MeshPhysicalMaterial) {
          m.clearcoat = 1.0;
          m.clearcoatRoughness = 0.06;
        }
      } else if (!isMetal) {
        if (opts?.isCharacter) {
          // bao-master.glb (TRELLIS.2 xatlas): TẮT mipmaps + bỏ roughnessMap/metalnessMap loang lổ
          // để chống loang đốm trắng giữa các đảo UV sát nhau trên nền lông đen/trắng của Bao.
          m.roughnessMap = null;
          m.metalnessMap = null;
          m.roughness = 0.62;
          m.metalness = 0.0;
        } else {
          if (!m.roughnessMap) m.roughness = 0.62;
          if (!m.metalnessMap) m.metalness = 0.0;
        }
        m.envMapIntensity = 0.62;
        if (m instanceof THREE.MeshPhysicalMaterial) {
          m.sheen = Math.max(m.sheen, 0.16);
          m.sheenRoughness = 0.8;
        }
      } else {
        m.envMapIntensity = 1.0;
      }

      if (opts?.isCharacter) {
        if (m.map) {
          m.map.generateMipmaps = false;
          m.map.minFilter = THREE.LinearFilter;
          m.map.magFilter = THREE.LinearFilter;
          m.map.anisotropy = 1;
          m.map.needsUpdate = true;
        }
      } else {
        applyLoadedTextureSampling(m);
      }

      if (opts?.chromaHex && !obj.userData.keepOriginalColor) {
        m.color.set(opts.chromaHex);
      }
      m.needsUpdate = true;
    }
  });
}

/** Alias tương thích ngược cho tên hàm cũ. */
export const normalizeLoadedClayMaterials = normalizeLoadedVinylMaterials;

/** Áp dụng đổi màu Chroma tức thì lên các mesh có đánh dấu userData.chromaRole (giữ nguyên hoa văn vải/tre). */
export function applyChromaToObject(
  root: THREE.Object3D,
  primaryHex: string,
  accentHex?: string,
): void {
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const role = obj.userData.chromaRole as 'primary' | 'accent' | undefined;
    if (!role) return;
    const targetHex = role === 'accent' && accentHex ? accentHex : primaryHex;
    const fabric = obj.userData.fabricTexture as
      | { kind: BaoTextureKind; repeatX?: number; repeatY?: number; bumpScale?: number }
      | undefined;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (fabric && role === 'primary' && m instanceof THREE.MeshStandardMaterial) {
        applyFabricTextureToMaterial(
          m,
          fabric.kind,
          primaryHex,
          accentHex ?? '#FFD166',
          fabric.repeatX ?? 2,
          fabric.repeatY ?? 2,
          fabric.bumpScale ?? 0.012,
        );
      } else if (m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshBasicMaterial) {
        m.color.set(targetHex);
      }
    }
  });
}

/** Giải phóng bộ nhớ GPU gọn gàng khi tháo phụ kiện hoặc rời màn hình. */
export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
      obj.geometry.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m instanceof THREE.Material) {
          m.dispose();
        }
      }
    }
  });
}
