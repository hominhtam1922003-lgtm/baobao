/**
 * Module Mỹ Thuật Đường Phố Cao Cấp (`streetProps.ts` — Task A3, A4, A6, C2–C5):
 * - A3: Cổng Paifang / Cổng Chủ Đề 2 tầng có trụ đá chạm, đấu củng & đèn lồng đung đưa
 * - A4: Cây Anime 6 loài có chạc cành lộ ra, vân vỏ gỗ & tán lá tỉa khóm 4 tông (KHÔNG còn 5 hình tròn!)
 * - A6: 12 mẫu nhà phố trang trí 1.5–3 tầng xen kẽ nhà chức năng tạo nhịp phố dày dặn
 * - Đạo cụ đường đua Gara đa dạng (thay thế 15 bảng bản đồ trùng lặp)
 * - Xe đẩy hàng rong, sạp Chợ Đêm rực đèn, chim bồ câu & mèo phố tương tác
 */

import { drawTownhouseSpriteIfAvailable } from './assetLoader';
import { isChineseEnvScene, type SceneId, type ScenePortal } from './worldMaps';

const INK = '#3B2A2E';

export type DetailedTreeSpecies =
  | 'banyan_green'
  | 'sakura_bloom'
  | 'bamboo_grove'
  | 'ginkgo_gold'
  | 'willow_lake'
  | 'osmanthus_autumn';

