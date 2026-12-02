import * as THREE from 'three';
import { autoRigStaticBao, type BaoEyelidsHandle } from './autoRig';
import type { WardrobeSlot } from '../db';
import type { Bao3DItemSpec, BaoAnimKind, BaoSocketName, BaoTapZone } from './types';

export interface BaoGlbRigHandle {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  characterPivot: THREE.Group;
  sockets: Record<BaoSocketName, THREE.Group>;
  outfitMount: THREE.Group;
  /** Ngàm tay áo đồng trục xương tay (tâm đoạn vai→cổ tay, trục -Y hướng ra cổ tay, scale 1:1 mét). */
  sleeveMountL: THREE.Group;
  sleeveMountR: THREE.Group;
  /** Ngàm má áp sát bề mặt má trái/phải (trục +Z hướng đúng pháp tuyến ngoài của má, scale 1:1 mét). */
  cheekMountL: THREE.Group;
  cheekMountR: THREE.Group;
  vehicleMount: THREE.Group;
  roomMount: THREE.Group;
  bones: Map<string, THREE.Bone>;
  skeleton: THREE.Skeleton | null;
  autoRigged: boolean;
  headBone: THREE.Bone | null;
  eyelids: BaoEyelidsHandle | null;
  bodyMeshes: THREE.Mesh[];
  mixer: THREE.AnimationMixer | null;
  actions: Partial<Record<BaoAnimKind, THREE.AnimationAction>>;
  clipNames: string[];
  activeAction: THREE.AnimationAction | null;
  playAction: (kind: BaoAnimKind, opts?: { loop?: boolean; fadeSec?: number }) => boolean;
}

export interface BuildGlbRigOptions {
  /** Bật GPU Auto-Rig 11 xương khi file .glb là tượng tĩnh (0 xương) để Bao cử động & tạo pose mượt. */
  autoRigStatic?: boolean;
}

const TARGET_CHARACTER_HEIGHT = 1.04;

const SOCKET_NAMES: BaoSocketName[] = [
  'socket_hat',
  'socket_glasses',
  'socket_hand_R',
  'socket_hand_L',
  'socket_back',
  'socket_foot_L',
  'socket_foot_R',
  'socket_seat',
];

/** Chuẩn hóa tên xương (bỏ tiền tố mixamorig, DEF-, ORG-, ký tự phân cách) để khớp chéo giữa các file .glb. */
export function canonicalBoneName(raw: string): string {
  return raw
    .replace(/^mixamorig[:_\-.]?/i, '')
    .replace(/^(armature|rig|def|org|mch|jnt)[:_\-.]+/i, '')
    .replace(/[^a-z0-9]/gi, '')
    .toLowerCase();
}

export function findBoneByCandidates(
  bones: Map<string, THREE.Bone>,
  candidates: string[],
): THREE.Bone | null {
  for (const name of candidates) {
    const canon = canonicalBoneName(name);
    const direct = bones.get(canon);
    if (direct) return direct;
  }
  for (const name of candidates) {
    const canon = canonicalBoneName(name);
    for (const [key, bone] of bones.entries()) {
      if (key.includes(canon)) return bone;
    }
  }
  return null;
}

export function classifyAnimationClipName(name: string): BaoAnimKind | null {
  const n = name.toLowerCase();
  if (/(sit|drive|ride|chair|seat)/.test(n)) return 'sit';
  if (/(wav(?:e|ing)|greet|hello|salute)/.test(n)) return 'wave';
  if (/(victory|celebrate|happy|jump|dance|cheer|clap|win)/.test(n)) return 'celebrate';
  if (/(nod|laugh|shy|tickle|react|bow|pet)/.test(n)) return 'react';
  if (/(idle|breath|stand|wait|default)/.test(n)) return 'idle';
  return null;
}

