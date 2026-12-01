import * as THREE from 'three';
import { createClayMaterial, getClayFaceTexture, getClayTorsoTexture } from './clayMaterial';
import type { Bao3DRigHandles, BaoSocketName, BaoTapZone } from './types';

function tagZone(obj: THREE.Object3D, zone: BaoTapZone): void {
  obj.traverse((child) => {
    child.userData.tapZone = zone;
  });
}

/**
 * Tạo hình học đầu bánh bao (mochi-bun) khớp chính xác tỷ lệ bao-base.webp:
 * - Đỉnh đầu tròn gọn, 2 má dưới phúng phính mềm mại, cằm phẳng tròn duyên dáng.
 * - Giữ nguyên hệ UV chuẩn của SphereGeometry để má hồng airbrush khớp chính xác.
 */
function createBaoBunHeadGeometry(): THREE.SphereGeometry {
  const geo = new THREE.SphereGeometry(0.275, 48, 36);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const ny = y / 0.275; // -1 (cằm) .. +1 (đỉnh đầu)
    // Phình má nhẹ ở phần dưới khuôn mặt (ny khoảng -0.25)
    const cheekWave = Math.exp(-Math.pow((ny + 0.28) / 0.56, 2));
    const widthFactor = 1.0 + 0.17 * cheekWave - 0.05 * Math.max(0, ny);
    const depthFactor = 0.94 + 0.07 * cheekWave;

    x *= widthFactor;
    z *= depthFactor;

    // Làm tròn mềm phần cằm để ngồi êm lên cổ
    if (ny < -0.55) {
      y *= 0.89;
    } else {
      y *= 0.94;
    }

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Tạo hình học thân quả lê tròn mũm mĩm khớp bao-base.webp (không đai ngực cứng).
 */
export function createBaoPearTorsoGeometry(radialOffset = 0, heightMin = 0, heightMax = 1): THREE.LatheGeometry {
  // Đường biên chuẩn từ đáy bụng (y = -0.19) lên cổ (y = +0.18)
  const rawPts: [number, number][] = [
    [0.001, -0.195],
    [0.095, -0.188],
    [0.168, -0.155],
    [0.214, -0.095],
    [0.228, -0.025],
    [0.215, 0.048],
    [0.186, 0.115],
    [0.150, 0.162],
    [0.115, 0.185],
    [0.001, 0.192],
  ];

  const minY = -0.195;
  const spanY = 0.192 - minY;
  const pts: THREE.Vector2[] = [];

  for (const [r, y] of rawPts) {
    const t = (y - minY) / spanY;
    if (t < heightMin - 0.05 || t > heightMax + 0.05) continue;
    const rr = r <= 0.005 ? r : Math.max(0.005, r + radialOffset);
    pts.push(new THREE.Vector2(rr, y));
  }

  const geo = new THREE.LatheGeometry(pts, 40);
  // Nén nhẹ chiều trước-sau (Z) cho thân trông tự nhiên, không tròn như quả bóng
  geo.scale(1.03, 1.0, 0.92);
  geo.computeVertexNormals();
  return geo;
}

/** Tạo miệng cười hở lưỡi hồng nặn mượt giống bao-base.webp. */
function createSmilingMouth(scaleX = 1, scaleY = 1): THREE.Group {
  const g = new THREE.Group();
  const darkCavityMat = createClayMaterial({ color: 0x572228, roughness: 0.65, clayBump: false, sheen: 0.05 });
  const tongueMat = createClayMaterial({ color: 0xf78c92, roughness: 0.48, clayBump: false, sheen: 0.15 });
  const lipRimMat = createClayMaterial({ color: 0x3b1e22, roughness: 0.6, clayBump: false, sheen: 0.05 });

  // Hình chữ D cười mềm
  const shape = new THREE.Shape();
  shape.moveTo(-0.048, 0.018);
  shape.quadraticCurveTo(0, 0.004, 0.048, 0.018);
  shape.quadraticCurveTo(0.052, -0.032, 0, -0.036);
  shape.quadraticCurveTo(-0.052, -0.032, -0.048, 0.018);

  const cavityGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 4,
  });
  const cavity = new THREE.Mesh(cavityGeo, darkCavityMat);
  cavity.position.z = -0.008;

  // Lưỡi hồng nhỏ xinh nằm gọn đáy miệng
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.028, 16, 12), tongueMat);
  tongue.scale.set(1.25, 0.62, 0.48);
  tongue.position.set(0, -0.02, 0.006);

  // Viền cười trên mềm mại
  const upperLip = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.0055, 8, 20, Math.PI * 0.62), lipRimMat);
  upperLip.rotation.z = Math.PI + Math.PI * 0.19;
  upperLip.position.set(0, 0.052, 0.008);

  g.add(cavity, tongue, upperLip);
  g.scale.set(scaleX, scaleY, 1);
  return g;
}

