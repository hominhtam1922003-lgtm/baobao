/**
 * Module Background & Skyline Bản Sắc Riêng cho đủ 8 Khu Phố (`districtBackdrops.ts` — Task A5).
 * Đảm bảo mỗi con phố có dãy núi/chân trời, công trình biểu tượng và trung cảnh khác hẳn nhau.
 */

import type { ArtDrawContext } from './worldArt';

const INK_SOFT = 'rgba(59, 42, 46, 0.24)';

export function drawDistrictSkyline(a: ArtDrawContext) {
  const { ctx, scene, viewW, floorTop, camX, dayPeriod, night, time } = a;
  const horizonY = floorTop - 10;
  const sid = scene.id;

  ctx.save();

  // =========================================================================
  // LỚP 1: DÃY NÚI / ĐƯỜNG CHÂN TRỜI XA (PARALLAX 0.10) — RIÊNG THEO TỪNG KHU
  // =========================================================================
  const hillColor =
    dayPeriod === 'night'
      ? sid === 'street_nightmarket'
        ? '#2B1B3D'
        : sid === 'street_lakeside'
          ? '#172E3E'
          : '#1D2548'
      : dayPeriod === 'sunset'
        ? sid === 'street_culture'
          ? '#9E6E8E'
          : '#B36988'
        : dayPeriod === 'dawn'
          ? '#B7BFE3'
          : sid === 'street_lakeside'
            ? '#7DC4B8'
            : sid === 'street_culture'
              ? '#9AB6C9'
              : sid === 'street_nightmarket'
                ? '#C89EA8'
                : '#A8CBE8';

  ctx.fillStyle = hillColor;
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  const amp1 = sid === 'street_culture' || sid === 'street_lakeside' ? 46 : 28;
  const baseH = sid === 'street_culture' || sid === 'street_lakeside' ? 92 : 66;
  for (let x = 0; x <= viewW + 60; x += 56) {
    const wx = x + camX * 0.1;
    const h = baseH + Math.sin(wx * 0.0038 + sid.length) * amp1 + Math.cos(wx * 0.0082) * 16;
    ctx.lineTo(x, horizonY - h);
  }
  ctx.lineTo(viewW, horizonY);
  ctx.closePath();
  ctx.fill();

  // Lớp núi thứ 2 mờ sương cho Phố Cổ (Thủy mặc Giang Nam) và Hồ Tây Hồ
  if (sid === 'street_culture' || sid === 'street_lakeside') {
    ctx.fillStyle = night ? 'rgba(26, 46, 66, 0.72)' : 'rgba(130, 178, 185, 0.45)';
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    for (let x = 0; x <= viewW + 60; x += 48) {
      const wx = x + camX * 0.14;
      const h = 56 + Math.sin(wx * 0.0062 + 1.4) * 28 + Math.cos(wx * 0.011) * 10;
      ctx.lineTo(x, horizonY - h);
    }
    ctx.lineTo(viewW, horizonY);
    ctx.closePath();
    ctx.fill();
  }

  // =========================================================================
  // LỚP 2: CÔNG TRÌNH BIỂU TƯỢNG & CHÂN TRỜI RIÊNG TỪNG PHỐ (PARALLAX 0.16–0.22)
  // =========================================================================
  if (sid === 'street_lakeside') {
    // Tháp Lôi Phong (雷峰塔) 5 tầng xa xa bên hồ + mặt hồ phản chiếu ánh trăng/nắng + Cầu Đoạn Kiều cong!
    const px = 780 - camX * 0.18;
    if (px > -120 && px < viewW + 120) {
      for (let tier = 0; tier < 5; tier++) {
        const ty = horizonY - 42 - tier * 24;
        const tw = 64 - tier * 9;
        ctx.fillStyle = night ? '#2C3358' : '#E7D4BD';
        ctx.fillRect(px - tw * 0.34, ty, tw * 0.68, 24);
        ctx.fillStyle = night ? '#694058' : '#B8545A';
        ctx.beginPath();
        ctx.moveTo(px - tw * 0.68, ty + 4);
        ctx.quadraticCurveTo(px, ty - 13, px + tw * 0.68, ty + 4);
        ctx.closePath();
        ctx.fill();
        if (night) {
          ctx.fillStyle = '#FFE28A';
          ctx.fillRect(px - 4, ty + 8, 8, 8);
        }
      }
      ctx.fillStyle = '#FFD046';
      ctx.beginPath();
      ctx.arc(px, horizonY - 170, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Mặt hồ Tây Hồ phẳng lặng xa xa + Cầu Đoạn Kiều vòm cong
    const lakeY = horizonY - 30;
    ctx.fillStyle = night ? '#1E385C' : '#85D5E8';
    ctx.fillRect(0, lakeY, viewW, 30);
    // Phản chiếu sóng nước
    ctx.fillStyle = night ? 'rgba(255, 240, 175, 0.25)' : 'rgba(255, 255, 255, 0.45)';
    for (let i = 0; i < 14; i++) {
      const rx = ((i * 120 - camX * 0.25 + Math.sin(time * 2 + i) * 14) % (viewW + 120) + viewW + 120) % (viewW + 120) - 60;
      ctx.fillRect(rx, lakeY + 7 + (i % 3) * 7, 32, 2.5);
    }
    const brX = 480 - camX * 0.24;
    ctx.fillStyle = night ? '#3F4B6E' : '#F2E7D8';
    ctx.beginPath();
    ctx.moveTo(brX - 110, horizonY);
    ctx.quadraticCurveTo(brX, lakeY - 26, brX + 110, horizonY);
    ctx.lineTo(brX + 80, horizonY);
    ctx.quadraticCurveTo(brX, lakeY - 4, brX - 80, horizonY);
    ctx.closePath();
    ctx.fill();
  } else if (sid === 'street_culture') {
    // === PHỐ CỔ GIANG NAM: TƯỜNG TRẮNG MÁI NGÓI XÁM MÃ ĐẦU TƯỜNG (马头墙) + THÁP CỔ ===
    const span = 152;
    const start = Math.floor((camX * 0.3) / span) - 1;
    const cnt = Math.ceil(viewW / span) + 3;
    for (let i = start; i < start + cnt; i++) {
      const mx = i * span - camX * 0.3;
      const s = Math.abs((i * 37 + 11) % 5);
      const mw = 136;
      const mh = 88 + (s % 3) * 24;
      // Tường vôi trắng Giang Nam
      ctx.fillStyle = night ? '#333654' : '#FAF6EE';
      ctx.strokeStyle = night ? 'rgba(18, 16, 30, 0.6)' : INK_SOFT;
      ctx.lineWidth = 1.4;
      ctx.fillRect(mx, horizonY - mh, mw, mh);
      ctx.strokeRect(mx, horizonY - mh, mw, mh);
      // Bậc tường Mã Đầu Tường đặc trưng kiến trúc Huy Châu
      ctx.fillStyle = night ? '#484D6E' : '#535B6B';
      for (let step = 0; step < 3; step++) {
        const sx = mx - 4 + step * 16;
        const sy = horizonY - mh - 14 + step * 6;
        ctx.fillRect(sx, sy, 20, 5);
        ctx.fillRect(mx + mw - 16 - step * 16, sy, 20, 5);
      }
      // Mái ngói âm dương xám xanh
      ctx.fillStyle = night ? '#3F4766' : '#586273';
      ctx.beginPath();
      ctx.moveTo(mx - 8, horizonY - mh + 6);
      ctx.quadraticCurveTo(mx + mw / 2, horizonY - mh - 18, mx + mw + 8, horizonY - mh + 6);
      ctx.closePath();
      ctx.fill();
      // Cửa sổ gỗ hoa văn tròn / vuông ấm đèn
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
  } else if (sid === 'street_nightmarket') {
    // === PHỐ ẨM THỰC & CHỢ ĐÊM: DÃY MÁI NGÓI CỔ CHỒNG LỚP + ĐÈN LỒNG ĐỎ RỰC + BIỂN ẨM THỰC ===
    const span = 148;
    const start = Math.floor((camX * 0.34) / span) - 1;
    const cnt = Math.ceil(viewW / span) + 3;
    // B1.2: Biển neon Chợ Đêm thuần tiếng Việt (ngoài Khu Người Hoa / Khu Học)
  const signs = ['Ẩm Thực', 'Đồ Nướng', 'Trà Chanh', 'Chợ Đêm', 'Ăn Vặt', 'Bánh Kếp'];
    for (let i = start; i < start + cnt; i++) {
      const mx = i * span - camX * 0.34;
      const s = Math.abs((i * 29 + 5) % 6);
      const mw = 138;
      const mh = 96 + (s % 3) * 22;
      ctx.fillStyle = night ? '#3C233D' : '#F4DFD0';
      ctx.strokeStyle = night ? 'rgba(20, 12, 28, 0.5)' : INK_SOFT;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(mx, horizonY - mh, mw, mh, [6, 6, 0, 0]);
      ctx.fill();
      ctx.stroke();

      // Mái ngói đỏ trầm 2 tầng
      ctx.fillStyle = night ? '#7D283E' : '#C94456';
      ctx.beginPath();
      ctx.moveTo(mx - 10, horizonY - mh + 8);
      ctx.quadraticCurveTo(mx + mw / 2, horizonY - mh - 18, mx + mw + 10, horizonY - mh + 8);
      ctx.closePath();
      ctx.fill();

      // Biển hiệu neon ẩm thực Hoa ngữ lung linh
      const signBg = s % 2 === 0 ? '#EE4B6A' : '#F59414';
      ctx.save();
      if (night) {
        ctx.shadowColor = signBg;
        ctx.shadowBlur = 12;
      }
      ctx.fillStyle = signBg;
      ctx.beginPath();
      ctx.roundRect(mx + mw - 26, horizonY - mh + 18, 20, 44, 5);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#FFF9DB';
      ctx.font = '700 11px "Noto Sans SC", sans-serif';
      ctx.textAlign = 'center';
      const txt = signs[s % signs.length];
      ctx.fillText(txt[0], mx + mw - 16, horizonY - mh + 35);
      ctx.fillText(txt[1], mx + mw - 16, horizonY - mh + 52);

      // Hàng đèn lồng nhỏ treo dọc hiên trung cảnh
      for (let lx = mx + 20; lx < mx + mw - 24; lx += 28) {
        ctx.fillStyle = night ? '#FF6B6B' : '#EE5270';
        ctx.beginPath();
        ctx.ellipse(lx, horizonY - mh + 14, 5.5, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();
        if (night) {
          ctx.fillStyle = 'rgba(255, 180, 90, 0.22)';
          ctx.beginPath();
          ctx.arc(lx, horizonY - mh + 14, 14, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Cửa sổ ấm áp
      ctx.fillStyle = night ? '#FFD97D' : 'rgba(255, 224, 160, 0.72)';
      for (const ox of [22, 62]) {
        ctx.beginPath();
        ctx.roundRect(mx + ox, horizonY - mh + 34, 24, 18, 4);
        ctx.fill();
      }
    }
  } else if (sid === 'street_station') {
    // === NHÀ GA CAO TỐC LIÊN THÀNH: MÁI VÒM THÉP KÍNH HIỆN ĐẠI + TÀU CAO TỐC FUXING (复兴号) ===
    const domeX = 640 - camX * 0.2;
    ctx.fillStyle = night ? '#24355C' : '#D5E9FA';
    ctx.strokeStyle = night ? '#486599' : '#8EB5D8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(domeX - 240, horizonY);
    ctx.quadraticCurveTo(domeX, horizonY - 195, domeX + 240, horizonY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Khung vòm thép
    for (let k = -3; k <= 3; k++) {
      ctx.beginPath();
      ctx.moveTo(domeX + k * 56, horizonY);
      ctx.quadraticCurveTo(domeX + k * 28, horizonY - 125, domeX, horizonY - 148);
      ctx.stroke();
    }

    // Cầu cạn tàu cao tốc + Đoàn tàu Fuxing mũi nhọn trắng-đỏ lướt êm!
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
    const tx = ((time * 145 - camX * 0.4) % trainSpan + trainSpan) % trainSpan - 320;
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
    // === PHỐ MUA SẮM THỜI TRANG: BOUTIQUE KÍNH PASTEL + MÁI VÒM MALL + BIỂN THỜI TRANG ===
    const mallX = 720 - camX * 0.18;
    ctx.fillStyle = night ? '#382554' : '#FCE2EC';
    ctx.beginPath();
    ctx.arc(mallX, horizonY - 40, 128, Math.PI, 0);
    ctx.lineTo(mallX + 128, horizonY);
    ctx.lineTo(mallX - 128, horizonY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = night ? '#694A94' : '#F2A2BF';
    ctx.lineWidth = 2;
    ctx.stroke();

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
      // Dải trang trí pastel trên nóc boutique
      ctx.fillStyle = trimCols[s % trimCols.length];
      ctx.fillRect(mx + 4, horizonY - mh + 6, mw - 8, 8);
      // Cửa kính lớn trưng bày thời trang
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
    // === KHU HỌC VIỆN: THÁP ĐỒNG HỒ ĐẠI HỌC + MÁI NGÓI XANH NGỌC + RỪNG THÔNG ===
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
      ctx.beginPath();
      ctx.moveTo(cx, horizonY - 142);
      ctx.lineTo(cx, horizonY - 151);
      ctx.moveTo(cx, horizonY - 142);
      ctx.lineTo(cx + 7, horizonY - 142);
      ctx.stroke();
    }
    // Dãy giảng đường mái ngói xanh ngọc + tán thông xen kẽ
    const span = 166;
    const start = Math.floor((camX * 0.34) / span) - 1;
    const cnt = Math.ceil(viewW / span) + 3;
    for (let i = start; i < start + cnt; i++) {
      const mx = i * span - camX * 0.34;
      const s = Math.abs((i * 31 + 3) % 5);
      if (s === 2) {
        // Cụm cây thông xanh khuôn viên trường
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
    // === KHU GARA & ĐƯỜNG ĐUA: THÁP TRUYỀN HÌNH HIỆN ĐẠI + KHÁN ĐÀI TRƯỜNG ĐUA CÓ CỜ CARO ===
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
    // Khán đài trường đua dài hiện đại dọc đường chân trời
    const span = 230;
    const start = Math.floor((camX * 0.34) / span) - 1;
    const cnt = Math.ceil(viewW / span) + 3;
    for (let i = start; i < start + cnt; i++) {
      const mx = i * span - camX * 0.34;
      const mw = 204;
      const mh = 86;
      ctx.fillStyle = night ? '#253152' : '#DCE7F4';
      ctx.strokeStyle = night ? '#3F5282' : '#9EB4CE';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(mx, horizonY - mh, mw, mh, [12, 12, 0, 0]);
      ctx.fill();
      ctx.stroke();
      // Mái vòm khán đài
      ctx.fillStyle = night ? '#1C4B7A' : '#1AA3E8';
      ctx.beginPath();
      ctx.moveTo(mx - 10, horizonY - mh + 4);
      ctx.quadraticCurveTo(mx + mw / 2, horizonY - mh - 24, mx + mw + 10, horizonY - mh + 4);
      ctx.closePath();
      ctx.fill();
      // Bậc ghế khán giả
      ctx.fillStyle = night ? '#3D4D75' : '#BFD0E3';
      for (let r = 0; r < 3; r++) {
        ctx.fillRect(mx + 14, horizonY - mh + 22 + r * 18, mw - 28, 10);
      }
    }
  } else {
    // === QUẢNG TRƯỜNG NGỌC BẢO (TRUNG TÂM): THÁP NGỌC BẢO + ĐÔ THỊ HIỆN ĐẠI HÒA CỔ PHONG + YUBAO METRO ===
    const px = 660 - camX * 0.2;
    if (px > -140 && px < viewW + 140) {
      for (let t = 0; t < 3; t++) {
        const w = 104 - t * 20;
        const y = horizonY - 72 - t * 44;
        ctx.fillStyle = night ? '#3E3668' : '#F4E2CC';
        ctx.fillRect(px - w * 0.34, y, w * 0.68, 44);
        ctx.fillStyle = night ? '#7E3556' : '#D9647C';
        ctx.beginPath();
        ctx.moveTo(px - w * 0.62, y + 4);
        ctx.quadraticCurveTo(px, y - 20, px + w * 0.62, y + 4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#FFD046';
      ctx.beginPath();
      ctx.arc(px, horizonY - 198, 5, 0, Math.PI * 2);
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
    const trainX = ((time * 72 - camX * 0.42) % trainTotalW + trainTotalW) % trainTotalW - 260;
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