function guessTapZone(name: string, normalizedY: number): BaoTapZone {
  const n = name.toLowerCase();
  if (/(head|face|ear|nose|eye|mouth|hat|hair)/.test(n)) return 'head';
  if (/(foot|shoe|leg|toe|ankle)/.test(n)) return 'feet';
  if (/(belly|torso|chest|body|tummy|waist|spine)/.test(n)) return 'belly';
  if (normalizedY >= 0.56) return 'head';
  if (normalizedY <= 0.18) return 'feet';
  return 'belly';
}

/**
 * Tạo socket tự động nếu file bao-master.glb chưa đặt sẵn Empty `socket_*` trong Blender.
 * Ưu tiên gắn trực tiếp vào xương Mixamo để phụ kiện đi theo cử động thật; nếu model tĩnh
 * (mới xuất từ TRELLIS) thì neo theo tỷ lệ khung chuẩn hóa cao 1.04m.
 */
function ensureSocket(
  name: BaoSocketName,
  existingSockets: Map<string, THREE.Object3D>,
  bones: Map<string, THREE.Bone>,
  characterPivot: THREE.Group,
  modelScale: number,
  bounds: { width: number; height: number; depth: number },
  autoRigged: boolean,
): THREE.Group {
  const socketGroup = new THREE.Group();
  socketGroup.name = name;

  const authored = existingSockets.get(name.toLowerCase());
  if (authored) {
    authored.add(socketGroup);
    return socketGroup;
  }

  // Bù tỷ lệ nếu gắn trực tiếp vào xương bên trong model đã được scale
  const invScale = autoRigged ? 1 : modelScale > 1e-4 ? 1 / modelScale : 1;
  const h = bounds.height;
  const w = bounds.width;
  const d = bounds.depth;

  const attachToAutoBone = (
    bone: THREE.Bone | null,
    targetCharPos: [number, number, number],
    socketScale = 1,
  ): boolean => {
    if (!bone) return false;
    const boneWorld = new THREE.Vector3().setFromMatrixPosition(bone.matrixWorld);
    socketGroup.position.set(
      targetCharPos[0] - boneWorld.x,
      targetCharPos[1] - boneWorld.y,
      targetCharPos[2] - boneWorld.z,
    );
    socketGroup.scale.setScalar(socketScale);
    bone.add(socketGroup);
    return true;
  };

  const attachToBone = (bone: THREE.Bone | null, localOffset: [number, number, number]): boolean => {
    if (!bone) return false;
    socketGroup.position.set(
      localOffset[0] * invScale,
      localOffset[1] * invScale,
      localOffset[2] * invScale,
    );
    socketGroup.scale.setScalar(invScale);
    bone.add(socketGroup);
    return true;
  };

  switch (name) {
    case 'socket_hat': {
      const head = findBoneByCandidates(bones, ['HeadTop_End', 'Head']);
      if (autoRigged) {
        // Đo thực tế bao-master.glb: tâm đỉnh sọ giữa 2 tai tại (0, 0.915, -0.015), scale 1:1 mét
        if (attachToAutoBone(head, [0, h * 0.88, -0.015], 1)) break;
      }
      if (!attachToBone(head, [0, h * 0.24, -0.015])) {
        socketGroup.position.set(0, h * 0.88, -0.015);
        characterPivot.add(socketGroup);
      }
      break;
    }
    case 'socket_glasses': {
      const head = findBoneByCandidates(bones, ['Head']);
      if (autoRigged) {
        // Đo thực tế bao-master.glb: sống mũi ngang mắt tại y = 0.725m, bề mặt z = +0.260m (+1.2cm thoáng = +0.272m)
        if (attachToAutoBone(head, [0, h * 0.697, Math.min(d * 0.48, 0.272)], 1)) break;
      }
      if (!attachToBone(head, [0, h * 0.08, d * 0.47])) {
        socketGroup.position.set(0, h * 0.697, Math.min(d * 0.48, 0.272));
        characterPivot.add(socketGroup);
      }
      break;
    }
    case 'socket_hand_R': {
      const handR = findBoneByCandidates(bones, ['RightHand', 'Hand_R', 'HandR', 'Wrist_R']);
      if (autoRigged) {
        // Đo thực tế bàn tay phải dáng chữ A: điểm cầm nắm tại (+0.395, 0.296, +0.055)
        if (attachToAutoBone(handR, [w * 0.468, h * 0.285, 0.055], 1)) break;
      }
      if (!attachToBone(handR, [0, 0, 0.04])) {
        socketGroup.position.set(w * 0.468, h * 0.285, 0.055);
        characterPivot.add(socketGroup);
      }
      break;
    }
    case 'socket_hand_L': {
      const handL = findBoneByCandidates(bones, ['LeftHand', 'Hand_L', 'HandL', 'Wrist_L']);
      if (autoRigged) {
        if (attachToAutoBone(handL, [-w * 0.468, h * 0.285, 0.055], 1)) break;
      }
      if (!attachToBone(handL, [0, 0, 0.04])) {
        socketGroup.position.set(-w * 0.468, h * 0.285, 0.055);
        characterPivot.add(socketGroup);
      }
      break;
    }
    case 'socket_back': {
      const spine = findBoneByCandidates(bones, ['Spine2', 'UpperChest', 'Chest', 'Spine1', 'Spine']);
      if (autoRigged) {
        // Đo thực tế mặt lưng trên (trên đuôi y=0.21..0.30): y = 0.375m, z = -0.230m
        if (attachToAutoBone(spine, [0, h * 0.36, -Math.min(d * 0.405, 0.23)], 1)) break;
      }
      if (!attachToBone(spine, [0, 0.02, -d * 0.395])) {
        socketGroup.position.set(0, h * 0.36, -Math.min(d * 0.405, 0.23));
        characterPivot.add(socketGroup);
      }
      break;
    }
    case 'socket_foot_L': {
      const footL = findBoneByCandidates(bones, ['LeftFoot', 'Foot_L', 'FootL']);
      if (autoRigged) {
        // Đo thực tế bàn chân trái: tâm đế tiếp đất (x = -0.120, y = 0.000, z = -0.011), rộng 0.170m, dài 0.200m
        if (attachToAutoBone(footL, [-Math.min(w * 0.144, 0.12), 0, -0.011], 1)) break;
      }
      if (!attachToBone(footL, [0, -0.036, -0.011])) {
        socketGroup.position.set(-Math.min(w * 0.144, 0.12), 0, -0.011);
        characterPivot.add(socketGroup);
      }
      break;
    }
    case 'socket_foot_R': {
      const footR = findBoneByCandidates(bones, ['RightFoot', 'Foot_R', 'FootR']);
      if (autoRigged) {
        // Đo thực tế bàn chân phải: tâm đế tiếp đất (x = +0.120, y = 0.000, z = -0.011), rộng 0.168m, dài 0.199m
        if (attachToAutoBone(footR, [Math.min(w * 0.144, 0.12), 0, -0.011], 1)) break;
      }
      if (!attachToBone(footR, [0, -0.036, -0.011])) {
        socketGroup.position.set(Math.min(w * 0.144, 0.12), 0, -0.011);
        characterPivot.add(socketGroup);
      }
      break;
    }
    case 'socket_seat': {
      const hips = findBoneByCandidates(bones, ['Hips', 'Pelvis']);
      if (autoRigged && attachToAutoBone(hips, [0, 0.22, 0], 1)) {
        break;
      }
      socketGroup.position.set(0, 0.22, 0);
      characterPivot.add(socketGroup);
      break;
    }
  }

  return socketGroup;
}

