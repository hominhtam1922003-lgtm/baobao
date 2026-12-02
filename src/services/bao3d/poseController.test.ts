import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_WARDROBE,
  FREE_POSES,
  getUnlockedPoses,
  POSE_ITEM_TO_POSE,
  resolveEquippedPose,
} from '../shopCatalog';
import { buildGlbBaoRig } from './glbRig';
import { BAO_POSE_PRESETS, BaoPoseController, classifyPropAnimStyle } from './poseController';

function createStaticBaoAStandee(): THREE.Group {
  const scene = new THREE.Group();
  // Lưới đủ phân vùng đầu / thân / tay / chân tương tự bao-master.glb dáng chữ A
  const geo = new THREE.BoxGeometry(0.84, 1.04, 0.56, 8, 12, 4);
  geo.translate(0, 0.52, 0);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff }));
  mesh.name = 'geometry_0';
  scene.add(mesh);
  return scene;
}

describe('Bao GPU Auto-Rig + Interactive PoseController', () => {
  it('tự chuyển model tĩnh 0 xương thành SkinnedMesh 11 xương khi bật autoRigStatic và giữ chuẩn 8 socket', () => {
    const rig = buildGlbBaoRig(createStaticBaoAStandee(), [], { autoRigStatic: true });

    expect(rig.autoRigged).toBe(true);
    expect(rig.skeleton).not.toBeNull();
    expect(rig.skeleton?.bones.length).toBe(11);
    expect(rig.headBone?.name).toBe('Head');
    expect(rig.bodyMeshes.length).toBe(1);
    expect(rig.bodyMeshes[0]).toBeInstanceOf(THREE.SkinnedMesh);

    // Kiểm tra tổng trọng số skinWeight ở mọi đỉnh luôn bằng 1.0
    // và tuyệt đối không có đỉnh nào vùng bụng/hông (y < 0.24) bị dính trọng số xương tay (3,4,5,6)
    const skinned = rig.bodyMeshes[0] as THREE.SkinnedMesh;
    const posAttr = skinned.geometry.getAttribute('position') as THREE.BufferAttribute;
    const idxAttr = skinned.geometry.getAttribute('skinIndex') as THREE.BufferAttribute;
    const wAttr = skinned.geometry.getAttribute('skinWeight') as THREE.BufferAttribute;
    expect(wAttr).toBeDefined();
    for (let i = 0; i < wAttr.count; i++) {
      const sum = wAttr.getX(i) + wAttr.getY(i) + wAttr.getZ(i) + wAttr.getW(i);
      expect(sum).toBeCloseTo(1, 4);

      const vx = posAttr.getX(i);
      const vy = posAttr.getY(i);
      const idxs = [idxAttr.getX(i), idxAttr.getY(i), idxAttr.getZ(i), idxAttr.getW(i)];
      const ws = [wAttr.getX(i), wAttr.getY(i), wAttr.getZ(i), wAttr.getW(i)];

      // Bụng/hông (|x| <= 0.24, y <= 0.31) tuyệt đối không dính trọng số xương tay (3..6)
      if (vy <= 0.31 && Math.abs(vx) <= 0.24) {
        for (let k = 0; k < 4; k++) {
          if (idxs[k] >= 3 && idxs[k] <= 6) {
            expect(ws[k]).toBe(0);
          }
        }
      }
      // Chóp bàn tay (|x| >= 0.30, y ∈ [0.24, 0.34]) phải nhận 100% trọng số tay/bàn tay (không rũ xuống hông)
      if (vy >= 0.24 && vy <= 0.34 && Math.abs(vx) >= 0.30) {
        let armSum = 0;
        for (let k = 0; k < 4; k++) {
          if (idxs[k] >= 3 && idxs[k] <= 6) armSum += ws[k];
        }
        expect(armSum).toBeCloseTo(1, 3);
      }
    }

    // Kiểm tra mí mắt 3D động chuyển đổi sạch sẽ giữa mở / ngủ nhắm / cười híp
    expect(rig.eyelids).not.toBeNull();
    expect(rig.eyelids?.group.visible).toBe(false);
    rig.eyelids?.setMode('closed');
    expect(rig.eyelids?.group.visible).toBe(true);
    rig.eyelids?.setMode('happy');
    expect(rig.eyelids?.group.visible).toBe(true);
    rig.eyelids?.setMode('open');
    expect(rig.eyelids?.group.visible).toBe(false);

    // Kiểm tra các socket gắn vào đúng xương và ở tư thế nghỉ nằm đúng tọa độ đo chuẩn
    rig.root.updateMatrixWorld(true);
    expect(rig.sockets.socket_hat.parent?.name).toBe('Head');
    expect(rig.sockets.socket_glasses.parent?.name).toBe('Head');
    expect(rig.sockets.socket_hand_R.parent?.name).toBe('RightHand');
    expect(rig.sockets.socket_hand_L.parent?.name).toBe('LeftHand');
    expect(rig.sockets.socket_foot_L.parent?.name).toBe('LeftFoot');
    expect(rig.sockets.socket_foot_R.parent?.name).toBe('RightFoot');

    const hatWorld = new THREE.Vector3();
    rig.sockets.socket_hat.getWorldPosition(hatWorld);
    expect(hatWorld.y).toBeCloseTo(1.04 * 0.88, 2);

    const handRWorld = new THREE.Vector3();
    rig.sockets.socket_hand_R.getWorldPosition(handRWorld);
    expect(handRWorld.x).toBeGreaterThan(0.35);
    expect(handRWorld.y).toBeCloseTo(1.04 * 0.285, 2);
  });

  it('cập nhật mượt tất cả 10 pose chủ động + look-at + spin_jump + ridingVehicle không sinh NaN', () => {
    const rig = buildGlbBaoRig(createStaticBaoAStandee(), [], { autoRigStatic: true });
    const ctrl = new BaoPoseController(rig.bones);
    expect(ctrl.hasRiggedBones).toBe(true);
    expect(BAO_POSE_PRESETS.length).toBe(10);

    for (const preset of BAO_POSE_PRESETS) {
      const out = ctrl.update({
        dt: 0.016,
        elapsed: 1.25,
        motionScale: 1,
        pose: preset.id,
        mood: 'happy',
        propId: 'boba-tea',
        ridingVehicle: false,
        isWalkingToTarget: false,
        lookYaw: 0.5,
        lookPitch: -0.25,
        reactKind: 'none',
        reactProgress: -1,
        petRubIntensity: 0,
      });
      expect(Number.isFinite(out.offsetY)).toBe(true);
      expect(Number.isFinite(out.squashX)).toBe(true);
      expect(Number.isFinite(out.squashY)).toBe(true);
    }

    // Kiểm tra đầu Bao thực sự xoay theo hướng nhìn lookYaw và tay phải giơ lên khi wave
    ctrl.resetToRest();
    for (let i = 0; i < 20; i++) {
      ctrl.update({
        dt: 0.03,
        elapsed: 0.5 + i * 0.03,
        motionScale: 1,
        pose: 'wave',
        mood: 'happy',
        ridingVehicle: false,
        isWalkingToTarget: false,
        lookYaw: 0.8,
        lookPitch: 0,
        reactKind: 'none',
        reactProgress: -1,
        petRubIntensity: 0,
      });
    }
    const head = rig.bones.get('head');
    const rightArm = rig.bones.get('rightarm');
    expect(head?.rotation.y ?? 0).toBeGreaterThan(0.15);
    expect(rightArm?.rotation.z ?? 0).toBeGreaterThan(0.4);

    // Kiểm tra phản ứng spin_jump xoay 360°
    const spinOut = ctrl.update({
      dt: 0.016,
      elapsed: 2.0,
      motionScale: 1,
      pose: 'idle',
      mood: 'happy',
      ridingVehicle: false,
      isWalkingToTarget: false,
      lookYaw: 0,
      lookPitch: 0,
      reactKind: 'spin_jump',
      reactProgress: 0.5,
      petRubIntensity: 0,
    });
    expect(spinOut.spinY).toBeCloseTo(Math.PI, 3);
    expect(spinOut.offsetY).toBeGreaterThan(0.15);
  });

  it('phân loại đúng kiểu động tác riêng cho các phụ kiện cầm tay', () => {
    expect(classifyPropAnimStyle('boba-tea')).toBe('sip');
    expect(classifyPropAnimStyle('tanghulu')).toBe('sip');
    expect(classifyPropAnimStyle('paper-fan')).toBe('fan');
    expect(classifyPropAnimStyle('jade-flute')).toBe('flute');
    expect(classifyPropAnimStyle('calligraphy-brush')).toBe('brush');
    expect(classifyPropAnimStyle('oil-paper-umbrella')).toBe('umbrella');
    expect(classifyPropAnimStyle('lantern-pin')).toBe('wave');
    expect(classifyPropAnimStyle('moon-staff')).toBe('wave');
    expect(classifyPropAnimStyle('none')).toBe('default');
  });

  it('mở miễn phí Tự do / Chào hỏi / Ăn mừng và khóa 7 tư thế bán tại mục Tư thế trong Tiệm', () => {
    expect(FREE_POSES).toEqual(['idle', 'wave', 'cheer']);
    expect(Object.keys(POSE_ITEM_TO_POSE).length).toBe(7);

    const freshUnlocked = getUnlockedPoses([]);
    expect(freshUnlocked.has('idle')).toBe(true);
    expect(freshUnlocked.has('wave')).toBe(true);
    expect(freshUnlocked.has('cheer')).toBe(true);
    expect(freshUnlocked.has('kungfu')).toBe(false);
    expect(freshUnlocked.has('sit')).toBe(false);
    expect(freshUnlocked.has('dance')).toBe(false);

    const afterBuy = getUnlockedPoses(['pose-kungfu', 'pose-sit']);
    expect(afterBuy.has('kungfu')).toBe(true);
    expect(afterBuy.has('sit')).toBe(true);
    expect(afterBuy.has('dance')).toBe(false);

    expect(resolveEquippedPose({ ...DEFAULT_WARDROBE, pose: 'pose-kungfu' }, [])).toBe('idle');
    expect(resolveEquippedPose({ ...DEFAULT_WARDROBE, pose: 'pose-kungfu' }, ['pose-kungfu'])).toBe('kungfu');
  });
});
