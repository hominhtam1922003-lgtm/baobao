import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { normalizeLoadedVinylMaterials } from './clayMaterial';
import {
  bindSkinnedOutfitToMaster,
  buildGlbBaoRig,
  canonicalBoneName,
  classifyAnimationClipName,
  extractNamedChildPair,
  normalizeMountedGlbItem,
} from './glbRig';

function createMockMixamoCharacter(): { scene: THREE.Group; clips: THREE.AnimationClip[] } {
  const scene = new THREE.Group();
  const hips = new THREE.Bone();
  hips.name = 'mixamorig:Hips';
  hips.position.set(0, 50, 0);

  const spine = new THREE.Bone();
  spine.name = 'mixamorig:Spine2';
  spine.position.set(0, 20, 0);
  hips.add(spine);

  const head = new THREE.Bone();
  head.name = 'mixamorig:Head';
  head.position.set(0, 35, 0);
  spine.add(head);

  const handR = new THREE.Bone();
  handR.name = 'mixamorig:RightHand';
  handR.position.set(35, 0, 0);
  spine.add(handR);

  const handL = new THREE.Bone();
  handL.name = 'mixamorig:LeftHand';
  handL.position.set(-35, 0, 0);
  spine.add(handL);

  const footL = new THREE.Bone();
  footL.name = 'mixamorig:LeftFoot';
  footL.position.set(-15, -45, 0);
  hips.add(footL);

  const footR = new THREE.Bone();
  footR.name = 'mixamorig:RightFoot';
  footR.position.set(15, -45, 0);
  hips.add(footR);

  const bones = [hips, spine, head, handR, handL, footL, footR];
  const geo = new THREE.BoxGeometry(60, 120, 50);
  geo.translate(0, 60, 0);
  const posCount = geo.attributes.position.count;
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(posCount * 4), 4));
  const weights = new Float32Array(posCount * 4);
  for (let i = 0; i < posCount; i++) weights[i * 4] = 1;
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));

  const mesh = new THREE.SkinnedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff }));
  mesh.name = 'BaoBody';
  mesh.add(hips);
  const skeleton = new THREE.Skeleton(bones);
  mesh.bind(skeleton);
  scene.add(mesh);

  const idleTrack = new THREE.NumberKeyframeTrack('.position[y]', [0, 1], [0, 0.1]);
  const waveTrack = new THREE.NumberKeyframeTrack('.rotation[z]', [0, 0.5], [0, 0.4]);
  const clips = [
    new THREE.AnimationClip('Idle_Breathing', 1, [idleTrack]),
    new THREE.AnimationClip('Wave_Hello', 0.5, [waveTrack]),
  ];

  return { scene, clips };
}