/**
 * Đóng gói file `bao-master.glb` (đã rig Mixamo hoặc bản mịn từ TRELLIS)
 * thành rig chuẩn của Bao3DController:
 * - Tự chuẩn hóa chiều cao về 1.04m, chân chạm đất y = 0, tâm X/Z = 0
 * - Tự nhận diện hệ xương + SkinnedMesh + 8 socket gắn phụ kiện
 * - Tự nạp AnimationMixer với chuyển cảnh mượt crossFadeTo.
 */
export function buildGlbBaoRig(
  loadedScene: THREE.Group,
  animations: THREE.AnimationClip[],
  opts?: BuildGlbRigOptions,
): BaoGlbRigHandle {
  const root = new THREE.Group();
  root.name = 'BaoGlbRoot';

  const bodyPivot = new THREE.Group();
  bodyPivot.name = 'BaoBodyPivot';
  root.add(bodyPivot);

  const characterPivot = new THREE.Group();
  characterPivot.name = 'BaoCharacterPivot';
  bodyPivot.add(characterPivot);

  // 1. Tính kích thước gốc và chuẩn hóa về cao 1.04m, chân đứng y = 0
  loadedScene.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(loadedScene);
  const rawSize = new THREE.Vector3();
  const rawCenter = new THREE.Vector3();
  rawBox.getSize(rawSize);
  rawBox.getCenter(rawCenter);

  const rawHeight = rawSize.y > 1e-4 ? rawSize.y : 1;
  const modelScale = TARGET_CHARACTER_HEIGHT / rawHeight;
  loadedScene.scale.multiplyScalar(modelScale);
  loadedScene.updateMatrixWorld(true);

  const normBox = new THREE.Box3().setFromObject(loadedScene);
  const normCenter = new THREE.Vector3();
  const normSize = new THREE.Vector3();
  normBox.getCenter(normCenter);
  normBox.getSize(normSize);

  loadedScene.position.x -= normCenter.x;
  loadedScene.position.z -= normCenter.z;
  loadedScene.position.y -= normBox.min.y;
  characterPivot.add(loadedScene);
  characterPivot.updateMatrixWorld(true);

  // 2. Quét xương, SkinnedMesh, socket có sẵn trong Blender và gán vùng chạm
  let bones = new Map<string, THREE.Bone>();
  const existingSockets = new Map<string, THREE.Object3D>();
  let bodyMeshes: THREE.Mesh[] = [];
  let skeleton: THREE.Skeleton | null = null;
  let eyelids: BaoEyelidsHandle | null = null;
  let autoRigged = false;

  loadedScene.traverse((obj) => {
    const lowName = obj.name.toLowerCase();
    if (lowName.startsWith('socket_')) {
      existingSockets.set(lowName, obj);
    }
    if (obj instanceof THREE.Bone) {
      const canon = canonicalBoneName(obj.name);
      if (canon && !bones.has(canon)) {
        bones.set(canon, obj);
      }
    }
    if (obj instanceof THREE.SkinnedMesh && !skeleton && obj.skeleton) {
      skeleton = obj.skeleton;
    }
    if (obj instanceof THREE.Mesh) {
      bodyMeshes.push(obj);
      const meshBox = new THREE.Box3().setFromObject(obj);
      const midY = (meshBox.min.y + meshBox.max.y) * 0.5;
      obj.userData.tapZone = guessTapZone(obj.name, midY / TARGET_CHARACTER_HEIGHT);
      obj.userData.isBaoBody = true;
      obj.castShadow = false;
      obj.receiveShadow = false;
    }
  });

  const bounds = {
    width: normSize.x || 0.65,
    height: normSize.y || TARGET_CHARACTER_HEIGHT,
    depth: normSize.z || 0.55,
  };

  // 2b. Nếu model tĩnh chưa có xương và caller bật autoRigStatic, gắn bộ 11 xương GPU mượt mà
  if (!skeleton && bones.size === 0 && opts?.autoRigStatic) {
    const auto = autoRigStaticBao(characterPivot, loadedScene, bounds);
    if (auto) {
      skeleton = auto.skeleton;
      bones = auto.bones;
      bodyMeshes = auto.skinnedMeshes;
      eyelids = auto.eyelids;
      autoRigged = true;
      characterPivot.updateMatrixWorld(true);
    }
  }

  const headBone = findBoneByCandidates(bones, ['Head']);

  // 3. Khởi tạo đủ 8 socket chuẩn
  const sockets = {} as Record<BaoSocketName, THREE.Group>;
  for (const sName of SOCKET_NAMES) {
    sockets[sName] = ensureSocket(
      sName,
      existingSockets,
      bones,
      characterPivot,
      modelScale,
      bounds,
      autoRigged,
    );
  }

  // 4. Điểm neo cho quần áo (rigid, scale 1:1 mét), tay áo đồng trục xương tay, má áp sát, xe cộ và phòng
  const outfitMount = new THREE.Group();
  outfitMount.name = 'OutfitMount';
  const spineBone = findBoneByCandidates(bones, ['Spine1', 'Spine', 'Hips']);
  if (spineBone && autoRigged) {
    const spineWorld = new THREE.Vector3().setFromMatrixPosition(spineBone.matrixWorld);
    // Tâm thân bầu thực tế bao-master.glb: (0, 0.335, -0.018), scale 1:1 mét cho cả GLB lẫn procedural
    outfitMount.position.set(0 - spineWorld.x, bounds.height * 0.322 - spineWorld.y, -0.018 - spineWorld.z);
    spineBone.add(outfitMount);
  } else if (spineBone) {
    outfitMount.scale.setScalar(modelScale > 1e-4 ? 1 / modelScale : 1);
    spineBone.add(outfitMount);
  } else {
    outfitMount.position.set(0, bounds.height * 0.322, -0.018);
    characterPivot.add(outfitMount);
  }

  // 4b. Ngàm tay áo đồng trục xương tay: đo lát cắt thực tế từ vai (±0.240, 0.408, -0.012) đến cổ tay (±0.360, 0.337, +0.028)
  // Trục -Y local của mỗi ngàm hướng chính xác từ vai ra cổ tay (dài 0.145m, tâm tại trung điểm đoạn ống tay).
  const buildSleeveMount = (side: -1 | 1): THREE.Group => {
    const mount = new THREE.Group();
    mount.name = side === -1 ? 'SleeveMount_L' : 'SleeveMount_R';
    const scaleH = bounds.height / TARGET_CHARACTER_HEIGHT;
    const scaleW = bounds.width / 0.845;
    const shoulderPt = new THREE.Vector3(side * 0.24 * scaleW, 0.408 * scaleH, -0.012);
    const wristPt = new THREE.Vector3(side * 0.36 * scaleW, 0.337 * scaleH, 0.028);
    const midPt = shoulderPt.clone().add(wristPt).multiplyScalar(0.5);
    const armDir = wristPt.clone().sub(shoulderPt).normalize();
    mount.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), armDir);

    const armBone = findBoneByCandidates(
      bones,
      side === -1 ? ['LeftArm', 'UpperArm_L', 'Arm_L'] : ['RightArm', 'UpperArm_R', 'Arm_R'],
    );
    if (armBone && autoRigged) {
      const boneWorld = new THREE.Vector3().setFromMatrixPosition(armBone.matrixWorld);
      mount.position.copy(midPt).sub(boneWorld);
      armBone.add(mount);
    } else if (armBone) {
      const invS = modelScale > 1e-4 ? 1 / modelScale : 1;
      mount.scale.setScalar(invS);
      armBone.add(mount);
    } else {
      mount.position.copy(midPt);
      characterPivot.add(mount);
    }
    return mount;
  };
  const sleeveMountL = buildSleeveMount(-1);
  const sleeveMountR = buildSleeveMount(1);

  // 4c. Ngàm má áp sát bề mặt má thực tế: (±0.165, 0.650, +0.219), trục +Z trùng pháp tuyến ngoài của má
  const buildCheekMount = (side: -1 | 1): THREE.Group => {
    const mount = new THREE.Group();
    mount.name = side === -1 ? 'CheekMount_L' : 'CheekMount_R';
    const scaleH = bounds.height / TARGET_CHARACTER_HEIGHT;
    const targetPos = new THREE.Vector3(side * 0.165, 0.65 * scaleH, 0.219);
    const outwardNormal = new THREE.Vector3(side * 0.314, 0.24, 0.918).normalize();
    mount.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), outwardNormal);

    if (headBone && autoRigged) {
      const headWorld = new THREE.Vector3().setFromMatrixPosition(headBone.matrixWorld);
      mount.position.copy(targetPos).sub(headWorld);
      headBone.add(mount);
    } else if (headBone) {
      const invS = modelScale > 1e-4 ? 1 / modelScale : 1;
      mount.position.set(side * 0.165 * invS, 0.12 * invS, 0.214 * invS);
      mount.scale.setScalar(invS);
      headBone.add(mount);
    } else {
      mount.position.copy(targetPos);
      characterPivot.add(mount);
    }
    return mount;
  };
  const cheekMountL = buildCheekMount(-1);
  const cheekMountR = buildCheekMount(1);

  const vehicleMount = new THREE.Group();
  vehicleMount.name = 'VehicleMount';
  root.add(vehicleMount);

  const roomMount = new THREE.Group();
  roomMount.name = 'RoomMount';
  root.add(roomMount);

  // 5. Nạp AnimationMixer & phân loại clip
  const clipNames = animations.map((c) => c.name || 'clip');
  const actions: Partial<Record<BaoAnimKind, THREE.AnimationAction>> = {};
  let mixer: THREE.AnimationMixer | null = null;
  let activeAction: THREE.AnimationAction | null = null;

  if (animations.length > 0) {
    mixer = new THREE.AnimationMixer(loadedScene);
    for (const clip of animations) {
      const kind = classifyAnimationClipName(clip.name);
      if (kind && !actions[kind]) {
        actions[kind] = mixer.clipAction(clip);
      }
    }
    if (!actions.idle) {
      actions.idle = mixer.clipAction(animations[0]);
    }
  }

  const handle: BaoGlbRigHandle = {
    root,
    bodyPivot,
    characterPivot,
    sockets,
    outfitMount,
    sleeveMountL,
    sleeveMountR,
    cheekMountL,
    cheekMountR,
    vehicleMount,
    roomMount,
    bones,
    skeleton,
    autoRigged,
    headBone,
    eyelids,
    bodyMeshes,
    mixer,
    actions,
    clipNames,
    activeAction,
    playAction(kind, opts) {
      if (!mixer) return false;
      const next = actions[kind] ?? (kind === 'react' ? actions.wave ?? actions.celebrate : undefined);
      if (!next) return false;

      const loop = opts?.loop ?? (kind === 'idle' || kind === 'sit');
      const fadeSec = opts?.fadeSec ?? 0.22;

      if (handle.activeAction === next && loop) {
        return true;
      }

      next.reset();
      next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
      next.clampWhenFinished = !loop;

      if (handle.activeAction && handle.activeAction !== next) {
        handle.activeAction.crossFadeTo(next, fadeSec, true);
      }
      next.play();
      handle.activeAction = next;
      return true;
    },
  };

  if (mixer && actions.idle) {
    mixer.addEventListener('finished', (ev) => {
      if (ev.action !== actions.idle && actions.idle) {
        handle.playAction('idle', { loop: true, fadeSec: 0.25 });
      }
    });
    handle.playAction('idle', { loop: true, fadeSec: 0 });
  }

  return handle;
}

