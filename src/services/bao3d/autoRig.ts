import * as THREE from 'three';

export type BaoEyelidMode = 'open' | 'closed' | 'happy';

export interface BaoEyelidsHandle {
  group: THREE.Group;
  setMode: (mode: BaoEyelidMode) => void;
}

export interface AutoRigResult {
  skeleton: THREE.Skeleton;
  bones: Map<string, THREE.Bone>;
  rootBone: THREE.Bone;
  headBone: THREE.Bone;
  skinnedMeshes: THREE.SkinnedMesh[];
  eyelids: BaoEyelidsHandle;
}

interface CachedAutoRigWeights {
  skinIndices: Uint16Array;
  skinWeights: Float32Array;
}

/**
 * Thứ tự 11 xương tiêu chuẩn (tương thích Mixamo naming trong glbRig.ts)
 * dựng trong không gian `characterPivot` đã chuẩn hóa chiều cao 1.04m, chân tại y = 0.
 */
const BONE_INDEX = {
  Hips: 0,
  Spine: 1,
  Head: 2,
  LeftArm: 3,
  LeftHand: 4,
  RightArm: 5,
  RightHand: 6,
  LeftUpLeg: 7,
  LeftFoot: 8,
  RightUpLeg: 9,
  RightFoot: 10,
} as const;

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Tạo bộ mí mắt 3D gắn trực tiếp lên xương Head theo đúng tọa độ bề mặt mắt
 * đo thực tế trên `bao-master.glb` (x = ±0.098, y = 0.728, z = 0.224, nằm gọn sau kính z = 0.278).
 * Hỗ trợ: mở mắt (`open`), nhắm mắt ngủ/chớp (`closed` — ︶ ︶), híp mắt cười khi vuốt đầu (`happy` — ◠ ◠).
 */
export function buildBaoEyelids(headBone: THREE.Bone, bounds: { height: number }): BaoEyelidsHandle {
  const h = bounds.height || 1.04;
  const headWorldY = headBone.getWorldPosition(new THREE.Vector3()).y;
  const eyeLocalY = h * 0.702 - headWorldY; // y ≈ 0.730m

  const group = new THREE.Group();
  group.name = 'BaoEyelidsGroup';
  group.visible = false;

  const patchMat = new THREE.MeshStandardMaterial({
    color: 0x1d1c21,
    roughness: 0.65,
    metalness: 0.02,
  });
  const lineMat = new THREE.MeshBasicMaterial({
    color: 0xfff3df,
  });

  const closedLines: THREE.Mesh[] = [];
  const happyLines: THREE.Mesh[] = [];

  for (const side of [-1, 1] as const) {
    const eyeSocket = new THREE.Group();
    eyeSocket.position.set(side * 0.096, eyeLocalY, 0.225);
    eyeSocket.rotation.y = side * 0.3;
    eyeSocket.rotation.x = -0.05;

    // Miếng che mắt hình bầu dục đen lì trùng màu quầng mắt gấu trúc
    const cover = new THREE.Mesh(new THREE.SphereGeometry(0.056, 14, 10), patchMat);
    cover.scale.set(1.06, 0.96, 0.26);
    cover.raycast = () => {};
    eyeSocket.add(cover);

    // Đường cong nhắm mắt ngủ / chớp mắt (︶)
    const closedArc = new THREE.Mesh(
      new THREE.TorusGeometry(0.031, 0.0048, 8, 18, Math.PI),
      lineMat,
    );
    closedArc.position.set(0, 0.006, 0.015);
    closedArc.rotation.z = Math.PI;
    closedArc.raycast = () => {};
    eyeSocket.add(closedArc);
    closedLines.push(closedArc);

    // Đường cong híp mắt cười thích thú (◠)
    const happyArc = new THREE.Mesh(
      new THREE.TorusGeometry(0.031, 0.0048, 8, 18, Math.PI),
      lineMat,
    );
    happyArc.position.set(0, -0.008, 0.015);
    happyArc.visible = false;
    happyArc.raycast = () => {};
    eyeSocket.add(happyArc);
    happyLines.push(happyArc);

    group.add(eyeSocket);
  }

  headBone.add(group);

  let currentMode: BaoEyelidMode = 'open';
  return {
    group,
    setMode(mode: BaoEyelidMode) {
      if (mode === currentMode) return;
      currentMode = mode;
      if (mode === 'open') {
        group.visible = false;
        return;
      }
      group.visible = true;
      const isHappy = mode === 'happy';
      for (const m of closedLines) m.visible = !isHappy;
      for (const m of happyLines) m.visible = isHappy;
    },
  };
}

