/**
 * Mỹ thuật 2D cho tính năng Câu Cá Hán Tự — chuẩn `quy-chuan-asset-2d-yubao`:
 * - Viền nâu đậm `#3B2A2E`, tô màu phẳng cel-shading 2 tông (không gradient 3D).
 * - Giai đoạn mẫu Đợt 3: cá (Koi Vàng · Cá Chép · Cá Côn 鲲), Tiệm Cá (`渔具鱼市`),
 *   cần câu gắn đúng neo bàn tay Z=13 + phao nổi + bóng cá dưới mặt nước.
 */

import {
  FISH_BY_ID,
  FISHING_ROD_BY_ID,
  FISHING_RODS,
  type FishSpeciesDef,
  type FishingRodDef,
} from './fishingCatalog';
import {
  drawCityBuildingSpriteIfAvailable,
  drawFishFromAtlasIfAvailable,
} from './assetLoader';
import { drawChibiCharacter } from './characterRenderer';
import { DEFAULT_FEMALE_AVATAR, DEFAULT_MALE_AVATAR } from './types';

const INK = '#352832';
const FISH_INDEX_BY_ID = new Map(Array.from(FISH_BY_ID.keys()).map((id, idx) => [id, idx]));

/** Vẽ hình minh họa 2D cel-shading của 1 loài cá tại tâm `(cx, cy)` với tỉ lệ `scale` (chuẩn 1.0 = ~120×72px). */
export function drawFishIllustration(
  ctx: CanvasRenderingContext2D,
  fishOrId: FishSpeciesDef | string,
  cx: number,
  cy: number,
  scale = 1,
  time = 0,
): void {
  const sp = typeof fishOrId === 'string' ? FISH_BY_ID.get(fishOrId) : fishOrId;
  if (!sp) return;

  // Ưu tiên Atlas 9x9 `.webp` chuẩn V4 (`fishing/fish-atlas.webp`) nếu đã có file
  const atlasIdx = FISH_INDEX_BY_ID.get(sp.id) ?? -1;
  if (atlasIdx >= 0 && drawFishFromAtlasIfAvailable(ctx, atlasIdx, cx, cy, 86 * scale)) {
    return;
  }

  const wag = Math.sin(time * 4.2) * 0.08;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Hào quang đặc biệt cho Siêu hiếm & Thần Thoại 鲲
  if (sp.rarity === 'super_rare' || sp.rarity === 'mythic') {
    const auraColor = sp.rarity === 'mythic' ? 'rgba(56, 189, 248, 0.24)' : 'rgba(250, 204, 21, 0.26)';
    const ringColor = sp.rarity === 'mythic' ? '#38BDF8' : '#F59E0B';
    ctx.fillStyle = auraColor;
    ctx.beginPath();
    ctx.ellipse(0, 0, 56, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.ellipse(0, 0, 52, 27, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Hình thái đặc thù không phải thân bầu dục cá thường: Mực, Bạch tuộc, Cá ngựa, Cá nóc, Cá đuối, Cá mặt trăng, Kỳ giông, Lươn/Đai vua
  if (sp.shape === 'squid' || sp.shape === 'octopus') {
    const isOcto = sp.shape === 'octopus';
    // Xúc tu uốn lượn
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.6;
    const legs = isOcto ? 6 : 5;
    for (let i = 0; i < legs; i++) {
      const lx = -16 + (i / (legs - 1)) * 32;
      const sway = Math.sin(time * 5 + i) * 4;
      ctx.beginPath();
      ctx.moveTo(lx * 0.65, 6);
      ctx.quadraticCurveTo(lx + sway, 18, lx * 1.15 - sway, 26);
      ctx.stroke();
      ctx.strokeStyle = sp.primaryColor;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.6;
    }
    // Đầu tròn (Bạch tuộc) hoặc thân ống chóp (Mực ống)
    ctx.fillStyle = sp.primaryColor;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    if (isOcto) {
      ctx.ellipse(0, -6, 22, 18, 0, 0, Math.PI * 2);
    } else {
      ctx.moveTo(0, -28);
      ctx.lineTo(18, 8);
      ctx.quadraticCurveTo(0, 14, -18, 8);
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();
    // 2 mắt chibi
    for (const ex of [-8, 8]) {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex, -2, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(ex, -2, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (sp.shape === 'seahorse') {
    ctx.fillStyle = sp.primaryColor;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    // Thân chữ S uốn cong
    ctx.beginPath();
    ctx.moveTo(4, -24);
    ctx.bezierCurveTo(22, -22, 16, -4, 4, 4);
    ctx.bezierCurveTo(-6, 12, -2, 24, 10, 22);
    ctx.bezierCurveTo(2, 28, -14, 22, -10, 8);
    ctx.bezierCurveTo(-14, -4, -10, -24, 4, -24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Mõm dài
    ctx.fillStyle = sp.secondaryColor;
    ctx.beginPath();
    ctx.roundRect(10, -18, 13, 5, 2.5);
    ctx.fill();
    ctx.stroke();
    // Mắt
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(7, -15, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(8, -15, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (sp.shape === 'puffer') {
    // Gai nhỏ xung quanh thân tròn
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 20, Math.sin(a) * 18);
      ctx.lineTo(Math.cos(a) * 26, Math.sin(a) * 24);
      ctx.stroke();
    }
    ctx.fillStyle = sp.primaryColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = sp.secondaryColor;
    ctx.beginPath();
    ctx.ellipse(2, 9, 17, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    // Mắt + miệng chu môi
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(11, -5, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(12, -5, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(21, 2, 2.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (sp.shape === 'ray') {
    // Đuôi roi dài + cánh hình thoi
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-20, 0);
    ctx.quadraticCurveTo(-36, 4 + wag * 30, -48, -2);
    ctx.stroke();
    ctx.fillStyle = sp.primaryColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(28, 0);
    ctx.quadraticCurveTo(2, -26, -24, 0);
    ctx.quadraticCurveTo(2, 26, 28, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Chấm điện vàng
    ctx.fillStyle = sp.accentColor;
    for (const [dx, dy] of [[4, -8], [-6, 0], [4, 8]]) {
      ctx.beginPath();
      ctx.arc(dx, dy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(16, -4, 2.5, 0, Math.PI * 2);
    ctx.arc(16, 4, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (sp.shape === 'sunfish') {
    // Cá mặt trăng thân đĩa + 2 vây trên dưới cao vút
    ctx.fillStyle = sp.accentColor;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-12, -16);
    ctx.lineTo(-4, -34);
    ctx.lineTo(8, -18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-12, 16);
    ctx.lineTo(-4, 34);
    ctx.lineTo(8, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = sp.primaryColor;
    ctx.beginPath();
    ctx.ellipse(4, 0, 24, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(15, -4, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(16, -4, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (sp.shape === 'eel' || sp.shape === 'oarfish' || sp.shape === 'salamander') {
    // Thân dài uốn sóng (Lươn, Cá hố, Cá đai vua, Kỳ giông)
    ctx.strokeStyle = INK;
    ctx.lineWidth = sp.shape === 'salamander' ? 16 : 12;
    ctx.beginPath();
    ctx.moveTo(-36, 4 + wag * 26);
    ctx.bezierCurveTo(-18, -12, 8, 12, 32, -2);
    ctx.stroke();
    ctx.strokeStyle = sp.primaryColor;
    ctx.lineWidth = sp.shape === 'salamander' ? 11 : 7.5;
    ctx.stroke();
    // Mào đỏ Cá đai vua (皇带鱼) hoặc chân Kỳ giông
    if (sp.shape === 'oarfish') {
      ctx.strokeStyle = sp.accentColor;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(26, -6);
      ctx.quadraticCurveTo(32, -24, 18, -22);
      ctx.moveTo(22, -7);
      ctx.quadraticCurveTo(22, -20, 10, -18);
      ctx.stroke();
    } else if (sp.shape === 'salamander') {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.2;
      for (const lx of [-10, 12]) {
        ctx.beginPath();
        ctx.moveTo(lx, 4);
        ctx.lineTo(lx - 4, 15);
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(28, -3, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(29, -3, 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Các nhóm cá chuẩn (carp, koi, slender, catfish, sturgeon, mackerel, flatfish, reef, tuna, shark, billfish, kun)
  const bodyRx =
    sp.shape === 'slender' || sp.shape === 'sturgeon' || sp.shape === 'billfish'
      ? 39
      : sp.shape === 'flatfish' || sp.shape === 'reef'
        ? 28
        : sp.shape === 'kun' || sp.shape === 'shark' || sp.shape === 'tuna'
          ? 37
          : 34;
  const bodyRy =
    sp.shape === 'slender'
      ? 11
      : sp.shape === 'sturgeon' || sp.shape === 'billfish'
        ? 13
        : sp.shape === 'flatfish' || sp.shape === 'reef'
          ? 22
          : sp.shape === 'kun'
            ? 19
            : 18;

  // Đuôi cá (vẫy nhẹ theo thời gian)
  ctx.save();
  ctx.translate(-bodyRx + 4, 0);
  ctx.rotate(wag);
  ctx.fillStyle = sp.shape === 'koi' || sp.shape === 'kun' ? sp.accentColor : sp.primaryColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  if (sp.shape === 'kun') {
    ctx.moveTo(4, -4);
    ctx.quadraticCurveTo(-16, -24, -28, -22);
    ctx.quadraticCurveTo(-18, -6, -15, 0);
    ctx.quadraticCurveTo(-18, 6, -28, 22);
    ctx.quadraticCurveTo(-16, 24, 4, 4);
  } else if (sp.shape === 'koi') {
    ctx.moveTo(4, -5);
    ctx.quadraticCurveTo(-14, -22, -26, -16);
    ctx.quadraticCurveTo(-16, 0, -26, 16);
    ctx.quadraticCurveTo(-14, 22, 4, 5);
  } else if (sp.shape === 'shark' || sp.shape === 'tuna' || sp.shape === 'billfish') {
    // Đuôi lưỡi liềm mạnh mẽ
    ctx.moveTo(4, -3);
    ctx.lineTo(-22, -20);
    ctx.quadraticCurveTo(-11, 0, -22, 20);
    ctx.lineTo(4, 3);
  } else {
    ctx.moveTo(4, -4);
    ctx.lineTo(-20, -16);
    ctx.quadraticCurveTo(-13, 0, -20, 16);
    ctx.lineTo(4, 4);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gân đuôi cel-shading
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-2, -2);
  ctx.lineTo(-16, -10);
  ctx.moveTo(-2, 2);
  ctx.lineTo(-16, 10);
  ctx.stroke();
  ctx.restore();

  // Vây lưng trên (khác nhau theo hình thái: vây cá mập nhọn, vây buồm cá cờ, vây cánh 鲲)
  ctx.fillStyle = sp.accentColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  if (sp.shape === 'kun') {
    ctx.moveTo(-14, -14);
    ctx.quadraticCurveTo(-2, -34, 18, -26);
    ctx.quadraticCurveTo(10, -14, 14, -13);
  } else if (sp.shape === 'shark') {
    ctx.moveTo(-8, -14);
    ctx.lineTo(4, -34);
    ctx.lineTo(14, -14);
  } else if (sp.shape === 'billfish') {
    // Vây buồm rộng của Cá cờ / Cá kiếm
    ctx.moveTo(-20, -10);
    ctx.quadraticCurveTo(-4, -33, 18, -18);
    ctx.lineTo(12, -10);
  } else {
    ctx.moveTo(-15, -bodyRy + 5);
    ctx.quadraticCurveTo(-4, -bodyRy - 11, 12, -bodyRy + 2);
    ctx.lineTo(8, -bodyRy + 6);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Vây bụng nhỏ
  ctx.fillStyle = sp.secondaryColor;
  ctx.beginPath();
  ctx.moveTo(-8, bodyRy - 4);
  ctx.quadraticCurveTo(-14, bodyRy + 8, -2, bodyRy + 5);
  ctx.lineTo(3, bodyRy - 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Mũi kiếm dài cho Cá kiếm / Cá cờ / Cá lìm kìm / Cá kiếm trắng Dương Tử
  if (sp.shape === 'billfish') {
    ctx.fillStyle = sp.accentColor;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(bodyRx - 2, -3);
    ctx.lineTo(bodyRx + 24, 0);
    ctx.lineTo(bodyRx - 2, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Thân chính (2 tông cel-shading phẳng)
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(2, 0, bodyRx, bodyRy, 0, 0, Math.PI * 2);
  ctx.fillStyle = sp.primaryColor;
  ctx.fill();

  // Clip trong thân để tô vùng bụng sáng + mảng bóng cel-shading + hoa văn
  ctx.clip();

  // Bụng sáng (tông 2 phẳng)
  ctx.fillStyle = sp.secondaryColor;
  ctx.beginPath();
  ctx.ellipse(4, bodyRy * 0.68, bodyRx * 0.92, bodyRy * 0.68, 0, 0, Math.PI * 2);
  ctx.fill();

  // Highlight lưng trên sắc nét
  ctx.fillStyle = 'rgba(255,255,255,0.34)';
  ctx.beginPath();
  ctx.ellipse(6, -bodyRy * 0.55, bodyRx * 0.62, Math.max(3.5, bodyRy * 0.26), -0.05, 0, Math.PI * 2);
  ctx.fill();

  // Hoa văn đặc trưng theo loài
  if (sp.shape === 'koi') {
    ctx.fillStyle = sp.accentColor;
    ctx.beginPath();
    ctx.ellipse(-6, -6, 10, 6, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(15, -5, 8, 5, 0.25, 0, Math.PI * 2);
    ctx.fill();
  } else if (sp.shape === 'reef') {
    // Sọc rực rỡ của Cá hề / Cá bướm / Cá sư tử
    ctx.fillStyle = sp.secondaryColor;
    ctx.fillRect(-10, -bodyRy, 7, bodyRy * 2);
    ctx.fillRect(6, -bodyRy, 6, bodyRy * 2);
    ctx.strokeStyle = sp.accentColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(-10, -bodyRy, 7, bodyRy * 2);
  } else if (sp.shape === 'mackerel' || sp.shape === 'tuna') {
    // Vằn lưng cá thu / cá ngừ
    ctx.strokeStyle = sp.accentColor;
    ctx.lineWidth = 2.4;
    for (let sx = -16; sx <= 12; sx += 7) {
      ctx.beginPath();
      ctx.moveTo(sx, -bodyRy);
      ctx.lineTo(sx - 3, -2);
      ctx.stroke();
    }
  } else if (sp.shape === 'sturgeon') {
    // Hàng giáp xương đặc trưng Cá tầm
    ctx.fillStyle = sp.accentColor;
    for (let sx = -18; sx <= 14; sx += 8) {
      ctx.beginPath();
      ctx.moveTo(sx, -4);
      ctx.lineTo(sx + 4, 0);
      ctx.lineTo(sx, 4);
      ctx.lineTo(sx - 4, 0);
      ctx.closePath();
      ctx.fill();
    }
  } else if (sp.shape === 'kun') {
    ctx.fillStyle = sp.accentColor;
    for (const [sx, sy, sr] of [
      [-10, -6, 2.2],
      [2, -9, 2.6],
      [14, -5, 2.0],
      [-2, 1, 1.8],
      [10, 3, 1.9],
    ]) {
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Nét vảy chibi nhẹ
  ctx.strokeStyle = 'rgba(59, 42, 46, 0.28)';
  ctx.lineWidth = 1.6;
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const sx = -12 + col * 10 + row * 4;
      const sy = -4 + row * 7;
      ctx.beginPath();
      ctx.arc(sx, sy, 4.5, -Math.PI * 0.4, Math.PI * 0.4);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Viền thân nâu đậm chuẩn #3B2A2E
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(2, 0, bodyRx, bodyRy, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Đường mang cá
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(bodyRx * 0.42, 1, Math.min(11, bodyRy * 0.62), Math.PI * 0.72, Math.PI * 1.28);
  ctx.stroke();

  // Vây ngực bên hông (đè lên thân)
  ctx.fillStyle = sp.shape === 'kun' ? '#9EE8FF' : sp.secondaryColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  if (sp.shape === 'kun') {
    ctx.moveTo(8, 3);
    ctx.quadraticCurveTo(-8, 12, -12, 26);
    ctx.quadraticCurveTo(4, 22, 16, 8);
  } else {
    ctx.moveTo(8, 4);
    ctx.quadraticCurveTo(-2, 11, -3, 18);
    ctx.quadraticCurveTo(8, 16, 13, 8);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Mắt chibi to long lanh + má hồng
  const eyeX = bodyRx * 0.62;
  const eyeY = -Math.min(4.5, bodyRy * 0.25);
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(eyeX, eyeY, Math.min(5.2, bodyRy * 0.34), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(eyeX + 1.1, eyeY, Math.min(3.1, bodyRy * 0.2), 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(eyeX + 2.1, eyeY - 1.2, 1.2, 0, Math.PI * 2);
  ctx.fill();

  // Má hồng chibi (trừ cá mập ngầu)
  if (sp.shape !== 'shark') {
    ctx.fillStyle = 'rgba(255, 127, 160, 0.45)';
    ctx.beginPath();
    ctx.ellipse(eyeX - 2, eyeY + 7, 3.6, 2.0, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Miệng cười nhỏ (hoặc hàm răng nhỏ cho cá mập) + râu cho chép / koi / trê / 鲲
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  if (sp.shape === 'shark') {
    ctx.beginPath();
    ctx.moveTo(bodyRx - 10, 5);
    ctx.lineTo(bodyRx - 6, 8);
    ctx.lineTo(bodyRx - 3, 5);
    ctx.lineTo(bodyRx, 7);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(bodyRx - 3, 3, 3.5, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }

  if (sp.shape === 'koi' || sp.shape === 'carp' || sp.shape === 'kun' || sp.shape === 'catfish') {
    ctx.strokeStyle = sp.shape === 'kun' ? sp.accentColor : INK;
    ctx.lineWidth = 2;
    const whiskerLen = sp.shape === 'catfish' ? 14 : 9;
    ctx.beginPath();
    ctx.moveTo(bodyRx - 1, 5);
    ctx.quadraticCurveTo(bodyRx + whiskerLen * 0.6, 9, bodyRx + whiskerLen, 4);
    ctx.moveTo(bodyRx - 3, 7);
    ctx.quadraticCurveTo(bodyRx + whiskerLen * 0.5, 13, bodyRx + whiskerLen * 0.9, 10);
    ctx.stroke();
  }

  ctx.restore();
}

/** Vẽ bóng cá dưới mặt nước — 4 kích cỡ rõ rệt tương ứng Thường / Hiếm / Cực hiếm / Thần thoại, bơi uốn lượn tự nhiên. */
export function drawWaterFishShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  shadowTier: number,
  angleRad: number,
  time: number,
): void {
  // Chuẩn hóa 4 bậc kích cỡ rõ ràng: 1 Thường (0.72), 2-3 Hiếm (1.0), 4 Cực hiếm (1.32), 5-6 Thần thoại (1.72)
  const bucket = shadowTier >= 5 ? 4 : shadowTier >= 4 ? 3 : shadowTier >= 2 ? 2 : 1;
  const scale = bucket === 1 ? 0.72 : bucket === 2 ? 1.02 : bucket === 3 ? 1.34 : 1.72;
  const wag = Math.sin(time * (6.2 - bucket * 0.45)) * 0.22;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angleRad);
  ctx.scale(scale, scale);

  // Vây ngực hai bên uốn nhẹ
  ctx.fillStyle = bucket >= 4 ? 'rgba(12, 34, 62, 0.56)' : 'rgba(14, 38, 66, 0.36)';
  ctx.beginPath();
  ctx.ellipse(2, -8, 6, 3.2, -0.5 + wag * 0.4, 0, Math.PI * 2);
  ctx.ellipse(2, 8, 6, 3.2, 0.5 - wag * 0.4, 0, Math.PI * 2);
  ctx.fill();

  // Thân bóng mềm có độ cong tự nhiên
  ctx.beginPath();
  ctx.ellipse(0, 0, 19, 7.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Đuôi cá xòe uốn lượn theo sóng
  ctx.beginPath();
  ctx.moveTo(-15, 0);
  ctx.quadraticCurveTo(-22, -4 + wag * 12, -28, -8 + wag * 18);
  ctx.quadraticCurveTo(-24, wag * 10, -28, 8 + wag * 18);
  ctx.quadraticCurveTo(-22, 4 + wag * 12, -15, 0);
  ctx.closePath();
  ctx.fill();

  // Viền ánh sáng nhẹ cho Cực hiếm / Thần thoại
  if (bucket >= 3) {
    ctx.strokeStyle = bucket >= 4 ? 'rgba(56, 189, 248, 0.72)' : 'rgba(250, 204, 21, 0.58)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 10.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Vẽ Cần câu 2D gắn khớp neo bàn tay nhân vật Chibi (Z=13) hoặc vẽ độc lập trong Shop.
 * `(handX, handY)` là điểm nắm tay cầm; `dirX = 1` hướng sang phải, `-1` hướng sang trái.
 */
export function drawFishingRod(
  ctx: CanvasRenderingContext2D,
  rodOrId: FishingRodDef | string,
  handX: number,
  handY: number,
  opts: {
    dirX?: 1 | -1;
    bend?: number;
    scale?: number;
    time?: number;
    showLine?: boolean;
    /** Độ căng dây câu: 0 = dây chùng tự nhiên khi chờ, 1 = căng cong theo lực kéo cá. */
    lineTension?: number;
    bobberOffset?: { dx: number; dy: number };
  } = {},
): { tipX: number; tipY: number } {
  const rod = (typeof rodOrId === 'string' ? FISHING_ROD_BY_ID.get(rodOrId) : rodOrId) ?? FISHING_RODS[0];
  const dirX = opts.dirX ?? 1;
  const bend = opts.bend ?? 0.14;
  const scale = opts.scale ?? 1;
  const time = opts.time ?? 0;

  ctx.save();
  ctx.translate(handX, handY);
  ctx.scale(dirX * scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const len = 74 + rod.tier * 3;
  const ctrlX = len * 0.56;
  const ctrlY = -44 + bend * 26;
  const tipX = len;
  const tipY = -56 + bend * 52;

  // Hiệu ứng hào quang nhẹ cho Cần Thủy Tinh (5) / Titan (6) / Vân Rồng (7) / Kỳ Lân (8)
  if (rod.glowColor) {
    ctx.save();
    ctx.strokeStyle = rod.glowColor;
    ctx.globalAlpha = 0.42 + Math.sin(time * 5) * 0.14;
    ctx.lineWidth = rod.tier >= 7 ? 9 : 6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
    ctx.stroke();
    ctx.restore();
  }

  // Viền thân cần #3B2A2E
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6.2;
  ctx.beginPath();
  ctx.moveTo(-8, 6);
  ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
  ctx.stroke();

  // Thân cần chính
  ctx.strokeStyle = rod.colorMain;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-7, 5.2);
  ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
  ctx.stroke();

  // Tay cầm bọc nút bần / cao su thể thao
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7.4;
  ctx.beginPath();
  ctx.moveTo(-10, 7.5);
  ctx.lineTo(12, -8);
  ctx.stroke();
  ctx.strokeStyle = rod.colorAccent;
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(-9, 6.8);
  ctx.lineTo(11, -7.2);
  ctx.stroke();

  // Đốt tre (cấp 1) hoặc vân rồng vàng (cấp 7) hoặc tinh thể (cấp 8)
  ctx.fillStyle = rod.colorAccent;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  for (const t of [0.35, 0.62, 0.85]) {
    const px = (1 - t) * (1 - t) * 0 + 2 * (1 - t) * t * ctrlX + t * t * tipX;
    const py = (1 - t) * (1 - t) * 0 + 2 * (1 - t) * t * ctrlY + t * t * tipY;
    ctx.beginPath();
    ctx.arc(px, py, rod.tier >= 7 ? 2.6 : 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Guồng quay cước (reel) ngay trên tay cầm
  ctx.fillStyle = rod.tier >= 6 ? '#E2E8F0' : '#F6E7D4';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(14, -3, rod.tier >= 4 ? 5.6 : 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = rod.colorAccent;
  ctx.beginPath();
  ctx.arc(14, -3, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Dây câu Bézier (`quadraticCurveTo`) — tự chùng khi chờ và căng cong theo lực kéo cá!
  if (opts.showLine) {
    const bx = opts.bobberOffset ? opts.bobberOffset.dx : tipX + 12;
    const by = opts.bobberOffset ? opts.bobberOffset.dy : 22;
    const tension = Math.max(0, Math.min(1, opts.lineTension ?? 0));
    const midX = (tipX + bx) * 0.5;
    const midY = (tipY + by) * 0.5;
    const sag = (1 - tension) * 26 + Math.sin(time * (tension > 0.5 ? 24 : 3)) * (tension > 0.5 ? 2.5 : 3.2);
    const ctrlLineX = midX + (tension > 0.5 ? (bx - tipX) * 0.08 : 0);
    const ctrlLineY = midY + sag - tension * 12;

    ctx.strokeStyle = rod.tier >= 7 ? '#FDE047' : tension > 0.5 ? '#FFFBEB' : 'rgba(255,255,255,0.9)';
    ctx.lineWidth = tension > 0.5 ? 1.9 : 1.5;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.quadraticCurveTo(ctrlLineX, ctrlLineY, bx, by);
    ctx.stroke();

    // 2 vòng gợn sóng lan tỏa mượt quanh phao
    const ripple1 = 8 + ((time * 12) % 14);
    const ripple2 = 8 + ((time * 12 + 7) % 14);
    for (const r of [ripple1, ripple2]) {
      const a = Math.max(0, 1 - (r - 8) / 14) * 0.72;
      ctx.strokeStyle = `rgba(255,255,255,${a.toFixed(2)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(bx, by + 3, r, r * 0.36, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Phao câu tròn đỏ-trắng cel-shading
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(bx, by, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F43F5E';
    ctx.beginPath();
    ctx.arc(bx, by, 5.5, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
  return {
    tipX: handX + dirX * tipX * scale,
    tipY: handY + tipY * scale,
  };
}

/**
 * Vẽ mặt tiền **Tiệm Cá (`渔具鱼市`)** 2D đặt ngay trong khu câu (Sông · Hồ Tây · Biển).
 * Gồm: mái ngói xanh sóng nước, bảng hiệu Hán tự `渔具鱼市`, rèm vải `波浪`,
 * giá treo 3 cây cần bên trái, chậu cá gỗ + cân đồng bên phải, đèn lồng ấm.
 */
export function drawFishShopStall(
  ctx: CanvasRenderingContext2D,
  cx: number,
  groundY: number,
  night: boolean,
  time = 0,
  labelVi = 'Tiệm Cá',
): void {
  // Ưu tiên sprite `.webp` chuẩn V4 (`world/buildings/city_tiem_ca_ho_tay.webp`) nếu đã có file
  if (drawCityBuildingSpriteIfAvailable(ctx, 'city_tiem_ca_ho_tay', cx, groundY + 6, 178, night)) {
    ctx.save();
    ctx.translate(cx, groundY);
    ctx.fillStyle = '#10B981';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-58, -196, 116, 22, 11);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 11.5px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelVi, 0, -185);
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.translate(cx, groundY);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Bóng nền đất phẳng
  ctx.fillStyle = 'rgba(59, 42, 46, 0.16)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 108, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Sàn gỗ bậc thềm
  ctx.fillStyle = '#C8925A';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(-96, -12, 192, 14, 4);
  ctx.fill();
  ctx.stroke();

  // Khung nhà gỗ & tường kem ấm
  ctx.fillStyle = '#FFF7EA';
  ctx.beginPath();
  ctx.roundRect(-84, -96, 168, 86, 6);
  ctx.fill();
  ctx.stroke();

  // Cửa sổ trưng bày bên trong quầy
  ctx.fillStyle = night ? '#FFE7A3' : '#DFF3FA';
  ctx.beginPath();
  ctx.roundRect(-64, -84, 128, 42, 4);
  ctx.fill();
  ctx.stroke();

  // Hình bóng cá treo / tranh cá trong tiệm
  drawFishIllustration(ctx, 'rv_30', 0, -64, 0.34, time);

  // Rèm vải xanh sóng nước (noren) phía trên cửa sổ
  for (let i = 0; i < 4; i++) {
    const rx = -62 + i * 32;
    ctx.fillStyle = i % 2 === 0 ? '#1C7FA6' : '#2596BE';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(rx, -84, 28, 16, [0, 0, 6, 6]);
    ctx.fill();
    ctx.stroke();
  }

  // Quầy gỗ bán cá phía trước (2 tông cel-shading)
  ctx.fillStyle = '#A6693B';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(-78, -42, 156, 32, 4);
  ctx.fill();
  ctx.stroke();

  // Mặt bàn quầy sáng hơn
  ctx.fillStyle = '#E5B27A';
  ctx.beginPath();
  ctx.roundRect(-82, -46, 164, 9, 4);
  ctx.fill();
  ctx.stroke();

  // Nẹp gỗ sọc dọc mặt quầy
  ctx.strokeStyle = 'rgba(59, 42, 46, 0.32)';
  ctx.lineWidth = 1.8;
  for (let sx = -58; sx <= 58; sx += 24) {
    ctx.beginPath();
    ctx.moveTo(sx, -37);
    ctx.lineTo(sx, -11);
    ctx.stroke();
  }

  // Trái: Giá gỗ dựng 3 cây cần câu mẫu (Tre, Biển, Vân Rồng)
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.fillStyle = '#7D4E2D';
  ctx.beginPath();
  ctx.roundRect(-94, -36, 20, 26, 3);
  ctx.fill();
  ctx.stroke();
  for (const [rx, col] of [
    [-90, '#97B85B'],
    [-84, '#1E88E5'],
    [-78, '#D93B48'],
  ] as const) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(rx, -14);
    ctx.lineTo(rx - 4, -74);
    ctx.stroke();
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(rx, -14);
    ctx.lineTo(rx - 4, -74);
    ctx.stroke();
  }

  // Phải: Chậu gỗ tròn đựng cá tươi đang bơi + cân đồng trên quầy
  ctx.fillStyle = '#B87A46';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(56, -34, 40, 24, [4, 4, 10, 10]);
  ctx.fill();
  ctx.stroke();
  // Mặt nước xanh trong chậu
  ctx.fillStyle = '#58C4E8';
  ctx.beginPath();
  ctx.ellipse(76, -33, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Con cá nhỏ lấp ló trong chậu
  drawFishIllustration(ctx, 'rv_09', 76, -35, 0.22, time + 1);

  // Cân đồng mini đặt trên quầy
  ctx.fillStyle = '#F5B82E';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(22, -54, 18, 8, 3);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(31, -54);
  ctx.lineTo(31, -63);
  ctx.moveTo(23, -61);
  ctx.lineTo(39, -61);
  ctx.stroke();

  // Mái ngói cong 2 tông xanh biển đặc trưng Tiệm Cá
  ctx.fillStyle = '#186E8C';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-104, -92);
  ctx.quadraticCurveTo(-96, -124, -70, -128);
  ctx.lineTo(70, -128);
  ctx.quadraticCurveTo(96, -124, 104, -92);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sọc ngói đều
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2;
  for (let gx = -76; gx <= 76; gx += 19) {
    ctx.beginPath();
    ctx.moveTo(gx, -126);
    ctx.lineTo(gx * 1.16, -94);
    ctx.stroke();
  }

  // Nóc mái vàng gỗ
  ctx.fillStyle = '#F5C451';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-72, -134, 144, 8, 4);
  ctx.fill();
  ctx.stroke();

  // Biển hiệu gỗ treo giữa mái: TIỆM CÁ (B1: 100% tiếng Việt ngoài 2 khu phép)
  ctx.fillStyle = '#4A2E20';
  ctx.strokeStyle = '#F5C451';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-52, -118, 104, 24, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFE7A3';
  ctx.font = '800 13px "Baloo 2", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TIỆM CÁ', 0, -106);

  // 2 đèn lồng đỏ treo 2 góc mái (phát sáng ấm vào ban đêm)
  for (const lx of [-88, 88]) {
    const sway = Math.sin(time * 2.4 + lx) * 1.6;
    if (night) {
      ctx.fillStyle = 'rgba(255, 196, 80, 0.28)';
      ctx.beginPath();
      ctx.arc(lx + sway, -76, 18, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#EE4B6A';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(lx + sway, -78, 8, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F5C451';
    ctx.fillRect(lx + sway - 4, -89, 8, 3);
    ctx.fillRect(lx + sway - 4, -69, 8, 3);
  }

  // Thẻ tên tiếng Việt gọn phía trên nóc (không dùng emoji hệ thống)
  ctx.fillStyle = '#10B981';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(-56, -158, 112, 20, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 11px "Segoe UI", Arial, sans-serif';
  ctx.fillText(labelVi, 0, -148);

  ctx.restore();
}

/**
 * Vẽ Bảng Mẫu Duyệt Mỹ Thuật Đợt 3 (960×540) gồm 3 hạng mục chính:
 * (1) Mẫu Cá 2D (Cá Chép · Koi Vàng · Thần Thoại 鲲)
 * (2) Mẫu Tiệm Cá 2D (`渔具鱼市`)
 * (3) Mẫu Cần Câu xếp chồng thật lên nhân vật Chibi (Z=13 — kiểm fit chuẩn quy-chuan-asset-2d-yubao)
 */
export function renderFishingPrototypeSheet(canvas: HTMLCanvasElement, time = 0): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Nền giấy kem ấm phẳng
  ctx.fillStyle = '#FFFBF3';
  ctx.fillRect(0, 0, w, h);

  // Tiêu đề trên cùng
  ctx.fillStyle = '#1F1B2E';
  ctx.font = '800 20px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('MẪU DUYỆT MỸ THUẬT 2D · CÂU CÁ HÁN TỰ (Chuẩn #3B2A2E · Cel-Shading 2 tông)', 24, 28);

  const drawPanel = (x: number, y: number, pw: number, ph: number, title: string, bg: string) => {
    ctx.save();
    ctx.fillStyle = bg;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(x, y, pw, ph, 16);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = '800 14px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(title, x + 14, y + 22);
    ctx.restore();
  };

  // 1. Khung Mẫu Cá (trên trái)
  drawPanel(20, 52, 540, 232, '1. MẪU CÁ 2D (Thường · Siêu hiếm · Thần Thoại 鲲)', '#EAF6FC');
  const fishSamples: { id: string; x: number; label: string; sub1: string; sub2: string }[] = [
    { id: 'rv_09', x: 108, label: '鲤鱼 · lǐyú', sub1: 'Cá chép · Thường', sub2: '9 Xu' },
    { id: 'rv_30', x: 288, label: '黄金锦鲤 · huángjīn jǐnlǐ', sub1: 'Koi Vàng · Siêu hiếm', sub2: '1.500 Xu + 3 Ngọc Khóa' },
    { id: 'se_51', x: 468, label: '鲲 · kūn', sub1: 'Cá Côn · Thần Thoại', sub2: '3.456 Xu + 50 Ngọc Khóa' },
  ];
  for (const s of fishSamples) {
    drawFishIllustration(ctx, s.id, s.x, 146, 1.04, time);
    ctx.fillStyle = '#1F1B2E';
    ctx.font = '800 12px "Noto Sans SC", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(s.label, s.x, 212);
    ctx.fillStyle = '#57534E';
    ctx.font = '600 10.5px "Segoe UI", Arial, sans-serif';
    ctx.fillText(s.sub1, s.x, 228);
    ctx.fillStyle = '#0D826C';
    ctx.font = '700 10.5px "Segoe UI", Arial, sans-serif';
    ctx.fillText(s.sub2, s.x, 243);
  }
  // Bóng cá dưới nước minh họa (nằm gọn trong thanh nước)
  ctx.fillStyle = '#6DC3E8';
  ctx.beginPath();
  ctx.roundRect(38, 256, 504, 20, 10);
  ctx.fill();
  drawWaterFishShadow(ctx, 120, 266, 1, 0, time);
  drawWaterFishShadow(ctx, 288, 266, 3, 0, time);
  drawWaterFishShadow(ctx, 444, 266, 5, 0, time);

  // 2. Khung Mẫu Tiệm Cá (phải)
  drawPanel(580, 52, 360, 468, '2. MẪU TIỆM CÁ (渔具鱼市 · Ngày & Đêm)', '#F3FAF6');
  // Bản ban ngày
  ctx.fillStyle = '#D9F1FC';
  ctx.beginPath();
  ctx.roundRect(600, 88, 320, 196, 12);
  ctx.fill();
  ctx.fillStyle = '#D5C7AE';
  ctx.fillRect(600, 254, 320, 30);
  drawFishShopStall(ctx, 760, 264, false, time, 'Tiệm Cá Hồ Tây');
  // Bản ban đêm
  ctx.fillStyle = '#20284A';
  ctx.beginPath();
  ctx.roundRect(600, 300, 320, 200, 12);
  ctx.fill();
  ctx.fillStyle = '#38364F';
  ctx.fillRect(600, 470, 320, 30);
  drawFishShopStall(ctx, 760, 480, true, time, 'Tiệm Cá Đêm');

  // 3. Khung Mẫu Cần Câu xếp chồng thật lên nhân vật Chibi (dưới trái)
  drawPanel(20, 300, 540, 220, '3. MẪU CẦN CÂU GẮN KHỚP TAY CHIBI (Z=13 · Kiểm fit)', '#FFF6EB');
  // Mặt nước mẫu bên phải từng nhân vật
  ctx.fillStyle = '#73CBEB';
  ctx.beginPath();
  ctx.roundRect(145, 468, 125, 32, 10);
  ctx.roundRect(410, 468, 132, 32, 10);
  ctx.fill();

  // Nhân vật 1 (Nữ) cầm Cần Tre cấp 1
  ctx.save();
  drawChibiCharacter(ctx, { ...DEFAULT_FEMALE_AVATAR, prop: 'none', rightProp: 'none' }, 108, 482, {
    dir: 'right',
    pose: 'walk',
    walking: false,
    time,
    scale: 1.05,
  });
  drawFishingRod(ctx, 'rod_1', 124, 444, {
    dirX: 1,
    bend: 0.14,
    scale: 1.0,
    time,
    showLine: true,
    bobberOffset: { dx: 92, dy: 38 },
  });
  ctx.restore();
  ctx.fillStyle = '#1F1B2E';
  ctx.font = '800 12px "Noto Sans SC", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Cần Tre (竹竿 · Cấp 1)', 152, 509);

  // Nhân vật 2 (Nam) cầm Cần Vân Rồng cấp 7
  ctx.save();
  drawChibiCharacter(ctx, { ...DEFAULT_MALE_AVATAR, prop: 'none', rightProp: 'none' }, 370, 482, {
    dir: 'right',
    pose: 'walk',
    walking: false,
    time,
    scale: 1.05,
  });
  drawFishingRod(ctx, 'rod_7', 386, 444, {
    dirX: 1,
    bend: 0.24,
    scale: 1.0,
    time,
    showLine: true,
    bobberOffset: { dx: 102, dy: 38 },
  });
  ctx.restore();
  ctx.fillStyle = '#1F1B2E';
  ctx.font = '800 12px "Noto Sans SC", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Cần Vân Rồng (龙纹竿 · Cấp 7)', 420, 509);
}
