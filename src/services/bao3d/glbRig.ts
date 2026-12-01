import * as THREE from 'three';
import type { BaoAnimKind, BaoSocketName, BaoTapZone } from './types';

export interface BaoGlbRigHandle {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  characterPivot: THREE.Group;
  sockets: Record<BaoSocketName, THREE.Group>;
  outfitMount: THREE.Group;
  vehicleMount: THREE.Group;
  roomMount: THREE.Group;
  bones: Map<string, THREE.Bone>;
  skeleton: THREE.Skeleton | null;
  headBone: THREE.Bone | null;
  bodyMeshes: THREE.Mesh[];
  mixer: THREE.AnimationMixer | null;
  actions: Partial<Record<BaoAnimKind, THREE.AnimationAction>>;
  clipNames: string[];
  activeAction: THREE.AnimationAction | null;
  playAction: (kind: BaoAnimKind, opts?: { loop?: boolean; fadeSec?: number }) => boolean;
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
): THREE.Group {
  const socketGroup = new THREE.Group();
  socketGroup.name = name;

  const authored = existingSockets.get(name.toLowerCase());
  if (authored) {
    authored.add(socketGroup);
    return socketGroup;
  }

  // Bù tỷ lệ nếu gắn trực tiếp vào xương bên trong model đã được scale
  const invScale = modelScale > 1e-4 ? 1 / modelScale : 1;
  const h = bounds.height;
  const w = bounds.width;
  const d = bounds.depth;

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
      if (!attachToBone(head, [0, h * 0.24, 0.005])) {
        // Đo thực tế trên bao-master.glb: đỉnh sọ giữa 2 tai tại y = 0.915m
        socketGroup.position.set(0, h * 0.88, 0.005);
        socketGroup.scale.setScalar(1.06);
        characterPivot.add(socketGroup);
      }
      break;
    }
    case 'socket_glasses': {
      const head = findBoneByCandidates(bones, ['Head']);
      if (!attachToBone(head, [0, h * 0.08, d * 0.48])) {
        // Đo thực tế trên bao-master.glb: sống mũi & mắt nằm tại y = 0.722m, z = +0.276m
        socketGroup.position.set(0, h * 0.695, Math.min(d * 0.49, 0.278));
        socketGroup.scale.setScalar(1.06);
        characterPivot.add(socketGroup);
      }
      break;
    }
    case 'socket_hand_R': {
      const handR = findBoneByCandidates(bones, ['RightHand', 'Hand_R', 'HandR', 'Wrist_R']);
      if (!attachToBone(handR, [0, 0, 0.04])) {
        // Đo thực tế trên bao-master.glb dáng chữ A: bàn tay phải tại x = +0.395, y = 0.295, z = +0.055
        socketGroup.position.set(w * 0.47, h * 0.285, 0.055);
        characterPivot.add(socketGroup);
      }
      break;
    }
    case 'socket_hand_L': {
      const handL = findBoneByCandidates(bones, ['LeftHand', 'Hand_L', 'HandL', 'Wrist_L']);
      if (!attachToBone(handL, [0, 0, 0.04])) {
        socketGroup.position.set(-w * 0.47, h * 0.285, 0.055);
        characterPivot.add(socketGroup);
      }
      break;
    }
    case 'socket_back': {
      const spine = findBoneByCandidates(bones, ['Spine2', 'UpperChest', 'Chest', 'Spine1', 'Spine']);
      if (!attachToBone(spine, [0, 0.02, -d * 0.39])) {
        socketGroup.position.set(0, h * 0.36, -Math.min(d * 0.4, 0.225));
        characterPivot.add(socketGroup);
      }
      break;
    }
    case 'socket_foot_L': {
      const footL = findBoneByCandidates(bones, ['LeftFoot', 'Foot_L', 'FootL']);
      if (!attachToBone(footL, [0, -0.02, 0.02])) {
        // Đo thực tế chân trái bao-master.glb: x = -0.125m
        socketGroup.position.set(-Math.min(w * 0.15, 0.125), 0.036, 0.018);
        socketGroup.scale.setScalar(1.08);
        characterPivot.add(socketGroup);
      }
      break;
    }
    case 'socket_foot_R': {
      const footR = findBoneByCandidates(bones, ['RightFoot', 'Foot_R', 'FootR']);
      if (!attachToBone(footR, [0, -0.02, 0.02])) {
        socketGroup.position.set(Math.min(w * 0.15, 0.125), 0.036, 0.018);
        socketGroup.scale.setScalar(1.08);
        characterPivot.add(socketGroup);
      }
      break;
    }
    case 'socket_seat': {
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
  const bones = new Map<string, THREE.Bone>();
  const existingSockets = new Map<string, THREE.Object3D>();
  const bodyMeshes: THREE.Mesh[] = [];
  let skeleton: THREE.Skeleton | null = null;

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
      obj.castShadow = false;
      obj.receiveShadow = false;
    }
  });

  const headBone = findBoneByCandidates(bones, ['Head']);
  const bounds = {
    width: normSize.x || 0.65,
    height: normSize.y || TARGET_CHARACTER_HEIGHT,
    depth: normSize.z || 0.55,
  };

  // 3. Khởi tạo đủ 8 socket chuẩn
  const sockets = {} as Record<BaoSocketName, THREE.Group>;
  for (const sName of SOCKET_NAMES) {
    sockets[sName] = ensureSocket(sName, existingSockets, bones, characterPivot, modelScale, bounds);
  }

  // 4. Điểm neo cho quần áo (rigid), xe cộ và phòng
  const outfitMount = new THREE.Group();
  outfitMount.name = 'OutfitMount';
  const spineBone = findBoneByCandidates(bones, ['Spine1', 'Spine', 'Hips']);
  if (spineBone) {
    outfitMount.scale.setScalar(modelScale > 1e-4 ? 1 / modelScale : 1);
    spineBone.add(outfitMount);
  } else {
    // Khớp chuẩn thân bầu bao-master.glb (tâm thân y = 0.335m, z = -0.015m)
    outfitMount.position.set(0, bounds.height * 0.322, -0.015);
    outfitMount.scale.set(1.12, 1.06, 1.12);
    characterPivot.add(outfitMount);
  }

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
    vehicleMount,
    roomMount,
    bones,
    skeleton,
    headBone,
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