/**
 * Tạo 3 hitbox siêu nhẹ (~96 tam giác) gắn trực tiếp vào xương Head / Spine / Hips
 * để Raycaster không bao giờ phải chạy CPU-skinning trên lưới 292.000 tam giác mỗi khi rê chuột.
 */
function attachLightweightHitboxes(
  headBone: THREE.Bone,
  spineBone: THREE.Bone,
  hipsBone: THREE.Bone,
  bounds: { height: number },
): void {
  const h = bounds.height || 1.04;
  const hitMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    colorWrite: false,
  });

  const headHit = new THREE.Mesh(new THREE.SphereGeometry(0.285 * (h / 1.04), 10, 8), hitMat);
  headHit.name = 'BaoHitbox_Head';
  headHit.position.set(0, 0.24 * (h / 1.04), 0.02);
  headHit.userData.tapZone = 'head';
  headBone.add(headHit);

  const bellyHit = new THREE.Mesh(new THREE.SphereGeometry(0.245 * (h / 1.04), 10, 8), hitMat);
  bellyHit.name = 'BaoHitbox_Belly';
  bellyHit.position.set(0, -0.04 * (h / 1.04), 0.01);
  bellyHit.userData.tapZone = 'belly';
  spineBone.add(bellyHit);

  const feetHit = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.16, 10), hitMat);
  feetHit.name = 'BaoHitbox_Feet';
  feetHit.position.set(0, -0.11 * (h / 1.04), 0.01);
  feetHit.userData.tapZone = 'feet';
  hipsBone.add(feetHit);
}

/**
 * Tạo hệ 11 xương phân cấp khớp chính xác với lát cắt đo thực tế của `bao-master.glb`:
 * - Cổ tại y = 0.53m, nách tại |x| = 0.23m / y = 0.41m, háng chân tại y = 0.12m.
 * - Bàn tay & bàn chân trùng khớp 100% vị trí socket phụ kiện ở tư thế nghỉ.
 */
function buildAutoBoneHierarchy(bounds: { width: number; height: number; depth: number }): {
  boneList: THREE.Bone[];
  bonesByCanon: Map<string, THREE.Bone>;
  rootBone: THREE.Bone;
  spineBone: THREE.Bone;
  headBone: THREE.Bone;
} {
  const h = bounds.height || 1.04;
  const w = bounds.width || 0.845;
  const scaleH = h / 1.04;

  const hipsY = 0.19 * scaleH;
  const spineY = 0.34 * scaleH;
  const headY = 0.53 * scaleH;
  const shoulderX = Math.min(w * 0.268, 0.228);
  const shoulderY = 0.415 * scaleH;
  const handX = w * 0.47;
  const handY = h * 0.285;
  const legX = Math.min(w * 0.145, 0.12);
  const legY = 0.125 * scaleH;
  const footX = Math.min(w * 0.15, 0.125);

  const mkBone = (name: string, x: number, y: number, z: number): THREE.Bone => {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(x, y, z);
    return b;
  };

  const hips = mkBone('Hips', 0, hipsY, 0);
  const spine = mkBone('Spine', 0, spineY - hipsY, 0);
  const head = mkBone('Head', 0, headY - spineY, 0.005);

  const leftArm = mkBone('LeftArm', -shoulderX, shoulderY - spineY, 0.01);
  const leftHand = mkBone('LeftHand', -(handX - shoulderX), handY - shoulderY, 0.045);

  const rightArm = mkBone('RightArm', shoulderX, shoulderY - spineY, 0.01);
  const rightHand = mkBone('RightHand', handX - shoulderX, handY - shoulderY, 0.045);

  const leftUpLeg = mkBone('LeftUpLeg', -legX, legY - hipsY, 0.005);
  const leftFoot = mkBone('LeftFoot', -(footX - legX), 0.036 - legY, 0.013);

  const rightUpLeg = mkBone('RightUpLeg', legX, legY - hipsY, 0.005);
  const rightFoot = mkBone('RightFoot', footX - legX, 0.036 - legY, 0.013);

  hips.add(spine, leftUpLeg, rightUpLeg);
  spine.add(head, leftArm, rightArm);
  leftArm.add(leftHand);
  rightArm.add(rightHand);
  leftUpLeg.add(leftFoot);
  rightUpLeg.add(rightFoot);

  const boneList: THREE.Bone[] = [
    hips,
    spine,
    head,
    leftArm,
    leftHand,
    rightArm,
    rightHand,
    leftUpLeg,
    leftFoot,
    rightUpLeg,
    rightFoot,
  ];

  const bonesByCanon = new Map<string, THREE.Bone>([
    ['hips', hips],
    ['spine', spine],
    ['spine1', spine],
    ['spine2', spine],
    ['head', head],
    ['leftarm', leftArm],
    ['lefthand', leftHand],
    ['rightarm', rightArm],
    ['righthand', rightHand],
    ['leftupleg', leftUpLeg],
    ['leftfoot', leftFoot],
    ['rightupleg', rightUpLeg],
    ['rightfoot', rightFoot],
  ]);

  return { boneList, bonesByCanon, rootBone: hips, spineBone: spine, headBone: head };
}