/**
 * Dựng linh vật Bao đất nặn 3D chuẩn thẩm mỹ Yubao (khớp bao-base.webp & bao-clay.webp):
 * - Đầu bánh bao phúng phính có chỏm tóc nhỏ, tai lõm tròn, lông mày cong, mắt to long lanh, má hồng tán mịn
 * - Thân quả lê kem mịn + phần hông/chân đen mềm mại, bàn tay nặn ngón cái dễ thương
 * - Đủ 8 ổ cắm + khớp tay áo riêng (sleeveMountL/R) để quần áo mặc lên khít và chuyển động cùng tay!
 */
export function buildProceduralClayBao(): Bao3DRigHandles {
  const root = new THREE.Group();
  root.name = 'Bao_Master_Root';

  const bodyPivot = new THREE.Group();
  bodyPivot.name = 'Bao_Body_Pivot';
  root.add(bodyPivot);

  const faceTex = getClayFaceTexture();
  const torsoTex = getClayTorsoTexture();

  const faceMat = createClayMaterial({ color: 0xffffff, map: faceTex, roughness: 0.84, sheen: 0.35 });
  const torsoMat = createClayMaterial({ color: 0xffffff, map: torsoTex, roughness: 0.84, sheen: 0.35 });
  const creamMat = createClayMaterial({ color: 0xfcf8f0, roughness: 0.84, sheen: 0.35 });
  const charcoalMat = createClayMaterial({ color: 0x353230, roughness: 0.78, sheen: 0.28 });
  const innerEarMat = createClayMaterial({ color: 0x201e1d, roughness: 0.88, sheen: 0.1 });
  const eyeGlossMat = createClayMaterial({
    color: 0x161414,
    roughness: 0.09,
    metalness: 0.04,
    clearcoat: 0.9,
    sheen: 0,
    clayBump: false,
  });
  const highlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const pawPadMat = createClayMaterial({ color: 0xf7a7b3, roughness: 0.82 });
  const mouthOMat = createClayMaterial({ color: 0x572228, roughness: 0.65, clayBump: false });

  // ===== TORSO QUẢ LÊ MỊN (KHÔNG ĐAI ĐEN NGANG NGỰC) =====
  const torsoGroup = new THREE.Group();
  torsoGroup.name = 'Torso';
  torsoGroup.position.set(0, 0.335, 0);
  bodyPivot.add(torsoGroup);

  const torsoMesh = new THREE.Mesh(createBaoPearTorsoGeometry(0), torsoMat);
  torsoGroup.add(torsoMesh);

  // Phần hông quần đen ôm mượt đáy bụng giống bao-base.webp
  const bellyPatch = new THREE.Mesh(
    createBaoPearTorsoGeometry(0.003, 0, 0.3),
    charcoalMat,
  );
  torsoGroup.add(bellyPatch);

  // Đuôi tròn kem nhỏ xinh phía sau
  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.062, 18, 14), creamMat);
  tail.position.set(0, -0.095, -0.205);
  torsoGroup.add(tail);

  tagZone(torsoGroup, 'belly');

  // ===== TAY MŨM MĨM + BÀN TAY CÓ NGÓN CÁI NẶN TRÒN =====
  const makeArm = (name: string, side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.name = name;
    arm.position.set(side * 0.185, 0.115, 0.015);

    // Khớp tay áo (để hoodie / áo len / Đường trang gắn tay áo chuyển động cùng tay)
    const sleeveMount = new THREE.Group();
    sleeveMount.name = side === -1 ? 'Sleeve_Mount_L' : 'Sleeve_Mount_R';
    arm.add(sleeveMount);

    // Ống tay thuôn mượt
    const armShaft = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.135, 14, 20), charcoalMat);
    armShaft.position.set(side * 0.065, -0.055, 0.015);
    armShaft.rotation.z = side * 0.68;
    arm.add(armShaft);

    // Bàn tay tròn + ngón cái nhỏ hướng lên như bao-base.webp
    const paw = new THREE.Group();
    paw.position.set(side * 0.145, -0.115, 0.028);
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.066, 18, 16), charcoalMat);
    palm.scale.set(1.08, 0.92, 0.82);
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.032, 8, 12), charcoalMat);
    thumb.position.set(side * -0.02, 0.052, 0.014);
    thumb.rotation.z = side * 0.35;
    const fingerBump = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), charcoalMat);
    fingerBump.position.set(side * 0.048, 0.012, 0.008);
    paw.add(palm, thumb, fingerBump);
    arm.add(paw);

    tagZone(arm, 'body');
    return { arm, sleeveMount };
  };

  const leftArm = makeArm('Arm_L', -1);
  const rightArm = makeArm('Arm_R', 1);
  torsoGroup.add(leftArm.arm, rightArm.arm);

  // ===== CHÂN NGẮN MŨM MĨM =====
  const legGeo = new THREE.CapsuleGeometry(0.074, 0.072, 14, 20);
  const footRoundGeo = new THREE.SphereGeometry(0.075, 18, 14);
  const padGeo = new THREE.SphereGeometry(0.036, 12, 10);

  const makeLeg = (name: string, x: number): THREE.Group => {
    const leg = new THREE.Group();
    leg.name = name;
    leg.position.set(x, 0.165, 0.01);

    const thigh = new THREE.Mesh(legGeo, charcoalMat);
    thigh.position.set(0, -0.055, 0.005);
    leg.add(thigh);

    const foot = new THREE.Mesh(footRoundGeo, charcoalMat);
    foot.scale.set(1.0, 0.72, 1.15);
    foot.position.set(0, -0.112, 0.02);
    leg.add(foot);

    const pad = new THREE.Mesh(padGeo, pawPadMat);
    pad.position.set(0, -0.145, 0.032);
    pad.scale.set(1.05, 0.35, 1.15);
    leg.add(pad);

    tagZone(leg, 'feet');
    return leg;
  };

  const legL = makeLeg('Leg_L', -0.112);
  const legR = makeLeg('Leg_R', 0.112);
  bodyPivot.add(legL, legR);

  // ===== ĐẦU BÁNH BAO PHÚNG PHÍNH (KHÔNG MẢNG MẮT ĐEN) =====
  const headGroup = new THREE.Group();
  headGroup.name = 'Head';
  headGroup.position.set(0, 0.725, 0.012);
  bodyPivot.add(headGroup);

  const headMesh = new THREE.Mesh(createBaoBunHeadGeometry(), faceMat);
  headGroup.add(headMesh);

  // Chỏm tóc đất nặn nhỏ xíu trên đỉnh đầu (giống hệt bao-base.webp!)
  const hairTuft = new THREE.Group();
  hairTuft.name = 'Bao_Hair_Tuft';
  hairTuft.position.set(0.008, 0.252, 0.01);
  const tuft1 = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.068, 12), creamMat);
  tuft1.rotation.z = -0.32;
  tuft1.position.set(0.01, 0.018, 0);
  const tuft2 = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.05, 10), creamMat);
  tuft2.rotation.z = 0.25;
  tuft2.position.set(-0.016, 0.012, 0.005);
  hairTuft.add(tuft1, tuft2);
  headGroup.add(hairTuft);

  // Đôi tai tròn có hõm tai mềm
  const makeEar = (name: string, side: -1 | 1): THREE.Group => {
    const ear = new THREE.Group();
    ear.name = name;
    ear.position.set(side * 0.228, 0.195, -0.012);
    ear.rotation.z = side * -0.22;

    const outer = new THREE.Mesh(new THREE.SphereGeometry(0.094, 24, 18), charcoalMat);
    outer.scale.set(1.04, 1.0, 0.66);
    const inner = new THREE.Mesh(new THREE.SphereGeometry(0.056, 18, 14), innerEarMat);
    inner.scale.set(1.0, 0.95, 0.35);
    inner.position.set(side * -0.006, -0.005, 0.044);

    ear.add(outer, inner);
    return ear;
  };

  const earL = makeEar('Ear_L', -1);
  const earR = makeEar('Ear_R', 1);
  headGroup.add(earL, earR);

  // Đôi mắt to tròn long lanh (khớp tỷ lệ bao-base.webp)
  const eyeBallGeo = new THREE.SphereGeometry(0.049, 24, 18);
  const bigSpecGeo = new THREE.SphereGeometry(0.0155, 12, 10);
  const smallSpecGeo = new THREE.SphereGeometry(0.0065, 10, 8);

  const makeEye = (side: -1 | 1) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.118, 0.006, 0.252);
    eyeGroup.rotation.y = side * 0.24;

    const pupil = new THREE.Mesh(eyeBallGeo, eyeGlossMat);
    pupil.scale.set(0.98, 1.08, 0.64);
    eyeGroup.add(pupil);

    // Điểm sáng mắt to bên trên-phải (như ánh sáng đèn studio của bao-base.webp)
    const spec1 = new THREE.Mesh(bigSpecGeo, highlightMat);
    spec1.position.set(0.014, 0.019, 0.028);
    pupil.add(spec1);

    const spec2 = new THREE.Mesh(smallSpecGeo, highlightMat);
    spec2.position.set(-0.015, -0.016, 0.028);
    pupil.add(spec2);

    headGroup.add(eyeGroup);
    return { eyeGroup, pupil };
  };

  const leftEye = makeEye(-1);
  const rightEye = makeEye(1);

  // Đôi lông mày cong đất nặn biểu cảm
  const browGeo = new THREE.CapsuleGeometry(0.011, 0.036, 8, 12);
  const browL = new THREE.Mesh(browGeo, charcoalMat);
  browL.position.set(-0.118, 0.112, 0.232);
  browL.rotation.z = Math.PI / 2 + 0.28;
  browL.rotation.y = -0.22;
  headGroup.add(browL);

  const browR = new THREE.Mesh(browGeo, charcoalMat);
  browR.position.set(0.118, 0.112, 0.232);
  browR.rotation.z = Math.PI / 2 - 0.28;
  browR.rotation.y = 0.22;
  headGroup.add(browR);

  // Mũi oval nhỏ bóng
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.029, 18, 14), eyeGlossMat);
  nose.position.set(0, -0.026, 0.278);
  nose.scale.set(1.38, 0.82, 0.72);
  headGroup.add(nose);

  // Lớp má hồng siêu mịn tăng sáng khi mood = love (ẩn nhẹ mặc định vì đã có airbrush trên mặt)
  const blushOverlayMat = createClayMaterial({
    color: 0xff7b94,
    roughness: 0.9,
    transparent: true,
    opacity: 0.0,
    clayBump: false,
    sheen: 0,
  });
  const blushGeo = new THREE.SphereGeometry(0.048, 14, 12);
  const blushL = new THREE.Mesh(blushGeo, blushOverlayMat);
  blushL.position.set(-0.188, -0.062, 0.218);
  blushL.scale.set(1.2, 0.65, 0.2);
  blushL.rotation.y = -0.5;
  headGroup.add(blushL);

  const blushR = new THREE.Mesh(blushGeo, blushOverlayMat);
  blushR.position.set(0.188, -0.062, 0.218);
  blushR.scale.set(1.2, 0.65, 0.2);
  blushR.rotation.y = 0.5;
  headGroup.add(blushR);

  // 3 biểu cảm miệng nặn chi tiết
  const mouthHappy = createSmilingMouth(1.0, 1.0);
  mouthHappy.position.set(0, -0.082, 0.268);
  headGroup.add(mouthHappy);

  const mouthOpen = createSmilingMouth(1.24, 1.32);
  mouthOpen.position.set(0, -0.084, 0.268);
  mouthOpen.visible = false;
  headGroup.add(mouthOpen);

  const mouthO = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.008, 10, 20), mouthOMat);
  mouthO.position.set(0, -0.082, 0.274);
  mouthO.visible = false;
  headGroup.add(mouthO);

  tagZone(headGroup, 'head');

  // ===== 8 SOCKETS CHUẨN =====
  const makeSocket = (name: BaoSocketName, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Group => {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };

  const sockets: Record<BaoSocketName, THREE.Group> = {
    socket_hat: makeSocket('socket_hat', headGroup, 0, 0.242, 0.004),
    socket_glasses: makeSocket('socket_glasses', headGroup, 0, 0.006, 0.278),
    socket_hand_R: makeSocket('socket_hand_R', rightArm.arm, 0.15, -0.12, 0.055),
    socket_hand_L: makeSocket('socket_hand_L', leftArm.arm, -0.15, -0.12, 0.055),
    socket_back: makeSocket('socket_back', torsoGroup, 0, 0.04, -0.205),
    socket_foot_L: makeSocket('socket_foot_L', legL, 0, -0.105, 0.02),
    socket_foot_R: makeSocket('socket_foot_R', legR, 0, -0.105, 0.02),
    socket_seat: makeSocket('socket_seat', root, 0, 0, 0),
  };

  const outfitMount = new THREE.Group();
  outfitMount.name = 'Bao_Outfit_Mount';
  torsoGroup.add(outfitMount);

  const vehicleMount = new THREE.Group();
  vehicleMount.name = 'Bao_Vehicle_Mount';
  root.add(vehicleMount);

  const roomMount = new THREE.Group();
  roomMount.name = 'Bao_Room_Mount';
  root.add(roomMount);

  return {
    root,
    bodyPivot,
    torsoGroup,
    torsoMesh,
    bellyPatch,
    headGroup,
    hairTuft,
    earL,
    earR,
    browL,
    browR,
    armL: leftArm.arm,
    armR: rightArm.arm,
    sleeveMountL: leftArm.sleeveMount,
    sleeveMountR: rightArm.sleeveMount,
    legL,
    legR,
    tail,
    eyeL: leftEye.eyeGroup,
    eyeR: rightEye.eyeGroup,
    pupilL: leftEye.pupil,
    pupilR: rightEye.pupil,
    blushL,
    blushR,
    mouthHappy,
    mouthOpen,
    mouthO,
    sockets,
    outfitMount,
    vehicleMount,
    roomMount,
  };
}
