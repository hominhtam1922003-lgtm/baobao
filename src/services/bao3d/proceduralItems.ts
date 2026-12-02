import * as THREE from 'three';
import { createBaoPearTorsoGeometry } from './baoRig';
import { createClayMaterial } from './clayMaterial';
import { applyFabricTextureToMaterial, buildFlushCheekDecal, type BaoTextureKind } from './fabricTextures';
import { buildProceduralExtraItem } from './proceduralItemsExtra';

function markChroma(mesh: THREE.Mesh, role: 'primary' | 'accent'): THREE.Mesh {
  mesh.userData.chromaRole = role;
  return mesh;
}

/** Tạo hình chữ nhật bo góc mượt bằng Shape để dùng cho túi áo, gọng kính... */
function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** Tạo hình ngôi sao 5 cánh mượt cho kính ngôi sao. */
function createStarShape(outerR: number, innerR: number): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }
  shape.closePath();
  return shape;
}

interface SleeveStyleSpec {
  primary: string;
  accent: string;
  flared?: boolean;
  wide?: boolean;
  texture?: BaoTextureKind;
}

const OUTFIT_SLEEVE_SPECS: Record<string, SleeveStyleSpec> = {
  'peach-hoodie': { primary: '#FF9EAA', accent: '#FFF7F0', texture: 'fleece-stitch' },
  'mint-sweater': { primary: '#4AD6B8', accent: '#FFF9F0', texture: 'cozy-knit' },
  'school-uniform': { primary: '#FFFDF9', accent: '#1D3557', texture: 'sailor-cloth' },
  'tang-suit': { primary: '#D62828', accent: '#FFC531', flared: true, texture: 'imperial-silk' },
  'panda-hoodie': { primary: '#FFFDF9', accent: '#2B2D42', texture: 'plush-fur' },
  'raincoat': { primary: '#FFC531', accent: '#FF6B81', texture: 'sport-stripe' },
  'red-tang-top': { primary: '#D62828', accent: '#FFC531', texture: 'imperial-silk' },
  'pyjama-set': { primary: '#8ECAE6', accent: '#FFD166', texture: 'pyjama-stars' },
  'sport-set': { primary: '#1CB0F6', accent: '#FFFFFF', texture: 'sport-stripe' },
  'kungfu-set': { primary: '#1B998B', accent: '#FFD166', texture: 'kungfu-linen' },
  'qipao-set': { primary: '#E63946', accent: '#FFC8DD', texture: 'imperial-silk' },
  'hanfu-set': { primary: '#72EFDD', accent: '#FFF8F0', flared: true, wide: true, texture: 'imperial-silk' },
  'dragon-dance-set': { primary: '#D90429', accent: '#FFD147', flared: true, texture: 'dragon-scales' },
  'moon-robe': { primary: '#262A56', accent: '#FFC531', flared: true, wide: true, texture: 'moon-brocade' },
};

/**
 * Dựng tay áo đồng trục chuyển động trực tiếp cùng xương `LeftArm` / `RightArm` cho toàn bộ 11 bộ trang phục.
 * - Khi `forGlbBone = true`: dựng chuẩn theo hệ tọa độ của `glbRig.sleeveMountL` / `sleeveMountR`
 *   (tâm tại trung điểm đoạn vai→cổ tay, trục -Y hướng ra cổ tay, bán kính rTop = 0.108m > bán kính tay thật 0.100m,
 *   bo cổ tay vuông góc tuyệt đối với ống tay nên không bao giờ lòi tay đen hay lệch vành).
 * - Khi `forGlbBone = false`: dùng cho rig procedural dự phòng (`baoRig.sleeveMountL/R`).
 */
export function buildProceduralOutfitSleeves(
  itemId: string,
  forGlbBone = false,
): { left: THREE.Group; right: THREE.Group } | null {
  const cfg = OUTFIT_SLEEVE_SPECS[itemId];
  if (!cfg) return null;

  const makeSleeve = (side: -1 | 1): THREE.Group => {
    const sg = new THREE.Group();
    sg.name = `sleeve_${side === -1 ? 'L' : 'R'}_${itemId}`;
    const matP = createClayMaterial({ color: cfg.primary, roughness: cfg.flared ? 0.56 : 0.78 });
    const matA = createClayMaterial({
      color: cfg.accent,
      roughness: cfg.flared ? 0.42 : 0.76,
      metalness: cfg.flared ? 0.28 : 0,
    });

    if (cfg.texture) {
      applyFabricTextureToMaterial(matP, cfg.texture, cfg.primary, cfg.accent, 2, 1, 0.01);
    }

    const rTop = forGlbBone ? 0.108 : 0.082;
    const rBot = cfg.wide ? rTop * 1.24 : cfg.flared ? rTop * 1.08 : rTop * 0.91;
    const len = forGlbBone ? (cfg.wide ? 0.155 : 0.145) : 0.135;

    const frame = new THREE.Group();
    if (!forGlbBone) {
      // Fallback procedural Bao arm axis
      const dir = new THREE.Vector3(side * 0.09, -0.075, 0.016).normalize();
      frame.position.set(side * 0.052, -0.044, 0.014);
      frame.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
    }

    const sleeve = markChroma(
      new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len, 24), matP),
      'primary',
    );
    if (cfg.texture) {
      sleeve.userData.fabricTexture = { kind: cfg.texture, repeatX: 2, repeatY: 1, bumpScale: 0.01 };
    }

    // Vai áo tròn nối mềm vào thân áo tại đầu trên (+len/2)
    const shoulder = markChroma(
      new THREE.Mesh(new THREE.SphereGeometry(rTop * 1.02, 18, 14), matP),
      'primary',
    );
    if (cfg.texture) {
      shoulder.userData.fabricTexture = { kind: cfg.texture, repeatX: 2, repeatY: 1, bumpScale: 0.01 };
    }
    shoulder.position.set(0, len * 0.48, 0);

    // Bo cổ tay áo vuông góc tuyệt đối với trục -Y của ống tay tại đầu dưới (-len/2)
    const cuff = markChroma(
      new THREE.Mesh(new THREE.TorusGeometry(rBot - 0.002, 0.016, 10, 24), matA),
      'accent',
    );
    cuff.position.set(0, -len * 0.48, 0);
    cuff.rotation.x = Math.PI / 2;

    frame.add(sleeve, shoulder, cuff);
    sg.add(frame);
    return sg;
  };

  return { left: makeSleeve(-1), right: makeSleeve(1) };
}

/**
 * Bảng cân chỉnh tỷ lệ thực tế so với Bao (cao 1.04m, rộng đầu 0.58m, bàn tay tại x=0.395):
 * - Đồ cầm tay phải rõ món, không bị bé tí khi nhìn toàn sân
 * - Mũ/kính ôm khít đầu/sống mũi Bao, không lọt thỏm cũng không quá khổ
 * - Xe procedural (`xe-dap`, `khinh-khi-cau`) đủ to để Bao ngồi lọt lên lái
 */
const ITEM_PROPORTION_TUNING: Record<
  string,
  { scale?: number | [number, number, number]; offset?: [number, number, number] }