/**
 * Tính trọng số xương chính xác theo lát cắt giải phẫu đo được trên `bao-master.glb`:
 * - Phần bụng quả lê (y < 0.25m, |x| <= 0.25m) có trọng số tay = 0 tuyệt đối → không bao giờ kéo nhọn hông.
 * - Đường biên nách chéo tách sạch tay khỏi thân từ (|x| = 0.252, y = 0.34) lên (|x| = 0.18, y = 0.50).
 * - Phần chân chuyển mượt ngay nếp đùi (y = 0.09..0.155m) để ngồi/đi bộ không bị gãy mép bụng.
 */
function computeAutoSkinWeights(
  geo: THREE.BufferGeometry,
  toCharacterMatrix: THREE.Matrix4,
  bounds: { width: number; height: number; depth: number },
): CachedAutoRigWeights {
  const cacheKey = '__baoAutoRigWeightsV3';
  const existing = geo.userData[cacheKey] as CachedAutoRigWeights | undefined;
  const posAttr = geo.getAttribute('position') as THREE.BufferAttribute | undefined;
  if (!posAttr) {
    return { skinIndices: new Uint16Array(0), skinWeights: new Float32Array(0) };
  }
  if (existing && existing.skinIndices.length === posAttr.count * 4) {
    return existing;
  }

  const count = posAttr.count;
  const skinIndices = new Uint16Array(count * 4);
  const skinWeights = new Float32Array(count * 4);

  const scaleH = Math.max(bounds.height, 0.2) / 1.04;
  const scaleW = Math.max(bounds.width, 0.2) / 0.845;
  const shoulderX = 0.228 * scaleW;
  const handX = 0.397 * scaleW;
  const armSpanX = Math.max(handX - shoulderX, 0.08);

  const v = new THREE.Vector3();
  const rawW = new Float32Array(11);

  for (let i = 0; i < count; i++) {
    v.fromBufferAttribute(posAttr, i).applyMatrix4(toCharacterMatrix);
    const vx = v.x;
    const vy = v.y;
    const absX = Math.abs(vx);
    const yNorm = vy / scaleH; // quy về thang 0..1.04m thực tế

    rawW.fill(0);

    // 1. Đầu & tai (cổ nằm chuẩn tại y = 0.53m)
    const headMask = smoothstep(0.505, 0.555, yNorm);

    // 2. Hai cánh tay & chóp bàn tay — tận dụng khoảng trống 3..13cm giữa bụng (|x|<=0.242) và tay (|x|>=0.272)
    // Hạ đáy dọc xuống 0.18..0.21 để toàn bộ chóp tay (minY=0.2507) nhận đủ 100% trọng số tay, không bị kéo rũ,
    // trong khi bụng/hông (|x|<=0.242) vẫn có armLateralMask = 0 tuyệt đối!
    const armVerticalMask = (1 - headMask) * smoothstep(0.18, 0.21, yNorm);
    let torsoEdgeX: number;
    let armBlendWidth: number;
    if (yNorm <= 0.32) {
      torsoEdgeX = 0.246 * scaleW;
      armBlendWidth = 0.024 * scaleW; // nằm gọn trong khe trống 0.242..0.272
    } else {
      const shoulderT = THREE.MathUtils.clamp((yNorm - 0.32) / (0.50 - 0.32), 0, 1);
      torsoEdgeX = (0.244 - shoulderT * 0.066) * scaleW;
      armBlendWidth = 0.044 * scaleW;
    }
    const armLateralMask = smoothstep(torsoEdgeX, torsoEdgeX + armBlendWidth, absX);
    const armMask = armVerticalMask * armLateralMask;

    // 3. Hai chân (2 chân tách rời ở y <= 0.11m, nối vào hông tại y = 0.11..0.155m)
    const legMask = (1 - smoothstep(0.088, 0.155, yNorm)) * (1 - armMask);

    // 4. Phần thân lõi (bụng dưới = Hips, thân trên = Spine)
    const coreMask = Math.max(0, 1 - headMask - armMask - legMask);
    const spineRatio = smoothstep(0.21, 0.36, yNorm);

    rawW[BONE_INDEX.Head] = headMask;
    rawW[BONE_INDEX.Spine] = coreMask * spineRatio;
    rawW[BONE_INDEX.Hips] = coreMask * (1 - spineRatio);

    if (armMask > 1e-4) {
      const tAlongArm = THREE.MathUtils.clamp((absX - shoulderX) / armSpanX, 0, 1);
      const handRatio = smoothstep(0.68, 0.94, tAlongArm);
      if (vx >= 0) {
        rawW[BONE_INDEX.RightArm] += armMask * (1 - handRatio);
        rawW[BONE_INDEX.RightHand] += armMask * handRatio;
      } else {
        rawW[BONE_INDEX.LeftArm] += armMask * (1 - handRatio);
        rawW[BONE_INDEX.LeftHand] += armMask * handRatio;
      }
    }

    if (legMask > 1e-4) {
      const rightSide = smoothstep(-0.022 * scaleW, 0.022 * scaleW, vx);
      const leftSide = 1 - rightSide;
      const footRatio = 1 - smoothstep(0.038, 0.088, yNorm);
      if (leftSide > 1e-4) {
        rawW[BONE_INDEX.LeftUpLeg] += legMask * leftSide * (1 - footRatio);
        rawW[BONE_INDEX.LeftFoot] += legMask * leftSide * footRatio;
      }
      if (rightSide > 1e-4) {
        rawW[BONE_INDEX.RightUpLeg] += legMask * rightSide * (1 - footRatio);
        rawW[BONE_INDEX.RightFoot] += legMask * rightSide * footRatio;
      }
    }

    // Chọn tối đa 4 xương trọng số lớn nhất cho mỗi đỉnh
    let i0 = 0;
    let i1 = 0;
    let i2 = 0;
    let i3 = 0;
    let w0 = -1;
    let w1 = -1;
    let w2 = -1;
    let w3 = -1;

    for (let b = 0; b < 11; b++) {
      const wb = rawW[b];
      if (wb <= 1e-5) continue;
      if (wb > w0) {
        w3 = w2;
        i3 = i2;
        w2 = w1;
        i2 = i1;
        w1 = w0;
        i1 = i0;
        w0 = wb;
        i0 = b;
      } else if (wb > w1) {
        w3 = w2;
        i3 = i2;
        w2 = w1;
        i2 = i1;
        w1 = wb;
        i1 = b;
      } else if (wb > w2) {
        w3 = w2;
        i3 = i2;
        w2 = wb;
        i2 = b;
      } else if (wb > w3) {
        w3 = wb;
        i3 = b;
      }
    }

    const cw0 = w0 > 0 ? w0 : 1;
    const cw1 = w1 > 0 ? w1 : 0;
    const cw2 = w2 > 0 ? w2 : 0;
    const cw3 = w3 > 0 ? w3 : 0;
    const sum = cw0 + cw1 + cw2 + cw3 || 1;

    const base = i * 4;
    skinIndices[base] = w0 > 0 ? i0 : BONE_INDEX.Hips;
    skinIndices[base + 1] = cw1 > 0 ? i1 : 0;
    skinIndices[base + 2] = cw2 > 0 ? i2 : 0;
    skinIndices[base + 3] = cw3 > 0 ? i3 : 0;

    skinWeights[base] = cw0 / sum;
    skinWeights[base + 1] = cw1 / sum;
    skinWeights[base + 2] = cw2 / sum;
    skinWeights[base + 3] = cw3 / sum;
  }

  const cached: CachedAutoRigWeights = { skinIndices, skinWeights };
  geo.userData[cacheKey] = cached;
  return cached;
}

