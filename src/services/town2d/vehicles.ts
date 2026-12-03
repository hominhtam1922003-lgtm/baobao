/**
 * Hệ thống "Lên phụ kiện lái" (Drivable Accessories) cho Phố Yubao 2D.
 *
 * Nguyên lý tách lớp Sandwich:
 *   drawBack(ctx)  →  [Vẽ Bao tại driverSeat / Bạn tại passengerSeat]  →  drawFront(ctx)
 *
 * Nhờ tách lớp back/front, Bao mặc bất kỳ tổ hợp trang phục / mũ / kính / phụ kiện
 * nào từ `public/layers/*.webp` cũng tự động ngồi/đứng khớp vào xe mà không cần vẽ lại đồ!
 * Khi có file ảnh `.webp` tách lớp riêng (`vehicles/<id>-back.webp` & `-front.webp`),
 * chỉ cần thay thân hàm drawBack/drawFront bằng drawImage là giữ nguyên toàn bộ vật lý.
 */

export type VehicleControlMode = 'ground' | 'hover' | 'fly';

export interface SeatAnchor {
  /** Độ lệch X tính theo hướng nhìn sang phải (+1). Tự đảo dấu khi quay trái. */
  x: number;
  /** Độ lệch Y tính từ chân đế phương tiện lên trên (số âm = cao hơn mặt đất). */
  y: number;
  /** Tỉ lệ kích thước Bao khi ngồi/đứng trên phương tiện. */
  scale: number;
}

export interface VehicleSpec {
  id: string;
  nameVi: string;
  nameZh: string;
  pinyin: string;
  emoji: string;
  mode: VehicleControlMode;
  maxSpeed: number;
  accel: number;
  friction: number;
  /** Mức nghiêng thân xe khi tăng tốc (radian). */
  tiltAmount: number;
  /** Nhịp nhún nhẹ khi chạy (px). */
  bobAmp: number;
  actionLabel: string;
  actionBubble: { zh: string; py: string; vi: string };
  driverSeat: SeatAnchor;
  passengerSeat?: SeatAnchor;
  /** Độ cao mặt đất mặc định khi ở chế độ hover/fly (px). */
  baseHoverY: number;
}

export interface VehicleDrawState {
  time: number;
  speedRatio: number;
  wheelAngle: number;
  boostTimer: number;
  altitude: number;
}

