/**
 * Module Mỹ thuật Thành Phố 2D Cao Cấp cho Yubao World 2D (`worldArt.ts`).
 * 100% vẽ mới đồng bộ phong cách Anime-Chibi 2D (KHÔNG dùng ảnh nền cũ):
 * - 3 lớp Skyline thành phố góc nhìn ngang (Núi & Tháp biểu tượng -> Dãy phố 2.5D trung cảnh + Tàu điện trên cao -> Phố chính)
 * - Vỉa hè lát đá rộng thoáng & trang trí dày sinh động: Dãy nhà phố xen kẽ (Hiệu sách, Tiệm hoa, Cà phê Mèo),
 *   bàn ghế ô dù quán trà, xe hoa tươi, bảng bản đồ thành phố, bồn hoa bụi, cây nhiều tầng tán anime, đèn đường đôi.
 * - Đài phun nước Hoa Sen 2 tầng tinh xảo (tia nước phun từ đài sen, không bao giờ lỗi).
 * - Kiến trúc 2–3 tầng có bóng đổ & chiều sâu 2.5D + 3 công trình tương tác mới (Quán Bánh Bao, Vòng Quay, Trà Quán Thành Ngữ).
 */

import { drawDistrictSkyline } from './districtBackdrops';
import {
  drawDecorativeTownhouse,
  drawDetailedTree,
  drawGarageTracksideProp,
  drawStreetLifeProp,
  drawStreetVendorCart,
  drawThemedDistrictGate,
  type DetailedTreeSpecies,
} from './streetProps';
import { WORLD_HOUSE_BY_ID, WORLD_HOUSES, type HouseStyleId } from './types';
import { drawHouseFacade2D } from './housingArt';
import { drawFishShopStall, drawFishingRod, drawWaterFishShadow } from './fishingArt';
import { drawWorldVehicleBack, drawWorldVehicleFront } from './vehicles2d';
import { isChineseEnvScene, type WorldSceneDef } from './worldMaps';
import {
  drawCityBuildingSpriteIfAvailable,
  getInteriorBgSprite,
  mapPortalSceneToCityAsset,
  mapStationToBuildingAsset,
} from './assetLoader';

export const ART_INK = '#3A2832';

export type DayPeriod = 'dawn' | 'day' | 'sunset' | 'night';
export type WeatherKind = 'clear' | 'petals' | 'rain' | 'snow' | 'lanterns';

export interface ArtDrawContext {
  ctx: CanvasRenderingContext2D;
  scene: WorldSceneDef;
  viewW: number;
  viewH: number;
  camX: number;
  floorTop: number;
  floorBot: number;
  time: number;
  dayPeriod: DayPeriod;
  weather: WeatherKind;
  night: boolean;
  nearId: string | null;
  getVehicleColor: (id: string) => string;
  houseStyle?: HouseStyleId;
}

/** Chiều cao vỉa hè chuẩn (145/320 dải đất 320px → Vỉa hè Y: 400→545 [~20%] · Lòng đường Y: 545→720 [~25%]). */
export function getSidewalkCurbY(floorTop: number, floorBot: number): number {
  return floorTop + Math.max(54, Math.round((floorBot - floorTop) * (145 / 320)));
}

export function drawArtPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  bg: string,
  fg: string,
  border = ART_INK,
) {
  ctx.save();
  ctx.font = '800 11.5px "Baloo 2", sans-serif';
  const w = ctx.measureText(text).width + 20;
  ctx.shadowColor = 'rgba(28, 18, 38, 0.2)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = bg;
  ctx.strokeStyle = border;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - 12, w, 23, 999);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.stroke();
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y + 3.5);
  ctx.restore();
}

function drawVerticalSign(
  ctx: CanvasRenderingContext2D,
  x: number,
  topY: number,
  chars: string[],
  bg: string,
  fg: string,
  night: boolean,
) {
  const h = chars.length * 16 + 14;
  ctx.save();
  if (night) {
    ctx.shadowColor = bg;
    ctx.shadowBlur = 12;
  }
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x - 12, topY + 8);
  ctx.lineTo(x + 12, topY + 8);
  ctx.moveTo(x - 12, topY + h - 8);
  ctx.lineTo(x + 12, topY + h - 8);
  ctx.stroke();

  ctx.fillStyle = bg;
  ctx.strokeStyle = '#FFD666';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.roundRect(x - 11, topY, 22, h, 6);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.stroke();

  ctx.fillStyle = fg;
  ctx.font = '700 12.5px "Noto Sans SC", sans-serif';
  ctx.textAlign = 'center';
  chars.forEach((ch, idx) => ctx.fillText(ch, x, topY + 17 + idx * 16));
  ctx.restore();
}