> = {
  // Đồ cầm tay (prop) — phóng rõ nét vừa tay Bao
  'boba-tea': { scale: 1.3, offset: [0, 0.02, 0.02] },
  tanghulu: { scale: 1.35, offset: [0, 0.03, 0.01] },
  'lantern-pin': { scale: 1.32, offset: [0, 0.01, 0.02] },
  'bamboo-shoot': { scale: 1.24, offset: [0, 0.02, 0.01] },
  'paper-fan': { scale: 1.28, offset: [0.02, 0.03, 0.01] },
  'rattle-drum': { scale: 1.3, offset: [0, 0.02, 0.01] },
  'calligraphy-brush': { scale: 1.32, offset: [0, 0.03, 0.01] },
  'paper-kite': { scale: 1.18, offset: [0.01, 0.02, 0] },
  'jade-flute': { scale: 1.24, offset: [0, 0.02, 0.01] },
  'oil-paper-umbrella': { scale: 1.08, offset: [0.02, 0.02, 0] },
  'orange-backpack': { scale: 1.22, offset: [0, 0.02, -0.02] },

  // Mũ & Đầu (hat) — quy về tỷ lệ mét 1:1 trực tiếp trên socket_hat (0, 0.915, -0.015)
  crown: { scale: 1.22, offset: [0, -0.01, 0] },
  'moon-crown': { scale: 1.2, offset: [0, -0.02, 0] },
  'chef-hat': { scale: 1.24, offset: [0, -0.01, 0] },
  'bamboo-hat': { scale: 0.92, offset: [0, 0.028, 0] },
  'sakura-bow': { scale: 1.06 },
  'tea-beret': { scale: 1.06 },
  'bunny-ears': { scale: 1.06 },
  'grad-cap': { scale: 1.06 },
  'jade-hairpin': { scale: 1.06 },
  'dragon-headband': { scale: 1.06 },
  'tiger-hat': { scale: 1.06 },
  'explorer-cap': { scale: 0.88, offset: [0, 0.01, 0] },
  'zhuangyuan-hat': { scale: 0.9, offset: [0, 0.01, 0] },
  'winter-fur-hat': { scale: 0.96, offset: [0, 0.02, 0] },
  'panda-earmuffs': { scale: 1.0 },

  // Kính & Mặt (glasses) — quy về tỷ lệ mét 1:1 trên socket_glasses (0, 0.725, +0.272)
  'sleep-mask': { scale: 1.28, offset: [0, 0, -0.01] },
  'opera-mask': { scale: 1.34, offset: [0, -0.01, -0.005] },
  'cool-shades': { scale: [1.08, 1.22, 1.0], offset: [0, 0, -0.006] },
  'round-scholar': { scale: 1.06, offset: [0, 0, -0.006] },
  'star-glasses': { scale: 1.06, offset: [0, 0, -0.006] },
  'moon-glasses': { scale: 1.12, offset: [0, 0, -0.008] },

  // Trang phục procedural (outfit) — ôm dáng quả lê bao-master.glb trên outfitMount scale (1,1,1)
  'red-scarf': { scale: [1.12, 1.06, 1.12] },
  'peach-hoodie': { scale: [1.12, 1.06, 1.12] },
  'mint-sweater': { scale: [1.12, 1.06, 1.12] },
  'tang-suit': { scale: [1.12, 1.06, 1.12] },
  'school-uniform': { scale: [1.12, 1.06, 1.12] },
  'panda-hoodie': { scale: [1.12, 1.06, 1.12] },
  'raincoat': { scale: [1.12, 1.06, 1.12] },
  'red-tang-top': { scale: [1.12, 1.06, 1.12] },
  'pyjama-set': { scale: [1.12, 1.06, 1.12] },
  'sport-set': { scale: [1.12, 1.06, 1.12] },
  'kungfu-set': { scale: [1.12, 1.06, 1.12] },
  'qipao-set': { scale: [1.12, 1.06, 1.12] },
  'hanfu-set': { scale: [1.12, 1.06, 1.12] },
  'dragon-dance-set': { scale: [1.12, 1.06, 1.12] },
  'moon-robe': { scale: [1.12, 1.06, 1.12] },

  // Giày dép procedural (shoes) — đặt đế chạm y = 0 trên socket_foot_L/R (±0.120, 0.000, -0.011)
  'red-sneakers': { scale: 1.08, offset: [0, 0.044, -0.018] },
  'rain-boots': { scale: 1.08, offset: [0, 0.048, -0.018] },
  'rattan-slippers': { scale: 1.08, offset: [0, 0.036, -0.018] },
  'tiger-shoes': { scale: 1.08, offset: [0, 0.044, -0.018] },
  'kungfu-cloth-shoes': { scale: 1.08, offset: [0, 0.042, -0.018] },
  'embroidered-shoes': { scale: 1.08, offset: [0, 0.042, -0.018] },
  'moon-boots': { scale: 1.04, offset: [0, 0.0, -0.006] },

  // Xe procedural — đủ lớn để Bao ngồi lọt lên lái
  'xe-dap': { scale: 1.32 },
  'khinh-khi-cau': { scale: 1.34 },
};

/** Ánh xạ chất liệu PBR sắc nét cho các món đồ 3D (thay màu bệt phẳng bằng nan tre, gấm thêu, len, lông...). */
const ITEM_FABRIC_STYLES: Record<
  string,
  { kind: BaoTextureKind; primary: string; accent: string; repeatX?: number; repeatY?: number; bumpScale?: number }
