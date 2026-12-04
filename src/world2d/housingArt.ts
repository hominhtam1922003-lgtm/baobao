/**
 * Đồ họa 2D Anime-Chibi cho PHẦN C — NHÀ RIÊNG & NỘI THẤT:
 * - Mặt tiền 10 loại nhà mới (nhỏ -> siêu to, chuẩn viền mực #3B2A2E, tô bóng 2 tông phẳng).
 * - Sơ đồ mặt bằng kiến trúc theo tầng (1–3 tầng) cho Tiệm Địa Ốc.
 * - Sprite nội thất 2.5D Top-Down cho toàn bộ danh mục (hỗ trợ xoay 4 hướng & cá bơi sống trong bể cá!).
 */

import { drawFishIllustration } from './fishingArt';
import { FISH_BY_ID } from './fishingCatalog';
import { drawHouseSpriteIfAvailable } from './assetLoader';
import {
  normalizeHouseId,
  WORLD_HOUSE_BY_ID,
  type FurnitureCatalogItem,
  type HouseStyleId,
  type WorldHouseSpec,
} from './housingCatalog';

const INK = '#352832';

/** Vẽ mặt tiền 10 loại nhà mới (dùng cho Hồ Tây Hồ, Tiệm Địa Ốc và Nhà Của Tôi). */
export function drawHouseFacade2D(
  ctx: CanvasRenderingContext2D,
  houseId: HouseStyleId | string | undefined,
  w: number,
  h: number,
  night: boolean,
  includeDoor = false,
): void {
  const id = normalizeHouseId(houseId);
  const spec = WORLD_HOUSE_BY_ID.get(id)!;

  // Ưu tiên sprite .webp/.png chuẩn V4 trong `public/world/buildings/nha_*.webp` (khóa đáy ngang phẳng)
  if (drawHouseSpriteIfAvailable(ctx, id, w, h, night)) {
    return;
  }

  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.lineJoin = 'round';

  // Mặt hông 2.5D tạo độ dày công trình
  ctx.fillStyle = night ? '#332C47' : '#D4C3AE';
  ctx.beginPath();
  ctx.roundRect(w / 2 - 4, -h + 10, 16, h - 10, [0, 8, 4, 0]);
  ctx.fill();
  ctx.stroke();

  // Tường mặt tiền chính
  ctx.fillStyle = spec.wallColor;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h, w, h, [12, 12, 4, 4]);
  ctx.fill();
  ctx.stroke();

  // Chân đế đá/gỗ
  ctx.fillStyle = night ? '#3B344E' : '#B7A99A';
  ctx.fillRect(-w / 2 + 2, -16, w - 4, 15);
  ctx.strokeRect(-w / 2 + 2, -16, w - 4, 15);

  // Vẽ đặc trưng riêng từng ngôi nhà trong 10 mẫu
  switch (id) {
    case 'leu_tranh_nho': {
      // Cột gỗ mộc + vách đan nứa nhẹ
      ctx.fillStyle = spec.timberColor;
      ctx.fillRect(-w / 2 + 8, -h + 10, 10, h - 24);
      ctx.fillRect(w / 2 - 18, -h + 10, 10, h - 24);
      ctx.strokeStyle = 'rgba(124, 81, 52, 0.24)';
      ctx.lineWidth = 1.2;
      for (let y = -h + 38; y < -24; y += 16) {
        ctx.beginPath();
        ctx.moveTo(-w / 2 + 20, y);
        ctx.lineTo(w / 2 - 20, y);
        ctx.stroke();
      }
      // Mái tranh vàng rơm nhiều lớp có tua
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.fillStyle = spec.roofMain;
      ctx.beginPath();
      ctx.moveTo(-w / 2 - 20, -h + 26);
      ctx.quadraticCurveTo(0, -h - 46, w / 2 + 20, -h + 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = spec.roofDark;
      for (let rx = -w / 2 - 12; rx < w / 2 + 6; rx += 22) {
        ctx.beginPath();
        ctx.moveTo(rx, -h + 20);
        ctx.lineTo(rx + 10, -h + 34);
        ctx.lineTo(rx + 20, -h + 20);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      // Cửa sổ gỗ nhỏ & đèn dầu treo hiên
      drawWindowBox(ctx, -w / 2 + 28, -90, 44, 42, night, '#C5873B');
      drawWindowBox(ctx, w / 2 - 72, -90, 44, 42, night, '#C5873B');
      drawPorchLantern(ctx, -w / 2 + 12, -h + 44, '#FFD046', night);
      break;
    }

    case 'nha_go_ven_ho': {
      // Vách gỗ thông ngang ấm áp
      ctx.strokeStyle = 'rgba(109, 67, 41, 0.35)';
      ctx.lineWidth = 1.4;
      for (let y = -h + 24; y < -18; y += 14) {
        ctx.beginPath();
        ctx.moveTo(-w / 2 + 4, y);
        ctx.lineTo(w / 2 - 4, y);
        ctx.stroke();
      }
      // Ống khói đá bên phải
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.fillStyle = '#9CA3AF';
      ctx.fillRect(w * 0.24, -h - 46, 26, 48);
      ctx.strokeRect(w * 0.24, -h - 46, 26, 48);
      // Mái dốc gỗ thông 2 tông
      ctx.fillStyle = spec.roofMain;
      ctx.beginPath();
      ctx.moveTo(-w / 2 - 18, -h + 18);
      ctx.lineTo(0, -h - 44);
      ctx.lineTo(w / 2 + 18, -h + 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = spec.roofDark;
      ctx.beginPath();
      ctx.moveTo(-w / 2 - 18, -h + 18);
      ctx.lineTo(w / 2 + 18, -h + 18);
      ctx.lineTo(w / 2 + 10, -h + 6);
      ctx.lineTo(-w / 2 - 10, -h + 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Cửa sổ kính tròn trên gác mái + 2 cửa sổ dưới
      ctx.fillStyle = night ? '#FFE58F' : '#CBEFFF';
      ctx.beginPath();
      ctx.arc(0, -h - 8, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawWindowBox(ctx, -w / 2 + 24, -96, 52, 48, night, '#15B89A');
      drawWindowBox(ctx, w / 2 - 76, -96, 52, 48, night, '#15B89A');
      break;
    }

    case 'nha_pho_2_tang': {
      // Mái ngói xanh 2 tầng + phân tầng rõ ràng
      drawGableRoof(ctx, w, h, spec.roofMain, spec.roofDark);
      // Dải phân tầng 1-2 + ban công tầng 2
      ctx.fillStyle = '#E6DED3';
      ctx.fillRect(-w / 2 - 4, -h * 0.48, w + 8, 10);
      ctx.strokeRect(-w / 2 - 4, -h * 0.48, w + 8, 10);
      drawBalconyRailing(ctx, -w * 0.34, -h * 0.48, w * 0.68, 22, '#4A5568');
      // 3 cửa sổ tầng 2 + 2 cửa sổ tầng 1
      drawWindowBox(ctx, -w * 0.36, -h + 30, 44, 46, night, '#2B8CC4');
      drawWindowBox(ctx, -22, -h + 30, 44, 46, night, '#2B8CC4');
      drawWindowBox(ctx, w * 0.36 - 44, -h + 30, 44, 46, night, '#2B8CC4');
      drawWindowBox(ctx, -w / 2 + 22, -84, 52, 46, night, '#2B8CC4');
      drawWindowBox(ctx, w / 2 - 74, -84, 52, 46, night, '#2B8CC4');
      // Cục nóng máy lạnh gắn tường (thể hiện hạ tầng Máy lạnh ×2)
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(w / 2 - 22, -h + 44, 18, 14);
      ctx.strokeRect(w / 2 - 22, -h + 44, 18, 14);
      break;
    }

    case 'biet_thu_vuon': {
      drawCurvedVillaRoof(ctx, w, h, spec.roofMain, spec.roofDark, '#FFD046');
      // Cột vòm sân vườn & hoa lá leo
      drawBalconyRailing(ctx, -w * 0.4, -h * 0.47, w * 0.8, 22, '#1E8E75');
      drawWindowBox(ctx, -w * 0.36, -h + 32, 48, 48, night, '#15B89A', true);
      drawWindowBox(ctx, -24, -h + 32, 48, 48, night, '#15B89A', true);
      drawWindowBox(ctx, w * 0.36 - 48, -h + 32, 48, 48, night, '#15B89A', true);
      drawWindowBox(ctx, -w / 2 + 22, -84, 54, 48, night, '#15B89A');
      drawWindowBox(ctx, w / 2 - 76, -84, 54, 48, night, '#15B89A');
      // Bụi hoa sân vườn 2 bên chân nhà
      drawGardenBush(ctx, -w / 2 - 8, -10, '#22C55E', '#F472B6');
      drawGardenBush(ctx, w / 2 + 8, -10, '#16A34A', '#FBBF24');
      break;
    }

    case 'can_ho_cao_cap': {
      // Mái phẳng kiến trúc hiện đại + kính toàn cảnh rộng
      ctx.fillStyle = spec.roofMain;
      ctx.beginPath();
      ctx.roundRect(-w / 2 - 12, -h - 14, w + 24, 24, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#3B82F6';
      ctx.fillRect(-w / 2 - 6, -h + 8, w + 12, 4);
      // Kính mặt tiền lớn hiện đại
      ctx.fillStyle = night ? '#FFE599' : '#CBEFFF';
      ctx.beginPath();
      ctx.roundRect(-w / 2 + 20, -h + 26, w - 40, 68, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      ctx.fillRect(-w / 2 + 34, -h + 28, 18, 64);
      ctx.fillRect(-w / 2 + 60, -h + 28, 8, 64);
      drawWindowBox(ctx, -w / 2 + 22, -86, 56, 48, night, '#3B82F6');
      drawWindowBox(ctx, w / 2 - 78, -86, 56, 48, night, '#3B82F6');
      break;
    }

    case 'penthouse_ho_tay': {
      // Penthouse 2 tầng mái kính + hiên ngắm hồ trên cao
      ctx.fillStyle = spec.roofDark;
      ctx.beginPath();
      ctx.roundRect(-w / 2 - 14, -h - 24, w + 28, 28, 6);
      ctx.fill();
      ctx.stroke();
      // Đèn viền LED vàng sang trọng
      ctx.fillStyle = '#FFD046';
      ctx.fillRect(-w / 2 - 10, -h + 2, w + 20, 4);
      // Tầng 2 kính view hồ siêu rộng
      ctx.fillStyle = night ? '#FFE8A3' : '#BBE7FF';
      ctx.beginPath();
      ctx.roundRect(-w / 2 + 16, -h + 20, w - 32, 74, 10);
      ctx.fill();
      ctx.stroke();
      // Lan can kính trong suốt
      ctx.fillStyle = 'rgba(56, 189, 248, 0.32)';
      ctx.fillRect(-w / 2 + 12, -h + 76, w - 24, 22);
      ctx.strokeRect(-w / 2 + 12, -h + 76, w - 24, 22);
      drawWindowBox(ctx, -w / 2 + 20, -84, 58, 48, night, '#0EA5E9');
      drawWindowBox(ctx, w / 2 - 78, -84, 58, 48, night, '#0EA5E9');
      break;
    }

    case 'biet_thu_bien': {
      // Biệt thự Địa Trung Hải mái vòm xanh biển + ban công + hồ bơi mini phía trước!
      drawGableRoof(ctx, w, h, spec.roofMain, spec.roofDark);
      drawBalconyRailing(ctx, -w * 0.4, -h * 0.46, w * 0.8, 22, '#0284C7');
      drawWindowBox(ctx, -w * 0.36, -h + 28, 48, 48, night, '#38BDF8', true);
      drawWindowBox(ctx, -24, -h + 28, 48, 48, night, '#38BDF8', true);
      drawWindowBox(ctx, w * 0.36 - 48, -h + 28, 48, 48, night, '#38BDF8', true);
      drawWindowBox(ctx, -w / 2 + 22, -84, 54, 48, night, '#0EA5E9');
      drawWindowBox(ctx, w / 2 - 76, -84, 54, 48, night, '#0EA5E9');
      // Hồ bơi mini ánh ngọc lam ở bên phải hiên
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.roundRect(w * 0.2, -12, w * 0.34, 12, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect(w * 0.24, -9, w * 0.16, 3);
      break;
    }

    case 'lau_dai_ngoc': {
      // Lâu Đài Ngọc 3 tầng siêu to: 2 tháp bên + 1 tháp trung tâm chóp vàng!
      const towers = [
        { tx: -w * 0.38, tw: 48, th: 58, spire: 48 },
        { tx: 0, tw: 62, th: 72, spire: 58 },
        { tx: w * 0.38, tw: 48, th: 58, spire: 48 },
      ];
      for (const t of towers) {
        ctx.fillStyle = '#F5EEFF';
        ctx.fillRect(t.tx - t.tw / 2, -h - t.th, t.tw, t.th + 10);
        ctx.strokeRect(t.tx - t.tw / 2, -h - t.th, t.tw, t.th + 10);
        ctx.fillStyle = spec.roofMain;
        ctx.beginPath();
        ctx.moveTo(t.tx - t.tw / 2 - 8, -h - t.th + 2);
        ctx.lineTo(t.tx, -h - t.th - t.spire);
        ctx.lineTo(t.tx + t.tw / 2 + 8, -h - t.th + 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Cờ đuôi nheo vàng trên đỉnh tháp
        ctx.fillStyle = '#FFD046';
        ctx.beginPath();
        ctx.moveTo(t.tx, -h - t.th - t.spire);
        ctx.lineTo(t.tx + 16, -h - t.th - t.spire + 6);
        ctx.lineTo(t.tx, -h - t.th - t.spire + 12);
        ctx.closePath();
        ctx.fill();
      }
      // Tường răng cưa lâu đài
      ctx.fillStyle = spec.roofDark;
      ctx.fillRect(-w / 2 - 4, -h - 8, w + 8, 16);
      ctx.strokeRect(-w / 2 - 4, -h - 8, w + 8, 16);
      // Cửa sổ vòm tầng 2 & tầng 1
      drawWindowBox(ctx, -w * 0.36, -h + 28, 44, 48, night, '#FFD046', true);
      drawWindowBox(ctx, -22, -h + 28, 44, 48, night, '#FFD046', true);
      drawWindowBox(ctx, w * 0.36 - 44, -h + 28, 44, 48, night, '#FFD046', true);
      drawWindowBox(ctx, -w / 2 + 22, -84, 52, 48, night, '#A78BFA', true);
      drawWindowBox(ctx, w / 2 - 74, -84, 52, 48, night, '#A78BFA', true);
      break;
    }

    case 'nha_banh_gung': {
      // Mái bánh gừng phủ kem trắng nhỏ giọt + kẹo gậy Giáng Sinh!
      drawGableRoof(ctx, w, h, spec.roofMain, spec.roofDark);
      // Viền kem trắng lượn sóng trên mái
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(-w / 2 - 16, -h + 16);
      for (let ix = -w / 2 - 12; ix <= w / 2 + 12; ix += 24) {
        ctx.quadraticCurveTo(ix + 12, -h + 32, ix + 24, -h + 16);
      }
      ctx.lineTo(w / 2 + 16, -h + 6);
      ctx.lineTo(-w / 2 - 16, -h + 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Kẹo tròn nhiều màu dọc mái
      const gumColors = ['#EF4444', '#22C55E', '#FACC15', '#38BDF8', '#EC4899'];
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = gumColors[i];
        ctx.beginPath();
        ctx.arc(-w * 0.36 + i * (w * 0.18), -h + 14, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // 2 cột kẹo gậy sọc đỏ trắng
      for (const cx of [-w / 2 + 10, w / 2 - 20]) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(cx, -h + 26, 10, h - 42);
        ctx.fillStyle = '#EE5270';
        for (let sy = -h + 32; sy < -22; sy += 16) {
          ctx.fillRect(cx, sy, 10, 7);
        }
        ctx.strokeRect(cx, -h + 26, 10, h - 42);
      }
      drawWindowBox(ctx, -w / 2 + 30, -96, 48, 48, night, '#FFFFFF');
      drawWindowBox(ctx, w / 2 - 78, -96, 48, 48, night, '#FFFFFF');
      break;
    }

    case 'lau_den_long': {
      // Lầu Đèn Lồng 2 tầng đón Tết: mái đao cong đỏ vàng + đèn lồng rực rỡ
      drawCurvedVillaRoof(ctx, w, h, spec.roofMain, spec.roofDark, '#FFD046');
      ctx.fillStyle = '#FFF5E8';
      ctx.fillRect(-w * 0.28, -h - 46, w * 0.56, 26);
      ctx.strokeRect(-w * 0.28, -h - 46, w * 0.56, 26);
      drawCurvedVillaRoof(ctx, w * 0.62, h + 46, '#D93B48', '#8F1C30', '#FFD046');
      drawWindowBox(ctx, -w * 0.34, -h + 30, 46, 46, night, '#F5B82E');
      drawWindowBox(ctx, w * 0.34 - 46, -h + 30, 46, 46, night, '#F5B82E');
      drawWindowBox(ctx, -w / 2 + 22, -84, 52, 46, night, '#C93048');
      drawWindowBox(ctx, w / 2 - 74, -84, 52, 46, night, '#C93048');
      // 4 đèn lồng đỏ treo 2 tầng phát sáng
      drawPorchLantern(ctx, -w / 2 - 6, -h + 24, '#EF4444', night);
      drawPorchLantern(ctx, w / 2 + 6, -h + 24, '#EF4444', night);
      drawPorchLantern(ctx, -w * 0.32, -h - 24, '#F5B82E', night);
      drawPorchLantern(ctx, w * 0.32, -h - 24, '#F5B82E', night);
      break;
    }
  }

  // Cửa ra vào (khi xem trước trong Tiệm Địa Ốc / Nhà Của Tôi)
  if (includeDoor) {
    ctx.fillStyle = '#5E3F33';
    ctx.beginPath();
    ctx.roundRect(-30, -68, 60, 68, [26, 26, 0, 0]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFD046';
    ctx.beginPath();
    ctx.arc(-6, -28, 2.8, 0, Math.PI * 2);
    ctx.arc(6, -28, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bảng tên tiếng Việt rõ nét ở đỉnh hiên (theo luật Phần A — phố dân cư dùng tiếng Việt)
  const signW = Math.min(w - 28, Math.max(118, spec.nameVi.length * 7.6 + 22));
  ctx.fillStyle = night ? '#1F1A30' : '#FFFDF7';
  ctx.strokeStyle = spec.accentColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-signW / 2, -h + 8, signW, 22, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = night ? '#FFF5D6' : '#2C2233';
  ctx.font = '800 11.5px "Be Vietnam Pro", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(spec.nameVi, 0, -h + 19.5);

  ctx.restore();
}

function drawWindowBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  night: boolean,
  trim: string,
  arched = false,
) {
  ctx.save();
  ctx.fillStyle = night ? '#FFE599' : '#CBEFFF';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, arched ? [w / 2, w / 2, 4, 4] : 6);
  ctx.fill();
  ctx.stroke();
  // Song cửa chữ thập
  ctx.strokeStyle = trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y + 2);
  ctx.lineTo(x + w / 2, y + h - 2);
  ctx.moveTo(x + 2, y + h / 2);
  ctx.lineTo(x + w - 2, y + h / 2);
  ctx.stroke();
  ctx.restore();
}

function drawGableRoof(ctx: CanvasRenderingContext2D, w: number, h: number, main: string, dark: string) {
  ctx.fillStyle = main;
  ctx.beginPath();
  ctx.moveTo(-w / 2 - 18, -h + 16);
  ctx.lineTo(-w * 0.38, -h - 32);
  ctx.lineTo(w * 0.38, -h - 32);
  ctx.lineTo(w / 2 + 18, -h + 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = dark;
  ctx.fillRect(-w / 2 - 16, -h + 8, w + 32, 10);
  ctx.strokeRect(-w / 2 - 16, -h + 8, w + 32, 10);
}

function drawCurvedVillaRoof(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  main: string,
  dark: string,
  ridge: string,
) {
  ctx.fillStyle = main;
  ctx.beginPath();
  ctx.moveTo(-w / 2 - 22, -h + 14);
  ctx.quadraticCurveTo(-w * 0.32, -h - 24, -w * 0.24, -h - 34);
  ctx.lineTo(w * 0.24, -h - 34);
  ctx.quadraticCurveTo(w * 0.32, -h - 24, w / 2 + 22, -h + 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = dark;
  ctx.fillRect(-w / 2 - 18, -h + 8, w + 36, 9);
  ctx.strokeRect(-w / 2 - 18, -h + 8, w + 36, 9);
  ctx.fillStyle = ridge;
  ctx.fillRect(-w * 0.26, -h - 38, w * 0.52, 6);
  ctx.strokeRect(-w * 0.26, -h - 38, w * 0.52, 6);
}

function drawBalconyRailing(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y - h, w, h);
  for (let bx = x + 12; bx < x + w; bx += 14) {
    ctx.beginPath();
    ctx.moveTo(bx, y - h);
    ctx.lineTo(bx, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPorchLantern(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, night: boolean) {
  ctx.save();
  if (night) {
    const g = ctx.createRadialGradient(x, y, 2, x, y, 24);
    g.addColorStop(0, 'rgba(255, 224, 130, 0.7)');
    g.addColorStop(1, 'rgba(255, 224, 130, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, 24, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = color;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(x, y, 7, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawGardenBush(ctx: CanvasRenderingContext2D, x: number, y: number, leaf: string, flower: string) {
  ctx.save();
  ctx.fillStyle = leaf;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(x - 8, y, 11, 0, Math.PI * 2);
  ctx.arc(x + 8, y, 10, 0, Math.PI * 2);
  ctx.arc(x, y - 6, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = flower;
  for (const [fx, fy] of [[-5, -7], [5, -4], [0, 1]]) {
    ctx.beginPath();
    ctx.arc(x + fx, y + fy, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Vẽ sơ đồ mặt bằng kiến trúc (1–3 tầng) trong Tiệm Địa Ốc để người chơi xem trước khi mua. */
export function drawHouseFloorplanPreview(
  ctx: CanvasRenderingContext2D,
  spec: WorldHouseSpec,
  width: number,
  height: number,
): void {
  ctx.save();
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#F4F7FB';
  ctx.beginPath();
  ctx.roundRect(0, 0, width, height, 12);
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Lưới bản vẽ kiến trúc mờ
  ctx.strokeStyle = 'rgba(59, 130, 246, 0.08)';
  ctx.lineWidth = 1;
  for (let gx = 16; gx < width; gx += 16) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, height);
    ctx.stroke();
  }
  for (let gy = 16; gy < height; gy += 16) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
    ctx.stroke();
  }

  const floors = spec.infra.floors;
  const pad = 10;
  const bandH = (height - pad * 2 - (floors - 1) * 6) / floors;

  for (let f = floors; f >= 1; f--) {
    const idx = floors - f;
    const by = pad + idx * (bandH + 6);
    const roomsOnFloor = spec.rooms.filter((r) => r.floor === f);

    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.roundRect(pad, by, 34, bandH, 6);
    ctx.fill();
    ctx.fillStyle = '#334155';
    ctx.font = '800 10px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`T${f}`, pad + 17, by + bandH / 2);

    const startX = pad + 40;
    const availW = width - startX - pad;
    const roomW = (availW - Math.max(0, roomsOnFloor.length - 1) * 6) / Math.max(1, roomsOnFloor.length);

    roomsOnFloor.forEach((r, rIdx) => {
      const rx = startX + rIdx * (roomW + 6);
      const fillMap: Record<string, string> = {
        common: '#FEF3C7',
        living: '#DBEAFE',
        bedroom: '#FCE7F3',
        kitchen: '#FFEDD5',
        bathroom: '#E0F2FE',
        study: '#D1FAE5',
        music: '#EDE9FE',
        yard: '#DCFCE7',
      };
      ctx.fillStyle = fillMap[r.kind] ?? '#FFFFFF';
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(rx, by, roomW, bandH, 7);
      ctx.fill();
      ctx.stroke();

      const shortRoomName: Record<string, string> = {
        common: 'Chung',
        living: 'Khách',
        bedroom: 'Ngủ',
        kitchen: 'Bếp',
        bathroom: 'Tắm',
        study: 'Thư phòng',
        music: 'Nhạc',
        yard: 'Sân vườn',
      };
      ctx.save();
      ctx.beginPath();
      ctx.rect(rx + 2, by + 1, roomW - 4, bandH - 2);
      ctx.clip();
      ctx.fillStyle = '#1E293B';
      ctx.font = '800 9.5px "Be Vietnam Pro", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(shortRoomName[r.kind] ?? r.nameVi, rx + roomW / 2, by + bandH / 2 - 5);
      ctx.fillStyle = '#64748B';
      ctx.font = '700 8px "Be Vietnam Pro", sans-serif';
      ctx.fillText(`${r.cols}×${r.rows}`, rx + roomW / 2, by + bandH / 2 + 7);
      ctx.restore();
    });
  }
  ctx.restore();
}

/**
 * Vẽ nội thất 2.5D trên lưới phòng (hỗ trợ xoay 4 hướng & cá bơi thật trong Bể Cá Lớn!).
 */
export function drawFurnitureSprite(
  ctx: CanvasRenderingContext2D,
  item: FurnitureCatalogItem,
  x: number,
  y: number,
  w: number,
  h: number,
  rot: 0 | 1 | 2 | 3,
  time: number,
  aquariumFishIds: string[] = [],
): void {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);

  // Bóng đổ nhẹ dưới chân đồ vật
  if (item.spriteKind !== 'rug') {
    ctx.fillStyle = 'rgba(34, 24, 42, 0.16)';
    ctx.beginPath();
    ctx.roundRect(-w / 2 + 3, -h / 2 + 6, w - 4, h - 2, 10);
    ctx.fill();
  }

  // Xoay nhẹ theo hướng 0/90/180/270°
  const drawW = rot === 1 || rot === 3 ? h : w;
  const drawH = rot === 1 || rot === 3 ? w : h;
  ctx.rotate((rot * Math.PI) / 2);

  const rx = -drawW / 2 + 3;
  const ry = -drawH / 2 + 3;
  const rw = drawW - 6;
  const rh = drawH - 6;

  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.lineJoin = 'round';

  switch (item.spriteKind) {
    case 'bed_single':
    case 'bed_double':
    case 'bed_princess':
    case 'bed_bunk': {
      // Khung giường
      ctx.fillStyle = item.primaryColor;
      ctx.beginPath();
      ctx.roundRect(rx, ry, rw, rh, 9);
      ctx.fill();
      ctx.stroke();
      // Nệm trắng
      ctx.fillStyle = '#FFFDF8';
      ctx.beginPath();
      ctx.roundRect(rx + 4, ry + 8, rw - 8, rh - 12, 6);
      ctx.fill();
      ctx.stroke();
      // Chăn phủ 2 tông
      ctx.fillStyle = item.accentColor;
      ctx.beginPath();
      ctx.roundRect(rx + 4, ry + rh * 0.42, rw - 8, rh * 0.52, 6);
      ctx.fill();
      ctx.stroke();
      // Gối đầu
      ctx.fillStyle = '#FFFFFF';
      const pillows = item.spriteKind === 'bed_single' || item.spriteKind === 'bed_bunk' ? 1 : 2;
      const pw = (rw - 18) / pillows - (pillows > 1 ? 3 : 0);
      for (let i = 0; i < pillows; i++) {
        ctx.beginPath();
        ctx.roundRect(rx + 8 + i * (pw + 5), ry + 11, pw, Math.min(20, rh * 0.22), 5);
        ctx.fill();
        ctx.stroke();
      }
      if (item.spriteKind === 'bed_bunk') {
        // Thang leo giường tầng
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(rx + rw - 11, ry + 14, 7, rh - 24);
        ctx.strokeRect(rx + rw - 11, ry + 14, 7, rh - 24);
      }
      if (item.spriteKind === 'bed_princess') {
        // Vương miện đầu giường công chúa
        ctx.fillStyle = '#FFD046';
        ctx.beginPath();
        ctx.arc(0, ry + 5, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'wardrobe': {
      ctx.fillStyle = item.primaryColor;
      ctx.beginPath();
      ctx.roundRect(rx, ry, rw, rh, 7);
      ctx.fill();
      ctx.stroke();
      // 2 cánh tủ + tay nắm vàng
      ctx.beginPath();
      ctx.moveTo(0, ry + 3);
      ctx.lineTo(0, ry + rh - 3);
      ctx.stroke();
      ctx.fillStyle = item.accentColor;
      ctx.beginPath();
      ctx.arc(-5, 0, 3, 0, Math.PI * 2);
      ctx.arc(5, 0, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Icon móc áo nhận diện Tủ Đồ
      ctx.fillStyle = '#FFFDF5';
      ctx.font = '700 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('👗', -rw * 0.25, 0);
      break;
    }

    case 'mirror': {
      ctx.fillStyle = item.primaryColor;
      ctx.beginPath();
      ctx.roundRect(rx + 4, ry + 2, rw - 8, rh - 4, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = item.accentColor;
      ctx.beginPath();
      ctx.roundRect(rx + 8, ry + 6, rw - 16, rh - 12, 7);
      ctx.fill();
      ctx.stroke();
      // Vệt sáng mặt gương
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(rx + 12, ry + 16);
      ctx.lineTo(rx + 22, ry + 8);
      ctx.stroke();
      break;
    }

    case 'study_desk': {
      ctx.fillStyle = item.primaryColor;
      ctx.beginPath();
      ctx.roundRect(rx, ry, rw, rh, 6);
      ctx.fill();
      ctx.stroke();
      // Quyển vở mở + đèn bàn
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(rx + 10, ry + 7, rw * 0.34, rh - 14);
      ctx.strokeRect(rx + 10, ry + 7, rw * 0.34, rh - 14);
      ctx.fillStyle = item.accentColor;
      ctx.beginPath();
      ctx.arc(rx + rw - 16, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'sofa': {
      ctx.fillStyle = item.primaryColor;
      ctx.beginPath();
      ctx.roundRect(rx, ry, rw, rh, 10);
      ctx.fill();
      ctx.stroke();
      // Tựa lưng phía trên
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(rx + 4, ry + 3, rw - 8, Math.max(8, rh * 0.28));
      // 2 gối ôm
      ctx.fillStyle = item.accentColor;
      ctx.beginPath();
      ctx.roundRect(rx + 8, ry + 8, 16, Math.max(12, rh * 0.44), 5);
      ctx.roundRect(rx + rw - 24, ry + 8, 16, Math.max(12, rh * 0.44), 5);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'tv_small':
    case 'tv_large': {
      ctx.fillStyle = '#78563F';
      ctx.beginPath();
      ctx.roundRect(rx, ry + 4, rw, rh - 8, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = item.primaryColor;
      ctx.beginPath();
      ctx.roundRect(rx + 5, ry + 2, rw - 10, rh - 10, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = item.accentColor;
      ctx.fillRect(rx + 9, ry + 5, rw - 18, Math.max(6, rh - 18));
      break;
    }

    case 'ac_unit': {
      ctx.fillStyle = item.primaryColor;
      ctx.beginPath();
      ctx.roundRect(rx, ry + 4, rw, rh - 10, 8);
      ctx.fill();
      ctx.stroke();
      // Khe gió thổi mát
      ctx.fillStyle = item.accentColor;
      ctx.fillRect(rx + 8, ry + rh - 14, rw - 16, 5);
      // Gợn gió mát hoạt họa nhẹ
      const sway = Math.sin(time * 4) * 2;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
      ctx.lineWidth = 1.6;
      for (const gx of [-14, 0, 14]) {
        ctx.beginPath();
        ctx.moveTo(gx, ry + rh - 6);
        ctx.lineTo(gx + sway, ry + rh + 2);
        ctx.stroke();
      }
      break;
    }

    case 'washer':
    case 'dryer': {
      ctx.fillStyle = item.primaryColor;
      ctx.beginPath();
      ctx.roundRect(rx + 2, ry + 2, rw - 4, rh - 4, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = item.accentColor;
      ctx.beginPath();
      ctx.arc(0, 2, Math.min(rw, rh) * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath();
      ctx.arc(-3, -1, Math.min(rw, rh) * 0.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'bathtub_ceramic':
    case 'bathtub_wood': {
      ctx.fillStyle = item.primaryColor;
      ctx.beginPath();
      ctx.roundRect(rx, ry + 4, rw, rh - 8, 16);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = item.accentColor;
      ctx.beginPath();
      ctx.roundRect(rx + 7, ry + 11, rw - 14, rh - 22, 12);
      ctx.fill();
      ctx.stroke();
      // Bọt nước tắm
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(-10, -4, 6, 0, Math.PI * 2);
      ctx.arc(-2, -7, 5, 0, Math.PI * 2);
      ctx.arc(8, 3, 4.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'stove_double':
    case 'wood_stove':
    case 'range_hood': {
      ctx.fillStyle = item.primaryColor;
      ctx.beginPath();
      ctx.roundRect(rx, ry + 2, rw, rh - 4, 6);
      ctx.fill();
      ctx.stroke();
      // 2 bếp nấu phát sáng
      ctx.fillStyle = item.accentColor;
      ctx.beginPath();
      ctx.arc(-rw * 0.22, 0, Math.min(11, rh * 0.26), 0, Math.PI * 2);
      ctx.arc(rw * 0.22, 0, Math.min(11, rh * 0.26), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'fridge': {
      ctx.fillStyle = item.primaryColor;
      ctx.beginPath();
      ctx.roundRect(rx + 3, ry + 2, rw - 6, rh - 4, 7);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(rx + 3, ry + rh * 0.42);
      ctx.lineTo(rx + rw - 3, ry + rh * 0.42);
      ctx.stroke();
      ctx.fillStyle = item.accentColor;
      ctx.fillRect(rx + rw - 11, ry + 10, 3, 14);
      ctx.fillRect(rx + rw - 11, ry + rh * 0.48, 3, 18);
      break;
    }

    case 'piano_grand':
    case 'piano_electric': {
      ctx.fillStyle = item.primaryColor;
      ctx.beginPath();
      ctx.roundRect(rx, ry, rw, rh, [18, 8, 8, 8]);
      ctx.fill();
      ctx.stroke();
      // Bàn phím trắng đen
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(rx + 6, ry + rh - 18, rw - 12, 13);
      ctx.strokeRect(rx + 6, ry + rh - 18, rw - 12, 13);
      ctx.fillStyle = '#1E1B2E';
      for (let kx = rx + 11; kx < rx + rw - 12; kx += 9) {
        ctx.fillRect(kx, ry + rh - 18, 5, 8);
      }
      break;
    }

    case 'aquarium': {
      // Bể cá lớn 2m có nước xanh sống động + cá bơi thật từ Sổ Cá!
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.roundRect(rx, ry, rw, rh, 8);
      ctx.fill();
      ctx.stroke();
      const grad = ctx.createLinearGradient(0, ry + 4, 0, ry + rh - 4);
      grad.addColorStop(0, '#38BDF8');
      grad.addColorStop(1, '#0369A1');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(rx + 4, ry + 4, rw - 8, rh - 8, 6);
      ctx.fill();
      ctx.stroke();
      // Cá bơi thật trong bể
      const displayIds = aquariumFishIds.length > 0 ? aquariumFishIds.slice(0, 4) : ['river_09', 'sea_37'];
      displayIds.forEach((fid, idx) => {
        const fish = FISH_BY_ID.get(fid);
        if (!fish) return;
        const fx = rx + 24 + ((idx * 38 + Math.sin(time * 1.4 + idx * 1.7) * 18) % Math.max(24, rw - 44));
        const fy = ry + rh * 0.5 + Math.cos(time * 2 + idx) * 4;
        ctx.save();
        ctx.translate(fx, fy);
        drawFishIllustration(ctx, fish, 0, 0, 0.24, time + idx);
        ctx.restore();
      });
      break;
    }

    case 'rug': {
      ctx.fillStyle = item.primaryColor;
      ctx.strokeStyle = item.accentColor;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(rx, ry, rw, rh, 18);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.roundRect(rx + 6, ry + 6, rw - 12, rh - 12, 13);
      ctx.stroke();
      ctx.setLineDash([]);
      break;
    }

    case 'pet_bed': {
      ctx.fillStyle = item.primaryColor;
      ctx.beginPath();
      ctx.ellipse(0, 0, rw * 0.46, rh * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = item.accentColor;
      ctx.beginPath();
      ctx.ellipse(0, 2, rw * 0.3, rh * 0.25, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'plant': {
      ctx.fillStyle = item.accentColor;
      ctx.beginPath();
      ctx.arc(0, 4, Math.min(rw, rh) * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = item.primaryColor;
      for (const ang of [0, 1.2, 2.4, 3.6, 4.8]) {
        ctx.beginPath();
        ctx.ellipse(Math.cos(ang) * 7, Math.sin(ang) * 7 - 2, 7, 4, ang, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'xmas_tree': {
      ctx.fillStyle = item.primaryColor;
      ctx.beginPath();
      ctx.arc(0, 0, Math.min(rw, rh) * 0.44, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = item.accentColor;
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (const [bx, by, bc] of [[-12, -8, '#EF4444'], [12, -6, '#38BDF8'], [-8, 12, '#FACC15'], [10, 10, '#EC4899']] as const) {
        ctx.fillStyle = bc;
        ctx.beginPath();
        ctx.arc(bx, by, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'lantern_decor': {
      ctx.fillStyle = '#78350F';
      ctx.fillRect(-3, -rh * 0.3, 6, rh * 0.65);
      ctx.fillStyle = item.primaryColor;
      ctx.beginPath();
      ctx.ellipse(0, -4, 11, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = item.accentColor;
      ctx.fillRect(-6, -16, 12, 4);
      ctx.fillRect(-6, 7, 12, 4);
      break;
    }

    default: {
      // Bàn gỗ, bàn ăn, tủ sách, đèn ngủ, đèn dầu...
      ctx.fillStyle = item.primaryColor;
      ctx.beginPath();
      ctx.roundRect(rx, ry, rw, rh, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = item.accentColor;
      ctx.beginPath();
      ctx.roundRect(rx + 6, ry + 6, rw - 12, rh - 12, 5);
      ctx.fill();
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}