/**
 * Tự động chuyển đổi file `bao-master.glb` dạng tượng tĩnh (0 xương) thành `SkinnedMesh`
 * chạy hoàn toàn trên GPU với hệ 11 xương + 3 hitbox nhẹ chống lag + mí mắt 3D động.
 */
export function autoRigStaticBao(
  characterPivot: THREE.Group,
  loadedScene: THREE.Group,
  bounds: { width: number; height: number; depth: number },
): AutoRigResult | null {
  const staticMeshes: THREE.Mesh[] = [];
  loadedScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh && !(obj instanceof THREE.SkinnedMesh)) {
      const pos = obj.geometry?.getAttribute('position');
      if (pos && pos.count > 0) {
        staticMeshes.push(obj);
      }
    }
  });
  if (staticMeshes.length === 0) return null;

  const { boneList, bonesByCanon, rootBone, spineBone, headBone } = buildAutoBoneHierarchy(bounds);
  characterPivot.add(rootBone);
  characterPivot.updateMatrixWorld(true);

  const charInvWorld = characterPivot.matrixWorld.clone().invert();
  const skeleton = new THREE.Skeleton(boneList);
  const skinnedMeshes: THREE.SkinnedMesh[] = [];

  for (const mesh of staticMeshes) {
    const parent = mesh.parent;
    if (!parent) continue;

    const toCharacter = new THREE.Matrix4().multiplyMatrices(charInvWorld, mesh.matrixWorld);
    const weights = computeAutoSkinWeights(mesh.geometry, toCharacter, bounds);

    const skinnedGeo = mesh.geometry.clone();
    skinnedGeo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(weights.skinIndices, 4));
    skinnedGeo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights.skinWeights, 4));

    const skinned = new THREE.SkinnedMesh(skinnedGeo, mesh.material);
    skinned.name = mesh.name;
    skinned.position.copy(mesh.position);
    skinned.quaternion.copy(mesh.quaternion);
    skinned.scale.copy(mesh.scale);
    skinned.castShadow = mesh.castShadow;
    skinned.receiveShadow = mesh.receiveShadow;
    skinned.userData = { ...mesh.userData };
    skinned.frustumCulled = false;
    // Tắt CPU-skinning raycast trên lưới 292k tam giác để tránh giật khung hình khi rê chuột;
    // tương tác chạm/hover đi qua 3 hitbox siêu nhẹ gắn trên xương Head / Spine / Hips.
    skinned.raycast = () => {};

    parent.add(skinned);
    parent.remove(mesh);
    skinned.updateMatrixWorld(true);
    skinned.bind(skeleton);
    skinnedMeshes.push(skinned);
  }

  if (skinnedMeshes.length === 0) {
    characterPivot.remove(rootBone);
    return null;
  }

  attachLightweightHitboxes(headBone, spineBone, rootBone, bounds);
  const eyelids = buildBaoEyelids(headBone, bounds);

  return {
    skeleton,
    bones: bonesByCanon,
    rootBone,
    headBone,
    skinnedMeshes,
    eyelids,
  };
}
