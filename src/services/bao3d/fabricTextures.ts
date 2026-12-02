import * as THREE from 'three';

export type BaoTextureKind =
  | 'bamboo-weave'
  | 'imperial-silk'
  | 'cozy-knit'
  | 'fleece-stitch'
  | 'kungfu-linen'
  | 'sailor-cloth'
  | 'pyjama-stars'
  | 'sport-stripe'
  | 'dragon-scales'
  | 'moon-brocade'
  | 'plush-fur'
  | 'sakura-paper'
  | 'tiger-stripes'
  | 'opera-face';

interface TexturePair {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

const texCache = new Map<string, TexturePair>();

function createCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  return [c, ctx];
}

function finalizeTex(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1, isColor = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Sinh cặp texture PBR (`map` + `bumpMap`) 256×256 sắc nét bằng Canvas 2D
 * cho chất liệu nan tre đan, gấm thêu mây vàng, vải len, vải võ phục, vảy rồng, giấy hoa đào...
 * Chạy 100% trên trình duyệt, 0 KB tải thêm, tự cache để không tốn RAM.
 */
export function getBaoFabricTextures(
  kind: BaoTextureKind,
  primaryHex: string,
  accentHex = '#FFD166',
  repeatX = 2,
  repeatY = 2,
): TexturePair | null {
  const key = `${kind}|${primaryHex}|${accentHex}|${repeatX}|${repeatY}`;
  const cached = texCache.get(key);
  if (cached) return cached;

  const colPair = createCanvas(256);
  const bumpPair = createCanvas(256);
  if (!colPair || !bumpPair) return null;

  const [cCol, ctx] = colPair;
  const [cBump, bctx] = bumpPair;
  const S = 256;

  // Nền màu chính & bump trung tính
  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, S, S);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, S, S);

  switch (kind) {
    case 'bamboo-weave': {
      // Nan tre đan chéo có bóng chìm ở điểm giao giống nón lá tre thủ công
      const step = 16;
      for (let y = 0; y < S; y += step) {
        for (let x = 0; x < S; x += step) {
          const even = ((x / step + y / step) | 0) % 2 === 0;
          ctx.fillStyle = even ? 'rgba(255,244,205,0.34)' : 'rgba(140,94,34,0.22)';
          if (even) {
            ctx.fillRect(x + 1, y + 2, step - 2, step - 4);
            bctx.fillStyle = '#c8c8c8';
            bctx.fillRect(x + 1, y + 2, step - 2, step - 4);
          } else {
            ctx.fillRect(x + 2, y + 1, step - 4, step - 2);
            bctx.fillStyle = '#5c5c5c';
            bctx.fillRect(x + 2, y + 1, step - 4, step - 2);
          }
          ctx.strokeStyle = 'rgba(110,70,22,0.28)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, y + 0.5, step - 1, step - 1);
        }
      }
      // Sọc vân tre mảnh
      ctx.strokeStyle = 'rgba(255,250,225,0.22)';
      for (let i = 0; i < S; i += 4) {
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(S, i);
        ctx.stroke();
      }
      break;
    }

    case 'imperial-silk': {
      // Lụa gấm hoàng gia thêu hoa văn mây cát tường & đường viền chỉ vàng
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      for (let y = 0; y < S; y += 6) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(S, y);
        ctx.stroke();
      }
      // Họa tiết mây cát tường + chấm tròn thêu vàng
      const drawCloud = (cx: number, cy: number, r: number) => {
        ctx.strokeStyle = accentHex;
        ctx.lineWidth = 3;
        bctx.strokeStyle = '#e6e6e6';
        bctx.lineWidth = 3.5;
        for (const [dx, dy, rr] of [
          [-r * 0.7, 0, r * 0.45],
          [0, -r * 0.35, r * 0.55],
          [r * 0.7, 0, r * 0.45],
        ]) {
          ctx.beginPath();
          ctx.arc(cx + dx, cy + dy, rr, Math.PI * 0.9, Math.PI * 2.1);
          ctx.stroke();
          bctx.beginPath();
          bctx.arc(cx + dx, cy + dy, rr, Math.PI * 0.9, Math.PI * 2.1);
          bctx.stroke();
        }
        ctx.fillStyle = accentHex;
        ctx.beginPath();
        ctx.arc(cx, cy + r * 0.15, 3, 0, Math.PI * 2);
        ctx.fill();
      };
      for (let gy = 36; gy < S; gy += 64) {
        for (let gx = 32; gx < S; gx += 64) {
          drawCloud(gx + ((gy / 64) % 2) * 32, gy, 16);
        }
      }
      // Viền gấu áo thêu chỉ vàng đôi
      ctx.fillStyle = accentHex;
      ctx.fillRect(0, S - 16, S, 6);
      ctx.fillRect(0, S - 6, S, 3);
      bctx.fillStyle = '#f0f0f0';
      bctx.fillRect(0, S - 16, S, 6);
      break;
    }

    case 'cozy-knit': {
      // Mũi đan len hình chữ V mềm mại
      const colW = 12;
      const rowH = 12;
      ctx.lineWidth = 2;
      bctx.lineWidth = 2.5;
      for (let y = 0; y < S; y += rowH) {
        for (let x = 0; x < S; x += colW) {
          ctx.strokeStyle = 'rgba(255,255,255,0.22)';
          ctx.beginPath();
          ctx.moveTo(x + 2, y + 2);
          ctx.lineTo(x + colW / 2, y + rowH - 2);
          ctx.lineTo(x + colW - 2, y + 2);
          ctx.stroke();

          ctx.strokeStyle = 'rgba(0,0,0,0.09)';
          ctx.beginPath();
          ctx.moveTo(x + 2, y + 4);
          ctx.lineTo(x + colW / 2, y + rowH);
          ctx.stroke();

          bctx.strokeStyle = '#c4c4c4';
          bctx.beginPath();
          bctx.moveTo(x + 2, y + 2);
          bctx.lineTo(x + colW / 2, y + rowH - 2);
          bctx.lineTo(x + colW - 2, y + 2);
          bctx.stroke();
        }
      }
      // Đường bo gấu kẻ ngang nhấn màu
      ctx.fillStyle = accentHex;
      ctx.globalAlpha = 0.7;
      ctx.fillRect(0, S - 18, S, 6);
      ctx.globalAlpha = 1;
      break;
    }

    case 'fleece-stitch': {
      // Nỉ mềm hoodie với hạt vải mịn & đường chỉ nổi
      for (let i = 0; i < 900; i++) {
        const x = (i * 73) % S;
        const y = (i * 139) % S;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.06)';
        ctx.fillRect(x, y, 2, 2);
        bctx.fillStyle = i % 2 === 0 ? '#989898' : '#6c6c6c';
        bctx.fillRect(x, y, 2, 2);
      }
      // Đường chỉ bo gấu dưới
      ctx.strokeStyle = accentHex;
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, S - 14);
      ctx.lineTo(S, S - 14);
      ctx.stroke();
      ctx.setLineDash([]);
      break;
    }

    case 'kungfu-linen': {
      // Vải đũi võ phục đan sợi chéo rõ nét + viền vàng cổ điển
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1;
      for (let i = 0; i < S; i += 6) {
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(S, i);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, S);
        ctx.stroke();
        bctx.strokeStyle = '#9a9a9a';
        bctx.beginPath();
        bctx.moveTo(0, i);
        bctx.lineTo(S, i);
        bctx.stroke();
      }
      // Viền vàng trên & dưới áo võ
      ctx.fillStyle = accentHex;
      ctx.fillRect(0, 0, S, 10);
      ctx.fillRect(0, S - 12, S, 8);
      break;
    }

    case 'sailor-cloth': {
      // Vải đồng phục thủy thủ có 2 sọc kẻ sắc nét ở gấu
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      for (let i = 0; i < S; i += 8) {
        ctx.fillRect(i, 0, 2, S);
      }
      ctx.fillStyle = accentHex;
      ctx.fillRect(0, S - 24, S, 7);
      ctx.fillRect(0, S - 12, S, 4);
      bctx.fillStyle = '#b4b4b4';
      bctx.fillRect(0, S - 24, S, 7);
      break;
    }

    case 'pyjama-stars': {
      // Đồ ngủ in họa tiết sao và trăng lưỡi liềm dễ thương
      const drawStar = (cx: number, cy: number, r: number) => {
        ctx.fillStyle = accentHex;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
          const rad = i % 2 === 0 ? r : r * 0.45;
          const px = cx + Math.cos(a) * rad;
          const py = cy + Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      };
      for (let gy = 28; gy < S; gy += 64) {
        for (let gx = 28; gx < S; gx += 64) {
          drawStar(gx, gy, 11);
          // Trăng khuyết nhỏ xen kẽ
          const mx = (gx + 32) % S;
          const my = (gy + 32) % S;
          ctx.fillStyle = '#FFF9DB';
          ctx.beginPath();
          ctx.arc(mx, my, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = primaryHex;
          ctx.beginPath();
          ctx.arc(mx + 4, my - 2, 7.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    case 'sport-stripe': {
      // Vải thể thao thoáng khí + 2 sọc dọc năng động
      for (let y = 0; y < S; y += 8) {
        for (let x = 0; x < S; x += 8) {
          ctx.fillStyle = 'rgba(0,0,0,0.06)';
          ctx.fillRect(x + 2, y + 2, 2, 2);
        }
      }
      ctx.fillStyle = accentHex;
      ctx.fillRect(S * 0.44, 0, 10, S);
      ctx.fillRect(S * 0.52, 0, 10, S);
      ctx.fillRect(0, S - 14, S, 8);
      break;
    }

    case 'dragon-scales': {
      // Vảy rồng lễ hội viền vàng nổi 3D
      const r = 18;
      for (let row = 0; row < 16; row++) {
        const y = row * 16;
        const offset = (row % 2) * r;
        for (let x = -r; x < S + r; x += r * 2) {
          ctx.strokeStyle = accentHex;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(x + offset, y, r, 0, Math.PI);
          ctx.stroke();

          bctx.strokeStyle = '#e0e0e0';
          bctx.lineWidth = 3;
          bctx.beginPath();
          bctx.arc(x + offset, y, r, 0, Math.PI);
          bctx.stroke();
        }
      }
      break;
    }

    case 'moon-brocade': {
      // Lễ phục Nguyệt Thần đêm trăng sao vàng óng ánh
      ctx.fillStyle = accentHex;
      for (let i = 0; i < 36; i++) {
        const x = (i * 59 + 17) % S;
        const y = (i * 89 + 23) % S;
        const sz = i % 4 === 0 ? 4.5 : 2.2;
        ctx.beginPath();
        ctx.arc(x, y, sz, 0, Math.PI * 2);
        ctx.fill();
        bctx.fillStyle = '#e8e8e8';
        bctx.beginPath();
        bctx.arc(x, y, sz, 0, Math.PI * 2);
        bctx.fill();
      }
      // Đường sóng mây vàng dưới gấu
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let x = 0; x <= S; x += 8) {
        const y = S - 22 + Math.sin((x / S) * Math.PI * 8) * 6;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.fillStyle = accentHex;
      ctx.fillRect(0, S - 9, S, 5);
      break;
    }

    case 'plush-fur': {
      // Lông bông mịn (mũ lông Đông Bắc, tai thỏ, bịt tai)
      for (let i = 0; i < 1600; i++) {
        const x = (i * 47) % S;
        const y = (i * 97) % S;
        ctx.strokeStyle = i % 3 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(0,0,0,0.08)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 2, y + 6);
        ctx.stroke();
        bctx.strokeStyle = i % 2 === 0 ? '#b8b8b8' : '#5e5e5e';
        bctx.beginPath();
        bctx.moveTo(x, y);
        bctx.lineTo(x + 2, y + 6);
        bctx.stroke();
      }
      break;
    }

    case 'sakura-paper': {
      // Giấy dầu / quạt xếp vẽ cành hoa anh đào tinh tế
      ctx.strokeStyle = 'rgba(130,82,42,0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(12, S - 28);
      ctx.quadraticCurveTo(S * 0.45, S * 0.52, S - 18, 36);
      ctx.stroke();

      for (const [fx, fy, fr] of [
        [72, 168, 12],
        [118, 122, 14],
        [168, 86, 13],
        [208, 56, 10],
        [92, 92, 9],
      ]) {
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2;
          ctx.fillStyle = accentHex;
          ctx.beginPath();
          ctx.arc(fx + Math.cos(a) * fr * 0.55, fy + Math.sin(a) * fr * 0.55, fr * 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#FFD166';
        ctx.beginPath();
        ctx.arc(fx, fy, fr * 0.28, 0, Math.PI * 2);
        ctx.fill();
      }
      // Nếp gấp quạt / nan ô
      ctx.strokeStyle = 'rgba(0,0,0,0.08)';
      ctx.lineWidth = 1.5;
      for (let x = 0; x < S; x += 24) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, S);
        ctx.stroke();
        bctx.strokeStyle = '#a8a8a8';
        bctx.beginPath();
        bctx.moveTo(x, 0);
        bctx.lineTo(x, S);
        bctx.stroke();
      }
      break;
    }

    case 'tiger-stripes': {
      // Vằn hổ truyền thống + chữ 王 trên trán mũ hổ
      ctx.fillStyle = '#2B2520';
      for (let i = 0; i < 6; i++) {
        const y = 26 + i * 38;
        ctx.beginPath();
        ctx.ellipse(36, y, 28, 6, -0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(S - 36, y, 28, 6, 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'opera-face': {
      // Họa tiết mặt nạ Kinh kịch đỏ-trắng-đen đối xứng
      ctx.fillStyle = '#FFFDF9';
      ctx.beginPath();
      ctx.ellipse(S * 0.34, S * 0.45, 32, 20, -0.2, 0, Math.PI * 2);
      ctx.ellipse(S * 0.66, S * 0.45, 32, 20, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1E1D22';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(S * 0.34, S * 0.45, 22, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(S * 0.66, S * 0.45, 22, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      // Ấn trán vàng
      ctx.fillStyle = '#FFD147';
      ctx.beginPath();
      ctx.moveTo(S / 2, 34);
      ctx.lineTo(S / 2 + 16, 62);
      ctx.lineTo(S / 2, 84);
      ctx.lineTo(S / 2 - 16, 62);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }

  const pair: TexturePair = {
    map: finalizeTex(cCol, repeatX, repeatY, true),
    bumpMap: finalizeTex(cBump, repeatX, repeatY, false),
  };
  texCache.set(key, pair);
  return pair;
}

/** Áp nhanh cặp PBR texture lên vật liệu MeshPhysical/Standard hiện có. */
export function applyFabricTextureToMaterial(
  mat: THREE.Material,
  kind: BaoTextureKind,
  primaryHex: string,
  accentHex = '#FFD166',
  repeatX = 2,
  repeatY = 2,
  bumpScale = 0.012,
): void {
  if (!(mat instanceof THREE.MeshStandardMaterial)) return;
  const pair = getBaoFabricTextures(kind, primaryHex, accentHex, repeatX, repeatY);
  if (!pair) return;
  mat.color.setHex(0xffffff);
  mat.map = pair.map;
  mat.bumpMap = pair.bumpMap;
  mat.bumpScale = bumpScale;
  mat.needsUpdate = true;
}

const cheekDecalTexCache = new Map<string, THREE.CanvasTexture>();

function getCheekDecalTexture(kind: 'heart-blush' | 'plum-sticker'): THREE.CanvasTexture | null {
  const cached = cheekDecalTexCache.get(kind);
  if (cached) return cached;

  const pair = createCanvas(256);
  if (!pair) return null;
  const [canvas, ctx] = pair;
  const S = 256;
  const cx = S / 2;
  const cy = S / 2;
  ctx.clearRect(0, 0, S, S);

  // Lớp má hồng phấn tán mềm mờ viền ôm tự nhiên lên má gấu trúc
  const blush = ctx.createRadialGradient(cx, cy + 4, 14, cx, cy + 4, 114);
  if (kind === 'heart-blush') {
    blush.addColorStop(0, 'rgba(255, 118, 154, 0.72)');
    blush.addColorStop(0.52, 'rgba(255, 146, 176, 0.42)');
    blush.addColorStop(1, 'rgba(255, 168, 194, 0)');
  } else {
    blush.addColorStop(0, 'rgba(255, 140, 164, 0.56)');
    blush.addColorStop(0.55, 'rgba(255, 174, 192, 0.28)');
    blush.addColorStop(1, 'rgba(255, 190, 206, 0)');
  }
  ctx.fillStyle = blush;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, 116, 90, 0, 0, Math.PI * 2);
  ctx.fill();

  if (kind === 'heart-blush') {
    // Trái tim vẽ mịn sắc nét giữa vệt phấn hồng + điểm sáng bóng nhỏ
    ctx.save();
    ctx.translate(cx, cy + 2);
    ctx.beginPath();
    ctx.moveTo(0, 42);
    ctx.bezierCurveTo(-58, 6, -64, -46, -26, -50);
    ctx.bezierCurveTo(-8, -52, 0, -34, 0, -24);
    ctx.bezierCurveTo(0, -34, 8, -52, 26, -50);
    ctx.bezierCurveTo(64, -46, 58, 6, 0, 42);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, -48, 0, 42);
    grad.addColorStop(0, '#FF4D79');
    grad.addColorStop(1, '#FF7597');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Điểm sáng nhỏ bên trái đỉnh tim
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.beginPath();
    ctx.ellipse(-20, -26, 9, 5, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    // Hoa mai 5 cánh vẽ phẳng tinh tế + nhụy vàng óng
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(0, -34, 24, 28, 0, 0, Math.PI * 2);
      const pg = ctx.createRadialGradient(0, -30, 4, 0, -34, 30);
      pg.addColorStop(0, '#FF5C85');
      pg.addColorStop(1, '#FFA6BE');
      ctx.fillStyle = pg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.72)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      ctx.fillStyle = '#FFF3B0';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 18, Math.sin(a) * 18, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cheekDecalTexCache.set(kind, tex);
  return tex;
}

/**
 * Tạo miếng dán má siêu mỏng uốn cong theo đúng độ cong bề mặt má đo được trên `bao-master.glb`
 * (R ≈ 0.24m, tâm má tại (±0.165, 0.650, +0.219), pháp tuyến ngoài (±0.314, +0.24, +0.918)).
 * Áp sát như lớp phấn má / sticker vẽ trực tiếp lên da, không nhô cục khối 3D.
 */
export function buildFlushCheekDecal(
  kind: 'heart-blush' | 'plum-sticker',
  side: -1 | 1,
): THREE.Mesh {
  const w = kind === 'heart-blush' ? 0.082 : 0.076;
  const h = kind === 'heart-blush' ? 0.066 : 0.072;
  const geo = new THREE.PlaneGeometry(w, h, 10, 8);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const curveR = 0.24;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i);
    const v = pos.getY(i);
    const bendZ = -(u * u + v * v) / (2 * curveR);
    pos.setZ(i, bendZ);
  }
  geo.computeVertexNormals();

  const tex = getCheekDecalTexture(kind);
  const mat = new THREE.MeshStandardMaterial({
    color: tex ? 0xffffff : kind === 'heart-blush' ? 0xff5d8f : 0xff6b81,
    map: tex ?? null,
    transparent: true,
    opacity: tex ? 0.96 : 0.85,
    roughness: 0.86,
    metalness: 0.02,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = `${kind}_${side === -1 ? 'L' : 'R'}`;
  // Đặt theo tọa độ local của socket_glasses (0, 0.725, +0.272) → world (±0.165, 0.650, +0.219)
  mesh.position.set(side * 0.165, -0.075, -0.053);
  const outwardNormal = new THREE.Vector3(side * 0.314, 0.24, 0.918).normalize();
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), outwardNormal);
  mesh.renderOrder = 3;
  return mesh;
}