/**
 * Liên kết quần áo dạng `SkinnedMesh` vào cùng bộ xương của `bao-master.glb`.
 * Khi Bao vẫy tay, nhảy hoặc ngồi, tay áo và thân áo sẽ uốn theo xương chuẩn xác 100%,
 * không bao giờ bị xuyên lưới hay lệch khớp.
 *
 * @returns `true` nếu quần áo có `SkinnedMesh` và đã gắn vào skeleton của Bao Master.
 */
export function bindSkinnedOutfitToMaster(
  outfitRoot: THREE.Object3D,
  master: BaoGlbRigHandle,
): boolean {
  if (!master.skeleton || master.bones.size === 0) return false;

  const skinnedMeshes: THREE.SkinnedMesh[] = [];
  outfitRoot.traverse((obj) => {
    if (obj instanceof THREE.SkinnedMesh) {
      skinnedMeshes.push(obj);
    }
  });
  if (skinnedMeshes.length === 0) return false;

  let boundCount = 0;
  for (const mesh of skinnedMeshes) {
    const srcSkeleton = mesh.skeleton;
    if (!srcSkeleton) continue;

    const remappedBones: THREE.Bone[] = [];
    const remappedInverses: THREE.Matrix4[] = [];
    let matchedBones = 0;

    for (let i = 0; i < srcSkeleton.bones.length; i++) {
      const outfitBone = srcSkeleton.bones[i];
      const masterBone = findBoneByCandidates(master.bones, [outfitBone.name]);
      if (masterBone) {
        remappedBones.push(masterBone);
        matchedBones += 1;
      } else {
        remappedBones.push(outfitBone);
      }
      const inv = srcSkeleton.boneInverses[i]?.clone() ?? new THREE.Matrix4();
      remappedInverses.push(inv);
    }

    if (matchedBones > 0) {
      const sharedSkeleton = new THREE.Skeleton(remappedBones, remappedInverses);
      mesh.bind(sharedSkeleton, mesh.bindMatrix.clone());
      mesh.frustumCulled = false;
      boundCount += 1;
    }
  }

  return boundCount > 0;
}