export const TOWN_VEHICLES: VehicleSpec[] = [
  {
    id: 'xe-dap',
    nameVi: 'Xe đạp tre xanh',
    nameZh: '自行车',
    pinyin: 'zì xíng chē',
    emoji: '🚲',
    mode: 'ground',
    maxSpeed: 260,
    accel: 950,
    friction: 6.5,
    tiltAmount: 0.05,
    bobAmp: 2.5,
    actionLabel: 'Bấm chuông',
    actionBubble: { zh: '叮铃铃！借过一下！', py: 'Dīng líng líng! Jiè guò yí xià!', vi: 'Kính coong! Cho qua chút nha!' },
    driverSeat: { x: -4, y: -38, scale: 0.86 },
    baseHoverY: 0,
  },
  {
    id: 'xe-may',
    nameVi: 'Xe máy đỏ dạo phố',
    nameZh: '摩托车',
    pinyin: 'mó tuō chē',
    emoji: '🛵',
    mode: 'ground',
    maxSpeed: 400,
    accel: 1350,
    friction: 5.2,
    tiltAmount: 0.11,
    bobAmp: 2,
    actionLabel: 'Bốc ga',
    actionBubble: { zh: '出发啦！好快呀！', py: 'Chū fā la! Hǎo kuài ya!', vi: 'Xuất phát nào! Nhanh quá đi!' },
    driverSeat: { x: -6, y: -42, scale: 0.86 },
    baseHoverY: 0,
  },
  {
    id: 'xe-hoi',
    nameVi: 'Ô tô mui trần 2 chỗ',
    nameZh: '敞篷车',
    pinyin: 'chǎng péng chē',
    emoji: '🚗',
    mode: 'ground',
    maxSpeed: 450,
    accel: 1250,
    friction: 4.4,
    tiltAmount: 0.04,
    bobAmp: 1.5,
    actionLabel: 'Bấm còi',
    actionBubble: { zh: '嘀嘀！上车一起兜风吧！', py: 'Dī dī! Shàng chē yì qǐ dōu fēng ba!', vi: 'Bíp bíp! Lên xe đi hóng gió nào!' },
    driverSeat: { x: 14, y: -28, scale: 0.84 },
    passengerSeat: { x: -24, y: -28, scale: 0.82 },
    baseHoverY: 0,
  },
  {
    id: 'thuyen-rong',
    nameVi: 'Thuyền rồng lễ hội',
    nameZh: '龙舟',
    pinyin: 'lóng zhōu',
    emoji: '🐉',
    mode: 'hover',
    maxSpeed: 340,
    accel: 900,
    friction: 3.6,
    tiltAmount: 0.06,
    bobAmp: 6,
    actionLabel: 'Đánh trống hội',
    actionBubble: { zh: '咚咚锵！端午快乐！', py: 'Dōng dōng qiāng! Duān wǔ kuài lè!', vi: 'Tùng tùng xèng! Lễ hội vui vẻ!' },
    driverSeat: { x: 8, y: -28, scale: 0.84 },
    passengerSeat: { x: -28, y: -28, scale: 0.82 },
    baseHoverY: 14,
  },
  {
    id: 'khinh-khi-cau',
    nameVi: 'Khinh khí cầu sọc đỏ',
    nameZh: '热气球',
    pinyin: 'rè qì qiú',
    emoji: '🎈',
    mode: 'fly',
    maxSpeed: 245,
    accel: 680,
    friction: 3.0,
    tiltAmount: 0.08,
    bobAmp: 7,
    actionLabel: 'Thổi lửa bay cao',
    actionBubble: { zh: '飞起来了！风景真美！', py: 'Fēi qǐ lái le! Fēng jǐng zhēn měi!', vi: 'Bay lên rồi! Phong cảnh đẹp quá!' },
    driverSeat: { x: 0, y: -32, scale: 0.78 },
    baseHoverY: 90,
  },
  {
    id: 'ngu-kiem',
    nameVi: 'Ngự kiếm lá tre',
    nameZh: '御剑飞行',
    pinyin: 'yù jiàn fēi xíng',
    emoji: '⚔️',
    mode: 'fly',
    maxSpeed: 430,
    accel: 1400,
    friction: 4.0,
    tiltAmount: 0.12,
    bobAmp: 5,
    actionLabel: 'Lướt kiếm khí',
    actionBubble: { zh: '御剑飞行！一起去长安！', py: 'Yù jiàn fēi xíng! Yì qǐ qù Cháng ān!', vi: 'Ngự kiếm phi hành! Đi Trường An thôi!' },
    driverSeat: { x: 0, y: -24, scale: 0.9 },
    baseHoverY: 75,
  },
];

export const VEHICLE_BY_ID = new Map(TOWN_VEHICLES.map((v) => [v.id, v]));

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawWheel(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, angle: number, rimColor = '#FFE6A7') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  // Lốp
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = '#2B2638';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#181422';
  ctx.stroke();
  // Vành
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
  ctx.fillStyle = rimColor;
  ctx.fill();
  // Nan hoa để thấy rõ độ quay
  ctx.strokeStyle = '#6A637B';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * -r * 0.56, Math.sin(a) * -r * 0.56);
    ctx.lineTo(Math.cos(a) * r * 0.56, Math.sin(a) * r * 0.56);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();
}

/**
 * Vẽ LỚP SAU (nằm sau lưng Bao) của phương tiện — tọa độ (0,0) là tâm đáy xe, mặt xe hướng sang PHẢI.
 */
