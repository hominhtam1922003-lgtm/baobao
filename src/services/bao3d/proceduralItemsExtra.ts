import * as THREE from 'three';
import { createBaoPearTorsoGeometry } from './baoRig';
import { createClayMaterial } from './clayMaterial';
import { buildFlushCheekDecal } from './fabricTextures';

function markChroma(mesh: THREE.Mesh, role: 'primary' | 'accent'): THREE.Mesh {
  mesh.userData.chromaRole = role;
  return mesh;
}

/**
 * Dựng 36 món mở rộng còn lại trong SHOP_CATALOG theo chuẩn nhựa mịn Pop Mart,
 * giúp 100% 70/70 món trong Tiệm của Bao đều lên 3D ngay (và có thể thay bằng .glb riêng bất kỳ lúc nào).
 */
export function buildProceduralExtraItem(itemId: string): THREE.Group | null {
  const g = new THREE.Group();
  g.name = `item_${itemId}`;

  switch (itemId) {
    // ===== MŨ & ĐẦU MỞ RỘNG (6) =====
    case 'explorer-cap': {
      const matP = createClayMaterial({ color: 0xf77f00, roughness: 0.58 });
      const matA = createClayMaterial({ color: 0xffe5b4, roughness: 0.62 });
      const dome = markChroma(
        new THREE.Mesh(new THREE.SphereGeometry(0.215, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.54), matP),
        'primary',
      );
      dome.scale.set(1.06, 0.82, 1.04);
      dome.position.y = -0.025;
      const brim = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.02, 28), matP), 'primary');
      brim.scale.set(1.02, 1, 1.12);
      brim.position.set(0, -0.02, 0.02);
      const band = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.018, 10, 26), matA), 'accent');
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.005;
      const compass = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.014, 16), matA);
      compass.rotation.x = Math.PI / 2;
      compass.position.set(0, 0.055, 0.215);
      g.add(dome, brim, band, compass);
      return g;
    }

    case 'panda-earmuffs': {
      const bandMat = createClayMaterial({ color: 0x2b2d42, roughness: 0.56 });
      const padWhite = createClayMaterial({ color: 0xfffaf2, roughness: 0.62 });
      const padDark = createClayMaterial({ color: 0x222228, roughness: 0.58 });
      const band = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.024, 12, 30, Math.PI), bandMat), 'accent');
      band.position.y = -0.17;
      g.add(band);
      for (const side of [-1, 1]) {
        const muff = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.088, 18, 14), padWhite), 'primary');
        muff.scale.set(0.62, 1, 1);
        muff.position.set(side * 0.295, -0.16, 0);
        const miniEar = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), padDark);
        miniEar.position.set(side * 0.305, -0.09, 0.025);
        g.add(muff, miniEar);
      }
      return g;
    }

    case 'tiger-hat': {
      const matP = createClayMaterial({ color: 0xf4a261, roughness: 0.58 });
      const matA = createClayMaterial({ color: 0xe63946, roughness: 0.56 });
      const darkMat = createClayMaterial({ color: 0x2b241d, roughness: 0.55 });
      const dome = markChroma(
        new THREE.Mesh(new THREE.SphereGeometry(0.255, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.56), matP),
        'primary',
      );
      dome.scale.set(1.08, 0.88, 1.02);
      dome.position.y = -0.12;
      const rim = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.036, 12, 28), matA), 'accent');
      rim.rotation.x = Math.PI / 2;
      rim.position.y = -0.055;
      for (const side of [-1, 1]) {
        const ear = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.058, 14, 12), matP), 'primary');
        ear.position.set(side * 0.16, 0.105, 0.02);
        const inner = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 10), matA), 'accent');
        inner.position.set(side * 0.16, 0.105, 0.055);
        g.add(ear, inner);
      }
      // Chữ 王 (Vương) trên trán mũ hổ
      for (const y of [0.052, 0.022, -0.008]) {
        const bar = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.068, 6, 8), darkMat);
        bar.rotation.z = Math.PI / 2;
        bar.position.set(0, y, 0.242);
        g.add(bar);
      }
      const vBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.068, 6, 8), darkMat);
      vBar.position.set(0, 0.022, 0.242);
      g.add(dome, rim, vBar);
      return g;
    }

    case 'jade-hairpin': {
      const jadeMat = createClayMaterial({ color: 0x2ec4b6, roughness: 0.26, clearcoat: 0.75 });
      const goldMat = createClayMaterial({ color: 0xffd166, roughness: 0.3, metalness: 0.55 });
      const pin = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.007, 0.42, 12), jadeMat), 'primary');
      pin.rotation.z = 1.15;
      pin.position.set(0.02, 0.055, -0.02);
      const blossom = markChroma(new THREE.Mesh(new THREE.OctahedronGeometry(0.044, 1), jadeMat), 'primary');
      blossom.position.set(0.19, 0.135, -0.01);
      const tassel = markChroma(new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.09, 12), goldMat), 'accent');
      tassel.position.set(0.22, 0.05, -0.01);
      g.add(pin, blossom, tassel);
      return g;
    }

    case 'dragon-headband': {
      const goldMat = createClayMaterial({ color: 0xffc531, roughness: 0.32, metalness: 0.48 });
      const redMat = createClayMaterial({ color: 0xe63946, roughness: 0.52 });
      const band = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.026, 12, 28, Math.PI * 0.95), redMat), 'accent');
      band.position.y = -0.145;
      band.rotation.z = Math.PI * 0.025;
      const crest = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 14), goldMat), 'primary');
      crest.scale.set(1.25, 0.85, 0.75);
      crest.position.set(0, 0.09, 0.075);
      for (const side of [-1, 1]) {
        const horn = markChroma(new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.11, 10), goldMat), 'primary');
        horn.position.set(side * 0.075, 0.155, 0.05);
        horn.rotation.z = side * -0.45;
        g.add(horn);
      }
      g.add(band, crest);
      return g;
    }

    case 'zhuangyuan-hat': {
      const redMat = createClayMaterial({ color: 0xc1121f, roughness: 0.52 });
      const goldMat = createClayMaterial({ color: 0xffc531, roughness: 0.3, metalness: 0.52 });
      const base = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.185, 0.11, 24), redMat), 'primary');
      base.position.y = 0.035;
      const top = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.16, 0.085, 24), redMat), 'primary');
      top.position.set(0, 0.115, -0.02);
      const band = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.184, 0.015, 10, 26), goldMat), 'accent');
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.005;
      // 2 cánh chuồn mũ trạng nguyên vươn 2 bên
      for (const side of [-1, 1]) {
        const wing = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.24, 8, 12), goldMat), 'accent');
        wing.rotation.z = Math.PI / 2;
        wing.scale.set(1, 1, 0.45);
        wing.position.set(side * 0.28, 0.065, -0.01);
        g.add(wing);
      }
      g.add(base, top, band);
      return g;
    }

    // ===== KÍNH & MẶT MỞ RỘNG (3) =====
    case 'plum-sticker': {
      // Hoa mai dán má dạng decal uốn cong siêu mỏng áp sát bề mặt má Bao
      for (const side of [-1, 1] as const) {
        g.add(buildFlushCheekDecal('plum-sticker', side));
      }
      return g;
    }

    case 'sleep-mask': {
      const matP = createClayMaterial({ color: 0x90e0ef, roughness: 0.62 });
      const matA = createClayMaterial({ color: 0xffffff, roughness: 0.6 });
      const mask = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.16, 12, 16), matP), 'primary');
      mask.rotation.z = Math.PI / 2;
      mask.scale.set(1, 1, 0.35);
      mask.position.set(0, 0.008, 0.008);
      for (const side of [-1, 1]) {
        const arc = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.006, 8, 16, Math.PI), matA), 'accent');
        arc.rotation.z = Math.PI;
        arc.position.set(side * 0.072, 0.006, 0.032);
        g.add(arc);
      }
      g.add(mask);
      return g;
    }

    case 'opera-mask': {
      const redMat = createClayMaterial({ color: 0xd62828, roughness: 0.45, clearcoat: 0.35 });
      const whiteMat = createClayMaterial({ color: 0xfffaf2, roughness: 0.52 });
      const goldMat = createClayMaterial({ color: 0xffc531, roughness: 0.32, metalness: 0.45 });
      const shield = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.165, 22, 18, -Math.PI * 0.38, Math.PI * 0.76, Math.PI * 0.25, Math.PI * 0.5), redMat), 'primary');
      shield.position.set(0, 0.005, -0.145);
      shield.rotation.y = Math.PI / 2;
      const brow = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.012, 8, 18, Math.PI), whiteMat), 'accent');
      brow.position.set(0, 0.03, 0.024);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), goldMat);
      gem.position.set(0, 0.065, 0.025);
      g.add(shield, brow, gem);
      return g;
    }

    // ===== TRANG PHỤC MỞ RỘNG (7) =====
    case 'school-uniform': {
      const matP = createClayMaterial({ color: 0xfffdf9, roughness: 0.58 });
      const navyMat = createClayMaterial({ color: 0x1d3557, roughness: 0.58 });
      const bowMat = createClayMaterial({ color: 0xe63946, roughness: 0.54 });
      const torso = markChroma(new THREE.Mesh(createBaoPearTorsoGeometry(0.014, 0.24, 0.96), matP), 'primary');
      const collar = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.162, 0.036, 12, 28), navyMat), 'accent');
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 0.165, 0);
      const bow = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), bowMat);
      bow.scale.set(1.5, 0.7, 0.55);
      bow.position.set(0, 0.132, 0.185);
      const hem = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.222, 0.022, 12, 30), navyMat), 'accent');
      hem.rotation.x = Math.PI / 2;
      hem.position.y = -0.095;
      g.add(torso, collar, bow, hem);
      return g;
    }

    case 'panda-hoodie': {
      const matP = createClayMaterial({ color: 0xfffdf9, roughness: 0.8 });
      const matBlk = createClayMaterial({ color: 0x2b2d42, roughness: 0.78 });
      const torso = markChroma(new THREE.Mesh(createBaoPearTorsoGeometry(0.014, 0.25, 0.96), matP), 'primary');
      // Mũ trùm gấp sau gáy + 2 tai gấu trúc đen
      const hood = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.045, 14, 28), matBlk), 'accent');
      hood.rotation.x = Math.PI / 2 + 0.24;
      hood.position.set(0, 0.162, -0.025);
      for (const side of [-1, 1]) {
        const ear = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), matBlk), 'accent');
        ear.scale.set(1, 1, 0.55);
        ear.position.set(side * 0.105, 0.205, -0.055);
        g.add(ear);
      }
      // Mặt gấu trúc in trước ngực: 2 mắt đen + mũi
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), matBlk);
        eye.scale.set(0.8, 1.15, 0.4);
        eye.position.set(side * 0.052, 0.055, 0.218);
        eye.rotation.x = -0.15;
        g.add(eye);
      }
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), matBlk);
      nose.scale.set(1.25, 0.75, 0.5);
      nose.position.set(0, 0.012, 0.228);
      const hem = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.222, 0.022, 12, 30), matBlk), 'accent');
      hem.rotation.x = Math.PI / 2;
      hem.scale.set(1.04, 0.92, 1);
      hem.position.y = -0.095;
      g.add(torso, hood, nose, hem);
      return g;
    }

    case 'raincoat': {
      const matP = createClayMaterial({ color: 0xffc531, roughness: 0.34 });
      const matA = createClayMaterial({ color: 0xfff7f0, roughness: 0.5 });
      const torso = markChroma(new THREE.Mesh(createBaoPearTorsoGeometry(0.015, 0.25, 0.97), matP), 'primary');
      // Mũ áo mưa gấp sau gáy
      const hood = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.168, 0.042, 14, 28), matP), 'primary');
      hood.rotation.x = Math.PI / 2 + 0.24;
      hood.position.set(0, 0.162, -0.025);
      // Khóa kéo trắng giữa thân
      const zip = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.25, 6, 8), matA), 'accent');
      zip.position.set(0, 0.03, 0.218);
      zip.rotation.x = -0.14;
      const hem = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.224, 0.02, 12, 30), matA), 'accent');
      hem.rotation.x = Math.PI / 2;
      hem.scale.set(1.04, 0.92, 1);
      hem.position.y = -0.098;
      g.add(torso, hood, zip, hem);
      return g;
    }

    case 'red-tang-top': {
      const matP = createClayMaterial({ color: 0xd62828, roughness: 0.72 });
      const matA = createClayMaterial({ color: 0xffc531, roughness: 0.36, metalness: 0.42 });
      const torso = markChroma(new THREE.Mesh(createBaoPearTorsoGeometry(0.015, 0.22, 0.98), matP), 'primary');
      // Cổ đứng viền vàng (bản ngắn của tang-suit)
      const collar = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.155, 0.056, 28), matA), 'accent');
      collar.position.set(0, 0.175, 0);
      const placket = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.24, 8, 10), matA), 'accent');
      placket.position.set(0, 0.03, 0.212);
      placket.rotation.x = -0.14;
      for (const [y, z] of [
        [0.105, 0.198],
        [0.035, 0.216],
      ]) {
        const frog = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.068, 8, 10), matA), 'accent');
        frog.rotation.z = Math.PI / 2;
        frog.position.set(0, y, z);
        const knot = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 10), matA), 'accent');
        knot.position.set(0, y, z + 0.008);
        g.add(frog, knot);
      }
      const hem = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.018, 12, 32), matA), 'accent');
      hem.rotation.x = Math.PI / 2;
      hem.scale.set(1.04, 0.92, 1);
      hem.position.y = -0.102;
      g.add(torso, collar, placket, hem);
      return g;
    }

    case 'pyjama-set': {
      const matP = createClayMaterial({ color: 0x8ecae6, roughness: 0.62 });
      const starMat = createClayMaterial({ color: 0xffd166, roughness: 0.42 });
      const torso = markChroma(new THREE.Mesh(createBaoPearTorsoGeometry(0.014, 0.22, 0.96), matP), 'primary');
      const collar = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.026, 12, 26), starMat), 'accent');
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.165;
      for (const [x, y, z] of [[-0.08, 0.06, 0.205], [0.09, -0.01, 0.215], [0, -0.06, 0.225]]) {
        const star = markChroma(new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), starMat), 'accent');
        star.position.set(x, y, z);
        g.add(star);
      }
      g.add(torso, collar);
      return g;
    }

    case 'sport-set': {
      const matP = createClayMaterial({ color: 0x1cb0f6, roughness: 0.56 });
      const matA = createClayMaterial({ color: 0xffffff, roughness: 0.56 });
      const torso = markChroma(new THREE.Mesh(createBaoPearTorsoGeometry(0.014, 0.24, 0.96), matP), 'primary');
      const zip = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.25, 6, 8), matA), 'accent');
      zip.position.set(0, 0.03, 0.215);
      zip.rotation.x = -0.14;
      const collar = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.158, 0.048, 26), matA), 'accent');
      collar.position.y = 0.172;
      g.add(torso, zip, collar);
      return g;
    }

    case 'kungfu-set': {
      const matP = createClayMaterial({ color: 0x1b998b, roughness: 0.56 });
      const beltMat = createClayMaterial({ color: 0x222228, roughness: 0.58 });
      const goldMat = createClayMaterial({ color: 0xffd166, roughness: 0.36, metalness: 0.42 });
      const torso = markChroma(new THREE.Mesh(createBaoPearTorsoGeometry(0.015, 0.22, 0.96), matP), 'primary');
      const belt = new THREE.Mesh(new THREE.TorusGeometry(0.224, 0.028, 12, 30), beltMat);
      belt.rotation.x = Math.PI / 2;
      belt.position.y = -0.055;
      const trim = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.022, 10, 26), goldMat), 'accent');
      trim.rotation.x = Math.PI / 2;
      trim.position.y = 0.168;
      g.add(torso, belt, trim);
      return g;
    }

    case 'qipao-set': {
      const matP = createClayMaterial({ color: 0xe63946, roughness: 0.54 });
      const matA = createClayMaterial({ color: 0xffc8dd, roughness: 0.52 });
      const robe = markChroma(new THREE.Mesh(createBaoPearTorsoGeometry(0.015, 0.18, 0.98), matP), 'primary');
      const collar = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.142, 0.155, 0.052, 26), matA), 'accent');
      collar.position.y = 0.175;
      const sash = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.018, 10, 30), matA), 'accent');
      sash.rotation.x = Math.PI / 2;
      sash.position.y = -0.108;
      const flower = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), matA), 'accent');
      flower.scale.set(1.2, 1.2, 0.4);
      flower.position.set(0.075, 0.06, 0.205);
      g.add(robe, collar, sash, flower);
      return g;
    }

    case 'hanfu-set': {
      const matP = createClayMaterial({ color: 0x72efdd, roughness: 0.56 });
      const matA = createClayMaterial({ color: 0xfff8f0, roughness: 0.58 });
      const ribbonMat = createClayMaterial({ color: 0xff8fab, roughness: 0.52 });
      const robe = markChroma(new THREE.Mesh(createBaoPearTorsoGeometry(0.016, 0.16, 0.98), matP), 'primary');
      const crossL = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.22, 8, 10), matA), 'accent');
      crossL.position.set(-0.04, 0.085, 0.195);
      crossL.rotation.z = -0.45;
      const crossR = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.22, 8, 10), matA), 'accent');
      crossR.position.set(0.04, 0.085, 0.195);
      crossR.rotation.z = 0.45;
      const belt = new THREE.Mesh(new THREE.TorusGeometry(0.222, 0.025, 12, 30), ribbonMat);
      belt.rotation.x = Math.PI / 2;
      belt.position.y = -0.025;
      g.add(robe, crossL, crossR, belt);
      return g;
    }

    case 'dragon-dance-set': {
      const matP = createClayMaterial({ color: 0xd90429, roughness: 0.48 });
      const goldMat = createClayMaterial({ color: 0xffd147, roughness: 0.28, metalness: 0.55 });
      const robe = markChroma(new THREE.Mesh(createBaoPearTorsoGeometry(0.017, 0.18, 0.98), matP), 'primary');
      const collar = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.036, 12, 28), goldMat), 'accent');
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.168;
      const belt = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.226, 0.03, 12, 30), goldMat), 'accent');
      belt.rotation.x = Math.PI / 2;
      belt.position.y = -0.055;
      const medallion = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.016, 18), goldMat), 'accent');
      medallion.rotation.x = Math.PI / 2;
      medallion.position.set(0, 0.045, 0.222);
      g.add(robe, collar, belt, medallion);
      return g;
    }

    // ===== PHỤ KIỆN CẦM TAY & LƯNG MỞ RỘNG (7) =====
    case 'orange-backpack': {
      const matP = createClayMaterial({ color: 0xf77f00, roughness: 0.58 });
      const matA = createClayMaterial({ color: 0xffd166, roughness: 0.56 });
      const body = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.11, 14, 18), matP), 'primary');
      body.scale.set(1.08, 1, 0.72);
      body.position.set(0, 0, -0.05);
      const pocket = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.06, 10, 14), matA), 'accent');
      pocket.rotation.z = Math.PI / 2;
      pocket.scale.set(1, 1, 0.55);
      pocket.position.set(0, -0.055, -0.135);
      g.add(body, pocket);
      return g;
    }

    case 'music-notes': {
      const noteMat = createClayMaterial({ color: 0x9b5de5, emissive: 0x7b2cbf, emissiveIntensity: 0.35, roughness: 0.36 });
      for (const [x, y, z, s] of [[-0.26, 0.34, 0.1, 1], [0.28, 0.42, 0.08, 0.85], [0.06, 0.58, -0.05, 0.9]]) {
        const n = new THREE.Group();
        n.position.set(x, y, z);
        n.scale.setScalar(s);
        const head = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), noteMat), 'primary');
        head.scale.set(1.2, 0.85, 0.7);
        const stem = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 8), noteMat), 'primary');
        stem.position.set(0.025, 0.06, 0);
        const flag = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.05, 6, 8), noteMat), 'primary');
        flag.position.set(0.05, 0.105, 0);
        flag.rotation.z = -0.85;
        n.add(head, stem, flag);
        g.add(n);
      }
      return g;
    }

    case 'rattle-drum': {
      const redMat = createClayMaterial({ color: 0xe63946, roughness: 0.52 });
      const creamMat = createClayMaterial({ color: 0xfff3d6, roughness: 0.58 });
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.22, 10), createClayMaterial({ color: 0xc9963b }));
      const drum = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.042, 20), redMat), 'primary');
      drum.rotation.x = Math.PI / 2;
      drum.position.y = 0.11;
      const face = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.046, 20), creamMat), 'accent');
      face.rotation.x = Math.PI / 2;
      face.position.y = 0.11;
      for (const side of [-1, 1]) {
        const bead = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 10), redMat);
        bead.position.set(side * 0.088, 0.09, 0);
        g.add(bead);
      }
      g.add(handle, drum, face);
      return g;
    }

    case 'calligraphy-brush': {
      const woodMat = createClayMaterial({ color: 0xc9963b, roughness: 0.56 });
      const tipMat = createClayMaterial({ color: 0x222228, roughness: 0.45 });
      const shaft = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.28, 12), woodMat), 'primary');
      const tip = markChroma(new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.075, 14), tipMat), 'accent');
      tip.position.y = 0.175;
      g.add(shaft, tip);
      g.rotation.z = -0.35;
      return g;
    }

    case 'paper-kite': {
      const matP = createClayMaterial({ color: 0xff6b6b, roughness: 0.52 });
      const matA = createClayMaterial({ color: 0xffd166, roughness: 0.48 });
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.26, 8), createClayMaterial({ color: 0xc9963b }));
      const kite = markChroma(new THREE.Mesh(new THREE.OctahedronGeometry(0.115, 0), matP), 'primary');
      kite.scale.set(0.85, 1.25, 0.14);
      kite.position.set(0.04, 0.24, 0);
      const tail = markChroma(new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.12, 10), matA), 'accent');
      tail.position.set(0.04, 0.08, 0);
      tail.rotation.z = Math.PI;
      g.add(stick, kite, tail);
      return g;
    }

    case 'oil-paper-umbrella': {
      const matP = createClayMaterial({ color: 0xffb3c6, roughness: 0.54, doubleSided: true });
      const woodMat = createClayMaterial({ color: 0x8d5b2d, roughness: 0.58 });
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.52, 10), woodMat);
      handle.position.y = 0.22;
      const canopy = markChroma(new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.14, 24, 1, true), matP), 'primary');
      canopy.position.y = 0.48;
      g.add(handle, canopy);
      g.rotation.z = -0.18;
      return g;
    }

    case 'jade-flute': {
      const jadeMat = createClayMaterial({ color: 0x40916c, roughness: 0.28, clearcoat: 0.7 });
      const tasselMat = createClayMaterial({ color: 0xe63946, roughness: 0.52 });
      const tube = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.38, 14), jadeMat), 'primary');
      tube.rotation.z = Math.PI / 2 - 0.18;
      const tassel = markChroma(new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.085, 10), tasselMat), 'accent');
      tassel.position.set(0.18, -0.075, 0);
      g.add(tube, tassel);
      return g;
    }

    // ===== GIÀY DÉP MỞ RỘNG (4) =====
    case 'rattan-slippers': {
      const matP = createClayMaterial({ color: 0xe9c46a, roughness: 0.62 });
      const matA = createClayMaterial({ color: 0x2a9d8f, roughness: 0.58 });
      const sole = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.085, 10, 16), matP), 'primary');
      sole.rotation.x = Math.PI / 2;
      sole.scale.set(1, 1, 0.35);
      sole.position.set(0, -0.02, 0.024);
      const strap = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.016, 8, 18, Math.PI), matA), 'accent');
      strap.position.set(0, -0.005, 0.036);
      g.add(sole, strap);
      return g;
    }

    case 'tiger-shoes': {
      const matP = createClayMaterial({ color: 0xf4a261, roughness: 0.58 });
      const matA = createClayMaterial({ color: 0xe63946, roughness: 0.56 });
      const shoe = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.08, 12, 16), matP), 'primary');
      shoe.rotation.x = Math.PI / 2;
      shoe.position.set(0, 0.005, 0.025);
      const nose = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), matA), 'accent');
      nose.position.set(0, 0.02, 0.1);
      g.add(shoe, nose);
      return g;
    }

    case 'kungfu-cloth-shoes': {
      const blackMat = createClayMaterial({ color: 0x222228, roughness: 0.6 });
      const whiteMat = createClayMaterial({ color: 0xfffdf9, roughness: 0.6 });
      const upper = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.066, 0.082, 12, 16), blackMat), 'primary');
      upper.rotation.x = Math.PI / 2;
      upper.position.set(0, 0.005, 0.022);
      const sole = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.086, 10, 16), whiteMat), 'accent');
      sole.rotation.x = Math.PI / 2;
      sole.scale.set(1, 1, 0.38);
      sole.position.set(0, -0.026, 0.022);
      g.add(upper, sole);
      return g;
    }

    case 'embroidered-shoes': {
      const silkMat = createClayMaterial({ color: 0xff8fab, roughness: 0.48 });
      const lotusMat = createClayMaterial({ color: 0xffe5ec, roughness: 0.52 });
      const upper = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.066, 0.082, 12, 16), silkMat), 'primary');
      upper.rotation.x = Math.PI / 2;
      upper.position.set(0, 0.005, 0.024);
      const flower = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), lotusMat), 'accent');
      flower.scale.set(1.2, 0.65, 1);
      flower.position.set(0, 0.042, 0.078);
      g.add(upper, flower);
      return g;
    }

    // ===== XE CỘ MỞ RỘNG (4) =====
    case 'xe-may': {
      const redMat = createClayMaterial({ color: 0xe63946, roughness: 0.36, clearcoat: 0.5 });
      const creamMat = createClayMaterial({ color: 0xfff8ee, roughness: 0.45 });
      const tireMat = createClayMaterial({ color: 0x2b2d42, roughness: 0.65 });
      for (const z of [0.36, -0.32]) {
        const w = new THREE.Group();
        w.position.set(0, 0.16, z);
        w.userData.spinWheel = true;
        const tire = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.052, 14, 24), tireMat);
        tire.rotation.y = Math.PI / 2;
        w.add(tire);
        g.add(w);
      }
      const hull = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.46, 14, 18), redMat), 'primary');
      hull.rotation.x = Math.PI / 2;
      hull.position.set(0, 0.25, 0);
      const shield = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 0.42, 18), redMat), 'primary');
      shield.position.set(0, 0.36, 0.32);
      shield.rotation.x = -0.18;
      const headLight = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), createClayMaterial({ color: 0xfff3b0, emissive: 0xffd166, emissiveIntensity: 0.5 }));
      headLight.position.set(0, 0.52, 0.41);
      const seat = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.24, 10, 14), creamMat), 'accent');
      seat.rotation.x = Math.PI / 2;
      seat.position.set(0, 0.36, -0.12);
      g.add(hull, shield, headLight, seat);
      return g;
    }

    case 'xe-lua': {
      const navyMat = createClayMaterial({ color: 0x2b59c3, roughness: 0.42, clearcoat: 0.35 });
      const goldMat = createClayMaterial({ color: 0xffc531, roughness: 0.35, metalness: 0.42 });
      const body = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.92, 22), navyMat), 'primary');
      body.rotation.x = Math.PI / 2;
      body.position.set(0, 0.34, 0.05);
      const chimney = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.062, 0.28, 16), goldMat), 'accent');
      chimney.position.set(0, 0.62, 0.36);
      const bumper = markChroma(new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.22, 16), goldMat), 'accent');
      bumper.rotation.x = Math.PI / 2;
      bumper.position.set(0, 0.22, 0.58);
      for (const [wx, wz] of [[-0.28, 0.32], [0.28, 0.32], [-0.28, -0.24], [0.28, -0.24]]) {
        const w = new THREE.Group();
        w.position.set(wx, 0.14, wz);
        w.userData.spinWheel = true;
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.07, 18), goldMat);
        rim.rotation.z = Math.PI / 2;
        w.add(rim);
        g.add(w);
      }
      g.add(body, chimney, bumper);
      return g;
    }

    case 'thuyen-rong': {
      const redMat = createClayMaterial({ color: 0xd62828, roughness: 0.46 });
      const goldMat = createClayMaterial({ color: 0xffc531, roughness: 0.32, metalness: 0.48 });
      const hull = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.88, 14, 20), redMat), 'primary');
      hull.rotation.x = Math.PI / 2;
      hull.scale.set(1.25, 0.72, 1);
      hull.position.set(0, 0.18, 0);
      const dragonHead = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 14), goldMat), 'accent');
      dragonHead.position.set(0, 0.42, 0.64);
      const neck = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 0.26, 14), redMat), 'primary');
      neck.position.set(0, 0.3, 0.56);
      neck.rotation.x = 0.35;
      g.add(hull, dragonHead, neck);
      return g;
    }

    case 'khinh-khi-cau': {
      const redMat = createClayMaterial({ color: 0xe63946, roughness: 0.52 });
      const creamMat = createClayMaterial({ color: 0xfff3d6, roughness: 0.58 });
      const basketMat = createClayMaterial({ color: 0xc9963b, roughness: 0.62 });
      const ropeMat = createClayMaterial({ color: 0x8d5b2d, roughness: 0.8 });
      const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.34, 20), basketMat);
      basket.position.set(0, 0.18, 0);
      const balloon = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.48, 24, 18), redMat), 'primary');
      balloon.scale.set(1, 1.16, 1);
      balloon.position.set(0, 1.52, -0.04);
      const stripe = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.045, 12, 28), creamMat), 'accent');
      stripe.rotation.x = Math.PI / 2;
      stripe.position.set(0, 1.52, -0.04);
      // 4 dây treo nối giỏ với quả cầu
      for (const [rx, rz] of [[-0.24, 0.18], [0.24, 0.18], [-0.24, -0.18], [0.24, -0.18]]) {
        const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.78, 8), ropeMat);
        rope.position.set(rx, 0.72, rz - 0.02);
        g.add(rope);
      }
      g.add(basket, balloon, stripe);
      return g;
    }

    // ===== NHÀ CỬA DIORAMA MỞ RỘNG (5) =====
    case 'nha-co':
    case 'tu-hop-vien': {
      const isCourtyard = itemId === 'tu-hop-vien';
      const tileMat = createClayMaterial({ color: 0x4a4e69, roughness: 0.58 });
      const wallMat = createClayMaterial({ color: isCourtyard ? 0xd62828 : 0xfff3d6, roughness: 0.6 });
      const baseMat = createClayMaterial({ color: 0xd8c3a5, roughness: 0.65 });
      const ground = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.9, 0.12, 32), baseMat);
      ground.position.y = -0.06;
      const wall = markChroma(new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.72, 0.42), wallMat), 'primary');
      wall.position.set(0, 0.36, -0.52);
      const roof = markChroma(new THREE.Mesh(new THREE.ConeGeometry(0.92, 0.32, 4), tileMat), 'accent');
      roof.position.set(0, 0.88, -0.52);
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1.25, 0.9, 0.68);
      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.058, 14, 12), createClayMaterial({ color: 0xe63946, emissive: 0xff595e, emissiveIntensity: 0.45 }));
      lantern.position.set(0, 0.66, -0.28);
      g.add(ground, wall, roof, lantern);
      return g;
    }

    case 'biet-thu': {
      const wallMat = createClayMaterial({ color: 0xfff8f0, roughness: 0.58 });
      const roofMat = createClayMaterial({ color: 0xff8fab, roughness: 0.52 });
      const grassMat = createClayMaterial({ color: 0x74c69d, roughness: 0.62 });
      const ground = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 0.92, 0.12, 32), grassMat);
      ground.position.y = -0.06;
      const floor1 = markChroma(new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.54, 0.46), wallMat), 'primary');
      floor1.position.set(0, 0.27, -0.54);
      const floor2 = markChroma(new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.42, 0.4), wallMat), 'primary');
      floor2.position.set(0, 0.72, -0.54);
      const roof = markChroma(new THREE.Mesh(new THREE.ConeGeometry(0.72, 0.28, 4), roofMat), 'accent');
      roof.position.set(0, 1.06, -0.54);
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1.2, 0.9, 0.75);
      g.add(ground, floor1, floor2, roof);
      return g;
    }

    case 'lau-dai': {
      const pinkMat = createClayMaterial({ color: 0xffc2d4, roughness: 0.52 });
      const goldMat = createClayMaterial({ color: 0xffd147, roughness: 0.3, metalness: 0.5 });
      const cloudMat = createClayMaterial({ color: 0xfffaff, roughness: 0.6 });
      const cloud = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 0.86, 0.14, 32), cloudMat);
      cloud.position.y = -0.07;
      const keep = markChroma(new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.76, 0.42), pinkMat), 'primary');
      keep.position.set(0, 0.38, -0.54);
      for (const [tx, th] of [[-0.52, 0.96], [0, 1.18], [0.52, 0.96]]) {
        const tower = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, th, 16), pinkMat), 'primary');
        tower.position.set(tx, th / 2, -0.54);
        const spire = markChroma(new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.34, 16), goldMat), 'accent');
        spire.position.set(tx, th + 0.16, -0.54);
        g.add(tower, spire);
      }
      g.add(cloud, keep);
      return g;
    }

    case 'leu-mong-co': {
      const creamMat = createClayMaterial({ color: 0xfffaf0, roughness: 0.6 });
      const redMat = createClayMaterial({ color: 0xd62828, roughness: 0.54 });
      const grassMat = createClayMaterial({ color: 0x80ed99, roughness: 0.64 });
      const ground = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 0.9, 0.12, 32), grassMat);
      ground.position.y = -0.06;
      const wall = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.58, 0.52, 26), creamMat), 'primary');
      wall.position.set(0, 0.26, -0.58);
      const dome = markChroma(new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.32, 26), creamMat), 'primary');
      dome.position.set(0, 0.68, -0.58);
      const band = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.57, 0.025, 10, 28), redMat), 'accent');
      band.rotation.x = Math.PI / 2;
      band.position.set(0, 0.48, -0.58);
      g.add(ground, wall, dome, band);
      return g;
    }

    // ===== SET NGUYỆT THẦN — 5 MÓN ĐỘC QUYỀN PASS THÁNG =====
    case 'moon-boots': {
      const goldMat = createClayMaterial({ color: 0xffc531, roughness: 0.3, metalness: 0.48, clearcoat: 0.7 });
      const navyMat = createClayMaterial({ color: 0x262a56, roughness: 0.45 });
      const sole = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.094, 0.036, 20), goldMat), 'primary');
      sole.scale.set(1.0, 1, 1.32);
      sole.position.set(0, 0.018, 0.014);
      const upper = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.082, 18, 14), navyMat), 'accent');
      upper.scale.set(1.0, 0.78, 1.28);
      upper.position.set(0, 0.056, 0.014);
      const cuff = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.016, 10, 20), goldMat), 'primary');
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(0, 0.092, -0.002);
      g.add(sole, upper, cuff);
      return g;
    }

    case 'moon-glasses': {
      const goldMat = createClayMaterial({ color: 0xffd166, roughness: 0.22, metalness: 0.65, clearcoat: 0.85 });
      const lensMat = new THREE.MeshPhysicalMaterial({
        color: 0x4361ee,
        roughness: 0.08,
        metalness: 0.05,
        transmission: 0.55,
        transparent: true,
        opacity: 0.72,
        clearcoat: 1,
      });
      for (const side of [-1, 1]) {
        const rim = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.011, 12, 24), goldMat), 'primary');
        rim.position.set(side * 0.112, 0, 0.025);
        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.066, 22), lensMat);
        lens.position.set(side * 0.112, 0, 0.026);
        const gem = markChroma(new THREE.Mesh(new THREE.OctahedronGeometry(0.018, 0), goldMat), 'primary');
        gem.position.set(side * 0.186, 0.032, 0.028);
        g.add(rim, lens, gem);
      }
      const bridge = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.08, 10), goldMat), 'primary');
      bridge.rotation.z = Math.PI / 2;
      bridge.position.set(0, 0.012, 0.028);
      g.add(bridge);
      return g;
    }

    case 'moon-staff': {
      const goldMat = createClayMaterial({ color: 0xffc531, roughness: 0.24, metalness: 0.62, clearcoat: 0.85 });
      const orbMat = createClayMaterial({
        color: 0x4cc9f0,
        roughness: 0.15,
        emissive: 0x4cc9f0,
        emissiveIntensity: 0.5,
        clearcoat: 1,
      });
      const pole = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.013, 0.64, 14), goldMat), 'primary');
      pole.position.y = 0.18;
      const crescent = markChroma(
        new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.018, 12, 28, Math.PI * 1.38), goldMat),
        'primary',
      );
      crescent.position.set(0, 0.56, 0);
      crescent.rotation.z = 0.85;
      const orb = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.042, 18, 16), orbMat), 'accent');
      orb.position.set(0, 0.56, 0);
      g.add(pole, crescent, orb);
      return g;
    }

    case 'moon-robe': {
      const navyMat = createClayMaterial({ color: 0x262a56, roughness: 0.5 });
      const goldMat = createClayMaterial({ color: 0xffc531, roughness: 0.26, metalness: 0.58, clearcoat: 0.7 });
      const robe = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.275, 0.36, 28), navyMat), 'primary');
      robe.position.y = 0.02;
      const collar = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.182, 0.022, 12, 28), goldMat), 'accent');
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.185;
      const sash = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.02, 10, 28), goldMat), 'accent');
      sash.rotation.x = Math.PI / 2;
      sash.position.y = -0.02;
      const charm = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.009, 10, 18, Math.PI * 1.4), goldMat), 'accent');
      charm.position.set(0, 0.01, 0.262);
      charm.rotation.z = 0.8;
      g.add(robe, collar, sash, charm);
      return g;
    }

    case 'moon-crown': {
      const goldMat = createClayMaterial({ color: 0xffd147, roughness: 0.22, metalness: 0.68, clearcoat: 0.9 });
      const gemMat = createClayMaterial({
        color: 0x4361ee,
        roughness: 0.14,
        emissive: 0x3a86ff,
        emissiveIntensity: 0.45,
        clearcoat: 1,
      });
      const band = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.132, 0.072, 24), goldMat), 'primary');
      band.position.y = 0.04;
      g.add(band);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const spire = markChroma(new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.095, 10), goldMat), 'primary');
        spire.position.set(Math.sin(a) * 0.136, 0.115, Math.cos(a) * 0.136);
        g.add(spire);
      }
      const crescent = markChroma(
        new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.015, 12, 24, Math.PI * 1.35), goldMat),
        'primary',
      );
      crescent.position.set(0, 0.185, 0.04);
      crescent.rotation.z = 0.85;
      const gem = markChroma(new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), gemMat), 'accent');
      gem.position.set(0, 0.055, 0.142);
      g.add(crescent, gem);
      return g;
    }


    case 'nha-cay': {
      const grassMat = createClayMaterial({ color: 0x74c69d, roughness: 0.62 });
      const trunkMat = createClayMaterial({ color: 0x9c6644, roughness: 0.8 });
      const leafMat = createClayMaterial({ color: 0x40916c, roughness: 0.7 });
      const wallMat = createClayMaterial({ color: 0xfff3d6, roughness: 0.6 });
      const ground = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.9, 0.12, 32), grassMat);
      ground.position.y = -0.06;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.18, 0.66, 14), trunkMat);
      trunk.position.set(0, 0.33, -0.52);
      const house = markChroma(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.4, 0.4), wallMat), 'primary');
      house.position.set(0, 0.72, -0.52);
      const roof = markChroma(new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.26, 4), createClayMaterial({ color: 0xff8fab, roughness: 0.55 })), 'accent');
      roof.position.set(0, 1.05, -0.52);
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1.15, 0.9, 0.8);
      const canopyL = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), leafMat);
      canopyL.position.set(-0.42, 0.92, -0.55);
      const canopyR = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), leafMat);
      canopyR.position.set(0.44, 0.86, -0.5);
      g.add(ground, trunk, house, roof, canopyL, canopyR);
      return g;
    }

    case 'nha-may': {
      const cloudMat = createClayMaterial({ color: 0xfffaff, roughness: 0.6 });
      const wallMat = createClayMaterial({ color: 0xffffff, roughness: 0.58 });
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.86, 0.14, 32), cloudMat);
      base.position.y = -0.07;
      const puffL = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), cloudMat);
      puffL.position.set(-0.5, 0.02, -0.45);
      puffL.scale.y = 0.55;
      const puffR = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), cloudMat);
      puffR.position.set(0.52, 0.02, -0.55);
      puffR.scale.y = 0.55;
      const house = markChroma(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.44, 0.42), wallMat), 'primary');
      house.position.set(0, 0.29, -0.52);
      const roof = markChroma(new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.28, 4), createClayMaterial({ color: 0xff8fab, roughness: 0.52 })), 'accent');
      roof.position.set(0, 0.65, -0.52);
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1.15, 0.9, 0.8);
      const heart = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), createClayMaterial({ color: 0xff6b81, roughness: 0.5 }));
      heart.position.set(0.24, 0.78, -0.52);
      heart.scale.set(1, 0.9, 0.6);
      g.add(base, puffL, puffR, house, roof, heart);
      return g;
    }

    case 'nha-bang': {
      const snowMat = createClayMaterial({ color: 0xeaf6ff, roughness: 0.65 });
      const iceMat = createClayMaterial({ color: 0xbfe3ff, roughness: 0.45 });
      const ground = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.9, 0.12, 32), snowMat);
      ground.position.y = -0.06;
      const dome = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.5, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), iceMat), 'primary');
      dome.position.set(0, 0, -0.56);
      dome.scale.y = 1.5;
      const tunnel = markChroma(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.24), iceMat), 'primary');
      tunnel.position.set(0, 0.12, -0.2);
      const glow = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), createClayMaterial({ color: 0xffe066, emissive: 0xffc531, emissiveIntensity: 0.5 }));
      glow.position.set(0.34, 0.3, -0.3);
      g.add(ground, dome, tunnel, glow);
      return g;
    }

    case 'xe-buyt': {
      const bodyMat = createClayMaterial({ color: 0xff6b81, roughness: 0.45 });
      const glassMat = createClayMaterial({ color: 0xd4f4ff, roughness: 0.15 });
      const tireMat = createClayMaterial({ color: 0x2c2a30, roughness: 0.85 });
      const lower = markChroma(new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.34, 1.15), bodyMat), 'primary');
      lower.position.set(0, 0.32, 0);
      const upper = markChroma(new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.3, 1.05), bodyMat), 'primary');
      upper.position.set(0, 0.64, 0);
      const bandLow = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.1, 1.05), glassMat);
      bandLow.position.set(0, 0.38, 0);
      const bandUp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.95), glassMat);
      bandUp.position.set(0, 0.66, 0);
      const sign = markChroma(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.09, 0.04), createClayMaterial({ color: 0xffc531, roughness: 0.5 })), 'accent');
      sign.position.set(0, 0.82, 0.5);
      g.add(lower, upper, bandLow, bandUp, sign);
      for (const [wx, wz] of [[-0.27, 0.38], [0.27, 0.38], [-0.27, -0.38], [0.27, -0.38]]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 16), tireMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, 0.09, wz);
        g.add(wheel);
      }
      return g;
    }

    // ===== ĐỢT TẾT 02/12 — 8 MÓN HADES (dự phòng khi GLB chưa tải kịp) =====
    case 'lion-dance-hat': {
      const matP = createClayMaterial({ color: 0xd62828, roughness: 0.56 });
      const matA = createClayMaterial({ color: 0xffc531, roughness: 0.5 });
      const dome = markChroma(
        new THREE.Mesh(new THREE.SphereGeometry(0.26, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.58), matP),
        'primary',
      );
      dome.scale.set(1.08, 0.9, 1.02);
      dome.position.y = -0.1;
      const rim = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.034, 12, 28), matA), 'accent');
      rim.rotation.x = Math.PI / 2;
      rim.position.y = -0.045;
      const horn = markChroma(new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.12, 14), matA), 'accent');
      horn.position.set(0, 0.16, -0.02);
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), createClayMaterial({ color: 0xfff6ec, roughness: 0.4 }));
        eye.position.set(side * 0.11, 0.02, 0.225);
        g.add(eye);
      }
      g.add(dome, rim, horn);
      return g;
    }

    case 'tangerine-hat': {
      const matP = createClayMaterial({ color: 0xf4842b, roughness: 0.55 });
      const matA = createClayMaterial({ color: 0x2a9d8f, roughness: 0.58 });
      const fruit = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 18), matP), 'primary');
      fruit.scale.set(1.05, 0.85, 1.05);
      fruit.position.y = -0.01;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.07, 10), createClayMaterial({ color: 0x8d5b2d, roughness: 0.7 }));
      stem.position.y = 0.19;
      const leaf = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), matA), 'accent');
      leaf.scale.set(1.3, 0.35, 0.8);
      leaf.position.set(0.06, 0.2, 0);
      const coin = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.012, 18), createClayMaterial({ color: 0xffc531, roughness: 0.42 })), 'accent');
      coin.rotation.x = Math.PI / 2;
      coin.position.set(0, -0.02, 0.2);
      g.add(fruit, stem, leaf, coin);
      return g;
    }

    case 'peach-blossom-crown': {
      const matP = createClayMaterial({ color: 0xff9ebb, roughness: 0.55 });
      const matA = createClayMaterial({ color: 0xff6b81, roughness: 0.55 });
      const ring = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.016, 10, 30), createClayMaterial({ color: 0x8d5b2d, roughness: 0.7 })), 'accent');
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.01;
      g.add(ring);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const flower = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), i % 2 ? matA : matP), 'primary');
        flower.scale.y = 0.55;
        flower.position.set(Math.cos(a) * 0.155, 0.035, Math.sin(a) * 0.155);
        g.add(flower);
      }
      return g;
    }

    case 'couplet-headband': {
      const matP = createClayMaterial({ color: 0xd62828, roughness: 0.56 });
      const matA = createClayMaterial({ color: 0xffc531, roughness: 0.48 });
      const band = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.02, 10, 28, Math.PI), matP), 'primary');
      band.position.y = -0.05;
      const plaque = markChroma(new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.095, 0.016), matA), 'accent');
      plaque.position.set(0, 0.03, 0.185);
      g.add(band, plaque);
      for (const side of [-1, 1]) {
        const strip = markChroma(new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.11, 0.012), matP), 'primary');
        strip.position.set(side * 0.185, -0.06, 0.01);
        g.add(strip);
      }
      return g;
    }

    case 'red-envelope': {
      const matP = createClayMaterial({ color: 0xd62828, roughness: 0.55 });
      const matA = createClayMaterial({ color: 0xffc531, roughness: 0.45 });
      const body = markChroma(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.15, 0.02), matP), 'primary');
      body.position.y = 0.03;
      const flap = markChroma(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.045, 0.024), matA), 'accent');
      flap.position.y = 0.095;
      const coin = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.01, 16), matA), 'accent');
      coin.rotation.x = Math.PI / 2;
      coin.position.set(0, 0.02, 0.014);
      g.add(body, flap, coin);
      return g;
    }

    case 'peach-branch': {
      const matP = createClayMaterial({ color: 0xff9ebb, roughness: 0.55 });
      const branchMat = createClayMaterial({ color: 0x8d5b2d, roughness: 0.72 });
      const branch = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.016, 0.27, 10), branchMat), 'accent');
      branch.rotation.z = 0.32;
      branch.position.y = 0.05;
      g.add(branch);
      const buds: Array<[number, number, number, number]> = [
        [-0.055, 0.17, 0.01, 0.034],
        [0.005, 0.145, 0.03, 0.028],
        [-0.03, 0.1, -0.025, 0.03],
        [0.035, 0.19, -0.01, 0.026],
      ];
      for (const [bx, by, bz, br] of buds) {
        const bud = markChroma(new THREE.Mesh(new THREE.SphereGeometry(br, 12, 10), matP), 'primary');
        bud.position.set(bx, by, bz);
        g.add(bud);
      }
      return g;
    }

    case 'mini-lantern': {
      const matP = createClayMaterial({ color: 0xd62828, roughness: 0.52, emissive: 0xd62828, emissiveIntensity: 0.25 });
      const matA = createClayMaterial({ color: 0xffc531, roughness: 0.48 });
      const body = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 16), matP), 'primary');
      body.scale.y = 0.85;
      body.position.y = 0.1;
      const capTop = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.02, 14), matA), 'accent');
      capTop.position.y = 0.168;
      const capBot = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.032, 0.02, 14), matA), 'accent');
      capBot.position.y = 0.032;
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.11, 8), createClayMaterial({ color: 0x8d5b2d, roughness: 0.7 }));
      handle.position.y = -0.03;
      g.add(body, capTop, capBot, handle);
      return g;
    }

    case 'red-embroidered-shoes': {
      const matP = createClayMaterial({ color: 0xd62828, roughness: 0.58 });
      const matA = createClayMaterial({ color: 0xffc531, roughness: 0.5 });
      const shoe = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.08, 12, 16), matP), 'primary');
      shoe.rotation.x = Math.PI / 2;
      shoe.position.set(0, 0.03, 0.025);
      const toe = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), matA), 'accent');
      toe.scale.set(1, 0.7, 1);
      toe.position.set(0, 0.06, 0.095);
      g.add(shoe, toe);
      return g;
    }

    default:
      return null;
  }
}