/** Kiểm tra nhanh xem cây scene GLB có chứa `SkinnedMesh` không. */
export function hasSkinnedMeshInTree(root: THREE.Object3D): boolean {
  let found = false;
  root.traverse((obj) => {
    if (obj instanceof THREE.SkinnedMesh) found = true;
  });
  return found;
}

/**
 * Tìm và tách cặp node con đặt tên đối xứng trong GLB (ví dụ `sleeve_L` / `sleeve_R`,
 * `shoe_L` / `shoe_R`, `cheek_L` / `cheek_R`) để gắn vào đúng ngàm xương riêng lẻ.
 */
export function extractNamedChildPair(
  root: THREE.Object3D,
  prefix: 'sleeve' | 'shoe' | 'cheek',
): { left: THREE.Object3D; right: THREE.Object3D } | null {
  const reL =
    prefix === 'shoe'
      ? /^(shoe|boot|slipper)[_\-.]?l(eft)?$/i
      : new RegExp(`^${prefix}[_\\-.]?l(eft)?$`, 'i');
  const reR =
    prefix === 'shoe'
      ? /^(shoe|boot|slipper)[_\-.]?r(ight)?$/i
      : new RegExp(`^${prefix}[_\\-.]?r(ight)?$`, 'i');

  let left: THREE.Object3D | null = null;
  let right: THREE.Object3D | null = null;
  root.traverse((obj) => {
    if (obj === root) return;
    const n = obj.name.trim();
    if (!left && reL.test(n)) left = obj;
    else if (!right && reR.test(n)) right = obj;
  });

  if (!left || !right) return null;
  (left as THREE.Object3D).removeFromParent();
  (right as THREE.Object3D).removeFromParent();
  return { left, right };
}

