/**
 * Module Background & Skyline Bản Sắc Riêng cho ĐỦ 10 KHU PHỐ (`districtBackdrops.ts`).
 * - Mỗi trong 10 khu phố có dãy núi/chân trời xa (parallax 0.10), công trình biểu tượng (0.18–0.22),
 *   trung cảnh kiến trúc riêng (0.30–0.36) và chuyển động sinh động (tàu, thuyền, đu quay, đèn pha, đèn lồng).
 * - Tương thích đầy đủ 4 buổi (`dawn`, `day`, `sunset`, `night`) và luật ngôn ngữ (chỉ Khu Người Hoa & Học Viện có chữ Hán).
 */

import { drawDistrictBackdropSpriteIfAvailable } from './assetLoader';
import type { ArtDrawContext } from './worldArt';

const INK_SOFT = 'rgba(59, 42, 46, 0.24)';

export const SUPPORTED_BACKDROP_DISTRICTS = [
  'street_plaza',
  'street_school',
  'street_chinatown',
  'street_shopping',
  'street_garage',
  'street_nightmarket',
  'street_culture',
  'street_station',
  'street_lakeside',
  'street_entertainment',
] as const;

export function drawDistrictSkyline(a: ArtDrawContext) {
  const { ctx, scene, viewW, floorTop, camX, dayPeriod, night, time } = a;
  const horizonY = floorTop - 10;
  const sid = scene.id;

  // Ưu tiên 100% ảnh nền Skyline vẽ tay V4 (`public/world/backdrops/bg_<sceneId>.{webp,png,jpg}`) liền mạch suốt chiều dài Quận!
  if (drawDistrictBackdropSpriteIfAvailable(ctx, sid, viewW, horizonY, camX, dayPeriod, scene.width)) {
    return;
  }

  ctx.save();

  // =========================================================================
  // LỚP 0: MÂY TẦNG XA & VẦNG SÁNG CHÂN TRỜI TẠO CHIỀU SÂU KHÔNG KHÍ
  // =========================================================================
  const hazeGrad = ctx.createLinearGradient(0, horizonY - 190, 0, horizonY);
  if (night) {
    hazeGrad.addColorStop(0, 'rgba(20, 26, 56, 0)');
    hazeGrad.addColorStop(
      1,
      sid === 'street_entertainment'
        ? 'rgba(130, 52, 130, 0.28)'
        : sid === 'street_chinatown' || sid === 'street_nightmarket'
          ? 'rgba(155, 58, 72, 0.26)'
          : 'rgba(65, 92, 150, 0.22)',
    );
  } else if (dayPeriod === 'sunset') {
    hazeGrad.addColorStop(0, 'rgba(255, 170, 120, 0)');
    hazeGrad.addColorStop(1, 'rgba(255, 198, 152, 0.36)');
  } else if (dayPeriod === 'dawn') {
    hazeGrad.addColorStop(0, 'rgba(255, 224, 210, 0)');
    hazeGrad.addColorStop(1, 'rgba(255, 236, 218, 0.34)');
  } else {
    hazeGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    hazeGrad.addColorStop(1, 'rgba(255, 252, 242, 0.32)');
  }
  ctx.fillStyle = hazeGrad;
  ctx.fillRect(0, horizonY - 190, viewW, 190);

  // =========================================================================
  // LỚP 1: DÃY NÚI / ĐƯỜNG CHÂN TRỜI XA (PARALLAX 0.10) — BẢN SẮC 10 KHU
  // =========================================================================
  const hillColor =
    dayPeriod === 'night'
      ? sid === 'street_nightmarket' || sid === 'street_chinatown'
        ? '#2E1A3A'
        : sid === 'street_entertainment'
          ? '#241B44'
          : sid === 'street_lakeside'
            ? '#163042'
            : '#1C264A'
      : dayPeriod === 'sunset'
        ? sid === 'street_culture'
          ? '#9E6E8E'
          : sid === 'street_chinatown'
            ? '#B5636E'
            : '#B36C8C'
        : dayPeriod === 'dawn'
          ? '#B5BEE2'
          : sid === 'street_lakeside'
            ? '#74C2B8'
            : sid === 'street_culture'
              ? '#95B5C9'
              : sid === 'street_chinatown'
                ? '#C9979E'
                : sid === 'street_entertainment'
                  ? '#9FAAD9'
                  : sid === 'street_nightmarket'
                    ? '#C89EA8'
                    : '#A5C9E8';

  ctx.fillStyle = hillColor;
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  const amp1 = sid === 'street_culture' || sid === 'street_lakeside' ? 48 : sid === 'street_school' ? 38 : 28;
  const baseH = sid === 'street_culture' || sid === 'street_lakeside' ? 94 : 68;
  for (let x = 0; x <= viewW + 64; x += 52) {
    const wx = x + camX * 0.1;
    const h = baseH + Math.sin(wx * 0.0038 + sid.length) * amp1 + Math.cos(wx * 0.0085) * 16;
    ctx.lineTo(x, horizonY - h);
  }
  ctx.lineTo(viewW, horizonY);
  ctx.closePath();
  ctx.fill();

  // Lớp núi sương mù thứ 2 tạo chiều sâu khí quyển
  ctx.fillStyle = night
    ? 'rgba(22, 34, 62, 0.58)'
    : dayPeriod === 'sunset'
      ? 'rgba(182, 110, 128, 0.36)'
      : 'rgba(130, 178, 195, 0.38)';
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  for (let x = 0; x <= viewW + 60; x += 48) {
    const wx = x + camX * 0.15;
    const h = 48 + Math.sin(wx * 0.006 + sid.length * 0.7) * 24 + Math.cos(wx * 0.011) * 10;
    ctx.lineTo(x, horizonY - h);
  }
  ctx.lineTo(viewW, horizonY);
  ctx.closePath();
  ctx.fill();

  // =========================================================================
  // LỚP 2 & 3: CÔNG TRÌNH BIỂU TƯỢNG + TRUNG CẢNH RIÊNG CHO TỪNG KHU (10/10)
  // =========================================================================
  if (sid === 'street_lakeside') {
    // 1. KHU NHÀ & HỒ TÂY: Tháp 5 tầng xa xa + Mặt hồ lấp lánh + Cầu Đá Cong + Thuyền buồm trôi
    const px = 760 - camX * 0.18;
    if (px > -120 && px < viewW + 120) {
      for (let tier = 0; tier < 5; tier++) {
        const ty = horizonY - 46 - tier * 24;
        const tw = 66 - tier * 9;
        ctx.fillStyle = night ? '#2C3358' : '#E9D6BE';
        ctx.fillRect(px - tw * 0.34, ty, tw * 0.68, 24);
        ctx.fillStyle = night ? '#6E3E58' : '#BC535A';
        ctx.beginPath();
        ctx.moveTo(px - tw * 0.7, ty + 4);
        ctx.quadraticCurveTo(px, ty - 14, px + tw * 0.7, ty + 4);
        ctx.closePath();
        ctx.fill();
        if (night) {
          ctx.fillStyle = '#FFE28A';
          ctx.fillRect(px - 4, ty + 8, 8, 8);
        }
      }
      ctx.fillStyle = '#FFD046';
      ctx.beginPath();
      ctx.arc(px, horizonY - 174, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    const lakeY = horizonY - 34;
    const lakeGrad = ctx.createLinearGradient(0, lakeY, 0, horizonY);
    lakeGrad.addColorStop(0, night ? '#1B365A' : '#7FD4E8');
    lakeGrad.addColorStop(1, night ? '#132844' : '#58B9D4');
    ctx.fillStyle = lakeGrad;
    ctx.fillRect(0, lakeY, viewW, 34);

    // Gợn sóng + Thuyền buồm nhỏ lướt êm trên mặt hồ xa
    ctx.fillStyle = night ? 'rgba(255, 240, 175, 0.25)' : 'rgba(255, 255, 255, 0.45)';
    for (let i = 0; i < 14; i++) {
      const rx = (((i * 120 - camX * 0.25 + Math.sin(time * 2 + i) * 14) % (viewW + 120)) + viewW + 120) % (viewW + 120) - 60;
      ctx.fillRect(rx, lakeY + 7 + (i % 3) * 8, 32, 2.5);
    }
    for (let b = 0; b < 2; b++) {
      const bx = (((time * (12 + b * 6) + b * 480 - camX * 0.22) % (viewW + 160)) + viewW + 160) % (viewW + 160) - 80;
      const by = lakeY + 12 + b * 7;
      ctx.fillStyle = '#7A4C32';
      ctx.beginPath();
      ctx.moveTo(bx - 12, by);
      ctx.lineTo(bx + 12, by);
      ctx.lineTo(bx + 8, by + 5);
      ctx.lineTo(bx - 8, by + 5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = b === 0 ? '#FFFDF5' : '#FFE4B5';
      ctx.beginPath();
      ctx.moveTo(bx, by - 16);
      ctx.lineTo(bx + 10, by - 1);
      ctx.lineTo(bx - 2, by - 1);
      ctx.closePath();
      ctx.fill();
    }

    // Cầu đá cong vắt qua hồ
    const brX = 480 - camX * 0.24;
    ctx.fillStyle = night ? '#3F4B6E' : '#F4E9DA';
    ctx.beginPath();
    ctx.moveTo(brX - 116, horizonY);
    ctx.quadraticCurveTo(brX, lakeY - 28, brX + 116, horizonY);
    ctx.lineTo(brX + 84, horizonY);
    ctx.quadraticCurveTo(brX, lakeY - 5, brX - 84, horizonY);
    ctx.closePath();
    ctx.fill();
  } else if (sid === 'street_culture') {
    // 2. PHỐ CỔ & BẢO TÀNG: Đường chân trời có bóng Thánh Đường + Tháp Chùa + Nhà Giang Nam Mã Đầu Tường
    const cathX = 460 - camX * 0.17;
    if (cathX > -120 && cathX < viewW + 120) {
      ctx.fillStyle = night ? '#2A3359' : '#B8C9DE';
      ctx.fillRect(cathX - 24, horizonY - 148, 48, 148);
      ctx.beginPath();
      ctx.moveTo(cathX - 28, horizonY - 148);
      ctx.lineTo(cathX, horizonY - 216);
      ctx.lineTo(cathX + 28, horizonY - 148);
      ctx.closePath();
      ctx.fill();
    }
    const pagX = 960 - camX * 0.17;
    if (pagX > -120 && pagX < viewW + 120) {
      for (let t = 0; t < 4; t++) {
        const ty = horizonY - 44 - t * 28;
        const tw = 74 - t * 12;
        ctx.fillStyle = night ? '#3A2E52' : '#E8D6BC';
        ctx.fillRect(pagX - tw * 0.34, ty, tw * 0.68, 28);
        ctx.fillStyle = night ? '#82552C' : '#C88022';
        ctx.beginPath();
        ctx.moveTo(pagX - tw * 0.66, ty + 4);
        ctx.quadraticCurveTo(pagX, ty - 14, pagX + tw * 0.66, ty + 4);
        ctx.closePath();
        ctx.fill();
      }
    }

    const span = 152;
    const start = Math.floor((camX * 0.3) / span) - 1;
    const cnt = Math.ceil(viewW / span) + 3;
    for (let i = start; i < start + cnt; i++) {
      const mx = i * span - camX * 0.3;
      const s = Math.abs((i * 37 + 11) % 5);
      const mw = 136;
      const mh = 90 + (s % 3) * 24;
      ctx.fillStyle = night ? '#333654' : '#FAF6EE';
      ctx.strokeStyle = night ? 'rgba(18, 16, 30, 0.6)' : INK_SOFT;
      ctx.lineWidth = 1.4;
      ctx.fillRect(mx, horizonY - mh, mw, mh);
      ctx.strokeRect(mx, horizonY - mh, mw, mh);
      // Bậc tường Mã Đầu Tường
      ctx.fillStyle = night ? '#484D6E' : '#535B6B';
      for (let step = 0; step < 3; step++) {
        const sx = mx - 4 + step * 16;
        const sy = horizonY - mh - 14 + step * 6;
        ctx.fillRect(sx, sy, 20, 5);
        ctx.fillRect(mx + mw - 16 - step * 16, sy, 20, 5);
      }
      ctx.fillStyle = night ? '#3F4766' : '#586273';
      ctx.beginPath();
      ctx.moveTo(mx - 8, horizonY - mh + 6);
      ctx.quadraticCurveTo(mx + mw / 2, horizonY - mh - 18, mx + mw + 8, horizonY - mh + 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = night ? '#FFE08A' : '#B8D4E6';
      if (s % 2 === 0) {
        ctx.beginPath();
        ctx.arc(mx + mw / 2, horizonY - mh + 36, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        for (const ox of [24, 62, 98]) {
          ctx.fillRect(mx + ox, horizonY - mh + 26, 18, 22);
        }
      }
    }
  } else if (sid === 'street_chinatown') {
    // 3. KHU NGƯỜI HOA (唐人街 — RIÊNG BIỆT!): Lầu Trống Đỏ 3 tầng + Mái cong sơn son thếp vàng + Biển dọc Hoa ngữ + Chuỗi đèn lồng rực rỡ
    const drumX = 680 - camX * 0.19;
    if (drumX > -160 && drumX < viewW + 160) {
      for (let tier = 0; tier < 3; tier++) {
        const ty = horizonY - 58 - tier * 46;
        const tw = 128 - tier * 24;
        ctx.fillStyle = night ? '#5A2032' : '#C93446';
        ctx.fillRect(drumX - tw * 0.38, ty, tw * 0.76, 46);
        // Mái lưu ly vàng-đỏ cong vút
        ctx.fillStyle = night ? '#8F2D3A' : '#D94352';
        ctx.beginPath();
        ctx.moveTo(drumX - tw * 0.68, ty + 6);
        ctx.quadraticCurveTo(drumX, ty - 22, drumX + tw * 0.68, ty + 6);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#FFD046';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = night ? '#FFE38E' : '#FFF4CC';
        ctx.fillRect(drumX - 10, ty + 14, 20, 14);
      }
    }

    const span = 154;
    const start = Math.floor((camX * 0.34) / span) - 1;
    const cnt = Math.ceil(viewW / span) + 3;
    // Khu Người Hoa ĐƯỢC PHÉP hiển thị chữ Hán đúng chuẩn văn hóa phố Hoa
    const zhSigns = ['唐人街', '茶楼', '美食', '戏院', '灯笼', '面馆'];
    for (let i = start; i < start + cnt; i++) {
      const mx = i * span - camX * 0.34;
      const s = Math.abs((i * 23 + 7) % 6);
      const mw = 142;
      const mh = 98 + (s % 3) * 24;
      ctx.fillStyle = night ? '#441E30' : '#F8E3D2';
      ctx.strokeStyle = night ? 'rgba(20, 10, 22, 0.6)' : INK_SOFT;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(mx, horizonY - mh, mw, mh, [6, 6, 0, 0]);
      ctx.fill();
      ctx.stroke();

      // Cột gỗ son đỏ + mái cong viền vàng
      ctx.fillStyle = '#B8263B';
      ctx.fillRect(mx + 6, horizonY - mh + 10, 7, mh - 10);
      ctx.fillRect(mx + mw - 13, horizonY - mh + 10, 7, mh - 10);
      ctx.fillStyle = night ? '#7F2334' : '#CC3347';
      ctx.beginPath();
      ctx.moveTo(mx - 10, horizonY - mh + 8);
      ctx.quadraticCurveTo(mx + mw / 2, horizonY - mh - 20, mx + mw + 10, horizonY - mh + 8);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#F5C443';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Biển dọc chữ Hán đặc trưng Khu Người Hoa
      const txt = zhSigns[s % zhSigns.length];
      ctx.fillStyle = s % 2 === 0 ? '#B91C1C' : '#D97706';
      ctx.beginPath();
      ctx.roundRect(mx + mw - 30, horizonY - mh + 16, 22, 16 + txt.length * 14, 5);
      ctx.fill();
      ctx.strokeStyle = '#FFD046';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#FFF7D6';
      ctx.font = '700 11.5px "Noto Sans SC", sans-serif';
      ctx.textAlign = 'center';
      for (let ci = 0; ci < txt.length; ci++) {
        ctx.fillText(txt[ci], mx + mw - 19, horizonY - mh + 31 + ci * 14);
      }

      // Đèn lồng đỏ treo dưới mái đung đưa nhẹ
      const sw = Math.sin(time * 2.2 + i) * 2;
      for (let lx = mx + 24; lx < mx + mw - 34; lx += 30) {
        if (night) {
          ctx.fillStyle = 'rgba(255, 185, 80, 0.24)';
          ctx.beginPath();
          ctx.arc(lx + sw, horizonY - mh + 15, 14, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#EF3E56';
        ctx.beginPath();
        ctx.ellipse(lx + sw, horizonY - mh + 15, 6, 7.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Cửa sổ mắt cáo ấm áp
      ctx.fillStyle = night ? '#FFD97D' : 'rgba(255, 226, 168, 0.72)';
      for (const ox of [24, 62]) {
        ctx.beginPath();
        ctx.roundRect(mx + ox, horizonY - mh + 38, 24, 22, 4);
        ctx.fill();
      }
    }
  } else if (sid === 'street_nightmarket') {
    // 4. PHỐ ẨM THỰC & CHỢ ĐÊM: Mái ngói ẩm thực + Biển Neon THUẦN TIẾNG VIỆT nằm ngang rõ nét (HẾT LỖI CẮT 2 CHỮ!)
    const span = 156;
    const start = Math.floor((camX * 0.34) / span) - 1;
    const cnt = Math.ceil(viewW / span) + 3;
    const signsVi = ['ẨM THỰC', 'ĐỒ NƯỚNG', 'TRÀ CHANH', 'CHỢ ĐÊM', 'ĂN VẶT', 'BÁNH KẾP'];
    for (let i = start; i < start + cnt; i++) {
      const mx = i * span - camX * 0.34;
      const s = Math.abs((i * 29 + 5) % 6);
      const mw = 144;
      const mh = 96 + (s % 3) * 22;
      ctx.fillStyle = night ? '#3B2240' : '#F4E0D2';
      ctx.strokeStyle = night ? 'rgba(20, 12, 28, 0.5)' : INK_SOFT;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(mx, horizonY - mh, mw, mh, [8, 8, 0, 0]);
      ctx.fill();
      ctx.stroke();

      // Mái ngói đỏ trầm
      ctx.fillStyle = night ? '#7D283E' : '#C94456';
      ctx.beginPath();
      ctx.moveTo(mx - 10, horizonY - mh + 8);
      ctx.quadraticCurveTo(mx + mw / 2, horizonY - mh - 18, mx + mw + 10, horizonY - mh + 8);
      ctx.closePath();
      ctx.fill();

      // Biển hiệu neon ngang thuần tiếng Việt sắc nét, đọc trọn vẹn!
      const signBg = s % 3 === 0 ? '#E11D48' : s % 3 === 1 ? '#D97706' : '#0D9488';
      const txt = signsVi[s % signsVi.length];
      ctx.save();
      if (night) {
        ctx.shadowColor = signBg;
        ctx.shadowBlur = 12;
      }
      ctx.fillStyle = signBg;
      ctx.beginPath();
      ctx.roundRect(mx + 14, horizonY - mh + 18, mw - 28, 22, 6);
      ctx.fill();
      ctx.strokeStyle = '#FFE066';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#FFFDF5';
      ctx.font = '800 10px "Baloo 2", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(txt, mx + mw / 2, horizonY - mh + 32.5, mw - 34);

      // Hàng đèn lồng nhỏ ấm áp treo dọc mái
      for (let lx = mx + 20; lx < mx + mw - 14; lx += 32) {
        ctx.fillStyle = night ? '#FF6B6B' : '#EE5270';
        ctx.beginPath();
        ctx.ellipse(lx, horizonY - mh + 11, 5, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        if (night) {
          ctx.fillStyle = 'rgba(255, 185, 95, 0.2)';
          ctx.beginPath();
          ctx.arc(lx, horizonY - mh + 11, 13, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Cửa sổ ấm áp
      ctx.fillStyle = night ? '#FFD97D' : 'rgba(255, 224, 160, 0.72)';
      for (const ox of [22, 62, 102]) {
        ctx.beginPath();
        ctx.roundRect(mx + ox, horizonY - mh + 48, 22, 18, 4);
        ctx.fill();
      }
    }
  } else if (sid === 'street_entertainment') {
    // 5. KHU GIẢI TRÍ (RẠP PHIM & CAFÉ — RIÊNG BIỆT!): Đu Quay Khổng Lồ phát sáng + Tháp Đèn Pha Rạp Phim + Phố Café Nghệ Thuật
    const wheelX = 820 - camX * 0.2;
    const wheelY = horizonY - 126;
    if (wheelX > -160 && wheelX < viewW + 160) {
      ctx.save();
      ctx.translate(wheelX, wheelY);
      // Chân trụ chữ A đỡ vòng đu quay
      ctx.strokeStyle = night ? '#5C6CA0' : '#7E8FB8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-42, 126);
      ctx.lineTo(0, 0);
      ctx.lineTo(42, 126);
      ctx.stroke();
      // Vòng xoay có đèn LED 2 tầng
      ctx.strokeStyle = night ? '#F472B6' : '#E11D48';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 82, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = night ? '#38BDF8' : '#F59E0B';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 56, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const ang = time * 0.28 + (i * Math.PI * 2) / 12;
        const gx = Math.cos(ang) * 82;
        const gy = Math.sin(ang) * 82;
        ctx.strokeStyle = night ? 'rgba(255,255,255,0.45)' : 'rgba(92,64,51,0.35)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(gx, gy);
        ctx.stroke();
        ctx.fillStyle = i % 3 === 0 ? '#FFE066' : i % 3 === 1 ? '#38BDF8' : '#FB7185';
        ctx.beginPath();
        ctx.roundRect(gx - 6, gy - 4, 12, 9, 4);
        ctx.fill();
      }
      ctx.restore();
    }

    // Luồng đèn pha bầu trời (searchlights) quét nhẹ phía sau Rạp Phim!
    const beamOriginX = 360 - camX * 0.22;
    for (const dir of [-1, 1]) {
      const ang = dir * 0.35 + Math.sin(time * 1.1 + dir) * 0.16;
      ctx.save();
      ctx.translate(beamOriginX + dir * 24, horizonY - 40);
      ctx.rotate(ang);
      const bg = ctx.createLinearGradient(0, 0, 0, -240);
      bg.addColorStop(0, night ? 'rgba(255, 224, 110, 0.24)' : 'rgba(255, 250, 210, 0.14)');
      bg.addColorStop(1, 'rgba(255, 224, 110, 0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(-42, -240);
      ctx.lineTo(42, -240);
      ctx.lineTo(10, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Trung cảnh phố giải trí Art-Deco + Café sân thượng lung linh
    const span = 162;
    const start = Math.floor((camX * 0.34) / span) - 1;
    const cnt = Math.ceil(viewW / span) + 3;
    const walls = night ? ['#2D234A', '#3B2452', '#233054'] : ['#F7EEFF', '#FFF1F6', '#EEF5FF'];
    const neons = ['#EC4899', '#F59E0B', '#38BDF8', '#A855F7'];
    for (let i = start; i < start + cnt; i++) {
      const mx = i * span - camX * 0.34;
      const s = Math.abs((i * 31 + 3) % 4);
      const mw = 146;
      const mh = 104 + (s % 3) * 20;
      ctx.fillStyle = walls[s % walls.length];
      ctx.strokeStyle = night ? 'rgba(18, 12, 34, 0.55)' : INK_SOFT;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(mx, horizonY - mh, mw, mh, [10, 10, 0, 0]);
      ctx.fill();
      ctx.stroke();
      // Dải đèn marquee giải trí phát sáng trên mái
      ctx.fillStyle = neons[s % neons.length];
      ctx.fillRect(mx + 6, horizonY - mh + 6, mw - 12, 7);
      // Cửa vòm & ban công sân thượng café
      for (let c = 0; c < 3; c++) {
        ctx.fillStyle = night ? '#FFE599' : 'rgba(176, 218, 255, 0.6)';
        ctx.beginPath();
        ctx.roundRect(mx + 16 + c * 40, horizonY - mh + 24, 28, 30, [14, 14, 4, 4]);
        ctx.fill();
      }
    }
  } else if (sid === 'street_station') {
    // 6. NHÀ GA CAO TỐC LIÊN THÀNH: Mái vòm thép kính + Cầu cạn + Tàu Cao Tốc mũi nhọn
    const domeX = 640 - camX * 0.2;
    ctx.fillStyle = night ? '#24355C' : '#D5E9FA';
    ctx.strokeStyle = night ? '#486599' : '#8EB5D8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(domeX - 246, horizonY);
    ctx.quadraticCurveTo(domeX, horizonY - 198, domeX + 246, horizonY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    for (let k = -3; k <= 3; k++) {
      ctx.beginPath();
      ctx.moveTo(domeX + k * 56, horizonY);
      ctx.quadraticCurveTo(domeX + k * 28, horizonY - 125, domeX, horizonY - 148);
      ctx.stroke();
    }

    const railY = horizonY - 72;
    ctx.fillStyle = night ? '#334066' : '#DCE6F2';
    ctx.fillRect(0, railY + 14, viewW, 10);
    const pierStep = 220;
    const pOff = -((camX * 0.4) % pierStep);
    for (let px = pOff; px < viewW + pierStep; px += pierStep) {
      ctx.fillStyle = night ? '#263152' : '#BCCAE0';
      ctx.fillRect(px - 8, railY + 24, 16, horizonY - railY - 24);
    }
    const trainSpan = viewW + 640;
    const tx = (((time * 145 - camX * 0.4) % trainSpan) + trainSpan) % trainSpan - 320;
    for (let car = 0; car < 4; car++) {
      const cx = tx - car * 94;
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = night ? '#303B5E' : '#8596B0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(cx, railY - 11, 88, 25, car === 0 ? [8, 22, 4, 4] : 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#D9344E';
      ctx.fillRect(cx + 2, railY + 3, 84, 5);
      ctx.fillStyle = night ? '#FFE599' : '#7BCFFF';
      for (let w = 0; w < 4; w++) {
        ctx.beginPath();
        ctx.roundRect(cx + 9 + w * 18, railY - 7, 14, 8, 2);
        ctx.fill();
      }
    }
  } else if (sid === 'street_shopping') {
    // 7. PHỐ MUA SẮM & NỘI THẤT: Mái vòm Mall Kính Pastel + Boutique Thời Trang 2–3 tầng
    const mallX = 720 - camX * 0.18;
    ctx.fillStyle = night ? '#382554' : '#FCE2EC';
    ctx.beginPath();
    ctx.arc(mallX, horizonY - 40, 132, Math.PI, 0);
    ctx.lineTo(mallX + 132, horizonY);
    ctx.lineTo(mallX - 132, horizonY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = night ? '#694A94' : '#F2A2BF';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Gân kính mái vòm Mall
    for (let r = -2; r <= 2; r++) {
      ctx.beginPath();
      ctx.moveTo(mallX + r * 44, horizonY - 40);
      ctx.quadraticCurveTo(mallX + r * 20, horizonY - 135, mallX, horizonY - 172);
      ctx.stroke();
    }

    const span = 156;
    const start = Math.floor((camX * 0.34) / span) - 1;
    const cnt = Math.ceil(viewW / span) + 3;
    const wallCols = night ? ['#35284E', '#442C52', '#2E3459'] : ['#FFF0F6', '#F3EEFF', '#FFF6EC'];
    const trimCols = ['#FF7FA0', '#9B72CF', '#15B89A'];
    for (let i = start; i < start + cnt; i++) {
      const mx = i * span - camX * 0.34;
      const s = Math.abs((i * 43 + 9) % 6);
      const mw = 140;
      const mh = 104 + (s % 3) * 24;
      ctx.fillStyle = wallCols[s % wallCols.length];
      ctx.strokeStyle = night ? 'rgba(20,14,34,0.5)' : INK_SOFT;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(mx, horizonY - mh, mw, mh, [10, 10, 0, 0]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = trimCols[s % trimCols.length];
      ctx.fillRect(mx + 4, horizonY - mh + 6, mw - 8, 8);
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 3; c++) {
          ctx.fillStyle = night ? '#FFE59E' : 'rgba(180, 225, 255, 0.55)';
          ctx.beginPath();
          ctx.roundRect(mx + 14 + c * 40, horizonY - mh + 24 + r * 32, 30, 22, 5);
          ctx.fill();
        }
      }
    }
  } else if (sid === 'street_school') {
    // 8. KHU HỌC VIỆN TIẾNG TRUNG: Tháp Đồng Hồ Đại Học (kim chạy thật) + Giảng đường mái ngọc + Thông xanh
    const cx = 640 - camX * 0.2;
    if (cx > -140 && cx < viewW + 140) {
      ctx.fillStyle = night ? '#2C3D63' : '#DAEBE5';
      ctx.fillRect(cx - 32, horizonY - 178, 64, 178);
      ctx.fillStyle = night ? '#1C5E52' : '#2DA88C';
      ctx.beginPath();
      ctx.moveTo(cx - 44, horizonY - 172);
      ctx.lineTo(cx, horizonY - 224);
      ctx.lineTo(cx + 44, horizonY - 172);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFFDF5';
      ctx.beginPath();
      ctx.arc(cx, horizonY - 142, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3B2A2E';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      const handAng = time * 0.3;
      ctx.beginPath();
      ctx.moveTo(cx, horizonY - 142);
      ctx.lineTo(cx + Math.cos(handAng - Math.PI / 2) * 9, horizonY - 142 + Math.sin(handAng - Math.PI / 2) * 9);
      ctx.moveTo(cx, horizonY - 142);
      ctx.lineTo(cx + 7, horizonY - 142);
      ctx.stroke();
    }
    const span = 166;
    const start = Math.floor((camX * 0.34) / span) - 1;
    const cnt = Math.ceil(viewW / span) + 3;
    for (let i = start; i < start + cnt; i++) {
      const mx = i * span - camX * 0.34;
      const s = Math.abs((i * 31 + 3) % 5);
      if (s === 2) {
        for (const ox of [36, 86]) {
          ctx.fillStyle = night ? '#1B4742' : '#46A87E';
          ctx.beginPath();
          ctx.moveTo(mx + ox, horizonY - 96);
          ctx.lineTo(mx + ox - 28, horizonY - 20);
          ctx.lineTo(mx + ox + 28, horizonY - 20);
          ctx.closePath();
          ctx.fill();
        }
        continue;
      }
      const mw = 144;
      const mh = 96 + (s % 3) * 18;
      ctx.fillStyle = night ? '#2C3859' : '#F6F1E4';
      ctx.strokeStyle = night ? 'rgba(18, 22, 42, 0.5)' : INK_SOFT;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(mx, horizonY - mh, mw, mh, [6, 6, 0, 0]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = night ? '#1F5C54' : '#2FA389';
      ctx.beginPath();
      ctx.moveTo(mx - 8, horizonY - mh + 6);
      ctx.quadraticCurveTo(mx + mw / 2, horizonY - mh - 18, mx + mw + 8, horizonY - mh + 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = night ? '#FFE599' : '#B7E0EE';
      for (let c = 0; c < 4; c++) {
        ctx.fillRect(mx + 14 + c * 30, horizonY - mh + 26, 20, 24);
      }
    }
  } else if (sid === 'street_garage') {
    // 9. KHU GARA & TRƯỜNG ĐUA: Tháp Truyền Hình + Khán Đài Trường Đua + Cột đèn pha sân vận động
    const px = 760 - camX * 0.2;
    if (px > -120 && px < viewW + 120) {
      ctx.strokeStyle = night ? '#5A6FA8' : '#7D9EC4';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(px - 36, horizonY);
      ctx.lineTo(px - 8, horizonY - 82);
      ctx.moveTo(px + 36, horizonY);
      ctx.lineTo(px + 8, horizonY - 82);
      ctx.moveTo(px, horizonY);
      ctx.lineTo(px, horizonY - 228);
      ctx.stroke();
      for (const sp of [
        { y: horizonY - 82, r: 22 },
        { y: horizonY - 162, r: 16 },
        { y: horizonY - 200, r: 7 },
      ]) {
        ctx.fillStyle = night ? '#FF7AA8' : '#EE7A9E';
        ctx.beginPath();
        ctx.arc(px, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const span = 230;
    const start = Math.floor((camX * 0.34) / span) - 1;
    const cnt = Math.ceil(viewW / span) + 3;
    for (let i = start; i < start + cnt; i++) {
      const mx = i * span - camX * 0.34;
      const mw = 204;
      const mh = 88;
      ctx.fillStyle = night ? '#253152' : '#DCE7F4';
      ctx.strokeStyle = night ? '#3F5282' : '#9EB4CE';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(mx, horizonY - mh, mw, mh, [12, 12, 0, 0]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = night ? '#1C4B7A' : '#1AA3E8';
      ctx.beginPath();
      ctx.moveTo(mx - 10, horizonY - mh + 4);
      ctx.quadraticCurveTo(mx + mw / 2, horizonY - mh - 24, mx + mw + 10, horizonY - mh + 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = night ? '#3D4D75' : '#BFD0E3';
      for (let r = 0; r < 3; r++) {
        ctx.fillRect(mx + 14, horizonY - mh + 22 + r * 18, mw - 28, 10);
      }
      // Cột đèn pha sân đua tỏa sáng ban đêm
      if (night) {
        ctx.fillStyle = 'rgba(255, 240, 180, 0.16)';
        ctx.beginPath();
        ctx.moveTo(mx + mw - 18, horizonY - mh - 18);
        ctx.lineTo(mx + mw - 78, horizonY);
        ctx.lineTo(mx + mw + 42, horizonY);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else {
    // 10. QUẢNG TRƯỜNG NGỌC BẢO (TRUNG TÂM): Tháp Ngọc Bảo 4 tầng + Đô thị Á Đông Hiện đại + Yubao Metro
    const px = 660 - camX * 0.2;
    if (px > -140 && px < viewW + 140) {
      for (let t = 0; t < 4; t++) {
        const w = 110 - t * 18;
        const y = horizonY - 64 - t * 38;
        ctx.fillStyle = night ? '#3E3668' : '#F4E2CC';
        ctx.fillRect(px - w * 0.34, y, w * 0.68, 38);
        ctx.fillStyle = night ? '#7E3556' : '#D9647C';
        ctx.beginPath();
        ctx.moveTo(px - w * 0.62, y + 4);
        ctx.quadraticCurveTo(px, y - 18, px + w * 0.62, y + 4);
        ctx.closePath();
        ctx.fill();
        if (night) {
          ctx.fillStyle = '#FFE38E';
          ctx.fillRect(px - 6, y + 12, 12, 10);
        }
      }
      ctx.fillStyle = '#FFD046';
      ctx.beginPath();
      ctx.arc(px, horizonY - 208, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    const span = 160;
    const start = Math.floor((camX * 0.35) / span) - 1;
    const cnt = Math.ceil(viewW / span) + 3;
    const midPalettes = night
      ? ['#2F3152', '#383358', '#2C3D54', '#3B344D']
      : dayPeriod === 'sunset'
        ? ['#D89A8E', '#C98996', '#DFAC8E', '#C48A9F']
        : ['#F7EAD9', '#E6F1EC', '#F6E5EB', '#E8EFF7'];
    const roofPalettes = night ? ['#4C355C', '#2B5368', '#6B344A', '#3D486E'] : ['#D8637A', '#3AA189', '#5A84BA', '#DA8D46'];

    for (let i = start; i < start + cnt; i++) {
      const mx = i * span - camX * 0.35;
      const s = Math.abs((i * 41 + 7) % 7);
      const mw = 136 + (s % 3) * 12;
      const mh = 94 + (s % 4) * 18;
      ctx.fillStyle = midPalettes[s % midPalettes.length];
      ctx.strokeStyle = night ? 'rgba(18,16,32,0.5)' : INK_SOFT;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(mx, horizonY - mh, mw, mh, [6, 6, 0, 0]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = roofPalettes[s % roofPalettes.length];
      ctx.beginPath();
      ctx.moveTo(mx - 8, horizonY - mh + 6);
      ctx.quadraticCurveTo(mx + mw / 2, horizonY - mh - 16, mx + mw + 8, horizonY - mh + 6);
      ctx.closePath();
      ctx.fill();
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 3; c++) {
          const lit = night ? (i + r + c) % 3 !== 0 : false;
          ctx.fillStyle = lit ? '#FFE38E' : night ? 'rgba(20, 26, 52, 0.62)' : 'rgba(136, 188, 224, 0.52)';
          ctx.beginPath();
          ctx.roundRect(mx + 16 + c * 36, horizonY - mh + 24 + r * 26, 20, 16, 3);
          ctx.fill();
        }
      }
    }

    // Tàu điện trên cao Yubao Metro riêng cho Quảng Trường Trung Tâm
    const railY = horizonY - 76;
    ctx.fillStyle = night ? '#363C5A' : '#DCE4EE';
    ctx.fillRect(0, railY + 12, viewW, 8);
    const pierStep = 240;
    const pOff = -((camX * 0.42) % pierStep);
    for (let px = pOff; px < viewW + pierStep; px += pierStep) {
      ctx.fillStyle = night ? '#2D324D' : '#C5D1E0';
      ctx.fillRect(px - 6, railY + 20, 12, horizonY - railY - 20);
    }
    const trainTotalW = viewW + 520;
    const trainX = (((time * 72 - camX * 0.42) % trainTotalW) + trainTotalW) % trainTotalW - 260;
    for (let car = 0; car < 3; car++) {
      const cx = trainX - car * 88;
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = night ? '#252840' : '#7E8BA0';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(cx, railY - 12, 82, 24, car === 0 ? [8, 16, 4, 4] : 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#15B89A';
      ctx.fillRect(cx + 2, railY + 3, 78, 5);
      ctx.fillStyle = night ? '#FFE89E' : '#8AD4FA';
      for (let w = 0; w < 4; w++) {
        ctx.beginPath();
        ctx.roundRect(cx + 8 + w * 17, railY - 8, 13, 9, 2);
        ctx.fill();
      }
    }
  }

  ctx.restore();
}