> = {
  'bamboo-hat': { kind: 'bamboo-weave', primary: '#E9C46A', accent: '#B87B28', repeatX: 5, repeatY: 3, bumpScale: 0.018 },
  'rattan-slippers': { kind: 'bamboo-weave', primary: '#E2B96F', accent: '#8D5B2D', repeatX: 3, repeatY: 2, bumpScale: 0.014 },
  'red-scarf': { kind: 'cozy-knit', primary: '#E64961', accent: '#FFD166', repeatX: 4, repeatY: 2, bumpScale: 0.014 },
  'peach-hoodie': { kind: 'fleece-stitch', primary: '#FF9EAA', accent: '#FFF7F0', repeatX: 3, repeatY: 2, bumpScale: 0.01 },
  'mint-sweater': { kind: 'cozy-knit', primary: '#4AD6B8', accent: '#FFF9F0', repeatX: 4, repeatY: 3, bumpScale: 0.015 },
  'school-uniform': { kind: 'sailor-cloth', primary: '#FFFDF9', accent: '#1D3557', repeatX: 3, repeatY: 1, bumpScale: 0.008 },
  'tang-suit': { kind: 'imperial-silk', primary: '#D62828', accent: '#FFC531', repeatX: 3, repeatY: 2, bumpScale: 0.014 },
  'panda-hoodie': { kind: 'plush-fur', primary: '#FFFDF9', accent: '#2B2D42', repeatX: 2, repeatY: 2, bumpScale: 0.012 },
  'raincoat': { kind: 'sport-stripe', primary: '#FFC531', accent: '#FF6B81', repeatX: 2, repeatY: 1, bumpScale: 0.006 },
  'red-tang-top': { kind: 'imperial-silk', primary: '#D62828', accent: '#FFC531', repeatX: 3, repeatY: 2, bumpScale: 0.014 },
  'bamboo-cape': { kind: 'imperial-silk', primary: '#1FC8A9', accent: '#FFD147', repeatX: 2, repeatY: 2, bumpScale: 0.012 },
  'pyjama-set': { kind: 'pyjama-stars', primary: '#8ECAE6', accent: '#FFD166', repeatX: 3, repeatY: 2, bumpScale: 0.008 },
  'sport-set': { kind: 'sport-stripe', primary: '#1CB0F6', accent: '#FFFFFF', repeatX: 2, repeatY: 1, bumpScale: 0.008 },
  'kungfu-set': { kind: 'kungfu-linen', primary: '#1B998B', accent: '#FFD166', repeatX: 3, repeatY: 2, bumpScale: 0.012 },
  'qipao-set': { kind: 'imperial-silk', primary: '#E63946', accent: '#FFC8DD', repeatX: 3, repeatY: 2, bumpScale: 0.013 },
  'hanfu-set': { kind: 'imperial-silk', primary: '#72EFDD', accent: '#FFF8F0', repeatX: 3, repeatY: 2, bumpScale: 0.012 },
  'dragon-dance-set': { kind: 'dragon-scales', primary: '#D90429', accent: '#FFD147', repeatX: 4, repeatY: 3, bumpScale: 0.016 },
  'moon-robe': { kind: 'moon-brocade', primary: '#262A56', accent: '#FFC531', repeatX: 3, repeatY: 2, bumpScale: 0.014 },
  'tea-beret': { kind: 'cozy-knit', primary: '#52B788', accent: '#2D6A4F', repeatX: 3, repeatY: 2, bumpScale: 0.014 },
  'winter-fur-hat': { kind: 'plush-fur', primary: '#D94E4E', accent: '#FFF5E8', repeatX: 3, repeatY: 2, bumpScale: 0.016 },
  'panda-earmuffs': { kind: 'plush-fur', primary: '#FFFAF2', accent: '#2B2D42', repeatX: 2, repeatY: 2, bumpScale: 0.015 },
  'bunny-ears': { kind: 'plush-fur', primary: '#FFF9F2', accent: '#FF9EB5', repeatX: 2, repeatY: 2, bumpScale: 0.013 },
  'tiger-hat': { kind: 'tiger-stripes', primary: '#F4A261', accent: '#E63946', repeatX: 2, repeatY: 1, bumpScale: 0.012 },
  'zhuangyuan-hat': { kind: 'imperial-silk', primary: '#C1121F', accent: '#FFC531', repeatX: 2, repeatY: 1, bumpScale: 0.012 },
  'opera-mask': { kind: 'opera-face', primary: '#D62828', accent: '#FFFAF2', repeatX: 1, repeatY: 1, bumpScale: 0.01 },
  'paper-fan': { kind: 'sakura-paper', primary: '#FFF5EC', accent: '#FF8FAB', repeatX: 1, repeatY: 1, bumpScale: 0.01 },
  'oil-paper-umbrella': { kind: 'sakura-paper', primary: '#FFB3C6', accent: '#FFE5EC', repeatX: 3, repeatY: 2, bumpScale: 0.01 },
  'embroidered-shoes': { kind: 'imperial-silk', primary: '#E63946', accent: '#FFD166', repeatX: 2, repeatY: 1, bumpScale: 0.012 },
};

function applyItemProportionTuning(itemId: string, obj: THREE.Group | null): THREE.Group | null {
  if (!obj) return null;
  const fabric = ITEM_FABRIC_STYLES[itemId];
  if (fabric) {
    obj.traverse((c) => {
      if (!(c instanceof THREE.Mesh)) return;
      if (c.userData.chromaRole === 'primary' || (!c.userData.chromaRole && c.geometry instanceof THREE.LatheGeometry)) {
        const mats = Array.isArray(c.material) ? c.material : [c.material];
        for (const m of mats) {
          applyFabricTextureToMaterial(
            m,
            fabric.kind,
            fabric.primary,
            fabric.accent,
            fabric.repeatX ?? 2,
            fabric.repeatY ?? 2,
            fabric.bumpScale ?? 0.012,
          );
        }
        c.userData.fabricTexture = {
          kind: fabric.kind,
          repeatX: fabric.repeatX ?? 2,
          repeatY: fabric.repeatY ?? 2,
          bumpScale: fabric.bumpScale ?? 0.012,
        };
      }
    });
  }

  const tune = ITEM_PROPORTION_TUNING[itemId];
  if (!tune) return obj;
  if (typeof tune.scale === 'number') {
    obj.scale.multiplyScalar(tune.scale);
  } else if (Array.isArray(tune.scale)) {
    obj.scale.set(
      obj.scale.x * tune.scale[0],
      obj.scale.y * tune.scale[1],
      obj.scale.z * tune.scale[2],
    );
  }
  if (tune.offset) {
    obj.position.x += tune.offset[0];
    obj.position.y += tune.offset[1];
    obj.position.z += tune.offset[2];
  }
  return obj;
}

/**
 * Bộ sinh hình học 3D đất nặn chi tiết cao, căn khít hoàn hảo với Bao đầu bánh bao & thân quả lê.
 */
export function buildProceduralItem(itemId: string): THREE.Group | null {
  return applyItemProportionTuning(itemId, buildRawProceduralItem(itemId));
}