/** Cây Anime nhiều tầng tán có chạc cành, ánh nắng loang & bồn hoa đá quanh gốc. */
function drawStylizedTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  variant: 'green' | 'sakura' | 'bamboo',
  night: boolean,
  time: number,
  scale = 1,
) {
  ctx.save();
  ctx.translate(x, groundY);
  ctx.scale(scale, scale);
  const sway = Math.sin(time * 1.6 + x * 0.012) * 2.1;

  ctx.fillStyle = 'rgba(28, 18, 38, 0.14)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 38, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  if (variant === 'bamboo') {
    const stalks = [
      { ox: -14, h: 108, tilt: -0.04 },
      { ox: 0, h: 126, tilt: 0.02 },
      { ox: 14, h: 98, tilt: 0.05 },
    ];
    for (const s of stalks) {
      ctx.save();
      ctx.translate(s.ox, 0);
      ctx.rotate(s.tilt + sway * 0.007);
      ctx.fillStyle = night ? '#1E5E4F' : '#2EB587';
      ctx.strokeStyle = ART_INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-4.5, -s.h, 9, s.h, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = night ? '#3E8F7B' : '#96F4CE';
      for (let y = -18; y > -s.h + 10; y -= 22) ctx.fillRect(-4.5, y, 9, 2.5);
      ctx.fillStyle = night ? '#1B5245' : '#239E74';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(side * 13, -s.h + 14, 14, 4.8, side * 0.42, 0, Math.PI * 2);
        ctx.ellipse(side * 11, -s.h + 30, 12, 4.2, side * 0.28, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  // Bồn đá có hoa nhỏ quanh gốc cây
  ctx.fillStyle = night ? '#4F4863' : '#E2D4C0';
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-26, -8, 52, 12, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = night ? '#274E42' : '#50B87A';
  ctx.beginPath();
  ctx.ellipse(-14, -9, 9, 4.5, 0, 0, Math.PI * 2);
  ctx.ellipse(14, -9, 9, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FF8FAB';
  ctx.beginPath();
  ctx.arc(-16, -11, 2.3, 0, Math.PI * 2);
  ctx.arc(15, -10, 2.3, 0, Math.PI * 2);
  ctx.fill();

  // Thân cây có vân tối sáng & chạc cành
  const trunkGrad = ctx.createLinearGradient(-8, 0, 8, 0);
  trunkGrad.addColorStop(0, night ? '#4A2F22' : '#7A4C30');
  trunkGrad.addColorStop(0.55, night ? '#694432' : '#A16944');
  trunkGrad.addColorStop(1, night ? '#4A2F22' : '#6E4228');
  ctx.fillStyle = trunkGrad;
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(-8, -7);
  ctx.quadraticCurveTo(-5, -30, -6.5, -62);
  ctx.lineTo(6.5, -62);
  ctx.quadraticCurveTo(5, -30, 8.5, -7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const pal =
    variant === 'sakura'
      ? {
          deep: night ? '#6E3255' : '#E5749D',
          mid: night ? '#944771' : '#FFA6C5',
          light: night ? '#BD6E98' : '#FFD4E4',
          hi: night ? '#DE9AC0' : '#FFF0F5',
        }
      : {
          deep: night ? '#19453D' : '#2C8C62',
          mid: night ? '#266356' : '#45B87E',
          light: night ? '#3A8573' : '#76D99F',
          hi: night ? '#5CA692' : '#B7F5C8',
        };

  ctx.save();
  ctx.translate(sway, -84);
  const clusters = [
    { x: -28, y: 12, r: 19 },
    { x: 28, y: 12, r: 19 },
    { x: -18, y: -6, r: 24 },
    { x: 18, y: -6, r: 23 },
    { x: 0, y: -18, r: 27 },
    { x: 0, y: 8, r: 22 },
  ];
  // Viền mềm tổng bên ngoài
  ctx.fillStyle = ART_INK;
  for (const c of clusters) {
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.r + 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  // Lớp bóng sâu dưới tán
  ctx.fillStyle = pal.deep;
  for (const c of clusters) {
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Lớp tán giữa
  ctx.fillStyle = pal.mid;
  for (const c of clusters) {
    ctx.beginPath();
    ctx.arc(c.x - 1, c.y - 3.5, c.r * 0.86, 0, Math.PI * 2);
    ctx.fill();
  }
  // Lớp nắng ấm trên đỉnh tán
  ctx.fillStyle = pal.light;
  for (const c of [clusters[2], clusters[3], clusters[4]]) {
    ctx.beginPath();
    ctx.arc(c.x - 2, c.y - 7, c.r * 0.66, 0, Math.PI * 2);
    ctx.fill();
  }
  // Đốm lá sáng tinh tế kiểu Ghibli
  ctx.fillStyle = pal.hi;
  for (const dot of [
    [-12, -31, 9, 4.5],
    [10, -24, 8, 4],
    [-24, -12, 7, 3.8],
    [22, -6, 6.5, 3.5],
  ]) {
    ctx.beginPath();
    ctx.ellipse(dot[0], dot[1], dot[2], dot[3], -0.25, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.restore();
}

/** Đèn đường đô thị cổ phong 2 nhánh có ánh sáng ấm áp. */
function drawLanternLamp(ctx: CanvasRenderingContext2D, x: number, groundY: number, night: boolean, time: number) {
  ctx.save();
  ctx.translate(x, groundY);
  const sway = Math.sin(time * 2.4 + x * 0.01) * 2;

  ctx.fillStyle = '#3B3447';
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 1.6;
  ctx.fillRect(-3, -112, 6, 112);
  ctx.strokeRect(-3, -112, 6, 112);
  ctx.beginPath();
  ctx.roundRect(-8, -14, 16, 14, 4);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, -106);
  ctx.quadraticCurveTo(15, -116, 23, -104);
  ctx.moveTo(0, -106);
  ctx.quadraticCurveTo(-15, -116, -23, -104);
  ctx.stroke();

  for (const side of [-1, 1]) {
    const lx = side * 23 + sway;
    const ly = -90;
    if (night) {
      const glow = ctx.createRadialGradient(lx, ly, 4, lx, ly, 56);
      glow.addColorStop(0, 'rgba(255, 218, 120, 0.56)');
      glow.addColorStop(0.5, 'rgba(255, 152, 92, 0.18)');
      glow.addColorStop(1, 'rgba(255, 152, 92, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lx, ly, 56, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = night ? '#FF6684' : '#EE4B6A';
    ctx.beginPath();
    ctx.ellipse(lx, ly, 8, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFD046';
    ctx.fillRect(lx - 4, ly - 11.5, 8, 2.8);
    ctx.fillRect(lx - 3.5, ly + 9, 7, 2.4);
  }
  ctx.restore();
}

/** Bàn ghế ngoài trời có ô dù sọc quán trà cực chill trên vỉa hè! */
function drawCafeUmbrellaSet(ctx: CanvasRenderingContext2D, x: number, groundY: number, accent: string) {
  ctx.save();
  ctx.translate(x, groundY);
  ctx.fillStyle = 'rgba(28, 18, 38, 0.14)';
  ctx.beginPath();
  ctx.ellipse(0, 3, 44, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 1.6;
  // 2 ghế gỗ mảnh 2 bên
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#C98349';
    ctx.beginPath();
    ctx.roundRect(side * 24 - 8, -22, 16, 5, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(side * 24 + (side === -1 ? -8 : 4), -36, 4, 36);
    ctx.strokeRect(side * 24 + (side === -1 ? -8 : 4), -36, 4, 36);
    ctx.fillRect(side * 24 + (side === -1 ? 3 : -7), -18, 3, 18);
  }

  // Bàn tròn + trụ ô giữa
  ctx.fillStyle = '#4A3F57';
  ctx.fillRect(-2, -74, 4, 74);
  ctx.fillStyle = '#FFF9EE';
  ctx.beginPath();
  ctx.roundRect(-20, -28, 40, 6, 3);
  ctx.fill();
  ctx.stroke();
  // 2 ly trà sữa nhỏ trên bàn
  ctx.fillStyle = '#E8B88A';
  ctx.fillRect(-10, -37, 6, 9);
  ctx.fillStyle = '#9FE3C8';
  ctx.fillRect(5, -36, 6, 8);

  // Tán ô dù sọc che nắng 5 múi
  const segs = 5;
  const uw = 86;
  const sw = uw / segs;
  for (let i = 0; i < segs; i++) {
    const sx = -uw / 2 + i * sw;
    ctx.fillStyle = i % 2 === 0 ? accent : '#FFFBF3';
    ctx.beginPath();
    ctx.moveTo(0, -86);
    ctx.lineTo(sx + sw, -62);
    ctx.lineTo(sx, -62);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = '#FFD046';
  ctx.beginPath();
  ctx.arc(0, -87, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Xe gỗ bán hoa tươi & bồn hoa nở rực rỡ trang trí lề đường! */
function drawFlowerCart(ctx: CanvasRenderingContext2D, x: number, groundY: number) {
  ctx.save();
  ctx.translate(x, groundY);
  ctx.fillStyle = 'rgba(28, 18, 38, 0.14)';
  ctx.beginPath();
  ctx.ellipse(0, 3, 38, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 1.6;
  // Khung mái xe hoa sọc pastel
  ctx.fillStyle = '#8F5936';
  ctx.fillRect(-28, -68, 4, 46);
  ctx.fillRect(24, -68, 4, 46);
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#15B89A' : '#FFFBF3';
    ctx.beginPath();
    ctx.roundRect(-34 + i * 11.3, -76, 11.3, 14, [3, 3, 6, 6]);
    ctx.fill();
    ctx.stroke();
  }
  // Cụm hoa hồng, hoa đào & hướng dương đầy ắp trên kệ
  const blooms = [
    [-18, -34, '#FF7FA0'],
    [-8, -37, '#FFD046'],
    [2, -35, '#FF8FAB'],
    [12, -37, '#A78BFA'],
    [20, -34, '#FF7FA0'],
  ] as const;
  ctx.fillStyle = '#3EB87C';
  ctx.beginPath();
  ctx.roundRect(-28, -38, 56, 14, 7);
  ctx.fill();
  ctx.stroke();
  for (const [bx, by, col] of blooms) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(bx, by, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFF9D6';
    ctx.beginPath();
    ctx.arc(bx, by, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Thân xe gỗ + 2 bánh gỗ cổ điển
  ctx.fillStyle = '#D99B5E';
  ctx.beginPath();
  ctx.roundRect(-30, -26, 60, 18, 5);
  ctx.fill();
  ctx.stroke();
  for (const wx of [-18, 18]) {
    ctx.fillStyle = '#6E4228';
    ctx.beginPath();
    ctx.arc(wx, -7, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F5D6A8';
    ctx.beginPath();
    ctx.arc(wx, -7, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Bảng Bản Đồ Phố có mái ngói cổ phong cực duyên trên vỉa hè. */
function drawCityMapKiosk(ctx: CanvasRenderingContext2D, x: number, groundY: number, night: boolean) {
  ctx.save();
  ctx.translate(x, groundY);
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 1.6;
  ctx.fillStyle = '#6E4228';
  ctx.fillRect(-20, -56, 5, 56);
  ctx.fillRect(15, -56, 5, 56);
  ctx.strokeRect(-20, -56, 5, 56);
  ctx.strokeRect(15, -56, 5, 56);
  // Khung bản đồ phát sáng nhẹ
  ctx.fillStyle = night ? '#FFF5D0' : '#F4FAFF';
  ctx.beginPath();
  ctx.roundRect(-24, -62, 48, 36, 5);
  ctx.fill();
  ctx.stroke();
  // Đường phố mini trên bản đồ
  ctx.strokeStyle = '#15B89A';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-18, -44);
  ctx.lineTo(18, -44);
  ctx.moveTo(0, -56);
  ctx.lineTo(0, -32);
  ctx.stroke();
  ctx.fillStyle = '#EE5270';
  ctx.beginPath();
  ctx.arc(0, -44, 3.5, 0, Math.PI * 2);
  ctx.fill();
  // Mái ngói mini che mưa nắng
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 1.6;
  ctx.fillStyle = '#C93552';
  ctx.beginPath();
  ctx.moveTo(-32, -60);
  ctx.quadraticCurveTo(0, -76, 32, -60);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Nhà phố xen kẽ 2 tầng (Hiệu sách, Tiệm hoa, Cà phê Mèo, Bánh ngọt) lấp đầy khoảng trống trên phố! */
function drawInBetweenTownhouse(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  variant: number,
  night: boolean,
) {
  const specs = [
    { nameZh: 'Nhà Sách', wall: '#FFF5E8', roof: '#34688A', awning: '#34688A', accent: '#FFD046' },
    { nameZh: 'Tiệm Hoa', wall: '#FFF2F6', roof: '#D96488', awning: '#EE7B9E', accent: '#9FE3C8' },
    { nameZh: 'Cà Phê Mèo', wall: '#F4F9F5', roof: '#2A947A', awning: '#F59414', accent: '#FFF3B0' },
    { nameZh: 'Tiệm Bánh', wall: '#F7F3FF', roof: '#6D5EC4', awning: '#FF8FAB', accent: '#FFE066' },
  ];
  const sp = specs[variant % specs.length];
  const w = 132;
  const h = 158;

  ctx.save();
  ctx.translate(x, groundY);
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 1.7;

  // Mặt hông 2.5D tạo độ khối thật
  ctx.fillStyle = night ? '#3A344D' : '#E2D4C4';
  ctx.beginPath();
  ctx.roundRect(w / 2 - 4, -h + 6, 12, h - 6, [0, 6, 2, 0]);
  ctx.fill();
  ctx.stroke();

  // Mặt tiền chính
  const wg = ctx.createLinearGradient(-w / 2, -h, w / 2, 0);
  wg.addColorStop(0, sp.wall);
  wg.addColorStop(1, night ? '#CFC5D6' : '#EFE3D3');
  ctx.fillStyle = wg;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h, w, h, [8, 8, 2, 2]);
  ctx.fill();
  ctx.stroke();

  // Mái ngói nghiêng có gân ngói
  ctx.fillStyle = sp.roof;
  ctx.beginPath();
  ctx.moveTo(-w / 2 - 10, -h + 10);
  ctx.lineTo(-w / 2 + 8, -h - 14);
  ctx.lineTo(w / 2 - 8, -h - 14);
  ctx.lineTo(w / 2 + 10, -h + 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bóng đổ dưới mái
  ctx.fillStyle = 'rgba(28, 18, 38, 0.12)';
  ctx.fillRect(-w / 2 + 2, -h + 10, w - 4, 8);

  // 2 cửa sổ tầng 2 có ban công hoa
  for (const wx of [-44, 10]) {
    ctx.fillStyle = night ? '#FFE599' : '#CBEFFF';
    ctx.beginPath();
    ctx.roundRect(wx, -h + 26, 34, 38, 6);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(wx + 17, -h + 26);
    ctx.lineTo(wx + 17, -h + 64);
    ctx.moveTo(wx, -h + 45);
    ctx.lineTo(wx + 34, -h + 45);
    ctx.stroke();
    ctx.strokeStyle = ART_INK;
    ctx.lineWidth = 1.5;
    ctx.fillStyle = sp.roof;
    ctx.fillRect(wx - 3, -h + 62, 40, 5);
  }

  // Biển hiệu gọn tầng 1 + mái hiên sọc
  ctx.fillStyle = sp.roof;
  ctx.beginPath();
  ctx.roundRect(-34, -98, 68, 20, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 11.5px "Noto Sans SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(sp.nameZh, 0, -84);

  const stripes = 6;
  const sw = (w + 8) / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? sp.awning : '#FFFDF8';
    ctx.beginPath();
    ctx.roundRect(-w / 2 - 4 + i * sw, -76, sw, 14, [2, 2, 6, 6]);
    ctx.fill();
    ctx.stroke();
  }

  // Cửa kính & cửa gỗ tầng 1
  ctx.fillStyle = night ? '#FFE8A6' : '#EBF8FF';
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 12, -56, 52, 42, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#6E4C3E';
  ctx.beginPath();
  ctx.roundRect(14, -56, 36, 56, [12, 12, 0, 0]);
  ctx.fill();
  ctx.stroke();
  // Chậu hoa nhỏ chân cửa sổ
  ctx.fillStyle = '#47C985';
  ctx.beginPath();
  ctx.arc(-w / 2 + 24, -14, 7, 0, Math.PI * 2);
  ctx.arc(-w / 2 + 40, -14, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawTrafficLight(ctx: CanvasRenderingContext2D, x: number, groundY: number, time: number, night: boolean) {
  ctx.save();
  ctx.translate(x, groundY);
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 1.6;
  ctx.fillStyle = '#5B6275';
  ctx.fillRect(-3, -104, 6, 104);
  ctx.strokeRect(-3, -104, 6, 104);
  ctx.fillStyle = '#2B2F3D';
  ctx.beginPath();
  ctx.roundRect(-9, -116, 18, 42, 6);
  ctx.fill();
  ctx.stroke();

  const phase = Math.floor(time / 5) % 3;
  const lights = [
    { y: -107, on: '#FF5468', off: '#522530', active: phase === 0 },
    { y: -95, on: '#FFD046', off: '#544620', active: phase === 1 },
    { y: -83, on: '#2CE8A8', off: '#1E4D3E', active: phase === 2 },
  ];
  for (const l of lights) {
    if (l.active && night) {
      const g = ctx.createRadialGradient(0, l.y, 1, 0, l.y, 18);
      g.addColorStop(0, `${l.on}AA`);
      g.addColorStop(1, `${l.on}00`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, l.y, 18, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = l.active ? l.on : l.off;
    ctx.beginPath();
    ctx.arc(0, l.y, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ============================================================================
// 1. BẦU TRỜI & 3 LỚP SKYLINE THÀNH PHỐ 2D TINH XẢO (ZERO ẢNH CŨ!)
// ============================================================================
function drawFarCitySkyline(a: ArtDrawContext) {
  const { ctx, scene, viewW, floorTop, camX, dayPeriod, night, time } = a;
  const horizonY = floorTop - 10;

  ctx.save();
  const hillFar =
    dayPeriod === 'night'
      ? '#21294D'
      : dayPeriod === 'sunset'
        ? '#A5638B'
        : dayPeriod === 'dawn'
          ? '#B3BCE0'
          : scene.id === 'street_lakeside'
            ? '#88C9BE'
            : '#AED0EC';
  ctx.fillStyle = hillFar;
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  for (let x = 0; x <= viewW + 60; x += 60) {
    const wx = x + camX * 0.1;
    const h = 76 + Math.sin(wx * 0.0042) * 34 + Math.cos(wx * 0.0088) * 18;
    ctx.lineTo(x, horizonY - h);
  }
  ctx.lineTo(viewW, horizonY);
  ctx.closePath();
  ctx.fill();

  // Lớp cao ốc đường chân trời (parallax 0.16)
  const towerColor =
    dayPeriod === 'night'
      ? '#2B325C'
      : dayPeriod === 'sunset'
        ? '#B86E82'
        : dayPeriod === 'dawn'
          ? '#BCC4E2'
          : '#BCD6EE';
  const towerHi = dayPeriod === 'night' ? '#3B4478' : dayPeriod === 'sunset' ? '#D98C96' : '#DCEBF9';

  const blockSpan = 115;
  const startIdx = Math.floor((camX * 0.16) / blockSpan) - 1;
  const count = Math.ceil(viewW / blockSpan) + 3;

  for (let i = startIdx; i < startIdx + count; i++) {
    const bx = i * blockSpan - camX * 0.16;
    const seed = Math.abs((i * 73 + 19) % 11);
    const bh = 96 + seed * 14;
    const bw = 64 + (seed % 3) * 18;

    ctx.fillStyle = towerColor;
    if (scene.id === 'street_lakeside') {
      if (i % 4 === 1) {
        for (let tier = 0; tier < 4; tier++) {
          const ty = horizonY - 46 - tier * 24;
          const tw = 46 - tier * 7;
          ctx.fillRect(bx - tw * 0.35, ty, tw * 0.7, 24);
          ctx.beginPath();
          ctx.moveTo(bx - tw * 0.65, ty + 3);
          ctx.quadraticCurveTo(bx, ty - 12, bx + tw * 0.65, ty + 3);
          ctx.closePath();
          ctx.fill();
        }
      }
      continue;
    }

    ctx.beginPath();
    ctx.roundRect(bx, horizonY - bh, bw, bh, [8, 8, 0, 0]);
    ctx.fill();
    ctx.fillStyle = towerHi;
    ctx.fillRect(bx + 3, horizonY - bh + 4, bw * 0.24, bh - 4);
    if (seed % 3 === 0) {
      ctx.fillStyle = towerColor;
      ctx.beginPath();
      ctx.moveTo(bx - 8, horizonY - bh + 4);
      ctx.quadraticCurveTo(bx + bw / 2, horizonY - bh - 26, bx + bw + 8, horizonY - bh + 4);
      ctx.closePath();
      ctx.fill();
    } else if (seed % 3 === 1) {
      ctx.fillStyle = towerColor;
      ctx.fillRect(bx + bw / 2 - 2, horizonY - bh - 24, 4, 24);
    }

    const winAlpha = night ? 0.62 : dayPeriod === 'sunset' ? 0.36 : 0.26;
    ctx.fillStyle = night ? `rgba(255, 228, 140, ${winAlpha})` : `rgba(255, 255, 255, ${winAlpha})`;
    for (let wy = horizonY - bh + 16; wy < horizonY - 26; wy += 16) {
      for (let wx = bx + 10; wx < bx + bw - 14; wx += 14) {
        if ((wx + wy + i) % 5 !== 0) ctx.fillRect(wx, wy, 7, 9);
      }
    }
  }

  // Công trình biểu tượng đường chân trời riêng từng khu
  if (scene.id === 'street_garage') {
    const px = 760 - camX * 0.22;
    if (px > -120 && px < viewW + 120) {
      ctx.strokeStyle = night ? '#5A6FA8' : '#7D9EC4';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(px - 36, horizonY);
      ctx.lineTo(px - 8, horizonY - 82);
      ctx.moveTo(px + 36, horizonY);
      ctx.lineTo(px + 8, horizonY - 82);
      ctx.moveTo(px, horizonY);
      ctx.lineTo(px, horizonY - 236);
      ctx.stroke();
      for (const sp of [
        { y: horizonY - 82, r: 22 },
        { y: horizonY - 168, r: 16 },
        { y: horizonY - 208, r: 7 },
      ]) {
        ctx.fillStyle = night ? '#FF7AA8' : '#EE7A9E';
        ctx.beginPath();
        ctx.arc(px, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (scene.id === 'street_plaza') {
    const px = 660 - camX * 0.2;
    if (px > -140 && px < viewW + 140) {
      for (let t = 0; t < 3; t++) {
        const w = 96 - t * 20;
        const y = horizonY - 70 - t * 44;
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
      ctx.arc(px, horizonY - 196, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (scene.id === 'street_school') {
    const cx = 640 - camX * 0.2;
    if (cx > -120 && cx < viewW + 120) {
      ctx.fillStyle = night ? '#30436B' : '#CEE6DF';
      ctx.fillRect(cx - 28, horizonY - 165, 56, 165);
      ctx.fillStyle = night ? '#1E6659' : '#4EB89B';
      ctx.beginPath();
      ctx.moveTo(cx - 38, horizonY - 160);
      ctx.lineTo(cx, horizonY - 210);
      ctx.lineTo(cx + 38, horizonY - 160);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFFDF5';
      ctx.beginPath();
      ctx.arc(cx, horizonY - 134, 15, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // === DÃY PHỐ TRUNG CẢNH 2.5D MỊN MÀNG CÓ BAN CÔNG, MÁI NGÓI & TÁN CÂY XEN KẼ ===
  const midSpan = 160;
  const midStart = Math.floor((camX * 0.36) / midSpan) - 1;
  const midCount = Math.ceil(viewW / midSpan) + 3;
  const midPalettes =
    dayPeriod === 'night'
      ? ['#2F3152', '#383358', '#2C3D54', '#3B344D']
      : dayPeriod === 'sunset'
        ? ['#D89A8E', '#C98996', '#DFAC8E', '#C48A9F']
        : ['#F7EAD9', '#E6F1EC', '#F6E5EB', '#E8EFF7'];
  const roofPalettes =
    dayPeriod === 'night'
      ? ['#4C355C', '#2B5368', '#6B344A', '#3D486E']
      : ['#D8637A', '#3AA189', '#5A84BA', '#DA8D46'];

  for (let i = midStart; i < midStart + midCount; i++) {
    const mx = i * midSpan - camX * 0.36;
    const s = Math.abs((i * 41 + 7) % 7);
    const mw = 134 + (s % 3) * 14;
    const mh = 94 + (s % 4) * 20;

    if (scene.id === 'street_lakeside' && s % 2 === 0) {
      ctx.fillStyle = night ? '#1E4C47' : '#6CC296';
      ctx.beginPath();
      ctx.arc(mx + 42, horizonY - 26, 48, 0, Math.PI * 2);
      ctx.arc(mx + 98, horizonY - 20, 40, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }

    // Thân nhà trung cảnh có vệt sáng cạnh trái + viền mái sắc nét
    ctx.fillStyle = midPalettes[s % midPalettes.length];
    ctx.strokeStyle = night ? 'rgba(18,16,32,0.5)' : 'rgba(92, 68, 82, 0.22)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(mx, horizonY - mh, mw, mh, [6, 6, 0, 0]);
    ctx.fill();
    ctx.stroke();

    // Cạnh phải đổ bóng 2.5D mềm
    ctx.fillStyle = night ? 'rgba(10, 12, 28, 0.25)' : 'rgba(120, 96, 110, 0.09)';
    ctx.fillRect(mx + mw - 18, horizonY - mh + 12, 18, mh - 12);

    // Mái ngói có gân
    ctx.fillStyle = roofPalettes[s % roofPalettes.length];
    ctx.beginPath();
    ctx.moveTo(mx - 8, horizonY - mh + 6);
    ctx.quadraticCurveTo(mx + mw / 2, horizonY - mh - 16, mx + mw + 8, horizonY - mh + 6);
    ctx.lineTo(mx + mw + 2, horizonY - mh + 14);
    ctx.lineTo(mx - 2, horizonY - mh + 14);
    ctx.closePath();
    ctx.fill();

    // Cửa sổ có khung chia + ban công mảnh
    const cols = 3;
    const rows = mh > 112 ? 3 : 2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const wx = mx + 16 + c * ((mw - 32) / cols);
        const wy = horizonY - mh + 24 + r * 26;
        const lit = night ? (i + r + c) % 3 !== 0 : false;
        ctx.fillStyle = lit ? '#FFE38E' : night ? 'rgba(20, 26, 52, 0.62)' : 'rgba(136, 188, 224, 0.52)';
        ctx.beginPath();
        ctx.roundRect(wx, wy, 20, 16, 3);
        ctx.fill();
        ctx.fillStyle = night ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.45)';
        ctx.fillRect(wx + 2, wy + 2, 7, 12);
        // Thanh ban công nhỏ
        ctx.fillStyle = night ? 'rgba(255,255,255,0.15)' : 'rgba(92, 68, 82, 0.22)';
        ctx.fillRect(wx - 2, wy + 16, 24, 2.5);
      }
    }
  }

  // TÀU ĐIỆN TRÊN CAO (YUBAO METRO)
  if (scene.id === 'street_plaza' || scene.id === 'street_garage' || scene.id === 'street_shopping') {
    const railY = horizonY - 76;
    ctx.fillStyle = night ? '#363C5A' : '#DCE4EE';
    ctx.fillRect(0, railY + 12, viewW, 8);
    ctx.fillStyle = night ? '#272C45' : '#BAC7D8';
    ctx.fillRect(0, railY + 20, viewW, 3);
    const pierStep = 240;
    const pOff = -((camX * 0.42) % pierStep);
    for (let px = pOff; px < viewW + pierStep; px += pierStep) {
      ctx.fillStyle = night ? '#2D324D' : '#C5D1E0';
      ctx.fillRect(px - 6, railY + 22, 12, horizonY - railY - 22);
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
      ctx.fillStyle = scene.id === 'street_shopping' ? '#EE5270' : '#15B89A';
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

export function drawRichStreetBackdrop(a: ArtDrawContext) {
  const { ctx, scene, viewW, floorTop, camX, time, night, dayPeriod, weather } = a;

  const sky = ctx.createLinearGradient(0, 0, 0, floorTop);
  if (dayPeriod === 'night') {
    sky.addColorStop(0, scene.skyNightTop);
    sky.addColorStop(0.65, scene.skyNightBot);
    sky.addColorStop(1, '#583A6E');
  } else if (dayPeriod === 'sunset') {
    sky.addColorStop(0, '#5A4A8C');
    sky.addColorStop(0.45, '#E8747C');
    sky.addColorStop(0.82, '#FFB56B');
    sky.addColorStop(1, '#FFE6B0');
  } else if (dayPeriod === 'dawn') {
    sky.addColorStop(0, '#78B4E8');
    sky.addColorStop(0.5, '#F5B8CC');
    sky.addColorStop(1, '#FFF1D0');
  } else {
    sky.addColorStop(0, weather === 'rain' ? '#8CA6BF' : scene.skyDayTop);
    sky.addColorStop(0.62, weather === 'rain' ? '#C7D6E4' : scene.skyDayBot);
    sky.addColorStop(1, weather === 'rain' ? '#E4ECF2' : '#FFF9EC');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, viewW, floorTop + 14);

  // Bầu trời đêm & Mặt Trời / Mặt Trăng di chuyển ĐÚNG QUỸ ĐẠO ĐÔNG (trái) -> TÂY (phải) theo giờ thực!
  const nowDate = new Date();
  const realHour = nowDate.getHours() + nowDate.getMinutes() / 60;
  const simHour =
    dayPeriod === 'dawn'
      ? 6.6
      : dayPeriod === 'sunset'
        ? 17.4
        : dayPeriod === 'day'
          ? realHour >= 7 && realHour <= 17
            ? realHour
            : 11.8
          : realHour >= 18 || realHour < 6
            ? realHour
            : 21.5;

  if (dayPeriod === 'night' || dayPeriod === 'sunset') {
    if (dayPeriod === 'night') {
      // Mây tinh vân mờ mềm đa tầng (dùng radialGradient dịu mắt — TUYỆT ĐỐI KHÔNG vẽ oval tím viền cứng!)
      for (const [nx, ny, nr, col] of [
        [viewW * 0.28, floorTop * 0.3, 180, 'rgba(92, 128, 224, 0.12)'],
        [viewW * 0.56, floorTop * 0.22, 210, 'rgba(138, 108, 214, 0.10)'],
        [viewW * 0.78, floorTop * 0.36, 170, 'rgba(72, 165, 198, 0.09)'],
      ] as const) {
        const ng = ctx.createRadialGradient(nx, ny, 10, nx, ny, nr);
        ng.addColorStop(0, col);
        ng.addColorStop(1, 'rgba(20, 26, 56, 0)');
        ctx.fillStyle = ng;
        ctx.beginPath();
        ctx.arc(nx, ny, nr, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Rải sao ngẫu nhiên thực sự bằng hàm hash lượng giác (KHÔNG còn tạo thành 3 đường thẳng chéo!)
    const starMaxAlpha = dayPeriod === 'night' ? 1 : 0.4;
    const hash01 = (seed: number) => {
      const v = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
      return v - Math.floor(v);
    };
    for (let i = 0; i < 82; i++) {
      const sx = hash01(i * 3.17 + 1.1) * viewW;
      const sy = 12 + hash01(i * 7.31 + 4.7) * Math.max(46, floorTop * 0.62);
      const twinkle = (0.28 + 0.72 * Math.abs(Math.sin(time * (1.3 + hash01(i) * 2.2) + i * 2.1))) * starMaxAlpha;
      const tint =
        i % 9 === 0
          ? `rgba(175, 225, 255, ${twinkle.toFixed(2)})`
          : i % 11 === 0
            ? `rgba(255, 220, 190, ${twinkle.toFixed(2)})`
            : `rgba(255, 250, 224, ${twinkle.toFixed(2)})`;
      ctx.fillStyle = tint;
      if (i % 13 === 0 && dayPeriod === 'night') {
        const r = 3.2 + twinkle * 2.2;
        ctx.beginPath();
        ctx.moveTo(sx, sy - r);
        ctx.lineTo(sx + 0.9, sy - 0.9);
        ctx.lineTo(sx + r, sy);
        ctx.lineTo(sx + 0.9, sy + 0.9);
        ctx.lineTo(sx, sy + r);
        ctx.lineTo(sx - 0.9, sy + 0.9);
        ctx.lineTo(sx - r, sy);
        ctx.lineTo(sx - 0.9, sy - 0.9);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(sx, sy, i % 5 === 0 ? 1.65 : 0.95, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Sao băng tự nhiên lướt nhẹ qua bầu trời đêm
    if (dayPeriod === 'night') {
      const cycle = time % 11.0;
      if (cycle < 0.95) {
        const p = cycle / 0.95;
        const sx = viewW * 0.22 + p * 260;
        const sy = 34 + p * 82;
        const sg = ctx.createLinearGradient(sx, sy, sx - 58, sy - 18);
        sg.addColorStop(0, `rgba(255, 252, 225, ${(1 - p).toFixed(2)})`);
        sg.addColorStop(1, 'rgba(255, 252, 225, 0)');
        ctx.strokeStyle = sg;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - 58, sy - 18);
        ctx.stroke();
      }
    }
  }

  if (dayPeriod === 'night') {
    // Mặt Trăng mọc từ Đông (trái, 18:00) -> lên đỉnh lúc 00:00 -> lặn Tây (phải, 06:00), luôn nổi gọn trong dải trời Y: 0→160
    const nightHours = simHour >= 18 ? simHour - 18 : simHour + 6; // 0..12
    const moonProg = Math.max(0.06, Math.min(0.94, nightHours / 12));
    const mx = viewW * (0.1 + 0.8 * moonProg);
    const skyCap = Math.max(104, floorTop - 240);
    const my = Math.max(36, skyCap - 16 - Math.sin(moonProg * Math.PI) * Math.min(72, skyCap * 0.56));
    const mg = ctx.createRadialGradient(mx, my, 12, mx, my, 92);
    mg.addColorStop(0, 'rgba(255, 250, 215, 0.95)');
    mg.addColorStop(0.35, 'rgba(205, 222, 255, 0.26)');
    mg.addColorStop(1, 'rgba(170, 195, 255, 0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(mx, my, 92, 0, Math.PI * 2);
    ctx.fill();
    // Mặt trăng sáng dịu có họa tiết hố trăng mềm
    ctx.fillStyle = '#FFF9DF';
    ctx.beginPath();
    ctx.arc(mx, my, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(210, 198, 160, 0.28)';
    ctx.beginPath();
    ctx.arc(mx - 6, my - 4, 5.2, 0, Math.PI * 2);
    ctx.arc(mx + 7, my + 5, 4.0, 0, Math.PI * 2);
    ctx.arc(mx + 3, my - 8, 2.8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Mặt Trời mọc Đông (trái, 06:00) -> lên đỉnh 12:00 -> lặn Tây (phải, 18:00), luôn nổi gọn trong dải trời Y: 0→160
    const sunProg = Math.max(0.05, Math.min(0.95, (simHour - 6) / 12));
    const sunX = viewW * (0.1 + 0.8 * sunProg);
    const skyCap = Math.max(104, floorTop - 240);
    const sunY = Math.max(36, skyCap - 14 - Math.sin(sunProg * Math.PI) * Math.min(72, skyCap * 0.56));
    const sg = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 124);
    sg.addColorStop(0, dayPeriod === 'sunset' ? 'rgba(255, 224, 145, 0.96)' : 'rgba(255, 252, 224, 0.98)');
    sg.addColorStop(0.4, dayPeriod === 'sunset' ? 'rgba(255, 138, 92, 0.36)' : 'rgba(255, 240, 185, 0.32)');
    sg.addColorStop(1, 'rgba(255, 238, 175, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 124, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = dayPeriod === 'sunset' ? '#FFD37A' : '#FFFBE0';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 18, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 6; i++) {
    const cx = ((i * 340 + time * 6.5 - camX * 0.08) % (viewW + 260)) - 120;
    const cy = 34 + (i % 3) * 26;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = night ? 'rgba(180, 195, 245, 0.08)' : 'rgba(166, 206, 238, 0.42)';
    ctx.beginPath();
    ctx.roundRect(-28, 7, 58, 12, 6);
    ctx.fill();
    ctx.fillStyle = night ? 'rgba(255, 255, 255, 0.12)' : 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.arc(-20, 4, 16, 0, Math.PI * 2);
    ctx.arc(0, -4, 23, 0, Math.PI * 2);
    ctx.arc(22, 4, 15, 0, Math.PI * 2);
    ctx.roundRect(-24, 4, 50, 13, 6);
    ctx.fill();
    ctx.restore();
  }

  void drawCityMapKiosk;
  void drawInBetweenTownhouse;
  void drawFarCitySkyline;
  drawDistrictSkyline(a);

  if (scene.id === 'street_garage') {
    const fx = 1520 - camX * 0.45;
    const fy = floorTop - 142;
    if (fx > -160 && fx < viewW + 160) {
      ctx.save();
      ctx.translate(fx, fy);
      ctx.strokeStyle = night ? 'rgba(130, 225, 255, 0.72)' : 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 74, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const ang = time * 0.25 + (i * Math.PI * 2) / 12;
        const gx = Math.cos(ang) * 74;
        const gy = Math.sin(ang) * 74;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(gx, gy);
        ctx.stroke();
        ctx.fillStyle = i % 2 === 0 ? '#EE4B6A' : '#FFD046';
        ctx.beginPath();
        ctx.roundRect(gx - 6, gy - 4, 12, 9, 4);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  if (scene.id === 'street_school') {
    const kx = viewW * 0.74 + Math.sin(time * 0.9) * 30;
    const ky = Math.min(126, floorTop * 0.34) + Math.cos(time * 1.3) * 14;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(kx, ky);
    ctx.quadraticCurveTo(kx - 45, ky + 65, kx - 95, floorTop - 20);
    ctx.stroke();
    ctx.translate(kx, ky);
    ctx.rotate(-0.2 + Math.sin(time * 2.4) * 0.12);
    ctx.fillStyle = '#EE4B6A';
    ctx.strokeStyle = ART_INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.quadraticCurveTo(0, -14, -18, 0);
    ctx.quadraticCurveTo(0, 14, 20, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#FFD046';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.quadraticCurveTo(-32, Math.sin(time * 7) * 10, -46, -Math.sin(time * 7) * 8);
    ctx.stroke();
    ctx.restore();
  }

  if (!night && (scene.id === 'street_plaza' || scene.id === 'street_lakeside')) {
    ctx.save();
    ctx.strokeStyle = night ? 'rgba(255,245,210,0.45)' : 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const birdX = ((time * 34 + i * 38 - camX * 0.15) % (viewW + 160)) - 80;
      const birdY = 48 + i * 12 + Math.sin(time * 3 + i) * 5;
      const flap = Math.sin(time * 9 + i * 1.4) * 5;
      ctx.beginPath();
      ctx.moveTo(birdX - 8, birdY + flap);
      ctx.quadraticCurveTo(birdX - 3, birdY - 4, birdX, birdY);
      ctx.quadraticCurveTo(birdX + 3, birdY - 4, birdX + 8, birdY + flap);
      ctx.stroke();
    }
    ctx.restore();
  }

  // === A4 + A6 + C5: PHỦ KÍN PHỐ DÀY DẶN — 12 MẪU NHÀ PHỐ XEN KẼ + CÂY 6 LOÀI + ĐẠO CỤ ĐA DẠNG! ===
  const treeSpecies: DetailedTreeSpecies =
    scene.id === 'street_shopping' || scene.id === 'street_school' || scene.id === 'street_entertainment'
      ? 'sakura_bloom'
      : scene.id === 'street_lakeside'
        ? 'willow_lake'
        : scene.id === 'street_culture'
          ? 'ginkgo_gold'
          : scene.id === 'street_nightmarket' || scene.id === 'street_chinatown'
            ? 'osmanthus_autumn'
            : 'banyan_green';

  // Phủ kín dãy phố tự nhiên với toán học CHỐNG CHỒNG ĐÈ 100%:
  // Nhà phố thực rộng tối đa ~210 * 1.12 = 235px (bán kính 118px) → bước 266px giữ khe thoáng ~30px trồng cây/đèn giữa 2 nhà, TUYỆT ĐỐI không đè nhau!
  const townScale = 1.12;
  const townHalfW = 122;

  for (let wx = 240; wx < scene.width - 180; wx += 266) {
    const sx = wx - camX;
    if (sx < -260 || sx > viewW + 260) continue;
    const blockedByMain =
      scene.portals.some((p) => {
        if (p.style === 'gate') return Math.abs(p.x - wx) < 168 + townHalfW;
        const t = p.targetScene;
        const isGiant = t === 'int_cathedral' || t === 'int_temple' || t === 'int_school' || t === 'int_station';
        const portalHalfW = isGiant ? 210 : Math.max(p.width, 300) * 0.56;
        return Math.abs(p.x - wx) < portalHalfW + townHalfW + 14;
      }) ||
      scene.stations.some((s) => {
        const isBigBuildingStation =
          s.action === 'open_cinema' ||
          s.action === 'open_music_cafe' ||
          s.action === 'open_racetrack' ||
          s.action === 'open_idiom_tea' ||
          s.action === 'open_food_stall' ||
          s.action === 'open_delivery_post' ||
          s.action === 'open_fish_shop' ||
          s.action === 'open_calligraphy_quiz' ||
          s.action === 'open_museum_quiz' ||
          s.action === 'open_intercity_hub';
        const stHalfW = isBigBuildingStation ? 156 : 96;
        return Math.abs(s.x - wx) < stHalfW + townHalfW + 12;
      }) ||
      (scene.specialDeco === 'plaza_fountain' && Math.abs(2080 - wx) < 165 + townHalfW);

    const slotIdx = Math.round(wx / 266);
    if (blockedByMain) {
      // Vùng đệm sát nhà chức năng chỉ đặt đèn/cây nhỏ (tuyệt đối không đặt nhà phố đè lên nhau!)
      const clearForLamp =
        !scene.portals.some((p) => Math.abs(p.x - wx) < (p.style === 'gate' ? 110 : Math.max(p.width, 280) * 0.54)) &&
        !scene.stations.some((s) => Math.abs(s.x - wx) < 125) &&
        !(scene.specialDeco === 'plaza_fountain' && Math.abs(2080 - wx) < 155);
      if (clearForLamp) {
        if (slotIdx % 2 === 0) {
          drawDetailedTree(ctx, sx, floorTop + 2, treeSpecies, night, time, 1.05);
        } else {
          drawLanternLamp(ctx, sx, floorTop + 2, night, time);
        }
      }
      continue;
    }

    if (scene.id === 'street_garage') {
      if (slotIdx % 3 === 0) {
        drawDetailedTree(ctx, sx - 18, floorTop + 2, 'banyan_green', night, time, 1.15);
        drawStreetLifeProp(ctx, sx + 48, floorTop + 8, 'bench', night, time);
      } else {
        drawGarageTracksideProp(ctx, sx, floorTop + 2, slotIdx, night, time);
      }
      if (slotIdx % 2 === 0) drawLanternLamp(ctx, sx + 88, floorTop + 2, night, time);
    } else if (scene.id === 'street_lakeside') {
      const lakeTree: DetailedTreeSpecies = slotIdx % 2 === 0 ? 'willow_lake' : 'bamboo_grove';
      drawDetailedTree(ctx, sx - 24, floorTop + 2, lakeTree, night, time, 1.16);
      drawStreetLifeProp(ctx, sx + 54, floorTop + 8, slotIdx % 3 === 0 ? 'bench' : slotIdx % 3 === 1 ? 'pigeons' : 'cat', night, time);
      drawLanternLamp(ctx, sx - 78, floorTop + 2, night, time);
    } else if (slotIdx % 4 !== 2) {
      // 3/4 ô đặt dãy nhà phố trang trí 2–3 tầng sát vách liền mạch như phố thật!
      ctx.save();
      ctx.translate(sx, floorTop + 2);
      ctx.scale(townScale, townScale);
      drawDecorativeTownhouse(ctx, 0, 0, slotIdx, scene.id, night);
      ctx.restore();
      if (slotIdx % 3 === 0) {
        drawStreetLifeProp(ctx, sx + 92, floorTop + 6, slotIdx % 6 === 0 ? 'vending' : 'cat', night, time);
      } else {
        drawLanternLamp(ctx, sx + 96, floorTop + 2, night, time);
      }
    } else {
      // 1/4 ô xen kẽ tiểu cảnh công viên mini: cây hoa + bàn dù café / xe hoa / ghế đá / chim bồ câu!
      drawDetailedTree(ctx, sx - 32, floorTop + 2, treeSpecies, night, time, 1.18);
      const deco = slotIdx % 4;
      if (deco === 0) {
        drawCafeUmbrellaSet(ctx, sx + 48, floorTop + 8, scene.id === 'street_shopping' ? '#EE5270' : '#15B89A');
      } else if (deco === 1) {
        drawFlowerCart(ctx, sx + 46, floorTop + 6);
      } else if (deco === 2) {
        drawStreetLifeProp(ctx, sx + 48, floorTop + 8, 'bench', night, time);
      } else {
        drawStreetLifeProp(ctx, sx + 46, floorTop + 8, 'pigeons', night, time);
      }
      drawLanternLamp(ctx, sx - 86, floorTop + 2, night, time);
    }
  }
}

// ============================================================================
// 2. VỈA HÈ LÁT ĐÁ RỘNG THOÁNG + ĐẠI LỘ NHỰA THÀNH PHỐ CÓ ĐÈN GIAO THÔNG
// ============================================================================
export function drawRichStreetFloor(a: ArtDrawContext) {
  const { ctx, scene, viewW, viewH, floorTop, floorBot, camX, time, night } = a;
  const curbY = getSidewalkCurbY(floorTop, floorBot);
  const sidewalkH = curbY - floorTop;

  // 1. Dải bồn cỏ viền đá chân tường (tách rõ chân công trình và vỉa hè lát gạch)
  ctx.fillStyle = night ? '#274E42' : '#5FAF68';
  ctx.fillRect(0, floorTop - 15, viewW, 13);
  ctx.fillStyle = night ? '#356957' : '#84D27B';
  ctx.fillRect(0, floorTop - 15, viewW, 5);
  // Viền đá bo chân bồn cỏ
  ctx.fillStyle = night ? '#5A627A' : '#D9CCB7';
  ctx.fillRect(0, floorTop - 3, viewW, 4);
  ctx.fillStyle = night ? 'rgba(15,20,36,0.45)' : 'rgba(92,64,51,0.22)';
  ctx.fillRect(0, floorTop + 1, viewW, 2);

  // Chấm cỏ & hoa nhỏ rải dọc bồn cỏ
  const tuftStep = 86;
  const tuftOff = -(camX % tuftStep);
  for (let tx = tuftOff - tuftStep; tx < viewW + tuftStep; tx += tuftStep) {
    const idx = Math.abs(Math.round((tx + camX) / tuftStep));
    ctx.fillStyle = night ? '#488870' : '#9BE28F';
    ctx.beginPath();
    ctx.arc(tx + 14, floorTop - 9, 4.5, Math.PI, 0);
    ctx.arc(tx + 21, floorTop - 8, 3.8, Math.PI, 0);
    ctx.fill();
    if (idx % 2 === 0) {
      ctx.fillStyle = idx % 4 === 0 ? (night ? '#F4A261' : '#FFE066') : (night ? '#E295B2' : '#FF8FAB');
      ctx.beginPath();
      ctx.arc(tx + 18, floorTop - 10, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 2. Vỉa hè lát gạch đá khối so le (3 hàng gạch ấm áp, có chênh lệch sắc độ tự nhiên — không còn lưới tím phẳng!)
  const swGrad = ctx.createLinearGradient(0, floorTop, 0, curbY);
  if (night) {
    swGrad.addColorStop(0, '#4F4D66');
    swGrad.addColorStop(0.55, '#45445C');
    swGrad.addColorStop(1, '#3A3A50');
  } else {
    swGrad.addColorStop(0, '#F8F0E2');
    swGrad.addColorStop(0.55, '#EFE4D0');
    swGrad.addColorStop(1, '#E4D6BE');
  }
  ctx.fillStyle = swGrad;
  ctx.fillRect(0, floorTop + 2, viewW, Math.max(0, sidewalkH - 2));

  // Lát 3 hàng gạch đá so le (chỉ vẽ phần lọt trong viewport)
  const rows = 3;
  const usableSwH = Math.max(24, sidewalkH - 18);
  const rowH = usableSwH / rows;
  const brickW = 68;
  for (let r = 0; r < rows; r++) {
    const ry = floorTop + 3 + r * rowH;
    const stagger = r % 2 === 1 ? brickW * 0.5 : 0;
    const startIdx = Math.floor((camX - stagger) / brickW) - 1;
    const endIdx = Math.ceil((camX + viewW - stagger) / brickW) + 1;
    for (let bi = startIdx; bi <= endIdx; bi++) {
      const bx = bi * brickW + stagger - camX;
      const hash = Math.abs((bi * 31 + r * 17) % 5);
      // Chênh sắc độ nhẹ giữa từng viên đá lát vỉa hè
      if (hash === 0) {
        ctx.fillStyle = night ? 'rgba(255,255,255,0.045)' : 'rgba(255,255,255,0.28)';
        ctx.fillRect(bx + 1.5, ry + 1.5, brickW - 3, rowH - 3);
      } else if (hash === 2) {
        ctx.fillStyle = night ? 'rgba(15,18,34,0.12)' : 'rgba(156,128,96,0.09)';
        ctx.fillRect(bx + 1.5, ry + 1.5, brickW - 3, rowH - 3);
      }
      // Nét viền gạch mảnh ấm
      ctx.strokeStyle = night ? 'rgba(255,255,255,0.09)' : 'rgba(130,104,76,0.18)';
      ctx.lineWidth = 1.1;
      ctx.strokeRect(bx + 0.5, ry + 0.5, brickW - 1, rowH - 1);
      // Highlight cạnh trên mỗi viên đá tạo cảm giác nổi 2.5D
      ctx.fillStyle = night ? 'rgba(255,255,255,0.05)' : 'rgba(255,253,248,0.45)';
      ctx.fillRect(bx + 2, ry + 1.5, brickW - 4, 1.5);
    }
  }

  // Ánh đèn vàng ấm phản nhẹ xuống vỉa hè vào ban đêm theo vị trí đèn đường
  if (night) {
    const glowStep = 340;
    const gStart = Math.floor(camX / glowStep) - 1;
    const gEnd = Math.ceil((camX + viewW) / glowStep) + 1;
    for (let gi = gStart; gi <= gEnd; gi++) {
      const gx = gi * glowStep + 140 - camX;
      const pGrad = ctx.createRadialGradient(gx, floorTop + sidewalkH * 0.48, 4, gx, floorTop + sidewalkH * 0.48, 72);
      pGrad.addColorStop(0, 'rgba(255, 214, 128, 0.17)');
      pGrad.addColorStop(1, 'rgba(255, 214, 128, 0)');
      ctx.fillStyle = pGrad;
      ctx.fillRect(gx - 72, floorTop, 144, sidewalkH);
    }
  }

  // 3. Dải gạch vàng dẫn hướng sát mép vỉa hè (tactile paving chuẩn phố hiện đại)
  const tacY = curbY - 14;
  ctx.fillStyle = night ? 'rgba(232, 184, 72, 0.34)' : 'rgba(238, 192, 82, 0.72)';
  ctx.fillRect(0, tacY, viewW, 5.5);
  ctx.fillStyle = night ? 'rgba(15, 20, 36, 0.25)' : 'rgba(148, 108, 36, 0.26)';
  ctx.fillRect(0, tacY + 2.2, viewW, 1.2);

  // 4. Bó vỉa đá khối 3D (curbstone blocks) có khe mạch đá + cạnh vát sáng + bóng đổ xuống rãnh đường + miệng cống
  const curbTopH = 6;
  const curbFaceH = 6;
  const curbBlockW = 64;
  const cStart = Math.floor(camX / curbBlockW) - 1;
  const cEnd = Math.ceil((camX + viewW) / curbBlockW) + 1;

  // Mặt trên bó vỉa
  ctx.fillStyle = night ? '#8287A3' : '#FAF4E8';
  ctx.fillRect(0, curbY - curbTopH, viewW, curbTopH);
  // Mặt đứng bó vỉa (tạo độ cao bậc thềm rõ ràng giữa vỉa hè & lòng đường)
  ctx.fillStyle = night ? '#484C66' : '#C6B79F';
  ctx.fillRect(0, curbY, viewW, curbFaceH);
  // Highlight mép trên + nét viền ink mềm
  ctx.fillStyle = night ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.85)';
  ctx.fillRect(0, curbY - curbTopH, viewW, 1.5);
  ctx.fillStyle = night ? '#27293D' : '#8D7C68';
  ctx.fillRect(0, curbY - 0.5, viewW, 1.2);
  ctx.fillRect(0, curbY + curbFaceH - 0.5, viewW, 1.2);

  // Khe nối từng khối đá bó vỉa + rãnh thoát nước gang mỗi 420px
  for (let ci = cStart; ci <= cEnd; ci++) {
    const cx = ci * curbBlockW - camX;
    ctx.fillStyle = night ? 'rgba(20, 22, 36, 0.55)' : 'rgba(116, 98, 78, 0.36)';
    ctx.fillRect(cx, curbY - curbTopH, 1.5, curbTopH + curbFaceH);
    if (ci % 7 === 0) {
      // Nắp cống thoát nước sát chân bó vỉa
      ctx.fillStyle = night ? '#25293D' : '#5A6173';
      ctx.fillRect(cx + 12, curbY + curbFaceH + 1, 34, 8);
      ctx.strokeStyle = night ? '#49506E' : '#3C4252';
      ctx.lineWidth = 1;
      ctx.strokeRect(cx + 12, curbY + curbFaceH + 1, 34, 8);
      for (let g = 0; g < 5; g++) {
        ctx.fillStyle = night ? '#141726' : '#2E3342';
        ctx.fillRect(cx + 15 + g * 6, curbY + curbFaceH + 2.5, 3, 5);
      }
    }
  }

  // Bóng đổ mềm từ bó vỉa xuống rãnh mặt đường nhựa
  const curbShadow = ctx.createLinearGradient(0, curbY + curbFaceH, 0, curbY + curbFaceH + 12);
  curbShadow.addColorStop(0, 'rgba(18, 14, 30, 0.28)');
  curbShadow.addColorStop(1, 'rgba(18, 14, 30, 0)');
  ctx.fillStyle = curbShadow;
  ctx.fillRect(0, curbY + curbFaceH, viewW, 12);

  // 5. Lòng đường nhựa đại lộ
  const roadStart = curbY + curbFaceH;
  const rg = ctx.createLinearGradient(0, roadStart, 0, viewH);
  if (scene.specialDeco === 'lakeside_water') {
    rg.addColorStop(0, night ? '#3E3C54' : '#DFD2BC');
    rg.addColorStop(1, night ? '#28263A' : '#C5B498');
  } else {
    rg.addColorStop(0, night ? '#31364C' : '#5D657A');
    rg.addColorStop(0.5, night ? '#292E42' : '#50576B');
    rg.addColorStop(1, night ? '#1F2334' : '#43495B');
  }
  ctx.fillStyle = rg;
  ctx.fillRect(0, roadStart, viewW, viewH - roadStart);

  // Vạch kẻ biên lòng đường mảnh sạch sẽ sát rãnh
  if (scene.specialDeco !== 'lakeside_water' && scene.specialDeco !== 'race_track') {
    ctx.fillStyle = night ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.42)';
    ctx.fillRect(0, roadStart + 10, viewW, 2);
  }

  if (scene.specialDeco !== 'lakeside_water' && scene.specialDeco !== 'race_track') {
    ctx.fillStyle = night ? 'rgba(255,255,255,0.24)' : 'rgba(255,255,255,0.68)';
    for (const wx of [235, scene.width - 245]) {
      const zx = wx - camX;
      if (zx > -90 && zx < viewW + 90) {
        const stripes = 6;
        const sh = (floorBot - roadStart - 18) / stripes;
        for (let i = 0; i < stripes; i++) {
          ctx.fillRect(zx - 26, roadStart + 10 + i * sh, 52, sh * 0.56);
        }
        drawTrafficLight(ctx, zx + 42, curbY - 2, time, night);
      }
    }
  }

  if (scene.specialDeco === 'race_track') {
    const cw = 36;
    const cOff = -(camX % (cw * 2));
    for (let x = cOff - cw * 2; x < viewW + cw * 2; x += cw) {
      const idx = Math.round((x + camX) / cw);
      ctx.fillStyle = idx % 2 === 0 ? '#EE4B6A' : '#FFFFFF';
      ctx.fillRect(x, curbY + 4, cw, 8);
      ctx.fillRect(x, floorBot + 4, cw, 8);
    }
    for (const line of [
      { wx: 1200, txt: 'XUẤT PHÁT' },
      { wx: 3440, txt: 'VẠCH ĐÍCH' },
    ]) {
      const lx = line.wx - camX;
      if (lx > -100 && lx < viewW + 100) {
        const rows = 10;
        const rh = (floorBot - curbY) / rows;
        for (let r = 0; r < rows; r++) {
          ctx.fillStyle = r % 2 === 0 ? '#FFFFFF' : '#252236';
          ctx.fillRect(lx, curbY + 4 + r * rh, 12, rh);
          ctx.fillStyle = r % 2 === 1 ? '#FFFFFF' : '#252236';
          ctx.fillRect(lx + 12, curbY + 4 + r * rh, 12, rh);
        }
        drawArtPill(ctx, lx + 12, floorTop - 26, line.txt, '#FFD046', ART_INK);
      }
    }
  } else if (scene.specialDeco === 'lakeside_water') {
    const waterY = curbY + (floorBot - curbY) * 0.48;
    // Bờ kè đá 2.5D có thành đứng rêu phong
    ctx.fillStyle = night ? '#5A536E' : '#EFE3CF';
    ctx.fillRect(0, waterY - 12, viewW, 10);
    ctx.fillStyle = night ? '#3C3952' : '#9DA89F';
    ctx.fillRect(0, waterY - 2, viewW, 6);

    // Mặt nước 3 tầng chuẩn Art Bible (#45A9C4 gần bờ -> #2A85A5 -> #1E6A8A giữa hồ)
    const wg = ctx.createLinearGradient(0, waterY + 4, 0, viewH);
    wg.addColorStop(0, night ? '#245A78' : '#45A9C4');
    wg.addColorStop(0.52, night ? '#194563' : '#2A85A5');
    wg.addColorStop(1, night ? '#11304A' : '#1E6A8A');
    ctx.fillStyle = wg;
    ctx.fillRect(0, waterY + 4, viewW, viewH - waterY - 4);

    // Bọt sóng trắng ôm sát bờ kè
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, waterY + 7);
    ctx.lineTo(viewW, waterY + 7);
    ctx.stroke();

    // Vệt phản chiếu đèn lồng vàng cam `#FFB84D` rung rinh trên mặt nước vào ban đêm
    if (night) {
      for (let wx = 180; wx < scene.width - 100; wx += 280) {
        const rx = wx - camX;
        if (rx < -40 || rx > viewW + 40) continue;
        for (let k = 0; k < 4; k++) {
          const rw = 20 - k * 3 + Math.sin(time * 4.8 + k + wx) * 3.5;
          ctx.fillStyle = `rgba(255, 184, 77, ${(0.28 - k * 0.05).toFixed(2)})`;
          ctx.beginPath();
          ctx.ellipse(rx + Math.sin(time * 3 + k) * 3, waterY + 18 + k * 11, Math.max(4, rw), 2.8, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    const ws = 130;
    const wOff = -((camX + time * 18) % ws);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = 2;
    for (let x = wOff; x < viewW + ws; x += ws) {
      const wy = waterY + 24 + Math.sin(time * 2 + x * 0.02) * 2;
      ctx.beginPath();
      ctx.moveTo(x, wy);
      ctx.quadraticCurveTo(x + 22, wy - 5, x + 44, wy);
      ctx.stroke();
    }
    for (let wx = 320; wx < scene.width - 200; wx += 420) {
      const lx = wx - camX;
      if (lx < -40 || lx > viewW + 40) continue;
      ctx.fillStyle = night ? '#266E59' : '#3EBF84';
      ctx.beginPath();
      ctx.ellipse(lx, waterY + 42, 16, 7, 0, 0.25, Math.PI * 1.9);
      ctx.lineTo(lx, waterY + 42);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FF9EBB';
      ctx.beginPath();
      ctx.arc(lx + 4, waterY + 38, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (scene.specialDeco !== 'lakeside_water') {
    const midY = (curbY + 8 + floorBot) * 0.52;
    ctx.strokeStyle = night ? 'rgba(255, 214, 110, 0.34)' : 'rgba(255, 232, 160, 0.72)';
    ctx.setLineDash([34, 26]);
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-(camX % 60), midY);
    ctx.lineTo(viewW + 60, midY);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

// ============================================================================
// 3. TÒA NHÀ 2–3 TẦNG 2.5D KIẾN TRÚC Á ĐÔNG CHI TIẾT (MÁI NGÓI · CỘT GỖ · TỦ KÍNH)
// ============================================================================
function drawCurvedTiledRoof(
  ctx: CanvasRenderingContext2D,
  w: number,
  yEave: number,
  roofH: number,
  colorMain: string,
  colorDark: string,
  ridgeGold = '#FFD046',
) {
  const half = w / 2 + 18;
  ctx.save();
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 1.65;
  ctx.lineJoin = 'round';

  // Đổ bóng gầm mái lên mặt tường
  ctx.fillStyle = 'rgba(32, 20, 42, 0.14)';
  ctx.fillRect(-w / 2 + 2, yEave + 6, w - 4, 11);

  // Mái ngói cong 2 đầu vút kiểu Á Đông
  const rg = ctx.createLinearGradient(0, yEave - roofH, 0, yEave + 10);
  rg.addColorStop(0, colorDark);
  rg.addColorStop(0.55, colorMain);
  rg.addColorStop(1, colorDark);
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.moveTo(-half - 8, yEave + 4);
  ctx.quadraticCurveTo(-half + 10, yEave - roofH * 0.45, -w * 0.34, yEave - roofH);
  ctx.lineTo(w * 0.34, yEave - roofH);
  ctx.quadraticCurveTo(half - 10, yEave - roofH * 0.45, half + 8, yEave + 4);
  ctx.quadraticCurveTo(0, yEave + 12, -half - 8, yEave + 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Các đường gân sống ngói âm dương dọc theo mái
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1.3;
  const ribCount = Math.max(6, Math.round(w / 24));
  for (let i = 1; i < ribCount; i++) {
    const t = i / ribCount;
    const topX = -w * 0.32 + t * (w * 0.64);
    const botX = -half + 6 + t * (half * 2 - 12);
    ctx.beginPath();
    ctx.moveTo(topX, yEave - roofH + 2);
    ctx.quadraticCurveTo((topX + botX) * 0.5, yEave - roofH * 0.35, botX, yEave + 5);
    ctx.stroke();
  }

  // Thanh nóc mái + 2 đầu kìm vàng tinh xảo
  ctx.fillStyle = ridgeGold;
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-w * 0.36, yEave - roofH - 5, w * 0.72, 7, 3);
  ctx.fill();
  ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(side * (w * 0.36), yEave - roofH - 2, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawAutoPlaque(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  line1: string,
  line2: string | null,
  bg: string,
  borderColor = '#FFD046',
  textColor = '#FFFFFF',
) {
  ctx.save();
  const hasTop = Boolean(line1 && line1.trim());
  const singleText = hasTop ? line1 : line2 ?? '';
  const hasTwo = hasTop && Boolean(line2 && line2.trim() && line2.trim() !== line1.trim());

  let w1 = 0;
  let w2 = 0;
  if (hasTwo) {
    ctx.font = '700 14.5px "Noto Sans SC", sans-serif';
    w1 = ctx.measureText(line1).width;
    ctx.font = '700 10.8px "Baloo 2", sans-serif';
    w2 = ctx.measureText(line2!).width;
  } else {
    ctx.font = '800 13px "Be Vietnam Pro", "Baloo 2", sans-serif';
    w1 = ctx.measureText(singleText).width;
  }
  const boxW = Math.max(124, Math.max(w1, w2) + 30);
  const boxH = hasTwo ? 38 : 30;

  ctx.shadowColor = 'rgba(28, 18, 38, 0.22)';
  ctx.shadowBlur = 7;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = bg;
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - boxW / 2, y - boxH / 2, boxW, boxH, 9);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.stroke();

  // Khung viền lụa mảnh bên trong
  ctx.strokeStyle = 'rgba(255, 240, 195, 0.38)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x - boxW / 2 + 3.5, y - boxH / 2 + 3.5, boxW - 7, boxH - 7, 6);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = textColor;
  if (hasTwo) {
    ctx.font = '700 14.5px "Noto Sans SC", sans-serif';
    ctx.fillText(line1, x, y - 2);
    ctx.font = '700 10.8px "Baloo 2", sans-serif';
    ctx.fillStyle = 'rgba(255, 252, 240, 0.94)';
    ctx.fillText(line2!, x, y + 12.5);
  } else {
    ctx.font = '800 13px "Be Vietnam Pro", "Baloo 2", sans-serif';
    ctx.fillText(singleText, x, y + 4.5);
  }
  ctx.restore();
}

function drawTimberFraming(ctx: CanvasRenderingContext2D, w: number, h: number, timberColor: string, night: boolean) {
  ctx.save();
  // Cột gỗ 2 góc mặt tiền + dầm ngang phân tầng
  ctx.fillStyle = timberColor;
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 1.4;
  ctx.fillRect(-w / 2 + 1, -h + 12, 9, h - 24);
  ctx.strokeRect(-w / 2 + 1, -h + 12, 9, h - 24);
  ctx.fillRect(w / 2 - 10, -h + 12, 9, h - 24);
  ctx.strokeRect(w / 2 - 10, -h + 12, 9, h - 24);

  // Dầm gỗ phân chia tầng 1 & tầng 2 (cao hơn cửa vòm 94px để không chạm đỉnh cửa)
  ctx.fillRect(-w / 2 - 2, -118, w + 4, 7);
  ctx.strokeRect(-w / 2 - 2, -118, w + 4, 7);

  // Chân đế đá ốp gạch vững chắc
  ctx.fillStyle = night ? '#514A66' : '#DDD0BE';
  ctx.fillRect(-w / 2 + 1, -16, w - 2, 15);
  ctx.strokeStyle = 'rgba(69, 48, 60, 0.2)';
  ctx.lineWidth = 1;
  for (let x = -w / 2 + 22; x < w / 2 - 10; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, -16);
    ctx.lineTo(x, -1);
    ctx.stroke();
  }
  ctx.restore();
}

function drawUpperFloorWindows(
  ctx: CanvasRenderingContext2D,
  w: number,
  yTop: number,
  night: boolean,
  accent: string,
  count = 3,
) {
  const winW = 36;
  const winH = 42;
  const gap = (w - 56 - count * winW) / Math.max(1, count - 1);
  for (let i = 0; i < count; i++) {
    const wx = -w / 2 + 28 + i * (winW + gap);
    // Khung gỗ ngoài cửa sổ
    ctx.fillStyle = night ? '#48384A' : '#8C5C42';
    ctx.strokeStyle = ART_INK;
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    ctx.roundRect(wx - 2.5, yTop - 2.5, winW + 5, winH + 5, [9, 9, 4, 4]);
    ctx.fill();
    ctx.stroke();

    // Kính sáng ấm (ban đêm phát sáng vàng)
    const wg = ctx.createLinearGradient(wx, yTop, wx, yTop + winH);
    if (night) {
      wg.addColorStop(0, '#FFF1B3');
      wg.addColorStop(1, '#F2B968');
    } else {
      wg.addColorStop(0, '#BCEBFF');
      wg.addColorStop(1, '#E8F9FF');
    }
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.roundRect(wx, yTop, winW, winH, [7, 7, 2, 2]);
    ctx.fill();
    ctx.stroke();

    // Rèm vải 2 bên bên trong cửa sổ
    ctx.fillStyle = night ? 'rgba(210, 128, 86, 0.35)' : 'rgba(255, 255, 255, 0.58)';
    ctx.beginPath();
    ctx.moveTo(wx + 1, yTop + 1);
    ctx.lineTo(wx + 10, yTop + 1);
    ctx.quadraticCurveTo(wx + 7, yTop + winH * 0.5, wx + 3, yTop + winH - 1);
    ctx.lineTo(wx + 1, yTop + winH - 1);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(wx + winW - 1, yTop + 1);
    ctx.lineTo(wx + winW - 10, yTop + 1);
    ctx.quadraticCurveTo(wx + winW - 7, yTop + winH * 0.5, wx + winW - 3, yTop + winH - 1);
    ctx.lineTo(wx + winW - 1, yTop + winH - 1);
    ctx.closePath();
    ctx.fill();

    // Nan cửa sổ chữ thập mảnh
    ctx.strokeStyle = '#FFFDF8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(wx + winW / 2, yTop + 1);
    ctx.lineTo(wx + winW / 2, yTop + winH - 1);
    ctx.moveTo(wx + 1, yTop + winH * 0.52);
    ctx.lineTo(wx + winW - 1, yTop + winH * 0.52);
    ctx.stroke();

    // Bệ cửa sổ + bồn hoa nở
    ctx.strokeStyle = ART_INK;
    ctx.lineWidth = 1.4;
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.roundRect(wx - 4.5, yTop + winH - 1, winW + 9, 7, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3EB87C';
    ctx.beginPath();
    ctx.arc(wx + 8, yTop + winH - 2.5, 4.4, 0, Math.PI * 2);
    ctx.arc(wx + winW - 8, yTop + winH - 2.5, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FF7FA0';
    ctx.beginPath();
    ctx.arc(wx + 18, yTop + winH - 3.5, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Vẽ 10 Kiến Trúc Nhà Riêng 2D mới (dùng chung cho Phố Hồ Tây Hồ, Tiệm Địa Ốc & Nhà Của Tôi). */
export function drawCustomHouseFacade(
  ctx: CanvasRenderingContext2D,
  houseId: HouseStyleId | undefined,
  w: number,
  h: number,
  night: boolean,
  includeDoor = false,
) {
  drawHouseFacade2D(ctx, houseId, w, h, night, includeDoor);
}

export function drawRichStreetPortals(a: ArtDrawContext) {
  const { ctx, scene, viewW, floorTop, camX, time, night, nearId } = a;
  // Khóa tỉ lệ nhà cửa to rõ chuẩn dải Y: 160→400 (~240px) & cửa cao ~1.32–1.35× nhân vật (3.5–4 công trình/16:9)
  const compactScale = 1.08;

  for (const p of scene.portals) {
    const sx = p.x - camX;
    if (sx < -360 || sx > viewW + 360) continue;
    const isNear = nearId === p.id;
    const pulse = Math.sin(time * 4.8) * 3;

    ctx.save();
    ctx.translate(sx, floorTop + 4);
    ctx.scale(compactScale, compactScale);

    if (p.style === 'gate') {
      drawThemedDistrictGate(ctx, p, night, time, isNear, (c, px, py, txt, bg, fg) =>
        drawArtPill(c, px, py, txt, bg, fg),
      );
    } else if (p.style === 'door') {
      const target = p.targetScene;
      const cityAsset = mapPortalSceneToCityAsset(target);
      const isLandmarkGiant = target === 'int_cathedral' || target === 'int_temple';
      const isWideCampus =
        target === 'int_station' ||
        target === 'int_school' ||
        target === 'int_hospital' ||
        target === 'int_theater' ||
        target === 'int_garage';
      const spriteTargetH =
        target === 'int_cathedral'
          ? 344
          : target === 'int_temple'
            ? 326
            : isWideCampus
              ? 304
              : 286;
      if (cityAsset && drawCityBuildingSpriteIfAvailable(ctx, cityAsset, 0, isLandmarkGiant ? 10 : 6, spriteTargetH, night)) {
        // 20 tòa nhà V4 mới đã có sẵn biển tên tiếng Việt sắc nét trên mặt tiền → chỉ hiện nhãn tương tác gọn phía trên mái khi đứng gần!
        if (isNear) {
          drawArtPill(
            ctx,
            0,
            -spriteTargetH - 8 + pulse * 0.45,
            `🚪 Vào ${p.labelVi} (E)`,
            p.accent,
            '#FFFDF5',
            '#FFD046',
          );
        }
        ctx.restore();
        continue;
      }
      const isGarage = target === 'int_garage';
      const isSchool = target === 'int_school';
      const isArena = target === 'int_arena';
      const isBoba = target === 'int_boba';
      const isHair = target === 'int_shop_hair';
      const isFashion = target === 'int_shop_fashion';
      const isWings = target === 'int_shop_wings';
      const isPet = target === 'int_shop_pet';
      const isHome = target === 'int_home';
      const isHotpot = target === 'int_hotpot';
      const isTheater = target === 'int_theater';
      const isStation = target === 'int_station';
      const isPolice = target === 'int_police';
      const isHospital = target === 'int_hospital';
      const isLibrary = target === 'int_library';
      const isBank = target === 'int_bank';
      const isRealEstate = target === 'int_shop_realestate';
      const isFurniture = target === 'int_shop_furniture';
      const isEntertainmentGate = target === 'street_entertainment';

      // Phân bậc kích thước bề thế theo chức năng (nhân compactScale 1.08 → ngang 300–395px, cao 236–268px lấp dải Y: 160→400)
      const w = isSchool || isStation ? 364 : isHospital ? 338 : isTheater || isGarage || isRealEstate || isFurniture ? 314 : isPolice || isBank || isLibrary ? 296 : Math.max(p.width + 40, 278);
      const h = isSchool || isStation ? 242 : isHospital ? 236 : isTheater || isBank || isRealEstate || isFurniture ? 228 : isPolice || isLibrary || isGarage ? 224 : 216;

      ctx.fillStyle = 'rgba(24, 16, 36, 0.18)';
      ctx.beginPath();
      ctx.roundRect(-w / 2 - 12, -4, w + 32, 14, 7);
      ctx.fill();

      ctx.strokeStyle = ART_INK;
      ctx.lineWidth = 1.7;

      if (isHome) {
        drawCustomHouseFacade(ctx, a.houseStyle, w, h, night);
      } else {
        // Mặt hông 2.5D tạo chiều sâu
        ctx.fillStyle = night ? '#3A324D' : '#D9CBB8';
        ctx.beginPath();
        ctx.roundRect(w / 2 - 4, -h + 8, 15, h - 8, [0, 8, 4, 0]);
        ctx.fill();
        ctx.stroke();

        // Mặt tiền chính chuyển sắc mềm
        const wallGrad = ctx.createLinearGradient(-w / 2, -h, w / 2, 0);
        wallGrad.addColorStop(0, p.wallColor ?? '#FFF9F0');
        wallGrad.addColorStop(1, night ? '#CFC6D9' : '#EFE2D1');
        ctx.fillStyle = wallGrad;
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h, w, h, [12, 12, 4, 4]);
        ctx.fill();
        ctx.stroke();

        // Khung gỗ & chân đế đá
        const timber = isGarage ? '#2D486E' : isWings ? '#57489E' : isPet ? '#198A72' : '#8A563C';
        drawTimberFraming(ctx, w, h, timber, night);
      }

      if (isHome) {
        // Đã vẽ trọn bộ kiến trúc Nhà Riêng tùy chỉnh phía trên!
      } else if (isGarage) {
        ctx.fillStyle = '#1B3B6B';
        ctx.beginPath();
        ctx.roundRect(-w / 2 - 10, -h - 20, w + 20, 34, 10);
        ctx.fill();
        ctx.stroke();
        for (let x = -w / 2; x < w / 2 - 14; x += 14) {
          ctx.fillStyle = Math.round((x + w / 2) / 14) % 2 === 0 ? '#FFFFFF' : '#252236';
          ctx.fillRect(x, -h + 14, 14, 7);
        }
        // Kính showroom toàn cảnh tầng 2 có ánh sáng phản chiếu
        ctx.fillStyle = night ? '#274F80' : '#BFE8FF';
        ctx.beginPath();
        ctx.roundRect(-w / 2 + 20, -h + 32, w - 40, 56, 9);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.34)';
        ctx.beginPath();
        ctx.moveTo(-w / 2 + 40, -h + 32);
        ctx.lineTo(-w / 2 + 66, -h + 32);
        ctx.lineTo(-w / 2 + 44, -h + 88);
        ctx.lineTo(-w / 2 + 18, -h + 88);
        ctx.closePath();
        ctx.fill();

        const bays = [
          { x: -w / 2 + 18, carColor: '#EE4B6A' },
          { x: w / 2 - 88, carColor: '#FFD046' },
        ];
        for (const bay of bays) {
          ctx.fillStyle = night ? '#2A4E7A' : '#D9F3FF';
          ctx.beginPath();
          ctx.roundRect(bay.x, -90, 70, 68, 9);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = bay.carColor;
          ctx.beginPath();
          ctx.roundRect(bay.x + 10, -48, 50, 18, 7);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.roundRect(bay.x + 19, -59, 30, 12, 5);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#2C2838';
          ctx.beginPath();
          ctx.arc(bay.x + 20, -30, 5.5, 0, Math.PI * 2);
          ctx.arc(bay.x + 50, -30, 5.5, 0, Math.PI * 2);
          ctx.fill();
        }
        // Bỏ biển dọc chữ Hán trên khu Gara phố thường (thuần tiếng Việt)
      } else if (isBoba) {
        // Mái ngói hồng dâu có sống ngói + ly trà sữa biểu tượng trên nóc!
        drawCurvedTiledRoof(ctx, w, -h + 10, 34, '#EA6485', '#C23D60', '#FFE08A');
        ctx.save();
        ctx.translate(0, -h - 28);
        ctx.fillStyle = '#E8B88A';
        ctx.beginPath();
        ctx.moveTo(-19, -30);
        ctx.lineTo(19, -30);
        ctx.lineTo(14, 0);
        ctx.lineTo(-14, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = ART_INK;
        for (const bx of [-7, 0, 7, -3.5, 3.5]) {
          ctx.beginPath();
          ctx.arc(bx, bx % 2 === 0 ? -6 : -11, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#FFF7F0';
        ctx.beginPath();
        ctx.arc(0, -30, 19, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#EE4B6A';
        ctx.fillRect(-3, -58, 6, 17);
        ctx.strokeRect(-3, -58, 6, 17);
        ctx.restore();

        drawUpperFloorWindows(ctx, w, -h + 38, night, '#EE5270', 3);

        // Mái hiên sọc đỏ trắng có viền lượn sóng
        const stripes = 10;
        const sw = (w + 14) / stripes;
        for (let i = 0; i < stripes; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#EE5270' : '#FFFBF3';
          ctx.beginPath();
          ctx.roundRect(-w / 2 - 7 + i * sw, -104, sw, 18, [2, 2, 8, 8]);
          ctx.fill();
          ctx.stroke();
        }
        // 2 khung kính trưng bày ấm áp bên trong có đèn treo, quầy ly trà sữa & bánh ngọt!
        for (const wx of [-w / 2 + 18, w / 2 - 78]) {
          ctx.fillStyle = night ? '#FFE599' : '#FFF3E4';
          ctx.beginPath();
          ctx.roundRect(wx, -80, 60, 54, 8);
          ctx.fill();
          ctx.stroke();
          // Đèn thả nhỏ trong kính
          ctx.fillStyle = '#FFD046';
          ctx.beginPath();
          ctx.arc(wx + 30, -70, 4.5, 0, Math.PI * 2);
          ctx.fill();
          // Kệ gỗ + ly trà sữa màu pastel
          ctx.fillStyle = '#C98349';
          ctx.fillRect(wx + 6, -48, 48, 4);
          ctx.fillStyle = '#E8B88A';
          ctx.fillRect(wx + 12, -60, 10, 12);
          ctx.fillStyle = '#FF9EBB';
          ctx.fillRect(wx + 26, -60, 10, 12);
          ctx.fillStyle = '#8FE0B8';
          ctx.fillRect(wx + 40, -60, 10, 12);
          // Vệt bóng kính
          ctx.fillStyle = 'rgba(255,255,255,0.34)';
          ctx.fillRect(wx + 6, -77, 10, 48);
        }
        // Bảng menu đứng gỗ xinh xắn ngoài cửa
        ctx.fillStyle = '#4B363E';
        ctx.beginPath();
        ctx.roundRect(-w / 2 - 22, -32, 18, 28, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFE699';
        ctx.fillRect(-w / 2 - 19, -26, 12, 2.5);
        ctx.fillRect(-w / 2 - 19, -20, 9, 2.5);
        // Bỏ biển dọc chữ Hán trên Quán Trà Sữa phố thường (thuần tiếng Việt)
      } else if (isHair) {
        drawCurvedTiledRoof(ctx, w, -h + 10, 32, '#FF7FA0', '#D9557B', '#FFF5C2');
        drawUpperFloorWindows(ctx, w, -h + 38, night, '#FF7FA0', 3);
        const stripes = 8;
        const sw = (w + 12) / stripes;
        for (let i = 0; i < stripes; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#FF8FAB' : '#B8F2E6';
          ctx.beginPath();
          ctx.roundRect(-w / 2 - 6 + i * sw, -104, sw, 17, [2, 2, 8, 8]);
          ctx.fill();
          ctx.stroke();
        }
        for (const wx of [-w / 2 + 18, w / 2 - 68]) {
          ctx.fillStyle = night ? '#FFE5B4' : '#E8F9FF';
          ctx.beginPath();
          ctx.roundRect(wx, -80, 50, 54, [20, 20, 4, 4]);
          ctx.fill();
          ctx.stroke();
          // Gương tròn đèn LED bên trong cửa kính salon
          ctx.fillStyle = '#FFFDF5';
          ctx.beginPath();
          ctx.arc(wx + 25, -56, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        // Bỏ biển dọc chữ Hán trên Salon Tóc phố thường (thuần tiếng Việt)
      } else if (isFashion) {
        drawCurvedTiledRoof(ctx, w, -h + 12, 38, '#C93552', '#96223A', '#FFD046');
        drawUpperFloorWindows(ctx, w, -h + 42, night, '#C93552', 3);
        const displays = [
          { x: -w / 2 + 18, dressColor: '#7EC8F2', trim: '#FFFFFF' },
          { x: w / 2 - 74, dressColor: '#E83D5B', trim: '#FFD046' },
        ];
        for (const d of displays) {
          ctx.fillStyle = night ? '#FFF0C2' : '#FFF7FA';
          ctx.beginPath();
          ctx.roundRect(d.x, -86, 56, 66, [16, 16, 4, 4]);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = d.dressColor;
          ctx.beginPath();
          ctx.moveTo(d.x + 28, -72);
          ctx.lineTo(d.x + 42, -28);
          ctx.lineTo(d.x + 14, -28);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = d.trim;
          ctx.fillRect(d.x + 20, -52, 16, 4);
        }
        // Bỏ biển dọc chữ Hán trên Tiệm Thời Trang phố thường (thuần tiếng Việt)
      } else if (isWings) {
        drawCurvedTiledRoof(ctx, w, -h + 12, 34, '#705FD1', '#4E3EA8', '#7CF4D8');
        ctx.save();
        ctx.translate(0, -h - 26);
        ctx.fillStyle = '#7CF4D8';
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(0, 4);
          ctx.quadraticCurveTo(side * 24, -22, side * 38, -10);
          ctx.quadraticCurveTo(side * 24, 6, 0, 10);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
        drawUpperFloorWindows(ctx, w, -h + 40, night, '#7E6FD1', 3);
        for (const wx of [-w / 2 + 18, w / 2 - 70]) {
          ctx.fillStyle = night ? '#3E3275' : '#EFEAFF';
          ctx.beginPath();
          ctx.roundRect(wx, -84, 52, 58, [24, 24, 6, 6]);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FFD046';
          ctx.beginPath();
          ctx.arc(wx + 26, -54, 8, 0, Math.PI * 2);
          ctx.fill();
        }
        // Bỏ biển dọc chữ Hán trên Tiệm Phụ Kiện phố thường (thuần tiếng Việt)
      } else if (isPet) {
        drawCurvedTiledRoof(ctx, w, -h + 12, 32, '#17B596', '#0E856D', '#FFE08A');
        ctx.fillStyle = '#2B2638';
        ctx.beginPath();
        ctx.arc(-34, -h - 26, 13, 0, Math.PI * 2);
        ctx.arc(34, -h - 26, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(0, -h - 22, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#2B2638';
        ctx.beginPath();
        ctx.arc(-8, -h - 23, 3.8, 0, Math.PI * 2);
        ctx.arc(8, -h - 23, 3.8, 0, Math.PI * 2);
        ctx.fill();
        drawUpperFloorWindows(ctx, w, -h + 40, night, '#15B89A', 3);
        for (const wx of [-w / 2 + 18, w / 2 - 70]) {
          ctx.fillStyle = night ? '#27594D' : '#DDF8F0';
          ctx.beginPath();
          ctx.roundRect(wx, -82, 52, 54, 10);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#F5B351';
          ctx.beginPath();
          ctx.arc(wx + 26, -46, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        // Bỏ biển dọc chữ Hán trên Tiệm Thú Cưng phố thường (thuần tiếng Việt)
      } else if (isRealEstate) {
        // TIỆM ĐỊA ỐC — Mái ngọc bảo sang trọng + biểu tượng Chìa Khóa & Ngôi Nhà + biển đèn tiếng Việt nổi bật
        drawCurvedTiledRoof(ctx, w, -h + 12, 34, '#0D9488', '#0F5E57', '#FFD046');
        // Biểu tượng ngôi nhà + chìa khóa vàng trên nóc
        ctx.fillStyle = '#0F766E';
        ctx.beginPath();
        ctx.roundRect(-64, -h - 52, 128, 36, 12);
        ctx.fill();
        ctx.strokeStyle = '#FFD046';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.strokeStyle = ART_INK;
        ctx.lineWidth = 1.7;
        ctx.fillStyle = '#FFFDF5';
        ctx.font = '800 13px "Be Vietnam Pro", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🏠 TIỆM ĐỊA ỐC', 0, -h - 34);
        drawUpperFloorWindows(ctx, w, -h + 40, night, '#0D9488', 3);
        // 2 khung kính trưng bày mô hình nhà & bản vẽ tầng
        for (const wx of [-w / 2 + 18, w / 2 - 78]) {
          ctx.fillStyle = night ? '#FEF3C7' : '#E6FAF7';
          ctx.beginPath();
          ctx.roundRect(wx, -84, 60, 56, 8);
          ctx.fill();
          ctx.stroke();
          // Mô hình nhà thu nhỏ trong tủ kính
          ctx.fillStyle = '#14B8A6';
          ctx.beginPath();
          ctx.moveTo(wx + 12, -46);
          ctx.lineTo(wx + 30, -64);
          ctx.lineTo(wx + 48, -46);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FFFDF5';
          ctx.fillRect(wx + 18, -46, 24, 15);
          ctx.strokeRect(wx + 18, -46, 24, 15);
        }
      } else if (isFurniture) {
        // TIỆM NỘI THẤT — Mái cam ấm áp + biểu tượng Sofa & Đèn + khung kính trưng bày nội thất
        drawCurvedTiledRoof(ctx, w, -h + 12, 34, '#D97706', '#92400E', '#FDE68A');
        ctx.fillStyle = '#B45309';
        ctx.beginPath();
        ctx.roundRect(-72, -h - 52, 144, 36, 12);
        ctx.fill();
        ctx.strokeStyle = '#FDE68A';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.strokeStyle = ART_INK;
        ctx.lineWidth = 1.7;
        ctx.fillStyle = '#FFFDF5';
        ctx.font = '800 13px "Be Vietnam Pro", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🛋️ TIỆM NỘI THẤT', 0, -h - 34);
        drawUpperFloorWindows(ctx, w, -h + 40, night, '#D97706', 3);
        // Mái hiên sọc cam-kem
        const stripes = 8;
        const sw = (w + 12) / stripes;
        for (let i = 0; i < stripes; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#F59E0B' : '#FFFBEB';
          ctx.beginPath();
          ctx.roundRect(-w / 2 - 6 + i * sw, -104, sw, 17, [2, 2, 8, 8]);
          ctx.fill();
          ctx.stroke();
        }
        for (const wx of [-w / 2 + 18, w / 2 - 78]) {
          ctx.fillStyle = night ? '#FFE5B4' : '#FFF8EB';
          ctx.beginPath();
          ctx.roundRect(wx, -82, 60, 54, 8);
          ctx.fill();
          ctx.stroke();
          // Sofa trưng bày mini trong tủ kính
          ctx.fillStyle = '#15B89A';
          ctx.beginPath();
          ctx.roundRect(wx + 10, -52, 40, 18, 5);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FFD046';
          ctx.beginPath();
          ctx.arc(wx + 30, -67, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        drawCurvedTiledRoof(ctx, w, -h + 14, 40, p.roofColor ?? p.accent, '#7A1F34', '#FFD046');

        if (isSchool) {
          // Lầu gác tầng 3 cổ phong Học Viện Tiếng Trung
          ctx.fillStyle = '#FFF9F0';
          ctx.fillRect(-w * 0.25, -h - 50, w * 0.5, 28);
          ctx.strokeRect(-w * 0.25, -h - 50, w * 0.5, 28);
          drawCurvedTiledRoof(ctx, w * 0.52, -h - 46, 26, '#C93552', '#8F1E37', '#FFD046');
          // Đồng hồ học viện tròn mặt trắng
          ctx.fillStyle = '#FFFDF5';
          ctx.beginPath();
          ctx.arc(0, -h - 36, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        drawUpperFloorWindows(ctx, w, -h + 46, night, p.accent, isSchool ? 4 : 3);
        for (const wx of [-w / 2 + 20, w / 2 - 70]) {
          ctx.fillStyle = night ? '#FFE58F' : '#D5F2FF';
          ctx.beginPath();
          ctx.roundRect(wx, -82, 50, 50, 8);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = '#8A563C';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(wx + 25, -82);
          ctx.lineTo(wx + 25, -32);
          ctx.moveTo(wx, -57);
          ctx.lineTo(wx + 50, -57);
          ctx.stroke();
          ctx.strokeStyle = ART_INK;
          ctx.lineWidth = 1.7;
        }
        const vChars = isSchool
          ? ['中', '文', '学', '院']
          : isArena
            ? ['武', '道', '擂', '台']
            : isHotpot
              ? ['四', '川', '火', '锅']
              : isTheater
                ? ['古', '风', '戏', '院']
                : [];
        if (isHotpot) {
          // Nồi lẩu uyên ương bốc khói trên nóc Nhà Hàng Lẩu Tứ Xuyên!
          ctx.fillStyle = '#D9344E';
          ctx.beginPath();
          ctx.arc(0, -h - 26, 22, 0, Math.PI);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FFD046';
          ctx.fillRect(-24, -h - 30, 48, 6);
          ctx.strokeRect(-24, -h - 30, 48, 6);
        } else if (isStation) {
          // Mái vòm kính nhà ga cao tốc hiện đại + đồng hồ ga
          ctx.fillStyle = '#1A7FD4';
          ctx.beginPath();
          ctx.arc(0, -h + 4, w * 0.48, Math.PI, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#E6F6FF';
          ctx.beginPath();
          ctx.arc(0, -h - 26, 14, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        if (isChineseEnvScene(scene.id) || isChineseEnvScene(p.targetScene)) {
          drawVerticalSign(ctx, w / 2 + 20, -h + 48, vChars, p.accent, '#FFE699', night);
        }
      }

      // Trang trí ngoại thất đặc thù cho 4 tòa nhà chức năng mới: Đồn Cảnh Sát, Bệnh Viện, Thư Viện, Ngân Hàng!
      if (isPolice) {
        // Đèn hiệu cảnh sát xanh-đỏ nhấp nháy trên nóc + Huy hiệu khiên vàng!
        const flash = Math.floor(time * 4) % 2 === 0;
        ctx.fillStyle = '#1E3A8A';
        ctx.beginPath();
        ctx.roundRect(-36, -h - 24, 72, 20, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = flash ? '#EF4444' : '#3B82F6';
        ctx.fillRect(-28, -h - 20, 24, 12);
        ctx.fillStyle = flash ? '#3B82F6' : '#EF4444';
        ctx.fillRect(4, -h - 20, 24, 12);
        ctx.fillStyle = '#FFD046';
        ctx.beginPath();
        ctx.arc(0, -h + 26, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Xe tuần tra mini đỗ cạnh cửa
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.roundRect(-w / 2 - 42, -24, 40, 16, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#1D4ED8';
        ctx.fillRect(-w / 2 - 40, -16, 36, 5);
      } else if (isHospital) {
        // Bảng chữ thập phát sáng + mái che đón xe cứu thương!
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.roundRect(-24, -h - 36, 48, 36, 10);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(-5, -h - 30, 10, 24);
        ctx.fillRect(-12, -h - 23, 24, 10);
        // Cột ngọc bích & mái đón xe cấp cứu
        ctx.fillStyle = '#10B981';
        ctx.beginPath();
        ctx.roundRect(-w / 2 + 12, -104, w - 24, 10, 4);
        ctx.fill();
        ctx.stroke();
      } else if (isLibrary) {
        // Biểu tượng cuốn sách mở lớn trên nóc Thư Viện
        ctx.fillStyle = '#FFFDF5';
        ctx.beginPath();
        ctx.moveTo(-26, -h - 14);
        ctx.quadraticCurveTo(-12, -h - 28, 0, -h - 18);
        ctx.quadraticCurveTo(12, -h - 28, 26, -h - 14);
        ctx.lineTo(22, -h - 2);
        ctx.lineTo(-22, -h - 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (isBank) {
        // 4 cột trụ Hy Lạp-Á Đông mạ vàng & đồng xu lớn trên nóc Ngân Hàng!
        ctx.fillStyle = '#F5C443';
        ctx.beginPath();
        ctx.arc(0, -h - 24, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#B45309';
        ctx.fillRect(-5, -h - 29, 10, 10);
        for (const cx of [-w / 2 + 18, -w / 2 + 46, w / 2 - 54, w / 2 - 26]) {
          ctx.fillStyle = '#FBF2DC';
          ctx.fillRect(cx, -100, 10, 96);
          ctx.strokeRect(cx, -100, 10, 96);
        }
      } else if (isEntertainmentGate) {
        // Cổng Đại Lộ Giải Trí Art-Deco: mái vòm nhung đỏ + hàng bóng đèn marquee sáng lấp lánh + ngôi sao vàng
        ctx.fillStyle = '#9F1239';
        ctx.beginPath();
        ctx.roundRect(-w / 2 - 8, -h - 14, w + 16, 26, 8);
        ctx.fill();
        ctx.stroke();
        // Bóng đèn marquee chạy dọc mái
        for (let bx = -w / 2 + 8; bx <= w / 2 - 8; bx += 22) {
          const lit = Math.floor(time * 4 + bx) % 2 === 0;
          ctx.fillStyle = lit ? '#FFE066' : '#FDE68A';
          ctx.beginPath();
          ctx.arc(bx, -h - 1, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        // Huy hiệu ngôi sao điện ảnh trên đỉnh cổng
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(0, -h - 26, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFDF5';
        ctx.font = '900 16px "Baloo 2", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('★', 0, -h - 20);
      }

      // Đèn lồng đỏ treo 2 góc mái hiên tầng 1 (gắn thẳng vào dầm gỗ!)
      const lSway = Math.sin(time * 2.5 + p.x) * 2;
      for (const side of [-1, 1]) {
        const lx = side * (w / 2 - 14);
        const ly = -90;
        ctx.strokeStyle = '#8A563C';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(lx, -102);
        ctx.lineTo(lx + lSway, ly - 8);
        ctx.stroke();
        ctx.fillStyle = '#EE4B6A';
        ctx.strokeStyle = ART_INK;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(lx + lSway, ly, 6.5, 8.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Biển hiệu chính auto-width: CHỈ hiện chữ Hán tại Khu Người Hoa & Trường Học Tiếng Trung; phố thường 100% tiếng Việt!
      const portalAllowZh = isChineseEnvScene(scene.id) || isChineseEnvScene(p.targetScene);
      drawAutoPlaque(ctx, 0, -132, portalAllowZh ? p.labelZh : '', p.labelVi, p.accent, '#FFD046', '#FFFFFF');

      // Cửa chính 2 cánh gỗ kính vòm lớn (cao 94 * 1.08 = 101.5px ≈ 1.32× chiều cao nhân vật!) + chậu cây 2 bên + bậc đá
      ctx.strokeStyle = ART_INK;
      ctx.lineWidth = 1.75;
      ctx.fillStyle = isNear ? '#FFF3B0' : '#523C4E';
      ctx.beginPath();
      ctx.roundRect(-36, -94, 72, 94, [32, 32, 0, 0]);
      ctx.fill();
      ctx.stroke();
      if (!isNear) {
        ctx.fillStyle = night ? 'rgba(255, 224, 140, 0.4)' : 'rgba(220, 245, 255, 0.25)';
        ctx.beginPath();
        ctx.roundRect(-28, -81, 24, 42, [14, 3, 2, 2]);
        ctx.roundRect(4, -81, 24, 42, [3, 14, 2, 2]);
        ctx.fill();
        ctx.fillStyle = '#FFD046';
        ctx.beginPath();
        ctx.arc(-6, -34, 2.8, 0, Math.PI * 2);
        ctx.arc(6, -34, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const side of [-1, 1]) {
        ctx.fillStyle = '#C97A4B';
        ctx.beginPath();
        ctx.roundRect(side * 52 - 9, -16, 18, 16, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#3EB87C';
        ctx.beginPath();
        ctx.arc(side * 52, -24, 11.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      ctx.fillStyle = '#EFE7DB';
      ctx.beginPath();
      ctx.roundRect(-44, -6, 88, 10, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isNear ? 'rgba(255, 208, 70, 0.92)' : 'rgba(255, 208, 70, 0.55)';
      ctx.beginPath();
      ctx.ellipse(0, 14, isNear ? 38 : 26, 6.8, 0, 0, Math.PI * 2);
      ctx.fill();
      if (isNear) {
        drawArtPill(ctx, 0, -106 + pulse * 0.4, '▼ Bấm E để vào', '#FFD046', ART_INK);
      } else {
        ctx.fillStyle = '#FFD046';
        ctx.strokeStyle = ART_INK;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-6.5, -106 + pulse * 0.4);
        ctx.lineTo(6.5, -106 + pulse * 0.4);
        ctx.lineTo(0, -96 + pulse * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    ctx.restore();
  }
}

// ============================================================================
// 4. ĐÀI PHUN NƯỚC HOA SEN 2 TẦNG + BƯU ĐIỆN + TOUR BUS + 3 CÔNG TRÌNH TƯƠNG TÁC
// ============================================================================
export function drawRichStreetLandmarks(a: ArtDrawContext) {
  const { ctx, scene, viewW, floorTop, camX, time, night, nearId } = a;
  const compactScale = 1.08;

  if (scene.specialDeco === 'plaza_fountain') {
    // === ĐÀI PHUN NƯỚC HOA SEN CẨM THẠCH 2 TẦNG (căn thoáng giữa Quảng Trường 3800px tại x = 2080) ===
    const fx = 2080 - camX;
    if (fx > -190 && fx < viewW + 190) {
      ctx.save();
      ctx.translate(fx, floorTop + 8);
      ctx.scale(compactScale, compactScale);
      ctx.strokeStyle = ART_INK;
      ctx.lineWidth = 1.8;

      // Bóng đài phun nước
      ctx.fillStyle = 'rgba(24, 16, 36, 0.18)';
      ctx.beginPath();
      ctx.ellipse(0, 9, 98, 24, 0, 0, Math.PI * 2);
      ctx.fill();

      // Thành đá hoa cương chạm khắc bậc ngoài
      const stoneGrad = ctx.createLinearGradient(0, -14, 0, 22);
      stoneGrad.addColorStop(0, '#FFFDF9');
      stoneGrad.addColorStop(1, '#DFD3C3');
      ctx.fillStyle = stoneGrad;
      ctx.beginPath();
      ctx.ellipse(0, 4, 92, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Mặt hồ nước ngọc bích tầng dưới có phản chiếu sáng
      const waterGrad = ctx.createRadialGradient(-18, -4, 6, 0, 0, 82);
      waterGrad.addColorStop(0, night ? '#3BA3D0' : '#96E8FF');
      waterGrad.addColorStop(1, night ? '#1B4E73' : '#3AB3E0');
      ctx.fillStyle = waterGrad;
      ctx.beginPath();
      ctx.ellipse(0, -1, 78, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 2 vòng gợn sóng lấp lánh
      for (let k = 0; k < 2; k++) {
        const rip = ((time * 22 + k * 24) % 48) + 18;
        ctx.strokeStyle = `rgba(255, 255, 255, ${(0.65 - rip / 90).toFixed(2)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(0, -1, rip, rip * 0.22, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Trụ chạm khắc + Đài sen tầng 2
      ctx.strokeStyle = ART_INK;
      ctx.lineWidth = 1.8;
      ctx.fillStyle = '#EFE4D4';
      ctx.beginPath();
      ctx.roundRect(-14, -42, 28, 40, 6);
      ctx.fill();
      ctx.stroke();

      // Cánh hoa sen cẩm thạch đỡ chậu nước tầng 2
      ctx.fillStyle = '#FFE3EC';
      for (const side of [-1, 0, 1]) {
        ctx.beginPath();
        ctx.ellipse(side * 16, -42, 13, 8, side * 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#7CE0FF';
      ctx.beginPath();
      ctx.ellipse(0, -45, 34, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Vòi sen đỉnh trên + 4 tia nước vòng cung lung linh bắn từ ĐỈNH ĐÀI SEN xuống tầng dưới!
      ctx.fillStyle = '#FFD046';
      ctx.beginPath();
      ctx.roundRect(-6, -68, 12, 22, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFE88A';
      ctx.beginPath();
      ctx.arc(0, -70, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const drop = Math.sin(time * 8) * 3.5;
      ctx.strokeStyle = 'rgba(230, 250, 255, 0.92)';
      ctx.lineWidth = 2.6;
      for (const side of [-1, 1]) {
        // Tia cao từ đỉnh xuống chậu tầng 2
        ctx.beginPath();
        ctx.moveTo(0, -72);
        ctx.quadraticCurveTo(side * 18, -94 + drop, side * 26, -45);
        ctx.stroke();
        // Tia tầng 2 tràn xuống hồ lớn
        ctx.beginPath();
        ctx.moveTo(side * 28, -44);
        ctx.quadraticCurveTo(side * 48, -48 - drop * 0.6, side * 56, -2);
        ctx.stroke();
      }

      // Hạt nước bắn lấp lánh
      ctx.fillStyle = '#FFFFFF';
      for (let i = 0; i < 6; i++) {
        const a = time * 4 + i * 1.1;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 44, -12 + Math.sin(a * 2) * 8, 2, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2 chậu hoa trang trí đối xứng 2 bên đài phun nước
      for (const side of [-1, 1]) {
        ctx.fillStyle = '#D99B5E';
        ctx.strokeStyle = ART_INK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(side * 108 - 12, -16, 24, 16, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#47C985';
        ctx.beginPath();
        ctx.arc(side * 108, -22, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FF7FA0';
        ctx.beginPath();
        ctx.arc(side * 108 - 4, -24, 3, 0, Math.PI * 2);
        ctx.arc(side * 108 + 4, -21, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  for (const st of scene.stations) {
    const sx = st.x - camX;
    if (sx < -200 || sx > viewW + 200) continue;
    const isNear = nearId === st.id;
    ctx.save();
    ctx.translate(sx, floorTop + 4);
    ctx.scale(compactScale, compactScale);
    ctx.strokeStyle = ART_INK;
    ctx.lineWidth = 1.8;

    const stationAsset = mapStationToBuildingAsset(st.action, st.vendorKind);
    if (stationAsset && drawCityBuildingSpriteIfAvailable(ctx, stationAsset.name, 0, 6, stationAsset.targetH, night)) {
      drawArtPill(
        ctx,
        0,
        -stationAsset.targetH - 4,
        `${st.emoji} ${st.labelVi}`,
        isNear ? st.accent : '#FFFBF3',
        isNear ? '#FFFFFF' : ART_INK,
      );
      ctx.restore();
      continue;
    }

    if (st.vendorKind) {
      drawStreetVendorCart(ctx, 0, 0, st.vendorKind, night, time, isChineseEnvScene(scene.id));
      drawArtPill(ctx, 0, -138, st.labelVi, isNear ? st.accent : '#FFFBF3', isNear ? '#FFFFFF' : ART_INK);
    } else if (st.action === 'open_tour_bus') {
      ctx.fillStyle = '#2B5E78';
      ctx.beginPath();
      ctx.roundRect(-92, -130, 184, 14, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = night ? 'rgba(180, 232, 255, 0.22)' : 'rgba(214, 244, 255, 0.55)';
      ctx.fillRect(-84, -116, 168, 114);
      ctx.strokeRect(-84, -116, 168, 114);

      ctx.fillStyle = 'rgba(24, 16, 36, 0.2)';
      ctx.beginPath();
      ctx.ellipse(6, 5, 76, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      const busGrad = ctx.createLinearGradient(0, -96, 0, -14);
      busGrad.addColorStop(0, '#1CCBA9');
      busGrad.addColorStop(1, '#0F997E');
      ctx.fillStyle = busGrad;
      ctx.beginPath();
      ctx.roundRect(-68, -92, 148, 78, [20, 22, 10, 10]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD046';
      ctx.fillRect(-66, -38, 144, 11);
      ctx.fillStyle = '#D7F5FF';
      for (const wx of [-56, -16, 24, 56]) {
        ctx.beginPath();
        ctx.roundRect(wx, -78, wx === 56 ? 18 : 34, 30, 6);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#252236';
      ctx.beginPath();
      ctx.roundRect(-42, -104, 92, 16, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD046';
      ctx.font = '800 10px "Baloo 2", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('TOUR 34 THÀNH PHỐ', 4, -93);
      for (const bx of [-34, 42]) {
        ctx.fillStyle = '#2A2638';
        ctx.beginPath();
        ctx.arc(bx, -10, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#E5ECF5';
        ctx.beginPath();
        ctx.arc(bx, -10, 6.5, 0, Math.PI * 2);
        ctx.fill();
      }
      drawArtPill(ctx, 4, -142, st.labelVi, isNear ? st.accent : '#FFFBF3', isNear ? '#FFFFFF' : ART_INK);
    } else if (st.action === 'open_food_stall') {
      if (drawCityBuildingSpriteIfAvailable(ctx, 'city_quan_banh_bao', 0, 6, 232, night)) {
        drawArtPill(ctx, 0, -240, `🥟 ${st.labelVi}`, isNear ? st.accent : '#FFFBF3', isNear ? '#FFFFFF' : ART_INK);
        ctx.restore();
        continue;
      }
      // === QUÁN BÁNH BAO & MÌ KÉO 2 TẦNG KIẾN TRÚC GỖ Á ĐÔNG (包子拉面馆) ===
      const fw = 204;
      const fh = 196;
      ctx.fillStyle = 'rgba(24, 16, 36, 0.18)';
      ctx.beginPath();
      ctx.roundRect(-fw / 2 - 8, -4, fw + 24, 13, 6);
      ctx.fill();
      ctx.fillStyle = '#D9CBB8';
      ctx.beginPath();
      ctx.roundRect(fw / 2 - 4, -fh + 8, 13, fh - 8, [0, 6, 3, 0]);
      ctx.fill();
      ctx.stroke();
      const fg = ctx.createLinearGradient(-fw / 2, -fh, fw / 2, 0);
      fg.addColorStop(0, '#FFF8EE');
      fg.addColorStop(1, '#F1E2CE');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.roundRect(-fw / 2, -fh, fw, fh, [10, 10, 4, 4]);
      ctx.fill();
      ctx.stroke();
      drawTimberFraming(ctx, fw, fh, '#8A4A32', night);
      drawCurvedTiledRoof(ctx, fw, -fh + 12, 34, '#D94B38', '#9E2B1E', '#FFD046');
      drawUpperFloorWindows(ctx, fw, -fh + 38, night, '#E05A3F', 2);
      drawAutoPlaque(ctx, 0, -116, '包子拉面馆', 'Quán Bánh Bao & Mì Kéo', '#C9382E', '#FFD046', '#FFFFFF');

      // Hốc bếp ấm áp phía sau rèm Noren
      ctx.fillStyle = night ? '#5E3828' : '#7D4E38';
      ctx.fillRect(-76, -86, 152, 56);
      ctx.fillStyle = 'rgba(255, 224, 150, 0.35)';
      ctx.fillRect(-72, -82, 144, 46);

      // 3 rèm vải Noren đỏ treo ngang quầy (包 · 子 · 面)
      const norenChars = ['包', '子', '面'];
      for (let i = 0; i < 3; i++) {
        const nx = -68 + i * 48;
        ctx.fillStyle = '#D9384E';
        ctx.beginPath();
        ctx.roundRect(nx, -90, 40, 28, [3, 3, 6, 6]);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFF7DE';
        ctx.font = '700 15px "Noto Sans SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(norenChars[i], nx + 20, -71);
      }
      // Quầy gỗ chạm nan + xửng tre hấp bánh bao tỏa khói bồng bềnh!
      ctx.fillStyle = '#B8743E';
      ctx.beginPath();
      ctx.roundRect(-78, -34, 156, 34, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E5B87A';
      ctx.fillRect(-82, -38, 164, 7);
      ctx.strokeRect(-82, -38, 164, 7);

      // Xửng tre 3 tầng + bát mì nóng
      ctx.fillStyle = '#E8B872';
      ctx.beginPath();
      ctx.roundRect(-52, -50, 34, 12, 3);
      ctx.roundRect(-52, -60, 34, 11, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFDF8';
      ctx.beginPath();
      ctx.arc(34, -42, 12, 0, Math.PI);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.82)';
      ctx.lineWidth = 2;
      for (const ox of [-40, -28, 34]) {
        const puff = (time * 18 + ox) % 16;
        ctx.beginPath();
        ctx.moveTo(ox, -60 - puff * 0.35);
        ctx.quadraticCurveTo(ox + 4, -68 - puff * 0.45, ox - 2, -76 - puff * 0.45);
        ctx.stroke();
      }
      drawArtPill(ctx, 0, -fh - 34, `🥟 ${st.labelVi}`, isNear ? st.accent : '#FFFBF3', isNear ? '#FFFFFF' : ART_INK);
    } else if (st.action === 'open_lucky_wheel') {
      // === GIAN HÀNG LỄ HỘI VÒNG QUAY TIẾNG TRUNG (幸运转盘) ===
      ctx.fillStyle = 'rgba(24, 16, 36, 0.18)';
      ctx.beginPath();
      ctx.ellipse(0, 4, 78, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      // 2 trụ gỗ + mái che sọc lễ hội phía sau
      ctx.fillStyle = '#8A4A32';
      ctx.fillRect(-58, -108, 7, 108);
      ctx.fillRect(51, -108, 7, 108);
      // Quầy đỏ vàng sang trọng
      ctx.fillStyle = '#FFF8EC';
      ctx.beginPath();
      ctx.roundRect(-62, -54, 124, 54, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EE5270';
      ctx.beginPath();
      ctx.roundRect(-68, -64, 136, 15, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD046';
      ctx.font = '800 11px "Noto Sans SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('VÒNG QUAY', 0, -24);

      // Trụ & VÒNG QUAY 6 MÀU + viền đèn LED lễ hội
      ctx.fillStyle = '#3B3447';
      ctx.fillRect(-5, -124, 10, 62);
      ctx.save();
      ctx.translate(0, -126);
      // Vành ngoài vàng gắn đèn nhấp nháy
      ctx.fillStyle = '#C93552';
      ctx.beginPath();
      ctx.arc(0, 0, 49, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI * 2) / 12;
        ctx.fillStyle = (i + Math.floor(time * 4)) % 2 === 0 ? '#FFE680' : '#FFFFFF';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 46.5, Math.sin(a) * 46.5, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.rotate(time * 0.65);
      const colors = ['#EE5270', '#FFD046', '#15B89A', '#4EA8DE', '#9B72CF', '#FF8FAB'];
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = colors[i];
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 42, (i * Math.PI) / 3, ((i + 1) * Math.PI) / 3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#FFFDF5';
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      // Mũi tên vàng chỉ đỉnh vòng quay
      ctx.fillStyle = '#FFD046';
      ctx.beginPath();
      ctx.moveTo(-7, -182);
      ctx.lineTo(7, -182);
      ctx.lineTo(0, -166);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawArtPill(ctx, 0, -196, `🎡 ${st.labelVi}`, isNear ? st.accent : '#FFFBF3', isNear ? '#FFFFFF' : ART_INK);
    } else if (st.action === 'open_idiom_tea') {
      if (drawCityBuildingSpriteIfAvailable(ctx, 'city_tra_quan_thanh_ngu', 0, 6, 236, night)) {
        drawArtPill(ctx, 0, -244, `🍵 ${st.labelVi}`, isNear ? st.accent : '#FFFBF3', isNear ? '#FFFFFF' : ART_INK);
        ctx.restore();
        continue;
      }
      // === TRÀ QUÁN THÀNH NGỮ GIANG NAM 2 TẦNG (文人茶馆 — ĐÃ SỬA BIỂN HIỆU KHÔNG TRÀN CHỮ!) ===
      const tw = 210;
      const th = 202;
      ctx.fillStyle = 'rgba(24, 16, 36, 0.18)';
      ctx.beginPath();
      ctx.roundRect(-tw / 2 - 8, -4, tw + 24, 13, 6);
      ctx.fill();
      ctx.fillStyle = '#D9CBB8';
      ctx.beginPath();
      ctx.roundRect(tw / 2 - 4, -th + 10, 13, th - 10, [0, 6, 3, 0]);
      ctx.fill();
      ctx.stroke();

      const tg = ctx.createLinearGradient(-tw / 2, -th, tw / 2, 0);
      tg.addColorStop(0, '#FFFDF7');
      tg.addColorStop(1, '#EFE5D5');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.roundRect(-tw / 2, -th, tw, th, [10, 10, 4, 4]);
      ctx.fill();
      ctx.stroke();

      drawTimberFraming(ctx, tw, th, '#4B3328', night);
      // Mái ngói lưu ly xanh ngọc Giang Nam 2 tầng uy nghiêm!
      drawCurvedTiledRoof(ctx, tw, -th + 14, 38, '#1E786B', '#124F47', '#FFD046');

      // Cửa sổ Tròn Nguyệt Môn (月门) với bóng tre thanh tao bên trong!
      ctx.fillStyle = night ? '#FFE599' : '#D9F5EC';
      ctx.beginPath();
      ctx.arc(0, -th + 56, 25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Bóng trúc xanh trong cửa sổ tròn
      ctx.strokeStyle = 'rgba(30, 120, 107, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-6, -th + 78);
      ctx.lineTo(-3, -th + 38);
      ctx.moveTo(6, -th + 78);
      ctx.lineTo(9, -th + 42);
      ctx.stroke();
      // Nan cửa sổ tròn
      ctx.strokeStyle = '#4B3328';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -th + 31);
      ctx.lineTo(0, -th + 81);
      ctx.moveTo(-25, -th + 56);
      ctx.lineTo(25, -th + 56);
      ctx.stroke();

      // 2 cửa sổ gỗ chữ nhật nhỏ 2 bên tầng 1
      for (const wx of [-tw / 2 + 18, tw / 2 - 58]) {
        ctx.fillStyle = night ? '#FFE599' : '#E3F7F1';
        ctx.strokeStyle = ART_INK;
        ctx.beginPath();
        ctx.roundRect(wx, -78, 40, 46, 6);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#6B442E';
        ctx.lineWidth = 1.3;
        ctx.strokeRect(wx + 6, -72, 28, 34);
      }

      // Biển gỗ thư pháp AUTO-SIZE (không bao giờ tràn chữ!)
      drawAutoPlaque(ctx, 0, -108, '文人茶馆', 'Trà Quán Thành Ngữ', '#4F3224', '#FFD046', '#FFE89E');

      // Cửa gỗ 2 cánh + 2 chậu trúc cảnh 2 bên
      ctx.strokeStyle = ART_INK;
      ctx.lineWidth = 1.7;
      ctx.fillStyle = isNear ? '#FFF3B0' : '#57404F';
      ctx.beginPath();
      ctx.roundRect(-27, -60, 54, 60, [22, 22, 0, 0]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD046';
      ctx.beginPath();
      ctx.arc(-5, -26, 2.3, 0, Math.PI * 2);
      ctx.arc(5, -26, 2.3, 0, Math.PI * 2);
      ctx.fill();
      for (const side of [-1, 1]) {
        ctx.fillStyle = '#B87444';
        ctx.fillRect(side * 38 - 7, -14, 14, 14);
        ctx.strokeRect(side * 38 - 7, -14, 14, 14);
        ctx.fillStyle = '#2AA87B';
        ctx.beginPath();
        ctx.ellipse(side * 38, -24, 8, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      drawArtPill(ctx, 0, -th - 36, `🍵 ${st.labelVi}`, isNear ? st.accent : '#FFFBF3', isNear ? '#FFFFFF' : ART_INK);
    } else if (st.action === 'open_delivery_post') {
      const pw = 192;
      const ph = 192;
      ctx.fillStyle = 'rgba(24, 16, 36, 0.18)';
      ctx.beginPath();
      ctx.roundRect(-pw / 2 - 8, -4, pw + 24, 13, 6);
      ctx.fill();
      ctx.fillStyle = '#D9CBB8';
      ctx.beginPath();
      ctx.roundRect(pw / 2 - 4, -ph + 8, 13, ph - 8, [0, 6, 3, 0]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFF9EE';
      ctx.beginPath();
      ctx.roundRect(-pw / 2, -ph, pw, ph, [10, 10, 4, 4]);
      ctx.fill();
      ctx.stroke();
      drawTimberFraming(ctx, pw, ph, '#167A5B', night);
      drawCurvedTiledRoof(ctx, pw, -ph + 12, 32, '#17946C', '#0E664A', '#FFD046');
      ctx.fillStyle = '#FFD046';
      ctx.beginPath();
      ctx.arc(0, -ph - 12, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#126E50';
      ctx.font = '800 12px "Noto Sans SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('BĐ', 0, -ph - 8);
      drawUpperFloorWindows(ctx, pw, -ph + 36, night, '#F59414', 2);
      const sw = (pw + 10) / 6;
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#F59414' : '#FFFBF3';
        ctx.beginPath();
        ctx.roundRect(-pw / 2 - 5 + i * sw, -96, sw, 15, [2, 2, 7, 7]);
        ctx.fill();
        ctx.stroke();
      }
      drawAutoPlaque(ctx, 0, -118, '', 'Bưu Điện Giao Hàng', '#158A64', '#FFD046', '#FFFFFF');
      ctx.strokeStyle = ART_INK;
      ctx.lineWidth = 1.7;
      ctx.fillStyle = night ? '#FFE599' : '#D9F4FF';
      ctx.beginPath();
      ctx.roundRect(-66, -74, 58, 48, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isNear ? '#FFF3B0' : '#4E3B59';
      ctx.beginPath();
      ctx.roundRect(10, -68, 48, 68, [18, 18, 0, 0]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#15A878';
      ctx.beginPath();
      ctx.roundRect(-pw / 2 - 24, -46, 20, 46, [10, 10, 3, 3]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD046';
      ctx.fillRect(-pw / 2 - 21, -34, 14, 4);
      ctx.fillStyle = '#D99B52';
      ctx.fillRect(-56, -24, 24, 22);
      ctx.strokeRect(-56, -24, 24, 22);
      drawArtPill(ctx, 0, -ph - 36, st.labelVi, isNear ? st.accent : '#FFFBF3', isNear ? '#FFFFFF' : ART_INK);
    } else if (st.action === 'open_fish_shop') {
      drawFishShopStall(ctx, 0, 0, night, time, st.labelVi);
    } else if (st.action === 'open_fishing_lake') {
      // Cầu gỗ 3 tầng bến câu Hồ Tây (Cọc cắm nước + bọt sóng trắng · Thành đứng #8A5830 · Mặt ván #C48752 có đinh)
      for (const px of [-46, 38]) {
        const foamR = 10 + Math.sin(time * 3.5 + px) * 1.8;
        ctx.strokeStyle = 'rgba(255,255,255,0.68)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(px + 4, 24, foamR, 3.6, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#5C3A21';
        ctx.strokeStyle = ART_INK;
        ctx.lineWidth = 2;
        ctx.fillRect(px, 8, 8, 16);
        ctx.strokeRect(px, 8, 8, 16);
      }
      // Thành đứng tối màu #8A5830
      ctx.fillStyle = '#8A5830';
      ctx.strokeStyle = ART_INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-56, -8, 112, 24, 6);
      ctx.fill();
      ctx.stroke();
      // Mặt ván mật ong #C48752 có khe ván & đinh đồng
      ctx.fillStyle = '#C48752';
      ctx.beginPath();
      ctx.roundRect(-56, -15, 112, 20, 6);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(53, 40, 50, 0.35)';
      ctx.lineWidth = 1.4;
      for (let gx = -38; gx <= 38; gx += 19) {
        ctx.beginPath();
        ctx.moveTo(gx, -14);
        ctx.lineTo(gx, 4);
        ctx.stroke();
      }
      ctx.fillStyle = '#734526';
      ctx.strokeStyle = ART_INK;
      ctx.lineWidth = 2.2;
      ctx.fillRect(-46, -84, 8, 70);
      ctx.strokeRect(-46, -84, 8, 70);
      drawFishingRod(ctx, 'rod_1', 16, -12, {
        dirX: 1,
        bend: 0.18,
        scale: 0.92,
        time,
        showLine: true,
        lineTension: 0.12,
        bobberOffset: { dx: 76, dy: 52 + Math.sin(time * 4.5) * 3 },
      });
      drawWaterFishShadow(ctx, 76 + Math.sin(time * 1.4) * 14, 52, 3, Math.cos(time * 1.4) * 0.2, time);
      drawArtPill(ctx, 0, -98, st.labelVi, isNear ? st.accent : '#FFFBF3', isNear ? '#FFFFFF' : ART_INK);
    } else if (st.action === 'open_fishing_river' || st.action === 'open_fishing_sea') {
      const isSea = st.action === 'open_fishing_sea';
      // Cầu gỗ 2.5D vươn ra mặt nước (Bến Sông có mũi thuyền tre · Vịnh Biển có ngọn hải đăng đỏ trắng!)
      ctx.fillStyle = '#8A5830';
      ctx.fillRect(-52, -16, 104, 24);
      ctx.strokeRect(-52, -16, 104, 24);
      ctx.fillStyle = '#C48752';
      for (let i = -48; i < 48; i += 16) {
        ctx.fillRect(i, -18, 14, 14);
        ctx.strokeRect(i, -18, 14, 14);
      }
      if (isSea) {
        // Ngọn hải đăng mini sọc đỏ-trắng + đèn xoay ban đêm
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.roundRect(-16, -98, 32, 80, [8, 8, 2, 2]);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#E11D48';
        ctx.fillRect(-15, -80, 30, 14);
        ctx.fillRect(-15, -52, 30, 14);
        ctx.fillStyle = '#1E293B';
        ctx.beginPath();
        ctx.moveTo(-20, -98);
        ctx.lineTo(0, -118);
        ctx.lineTo(20, -98);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = night ? '#FFE066' : '#FEF08A';
        ctx.beginPath();
        ctx.arc(0, -92, 6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Cột đèn bến sông + mái che gỗ ven sông
        ctx.fillStyle = '#6B4226';
        ctx.fillRect(-38, -88, 7, 72);
        ctx.fillRect(31, -88, 7, 72);
        drawCurvedTiledRoof(ctx, 98, -84, 20, '#0D9488', '#0F766E', '#FFD046');
        ctx.fillStyle = night ? '#FFE28A' : '#F59E0B';
        ctx.beginPath();
        ctx.arc(0, -64, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      drawArtPill(ctx, 0, isSea ? -132 : -116, st.labelVi, isNear ? st.accent : '#FFFBF3', isNear ? '#FFFFFF' : ART_INK);
    } else if (st.action === 'open_cinema') {
      if (drawCityBuildingSpriteIfAvailable(ctx, 'city_rap_chieu_phim', 0, 6, 256, night)) {
        drawArtPill(ctx, 0, -264, isNear ? 'Vào Rạp Chiếu Phim (E)' : st.labelVi, isNear ? st.accent : '#FFFBF3', isNear ? '#FFFFFF' : ART_INK);
        ctx.restore();
        continue;
      }
      // Rạp Chiếu Phim Ngọc Bảo Art-Deco 2 tầng chuẩn cel-shading ấm (mái ngói uốn · cột gỗ/đá · mái hiên sọc · tủ poster · thảm đỏ · chậu cây)
      const bw = 264;
      const bh = 224;
      // Bệ đá phẳng chân đế chuẩn V4
      ctx.fillStyle = '#D9D2C9';
      ctx.beginPath();
      ctx.roundRect(-bw / 2 - 12, -8, bw + 24, 12, 4);
      ctx.fill();
      ctx.stroke();
      // Thân tường kem ấm có đổ bóng 2 tông
      const wallGrad = ctx.createLinearGradient(0, -bh, 0, -8);
      wallGrad.addColorStop(0, '#FFF8EE');
      wallGrad.addColorStop(1, '#F3E5D3');
      ctx.fillStyle = wallGrad;
      ctx.beginPath();
      ctx.roundRect(-bw / 2, -bh, bw, bh - 6, [10, 10, 2, 2]);
      ctx.fill();
      ctx.stroke();
      // Ốp gỗ chân tường ấm áp 2 bên
      ctx.fillStyle = '#B8784A';
      ctx.fillRect(-bw / 2 + 2, -52, bw - 4, 44);
      ctx.strokeRect(-bw / 2 + 2, -52, bw - 4, 44);
      ctx.strokeStyle = 'rgba(59,42,46,0.28)';
      for (let px = -bw / 2 + 14; px < bw / 2 - 10; px += 14) {
        ctx.beginPath();
        ctx.moveTo(px, -52);
        ctx.lineTo(px, -8);
        ctx.stroke();
      }
      ctx.strokeStyle = ART_INK;
      // 2 trụ cột biên có bóng nổi
      for (const sx of [-bw / 2, bw / 2 - 16]) {
        ctx.fillStyle = '#A8623A';
        ctx.fillRect(sx, -bh + 4, 16, bh - 10);
        ctx.strokeRect(sx, -bh + 4, 16, bh - 10);
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(sx + 2, -bh + 8, 4, bh - 18);
      }
      // Tầng 2: 3 cửa sổ vòm kính ấm + ban công lan can gỗ chi tiết
      for (const wx of [-74, 0, 74]) {
        ctx.fillStyle = '#8A5233';
        ctx.beginPath();
        ctx.roundRect(wx - 22, -bh + 24, 44, 48, [16, 16, 4, 4]);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = night ? '#FDE68A' : '#CFEFFF';
        ctx.beginPath();
        ctx.roundRect(wx - 17, -bh + 29, 34, 38, [12, 12, 2, 2]);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.moveTo(wx - 13, -bh + 32);
        ctx.lineTo(wx - 4, -bh + 32);
        ctx.lineTo(wx - 15, -bh + 60);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#8A5233';
        ctx.beginPath();
        ctx.moveTo(wx, -bh + 29);
        ctx.lineTo(wx, -bh + 67);
        ctx.moveTo(wx - 17, -bh + 48);
        ctx.lineTo(wx + 17, -bh + 48);
        ctx.stroke();
        ctx.strokeStyle = ART_INK;
      }
      // Mái ngói đỏ nhung uốn lượn + đỉnh vương miện ngôi sao rạp chiếu phim
      drawCurvedTiledRoof(ctx, bw + 34, -bh + 6, 36, '#B82546', '#7F152D', '#FFD046');
      // Bảng marquee rạp chiếu phim có dãy bóng đèn vàng lấp lánh
      ctx.fillStyle = '#881337';
      ctx.beginPath();
      ctx.roundRect(-bw / 2 + 12, -138, bw - 24, 34, 8);
      ctx.fill();
      ctx.stroke();
      for (let bx = -bw / 2 + 24; bx <= bw / 2 - 24; bx += 18) {
        const lit = Math.floor(time * 4 + bx) % 2 === 0;
        ctx.fillStyle = lit ? '#FFE066' : '#FCA5A5';
        ctx.beginPath();
        ctx.arc(bx, -134, 2.8, 0, Math.PI * 2);
        ctx.arc(bx, -108, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      // Mái hiên sọc đỏ-kem gợn sóng che tầng 1 + bóng đổ
      ctx.fillStyle = 'rgba(59,42,46,0.18)';
      ctx.fillRect(-bw / 2 + 10, -88, bw - 20, 8);
      const stripes = 10;
      const stW = (bw - 16) / stripes;
      for (let i = 0; i < stripes; i++) {
        const ax = -bw / 2 + 8 + i * stW;
        ctx.fillStyle = i % 2 === 0 ? '#E11D48' : '#FFF4E0';
        ctx.beginPath();
        ctx.moveTo(ax, -106);
        ctx.lineTo(ax + stW, -106);
        ctx.lineTo(ax + stW, -90);
        ctx.arc(ax + stW / 2, -90, stW / 2, 0, Math.PI);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      // 2 hộp poster phim có khung gỗ + ánh sáng màn ảnh + 2 chậu cây lá xanh
      for (const side of [-1, 1]) {
        const px = side * 86;
        ctx.fillStyle = '#5C3A28';
        ctx.beginPath();
        ctx.roundRect(px - 24, -82, 48, 52, 5);
        ctx.fill();
        ctx.stroke();
        const pg = ctx.createLinearGradient(px - 19, -77, px + 19, -35);
        pg.addColorStop(0, side === -1 ? '#38BDF8' : '#FB7185');
        pg.addColorStop(1, side === -1 ? '#6366F1' : '#F59E0B');
        ctx.fillStyle = pg;
        ctx.fillRect(px - 19, -77, 38, 42);
        ctx.fillStyle = '#FFF9DB';
        ctx.beginPath();
        ctx.arc(px, -58, 9, 0, Math.PI * 2);
        ctx.fill();
        // Chậu cây lá xanh đặt 2 bên cửa
        const plantX = side * 46;
        ctx.fillStyle = '#C96F44';
        ctx.beginPath();
        ctx.moveTo(plantX - 10, -24);
        ctx.lineTo(plantX + 10, -24);
        ctx.lineTo(plantX + 7, -8);
        ctx.lineTo(plantX - 7, -8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#4CA65B';
        ctx.beginPath();
        ctx.arc(plantX - 6, -30, 8, 0, Math.PI * 2);
        ctx.arc(plantX + 6, -30, 8, 0, Math.PI * 2);
        ctx.arc(plantX, -36, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // Thảm đỏ hoàng gia + cửa vòm gỗ đôi kính vàng ấm
      ctx.fillStyle = '#D9264B';
      ctx.beginPath();
      ctx.moveTo(-34, -6);
      ctx.lineTo(34, -6);
      ctx.lineTo(44, 12);
      ctx.lineTo(-44, 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#8A5233';
      ctx.beginPath();
      ctx.roundRect(-34, -84, 68, 78, [30, 30, 0, 0]);
      ctx.fill();
      ctx.stroke();
      const glassGrad = ctx.createLinearGradient(-24, -76, 24, -12);
      glassGrad.addColorStop(0, isNear ? '#FFF9C4' : '#FFE08A');
      glassGrad.addColorStop(1, '#F59E0B');
      ctx.fillStyle = glassGrad;
      ctx.beginPath();
      ctx.roundRect(-27, -77, 25, 68, [22, 4, 0, 0]);
      ctx.roundRect(2, -77, 25, 68, [4, 22, 0, 0]);
      ctx.fill();
      ctx.stroke();
      drawAutoPlaque(ctx, 0, -121, '', 'Rạp Chiếu Phim Ngọc Bảo', '#BE123C', '#FFD046', '#FFFFFF');
      drawArtPill(ctx, 0, -bh - 42, isNear ? 'Vào Rạp Chiếu Phim (E)' : st.labelVi, isNear ? st.accent : '#FFFBF3', isNear ? '#FFFFFF' : ART_INK);
    } else if (st.action === 'open_music_cafe') {
      if (drawCityBuildingSpriteIfAvailable(ctx, 'city_cafe_nhac_3_tang', 0, 6, 258, night)) {
        drawArtPill(ctx, 0, -266, isNear ? 'Vào Quán Café 3 Tầng (E)' : st.labelVi, isNear ? st.accent : '#FFFBF3', isNear ? '#FFFFFF' : ART_INK);
        ctx.restore();
        continue;
      }
      // Quán Café Nhạc 3 Tầng phong cách V4 gỗ-kem-xanh ngọc (mái ngói xanh · ban công hoa · mái hiên sọc · cửa gỗ kính ấm · chậu cây)
      const bw = 252;
      const bh = 238;
      // Bệ đá phẳng chân đế
      ctx.fillStyle = '#D9D2C9';
      ctx.beginPath();
      ctx.roundRect(-bw / 2 - 10, -8, bw + 20, 12, 4);
      ctx.fill();
      ctx.stroke();
      // Thân tường kem-bơ ấm có chuyển sắc
      const cg = ctx.createLinearGradient(0, -bh, 0, -8);
      cg.addColorStop(0, '#FFFDF5');
      cg.addColorStop(1, '#F4E8D4');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.roundRect(-bw / 2, -bh, bw, bh - 6, [8, 8, 2, 2]);
      ctx.fill();
      ctx.stroke();
      // Ốp gỗ chân tường tầng 1
      ctx.fillStyle = '#A66D42';
      ctx.fillRect(-bw / 2 + 2, -48, bw - 4, 40);
      ctx.strokeRect(-bw / 2 + 2, -48, bw - 4, 40);
      // Cột gỗ 2 bên
      for (const sx of [-bw / 2, bw / 2 - 14]) {
        ctx.fillStyle = '#8C5630';
        ctx.fillRect(sx, -bh + 4, 14, bh - 10);
        ctx.strokeRect(sx, -bh + 4, 14, bh - 10);
      }
      // Mái ngói xanh ngọc uốn cong + tách café nóng bốc khói trên nóc
      drawCurvedTiledRoof(ctx, bw + 30, -bh + 6, 32, '#158F7E', '#0D5E53', '#FFD046');
      // Cốc café biểu tượng trên nóc
      ctx.fillStyle = '#FFFDF7';
      ctx.beginPath();
      ctx.roundRect(-18, -bh - 42, 34, 26, [4, 4, 12, 12]);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#FFFDF7';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(16, -bh - 30, 7, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      ctx.strokeStyle = ART_INK;
      ctx.lineWidth = 1.7;
      // Lan can ban công gỗ tầng 2 & tầng 3 kèm chậu hoa hồng
      for (const by of [-174, -118]) {
        ctx.fillStyle = '#9C6239';
        ctx.fillRect(-bw / 2 - 4, by, bw + 8, 8);
        ctx.strokeRect(-bw / 2 - 4, by, bw + 8, 8);
        for (let rx = -bw / 2 + 10; rx <= bw / 2 - 10; rx += 16) {
          ctx.fillRect(rx, by - 14, 4, 14);
        }
        ctx.fillRect(-bw / 2 - 2, by - 16, bw + 4, 4);
      }
      // Cửa sổ gỗ chia ô 2 tầng trên
      for (const fy of [-222, -162]) {
        for (const fx of [-68, 0, 68]) {
          ctx.fillStyle = '#7D4A28';
          ctx.beginPath();
          ctx.roundRect(fx - 22, fy, 44, 34, 5);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = night ? '#FDE68A' : '#E0F2FE';
          ctx.fillRect(fx - 17, fy + 5, 34, 24);
          ctx.strokeStyle = '#7D4A28';
          ctx.beginPath();
          ctx.moveTo(fx, fy + 5);
          ctx.lineTo(fx, fy + 29);
          ctx.moveTo(fx - 17, fy + 17);
          ctx.lineTo(fx + 17, fy + 17);
          ctx.stroke();
          ctx.strokeStyle = ART_INK;
        }
      }
      // Mái hiên sọc xanh ngọc - kem gợn sóng tầng 1
      const cStripes = 10;
      const csW = (bw - 14) / cStripes;
      for (let i = 0; i < cStripes; i++) {
        const ax = -bw / 2 + 7 + i * csW;
        ctx.fillStyle = i % 2 === 0 ? '#0D9488' : '#FFF6E5';
        ctx.beginPath();
        ctx.moveTo(ax, -104);
        ctx.lineTo(ax + csW, -104);
        ctx.lineTo(ax + csW, -88);
        ctx.arc(ax + csW / 2, -88, csW / 2, 0, Math.PI);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      // 2 ô cửa kính trưng bày bánh & ly café 2 bên + cửa vòm gỗ đôi ở giữa
      for (const side of [-1, 1]) {
        const wx = side * 78;
        ctx.fillStyle = '#7D4A28';
        ctx.fillRect(wx - 28, -76, 56, 44);
        ctx.strokeRect(wx - 28, -76, 56, 44);
        ctx.fillStyle = '#FFF5D6';
        ctx.fillRect(wx - 23, -71, 46, 34);
        // Bánh & ly trên kệ kính
        for (let k = -1; k <= 1; k++) {
          ctx.fillStyle = k === 0 ? '#F472B6' : k === -1 ? '#F59E0B' : '#34D399';
          ctx.beginPath();
          ctx.arc(wx + k * 13, -46, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.fillStyle = '#8A5233';
      ctx.beginPath();
      ctx.roundRect(-30, -78, 60, 72, [26, 26, 0, 0]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isNear ? '#FFF9C4' : '#FDE68A';
      ctx.beginPath();
      ctx.roundRect(-23, -71, 21, 62, [18, 3, 0, 0]);
      ctx.roundRect(2, -71, 21, 62, [3, 18, 0, 0]);
      ctx.fill();
      ctx.stroke();
      drawAutoPlaque(ctx, 0, -118, '', 'Quán Café Nhạc 3 Tầng', '#0D9488', '#FFD046', '#FFFFFF');
      drawArtPill(ctx, 0, -bh - 52, isNear ? 'Vào Quán Café 3 Tầng (E)' : st.labelVi, isNear ? st.accent : '#FFFBF3', isNear ? '#FFFFFF' : ART_INK);
    } else if (st.action === 'open_racetrack') {
      if (drawCityBuildingSpriteIfAvailable(ctx, 'city_truong_dua', 0, 6, 232, night)) {
        drawArtPill(ctx, 0, -240, isNear ? 'Vào Trường Đua 16.000m (E)' : st.labelVi, isNear ? st.accent : '#FFFBF3', isNear ? '#FFFFFF' : ART_INK);
        ctx.restore();
        continue;
      }
      // Cổng Trường Đua Grand Prix 16.000m chuẩn thể thao cao cấp (2 tháp điều hành trắng-đỏ · mái vòm cong · dải caro · đèn xuất phát 3 pha · cờ phướn!)
      const bw = 256;
      const bh = 204;
      // Bệ đá & vạch caro xuất phát dưới chân cổng
      ctx.fillStyle = '#D9D2C9';
      ctx.beginPath();
      ctx.roundRect(-bw / 2 - 12, -8, bw + 24, 12, 4);
      ctx.fill();
      ctx.stroke();
      // 2 tháp điều hành trắng-xanh có cửa kính đài kiểm soát
      for (const side of [-1, 1]) {
        const tx = side === -1 ? -bw / 2 : bw / 2 - 44;
        const tg = ctx.createLinearGradient(tx, -bh, tx + 44, -bh);
        tg.addColorStop(0, '#F8FAFC');
        tg.addColorStop(1, '#CBD5E1');
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.roundRect(tx, -bh + 14, 44, bh - 20, [8, 8, 2, 2]);
        ctx.fill();
        ctx.stroke();
        // Sọc đỏ thể thao
        ctx.fillStyle = '#E11D48';
        ctx.fillRect(tx + 2, -bh + 56, 40, 12);
        ctx.fillStyle = '#0284C7';
        ctx.fillRect(tx + 2, -bh + 72, 40, 6);
        // Cửa kính đài quan sát
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.roundRect(tx + 7, -bh + 24, 30, 24, 4);
        ctx.fill();
        ctx.stroke();
        // Cột cờ phướn tung bay trên nóc mỗi tháp
        const flagX = tx + 22;
        ctx.beginPath();
        ctx.moveTo(flagX, -bh + 14);
        ctx.lineTo(flagX, -bh - 22);
        ctx.stroke();
        const wave = Math.sin(time * 5 + side) * 3;
        ctx.fillStyle = side === -1 ? '#E11D48' : '#0284C7';
        ctx.beginPath();
        ctx.moveTo(flagX, -bh - 22);
        ctx.quadraticCurveTo(flagX + 14, -bh - 20 + wave, flagX + 24, -bh - 14 + wave);
        ctx.lineTo(flagX, -bh - 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      // Nhịp cầu vòm Grand Prix nối 2 tháp + bảng điện tử xuất phát
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.roundRect(-bw / 2 + 12, -bh + 4, bw - 24, 62, 12);
      ctx.fill();
      ctx.stroke();
      // Viền đỏ-trắng caro đôi
      for (let cx = -bw / 2 + 18; cx < bw / 2 - 22; cx += 14) {
        const even = Math.round((cx + bw / 2) / 14) % 2 === 0;
        ctx.fillStyle = even ? '#FFFFFF' : '#E11D48';
        ctx.fillRect(cx, -bh + 52, 14, 10);
      }
      // 3 đèn xuất phát F1 phát sáng rõ nét
      const lightPhase = Math.floor(time * 2) % 3;
      for (let li = 0; li < 3; li++) {
        const lx = -34 + li * 34;
        const lit = li === lightPhase;
        ctx.fillStyle = lit ? (li === 2 ? '#22C55E' : li === 1 ? '#F59E0B' : '#EF4444') : '#334155';
        ctx.beginPath();
        ctx.arc(lx, -bh + 32, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // Quầy đăng ký Paddock mái vòm gọn gàng ở giữa
      ctx.fillStyle = '#FFFDF7';
      ctx.beginPath();
      ctx.roundRect(-58, -56, 116, 48, [10, 10, 2, 2]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E11D48';
      ctx.beginPath();
      ctx.roundRect(-62, -64, 124, 14, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#BAE6FD';
      ctx.fillRect(-44, -44, 88, 22);
      ctx.strokeRect(-44, -44, 88, 22);
      drawAutoPlaque(ctx, 0, -bh - 14, '', 'Trường Đua 16.000m', '#E11D48', '#FFD046', '#FFFFFF');
      drawArtPill(ctx, 0, -bh - 48, isNear ? 'Vào Trường Đua 16.000m (E)' : st.labelVi, isNear ? st.accent : '#FFFBF3', isNear ? '#FFFFFF' : ART_INK);
    } else if (st.action === 'open_lantern_riddle') {
      // Quầy Đèn Lồng Đố Chữ Nguyên Tiêu (giàn gỗ treo 4 đèn lồng đỏ lắc nhẹ!)
      ctx.fillStyle = '#7A422B';
      ctx.fillRect(-76, -138, 8, 138);
      ctx.fillRect(68, -138, 8, 138);
      ctx.fillRect(-82, -134, 164, 10);
      drawCurvedTiledRoof(ctx, 168, -132, 26, '#C93048', '#8F1C30', '#FFD046');
      for (let i = 0; i < 4; i++) {
        const lx = -54 + i * 36;
        const sw = Math.sin(time * 2.5 + i) * 3;
        ctx.strokeStyle = '#FFD046';
        ctx.beginPath();
        ctx.moveTo(lx, -124);
        ctx.lineTo(lx + sw, -104);
        ctx.stroke();
        ctx.fillStyle = '#EE4B6A';
        ctx.strokeStyle = ART_INK;
        ctx.beginPath();
        ctx.ellipse(lx + sw, -92, 10, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFF7DE';
        ctx.fillRect(lx + sw - 4, -78, 8, 20);
        ctx.strokeRect(lx + sw - 4, -78, 8, 20);
      }
      ctx.fillStyle = '#B8743E';
      ctx.beginPath();
      ctx.roundRect(-64, -34, 128, 34, 6);
      ctx.fill();
      ctx.stroke();
      drawAutoPlaque(ctx, 0, -148, isChineseEnvScene(scene.id) ? '元宵灯谜' : '', 'Đèn Lồng Đố Chữ', '#C93048', '#FFD046', '#FFFFFF');
      drawArtPill(ctx, 0, -178, st.labelVi, isNear ? st.accent : '#FFFBF3', isNear ? '#FFFFFF' : ART_INK);
    } else if (st.action === 'open_calligraphy_quiz' || st.action === 'open_museum_quiz' || st.action === 'open_intercity_hub') {
      const bw = 198;
      const bh = 188;
      const roofC = st.action === 'open_calligraphy_quiz' ? '#1E786B' : st.action === 'open_museum_quiz' ? '#B87A28' : '#1A7FD4';
      const roofD = st.action === 'open_calligraphy_quiz' ? '#124F47' : st.action === 'open_museum_quiz' ? '#7D5116' : '#0E528C';
      ctx.fillStyle = '#FFFDF7';
      ctx.beginPath();
      ctx.roundRect(-bw / 2, -bh, bw, bh, [10, 10, 4, 4]);
      ctx.fill();
      ctx.stroke();
      drawTimberFraming(ctx, bw, bh, roofD, night);
      drawCurvedTiledRoof(ctx, bw, -bh + 12, 34, roofC, roofD, '#FFD046');
      drawUpperFloorWindows(ctx, bw, -bh + 38, night, roofC, 2);
      drawAutoPlaque(ctx, 0, -108, isChineseEnvScene(scene.id) ? st.labelZh : '', st.labelVi, roofC, '#FFD046', '#FFFFFF');
      ctx.fillStyle = isNear ? '#FFF3B0' : '#4E3B59';
      ctx.beginPath();
      ctx.roundRect(-28, -62, 56, 62, [22, 22, 0, 0]);
      ctx.fill();
      ctx.stroke();
      drawArtPill(ctx, 0, -bh - 34, st.labelVi, isNear ? st.accent : '#FFFBF3', isNear ? '#FFFFFF' : ART_INK);
    } else {
      ctx.fillStyle = '#9E683B';
      ctx.beginPath();
      ctx.roundRect(-62, -20, 124, 24, 8);
      ctx.fill();
      ctx.stroke();
      drawStylizedTree(ctx, -24, -14, 'bamboo', night, time, 0.96);
      drawStylizedTree(ctx, 24, -14, 'bamboo', night, time + 1.2, 0.96);
      drawArtPill(ctx, 0, -138, st.labelVi, isNear ? st.accent : '#FFFBF3', isNear ? '#FFFFFF' : ART_INK);
    }

    ctx.restore();
  }
}

// ============================================================================
// 5. NỘI THẤT 9 NHÀ CHỨC NĂNG CAO CẤP (ĐỒ NỘI THẤT 2D THẬT, ZERO HỘP EMOJI!)
// ============================================================================
function drawInteriorPlant(ctx: CanvasRenderingContext2D, x: number, y: number, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 1.5;
  ctx.fillStyle = '#C97A4B';
  ctx.beginPath();
  ctx.moveTo(-11, -18);
  ctx.lineTo(11, -18);
  ctx.lineTo(8, 0);
  ctx.lineTo(-8, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#E0925E';
  ctx.fillRect(-13, -21, 26, 4.5);
  ctx.strokeRect(-13, -21, 26, 4.5);

  const leaves = [
    [-8, -32, -0.5, 9, 15],
    [8, -32, 0.5, 9, 15],
    [0, -38, 0, 10, 17],
  ] as const;
  for (const [lx, ly, rot, rx, ry] of leaves) {
    ctx.fillStyle = '#38B87C';
    ctx.beginPath();
    ctx.ellipse(lx, ly, rx * 0.6, ry * 0.65, rot, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawHangingLamp(ctx: CanvasRenderingContext2D, x: number, topY: number, cordLen: number, color: string, night: boolean) {
  ctx.save();
  ctx.strokeStyle = '#4A3B48';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x, topY);
  ctx.lineTo(x, topY + cordLen);
  ctx.stroke();

  const ly = topY + cordLen;
  const cone = ctx.createRadialGradient(x, ly + 8, 4, x, ly + 42, 76);
  cone.addColorStop(0, night ? 'rgba(255, 226, 138, 0.42)' : 'rgba(255, 240, 185, 0.22)');
  cone.addColorStop(1, 'rgba(255, 240, 185, 0)');
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.arc(x, ly + 32, 76, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = color;
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, ly + 6, 15, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFF5B8';
  ctx.beginPath();
  ctx.arc(x, ly + 7, 4.5, 0, Math.PI);
  ctx.fill();
  ctx.restore();
}

function drawBookshelf(ctx: CanvasRenderingContext2D, x: number, floorY: number, h = 112) {
  ctx.save();
  ctx.translate(x, floorY);
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 1.5;
  ctx.fillStyle = '#9E663B';
  ctx.beginPath();
  ctx.roundRect(-42, -h, 84, h, [6, 6, 0, 0]);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#7A4A28';
  ctx.fillRect(-36, -h + 7, 72, h - 14);

  const bookColors = ['#EE5270', '#15B89A', '#F5B82E', '#4EA8DE', '#9B72CF', '#FF8FAB'];
  const shelfRows = 3;
  const rowH = (h - 18) / shelfRows;
  for (let r = 0; r < shelfRows; r++) {
    const sy = -h + 10 + (r + 1) * rowH;
    ctx.fillStyle = '#B87C4B';
    ctx.fillRect(-38, sy - 4, 76, 5);
    for (let b = 0; b < 7; b++) {
      const bw = 7 + ((b + r) % 3);
      const bh = rowH - 10 - ((b * 3 + r) % 6);
      ctx.fillStyle = bookColors[(b + r * 2) % bookColors.length];
      ctx.fillRect(-33 + b * 9.5, sy - 4 - bh, bw, bh);
      ctx.strokeRect(-33 + b * 9.5, sy - 4 - bh, bw, bh);
    }
  }
  ctx.restore();
}

function drawFramedWindow(ctx: CanvasRenderingContext2D, sx: number, winY: number, winW: number, winH: number, floorTop: number, night: boolean, curtainColor: string) {
  ctx.save();
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 1.6;
  // Khung ngoài gỗ trắng
  ctx.fillStyle = '#FFFDF9';
  ctx.beginPath();
  ctx.roundRect(sx - winW / 2 - 5, winY - 5, winW + 10, winH + 10, 10);
  ctx.fill();
  ctx.stroke();
  // Bầu trời ngoài cửa sổ
  const sky = ctx.createLinearGradient(sx, winY, sx, winY + winH);
  if (night) {
    sky.addColorStop(0, '#1B2548');
    sky.addColorStop(1, '#3D3766');
  } else {
    sky.addColorStop(0, '#9AD9FF');
    sky.addColorStop(1, '#E6F8FF');
  }
  ctx.fillStyle = sky;
  ctx.beginPath();
  ctx.roundRect(sx - winW / 2, winY, winW, winH, 6);
  ctx.fill();
  ctx.stroke();

  // Đám mây hoặc trăng nhỏ bên ngoài cửa sổ
  if (night) {
    ctx.fillStyle = '#FFF4B8';
    ctx.beginPath();
    ctx.arc(sx + winW * 0.2, winY + 20, 7, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(sx - 12, winY + 24, 9, 0, Math.PI * 2);
    ctx.arc(sx, winY + 20, 11, 0, Math.PI * 2);
    ctx.arc(sx + 13, winY + 24, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Nan cửa sổ
  ctx.strokeStyle = '#FFFDF9';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(sx, winY);
  ctx.lineTo(sx, winY + winH);
  ctx.moveTo(sx - winW / 2, winY + winH * 0.52);
  ctx.lineTo(sx + winW / 2, winY + winH * 0.52);
  ctx.stroke();

  // Rèm vải 2 bên mềm mại
  ctx.fillStyle = curtainColor;
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 1.4;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sx + side * (winW / 2 + 4), winY - 4);
    ctx.lineTo(sx + side * (winW / 2 - 14), winY - 4);
    ctx.quadraticCurveTo(sx + side * (winW / 2 - 8), winY + winH * 0.55, sx + side * (winW / 2 - 18), winY + winH + 6);
    ctx.lineTo(sx + side * (winW / 2 + 4), winY + winH + 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Tia nắng xiên ấm áp ban ngày
  if (!night) {
    ctx.fillStyle = 'rgba(255, 246, 200, 0.14)';
    ctx.beginPath();
    ctx.moveTo(sx - winW / 2, winY + winH);
    ctx.lineTo(sx + winW / 2, winY + winH);
    ctx.lineTo(sx + winW / 2 + 54, floorTop + 88);
    ctx.lineTo(sx - winW / 2 + 54, floorTop + 88);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawInteriorStationFurniture(
  ctx: CanvasRenderingContext2D,
  action: string,
  accent: string,
  time: number,
  isNear: boolean,
) {
  ctx.save();
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 1.6;
  ctx.lineJoin = 'round';

  if (action === 'open_study_34' || action === 'open_review_fsrs' || action === 'open_pass') {
    // Bàn học gỗ Á Đông + sách vở / đèn học / cúp vàng
    ctx.fillStyle = '#9E653B';
    ctx.fillRect(-38, -28, 7, 28);
    ctx.fillRect(31, -28, 7, 28);
    ctx.strokeRect(-38, -28, 7, 28);
    ctx.strokeRect(31, -28, 7, 28);
    ctx.fillStyle = '#C98A54';
    ctx.beginPath();
    ctx.roundRect(-46, -40, 92, 16, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E8B884';
    ctx.fillRect(-42, -38, 84, 4);

    if (action === 'open_study_34') {
      // Chồng sách 34 ngày + bản đồ cuộn
      ctx.fillStyle = '#EE5270';
      ctx.fillRect(-30, -52, 22, 12);
      ctx.strokeRect(-30, -52, 22, 12);
      ctx.fillStyle = '#15B89A';
      ctx.fillRect(-26, -61, 20, 9);
      ctx.strokeRect(-26, -61, 20, 9);
      // Đèn bàn nhỏ tỏa sáng
      ctx.fillStyle = '#FFD046';
      ctx.beginPath();
      ctx.arc(24, -56, 8, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#4B3E52';
      ctx.fillRect(22, -56, 4, 16);
    } else if (action === 'open_review_fsrs') {
      // Cuốn sách mở vàng phát sáng + đồng hồ cát ôn tập
      ctx.fillStyle = '#FFFDF5';
      ctx.beginPath();
      ctx.moveTo(-26, -40);
      ctx.quadraticCurveTo(-13, -46, 0, -40);
      ctx.quadraticCurveTo(13, -46, 26, -40);
      ctx.lineTo(22, -54);
      ctx.quadraticCurveTo(11, -59, 0, -52);
      ctx.quadraticCurveTo(-11, -59, -22, -54);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Hào quang tri thức nhẹ
      ctx.fillStyle = 'rgba(21, 184, 154, 0.25)';
      ctx.beginPath();
      ctx.arc(0, -56, 12 + Math.sin(time * 4) * 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Bục cúp Sổ Mùa & Cuộn học bổng vàng
      ctx.fillStyle = '#FFD046';
      ctx.beginPath();
      ctx.moveTo(-10, -40);
      ctx.lineTo(10, -40);
      ctx.lineTo(6, -48);
      ctx.lineTo(-6, -48);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -58, 11, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EE5270';
      ctx.beginPath();
      ctx.arc(0, -54, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (action === 'open_boba_roleplay') {
    // Quầy bar pha chế trà sữa dài + máy lắc + tủ bánh ngọt + ly trà sữa
    ctx.fillStyle = '#B87442';
    ctx.beginPath();
    ctx.roundRect(-64, -36, 128, 36, 6);
    ctx.fill();
    ctx.stroke();
    // Nan gỗ dọc mặt trước quầy
    ctx.strokeStyle = 'rgba(69, 48, 60, 0.25)';
    for (let x = -52; x <= 52; x += 14) {
      ctx.beginPath();
      ctx.moveTo(x, -30);
      ctx.lineTo(x, -2);
      ctx.stroke();
    }
    ctx.strokeStyle = ART_INK;
    // Mặt đá quầy kem trắng
    ctx.fillStyle = '#FFF9EE';
    ctx.beginPath();
    ctx.roundRect(-68, -44, 136, 10, 4);
    ctx.fill();
    ctx.stroke();
    // Máy pha chế bên trái
    ctx.fillStyle = '#EE5270';
    ctx.beginPath();
    ctx.roundRect(-54, -70, 26, 26, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFDF8';
    ctx.fillRect(-48, -62, 14, 10);
    // 2 ly trà sữa tươi đang phục vụ
    for (const bx of [-10, 6]) {
      ctx.fillStyle = bx < 0 ? '#E8B88A' : '#A6E8C8';
      ctx.fillRect(bx, -58, 10, 14);
      ctx.strokeRect(bx, -58, 10, 14);
      ctx.strokeStyle = '#EE5270';
      ctx.beginPath();
      ctx.moveTo(bx + 5, -58);
      ctx.lineTo(bx + 7, -64);
      ctx.stroke();
      ctx.strokeStyle = ART_INK;
    }
    // Tủ kính bánh ngọt bên phải
    ctx.fillStyle = 'rgba(215, 245, 255, 0.75)';
    ctx.beginPath();
    ctx.roundRect(26, -66, 32, 22, [10, 10, 2, 2]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FF9EBB';
    ctx.beginPath();
    ctx.arc(36, -50, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFD046';
    ctx.beginPath();
    ctx.arc(48, -50, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (action === 'open_shop_hair') {
    // Ghế salon xoay bọc đệm hồng + xe đẩy dụng cụ kéo lược
    ctx.fillStyle = '#8F96A8';
    ctx.fillRect(-16, -5, 32, 5);
    ctx.fillRect(-4, -22, 8, 18);
    ctx.fillStyle = '#FF8FAB';
    ctx.beginPath();
    ctx.roundRect(-22, -48, 44, 28, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FF6B93';
    ctx.beginPath();
    ctx.roundRect(-25, -28, 50, 12, 6);
    ctx.fill();
    ctx.stroke();
    // Xe đẩy phụ kiện bên cạnh
    ctx.fillStyle = '#FFFDF9';
    ctx.beginPath();
    ctx.roundRect(30, -40, 24, 34, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#15B89A';
    ctx.fillRect(34, -48, 6, 8);
    ctx.fillStyle = '#FFD046';
    ctx.fillRect(43, -47, 6, 7);
  } else if (action === 'open_shop_fashion') {
    // Sào treo Hán phục & Sườn xám bằng đồng vàng + ghế thử đồ
    ctx.strokeStyle = '#C9972E';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-48, -2);
    ctx.lineTo(-48, -68);
    ctx.lineTo(48, -68);
    ctx.lineTo(48, -2);
    ctx.stroke();
    ctx.strokeStyle = ART_INK;
    ctx.lineWidth = 1.5;
    const dresses = [
      { x: -26, col: '#9ED8FF' },
      { x: 0, col: '#EE4B6A' },
      { x: 26, col: '#FFB0C8' },
    ];
    for (const d of dresses) {
      ctx.fillStyle = d.col;
      ctx.beginPath();
      ctx.moveTo(d.x, -64);
      ctx.lineTo(d.x + 13, -24);
      ctx.lineTo(d.x - 13, -24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (action === 'open_shop_wings') {
    // Bục nhung tím viền vàng + lồng kính phát sáng trưng bày Cánh & Hào quang
    ctx.fillStyle = '#5E4B9E';
    ctx.beginPath();
    ctx.roundRect(-34, -30, 68, 30, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFD046';
    ctx.fillRect(-38, -34, 76, 6);
    ctx.strokeRect(-38, -34, 76, 6);
    // Lồng kính bán cầu
    ctx.fillStyle = 'rgba(215, 245, 255, 0.36)';
    ctx.beginPath();
    ctx.arc(0, -34, 30, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Đôi cánh phát sáng nhẹ bên trong lồng kính
    const hover = Math.sin(time * 4) * 2.5;
    ctx.fillStyle = '#7CF4D8';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, -45 + hover);
      ctx.quadraticCurveTo(side * 16, -62 + hover, side * 22, -50 + hover);
      ctx.quadraticCurveTo(side * 12, -40 + hover, 0, -42 + hover);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (action === 'open_shop_pet') {
    // Quầy nhận nuôi thú cưng gỗ ấm + giỏ đệm tròn êm ái
    ctx.fillStyle = '#C98A54';
    ctx.beginPath();
    ctx.roundRect(-48, -34, 96, 34, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#15B89A';
    ctx.beginPath();
    ctx.roundRect(-52, -42, 104, 10, 5);
    ctx.fill();
    ctx.stroke();
    // Giỏ đệm thú cưng trên quầy
    ctx.fillStyle = '#FFE3EC';
    ctx.beginPath();
    ctx.ellipse(-16, -46, 18, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Hũ bánh thưởng hình xương/tre
    ctx.fillStyle = '#FFF7D6';
    ctx.beginPath();
    ctx.roundRect(18, -58, 18, 16, 4);
    ctx.fill();
    ctx.stroke();
  } else if (action === 'open_pet_training') {
    // Vòng nhảy huấn luyện thú cưng + bục gỗ 2 bậc
    ctx.fillStyle = '#F59414';
    ctx.beginPath();
    ctx.roundRect(-36, -16, 72, 16, 5);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#EE5270';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, -44, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#FFD046';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -44, 24, 0, Math.PI * 2);
    ctx.stroke();
  } else if (action === 'open_arena_game') {
    // Võ đài gỗ đỏ viền vàng + 4 trụ góc + chữ 武 lớn
    ctx.fillStyle = '#C93552';
    ctx.beginPath();
    ctx.ellipse(0, -6, 62, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#FFD046';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, -6, 50, 15, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#FFE699';
    ctx.font = '800 18px "Noto Sans SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('武', 0, -1);
  } else if (action === 'open_home_wardrobe') {
    // Tủ quần áo gỗ 2 cánh cao cấp + gương soi
    ctx.fillStyle = '#B87C4B';
    ctx.beginPath();
    ctx.roundRect(-36, -74, 72, 74, [8, 8, 2, 2]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#965E32';
    ctx.fillRect(-30, -66, 27, 56);
    ctx.fillStyle = '#DCF5FF';
    ctx.fillRect(3, -66, 27, 56);
    ctx.strokeRect(3, -66, 27, 56);
    ctx.fillStyle = '#FFD046';
    ctx.beginPath();
    ctx.arc(-6, -38, 2.5, 0, Math.PI * 2);
    ctx.arc(6, -38, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (action === 'open_hotpot_quiz') {
    // Bàn Lẩu Tứ Xuyên Uyên Ương sôi sùng sục bốc khói!
    ctx.fillStyle = '#8C4B2E';
    ctx.beginPath();
    ctx.ellipse(0, -14, 58, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#5C311E';
    ctx.fillRect(-10, -8, 20, 12);
    // Nồi lẩu uyên ương 2 ngăn đỏ / trắng
    ctx.fillStyle = '#332A38';
    ctx.beginPath();
    ctx.ellipse(0, -24, 24, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E03D4C';
    ctx.beginPath();
    ctx.ellipse(-7, -24, 12, 7, 0, Math.PI * 0.5, Math.PI * 1.5);
    ctx.fill();
    ctx.fillStyle = '#FFF3D4';
    ctx.beginPath();
    ctx.ellipse(7, -24, 12, 7, 0, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.fill();
    // Khói lẩu bay lên
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2;
    for (const ox of [-9, 0, 9]) {
      const p = (time * 16 + ox * 2) % 14;
      ctx.beginPath();
      ctx.moveTo(ox, -32 - p * 0.4);
      ctx.quadraticCurveTo(ox + 4, -40 - p * 0.5, ox - 2, -48 - p * 0.5);
      ctx.stroke();
    }
  } else if (action === 'open_theater_quiz') {
    // Bàn đàn Cổ Tranh + Trống hội sân khấu
    ctx.fillStyle = '#8C3258';
    ctx.beginPath();
    ctx.roundRect(-52, -26, 104, 26, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFD046';
    ctx.fillRect(-48, -22, 96, 3);
    ctx.fillStyle = '#D99B54';
    ctx.beginPath();
    ctx.roundRect(-38, -36, 76, 11, 4);
    ctx.fill();
    ctx.stroke();
  } else if (action === 'open_intercity_hub') {
    // Cổng soát vé cao tốc tự động hiện đại có màn hình xanh
    ctx.fillStyle = '#2B3B5C';
    ctx.beginPath();
    ctx.roundRect(-54, -42, 22, 42, 5);
    ctx.roundRect(32, -42, 22, 42, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3DF2D0';
    ctx.fillRect(-48, -34, 10, 6);
    ctx.fillRect(38, -34, 10, 6);
    ctx.fillStyle = 'rgba(61, 242, 208, 0.35)';
    ctx.fillRect(-32, -32, 64, 14);
  } else {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.roundRect(-34, -36, 68, 36, 8);
    ctx.fill();
    ctx.stroke();
  }

  if (isNear) {
    ctx.strokeStyle = '#FFD046';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.ellipse(0, 4, 56, 14, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

/** Tủ kệ trưng bày đầy ắp đồ (dùng phủ kín tường trống trong các shop & phòng!). */
function drawFullCabinet(
  ctx: CanvasRenderingContext2D,
  x: number,
  floorY: number,
  w: number,
  h: number,
  frameCol: string,
  itemColors: string[],
) {
  ctx.save();
  ctx.translate(x, floorY);
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 1.5;
  ctx.fillStyle = frameCol;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h, w, h, [7, 7, 0, 0]);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 250, 242, 0.88)';
  ctx.fillRect(-w / 2 + 6, -h + 8, w - 12, h - 22);
  const rows = 3;
  const rh = (h - 28) / rows;
  for (let r = 0; r < rows; r++) {
    const sy = -h + 10 + (r + 1) * rh;
    ctx.fillStyle = frameCol;
    ctx.fillRect(-w / 2 + 5, sy - 3, w - 10, 4);
    const cols = Math.max(3, Math.floor((w - 20) / 16));
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = itemColors[(r * 3 + c) % itemColors.length];
      ctx.beginPath();
      ctx.roundRect(-w / 2 + 12 + c * ((w - 24) / cols), sy - 16, 10, 13, 3);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Bộ Bàn Gương Trang Điểm Salon có bàn tủ đặt sát sàn + dụng cụ + ghế xoay! */
function drawSalonWorkstation(ctx: CanvasRenderingContext2D, x: number, floorY: number, wallTop: number, night: boolean) {
  ctx.save();
  ctx.translate(x, floorY);
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 1.55;
  // Gương Hollywood nối liền xuống bàn trang điểm (KHÔNG lơ lửng!)
  const mirrorTop = Math.max(-(floorY - wallTop - 22), -158);
  const mirrorH = Math.max(66, -54 - mirrorTop);
  ctx.fillStyle = '#FFF0F5';
  ctx.strokeStyle = '#FF7FA0';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(-52, mirrorTop, 104, mirrorH, 14);
  ctx.fill();
  ctx.stroke();
  const mg = ctx.createLinearGradient(-44, mirrorTop, 44, mirrorTop + mirrorH);
  mg.addColorStop(0, night ? '#FFF0C2' : '#EBF9FF');
  mg.addColorStop(0.5, '#FFFFFF');
  mg.addColorStop(1, '#D7F1FF');
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.roundRect(-45, mirrorTop + 7, 90, mirrorH - 14, 9);
  ctx.fill();
  // Dãy bóng đèn LED ấm viền gương
  ctx.fillStyle = '#FFF2A6';
  for (let b = 0; b < 5; b++) {
    ctx.beginPath();
    ctx.arc(-38 + b * 19, mirrorTop + 4, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }
  // Bàn trang điểm trắng-hồng đặt sát đất với 2 hộc tủ & mỹ phẩm
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 1.55;
  ctx.fillStyle = '#FFFDF9';
  ctx.beginPath();
  ctx.roundRect(-56, -52, 112, 52, [6, 6, 2, 2]);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFB0C8';
  ctx.fillRect(-58, -55, 116, 7);
  ctx.strokeRect(-58, -55, 116, 7);
  ctx.fillStyle = '#F7E4EC';
  ctx.fillRect(-46, -42, 38, 16);
  ctx.strokeRect(-46, -42, 38, 16);
  ctx.fillRect(8, -42, 38, 16);
  ctx.strokeRect(8, -42, 38, 16);
  // Chai nước hoa, máy sấy & lược trên mặt bàn
  ctx.fillStyle = '#15B89A';
  ctx.fillRect(-40, -68, 8, 13);
  ctx.fillStyle = '#FFD046';
  ctx.fillRect(-28, -65, 7, 10);
  ctx.fillStyle = '#EE5270';
  ctx.beginPath();
  ctx.arc(32, -62, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Bộ bàn ghế sofa tiếp khách / quán café ấm cúng */
function drawCozySeatingSet(ctx: CanvasRenderingContext2D, x: number, y: number, colMain: string, colAccent: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = ART_INK;
  ctx.lineWidth = 1.5;
  ctx.fillStyle = 'rgba(32, 20, 42, 0.12)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 58, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  // 2 ghế tựa đệm 2 bên
  for (const side of [-1, 1]) {
    ctx.fillStyle = colMain;
    ctx.beginPath();
    ctx.roundRect(side * 38 - 12, -32, 24, 24, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#8C593B';
    ctx.fillRect(side * 38 - 9, -8, 4, 10);
    ctx.fillRect(side * 38 + 5, -8, 4, 10);
  }
  // Bàn tròn giữa có ly nước & bình hoa nhỏ
  ctx.fillStyle = '#C98A54';
  ctx.fillRect(-4, -22, 8, 24);
  ctx.fillStyle = '#FFF9EE';
  ctx.beginPath();
  ctx.roundRect(-24, -28, 48, 9, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = colAccent;
  ctx.fillRect(-9, -37, 7, 9);
  ctx.fillStyle = '#FF9EBB';
  ctx.beginPath();
  ctx.arc(8, -36, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawRichInteriorRoom(a: ArtDrawContext) {
  const { ctx, scene, viewW, viewH, floorTop, floorBot, camX, time, night, nearId, getVehicleColor } = a;
  const roomLeft = -camX;
  const wallTop = 44;
  const isGarage = scene.id === 'int_garage';
  const homeSpec = scene.id === 'int_home' ? (a.houseStyle && WORLD_HOUSE_BY_ID.get(a.houseStyle)) || WORLD_HOUSES[0] : null;
  const midFloorY = floorTop + (floorBot - floorTop) * 0.66;

  // 0. Ưu tiên ảnh minh họa nội thất 2.5D chuẩn V4 (`public/world/interiors/<sceneId>.{webp,png,jpg}`)
  const bgSprite = getInteriorBgSprite(scene.id);
  if (bgSprite) {
    const imgAspect = bgSprite.naturalWidth / Math.max(1, bgSprite.naturalHeight);
    const drawW = Math.max(scene.width, viewW, viewH * imgAspect);
    const drawH = drawW / imgAspect;
    const drawX =
      scene.width <= viewW
        ? (viewW - drawW) / 2
        : Math.min(0, Math.max(viewW - drawW, -camX * ((drawW - viewW) / Math.max(1, scene.width - viewW))));
    const drawY = Math.min(0, viewH - drawH);
    ctx.drawImage(bgSprite, drawX, drawY, drawW, drawH);

    if (night) {
      ctx.fillStyle = 'rgba(28, 38, 69, 0.24)';
      ctx.fillRect(0, 0, viewW, viewH);
    }

    const pulse = Math.sin(time * 5) * 3;
    // Cửa Ra Phố gọn đẹp bám sát mép trái
    for (const p of scene.portals) {
      const sx = p.x - camX;
      const isNear = nearId === p.id;
      ctx.save();
      ctx.translate(sx, floorTop + 8);
      ctx.fillStyle = isNear ? 'rgba(16, 185, 129, 0.28)' : 'rgba(250, 246, 240, 0.25)';
      ctx.strokeStyle = isNear ? '#10B981' : '#5C4033';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 6, 44, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawArtPill(
        ctx,
        0,
        -24 + (isNear ? pulse * 0.4 : 0),
        isNear ? `◀ ${p.labelVi} (E)` : `◀ ${p.labelVi}`,
        isNear ? p.accent : '#FAF6F0',
        isNear ? '#FFFFFF' : '#352832',
        p.accent,
      );
      ctx.restore();
    }

    // Điểm tương tác sàn mượt mà (KHÔNG vẽ hộp chữ nhật Canvas thô che lên đồ nội thất 2.5D thật!)
    for (const st of scene.stations) {
      const sx = st.x - camX;
      const sy = floorTop + st.yLane * (a.floorBot - floorTop);
      const isNear = nearId === st.id;
      ctx.save();
      ctx.translate(sx, sy);
      const glowR = isNear ? 44 + Math.sin(time * 6) * 4 : 34;
      ctx.fillStyle = isNear ? 'rgba(16, 185, 129, 0.28)' : 'rgba(255, 248, 220, 0.22)';
      ctx.strokeStyle = isNear ? '#10B981' : st.accent;
      ctx.lineWidth = isNear ? 2.8 : 2;
      ctx.beginPath();
      ctx.ellipse(0, 2, glowR, glowR * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawArtPill(
        ctx,
        0,
        -38 + (isNear ? pulse * 0.4 : 0),
        isNear ? `${st.labelVi} (E)` : st.labelVi,
        isNear ? st.accent : '#FAF6F0',
        isNear ? '#FFFFFF' : '#352832',
        st.accent,
      );
      ctx.restore();
    }
    return;
  }

  // 1. Trần & Tường nền phối màu riêng từng phòng
  const bg = ctx.createLinearGradient(0, 0, 0, floorTop);
  if (isGarage) {
    bg.addColorStop(0, '#1B2236');
    bg.addColorStop(1, '#2B3552');
  } else {
    bg.addColorStop(0, night ? scene.skyNightTop : homeSpec?.interiorWall ?? scene.skyDayTop);
    bg.addColorStop(1, night ? scene.skyNightBot : homeSpec?.interiorWall ?? scene.skyDayBot);
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, viewW, floorTop + 8);

  // A5: Phủ kín họa tiết tường/chân tường/nẹp ngang toàn bộ viewport ở mọi tỉ lệ màn hình rộng (tránh 2 dải trống hai bên)
  const coverLeft = Math.min(0, roomLeft);
  const coverRight = Math.max(viewW, roomLeft + scene.width);
  const coverW = coverRight - coverLeft;
  const alignStart = (origin: number, step: number) => {
    const delta = coverLeft - origin;
    const mod = ((delta % step) + step) % step;
    return coverLeft - mod;
  };

  ctx.fillStyle = isGarage ? '#252E47' : night ? '#282238' : homeSpec?.interiorWall ?? scene.wallColor ?? '#FFF8EC';
  ctx.fillRect(coverLeft, wallTop, coverW, floorTop - wallTop);

  // Họa tiết giấy dán tường phủ kín toàn màn
  ctx.fillStyle = isGarage
    ? 'rgba(255, 255, 255, 0.03)'
    : night
      ? 'rgba(255,255,255,0.03)'
      : 'rgba(170, 132, 98, 0.055)';
  for (let x = alignStart(roomLeft, 52); x < coverRight; x += 52) {
    ctx.fillRect(x, wallTop, 24, floorTop - wallTop);
  }

  // Ốp chân tường gỗ (wainscoting) phủ kín toàn màn
  const dadoH = Math.min(58, (floorTop - wallTop) * 0.27);
  ctx.fillStyle = isGarage ? '#1A2133' : night ? '#372E4A' : '#EADBC8';
  ctx.fillRect(coverLeft, floorTop - dadoH, coverW, dadoH);
  ctx.strokeStyle = isGarage ? 'rgba(61, 242, 208, 0.14)' : 'rgba(110, 74, 48, 0.16)';
  ctx.lineWidth = 1.4;
  for (let x = alignStart(roomLeft + 18, 84); x < coverRight; x += 84) {
    ctx.strokeRect(x, floorTop - dadoH + 10, 62, dadoH - 18);
  }
  ctx.fillStyle = scene.wallTrim ?? '#EE5270';
  ctx.fillRect(coverLeft, floorTop - dadoH - 5, coverW, 6);
  ctx.fillRect(coverLeft, wallTop, coverW, 9);

  // 2. Sàn nhà theo chất liệu từng phòng
  const fg = ctx.createLinearGradient(0, floorTop, 0, viewH);
  if (isGarage) {
    fg.addColorStop(0, '#323B52');
    fg.addColorStop(1, '#202638');
  } else {
    fg.addColorStop(0, night ? '#3E3752' : homeSpec?.interiorFloorTop ?? scene.floorTop);
    fg.addColorStop(1, night ? '#2A243B' : homeSpec?.interiorFloorBot ?? scene.floorBot);
  }
  ctx.fillStyle = fg;
  ctx.fillRect(0, floorTop, viewW, viewH - floorTop);

  const floorShadow = ctx.createLinearGradient(0, floorTop, 0, floorTop + 18);
  floorShadow.addColorStop(0, 'rgba(28, 18, 38, 0.2)');
  floorShadow.addColorStop(1, 'rgba(28, 18, 38, 0)');
  ctx.fillStyle = floorShadow;
  ctx.fillRect(0, floorTop, viewW, 18);

  ctx.strokeStyle = isGarage ? 'rgba(255,255,255,0.06)' : night ? 'rgba(255,255,255,0.06)' : 'rgba(90, 58, 32, 0.11)';
  ctx.lineWidth = 1.3;
  const rowH = isGarage ? 48 : 34;
  for (let y = floorTop + rowH, row = 0; y < viewH; y += rowH, row++) {
    ctx.beginPath();
    ctx.moveTo(coverLeft, y);
    ctx.lineTo(coverRight, y);
    ctx.stroke();
    const step = isGarage ? 80 : 128;
    const offset = (row % 2) * (step / 2);
    for (let x = alignStart(roomLeft + offset, step); x < coverRight; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, y - rowH);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
  }

  // 3. NỘI THẤT DÀY ĐẶC ẤM CÚNG CHO TOÀN BỘ 12 PHÒNG (PHỦ KÍN TỪ TƯỜNG TRÁI QUA PHẢI + THẢM + BÀN GHẾ!)
  const winH = Math.min(92, floorTop - wallTop - dadoH - 34);
  const winY = wallTop + 26;

  if (scene.id === 'int_school') {
    if (winH >= 38) {
      drawFramedWindow(ctx, 290 - camX, winY, 96, winH, floorTop, night, '#E87A90');
      drawFramedWindow(ctx, 1180 - camX, winY, 96, winH, floorTop, night, '#E87A90');
    }
    // Thảm xanh ngọc dài giữa lớp học
    ctx.fillStyle = 'rgba(21, 184, 154, 0.14)';
    ctx.strokeStyle = '#15B89A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(380 - camX, floorTop + 22, 740, 148, 20);
    ctx.fill();
    ctx.stroke();

    // Bảng đen lớp học lớn + bảng Pinyin 2 bên + 3 tủ sách lớn!
    const bx = 730 - camX;
    const by = wallTop + 22;
    const bh = Math.min(118, floorTop - wallTop - dadoH - 22);
    ctx.fillStyle = '#1D5244';
    ctx.strokeStyle = '#9E663B';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(bx - 165, by, 330, bh, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFBF3';
    ctx.textAlign = 'center';
    ctx.font = '700 28px "Noto Sans SC", sans-serif';
    ctx.fillText('你好 · 学中文', bx, by + bh * 0.48);
    ctx.fillStyle = '#FFE066';
    ctx.font = '700 12.5px "Baloo 2", sans-serif';
    ctx.fillText('Học Viện Tiếng Trung Yubao — 34 Ngày', bx, by + bh * 0.78);

    drawBookshelf(ctx, 450 - camX, floorTop, 112);
    drawBookshelf(ctx, 1010 - camX, floorTop, 112);
    drawBookshelf(ctx, 1340 - camX, floorTop, 112);
    // Hàng bàn học sinh phía dưới tạo cảm giác lớp học đông vui!
    for (const dx of [440, 740, 1040]) {
      drawCozySeatingSet(ctx, dx - camX, midFloorY + 24, '#E8B884', '#15B89A');
    }
    drawInteriorPlant(ctx, 210 - camX, floorTop + 2, 1.1);
    drawInteriorPlant(ctx, 1420 - camX, floorTop + 2, 1.1);
    for (const lx of [340, 500, 960, 1180]) drawHangingLamp(ctx, lx - camX, wallTop + 8, 22, '#F5B82E', night);
  } else if (scene.id === 'int_police') {
    if (winH >= 38) {
      drawFramedWindow(ctx, 280 - camX, winY, 96, winH, floorTop, night, '#1D4ED8');
      drawFramedWindow(ctx, 1140 - camX, winY, 96, winH, floorTop, night, '#1D4ED8');
    }
    // Bảng Bản Đồ An Toàn Thành Phố + Huy hiệu Cảnh Sát + Tủ hồ sơ & Ghế chờ
    ctx.fillStyle = '#1E3A8A';
    ctx.strokeStyle = '#FFD046';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(560 - camX, wallTop + 20, 290, 98, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 17px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ĐỒN CẢNH SÁT NGỌC BẢO', 705 - camX, wallTop + 64, 266);
    ctx.fillStyle = '#93C5FD';
    ctx.font = '700 12px "Segoe UI", Arial, sans-serif';
    ctx.fillText('Đồn Cảnh Sát · Báo cáo vi phạm & Lỗi 24/7', 705 - camX, wallTop + 92, 266);
    drawBookshelf(ctx, 410 - camX, floorTop, 112);
    drawBookshelf(ctx, 970 - camX, floorTop, 112);
    drawCozySeatingSet(ctx, 560 - camX, midFloorY + 20, '#3B82F6', '#FFD046');
    drawCozySeatingSet(ctx, 980 - camX, midFloorY + 20, '#3B82F6', '#FFD046');
    drawInteriorPlant(ctx, 210 - camX, floorTop + 2, 1.1);
    drawInteriorPlant(ctx, 1260 - camX, floorTop + 2, 1.1);
    for (const lx of [360, 480, 930, 1080]) drawHangingLamp(ctx, lx - camX, wallTop + 8, 22, '#60A5FA', night);
  } else if (scene.id === 'int_hospital') {
    if (winH >= 38) {
      drawFramedWindow(ctx, 280 - camX, winY, 96, winH, floorTop, night, '#10B981');
      drawFramedWindow(ctx, 1200 - camX, winY, 96, winH, floorTop, night, '#10B981');
    }
    // Bảng Chữ Thập + Tủ thuốc Đông-Tây Y + 2 Giường khám bệnh sạch sẽ!
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#10B981';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(560 - camX, wallTop + 18, 300, 96, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(584 - camX, wallTop + 42, 12, 34);
    ctx.fillRect(573 - camX, wallTop + 53, 34, 12);
    ctx.fillStyle = '#065F46';
    ctx.font = '800 17px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BỆNH VIỆN NGỌC BẢO', 730 - camX, wallTop + 60, 220);
    ctx.font = '700 12px "Segoe UI", Arial, sans-serif';
    ctx.fillText('Khám Y Tế · Chữa Từ Yếu FSRS · Thú Y Pet', 730 - camX, wallTop + 88, 228);
    drawBookshelf(ctx, 430 - camX, floorTop, 114);
    drawBookshelf(ctx, 1040 - camX, floorTop, 114);
    // 2 giường hồi sức trắng-xanh ngọc
    for (const gx of [460, 1020]) {
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = ART_INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(gx - camX - 46, midFloorY - 12, 92, 34, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#6EE7B7';
      ctx.fillRect(gx - camX - 20, midFloorY - 8, 60, 26);
    }
    drawInteriorPlant(ctx, 210 - camX, floorTop + 2, 1.1);
    drawInteriorPlant(ctx, 1340 - camX, floorTop + 2, 1.1);
    for (const lx of [380, 490, 940, 1080]) drawHangingLamp(ctx, lx - camX, wallTop + 8, 20, '#34D399', night);
  } else if (scene.id === 'int_library') {
    for (const bx of [320, 540, 760, 980, 1200]) drawBookshelf(ctx, bx - camX, floorTop, 124);
    drawCozySeatingSet(ctx, 520 - camX, midFloorY + 22, '#2D6A62', '#F5B82E');
    drawCozySeatingSet(ctx, 900 - camX, midFloorY + 22, '#2D6A62', '#F5B82E');
    drawInteriorPlant(ctx, 210 - camX, floorTop + 2, 1.1);
    drawInteriorPlant(ctx, 1310 - camX, floorTop + 2, 1.1);
    for (const lx of [380, 700, 1020]) drawHangingLamp(ctx, lx - camX, wallTop + 8, 24, '#F5B82E', night);
  } else if (scene.id === 'int_bank') {
    if (winH >= 38) {
      drawFramedWindow(ctx, 280 - camX, winY, 96, winH, floorTop, night, '#D97706');
      drawFramedWindow(ctx, 1120 - camX, winY, 96, winH, floorTop, night, '#D97706');
    }
    // Bảng LED Tỉ giá & Cửa két sắt vàng Ngân Hàng Ngọc Bảo
    ctx.fillStyle = '#451A03';
    ctx.strokeStyle = '#F5B82E';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(540 - camX, wallTop + 18, 300, 96, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FDE68A';
    ctx.font = '800 17px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NGÂN HÀNG NGỌC BẢO', 690 - camX, wallTop + 62, 272);
    ctx.font = '700 12px "Segoe UI", Arial, sans-serif';
    ctx.fillText('Nhận lãi suất Streak Xu hằng ngày!', 690 - camX, wallTop + 90, 272);
    drawCozySeatingSet(ctx, 500 - camX, midFloorY + 22, '#D97706', '#FFFBEB');
    drawCozySeatingSet(ctx, 960 - camX, midFloorY + 22, '#D97706', '#FFFBEB');
    drawInteriorPlant(ctx, 210 - camX, floorTop + 2, 1.1);
    drawInteriorPlant(ctx, 1260 - camX, floorTop + 2, 1.1);
    for (const lx of [380, 480, 910, 1040]) drawHangingLamp(ctx, lx - camX, wallTop + 8, 22, '#F5B82E', night);
  } else if (scene.id === 'int_boba') {
    if (winH >= 38) {
      drawFramedWindow(ctx, 290 - camX, winY, 92, winH, floorTop, night, '#FF8FAB');
      drawFramedWindow(ctx, 1060 - camX, winY, 92, winH, floorTop, night, '#FF8FAB');
    }
    // Thảm café sọc pastel ấm áp
    ctx.fillStyle = 'rgba(238, 82, 112, 0.11)';
    ctx.strokeStyle = '#FF9EBB';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(240 - camX, floorTop + 26, 860, 146, 22);
    ctx.fill();
    ctx.stroke();

    // Bảng Menu tự căn khung vừa khít chữ + đèn treo đặt gọn 2 bên KHÔNG ĐÈ LÊN BẢNG!
    const mx = 680 - camX;
    const bobaBoardW = 390;
    const bobaBoardH = Math.min(82, floorTop - wallTop - dadoH - 26);
    ctx.fillStyle = '#3B2D36';
    ctx.strokeStyle = '#D99B5E';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(mx - bobaBoardW / 2, wallTop + 22, bobaBoardW, bobaBoardH, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFE89E';
    ctx.font = '800 15px "Be Vietnam Pro", "Baloo 2", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('QUÁN TRÀ SỮA NGỌC BẢO', mx, wallTop + 50, bobaBoardW - 28);
    ctx.fillStyle = '#FFACC4';
    ctx.font = '700 12px "Be Vietnam Pro", "Baloo 2", sans-serif';
    ctx.fillText('Trà Sữa Trân Châu · Matcha Latte · Đường Đen', mx, wallTop + 74, bobaBoardW - 28);

    drawFullCabinet(ctx, 440 - camX, floorTop, 110, 104, '#B87C4B', ['#FF9EBB', '#96E8C2', '#FFD046', '#E8B88A']);
    drawFullCabinet(ctx, 920 - camX, floorTop, 110, 104, '#B87C4B', ['#E8B88A', '#B59CFF', '#FF7FA0', '#96E8C2']);

    // 3 bộ bàn ghế café gỗ đầy ắp ly trà sữa khắp phòng!
    for (const cx of [360, 690, 1020]) {
      drawCozySeatingSet(ctx, cx - camX, midFloorY + 22, '#FF9EBB', '#E8B88A');
    }
    drawInteriorPlant(ctx, 210 - camX, floorTop + 2, 1.1);
    drawInteriorPlant(ctx, 1180 - camX, floorTop + 2, 1.1);
    for (const lx of [220, 430, 930, 1140]) drawHangingLamp(ctx, lx - camX, wallTop + 8, 22, '#EE5270', night);
  } else if (scene.id === 'int_shop_hair') {
    // === SALON TÓC & MẶT THIẾT KẾ LẠI HOÀN TOÀN: 3 BÀN GƯƠNG ĐẦY ĐỦ + TỦ MỸ PHẨM + SOFA CHỜ + BỒN GỘI + THẢM! ===
    // Thảm tròn pastel & thảm trải sàn lớn chống trống trơn!
    ctx.fillStyle = 'rgba(255, 143, 171, 0.14)';
    ctx.strokeStyle = '#FF8FAB';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(240 - camX, floorTop + 24, 840, 148, 24);
    ctx.fill();
    ctx.stroke();

    // 3 Bàn gương Hollywood đặt sát sàn có đủ tủ, chai lọ, đèn LED!
    drawSalonWorkstation(ctx, 430 - camX, floorTop, wallTop, night);
    drawSalonWorkstation(ctx, 640 - camX, floorTop, wallTop, night);
    drawSalonWorkstation(ctx, 850 - camX, floorTop, wallTop, night);

    // Tủ trưng bày dầu gội, tóc giả & phụ kiện cao sát trần 2 bên
    drawFullCabinet(ctx, 275 - camX, floorTop, 94, 116, '#E87A9A', ['#FF9EBB', '#9FE3C8', '#FFE066', '#B59CFF']);
    drawFullCabinet(ctx, 1030 - camX, floorTop, 112, 116, '#E87A9A', ['#9FE3C8', '#FF9EBB', '#FFD046', '#7EC8F2']);

    // Khu sofa chờ khách + bàn tạp chí ở nửa dưới phòng
    drawCozySeatingSet(ctx, 390 - camX, midFloorY + 24, '#FF9EBB', '#15B89A');
    drawCozySeatingSet(ctx, 940 - camX, midFloorY + 24, '#9FE3C8', '#FF7FA0');

    // Biển đèn Neon "SALON TÓC NGỌC BẢO" (B1.6: thuần tiếng Việt)
    drawAutoPlaque(ctx, 640 - camX, wallTop + 14, 'SALON TÓC NGỌC BẢO', 'Cắt tóc & Đổi diện mạo', '#FF6B93', '#FFE08A', '#FFFFFF');

    drawInteriorPlant(ctx, 200 - camX, floorTop + 2, 1.15);
    drawInteriorPlant(ctx, 1160 - camX, floorTop + 2, 1.15);
    for (const lx of [300, 440, 840, 1080]) drawHangingLamp(ctx, lx - camX, wallTop + 8, 18, '#FF8FAB', night);
  } else if (scene.id === 'int_shop_fashion') {
    if (winH >= 38) {
      drawFramedWindow(ctx, 290 - camX, winY, 90, winH, floorTop, night, '#EE5270');
      drawFramedWindow(ctx, 1190 - camX, winY, 90, winH, floorTop, night, '#EE5270');
    }
    // Thảm đỏ hoàng gia trải dài giữa boutique
    ctx.fillStyle = 'rgba(238, 82, 112, 0.16)';
    ctx.strokeStyle = '#FFD046';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(240 - camX, floorTop + 26, 940, 144, 22);
    ctx.fill();
    ctx.stroke();

    // 3 Tủ trưng bày Hán phục / Sườn xám / Mũ giày đầy màu sắc dọc tường!
    drawFullCabinet(ctx, 430 - camX, floorTop, 112, 118, '#C93552', ['#9ED8FF', '#FF9EBB', '#FFD046', '#EE5270']);
    drawFullCabinet(ctx, 690 - camX, floorTop, 128, 118, '#C93552', ['#EE5270', '#FFF7DE', '#7EC8F2', '#FFD046']);
    drawFullCabinet(ctx, 960 - camX, floorTop, 112, 118, '#C93552', ['#FFD046', '#96E8C2', '#FF9EBB', '#7E6FD1']);

    // 2 khu ghế thử đồ nhung sang trọng + gương đứng
    drawCozySeatingSet(ctx, 440 - camX, midFloorY + 24, '#EE5270', '#FFD046');
    drawCozySeatingSet(ctx, 980 - camX, midFloorY + 24, '#EE5270', '#FFD046');
    drawInteriorPlant(ctx, 200 - camX, floorTop + 2, 1.15);
    drawInteriorPlant(ctx, 1290 - camX, floorTop + 2, 1.15);
    for (const lx of [360, 580, 800, 1020]) drawHangingLamp(ctx, lx - camX, wallTop + 8, 22, '#FFD046', night);
  } else if (scene.id === 'int_shop_wings') {
    // Atelier Phụ Kiện Lưng lung linh: 4 vòm trưng bày pha lê + thảm ma thuật + quầy chế tác!
    ctx.fillStyle = 'rgba(126, 111, 209, 0.16)';
    ctx.strokeStyle = '#7E6FD1';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(680 - camX, floorTop + 88, 320, 62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    for (const ax of [340, 560, 800, 1020]) {
      const sx = ax - camX;
      const g = ctx.createRadialGradient(sx, wallTop + 82, 8, sx, wallTop + 82, 76);
      g.addColorStop(0, 'rgba(124, 244, 216, 0.3)');
      g.addColorStop(1, 'rgba(126, 111, 209, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, wallTop + 82, 76, 0, Math.PI * 2);
      ctx.fill();
      drawFullCabinet(ctx, sx, floorTop, 104, 118, '#6B5BC7', ['#7CF4D8', '#FFE066', '#FF9EBB', '#B59CFF']);
    }
    drawCozySeatingSet(ctx, 420 - camX, midFloorY + 24, '#8D72CC', '#7CF4D8');
    drawCozySeatingSet(ctx, 940 - camX, midFloorY + 24, '#8D72CC', '#FFD046');
    drawInteriorPlant(ctx, 210 - camX, floorTop + 2, 1.1);
    drawInteriorPlant(ctx, 1180 - camX, floorTop + 2, 1.1);
    for (const lx of [360, 580, 800, 1020]) drawHangingLamp(ctx, lx - camX, wallTop + 8, 22, '#7E6FD1', night);
  } else if (scene.id === 'int_shop_pet') {
    if (winH >= 38) {
      drawFramedWindow(ctx, 340 - camX, winY, 120, winH, floorTop, night, '#8CE8BC');
      drawFramedWindow(ctx, 730 - camX, winY, 120, winH, floorTop, night, '#8CE8BC');
      drawFramedWindow(ctx, 1080 - camX, winY, 100, winH, floorTop, night, '#8CE8BC');
    }
    // Thảm cỏ nhân tạo xanh tươi cho thú cưng vui chơi
    ctx.fillStyle = 'rgba(46, 196, 158, 0.16)';
    ctx.strokeStyle = '#15B89A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(240 - camX, floorTop + 22, 860, 150, 24);
    ctx.fill();
    ctx.stroke();

    drawFullCabinet(ctx, 530 - camX, floorTop, 110, 108, '#15B89A', ['#FFD046', '#FF9EBB', '#96E8C2', '#F5B351']);
    drawFullCabinet(ctx, 920 - camX, floorTop, 110, 108, '#15B89A', ['#F5B351', '#96E8C2', '#FFD046', '#FF9EBB']);

    // Nhà cây leo 3 tầng cho thú cưng
    const tx = 730 - camX;
    ctx.fillStyle = '#C98A54';
    ctx.strokeStyle = ART_INK;
    ctx.lineWidth = 1.5;
    ctx.fillRect(tx - 6, floorTop - 98, 12, 98);
    ctx.strokeRect(tx - 6, floorTop - 98, 12, 98);
    ctx.fillStyle = '#FFE3EC';
    ctx.beginPath();
    ctx.roundRect(tx - 38, floorTop - 104, 76, 14, 6);
    ctx.roundRect(tx - 52, floorTop - 60, 46, 12, 5);
    ctx.roundRect(tx + 8, floorTop - 42, 46, 12, 5);
    ctx.fill();
    ctx.stroke();

    // 3 đệm tròn thú cưng êm ái dưới sàn
    for (const bx of [360, 720, 1060]) {
      ctx.fillStyle = '#FFE3EC';
      ctx.strokeStyle = '#EE5270';
      ctx.beginPath();
      ctx.ellipse(bx - camX, midFloorY + 28, 34, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    drawInteriorPlant(ctx, 210 - camX, floorTop + 2, 1.15);
    drawInteriorPlant(ctx, 1180 - camX, floorTop + 2, 1.15);
  } else if (scene.id === 'int_garage') {
    const lx = 860 - camX;
    ctx.fillStyle = '#141B2D';
    ctx.strokeStyle = '#3DF2D0';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(lx - 180, wallTop + 18, 360, 48, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3DF2D0';
    ctx.font = '800 18px "Baloo 2", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SHOWROOM GARA NGỌC BẢO · 14 PHƯƠNG TIỆN', lx, wallTop + 48, 336);

    // Tủ đồ nghề đỏ thợ máy + chồng lốp xe đua dọc tường!
    drawFullCabinet(ctx, 320 - camX, floorTop, 104, 98, '#D9344E', ['#FFD046', '#E5ECF5', '#3DF2D0', '#1AA3E8']);
    drawFullCabinet(ctx, 1420 - camX, floorTop, 104, 98, '#D9344E', ['#3DF2D0', '#FFD046', '#E5ECF5', '#EE5270']);

    for (const st of scene.stations) {
      const sx = st.x - camX;
      const beam = ctx.createLinearGradient(sx, wallTop, sx, floorTop + 95);
      beam.addColorStop(0, 'rgba(130, 232, 255, 0.34)');
      beam.addColorStop(1, 'rgba(130, 232, 255, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(sx - 20, wallTop + 8);
      ctx.lineTo(sx + 20, wallTop + 8);
      ctx.lineTo(sx + 88, floorTop + 95);
      ctx.lineTo(sx - 88, floorTop + 95);
      ctx.closePath();
      ctx.fill();
    }
  } else if (scene.id === 'int_arena') {
    const ax = 740 - camX;
    ctx.fillStyle = '#FFF9EE';
    ctx.strokeStyle = '#8A4A32';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(ax - 74, wallTop + 18, 148, Math.min(118, floorTop - wallTop - dadoH - 16), 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2B2230';
    ctx.font = '800 54px "Noto Sans SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('武', ax, wallTop + 90);

    // Câu đối võ đường 2 bên + giá binh khí + trống chiến + ghế khán giả!
    for (const [cx, txt] of [[ax - 125, '习武修心'], [ax + 125, '以文会友']] as const) {
      ctx.fillStyle = '#C93048';
      ctx.strokeStyle = '#FFD046';
      ctx.lineWidth = 2;
      ctx.fillRect(cx - 16, wallTop + 22, 32, 108);
      ctx.strokeRect(cx - 16, wallTop + 22, 32, 108);
      ctx.fillStyle = '#FFE699';
      ctx.font = '700 16px "Noto Sans SC", sans-serif';
      Array.from(txt).forEach((ch, idx) => ctx.fillText(ch, cx, wallTop + 44 + idx * 24));
    }
    for (const wx of [380, 1100]) {
      const sx = wx - camX;
      ctx.strokeStyle = '#6B3E26';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(sx - 38, floorTop);
      ctx.lineTo(sx - 38, floorTop - 74);
      ctx.moveTo(sx + 38, floorTop);
      ctx.lineTo(sx + 38, floorTop - 74);
      ctx.moveTo(sx - 48, floorTop - 52);
      ctx.lineTo(sx + 48, floorTop - 52);
      ctx.moveTo(sx - 48, floorTop - 28);
      ctx.lineTo(sx + 48, floorTop - 28);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(217, 56, 85, 0.18)';
    ctx.strokeStyle = '#F5C443';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(ax, floorTop + 88, 220, 56, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    for (const lx of [340, 560, 920, 1140]) drawHangingLamp(ctx, lx - camX, wallTop + 8, 22, '#EE4B6A', night);
  } else if (scene.id === 'int_hotpot') {
    // === NỘI THẤT MỚI 10: NHÀ HÀNG LẨU TỨ XUYÊN ẤM NÓNG ĐẦY ĐẶC ===
    ctx.fillStyle = 'rgba(217, 52, 78, 0.14)';
    ctx.strokeStyle = '#FFD046';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(240 - camX, floorTop + 22, 920, 150, 22);
    ctx.fill();
    ctx.stroke();
    drawAutoPlaque(ctx, 680 - camX, wallTop + 42, '四川正宗鸳鸯火锅', 'Nhà Hàng Lẩu Tứ Xuyên Ngọc Bảo', '#B8253C', '#FFD046', '#FFE89E');
    drawFullCabinet(ctx, 370 - camX, floorTop, 114, 112, '#8A422B', ['#EE5270', '#FFD046', '#96E8C2', '#FFF5E0']);
    drawFullCabinet(ctx, 1020 - camX, floorTop, 114, 112, '#8A422B', ['#FFD046', '#EE5270', '#FFF5E0', '#96E8C2']);
    for (const hx of [390, 980]) drawCozySeatingSet(ctx, hx - camX, midFloorY + 24, '#D9344E', '#FFD046');
    drawInteriorPlant(ctx, 210 - camX, floorTop + 2, 1.1);
    drawInteriorPlant(ctx, 1240 - camX, floorTop + 2, 1.1);
    for (const lx of [300, 450, 920, 1120]) drawHangingLamp(ctx, lx - camX, wallTop + 8, 24, '#EE4B6A', night);
  } else if (scene.id === 'int_theater') {
    // === NỘI THẤT MỚI 11: RẠP HÁT & CỔ NHẠC ĐƯỜNG HOÀNH TRÁNG ===
    const tx = 700 - camX;
    // Rèm nhung đỏ viền vàng 2 bên sân khấu!
    ctx.fillStyle = '#9E2440';
    ctx.strokeStyle = '#FFD046';
    ctx.lineWidth = 2.5;
    ctx.fillRect(tx - 240, wallTop + 10, 480, floorTop - wallTop - 10);
    ctx.fillStyle = '#4B1F3B';
    ctx.fillRect(tx - 180, wallTop + 34, 360, floorTop - wallTop - 34);
    ctx.strokeRect(tx - 180, wallTop + 34, 360, floorTop - wallTop - 34);
    drawAutoPlaque(ctx, tx, wallTop + 38, '玉宝古风大戏院', 'Sân Khấu Cổ Nhạc & Thanh Điệu', '#7A2858', '#FFD046', '#FFE89E');
    // Hàng ghế khán giả nhung tím phía dưới
    for (const cx of [380, 700, 1020]) drawCozySeatingSet(ctx, cx - camX, midFloorY + 26, '#8D4988', '#FFD046');
    drawFullCabinet(ctx, 310 - camX, floorTop, 102, 110, '#7A3275', ['#FFD046', '#FF9EBB', '#7CF4D8', '#FFF5E0']);
    drawFullCabinet(ctx, 1120 - camX, floorTop, 102, 110, '#7A3275', ['#7CF4D8', '#FFD046', '#FF9EBB', '#FFF5E0']);
    for (const lx of [310, 470, 930, 1110]) drawHangingLamp(ctx, lx - camX, wallTop + 8, 24, '#FFD046', night);
  } else if (scene.id === 'int_station') {
    // === NỘI THẤT MỚI 12: SẢNH GA CAO TỐC LIÊN THÀNH (BẢNG ĐIỆN TỬ CÁC THÀNH PHỐ SẮP MỞ!) ===
    const sx = 740 - camX;
    ctx.fillStyle = '#13203B';
    ctx.strokeStyle = '#3DF2D0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(sx - 230, wallTop + 16, 460, Math.min(118, floorTop - wallTop - dadoH - 14), 10);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#3DF2D0';
    ctx.font = '800 14px "Baloo 2", sans-serif';
    ctx.fillText('BẢNG CHUYẾN TÀU CAO TỐC LIÊN THÀNH', sx, wallTop + 38);
    ctx.fillStyle = '#FFE89E';
    ctx.font = '700 12.5px "Baloo 2", sans-serif';
    ctx.fillText('G101 Thượng Hải  ·  G208 Trường An', sx, wallTop + 66);
    ctx.fillText('G315 Thành Đô  ·  G520 Bắc Kinh', sx, wallTop + 92);

    drawFullCabinet(ctx, 340 - camX, floorTop, 116, 104, '#1A7FD4', ['#E6F6FF', '#FFD046', '#3DF2D0', '#FFFFFF']);
    drawFullCabinet(ctx, 1140 - camX, floorTop, 116, 104, '#1A7FD4', ['#FFD046', '#E6F6FF', '#FFFFFF', '#3DF2D0']);
    for (const bx of [410, 1060]) drawCozySeatingSet(ctx, bx - camX, midFloorY + 24, '#3B82C4', '#FFD046');
    drawInteriorPlant(ctx, 210 - camX, floorTop + 2, 1.1);
    drawInteriorPlant(ctx, 1340 - camX, floorTop + 2, 1.1);
  } else if (scene.id === 'int_home') {
    // === NHÀ RIÊNG ĐẦY ĐỦ NỘI THẤT CĂN HỘ ẤM CÚNG (GIƯỜNG + SOFA + BÀN TRÀ + TỦ SÁCH + BẾP MINI + THẢM!) ===
    if (winH >= 38) {
      drawFramedWindow(ctx, 410 - camX, winY, 114, winH, floorTop, night, homeSpec?.accentColor ?? '#15B89A');
      drawFramedWindow(ctx, 980 - camX, winY, 108, winH, floorTop, night, homeSpec?.accentColor ?? '#15B89A');
    }
    // Thảm lớn ấm cúng trung tâm nhà
    ctx.fillStyle = 'rgba(21, 184, 154, 0.14)';
    ctx.strokeStyle = homeSpec?.accentColor ?? '#15B89A';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(260 - camX, floorTop + 22, 860, 148, 24);
    ctx.fill();
    ctx.stroke();

    // Sofa êm + gối vàng bên trái
    const sfX = 410 - camX;
    ctx.fillStyle = homeSpec?.accentColor ?? '#47B89C';
    ctx.strokeStyle = ART_INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(sfX - 68, floorTop - 46, 136, 46, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFD046';
    ctx.beginPath();
    ctx.roundRect(sfX - 48, floorTop - 36, 24, 18, 6);
    ctx.roundRect(sfX + 24, floorTop - 36, 24, 18, 6);
    ctx.fill();
    ctx.stroke();

    // Giường ngủ êm ái bên phải phòng
    const bedX = 1130 - camX;
    ctx.fillStyle = '#9E663B';
    ctx.beginPath();
    ctx.roundRect(bedX - 64, floorTop - 52, 128, 52, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFF9EE';
    ctx.beginPath();
    ctx.roundRect(bedX - 56, floorTop - 42, 112, 34, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FF9EBB';
    ctx.beginPath();
    ctx.roundRect(bedX - 56, floorTop - 24, 112, 22, 5);
    ctx.fill();
    ctx.stroke();

    drawBookshelf(ctx, 930 - camX, floorTop, 110);
    drawCozySeatingSet(ctx, 420 - camX, midFloorY + 24, '#FFE08A', '#15B89A');
    drawInteriorPlant(ctx, 215 - camX, floorTop + 2, 1.15);
    drawInteriorPlant(ctx, 1250 - camX, floorTop + 2, 1.15);
    for (const lx of [390, 690, 990]) drawHangingLamp(ctx, lx - camX, wallTop + 8, 22, '#FFD046', night);
  } else if (scene.id === 'int_shop_realestate') {
    // Nội thất Tiệm Địa Ốc: bảng sơ đồ 10 ngôi nhà, bàn mô hình kiến trúc, cây xanh & quầy tư vấn
    if (winH >= 38) {
      drawFramedWindow(ctx, 290 - camX, winY, 108, winH, floorTop, night, '#0D9488');
      drawFramedWindow(ctx, 1100 - camX, winY, 108, winH, floorTop, night, '#0D9488');
    }
    const bx = 700 - camX;
    ctx.fillStyle = '#0F4C5C';
    ctx.strokeStyle = '#F5B82E';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(bx - 165, wallTop + 20, 330, 96, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFDF5';
    ctx.font = '800 16px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TIỆM ĐỊA ỐC NGỌC BẢO', bx, wallTop + 54, 300);
    ctx.fillStyle = '#99F6E4';
    ctx.font = '700 12px "Be Vietnam Pro", sans-serif';
    ctx.fillText('Tư Vấn Nhà Ở & Thiết Kế 1–3 Tầng', bx, wallTop + 82, 300);
    drawFullCabinet(ctx, 430 - camX, floorTop, 114, 100, '#0D9488', ['#E6FAF7', '#FFD046', '#99F6E4', '#FFFFFF']);
    drawFullCabinet(ctx, 970 - camX, floorTop, 114, 100, '#0D9488', ['#FFD046', '#E6FAF7', '#FFFFFF', '#99F6E4']);
    drawCozySeatingSet(ctx, 430 - camX, midFloorY + 24, '#0D9488', '#FFD046');
    drawInteriorPlant(ctx, 210 - camX, floorTop + 2, 1.15);
    drawInteriorPlant(ctx, 1220 - camX, floorTop + 2, 1.15);
    for (const lx of [400, 700, 1000]) drawHangingLamp(ctx, lx - camX, wallTop + 8, 22, '#FFD046', night);
  } else if (scene.id === 'int_shop_furniture') {
    // Nội thất Tiệm Nội Thất: kệ mẫu giấy dán tường/gạch/trần, sofa trưng bày, đèn thả ấm cúng
    if (winH >= 38) {
      drawFramedWindow(ctx, 290 - camX, winY, 108, winH, floorTop, night, '#D97706');
      drawFramedWindow(ctx, 1100 - camX, winY, 108, winH, floorTop, night, '#D97706');
    }
    const bx = 700 - camX;
    ctx.fillStyle = '#92400E';
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(bx - 165, wallTop + 20, 330, 96, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFDF5';
    ctx.font = '800 16px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TIỆM NỘI THẤT & TRANG TRÍ', bx, wallTop + 54, 300);
    ctx.fillStyle = '#FDE68A';
    ctx.font = '700 12px "Be Vietnam Pro", sans-serif';
    ctx.fillText('Nội Thất Theo Phòng · Trang Trí Nhà Đẹp', bx, wallTop + 82, 300);
    drawFullCabinet(ctx, 430 - camX, floorTop, 114, 100, '#D97706', ['#FEF3C7', '#15B89A', '#F472B6', '#38BDF8']);
    drawFullCabinet(ctx, 970 - camX, floorTop, 114, 100, '#D97706', ['#FDE68A', '#F59E0B', '#FFFFFF', '#BAE6FD']);
    drawCozySeatingSet(ctx, 980 - camX, midFloorY + 24, '#D97706', '#FEF3C7');
    drawInteriorPlant(ctx, 210 - camX, floorTop + 2, 1.15);
    drawInteriorPlant(ctx, 1220 - camX, floorTop + 2, 1.15);
    for (const lx of [400, 700, 1000]) drawHangingLamp(ctx, lx - camX, wallTop + 8, 22, '#FDE68A', night);
  } else if (scene.id === 'int_cathedral') {
    // Nội thất Thánh Đường Ngọc Bảo: vòm đá Gothic, cửa kính hoa hồng cầu vồng, thảm đỏ hoàng gia & ánh nắng xiên
    const centerX = 740 - camX;
    // Thảm đỏ hoàng gia viền vàng giữa lối đi
    ctx.fillStyle = '#A62639';
    ctx.fillRect(roomLeft + 80, floorTop + 26, scene.width - 160, (floorBot - floorTop) * 0.44);
    ctx.strokeStyle = '#E6B84C';
    ctx.lineWidth = 3;
    ctx.strokeRect(roomLeft + 80, floorTop + 32, scene.width - 160, (floorBot - floorTop) * 0.44 - 12);

    // Các cột đá vòm Gothic + cửa sổ kính màu dọc tường
    const glassColors = ['#60A5FA', '#F472B6', '#FBBF24', '#34D399', '#A78BFA'];
    for (const gx of [320, 520, 960, 1160]) {
      const sx = gx - camX;
      ctx.fillStyle = '#E5D9C6';
      ctx.strokeStyle = ART_INK;
      ctx.lineWidth = 2;
      ctx.fillRect(sx - 56, wallTop, 22, floorTop - wallTop);
      ctx.strokeRect(sx - 56, wallTop, 22, floorTop - wallTop);
      // Cửa kính màu vòm nhọn
      ctx.fillStyle = night ? '#273054' : '#DBEAFE';
      ctx.beginPath();
      ctx.moveTo(sx - 24, floorTop - 42);
      ctx.lineTo(sx - 24, wallTop + 66);
      ctx.quadraticCurveTo(sx, wallTop + 14, sx + 24, wallTop + 66);
      ctx.lineTo(sx + 24, floorTop - 42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = glassColors[(i + gx) % glassColors.length];
        ctx.globalAlpha = 0.62;
        ctx.fillRect(sx - 18, wallTop + 68 + i * 24, 36, 18);
      }
      ctx.globalAlpha = 1;
      // Vệt sáng nắng chiếu qua cửa kính xuống sàn
      if (!night) {
        ctx.fillStyle = 'rgba(255, 240, 185, 0.16)';
        ctx.beginPath();
        ctx.moveTo(sx - 20, floorTop - 40);
        ctx.lineTo(sx + 20, floorTop - 40);
        ctx.lineTo(sx + 95, floorBot);
        ctx.lineTo(sx + 25, floorBot);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Cửa sổ hoa hồng kính màu khổng lồ trung tâm
    const roseY = wallTop + Math.min(106, (floorTop - wallTop) * 0.42);
    const roseR = Math.min(62, (floorTop - wallTop) * 0.28);
    ctx.save();
    ctx.translate(centerX, roseY);
    ctx.fillStyle = '#352832';
    ctx.beginPath();
    ctx.arc(0, 0, roseR + 5, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 12; i++) {
      const a0 = (i / 12) * Math.PI * 2;
      const a1 = ((i + 1) / 12) * Math.PI * 2;
      ctx.fillStyle = glassColors[i % glassColors.length];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, roseR, a0, a1);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#352832';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(0, 0, roseR * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Dãy ghế gỗ sồi hai bên & đèn chùm vàng ấm
    for (const px of [420, 1060]) {
      const sx = px - camX;
      ctx.fillStyle = '#8C5832';
      ctx.strokeStyle = ART_INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(sx - 84, floorTop - 36, 168, 36, 6);
      ctx.fill();
      ctx.stroke();
    }
    for (const lx of [420, 740, 1060]) drawHangingLamp(ctx, lx - camX, wallTop + 6, 26, '#F5B82E', night);
  } else if (scene.id === 'int_temple') {
    // Nội thất Chính Điện Đại Bảo Tự: cột son thếp vàng, đài sen vàng rực, lư hương trầm, đèn lồng cung đình & đệm thiền
    const centerX = 740 - camX;
    // Thảm gỗ & đường lát đá hoa sen trung tâm
    ctx.fillStyle = '#9E2A2B';
    ctx.fillRect(centerX - 180, floorTop + 16, 360, (floorBot - floorTop) * 0.56);
    ctx.strokeStyle = '#F5B82E';
    ctx.lineWidth = 3;
    ctx.strokeRect(centerX - 172, floorTop + 22, 344, (floorBot - floorTop) * 0.56 - 12);

    // 4 cột gỗ sơn son thếp vàng uy nghiêm
    for (const px of [260, 520, 960, 1220]) {
      const sx = px - camX;
      ctx.fillStyle = '#B8292F';
      ctx.strokeStyle = ART_INK;
      ctx.lineWidth = 2.2;
      ctx.fillRect(sx - 15, wallTop, 30, floorTop - wallTop);
      ctx.strokeRect(sx - 15, wallTop, 30, floorTop - wallTop);
      ctx.fillStyle = '#F5B82E';
      ctx.fillRect(sx - 19, wallTop + 4, 38, 12);
      ctx.fillStyle = '#E5DFD3';
      ctx.fillRect(sx - 20, floorTop - 16, 40, 16);
      ctx.strokeRect(sx - 20, floorTop - 16, 40, 16);
    }

    // Bệ thờ Hoa Sen Vàng rực rỡ trung tâm + hào quang ấm
    const altarGlow = ctx.createRadialGradient(centerX, floorTop - 95, 10, centerX, floorTop - 95, 125);
    altarGlow.addColorStop(0, 'rgba(255, 212, 82, 0.48)');
    altarGlow.addColorStop(1, 'rgba(255, 212, 82, 0)');
    ctx.fillStyle = altarGlow;
    ctx.beginPath();
    ctx.arc(centerX, floorTop - 95, 125, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#7A241E';
    ctx.strokeStyle = ART_INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(centerX - 125, floorTop - 62, 250, 62, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F5B82E';
    ctx.fillRect(centerX - 128, floorTop - 66, 256, 9);
    // Đài sen hồng & vàng ở giữa bệ thờ
    ctx.fillStyle = '#FF8FAB';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.ellipse(centerX + i * 16, floorTop - 76, 13, 22, i * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#FFE066';
    ctx.beginPath();
    ctx.arc(centerX, floorTop - 88, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Đệm thiền tròn đỏ-vàng trên sàn
    for (const cx of [590, 740, 890]) {
      const sx = cx - camX;
      ctx.fillStyle = '#C93048';
      ctx.strokeStyle = '#F5B82E';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(sx, midFloorY + 34, 30, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    for (const lx of [390, 620, 860, 1090]) drawHangingLamp(ctx, lx - camX, wallTop + 6, 28, '#EE4B6A', night);
  }

  // 4. Cửa Ra Phố 2 cánh gỗ-kính sang trọng + thảm chùi chân (chỉ hiện rõ E khi đứng sát cửa!)
  const pulse = Math.sin(time * 5) * 3;
  for (const p of scene.portals) {
    const sx = p.x - camX;
    const isNear = nearId === p.id;
    ctx.save();
    ctx.translate(sx, floorTop);
    ctx.strokeStyle = ART_INK;
    ctx.lineWidth = 1.7;

    // Khung gỗ ốp cửa
    ctx.fillStyle = isGarage ? '#3B4868' : '#7A4A2E';
    ctx.beginPath();
    ctx.roundRect(-38, -98, 76, 98, [34, 34, 0, 0]);
    ctx.fill();
    ctx.stroke();

    // 2 cánh cửa gỗ kính
    ctx.fillStyle = isNear ? '#FFF3B0' : isGarage ? '#25314D' : '#573B47';
    ctx.beginPath();
    ctx.roundRect(-31, -90, 62, 90, [28, 28, 0, 0]);
    ctx.fill();
    ctx.stroke();
    if (!isNear) {
      ctx.fillStyle = night ? 'rgba(255, 226, 145, 0.35)' : 'rgba(200, 240, 255, 0.48)';
      ctx.beginPath();
      ctx.roundRect(-24, -80, 21, 38, [16, 3, 2, 2]);
      ctx.roundRect(3, -80, 21, 38, [3, 16, 2, 2]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD046';
      ctx.beginPath();
      ctx.arc(-5, -34, 2.6, 0, Math.PI * 2);
      ctx.arc(5, -34, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Thảm chùi chân phát sáng khi đứng sát cửa
    ctx.fillStyle = isNear ? 'rgba(255, 208, 70, 0.92)' : 'rgba(235, 198, 140, 0.65)';
    ctx.strokeStyle = isNear ? '#EE5270' : '#A67A4B';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-34, 4, 68, 16, 6);
    ctx.fill();
    ctx.stroke();

    drawArtPill(
      ctx,
      0,
      -110 + (isNear ? pulse * 0.4 : 0),
      isNear ? `◀ ${p.labelVi} (E)` : `◀ ${p.labelVi}`,
      isNear ? p.accent : '#FFFBF3',
      isNear ? '#FFFFFF' : ART_INK,
      p.accent,
    );
    ctx.restore();
  }

  // 5. Các Trạm Tương Tác Nội Thất (Bằng Đồ Nội Thất 2D Thật + Bục Xoay Xe!)
  for (const st of scene.stations) {
    const sx = st.x - camX;
    const sy = floorTop + st.yLane * (a.floorBot - floorTop);
    const isNear = nearId === st.id;

    ctx.save();
    ctx.translate(sx, sy);

    if (st.showcaseVehicleId) {
      // Bục xoay trưng bày xe phát sáng LED xanh trong Showroom Gara!
      ctx.fillStyle = isNear ? 'rgba(61, 242, 208, 0.25)' : 'rgba(130, 220, 255, 0.16)';
      ctx.strokeStyle = isNear ? '#3DF2D0' : '#4FA4D8';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, 2, 76, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2A344D';
      ctx.beginPath();
      ctx.ellipse(0, -1, 66, 15, 0, 0, Math.PI * 2);
      ctx.fill();

      const vst = {
        time,
        wheelAngle: time * 1.4,
        speedRatio: 0,
        boostTimer: isNear ? 0.4 : 0,
        paintColor: getVehicleColor(st.showcaseVehicleId),
        night,
      };
      ctx.save();
      ctx.translate(0, Math.sin(time * 2.5 + st.x) * 3);
      ctx.scale(0.88, 0.88);
      drawWorldVehicleBack(ctx, st.showcaseVehicleId, vst);
      drawWorldVehicleFront(ctx, st.showcaseVehicleId, vst);
      ctx.restore();
    } else {
      // Thảm/bóng nhẹ dưới đồ nội thất
      ctx.fillStyle = 'rgba(28, 18, 38, 0.14)';
      ctx.beginPath();
      ctx.ellipse(0, 3, 56, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      drawInteriorStationFurniture(ctx, st.action, st.accent, time, isNear);
    }

    drawArtPill(
      ctx,
      0,
      (st.showcaseVehicleId ? -78 : -84) + (isNear ? pulse * 0.4 : 0),
      isNear ? `${st.labelVi} (E)` : st.labelVi,
      isNear ? st.accent : '#FFFBF3',
      isNear ? '#FFFFFF' : ART_INK,
      st.accent,
    );
    ctx.restore();
  }
}