export function drawVehicleBack(ctx: CanvasRenderingContext2D, vehicleId: string, st: VehicleDrawState) {
  ctx.save();
  switch (vehicleId) {
    case 'xe-dap': {
      // Bánh sau & bánh trước + khung xe tre phía sau
      drawWheel(ctx, -34, -18, 17, st.wheelAngle, '#E3F8F3');
      drawWheel(ctx, 34, -18, 17, st.wheelAngle, '#E3F8F3');
      ctx.strokeStyle = '#15B89A';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-34, -18);
      ctx.lineTo(-4, -18);
      ctx.lineTo(24, -44);
      ctx.lineTo(-14, -42);
      ctx.closePath();
      ctx.stroke();
      // Yên xe
      ctx.fillStyle = '#8B5A2B';
      roundedRect(ctx, -24, -48, 22, 8, 4);
      ctx.fill();
      // Giỏ tre trước đầu xe
      ctx.fillStyle = '#E5B26E';
      ctx.strokeStyle = '#9C6B30';
      ctx.lineWidth = 2;
      roundedRect(ctx, 26, -54, 20, 17, 5);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'xe-may': {
      // Ống bô + bánh sau + yên dài
      ctx.fillStyle = '#9AA0B5';
      roundedRect(ctx, -56, -24, 24, 9, 4);
      ctx.fill();
      drawWheel(ctx, -34, -17, 16, st.wheelAngle, '#FFD9DF');
      drawWheel(ctx, 35, -17, 16, st.wheelAngle, '#FFD9DF');
      // Yên da nâu
      ctx.fillStyle = '#6B4226';
      roundedRect(ctx, -36, -46, 40, 12, 6);
      ctx.fill();
      // Tay lái phía sau
      ctx.strokeStyle = '#534B66';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(24, -56);
      ctx.lineTo(14, -58);
      ctx.stroke();
      break;
    }

    case 'xe-hoi': {
      // Khoang ghế trong + lưng ghế nâu + kính chắn gió phía sau
      ctx.fillStyle = '#C98A1A';
      roundedRect(ctx, -58, -46, 114, 28, 14);
      ctx.fill();
      // Tựa ghế sau & ghế lái
      ctx.fillStyle = '#8B5228';
      roundedRect(ctx, -46, -58, 14, 26, 6);
      ctx.fill();
      roundedRect(ctx, -8, -58, 14, 26, 6);
      ctx.fill();
      break;
    }

    case 'thuyen-rong': {
      // Hào quang sóng nước phía dưới
      ctx.fillStyle = 'rgba(26, 163, 232, 0.22)';
      ctx.beginPath();
      ctx.ellipse(0, 4, 72, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      // Thành thuyền sau
      ctx.fillStyle = '#A8243B';
      roundedRect(ctx, -64, -36, 122, 22, 10);
      ctx.fill();
      // Đuôi rồng uốn cong
      ctx.fillStyle = '#F5B82E';
      ctx.beginPath();
      ctx.moveTo(-60, -24);
      ctx.quadraticCurveTo(-84, -44, -74, -62);
      ctx.quadraticCurveTo(-64, -44, -52, -32);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'khinh-khi-cau': {
      // Dây treo từ giỏ lên quả cầu
      ctx.strokeStyle = '#A47544';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-22, -46);
      ctx.lineTo(-30, -104);
      ctx.moveTo(22, -46);
      ctx.lineTo(30, -104);
      ctx.stroke();

      // Ngọn lửa đốt khí khi bay/boost
      const flameH = st.boostTimer > 0 ? 24 : 11 + Math.sin(st.time * 12) * 3;
      ctx.fillStyle = '#FF9F1C';
      ctx.beginPath();
      ctx.moveTo(-7, -96);
      ctx.quadraticCurveTo(0, -96 - flameH, 7, -96);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFF3B0';
      ctx.beginPath();
      ctx.moveTo(-3.5, -96);
      ctx.quadraticCurveTo(0, -96 - flameH * 0.65, 3.5, -96);
      ctx.closePath();
      ctx.fill();

      // Quả cầu sọc đỏ-kem đất nặn
      ctx.save();
      ctx.translate(0, -158);
      ctx.beginPath();
      ctx.arc(0, 0, 56, 0, Math.PI * 2);
      ctx.fillStyle = '#EE5270';
      ctx.fill();
      // Sọc kem giữa
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 56, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#FFF6DF';
      ctx.fill();
      // Sọc đỏ mảnh tâm
      ctx.beginPath();
      ctx.ellipse(0, 0, 9, 56, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#EE5270';
      ctx.fill();
      // Đai vàng trang trí
      ctx.strokeStyle = '#F5B82E';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 56, 0.25, Math.PI - 0.25);
      ctx.stroke();
      // Highlight bóng đất nặn
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.ellipse(-22, -20, 12, 22, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Lòng giỏ mây phía sau Bao
      ctx.fillStyle = '#8F5B2C';
      roundedRect(ctx, -28, -48, 56, 40, 10);
      ctx.fill();
      break;
    }

    case 'ngu-kiem': {
      // Vầng kiếm khí ngọc bích tỏa sáng phía sau
      const glow = ctx.createRadialGradient(0, -14, 6, 0, -14, 72);
      glow.addColorStop(0, 'rgba(21, 184, 154, 0.55)');
      glow.addColorStop(0.55, 'rgba(26, 163, 232, 0.22)');
      glow.addColorStop(1, 'rgba(21, 184, 154, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(0, -14, 76, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      // Vệt gió khi lướt
      if (Math.abs(st.speedRatio) > 0.15 || st.boostTimer > 0) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-48, -14);
        ctx.lineTo(-92 - st.boostTimer * 40, -14);
        ctx.moveTo(-40, -8);
        ctx.lineTo(-78, -6);
        ctx.stroke();
      }
      break;
    }
  }
  ctx.restore();
}

/**
 * Vẽ LỚP TRƯỚC (che nửa người dưới của Bao để tạo cảm giác NGỒI TRONG / CƯỠI TRÊN xe thật).
 */
export function drawVehicleFront(ctx: CanvasRenderingContext2D, vehicleId: string, st: VehicleDrawState) {
  ctx.save();
  switch (vehicleId) {
    case 'xe-dap': {
      // Càng trước + ghi đông + bàn đạp phía trước chân Bao
      ctx.strokeStyle = '#0E967D';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(34, -18);
      ctx.lineTo(22, -56);
      ctx.lineTo(14, -58);
      ctx.stroke();
      // Đĩa xích + bàn đạp quay
      const px = -4 + Math.cos(st.wheelAngle) * 10;
      const py = -18 + Math.sin(st.wheelAngle) * 10;
      ctx.beginPath();
      ctx.arc(-4, -18, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#F5B82E';
      ctx.fill();
      ctx.strokeStyle = '#2B2638';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-4, -18);
      ctx.lineTo(px, py);
      ctx.stroke();
      // Chuông nhỏ màu vàng
      ctx.fillStyle = st.boostTimer > 0 ? '#FFE169' : '#F5B82E';
      ctx.beginPath();
      ctx.arc(20, -59, 4.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'xe-may': {
      // Yếm trước & thân xe máy đỏ bóng loáng che chân Bao
      ctx.fillStyle = '#EE5270';
      ctx.strokeStyle = '#B82946';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-44, -22);
      ctx.quadraticCurveTo(-48, -42, -24, -40);
      ctx.lineTo(6, -24);
      ctx.lineTo(22, -52);
      ctx.quadraticCurveTo(38, -54, 42, -32);
      ctx.lineTo(44, -18);
      ctx.lineTo(-44, -18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Highlight đất nặn trắng
      ctx.fillStyle = 'rgba(255,255,255,0.32)';
      roundedRect(ctx, -32, -35, 22, 6, 3);
      ctx.fill();
      // Đèn pha trước
      ctx.fillStyle = st.boostTimer > 0 ? '#FFF3B0' : '#FFE169';
      ctx.beginPath();
      ctx.ellipse(38, -44, 6, 8, 0.2, 0, Math.PI * 2);
      ctx.fill();
      if (st.boostTimer > 0) {
        ctx.fillStyle = 'rgba(255, 243, 176, 0.35)';
        ctx.beginPath();
        ctx.moveTo(43, -48);
        ctx.lineTo(110, -64);
        ctx.lineTo(110, -24);
        ctx.lineTo(43, -40);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }

    case 'xe-hoi': {
      // Thân xe mui trần vàng đất nặn (che từ eo Bao trở xuống — Bao + Bạn ngồi lọt hẳn bên trong!)
      ctx.fillStyle = '#FFC83D';
      ctx.strokeStyle = '#D49A0E';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-64, -16);
      ctx.lineTo(-64, -36);
      ctx.quadraticCurveTo(-62, -46, -46, -46);
      ctx.lineTo(-34, -42);
      ctx.lineTo(30, -42);
      ctx.quadraticCurveTo(58, -42, 66, -26);
      ctx.lineTo(66, -16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Kính chắn gió nghiêng đẹp mắt
      ctx.strokeStyle = '#E5A910';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(28, -42);
      ctx.lineTo(18, -62);
      ctx.stroke();
      ctx.fillStyle = 'rgba(213, 240, 255, 0.55)';
      ctx.beginPath();
      ctx.moveTo(26, -42);
      ctx.lineTo(18, -60);
      ctx.lineTo(24, -60);
      ctx.lineTo(33, -42);
      ctx.closePath();
      ctx.fill();

      // Tay nắm cửa + vệt bóng
      ctx.fillStyle = 'rgba(255,255,255,0.42)';
      roundedRect(ctx, -46, -37, 86, 6, 3);
      ctx.fill();
      ctx.fillStyle = '#D49A0E';
      roundedRect(ctx, -4, -32, 12, 4, 2);
      ctx.fill();

      // Đèn pha & tia sáng khi bấm còi
      ctx.fillStyle = '#FFF9D6';
      ctx.beginPath();
      ctx.ellipse(62, -28, 5, 7, 0.1, 0, Math.PI * 2);
      ctx.fill();
      if (st.boostTimer > 0) {
        ctx.fillStyle = 'rgba(255, 243, 176, 0.42)';
        ctx.beginPath();
        ctx.moveTo(67, -33);
        ctx.lineTo(148, -55);
        ctx.lineTo(148, -4);
        ctx.lineTo(67, -22);
        ctx.closePath();
        ctx.fill();
      }

      // 2 bánh xe mũm mĩm phía trước
      drawWheel(ctx, -38, -14, 15, st.wheelAngle, '#FFF4D2');
      drawWheel(ctx, 40, -14, 15, st.wheelAngle, '#FFF4D2');
      break;
    }

    case 'thuyen-rong': {
      // Thân thuyền rồng đỏ-vàng có họa tiết vảy rồng
      ctx.fillStyle = '#EE5270';
      ctx.strokeStyle = '#B82946';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-62, -28);
      ctx.lineTo(58, -28);
      ctx.quadraticCurveTo(50, -6, 32, -6);
      ctx.lineTo(-40, -6);
      ctx.quadraticCurveTo(-58, -6, -62, -28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Viền vàng vảy rồng
      ctx.fillStyle = '#F5B82E';
      for (let x = -44; x <= 34; x += 16) {
        ctx.beginPath();
        ctx.arc(x, -17, 6, 0, Math.PI);
        ctx.fill();
      }

      // Đầu rồng oai phong phía mũi thuyền
      ctx.fillStyle = '#F5B82E';
      ctx.strokeStyle = '#C98A1A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(52, -24);
      ctx.quadraticCurveTo(72, -32, 74, -52);
      ctx.quadraticCurveTo(86, -46, 82, -32);
      ctx.quadraticCurveTo(72, -14, 50, -12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Mắt rồng
      ctx.fillStyle = '#1F1B2E';
      ctx.beginPath();
      ctx.arc(71, -40, 3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'khinh-khi-cau': {
      // Mặt trước giỏ mây đan (che nửa thân dưới của Bao bên trong giỏ!)
      ctx.fillStyle = '#D99B52';
      ctx.strokeStyle = '#9C6B30';
      ctx.lineWidth = 2.5;
      roundedRect(ctx, -28, -36, 56, 34, 9);
      ctx.fill();
      ctx.stroke();
      // Sọc đan mây ngang
      ctx.strokeStyle = 'rgba(130, 82, 34, 0.45)';
      ctx.lineWidth = 2;
      for (let y = -26; y <= -10; y += 8) {
        ctx.beginPath();
        ctx.moveTo(-25, y);
        ctx.lineTo(25, y);
        ctx.stroke();
      }
      // Viền miệng giỏ
      ctx.fillStyle = '#B87B3B';
      roundedRect(ctx, -31, -40, 62, 8, 4);
      ctx.fill();
      break;
    }

    case 'ngu-kiem': {
      // Thanh kiếm ngọc bích + lá tre bay dưới chân Bao
      ctx.fillStyle = '#15B89A';
      ctx.strokeStyle = '#0B6E5B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-48, -14);
      ctx.lineTo(44, -19);
      ctx.lineTo(66, -14);
      ctx.lineTo(44, -9);
      ctx.lineTo(-48, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Sống kiếm sáng trắng
      ctx.strokeStyle = '#D9FFF5';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-36, -14);
      ctx.lineTo(54, -14);
      ctx.stroke();
      // Chuôi kiếm vàng + tua đỏ bay phất phơ
      ctx.fillStyle = '#F5B82E';
      roundedRect(ctx, -56, -24, 9, 20, 4);
      ctx.fill();
      roundedRect(ctx, -70, -17, 16, 6, 3);
      ctx.fill();
      const tasselWave = Math.sin(st.time * 10) * 5;
      ctx.strokeStyle = '#EE5270';
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-70, -14);
      ctx.quadraticCurveTo(-82, -14 + tasselWave, -92, -10 - tasselWave * 0.6);
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}