function buildRawProceduralItem(itemId: string): THREE.Group | null {
  const g = new THREE.Group();
  g.name = `item_${itemId}`;

  switch (itemId) {
    // ===== MŨ & ĐẦU (socket_hat tại đỉnh đầu y = 0.242) =====
    case 'bamboo-hat': {
      // Nón lá cong duyên dáng bằng LatheGeometry
      const pts = [
        new THREE.Vector2(0.001, 0.175),
        new THREE.Vector2(0.075, 0.135),
        new THREE.Vector2(0.185, 0.078),
        new THREE.Vector2(0.305, 0.025),
        new THREE.Vector2(0.395, -0.018),
        new THREE.Vector2(0.388, -0.028),
        new THREE.Vector2(0.16, 0.062),
        new THREE.Vector2(0.001, 0.155),
      ];
      const hatMesh = markChroma(
        new THREE.Mesh(
          new THREE.LatheGeometry(pts, 36),
          createClayMaterial({ color: 0xe9c46a, roughness: 0.85, doubleSided: true }),
        ),
        'primary',
      );
      const rim = markChroma(
        new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.014, 10, 36), createClayMaterial({ color: 0xd4a34a })),
        'primary',
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.y = -0.02;
      const band = markChroma(
        new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.022, 12, 28), createClayMaterial({ color: 0xe76f51 })),
        'accent',
      );
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.082;
      const topKnob = new THREE.Mesh(new THREE.SphereGeometry(0.028, 14, 12), createClayMaterial({ color: 0xc9963b }));
      topKnob.position.y = 0.18;
      g.add(hatMesh, rim, band, topKnob);
      g.position.y = -0.02;
      return g;
    }

    case 'sakura-bow': {
      const matP = createClayMaterial({ color: 0xff8fab, roughness: 0.78 });
      const matA = createClayMaterial({ color: 0xffe5ec, roughness: 0.72 });
      const goldMat = createClayMaterial({ color: 0xffd166, roughness: 0.4 });
      for (const side of [-1, 1]) {
        const wing = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.09, 18, 14), matP), 'primary');
        wing.scale.set(1.25, 0.76, 0.48);
        wing.position.set(side * 0.088, 0.02, 0.02);
        wing.rotation.z = side * -0.22;
        const tail = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.075, 8, 12), matP), 'primary');
        tail.position.set(side * 0.055, -0.055, 0.012);
        tail.rotation.z = side * 0.32;
        g.add(wing, tail);
      }
      // Bông hoa anh đào 5 cánh ở tâm nơ
      const flower = new THREE.Group();
      flower.position.set(0, 0.022, 0.055);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const petal = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), matA), 'accent');
        petal.scale.set(1.15, 0.85, 0.45);
        petal.position.set(Math.cos(a) * 0.026, Math.sin(a) * 0.026, 0);
        flower.add(petal);
      }
      const stamen = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 10), goldMat);
      stamen.position.z = 0.012;
      flower.add(stamen);
      g.add(flower);
      g.position.set(0.115, -0.025, 0.055);
      g.rotation.z = -0.3;
      g.rotation.y = 0.2;
      return g;
    }

    case 'tea-beret': {
      const matP = createClayMaterial({ color: 0x52b788, roughness: 0.84 });
      const matA = createClayMaterial({ color: 0x2d6a4f, roughness: 0.8 });
      const dome = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.245, 28, 20), matP), 'primary');
      dome.scale.set(1.14, 0.46, 1.08);
      dome.position.set(0.02, 0.015, 0);
      const brim = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.026, 12, 28), matA), 'accent');
      brim.rotation.x = Math.PI / 2;
      brim.position.set(0.01, -0.04, 0);
      const stem = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.045, 8, 10), matA), 'accent');
      stem.position.set(0.035, 0.125, 0);
      stem.rotation.z = -0.25;
      g.add(dome, brim, stem);
      g.rotation.z = -0.15;
      g.position.y = -0.01;
      return g;
    }

    case 'bunny-ears': {
      const outerMat = createClayMaterial({ color: 0xfff9f2, roughness: 0.84 });
      const innerMat = createClayMaterial({ color: 0xff9eb5, roughness: 0.8 });
      const band = markChroma(
        new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.026, 12, 28, Math.PI * 0.92), innerMat),
        'accent',
      );
      band.position.y = -0.15;
      band.rotation.z = Math.PI * 0.04;
      g.add(band);

      for (const side of [-1, 1]) {
        const ear = new THREE.Group();
        ear.position.set(side * 0.115, 0.11, 0);
        ear.rotation.z = side * -0.16;
        const base = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.18, 12, 16), outerMat), 'primary');
        base.scale.set(1, 1, 0.62);
        const inner = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.13, 8, 12), innerMat), 'accent');
        inner.position.set(0, -0.01, 0.024);
        inner.scale.set(1, 1, 0.45);
        ear.add(base, inner);

        // Tai phải hơi gập đầu xuống cực dễ thương!
        if (side === 1) {
          const tip = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 12), outerMat), 'primary');
          tip.scale.set(1, 1.35, 0.68);
          tip.position.set(0.01, 0.11, 0.045);
          tip.rotation.x = 0.72;
          ear.add(tip);
        }
        g.add(ear);
      }
      return g;
    }

    case 'chef-hat': {
      const whiteMat = createClayMaterial({ color: 0xfffdf9, roughness: 0.84 });
      const redMat = createClayMaterial({ color: 0xff6b6b, roughness: 0.72 });
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.162, 0.095, 26), whiteMat);
      band.position.y = 0.03;
      const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.013, 8, 26), redMat);
      stripe.rotation.x = Math.PI / 2;
      stripe.position.y = 0.005;
      g.add(band, stripe);

      const topDome = new THREE.Mesh(new THREE.SphereGeometry(0.135, 20, 16), whiteMat);
      topDome.position.set(0, 0.165, 0);
      g.add(topDome);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 14), whiteMat);
        puff.position.set(Math.cos(a) * 0.105, 0.135, Math.sin(a) * 0.105);
        g.add(puff);
      }
      g.position.y = -0.02;
      return g;
    }

    case 'grad-cap': {
      const navyMat = createClayMaterial({ color: 0x222a42, roughness: 0.72 });
      const goldMat = createClayMaterial({ color: 0xffc531, roughness: 0.35, metalness: 0.35 });
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.185, 0.075, 24), navyMat);
      cap.position.y = 0.025;
      const boardGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.39, 0.39, 0.025), {
        depth: 0.02,
        bevelEnabled: true,
        bevelThickness: 0.006,
        bevelSize: 0.006,
        bevelSegments: 3,
      });
      const board = new THREE.Mesh(boardGeo, navyMat);
      board.rotation.x = Math.PI / 2;
      board.rotation.z = Math.PI / 4;
      board.position.y = 0.088;
      const button = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), goldMat);
      button.position.y = 0.096;
      const cord = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.15, 6, 8), goldMat);
      cord.position.set(0.19, 0.015, 0.08);
      cord.rotation.z = -0.32;
      const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.055, 10), goldMat);
      tassel.position.set(0.22, -0.075, 0.08);
      g.add(cap, board, button, cord, tassel);
      g.position.y = -0.015;
      return g;
    }

    case 'crown': {
      const goldMat = createClayMaterial({ color: 0xffd147, roughness: 0.28, metalness: 0.55, clearcoat: 0.35, clayBump: false });
      const gemMat = createClayMaterial({
        color: 0xe63946,
        roughness: 0.16,
        metalness: 0.1,
        clearcoat: 0.9,
        emissive: 0xc1121f,
        emissiveIntensity: 0.25,
        clayBump: false,
      });
      const velvetMat = createClayMaterial({ color: 0xb5173b, roughness: 0.9 });

      // Gối nhung đỏ bên trong vương miện
      const cushion = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.122, 20, 14), velvetMat), 'accent');
      cushion.scale.set(1, 0.65, 1);
      cushion.position.y = 0.068;

      const band = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.132, 0.078, 28), goldMat), 'primary');
      band.position.y = 0.036;
      const lowerRim = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.134, 0.014, 10, 28), goldMat), 'primary');
      lowerRim.rotation.x = Math.PI / 2;
      lowerRim.position.y = 0.002;
      g.add(cushion, band, lowerRim);

      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const spike = markChroma(new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.095, 12), goldMat), 'primary');
        spike.position.set(Math.sin(a) * 0.128, 0.11, Math.cos(a) * 0.128);
        const pearl = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 10), goldMat), 'primary');
        pearl.position.set(Math.sin(a) * 0.128, 0.162, Math.cos(a) * 0.128);
        g.add(spike, pearl);
      }

      const mainGem = markChroma(new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 1), gemMat), 'accent');
      mainGem.scale.set(1, 1.25, 0.55);
      mainGem.position.set(0, 0.042, 0.145);
      g.add(mainGem);
      g.position.y = -0.018;
      return g;
    }

    case 'winter-fur-hat': {
      const matP = createClayMaterial({ color: 0xd94e4e, roughness: 0.85 });
      const matA = createClayMaterial({ color: 0xfff5e8, roughness: 0.92 });
      const dome = markChroma(
        new THREE.Mesh(new THREE.SphereGeometry(0.285, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.58), matP),
        'primary',
      );
      dome.scale.set(1.06, 0.94, 1.0);
      dome.position.y = -0.155;
      const trim = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.275, 0.056, 14, 30), matA), 'accent');
      trim.rotation.x = Math.PI / 2;
      trim.position.y = -0.075;
      const pom = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 14), matA), 'accent');
      pom.position.y = 0.14;
      for (const side of [-1, 1]) {
        const flap = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.1, 10, 14), matP), 'primary');
        flap.position.set(side * 0.27, -0.17, 0);
        flap.rotation.z = side * 0.12;
        const fPom = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), matA), 'accent');
        fPom.position.set(side * 0.28, -0.25, 0.02);
        g.add(flap, fPom);
      }
      g.add(dome, trim, pom);
      return g;
    }

    // ===== KÍNH & MẶT (socket_glasses tại y = 0.006, z = 0.278) =====
    case 'cool-shades': {
      const frameMat = createClayMaterial({ color: 0x24252e, roughness: 0.3, clearcoat: 0.5, clayBump: false });
      const lensMat = createClayMaterial({ color: 0x1b263b, roughness: 0.12, metalness: 0.35, clearcoat: 0.9, clayBump: false });
      const frameGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.118, 0.078, 0.024), {
        depth: 0.016,
        bevelEnabled: true,
        bevelThickness: 0.005,
        bevelSize: 0.005,
        bevelSegments: 3,
      });
      const lensGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.098, 0.06, 0.018), {
        depth: 0.018,
        bevelEnabled: false,
      });

      for (const side of [-1, 1]) {
        const f = markChroma(new THREE.Mesh(frameGeo, frameMat), 'primary');
        f.position.set(side * 0.106, 0, -0.006);
        f.rotation.y = side * 0.2;
        const l = markChroma(new THREE.Mesh(lensGeo, lensMat), 'accent');
        l.position.set(side * 0.106, 0, -0.004);
        l.rotation.y = side * 0.2;
        // Càng kính mở rộng sang 2 bên thái dương (x = ±0.285 ở z = -0.22) ôm ngoài má thay vì đâm xuyên đầu
        const temple = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.24, 6, 10), frameMat), 'primary');
        const tStart = new THREE.Vector3(side * 0.165, 0.012, -0.004);
        const tEnd = new THREE.Vector3(side * 0.278, 0.012, -0.23);
        const tDir = tEnd.clone().sub(tStart).normalize();
        temple.position.copy(tStart).add(tEnd).multiplyScalar(0.5);
        temple.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tDir);
        g.add(f, l, temple);
      }
      const bridge = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.068, 6, 8), frameMat), 'primary');
      bridge.rotation.z = Math.PI / 2;
      bridge.position.set(0, 0.016, 0.012);
      g.add(bridge);
      return g;
    }

    case 'star-glasses': {
      const frameMat = createClayMaterial({ color: 0x1cb0f6, roughness: 0.3, clearcoat: 0.45, clayBump: false });
      const lensMat = createClayMaterial({
        color: 0xffd166,
        roughness: 0.2,
        transparent: true,
        opacity: 0.72,
        emissive: 0xffc531,
        emissiveIntensity: 0.2,
        clayBump: false,
      });
      const outerStarGeo = new THREE.ExtrudeGeometry(createStarShape(0.086, 0.044), {
        depth: 0.014,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.004,
        bevelSegments: 2,
      });
      const innerStarGeo = new THREE.ExtrudeGeometry(createStarShape(0.064, 0.032), {
        depth: 0.018,
        bevelEnabled: false,
      });

      for (const side of [-1, 1]) {
        const starF = markChroma(new THREE.Mesh(outerStarGeo, frameMat), 'primary');
        starF.position.set(side * 0.108, 0, -0.006);
        starF.rotation.y = side * 0.22;
        const starL = markChroma(new THREE.Mesh(innerStarGeo, lensMat), 'accent');
        starL.position.set(side * 0.108, 0, -0.006);
        starL.rotation.y = side * 0.22;
        const temple = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.007, 0.23, 6, 8), frameMat), 'primary');
        const tStart = new THREE.Vector3(side * 0.168, 0.01, -0.004);
        const tEnd = new THREE.Vector3(side * 0.278, 0.01, -0.225);
        const tDir = tEnd.clone().sub(tStart).normalize();
        temple.position.copy(tStart).add(tEnd).multiplyScalar(0.5);
        temple.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tDir);
        g.add(starF, starL, temple);
      }
      const bridge = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.075, 6, 8), frameMat), 'primary');
      bridge.rotation.z = Math.PI / 2;
      bridge.position.set(0, 0.01, 0.01);
      g.add(bridge);
      return g;
    }

    case 'round-scholar': {
      const goldMat = createClayMaterial({ color: 0xe5b95c, roughness: 0.25, metalness: 0.62, clearcoat: 0.4, clayBump: false });
      const glassMat = createClayMaterial({ color: 0xe6f7ff, roughness: 0.08, transparent: true, opacity: 0.26, clearcoat: 0.9, clayBump: false });
      const ringGeo = new THREE.TorusGeometry(0.066, 0.0085, 12, 28);
      const glassGeo = new THREE.CircleGeometry(0.062, 24);
      for (const side of [-1, 1]) {
        const ring = new THREE.Mesh(ringGeo, goldMat);
        ring.position.set(side * 0.108, 0, 0.005);
        ring.rotation.y = side * 0.2;
        const pane = new THREE.Mesh(glassGeo, glassMat);
        pane.position.copy(ring.position);
        pane.rotation.copy(ring.rotation);
        const temple = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.23, 6, 8), goldMat);
        const tStart = new THREE.Vector3(side * 0.172, 0.008, 0.002);
        const tEnd = new THREE.Vector3(side * 0.28, 0.008, -0.225);
        const tDir = tEnd.clone().sub(tStart).normalize();
        temple.position.copy(tStart).add(tEnd).multiplyScalar(0.5);
        temple.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tDir);
        g.add(ring, pane, temple);
      }
      const bridge = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.0065, 8, 16, Math.PI), goldMat);
      bridge.position.set(0, 0.005, 0.016);
      g.add(bridge);
      return g;
    }

    case 'heart-blush': {
      // Má hồng trái tim dạng decal uốn cong siêu mỏng áp sát bề mặt má Bao
      for (const side of [-1, 1] as const) {
        g.add(buildFlushCheekDecal('heart-blush', side));
      }
      return g;
    }

    // ===== TRANG PHỤC ÔM DÁNG QUẢ LÊ (outfitMount trên Torso) =====
    case 'red-scarf': {
      const matP = createClayMaterial({ color: 0xe64961, roughness: 0.85 });
      const matA = createClayMaterial({ color: 0xffd166, roughness: 0.82 });
      const ring = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.044, 16, 32), matP), 'primary');
      ring.rotation.x = Math.PI / 2;
      ring.scale.set(1.06, 0.95, 1.0);
      ring.position.set(0, 0.165, 0.006);
      const knot = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.048, 16, 14), matP), 'primary');
      knot.position.set(0.088, 0.15, 0.165);
      const tail = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.125, 10, 14), matP), 'primary');
      tail.position.set(0.115, 0.055, 0.205);
      tail.rotation.z = 0.2;
      tail.rotation.x = -0.26;
      const stripe = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.022, 16), matA), 'accent');
      stripe.position.set(0.126, 0.005, 0.22);
      stripe.rotation.copy(tail.rotation);
      g.add(ring, knot, tail, stripe);
      return g;
    }

    case 'peach-hoodie': {
      const matP = createClayMaterial({ color: 0xff9eaa, roughness: 0.84 });
      const matA = createClayMaterial({ color: 0xfff7f0, roughness: 0.82 });
      // Thân áo cắt đúng đường cong quả lê của Bao (+1.4cm, dừng gọn phía trên quần đen)
      const torsoShell = markChroma(new THREE.Mesh(createBaoPearTorsoGeometry(0.014, 0.26, 0.96), matP), 'primary');

      // Bo gấu áo mềm
      const hem = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.222, 0.022, 12, 32), matA), 'accent');
      hem.rotation.x = Math.PI / 2;
      hem.scale.set(1.04, 0.92, 1);
      hem.position.y = -0.095;

      // Mũ trùm gấp sau gáy
      const hood = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.045, 14, 28), matP), 'primary');
      hood.rotation.x = Math.PI / 2 + 0.24;
      hood.position.set(0, 0.162, -0.025);

      // Túi kangaroo bo góc mượt (ExtrudeGeometry)
      const pocketGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.17, 0.088, 0.028), {
        depth: 0.022,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.008,
        bevelSegments: 4,
      });
      const pocket = markChroma(new THREE.Mesh(pocketGeo, matA), 'accent');
      pocket.position.set(0, -0.035, 0.202);

      // 2 dây rút có hạt tròn xinh
      for (const side of [-1, 1]) {
        const cord = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.075, 6, 8), matA), 'accent');
        cord.position.set(side * 0.048, 0.095, 0.195);
        cord.rotation.x = -0.18;
        const bead = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 10), matA), 'accent');
        bead.position.set(side * 0.048, 0.048, 0.205);
        g.add(cord, bead);
      }

      g.add(torsoShell, hem, hood, pocket);
      return g;
    }

    case 'mint-sweater': {
      const matP = createClayMaterial({ color: 0x4ad6b8, roughness: 0.88 });
      const matA = createClayMaterial({ color: 0xfff9f0, roughness: 0.84 });
      const leafMat = createClayMaterial({ color: 0x2d6a4f, roughness: 0.72 });

      const torsoShell = markChroma(new THREE.Mesh(createBaoPearTorsoGeometry(0.013, 0.26, 0.96), matP), 'primary');
      const collar = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.032, 14, 28), matA), 'accent');
      collar.rotation.x = Math.PI / 2;
      collar.scale.set(1.05, 0.94, 1);
      collar.position.set(0, 0.168, 0);

      const hem = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.222, 0.022, 12, 32), matA), 'accent');
      hem.rotation.x = Math.PI / 2;
      hem.scale.set(1.04, 0.92, 1);
      hem.position.set(0, -0.095, 0);

      // Huy hiệu cặp lá tre trước ngực
      const leaf1 = new THREE.Mesh(new THREE.SphereGeometry(0.032, 14, 10), leafMat);
      leaf1.scale.set(1.5, 0.58, 0.32);
      leaf1.position.set(0.068, 0.04, 0.215);
      leaf1.rotation.z = 0.45;
      const leaf2 = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), leafMat);
      leaf2.scale.set(1.45, 0.55, 0.32);
      leaf2.position.set(0.035, 0.062, 0.212);
      leaf2.rotation.z = 1.15;

      g.add(torsoShell, collar, hem, leaf1, leaf2);
      return g;
    }

    case 'tang-suit': {
      const matP = createClayMaterial({ color: 0xd62828, roughness: 0.72 });
      const matA = createClayMaterial({ color: 0xffc531, roughness: 0.36, metalness: 0.42 });

      const robe = markChroma(new THREE.Mesh(createBaoPearTorsoGeometry(0.015, 0.22, 0.98), matP), 'primary');

      // Cổ đứng Đường trang viền vàng
      const collar = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.155, 0.056, 28), matA), 'accent');
      collar.position.set(0, 0.175, 0);

      // Nẹp áo giữa viền vàng
      const placket = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.24, 8, 10), matA), 'accent');
      placket.position.set(0, 0.03, 0.212);
      placket.rotation.x = -0.14;

      // 3 khuy thắt nút pankou
      for (const [y, z] of [
        [0.105, 0.198],
        [0.035, 0.216],
        [-0.035, 0.226],
      ]) {
        const frog = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.068, 8, 10), matA), 'accent');
        frog.rotation.z = Math.PI / 2;
        frog.position.set(0, y, z);
        const knot = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 10), matA), 'accent');
        knot.position.set(0, y, z + 0.008);
        g.add(frog, knot);
      }

      const hemTrim = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.018, 12, 32), matA), 'accent');
      hemTrim.rotation.x = Math.PI / 2;
      hemTrim.scale.set(1.04, 0.92, 1);
      hemTrim.position.y = -0.102;

      g.add(robe, collar, placket, hemTrim);
      return g;
    }

    case 'bamboo-cape': {
      const matP = createClayMaterial({ color: 0x1fc8a9, roughness: 0.78, doubleSided: true });
      const matA = createClayMaterial({ color: 0xffd147, roughness: 0.35, metalness: 0.38 });
      const cape = markChroma(
        new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.39, 28, 1, true, -Math.PI * 0.44, Math.PI * 0.88), matP),
        'primary',
      );
      cape.position.set(0, -0.075, -0.045);
      cape.rotation.y = Math.PI;
      cape.rotation.x = 0.26;
      const collar = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.022, 10, 26), matP), 'primary');
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 0.125, 0.205);
      const clasp = markChroma(new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 1), matA), 'accent');
      clasp.scale.set(1, 1, 0.5);
      clasp.position.set(0, 0.125, 0.375);
      g.add(cape, collar, clasp);
      return g;
    }

    // ===== PHỤ KIỆN CẦM TAY (socket_hand_R) =====
    case 'boba-tea': {
      const glassMat = createClayMaterial({ color: 0xffffff, transparent: true, opacity: 0.34, roughness: 0.1, clearcoat: 0.9, clayBump: false });
      const teaMat = createClayMaterial({ color: 0xe3b282, roughness: 0.42, clayBump: false });
      const foamMat = createClayMaterial({ color: 0xfffaf0, roughness: 0.65 });
      const bobaMat = createClayMaterial({ color: 0x3a2618, roughness: 0.25, clearcoat: 0.6, clayBump: false });
      const strawMat = createClayMaterial({ color: 0xff6b81, roughness: 0.4 });

      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.044, 0.145, 22), glassMat);
      const liquid = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.04, 0.115, 20), teaMat), 'primary');
      liquid.position.y = -0.01;
      const foam = new THREE.Mesh(new THREE.CylinderGeometry(0.053, 0.052, 0.022, 20), foamMat);
      foam.position.y = 0.054;
      const domeLid = new THREE.Mesh(new THREE.SphereGeometry(0.058, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), glassMat);
      domeLid.position.y = 0.072;
      const lidRim = new THREE.Mesh(new THREE.TorusGeometry(0.059, 0.006, 8, 22), foamMat);
      lidRim.rotation.x = Math.PI / 2;
      lidRim.position.y = 0.072;
      const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.135, 12), strawMat);
      straw.position.set(0.008, 0.118, 0);
      straw.rotation.z = -0.14;
      g.add(cup, liquid, foam, domeLid, lidRim, straw);

      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const pearl = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 10), bobaMat), 'accent');
        pearl.position.set(Math.cos(a) * 0.028, -0.052 + (i % 2) * 0.014, Math.sin(a) * 0.028);
        g.add(pearl);
      }
      g.position.set(0.01, 0.04, 0.025);
      return g;
    }

    case 'bamboo-shoot': {
      const stalkMat = createClayMaterial({ color: 0x52b788, roughness: 0.72 });
      const nodeMat = createClayMaterial({ color: 0x2d6a4f, roughness: 0.72 });
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.027, 0.26, 16), stalkMat);
      stalk.rotation.z = -0.28;
      g.add(stalk);
      for (const y of [-0.04, 0.045]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.006, 8, 16), nodeMat);
        ring.rotation.x = Math.PI / 2;
        ring.rotation.y = 0.28;
        ring.position.set(y * 0.28, y, 0);
        g.add(ring);
      }
      const leaf1 = new THREE.Mesh(new THREE.SphereGeometry(0.044, 14, 10), nodeMat);
      leaf1.scale.set(1.65, 0.48, 0.3);
      leaf1.position.set(0.08, 0.1, 0);
      leaf1.rotation.z = 0.35;
      const leaf2 = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), stalkMat);
      leaf2.scale.set(1.55, 0.45, 0.3);
      leaf2.position.set(-0.02, 0.135, 0.02);
      leaf2.rotation.z = 2.4;
      g.add(leaf1, leaf2);
      g.position.set(0.01, 0.06, 0.02);
      return g;
    }

    case 'lantern-pin': {
      const redMat = createClayMaterial({ color: 0xe63946, emissive: 0xff5a4e, emissiveIntensity: 0.48, roughness: 0.48 });
      const goldMat = createClayMaterial({ color: 0xffc531, roughness: 0.32, metalness: 0.45 });
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.24, 10), createClayMaterial({ color: 0x8d5b2d }));
      stick.rotation.x = 0.65;
      stick.position.set(0, 0.085, 0.08);
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.074, 22, 16), redMat);
      body.scale.set(1.06, 0.9, 1.06);
      body.position.set(0, 0.035, 0.165);
      // Nan đèn vàng mảnh
      for (let i = 0; i < 4; i++) {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.004, 6, 20), goldMat);
        rib.position.copy(body.position);
        rib.rotation.y = (i / 4) * Math.PI;
        rib.scale.set(1.06, 0.9, 1.06);
        g.add(rib);
      }
      const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.04, 0.022, 14), goldMat);
      capTop.position.set(0, 0.105, 0.165);
      const capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.032, 0.022, 14), goldMat);
      capBot.position.set(0, -0.035, 0.165);
      const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.075, 12), goldMat);
      tassel.position.set(0, -0.082, 0.165);
      g.add(stick, body, capTop, capBot, tassel);
      return g;
    }

    case 'tanghulu': {
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.3, 10), createClayMaterial({ color: 0xdcb47a }));
      const berryMat = createClayMaterial({
        color: 0xd90429,
        roughness: 0.14,
        clearcoat: 0.95,
        clayBump: false,
      });
      const sesameMat = createClayMaterial({ color: 0xfff8e1, roughness: 0.5 });
      g.add(stick);
      for (const y of [0.02, 0.07, 0.12, 0.17]) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.028, 16, 14), berryMat);
        b.position.y = y;
        const seed = new THREE.Mesh(new THREE.SphereGeometry(0.005, 6, 6), sesameMat);
        seed.position.set(0.015, y + 0.008, 0.022);
        g.add(b, seed);
      }
      g.position.set(0.01, 0.03, 0.025);
      g.rotation.z = -0.22;
      return g;
    }

    case 'paper-fan': {
      const fanMat = createClayMaterial({ color: 0xffe5ec, doubleSided: true });
      const ribMat = createClayMaterial({ color: 0xc9963b });
      const blossomMat = createClayMaterial({ color: 0xff6b81 });
      const fan = new THREE.Mesh(new THREE.CircleGeometry(0.165, 22, Math.PI * 0.15, Math.PI * 0.7), fanMat);
      fan.position.set(0, 0.03, 0.02);
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.085, 10), ribMat);
      handle.position.set(0, 0.01, 0.02);
      const flower = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), blossomMat);
      flower.scale.set(1, 1, 0.32);
      flower.position.set(0.02, 0.115, 0.028);
      const bud = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 10), blossomMat);
      bud.scale.set(1, 1, 0.32);
      bud.position.set(-0.032, 0.092, 0.028);
      g.add(fan, handle, flower, bud);
      g.rotation.z = -0.2;
      return g;
    }

    // ===== GIÀY DÉP (socket_foot_L / R) =====
    case 'red-sneakers': {
      const matP = createClayMaterial({ color: 0xef476f, roughness: 0.74 });
      const matA = createClayMaterial({ color: 0xffffff, roughness: 0.78 });
      const upper = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.082, 12, 18), matP), 'primary');
      upper.rotation.x = Math.PI / 2;
      upper.position.set(0, 0.01, 0.025);
      const toeCap = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 12), matA), 'accent');
      toeCap.scale.set(0.95, 0.65, 0.75);
      toeCap.position.set(0, -0.005, 0.082);
      const sole = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.088, 10, 16), matA), 'accent');
      sole.rotation.x = Math.PI / 2;
      sole.scale.set(1.02, 1.04, 0.42);
      sole.position.set(0, -0.028, 0.025);
      // 2 dây giày trắng
      for (const z of [0.028, 0.052]) {
        const lace = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.062, 6, 8), matA), 'accent');
        lace.rotation.z = Math.PI / 2;
        lace.position.set(0, 0.068, z);
        g.add(lace);
      }
      g.add(upper, toeCap, sole);
      return g;
    }

    case 'rain-boots': {
      const bootMat = createClayMaterial({ color: 0xffd147, roughness: 0.38, clearcoat: 0.4 });
      const accentMat = createClayMaterial({ color: 0xff7b00, roughness: 0.5 });
      const shaft = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.07, 0.125, 20), bootMat), 'primary');
      shaft.position.set(0, 0.032, 0);
      const foot = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.074, 16, 14), bootMat), 'primary');
      foot.scale.set(1, 0.72, 1.38);
      foot.position.set(0, -0.018, 0.036);
      const trim = markChroma(new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.013, 10, 20), accentMat), 'accent');
      trim.rotation.x = Math.PI / 2;
      trim.position.set(0, 0.092, 0);
      // Mỏ vịt nhỏ xinh trước mũi ủng!
      const beak = markChroma(new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), accentMat), 'accent');
      beak.scale.set(1.25, 0.55, 0.9);
      beak.position.set(0, -0.002, 0.13);
      g.add(shaft, foot, trim, beak);
      return g;
    }

    // ===== XE CỘ (xe) =====
    case 'xe-dap': {
      const frameMat = createClayMaterial({ color: 0x2ec4b6, roughness: 0.45, clearcoat: 0.35 });
      const basketMat = createClayMaterial({ color: 0xe9c46a, roughness: 0.85 });
      const tireMat = createClayMaterial({ color: 0x323035, roughness: 0.85 });
      const rimMat = createClayMaterial({ color: 0xfff8ee, roughness: 0.5 });

      for (const z of [0.36, -0.32]) {
        const wheel = new THREE.Group();
        wheel.position.set(0, 0.18, z);
        wheel.userData.spinWheel = true;
        const tire = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.038, 14, 28), tireMat);
        tire.rotation.y = Math.PI / 2;
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 14), rimMat);
        hub.rotation.z = Math.PI / 2;
        wheel.add(tire, hub);
        g.add(wheel);
      }

      const bodyBar = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.52, 10, 14), frameMat), 'primary');
      bodyBar.rotation.x = Math.PI / 2;
      bodyBar.position.set(0, 0.24, 0.02);

      const stem = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.36, 12), frameMat), 'primary');
      stem.position.set(0, 0.36, 0.3);
      stem.rotation.x = -0.22;

      const handleBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.38, 8, 12), tireMat);
      handleBar.rotation.z = Math.PI / 2;
      handleBar.position.set(0, 0.53, 0.26);

      const basketGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.24, 0.16, 0.03), {
        depth: 0.16,
        bevelEnabled: true,
        bevelThickness: 0.01,
        bevelSize: 0.01,
        bevelSegments: 3,
      });
      const basket = markChroma(new THREE.Mesh(basketGeo, basketMat), 'accent');
      basket.position.set(0, 0.44, 0.35);

      const seat = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 14), createClayMaterial({ color: 0x8d5b2d }));
      seat.scale.set(1.2, 0.45, 1.3);
      seat.position.set(0, 0.31, -0.1);

      g.add(bodyBar, stem, handleBar, basket, seat);
      return g;
    }

    case 'xe-hoi': {
      const carMat = createClayMaterial({ color: 0xffc531, roughness: 0.36, clearcoat: 0.5 });
      const accentMat = createClayMaterial({ color: 0xff6b81, roughness: 0.5 });
      const tireMat = createClayMaterial({ color: 0x2c2a30, roughness: 0.85 });
      const rimMat = createClayMaterial({ color: 0xfff8ee, roughness: 0.35 });
      const lightMat = createClayMaterial({ color: 0xfff7cc, emissive: 0xffe066, emissiveIntensity: 0.55, clayBump: false });

      // Thân xe cổ điển bo tròn mềm (ExtrudeGeometry bo góc thay cho khối hộp thô)
      const bodyGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.64, 0.98, 0.22), {
        depth: 0.22,
        bevelEnabled: true,
        bevelThickness: 0.06,
        bevelSize: 0.05,
        bevelSegments: 5,
      });
      const body = markChroma(new THREE.Mesh(bodyGeo, carMat), 'primary');
      body.rotation.x = Math.PI / 2;
      body.position.set(0, 0.38, 0.04);

      const seatBack = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.34, 10, 14), accentMat), 'accent');
      seatBack.rotation.z = Math.PI / 2;
      seatBack.position.set(0, 0.42, -0.32);

      const bumperF = markChroma(new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.5, 10, 14), rimMat), 'accent');
      bumperF.rotation.z = Math.PI / 2;
      bumperF.position.set(0, 0.17, 0.58);

      const windshieldGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.52, 0.17, 0.045), {
        depth: 0.02,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.008,
        bevelSegments: 3,
      });
      const windshield = new THREE.Mesh(
        windshieldGeo,
        createClayMaterial({ color: 0xd4f4ff, transparent: true, opacity: 0.55, roughness: 0.12, clearcoat: 0.85, clayBump: false }),
      );
      windshield.position.set(0, 0.48, 0.33);
      windshield.rotation.x = -0.35;

      const steering = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.016, 10, 20), tireMat);
      steering.position.set(0, 0.47, 0.25);
      steering.rotation.x = 0.5;

      g.add(body, seatBack, bumperF, windshield, steering);

      for (const sx of [-0.22, 0.22]) {
        const hl = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 14), lightMat);
        hl.position.set(sx, 0.29, 0.56);
        const hlRing = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.01, 8, 18), rimMat);
        hlRing.position.set(sx, 0.29, 0.575);
        g.add(hl, hlRing);
      }

      for (const [wx, wz] of [
        [-0.38, 0.3],
        [0.38, 0.3],
        [-0.38, -0.28],
        [0.38, -0.28],
      ]) {
        const wheel = new THREE.Group();
        wheel.position.set(wx, 0.145, wz);
        wheel.userData.spinWheel = true;
        const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.095, 22), tireMat);
        tire.rotation.z = Math.PI / 2;
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.102, 16), rimMat);
        rim.rotation.z = Math.PI / 2;
        wheel.add(tire, rim);
        g.add(wheel);
      }
      return g;
    }

    // ===== NHÀ CỬA DIORAMA (nha) =====
    case 'nha-tre': {
      const grassMat = createClayMaterial({ color: 0x74c69d, roughness: 0.88 });
      const soilMat = createClayMaterial({ color: 0xd8a35d, roughness: 0.9 });
      const bambooMat = createClayMaterial({ color: 0x40916c, roughness: 0.72 });
      const roofMat = createClayMaterial({ color: 0xc97b36, roughness: 0.8 });
      const stoneMat = createClayMaterial({ color: 0xe9e3d5, roughness: 0.88 });

      const islandTop = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.92, 0.11, 36), grassMat), 'primary');
      islandTop.position.y = -0.055;
      const islandBase = markChroma(new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.78, 0.15, 36), soilMat), 'accent');
      islandBase.position.y = -0.18;
      g.add(islandTop, islandBase);

      // Đá bước dạo xinh trước sân
      for (const [sx, sz, sr] of [
        [-0.14, 0.34, 0.11],
        [0.12, 0.5, 0.095],
        [-0.08, 0.65, 0.085],
      ]) {
        const stone = new THREE.Mesh(new THREE.CylinderGeometry(sr, sr * 1.08, 0.025, 16), stoneMat);
        stone.position.set(sx, 0.008, sz);
        g.add(stone);
      }

      // Cổng nhà tre mái ngói ấm cúng
      const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.044, 0.92, 14), bambooMat);
      postL.position.set(-0.46, 0.44, -0.42);
      const postR = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.044, 0.92, 14), bambooMat);
      postR.position.set(0.46, 0.44, -0.42);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 1.14, 14), bambooMat);
      beam.rotation.z = Math.PI / 2;
      beam.position.set(0, 0.88, -0.42);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.76, 0.25, 4), roofMat);
      roof.position.set(0, 1.05, -0.42);
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1.26, 0.9, 0.68);

      const lantern = new THREE.Mesh(
        new THREE.SphereGeometry(0.056, 16, 14),
        createClayMaterial({ color: 0xff595e, emissive: 0xff595e, emissiveIntensity: 0.45 }),
      );
      lantern.position.set(0, 0.76, -0.36);

      for (const [bx, bz, bh] of [
        [-0.64, -0.16, 0.8],
        [-0.56, -0.28, 0.98],
        [0.62, -0.2, 0.74],
      ]) {
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, bh, 12), bambooMat);
        stalk.position.set(bx, bh / 2 - 0.02, bz);
        g.add(stalk);
      }

      g.add(postL, postR, beam, roof, lantern);
      return g;
    }

    default:
      return buildProceduralExtraItem(itemId);
  }
}