// ============================================================================
// A3. CỔNG CHUYỂN KHU PAIFANG / CỔNG CHỦ ĐỀ 2 TẦNG CHI TIẾT
// ============================================================================
export function drawThemedDistrictGate(
  ctx: CanvasRenderingContext2D,
  p: ScenePortal,
  night: boolean,
  time: number,
  isNear: boolean,
  drawPill: (ctx: CanvasRenderingContext2D, x: number, y: number, text: string, bg: string, fg: string) => void,
) {
  const tgt = p.targetScene;
  const isRace = tgt === 'street_garage';
  const isStation = tgt === 'street_station';
  const isLake = tgt === 'street_lakeside';
  const isShop = tgt === 'street_shopping';
  const isNightMkt = tgt === 'street_nightmarket';

  const pillarCol = isRace
    ? '#2A3F6E'
    : isStation
      ? '#2C5C8F'
      : isLake
        ? '#1C7C68'
        : isShop
          ? '#D94B72'
          : '#B8293D';
  const roofMain = isRace
    ? '#1AA3E8'
    : isStation
      ? '#2B8AD9'
      : isLake
        ? '#159E82'
        : isShop
          ? '#EE5270'
          : isNightMkt
            ? '#D93848'
            : p.accent;
  const roofTrim = '#FFD65A';
  const sway = Math.sin(time * 2.4 + p.x * 0.01) * 2.2;

  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.lineJoin = 'round';

  // Bóng đổ rộng dưới chân cổng
  ctx.fillStyle = 'rgba(24, 16, 36, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 5, 86, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  // Thảm sáng chỉ đường trên vỉa hè
  const padGlow = ctx.createRadialGradient(0, 14, 4, 0, 14, 46);
  padGlow.addColorStop(0, isNear ? 'rgba(255, 224, 90, 0.92)' : 'rgba(255, 212, 82, 0.45)');
  padGlow.addColorStop(1, 'rgba(255, 212, 82, 0)');
  ctx.fillStyle = padGlow;
  ctx.beginPath();
  ctx.ellipse(0, 14, 46, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // 2 trụ phụ ngoài (nhỏ hơn) + 2 trụ chính giữa (Tam Quan Paifang bề thế!)
  for (const [px, h, w] of [
    [-70, 118, 10],
    [60, 118, 10],
    [-48, 158, 14],
    [34, 158, 14],
  ] as const) {
    // Trụ cột có ánh sáng nổi 2 tông
    ctx.fillStyle = pillarCol;
    ctx.beginPath();
    ctx.roundRect(px, -h, w, h, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(px + 2, -h + 4, Math.max(2, w * 0.28), h - 22);

    // Chân đá chạm bảo cổ thạch 2 bậc
    ctx.fillStyle = '#EAE0D2';
    ctx.beginPath();
    ctx.roundRect(px - 4, -18, w + 8, 18, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#D5C7B6';
    ctx.fillRect(px - 2, -9, w + 4, 4);
  }

  // Mái phụ 2 bên cánh
  for (const side of [-1, 1]) {
    const cx = side * 59;
    ctx.fillStyle = roofMain;
    ctx.beginPath();
    ctx.moveTo(cx - 22, -112);
    ctx.quadraticCurveTo(cx, -130, cx + 22, -112);
    ctx.lineTo(cx + 18, -106);
    ctx.lineTo(cx - 18, -106);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Đèn lồng đỏ treo 2 bên cánh cổng
    const lx = cx + side * 8 + sway * 0.6;
    const ly = -94;
    if (night) {
      const lg = ctx.createRadialGradient(lx, ly, 2, lx, ly, 22);
      lg.addColorStop(0, 'rgba(255, 195, 95, 0.72)');
      lg.addColorStop(1, 'rgba(255, 195, 95, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(lx, ly, 22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#FFD046';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx + side * 8, -106);
    ctx.lineTo(lx, ly - 8);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.fillStyle = '#EE3D55';
    ctx.beginPath();
    ctx.ellipse(lx, ly, 7, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFD046';
    ctx.fillRect(lx - 4, ly - 9, 8, 2.5);
    ctx.fillRect(lx - 3.5, ly + 8, 7, 2.5);
  }

  // Xà ngang chạm đấu củng (斗拱) giữa 2 trụ chính
  ctx.fillStyle = '#4E2E26';
  ctx.beginPath();
  ctx.roundRect(-52, -142, 104, 18, 3);
  ctx.fill();
  ctx.stroke();
  // Hoa văn vàng / caro trên xà ngang
  if (isRace) {
    for (let x = -48; x < 48; x += 12) {
      ctx.fillStyle = Math.round((x + 48) / 12) % 2 === 0 ? '#FFFFFF' : '#1E2336';
      ctx.fillRect(x, -138, 12, 10);
    }
  } else {
    ctx.fillStyle = roofTrim;
    for (let x = -42; x <= 38; x += 16) {
      ctx.fillRect(x, -138, 8, 4);
    }
  }

  // Mái chính 2 tầng uốn lượn ngói lưu ly có sóng ngói & đầu đao cong!
  for (const [rw, ry, rh] of [
    [122, -144, 24],
    [82, -168, 22],
  ] as const) {
    ctx.fillStyle = roofMain;
    ctx.beginPath();
    ctx.moveTo(-rw / 2 - 12, ry + 4);
    ctx.quadraticCurveTo(-rw * 0.25, ry - rh * 0.72, 0, ry - rh);
    ctx.quadraticCurveTo(rw * 0.25, ry - rh * 0.72, rw / 2 + 12, ry + 4);
    ctx.quadraticCurveTo(0, ry - 4, -rw / 2 - 12, ry + 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Gân ngói mảnh
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.2;
    for (let gx = -rw * 0.42; gx <= rw * 0.42; gx += 12) {
      ctx.beginPath();
      ctx.moveTo(gx * 0.65, ry - rh + 5);
      ctx.lineTo(gx, ry + 1);
      ctx.stroke();
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.7;
    // Bờ nóc vàng có 2 viên châu đầu nóc
    ctx.fillStyle = roofTrim;
    ctx.fillRect(-rw * 0.32, ry - rh - 3, rw * 0.64, 4.5);
    ctx.strokeRect(-rw * 0.32, ry - rh - 3, rw * 0.64, 4.5);
  }

  // Biển hoành phi cổng khu: CHỈ dùng chữ Hán cho cổng vào Khu Người Hoa / Khu Học Tiếng Trung; còn lại 100% tiếng Việt!
  const gateAllowZh = isChineseEnvScene(p.targetScene) && Boolean(p.labelZh);
  const gateSignText = gateAllowZh ? p.labelZh : p.labelVi.replace(/^Sang |^Về /, '');
  ctx.font = gateAllowZh ? '700 13px "Noto Sans SC", sans-serif' : '800 11px "Be Vietnam Pro", sans-serif';
  const gw = Math.max(92, ctx.measureText(gateSignText).width + 22);
  ctx.fillStyle = '#472622';
  ctx.strokeStyle = '#FFD65A';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(-gw / 2, -153, gw, 24, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFE999';
  ctx.textAlign = 'center';
  ctx.fillText(gateSignText, 0, -136);

  const pulse = Math.sin(time * 4.2) * 2.5;
  drawPill(ctx, 0, -206 + pulse * 0.4, `${p.emoji} ${p.labelVi}`, p.accent, '#FFFFFF');
  ctx.restore();
}

// ============================================================================
// A4. CÂY ANIME 6 LOÀI NHIỀU CHI TIẾT (CHẠC CÀNH, VÂN VỎ, KHÓM LÁ 4 TÔNG)
// ============================================================================
export function drawDetailedTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  species: DetailedTreeSpecies,
  night: boolean,
  time: number,
  scale = 1,
) {
  ctx.save();
  ctx.translate(x, groundY);
  ctx.scale(scale, scale);
  const sway = Math.sin(time * 1.5 + x * 0.014) * 2.0;

  // Bóng đổ mềm trên vỉa hè
  ctx.fillStyle = 'rgba(28, 18, 38, 0.16)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 42, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  if (species === 'bamboo_grove') {
    // Khóm tre 5 thân có đốt sáng, lá tre tỉa nhọn nhiều tầng + đá cảnh gốc tre
    ctx.fillStyle = night ? '#3E465E' : '#D2C8BA';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(-10, -2, 16, 7, 0, 0, Math.PI * 2);
    ctx.ellipse(14, -1, 13, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const stalks = [
      { ox: -18, h: 102, tilt: -0.06 },
      { ox: -8, h: 128, tilt: -0.02 },
      { ox: 2, h: 138, tilt: 0.01 },
      { ox: 12, h: 116, tilt: 0.04 },
      { ox: 20, h: 92, tilt: 0.07 },
    ];
    for (const s of stalks) {
      ctx.save();
      ctx.translate(s.ox, -2);
      ctx.rotate(s.tilt + sway * 0.007);
      ctx.fillStyle = night ? '#1E5E4F' : '#2BB383';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-4, -s.h, 8, s.h, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = night ? '#3F9680' : '#96F4CE';
      for (let y = -16; y > -s.h + 10; y -= 20) ctx.fillRect(-4, y, 8, 2.4);
      // Chùm lá tre tỉa nhọn
      ctx.fillStyle = night ? '#1C5748' : '#21996F';
      for (const side of [-1, 1]) {
        for (const ly of [-s.h + 10, -s.h + 26, -s.h + 44]) {
          ctx.beginPath();
          ctx.ellipse(side * 12, ly, 14, 3.8, side * 0.36, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.fillStyle = night ? '#3A8772' : '#73E8B4';
      ctx.beginPath();
      ctx.ellipse(-9, -s.h + 8, 10, 2.8, -0.32, 0, Math.PI * 2);
      ctx.ellipse(10, -s.h + 12, 10, 2.8, 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  // Bồn đá có hoa nhỏ & bụi cỏ viền gốc
  ctx.fillStyle = night ? '#48425E' : '#E6D8C5';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-28, -9, 56, 13, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = night ? '#332F47' : '#C9B9A4';
  ctx.fillRect(-26, -2, 52, 4);
  ctx.fillStyle = night ? '#244F42' : '#45B874';
  for (const bx of [-17, -6, 7, 18]) {
    ctx.beginPath();
    ctx.ellipse(bx, -10, 7.5, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = species === 'ginkgo_gold' ? '#FFE066' : '#FF8FAB';
  for (const [fx, fy] of [[-18, -11], [-8, -12], [10, -11], [19, -10]] as const) {
    ctx.beginPath();
    ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Thân cây có rễ loe + vân gỗ + chạc cành chữ Y vươn lên trong tán!
  const trunkBase = night ? '#4E3225' : '#855336';
  const trunkLight = night ? '#694534' : '#AA704C';
  ctx.fillStyle = trunkBase;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(-11, -8);
  ctx.quadraticCurveTo(-6.5, -24, -6.5, -58);
  // Chạc cành trái
  ctx.lineTo(-22, -78);
  ctx.lineTo(-16, -82);
  ctx.lineTo(-2, -65);
  // Chạc cành phải
  ctx.lineTo(18, -80);
  ctx.lineTo(22, -75);
  ctx.lineTo(6.5, -56);
  ctx.quadraticCurveTo(6.5, -24, 11, -8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sớ vân vỏ gỗ sáng bên trái thân
  ctx.strokeStyle = trunkLight;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-3.5, -14);
  ctx.quadraticCurveTo(-2.5, -34, -3, -55);
  ctx.stroke();

  const palMap: Record<
    Exclude<DetailedTreeSpecies, 'bamboo_grove'>,
    { deep: string; mid: string; light: string; hi: string; accent: string }
  > = {
    banyan_green: {
      deep: night ? '#153F38' : '#227D57',
      mid: night ? '#215C50' : '#3AB377',
      light: night ? '#337D6C' : '#6ED99A',
      hi: night ? '#4E9E8B' : '#B5F5C6',
      accent: '#FFE58A',
    },
    sakura_bloom: {
      deep: night ? '#6A2E52' : '#DF6892',
      mid: night ? '#8F426E' : '#FF9EC0',
      light: night ? '#B86694' : '#FFCDE0',
      hi: night ? '#DEA0C2' : '#FFF2F7',
      accent: '#FFFFFF',
    },
    ginkgo_gold: {
      deep: night ? '#704B1B' : '#CC821A',
      mid: night ? '#946824' : '#F2B233',
      light: night ? '#BA8B38' : '#FFD859',
      hi: night ? '#DEBA66' : '#FFF2A6',
      accent: '#FFFBE0',
    },
    willow_lake: {
      deep: night ? '#174840' : '#268C68',
      mid: night ? '#266B5E' : '#4EC48E',
      light: night ? '#3B8F7E' : '#86E2B0',
      hi: night ? '#5CB5A2' : '#C6F7D8',
      accent: '#E0FFE8',
    },
    osmanthus_autumn: {
      deep: night ? '#693424' : '#C25634',
      mid: night ? '#8F4C33' : '#EB7B4A',
      light: night ? '#B86E4B' : '#FFA66B',
      hi: night ? '#DBA074' : '#FFD599',
      accent: '#FFE58A',
    },
  };
  const pal = palMap[species];

  // Vẽ cụm lá dạng đám mây tỉa khóm hữu cơ (scalloped canopy — không còn 5 hình tròn thô!)
  ctx.save();
  ctx.translate(sway, -88);
  const drawCanopyTuft = (cx: number, cy: number, rx: number, ry: number, fill: string, withOutline = false) => {
    ctx.beginPath();
    const lobes = 7;
    for (let i = 0; i < lobes; i++) {
      const a1 = (i / lobes) * Math.PI * 2;
      const a2 = ((i + 0.5) / lobes) * Math.PI * 2;
      const a3 = ((i + 1) / lobes) * Math.PI * 2;
      const x1 = cx + Math.cos(a1) * rx * 0.86;
      const y1 = cy + Math.sin(a1) * ry * 0.86;
      const x2 = cx + Math.cos(a2) * rx * 1.16;
      const y2 = cy + Math.sin(a2) * ry * 1.16;
      const x3 = cx + Math.cos(a3) * rx * 0.86;
      const y3 = cy + Math.sin(a3) * ry * 0.86;
      if (i === 0) ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(x2, y2, x3, y3);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (withOutline) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.65;
      ctx.stroke();
    }
  };

  // Tầng bóng sâu phía dưới
  drawCanopyTuft(-28, 12, 22, 16, pal.deep, true);
  drawCanopyTuft(28, 12, 22, 16, pal.deep, true);
  drawCanopyTuft(0, 14, 28, 18, pal.deep, true);
  // Tầng tán giữa
  drawCanopyTuft(-20, -4, 24, 19, pal.mid, true);
  drawCanopyTuft(20, -4, 23, 18, pal.mid, true);
  drawCanopyTuft(0, -18, 28, 21, pal.mid, true);
  // Tầng ánh nắng ấm trên đỉnh khóm lá
  drawCanopyTuft(-14, -9, 15, 11, pal.light, false);
  drawCanopyTuft(15, -8, 14, 10, pal.light, false);
  drawCanopyTuft(-2, -23, 18, 12, pal.light, false);
  // Điểm lá sáng li ti
  ctx.fillStyle = pal.hi;
  for (const [lx, ly, r] of [
    [-20, -14, 3.2],
    [-8, -28, 4.0],
    [4, -26, 3.4],
    [16, -13, 3.2],
    [-28, 4, 2.8],
    [25, 4, 2.8],
  ] as const) {
    ctx.beginPath();
    ctx.arc(lx, ly, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Hoa / cánh nhỏ điểm xuyết
  ctx.fillStyle = pal.accent;
  for (const [fx, fy] of [[-12, -2], [11, 2], [0, -14], [-22, 10], [20, -10]] as const) {
    ctx.beginPath();
    ctx.arc(fx, fy, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cành liễu rủ mềm mại cho loài `willow_lake`
  if (species === 'willow_lake') {
    ctx.strokeStyle = pal.light;
    ctx.lineWidth = 2.0;
    for (const vx of [-32, -18, -4, 12, 26]) {
      ctx.beginPath();
      ctx.moveTo(vx, 12);
      ctx.quadraticCurveTo(vx + sway * 1.4, 34, vx + sway * 2.2, 54);
      ctx.stroke();
    }
  }
  ctx.restore();
  ctx.restore();
}

// ============================================================================
// A6. 12 MẪU NHÀ PHỐ TRANG TRÍ XEN KẼ ĐA CHIỀU CAO (1.5–3 TẦNG)
// ============================================================================
const TOWNHOUSE_SPECS = [
  { zh: '书店', vi: 'Nhà Sách', wall: '#FFF5E8', roof: '#34688A', awning: '#34688A', floors: 2, w: 192, h: 192, style: 'modern' },
  { zh: '花店', vi: 'Tiệm Hoa', wall: '#FFF2F6', roof: '#D96488', awning: '#EE7B9E', floors: 2, w: 188, h: 186, style: 'boutique' },
  { zh: '猫咖', vi: 'Cà Phê Mèo', wall: '#F4F9F5', roof: '#2A947A', awning: '#F59414', floors: 2, w: 198, h: 196, style: 'boutique' },
  { zh: '甜品', vi: 'Tiệm Bánh', wall: '#F7F3FF', roof: '#6D5EC4', awning: '#FF8FAB', floors: 2, w: 190, h: 188, style: 'boutique' },
  { zh: '茶室', vi: 'Tiệm Trà', wall: '#FBF5E9', roof: '#2D6B5E', awning: '#8F5B32', floors: 2, w: 202, h: 198, style: 'classic' },
  { zh: '中药堂', vi: 'Tiệm Thuốc', wall: '#F8EFE2', roof: '#7A3E36', awning: '#A64B38', floors: 2, w: 200, h: 196, style: 'classic' },
  { zh: '瓷器坊', vi: 'Tiệm Gốm', wall: '#F2F7FC', roof: '#2A5B8C', awning: '#3B7BB5', floors: 2, w: 194, h: 194, style: 'classic' },
  { zh: '灯笼铺', vi: 'Tiệm Đèn', wall: '#FFF2EA', roof: '#C43448', awning: '#EE5270', floors: 2, w: 196, h: 194, style: 'classic' },
  { zh: '月饼铺', vi: 'Bánh Ngọt', wall: '#FFF7E6', roof: '#C97A28', awning: '#E89B38', floors: 2, w: 190, h: 188, style: 'classic' },
  { zh: '便利店', vi: 'Tạp Hóa', wall: '#F4FAFF', roof: '#1AA3E8', awning: '#15B89A', floors: 3, w: 208, h: 208, style: 'modern' },
  { zh: '绣坊', vi: 'Tiệm May', wall: '#FFF4F7', roof: '#A63A6A', awning: '#D9628A', floors: 2, w: 198, h: 196, style: 'classic' },
  { zh: '玉宝居', vi: 'Nhà Phố', wall: '#F9F4EC', roof: '#5C6E8A', awning: '#34688A', floors: 3, w: 206, h: 210, style: 'modern' },
] as const;

export function drawDecorativeTownhouse(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  variant: number,
  sceneId: SceneId,
  night: boolean,
) {
  // Chọn nhóm mẫu nhà hài hòa với từng con phố
  const pool =
    sceneId === 'street_culture' || sceneId === 'street_nightmarket'
      ? [4, 5, 6, 7, 8, 10]
      : sceneId === 'street_shopping'
        ? [1, 2, 3, 9, 10, 11]
        : [0, 1, 2, 3, 4, 8, 9, 11];
  const specIdx = pool[Math.abs(variant) % pool.length];
  const sp = TOWNHOUSE_SPECS[specIdx];
  const { w, h } = sp;

  ctx.save();
  ctx.translate(x, groundY);
  if (drawTownhouseSpriteIfAvailable(ctx, specIdx, h + 14, night)) {
    const useZh = isChineseEnvScene(sceneId);
    const signLabel = useZh ? sp.zh : sp.vi;
    ctx.font = useZh ? '700 12.5px "Noto Sans SC", sans-serif' : '800 11.5px "Be Vietnam Pro", sans-serif';
    const signW = Math.min(w - 18, Math.max(92, ctx.measureText(signLabel).width + 22));
    ctx.fillStyle = sp.roof;
    ctx.strokeStyle = '#FFD046';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-signW / 2, -122, signW, 22, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFDF5';
    ctx.textAlign = 'center';
    ctx.fillText(signLabel, 0, -106.5);
    ctx.restore();
    return;
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.65;

  // Mặt hông 2.5D tạo khối thật
  ctx.fillStyle = night ? '#36304A' : '#DFD0BF';
  ctx.beginPath();
  ctx.roundRect(w / 2 - 4, -h + 6, 13, h - 6, [0, 7, 2, 0]);
  ctx.fill();
  ctx.stroke();

  // Mặt tiền chính
  const wg = ctx.createLinearGradient(-w / 2, -h, w / 2, 0);
  wg.addColorStop(0, sp.wall);
  wg.addColorStop(1, night ? '#C9BFD2' : '#ECE0CE');
  ctx.fillStyle = wg;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h, w, h, [8, 8, 2, 2]);
  ctx.fill();
  ctx.stroke();

  // Chân đế ốp đá
  ctx.fillStyle = night ? '#48435C' : '#D4C7B8';
  ctx.fillRect(-w / 2 + 1, -14, w - 2, 13);

  // Mái nhà theo phong cách (cổ phong mái cong / boutique / hiện đại)
  ctx.fillStyle = sp.roof;
  ctx.beginPath();
  if (sp.style === 'classic') {
    ctx.moveTo(-w / 2 - 14, -h + 12);
    ctx.quadraticCurveTo(0, -h - 24, w / 2 + 14, -h + 12);
    ctx.lineTo(w / 2 + 6, -h + 18);
    ctx.lineTo(-w / 2 - 6, -h + 18);
  } else {
    ctx.moveTo(-w / 2 - 10, -h + 10);
    ctx.lineTo(-w / 2 + 8, -h - 14);
    ctx.lineTo(w / 2 - 8, -h - 14);
    ctx.lineTo(w / 2 + 10, -h + 10);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cửa sổ tầng 2 (và tầng 3 nếu là nhà 3 tầng) kèm rèm & chậu hoa ban công
  const rowYs = sp.floors === 3 ? [-h + 22, -h + 62] : [-h + 24];
  for (const ry of rowYs) {
    for (const wx of [-w * 0.36, -w * 0.08, w * 0.20]) {
      ctx.fillStyle = night ? '#FFE599' : '#CBEFFF';
      ctx.beginPath();
      ctx.roundRect(wx, ry, 32, 30, 6);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(wx + 16, ry);
      ctx.lineTo(wx + 16, ry + 30);
      ctx.moveTo(wx, ry + 15);
      ctx.lineTo(wx + 32, ry + 15);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      // Ban công hoa nhỏ
      ctx.fillStyle = sp.roof;
      ctx.fillRect(wx - 3, ry + 28, 38, 5);
      ctx.fillStyle = '#47C985';
      ctx.beginPath();
      ctx.arc(wx + 8, ry + 26, 3.8, 0, Math.PI * 2);
      ctx.arc(wx + 23, ry + 26, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Biển hiệu + mái hiên sọc tầng 1 (CHỈ dùng chữ Hán ở Khu Người Hoa & Khu Học; phố thường 100% tiếng Việt!)
  const useZh = isChineseEnvScene(sceneId);
  const signLabel = useZh ? sp.zh : sp.vi;
  ctx.font = useZh ? '700 12.5px "Noto Sans SC", sans-serif' : '800 11.5px "Be Vietnam Pro", sans-serif';
  const signW = Math.min(w - 18, Math.max(92, ctx.measureText(signLabel).width + 22));
  ctx.fillStyle = sp.roof;
  ctx.beginPath();
  ctx.roundRect(-signW / 2, -122, signW, 22, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFFDF5';
  ctx.textAlign = 'center';
  ctx.fillText(signLabel, 0, -106.5);

  const stripes = 8;
  const sw = (w + 10) / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? sp.awning : '#FFFDF8';
    ctx.beginPath();
    ctx.roundRect(-w / 2 - 5 + i * sw, -98, sw, 15, [2, 2, 6, 6]);
    ctx.fill();
    ctx.stroke();
  }

  // Cửa kính trưng bày + cửa gỗ tầng 1 phóng to chuẩn (cao 82 * 1.22 = 100px ≈ 1.30× chiều cao nhân vật!)
  ctx.fillStyle = night ? '#FFE8A6' : '#EBF8FF';
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 16, -78, Math.round(w * 0.44), 56, 7);
  ctx.fill();
  ctx.stroke();
  // Kệ hàng nhỏ bên trong kính
  ctx.fillStyle = sp.awning;
  ctx.fillRect(-w / 2 + 26, -46, 20, 18);
  ctx.fillStyle = '#FFD046';
  ctx.fillRect(-w / 2 + 52, -52, 22, 24);

  ctx.fillStyle = '#6E4C3E';
  ctx.beginPath();
  ctx.roundRect(w * 0.10, -82, 54, 82, [16, 16, 0, 0]);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = night ? 'rgba(255, 224, 140, 0.34)' : 'rgba(220, 245, 255, 0.28)';
  ctx.beginPath();
  ctx.roundRect(w * 0.10 + 8, -72, 38, 34, [10, 10, 2, 2]);
  ctx.fill();
  ctx.fillStyle = '#FFD046';
  ctx.beginPath();
  ctx.arc(w * 0.10 + 44, -36, 2.8, 0, Math.PI * 2);
  ctx.fill();

  // Đèn lồng nhỏ treo hiên cho nhà cổ phong
  if (sp.style === 'classic') {
    for (const lx of [-w / 2 + 10, w / 2 - 10]) {
      ctx.fillStyle = '#EE4B6A';
      ctx.beginPath();
      ctx.ellipse(lx, -80, 5.5, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}

// ============================================================================
// ĐẠO CỤ ĐƯỜNG ĐUA GARA ĐA DẠNG (SỬA TRIỆT ĐỂ LỖI LẶP 15 BẢNG BẢN ĐỒ!)
// ============================================================================
export function drawGarageTracksideProp(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  slotIdx: number,
  night: boolean,
  time: number,
) {
  const kind = Math.abs(slotIdx) % 4;
  ctx.save();
  ctx.translate(x, groundY);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.7;

  if (kind === 0) {
    // Biển quảng cáo trường đua YUBAO GP
    ctx.fillStyle = '#333C57';
    ctx.fillRect(-44, -68, 6, 68);
    ctx.fillRect(38, -68, 6, 68);
    ctx.fillStyle = '#1B3B6B';
    ctx.beginPath();
    ctx.roundRect(-56, -78, 112, 44, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFD046';
    ctx.fillRect(-52, -74, 104, 8);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 11px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('YUBAO RACING', 0, -52, 102);
    ctx.fillStyle = '#8CE8FF';
    ctx.font = '800 9px "Baloo 2", "Segoe UI", sans-serif';
    ctx.fillText('ĐƯỜNG ĐUA NGỌC BẢO', 0, -39, 102);
  } else if (kind === 1) {
    // Trạm Pit-Stop: Chồng lốp cao su + Tủ dụng cụ đỏ + Cây xăng mini
    for (let row = 0; row < 3; row++) {
      ctx.fillStyle = row % 2 === 0 ? '#2D283A' : '#3E384E';
      ctx.beginPath();
      ctx.roundRect(-42, -12 - row * 10, 26, 10, 4);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#EE3B58';
    ctx.beginPath();
    ctx.roundRect(-4, -46, 36, 46, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFDF5';
    ctx.fillRect(2, -38, 24, 10);
    ctx.fillStyle = '#FFD046';
    ctx.fillRect(2, -22, 24, 6);
    ctx.fillRect(2, -12, 24, 6);
  } else if (kind === 2) {
    // Tháp đồng hồ bấm giờ kỹ thuật số LED
    ctx.fillStyle = '#2B3247';
    ctx.beginPath();
    ctx.roundRect(-24, -104, 48, 104, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#111626';
    ctx.beginPath();
    ctx.roundRect(-18, -96, 36, 56, 4);
    ctx.fill();
    const sec = (42 + Math.floor(time)) % 60;
    ctx.fillStyle = '#3DF2D0';
    ctx.font = '800 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('LAP 1', 0, -82);
    ctx.fillStyle = '#FFD046';
    ctx.fillText(`00:${String(sec).padStart(2, '0')}`, 0, -64);
    ctx.fillStyle = '#FF5C8A';
    ctx.fillText('GO!', 0, -48);
  } else {
    // Khán đài nhỏ cờ caro & hàng rào an toàn đỏ-trắng
    ctx.fillStyle = night ? '#303B5E' : '#E2EAF4';
    ctx.beginPath();
    ctx.roundRect(-58, -56, 116, 56, 6);
    ctx.fill();
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#EE3B58' : '#FFFFFF';
      ctx.fillRect(-56 + i * 18.6, -56, 18.6, 10);
    }
    ctx.fillStyle = '#1AA3E8';
    ctx.fillRect(-48, -36, 96, 9);
    ctx.fillStyle = '#FFD046';
    ctx.fillRect(-48, -20, 96, 9);
  }

  ctx.restore();
}

// ============================================================================
// C2–C4. XE HÀNG RONG 2D CHI TIẾT & SẠP CHỢ ĐÊM RỰC ĐÈN
// ============================================================================
export function drawStreetVendorCart(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  kind: 'tanghulu' | 'bbq' | 'jianbing' | 'lemon_tea' | 'cheap_fashion',
  night: boolean,
  time: number,
  allowChinese = false,
) {
  ctx.save();
  ctx.translate(x, groundY);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.65;

  const palette = {
    tanghulu: { awning: '#EE4B6A', body: '#FFF1DC', title: allowChinese ? '冰糖葫芦' : 'Kẹo Hồ Lô', accent: '#FFD046' },
    bbq: { awning: '#D93B3B', body: '#F7E3CC', title: allowChinese ? '夜市烧烤' : 'Xiên Nướng', accent: '#FF9F43' },
    jianbing: { awning: '#E88B28', body: '#FFF5DF', title: allowChinese ? '煎饼果子' : 'Bánh Kếp', accent: '#15B89A' },
    lemon_tea: { awning: '#15B89A', body: '#EEFCF6', title: allowChinese ? '手打柠檬茶' : 'Trà Chanh', accent: '#FFE066' },
    cheap_fashion: { awning: '#9B5DE5', body: '#FFF2FA', title: allowChinese ? '平价潮衣摊' : 'Sạp Thời Trang', accent: '#FF8FAB' },
  }[kind];

  // Bóng đổ
  ctx.fillStyle = 'rgba(24, 16, 36, 0.18)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 62, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // 2 cột chống mái bạt
  ctx.fillStyle = '#7A4E32';
  ctx.fillRect(-50, -96, 6, 96);
  ctx.fillRect(44, -96, 6, 96);

  // Thân quầy / xe đẩy
  ctx.fillStyle = palette.body;
  ctx.beginPath();
  ctx.roundRect(-52, -46, 104, 38, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = palette.awning;
  ctx.fillRect(-50, -46, 100, 9);

  // Chi tiết đặc trưng trên quầy
  if (kind === 'tanghulu') {
    // Ống cắm 5 xiên kẹo hồ lô đỏ bóng
    ctx.fillStyle = '#C98349';
    ctx.fillRect(-16, -64, 32, 18);
    ctx.strokeRect(-16, -64, 32, 18);
    for (const ox of [-14, -7, 0, 7, 14]) {
      ctx.strokeStyle = '#8F5B2C';
      ctx.beginPath();
      ctx.moveTo(ox, -64);
      ctx.lineTo(ox * 1.4, -84);
      ctx.stroke();
      ctx.fillStyle = '#EE3D55';
      for (let b = 0; b < 3; b++) {
        ctx.beginPath();
        ctx.arc(ox * (1.1 + b * 0.14), -68 - b * 5.5, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.strokeStyle = INK;
  } else if (kind === 'bbq') {
    // Bếp nướng than hồng + khói bay nhẹ
    ctx.fillStyle = '#3B3447';
    ctx.fillRect(-34, -56, 68, 12);
    ctx.strokeRect(-34, -56, 68, 12);
    ctx.fillStyle = '#FF6B35';
    ctx.fillRect(-28, -54, 56, 4);
    ctx.strokeStyle = 'rgba(255,255,255,0.58)';
    ctx.lineWidth = 2;
    for (let s = 0; s < 3; s++) {
      const sy = -62 - ((time * 18 + s * 10) % 24);
      ctx.beginPath();
      ctx.arc(-18 + s * 18 + Math.sin(time * 4 + s) * 3, sy, 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.65;
  } else if (kind === 'cheap_fashion') {
    // Giá treo quần áo nhiều màu giảm giá Chợ Đêm
    ctx.strokeStyle = '#5C4A54';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-42, -78);
    ctx.lineTo(42, -78);
    ctx.stroke();
    const cols = ['#FF7FA0', '#7EC8F2', '#FFE066', '#6BD6A7'];
    cols.forEach((c, idx) => {
      const cx = -30 + idx * 20;
      ctx.fillStyle = c;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(cx - 7, -76, 14, 24, 3);
      ctx.fill();
      ctx.stroke();
    });
    // Nhãn SALE giá rẻ
    ctx.fillStyle = '#EE3D55';
    ctx.beginPath();
    ctx.roundRect(-24, -32, 48, 18, 4);
    ctx.fill();
    ctx.fillStyle = '#FFE680';
    ctx.font = '800 10px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('15-45 XU!', 0, -19.5);
  } else {
    // Chảo bánh kếp / cốc trà chanh
    ctx.fillStyle = palette.accent;
    for (const ox of [-26, 0, 26]) {
      ctx.beginPath();
      ctx.roundRect(ox - 8, -60, 16, 14, 4);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Mái bạt sọc + dây bóng đèn vàng ấm
  const stripes = 6;
  const sw = 120 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? palette.awning : '#FFFBF3';
    ctx.beginPath();
    ctx.roundRect(-60 + i * sw, -108, sw, 18, [4, 4, 7, 7]);
    ctx.fill();
    ctx.stroke();
  }
  // Dây bóng đèn vàng ấm phát sáng ban đêm
  for (let bx = -46; bx <= 46; bx += 23) {
    if (night) {
      const bg = ctx.createRadialGradient(bx, -88, 1, bx, -88, 15);
      bg.addColorStop(0, 'rgba(255, 224, 110, 0.78)');
      bg.addColorStop(1, 'rgba(255, 224, 110, 0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(bx, -88, 15, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#FFF099';
    ctx.beginPath();
    ctx.arc(bx, -88, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Biển tên chữ Hán trên đỉnh sạp
  ctx.fillStyle = '#3B2A2E';
  ctx.strokeStyle = '#FFD046';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-38, -124, 76, 20, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFF5CC';
  ctx.font = '700 11.5px "Noto Sans SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(palette.title, 0, -110);

  // 2 bánh xe đẩy hàng rong
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  for (const wx of [-32, 32]) {
    ctx.fillStyle = '#3B3447';
    ctx.beginPath();
    ctx.arc(wx, -6, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E5ECF5';
    ctx.beginPath();
    ctx.arc(wx, -6, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ============================================================================
// C5. TIỂU CẢNH ĐỜI SỐNG VỈA HÈ (GHẾ ĐÁ, MÁY BÁN NƯỚC, CHIM BỒ CÂU, MÈO PHỐ)
// ============================================================================
export function drawStreetLifeProp(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  kind: 'bench' | 'vending' | 'pigeons' | 'cat',
  night: boolean,
  time: number,
) {
  ctx.save();
  ctx.translate(x, groundY);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.55;

  if (kind === 'bench') {
    ctx.fillStyle = '#8F5B32';
    ctx.beginPath();
    ctx.roundRect(-26, -24, 52, 8, 3);
    ctx.roundRect(-26, -14, 52, 7, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3B3447';
    ctx.fillRect(-22, -7, 5, 9);
    ctx.fillRect(17, -7, 5, 9);
  } else if (kind === 'vending') {
    ctx.fillStyle = '#EE5270';
    ctx.beginPath();
    ctx.roundRect(-18, -56, 36, 56, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = night ? '#DFF8FF' : '#EBF9FF';
    ctx.fillRect(-13, -50, 26, 28);
    ctx.strokeRect(-13, -50, 26, 28);
    const cols = ['#15B89A', '#FFD046', '#7EC8F2', '#FF8FAB'];
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 4; c++) {
        ctx.fillStyle = cols[(r + c) % cols.length];
        ctx.fillRect(-10 + c * 5.5, -46 + r * 12, 4, 8);
      }
    }
    ctx.fillStyle = '#2B2536';
    ctx.fillRect(-12, -16, 24, 9);
  } else if (kind === 'pigeons') {
    for (const [ox, ph] of [[-12, 0], [4, 1.4], [18, 2.7]] as const) {
      const hop = Math.abs(Math.sin(time * 3.5 + ph)) * 2.5;
      ctx.fillStyle = '#E8ECF4';
      ctx.beginPath();
      ctx.ellipse(ox, -5 - hop, 6.5, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ox + 5, -9 - hop, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F59414';
      ctx.beginPath();
      ctx.moveTo(ox + 8, -9 - hop);
      ctx.lineTo(ox + 11, -8 - hop);
      ctx.lineTo(ox + 8, -7 - hop);
      ctx.fill();
    }
  } else {
    // Mèo mướp cam nằm cuộn ngủ trên vỉa hè
    const breathe = Math.sin(time * 2.5) * 0.8;
    ctx.fillStyle = '#F2A359';
    ctx.beginPath();
    ctx.ellipse(0, -6, 13, 7 + breathe * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(9, -9, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Tai mèo
    ctx.beginPath();
    ctx.moveTo(5, -14);
    ctx.lineTo(7, -19);
    ctx.lineTo(10, -14);
    ctx.moveTo(10, -14);
    ctx.lineTo(13, -19);
    ctx.lineTo(14, -13);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}