describe('glbRig (Bao Master .glb + Mixamo + SkinnedMesh)', () => {
  it('chuẩn hóa tên xương Mixamo và Blender chính xác', () => {
    expect(canonicalBoneName('mixamorig:RightHand')).toBe('righthand');
    expect(canonicalBoneName('mixamorig_Head')).toBe('head');
    expect(canonicalBoneName('DEF-Spine2')).toBe('spine2');
    expect(canonicalBoneName('LeftFoot')).toBe('leftfoot');
  });

  it('phân loại tên animation clip cho AnimationMixer', () => {
    expect(classifyAnimationClipName('Idle_Stand')).toBe('idle');
    expect(classifyAnimationClipName('Mixamo_Waving')).toBe('wave');
    expect(classifyAnimationClipName('Victory_Jump')).toBe('celebrate');
    expect(classifyAnimationClipName('Sitting_Idle')).toBe('sit');
    expect(classifyAnimationClipName('Cute_Nod')).toBe('react');
  });

  it('tự chuẩn hóa chiều cao 1.04m, chân chạm y=0 và tạo đủ 8 socket gắn xương Mixamo', () => {
    const { scene, clips } = createMockMixamoCharacter();
    const rig = buildGlbBaoRig(scene, clips);

    rig.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(rig.characterPivot);
    const size = new THREE.Vector3();
    box.getSize(size);

    expect(size.y).toBeCloseTo(1.04, 2);
    expect(box.min.y).toBeCloseTo(0, 2);
    expect(rig.skeleton).not.toBeNull();
    expect(rig.headBone?.name).toBe('mixamorig:Head');
    expect(rig.sockets.socket_hat.parent?.name).toBe('mixamorig:Head');
    expect(rig.sockets.socket_hand_R.parent?.name).toBe('mixamorig:RightHand');
    expect(rig.sockets.socket_foot_L.parent?.name).toBe('mixamorig:LeftFoot');
    expect(rig.actions.idle).toBeDefined();
    expect(rig.actions.wave).toBeDefined();
    expect(rig.playAction('wave', { loop: false })).toBe(true);
  });

  it('hỗ trợ tốt file .glb tĩnh từ TRELLIS (chưa có xương)', () => {
    const staticScene = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(2, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0xfefefe }),
    );
    body.position.set(5, 10, -3);
    staticScene.add(body);

    const rig = buildGlbBaoRig(staticScene, []);
    rig.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(rig.characterPivot);
    const size = new THREE.Vector3();
    box.getSize(size);

    expect(size.y).toBeCloseTo(1.04, 2);
    expect(box.min.y).toBeCloseTo(0, 2);
    expect(rig.skeleton).toBeNull();
    expect(rig.sockets.socket_hat.parent).toBe(rig.characterPivot);
  });

  it('liên kết quần áo SkinnedMesh đồng bộ với xương của Bao Master', () => {
    const { scene, clips } = createMockMixamoCharacter();
    const master = buildGlbBaoRig(scene, clips);

    const outfitGroup = new THREE.Group();
    const outfitBone = new THREE.Bone();
    outfitBone.name = 'mixamorigSpine2';
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const count = geo.attributes.position.count;
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(count * 4), 4));
    const weights = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) weights[i * 4] = 1;
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
    const outfitMesh = new THREE.SkinnedMesh(geo, new THREE.MeshStandardMaterial());
    outfitMesh.bind(new THREE.Skeleton([outfitBone]));
    outfitGroup.add(outfitMesh);

    const bound = bindSkinnedOutfitToMaster(outfitGroup, master);
    expect(bound).toBe(true);
    expect(outfitMesh.skeleton.bones[0]).toBe(master.bones.get('spine2'));
  });

  it('chuẩn hóa chất liệu nhựa mịn Pop Mart (không bump đất nặn) và giữ mắt bóng', () => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0.2 }),
    );
    body.name = 'PandaBody';
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.1),
      new THREE.MeshPhysicalMaterial({ roughness: 0.5 }),
    );
    eye.name = 'EyeLeft_Gloss';
    g.add(body, eye);

    normalizeLoadedVinylMaterials(g);

    const bodyMat = body.material as THREE.MeshStandardMaterial;
    const eyeMat = eye.material as THREE.MeshPhysicalMaterial;
    expect(bodyMat.bumpMap).toBeNull();
    expect(bodyMat.roughness).toBeGreaterThanOrEqual(0.48);
    expect(bodyMat.roughness).toBeLessThanOrEqual(0.68);
    expect(bodyMat.metalness).toBeLessThanOrEqual(0.05);
    expect(eyeMat.roughness).toBeCloseTo(0.08, 2);
    expect(eyeMat.clearcoat).toBe(1);
  });

  it('giữ toàn bộ socket, outfitMount, sleeveMountL/R và cheekMountL/R ở tỷ lệ mét 1:1 chuẩn bao-master.glb', () => {
    const proxyScene = new THREE.Group();
    const proxy = new THREE.Mesh(
      new THREE.BoxGeometry(0.845, 1.04, 0.584),
      new THREE.MeshBasicMaterial(),
    );
    proxy.position.set(0, 0.52, 0);
    proxyScene.add(proxy);

    const rig = buildGlbBaoRig(proxyScene, [], { autoRigStatic: true });
    rig.root.updateMatrixWorld(true);

    // Mọi socket & ngàm gắn đồ đều có scale 1:1 mét để model GLB không bị méo tỷ lệ
    for (const s of Object.values(rig.sockets)) {
      expect(s.scale.x).toBeCloseTo(1, 5);
      expect(s.scale.y).toBeCloseTo(1, 5);
      expect(s.scale.z).toBeCloseTo(1, 5);
    }
    expect(rig.outfitMount.scale.x).toBeCloseTo(1, 5);
    expect(rig.sleeveMountL.parent?.name).toBe('LeftArm');
    expect(rig.sleeveMountR.parent?.name).toBe('RightArm');
    expect(rig.cheekMountL.parent?.name).toBe('Head');
    expect(rig.cheekMountR.parent?.name).toBe('Head');

    const footL = rig.sockets.socket_foot_L.getWorldPosition(new THREE.Vector3());
    expect(footL.y).toBeCloseTo(0, 3);
    expect(footL.x).toBeCloseTo(-0.12, 3);
    expect(footL.z).toBeCloseTo(-0.011, 3);

    const cheekR = rig.cheekMountR.getWorldPosition(new THREE.Vector3());
    expect(cheekR.x).toBeCloseTo(0.165, 3);
    expect(cheekR.y).toBeCloseTo(0.65, 3);
    expect(cheekR.z).toBeCloseTo(0.219, 3);
  });

  it('chuẩn hóa GLB đồ mặc đúng cả chế độ preservePivot (Blender 1:1) lẫn auto-fit và tách được cặp sleeve/shoe/cheek', () => {
    // 1. Giày GLB auto-fit theo chiều dài trục Z = 0.22m, đế chạm đất y = 0
    const shoeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.25, 0.5), new THREE.MeshBasicMaterial());
    shoeMesh.position.set(3, 5, -2);
    const { wrapper: shoeWrap } = normalizeMountedGlbItem(shoeMesh, 'shoes');
    shoeWrap.updateMatrixWorld(true);
    const shoeBox = new THREE.Box3().setFromObject(shoeWrap);
    const shoeSize = shoeBox.getSize(new THREE.Vector3());
    expect(shoeSize.z).toBeCloseTo(0.22, 3);
    expect(shoeBox.min.y).toBeCloseTo(0, 3);

    // 2. Mũ GLB preservePivot giữ nguyên tọa độ gốc (0,0,0) và kích thước 1:1 mét khi không truyền targetSize
    const hatGroup = new THREE.Group();
    const hatDome = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.42), new THREE.MeshBasicMaterial());
    hatDome.position.set(0, 0.1, 0);
    hatGroup.add(hatDome);
    const { wrapper: hatWrap, appliedScale } = normalizeMountedGlbItem(hatGroup, 'hat', {
      id: 'test-hat',
      slot: 'hat',
      glbFit: { preservePivot: true },
    });
    expect(appliedScale).toBe(1);
    hatWrap.updateMatrixWorld(true);
    const hatBox = new THREE.Box3().setFromObject(hatWrap);
    expect(hatBox.min.y).toBeCloseTo(-0.02, 3);
    expect(hatBox.max.y).toBeCloseTo(0.22, 3);

    // 3. Tách cặp node sleeve_L / sleeve_R trong GLB áo modular
    const outfitGlb = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, 0.4), new THREE.MeshBasicMaterial());
    torso.name = 'torso';
    const sL = new THREE.Group();
    sL.name = 'sleeve_L';
    const sR = new THREE.Group();
    sR.name = 'sleeve_R';
    outfitGlb.add(torso, sL, sR);

    const sleeves = extractNamedChildPair(outfitGlb, 'sleeve');
    expect(sleeves?.left).toBe(sL);
    expect(sleeves?.right).toBe(sR);
    expect(outfitGlb.children).toEqual([torso]);
  });
});