/**
 * Chuẩn hóa mọi file `.glb` (đồ mặc, phụ kiện, giày, xe, nhà) về đúng hệ tọa độ mét 1:1
 * của `bao-master.glb` (cao 1.04m, mặt hướng +Z, trên là +Y):
 * - Nếu `spec.glbFit.preservePivot = true`: giữ nguyên gốc (0,0,0) đã đặt chuẩn theo đặc tả socket trong Blender.
 *   Nếu không truyền `targetSize` (hoặc `targetSize = 0`) thì giữ nguyên tỷ lệ 1:1 mét gốc của GLB.
 * - Nếu là GLB tự do (chưa đặt pivot): tự quy đổi theo `targetSize` chuẩn từng slot và căn đáy/tâm sạch sẽ.
 */
export function normalizeMountedGlbItem(
  obj: THREE.Object3D,
  slot: WardrobeSlot,
  spec?: Bao3DItemSpec,
): { wrapper: THREE.Group; appliedScale: number } {
  const wrapper = new THREE.Group();
  wrapper.name = `GlbItem_${spec?.id ?? slot}`;
  wrapper.add(obj);
  obj.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const fit = spec?.glbFit;
  const preservePivot = !!fit?.preservePivot;

  const fitAxis =
    fit?.fitAxis ??
    (slot === 'nha'
      ? 'y'
      : slot === 'shoes'
        ? 'z'
        : slot === 'glasses' || slot === 'outfit'
          ? 'x'
          : 'max');

  const maxDim = Math.max(size.x, size.y, size.z, 1e-4);
  const refDim =
    fitAxis === 'x'
      ? Math.max(size.x, 1e-4)
      : fitAxis === 'y'
        ? Math.max(size.y, 1e-4)
        : fitAxis === 'z'
          ? Math.max(size.z, 1e-4)
          : maxDim;

  const defaultSize =
    slot === 'nha'
      ? 2.6
      : slot === 'xe'
        ? 1.6
        : slot === 'hat'
          ? 0.48
          : slot === 'glasses'
            ? 0.44
            : slot === 'outfit'
              ? 0.54
              : slot === 'shoes'
                ? 0.22
                : 0.36;

  let appliedScale = 1;
  if (preservePivot && (!fit?.targetSize || fit.targetSize <= 0)) {
    appliedScale = 1;
  } else {
    const targetSize = fit?.targetSize ?? defaultSize;
    appliedScale = targetSize / refDim;
    obj.scale.multiplyScalar(appliedScale);
    obj.updateMatrixWorld(true);
  }

  const normBox = new THREE.Box3().setFromObject(obj);
  const normCenter = new THREE.Vector3();
  const normSize = new THREE.Vector3();
  normBox.getCenter(normCenter);
  normBox.getSize(normSize);

  if (!preservePivot) {
    const groundY = fit?.groundY ?? (slot === 'nha' || slot === 'xe' || slot === 'shoes' || slot === 'hat');
    obj.position.x -= normCenter.x;
    if (spec?.socket === 'socket_back' && slot === 'prop') {
      // Phụ kiện đeo lưng (ba lô): áp sát mặt trước vào z = 0, phần thân nhô về sau (-Z)
      obj.position.z -= normBox.max.z;
    } else {
      obj.position.z -= normCenter.z;
    }
    if (groundY) {
      obj.position.y -= normBox.min.y;
    } else {
      obj.position.y -= normCenter.y;
    }
  }

  if (fit?.rotationY !== undefined) {
    wrapper.rotation.y = fit.rotationY;
  } else if (slot === 'xe') {
    wrapper.rotation.y = 0.52;
  }

  if (slot === 'nha') {
    const frontClearZ = -1.35 - normSize.z * 0.5;
    wrapper.position.set(0, 0, frontClearZ);
  } else if (slot === 'xe') {
    const leftClearX = -Math.max(1.26, 0.64 + normSize.x * 0.5);
    wrapper.position.set(leftClearX, 0, 0.24);
  } else if (fit?.position) {
    wrapper.position.set(fit.position[0], fit.position[1], fit.position[2]);
  }

  return { wrapper, appliedScale };
}
