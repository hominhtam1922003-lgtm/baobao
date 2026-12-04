/**
 * Hệ thống 6 Phụ Kiện Lái 2D tách lớp Sandwich (`back` → [Người lái + Pet Bao / Bạn] → `front`).
 * Đồng bộ 100% nét vẽ nâu đậm `#3B2A2E` + màu cel-shading tươi với Nhân vật Chibi 2D.
 * Hỗ trợ đổi màu sơn Chroma (trong Showroom Gara Xe) và vị trí ngồi riêng cho Pet Bao.
 */

import type { RiderPose, VehicleControllerKind } from './types';
import { drawVehicleSpriteIfAvailable, hasVehicleSpriteLoaded } from './assetLoader';

const INK = '#352832';

export interface SeatPoint {
  x: number;
  y: number;
  scale: number;
}

export interface WorldVehicleSpec {
  id: string;
  nameVi: string;
  nameZh: string;
  pinyin: string;
  emoji: string;
  controller: VehicleControllerKind;
  maxSpeed: number;
  accel: number;
  friction: number;
  tiltAmount: number;
  bobAmp: number;
  riderPose: RiderPose;
  hideShoes: boolean;
  defaultColor: string;
  chromaColors: { id: string; name: string; hex: string }[];
  seats: number;
  priceLabel: string;
  actionLabel: string;
  actionBubble: { zh: string; py: string; vi: string };
  driverSeat: SeatPoint;
  passengerSeat?: SeatPoint;
  petSeat: SeatPoint & { onCloud?: boolean };
  baseHoverY: number;
}

export interface VehicleRenderState {
  time: number;
  wheelAngle: number;
  speedRatio: number;
  boostTimer: number;
  paintColor: string;
  night: boolean;
}

export const WORLD_VEHICLES: WorldVehicleSpec[] = [
  {
    id: 'xe-dap',
    nameVi: 'Xe đạp tre xanh',
    nameZh: '自行车',
    pinyin: 'zì xíng chē',
    emoji: '🚲',
    controller: 'bike',
    maxSpeed: 260,
    accel: 960,
    friction: 6.5,
    tiltAmount: 0.05,
    bobAmp: 2.2,
    riderPose: 'ride_bike',
    hideShoes: false,
    defaultColor: '#2EC49E',
    chromaColors: [
      { id: 'mint', name: 'Tre Xanh', hex: '#2EC49E' },
      { id: 'peach', name: 'Hồng Đào', hex: '#FF7FA0' },
      { id: 'sky', name: 'Xanh Trời', hex: '#3AA6E8' },
      { id: 'gold', name: 'Vàng Mật', hex: '#F5B82E' },
    ],
    seats: 1,
    priceLabel: 'Miễn phí · Tập lái',
    actionLabel: 'Bấm chuông',
    actionBubble: { zh: '叮铃铃！借过一下！', py: 'Dīng líng líng! Jiè guò yí xià!', vi: 'Kính coong! Cho qua chút nha!' },
    driverSeat: { x: -12, y: -20, scale: 1.0 },
    petSeat: { x: 30, y: -35, scale: 0.78 },
    baseHoverY: 0,
  },
  {
    id: 'xe-may',
    nameVi: 'Xe máy thể thao dạo phố',
    nameZh: '摩托车',
    pinyin: 'mó tuō chē',
    emoji: '🛵',
    controller: 'bike',
    maxSpeed: 390,
    accel: 1380,
    friction: 5.0,
    tiltAmount: 0.1,
    bobAmp: 1.4,
    riderPose: 'ride_moto',
    hideShoes: false,
    defaultColor: '#DC2F4A',
    chromaColors: [
      { id: 'red', name: 'Đỏ Đô Thể Thao', hex: '#DC2F4A' },
      { id: 'mint', name: 'Xanh Ngọc Bảo', hex: '#15B89A' },
      { id: 'blue', name: 'Xanh Dương GP', hex: '#2563EB' },
      { id: 'cream', name: 'Trắng Ngọc Trai', hex: '#FFF4E0' },
      { id: 'gold', name: 'Vàng Mật Ong', hex: '#F5B82E' },
    ],
    seats: 2,
    priceLabel: '120 Ngọc · 2 chỗ · 50 km/h',
    actionLabel: 'Bốc ga',
    actionBubble: { zh: '出发啦！好快呀！', py: 'Chū fā la! Hǎo kuài ya!', vi: 'Xuất phát nào! Nhanh quá đi!' },
    driverSeat: { x: -2, y: -26, scale: 0.94 },
    passengerSeat: { x: -26, y: -29, scale: 0.9 },
    petSeat: { x: -30, y: -37, scale: 0.78 },
    baseHoverY: 0,
  },
  {
    id: 'xe-hoi',
    nameVi: 'Ô tô mui trần 2 chỗ',
    nameZh: '敞篷车',
    pinyin: 'chǎng péng chē',
    emoji: '🚗',
    controller: 'car',
    maxSpeed: 460,
    accel: 1300,
    friction: 4.3,
    tiltAmount: 0.04,
    bobAmp: 1.4,
    riderPose: 'sit_car',
    hideShoes: true,
    defaultColor: '#FFD046',
    chromaColors: [
      { id: 'yellow', name: 'Vàng Nắng', hex: '#FFD046' },
      { id: 'coral', name: 'Hồng San Hô', hex: '#FF6B88' },
      { id: 'azure', name: 'Xanh Biển', hex: '#3AB4F2' },
      { id: 'mint', name: 'Xanh Bạc Hà', hex: '#28C7A5' },
    ],
    seats: 2,
    priceLabel: '260 Ngọc · 2 chỗ ngồi',
    actionLabel: 'Bấm còi',
    actionBubble: { zh: '嘀嘀！上车一起兜风吧！', py: 'Dī dī! Shàng chē yì qǐ dōu fēng ba!', vi: 'Bíp bíp! Lên xe đi hóng gió nào!' },
    driverSeat: { x: 2, y: -15, scale: 0.92 },
    passengerSeat: { x: -24, y: -15, scale: 0.9 },
    petSeat: { x: -25, y: -36, scale: 0.86 },
    baseHoverY: 0,
  },
  {
    id: 'thuyen-rong',
    nameVi: 'Thuyền rồng lễ hội',
    nameZh: '龙舟',
    pinyin: 'lóng zhōu',
    emoji: '🐉',
    controller: 'boat',
    maxSpeed: 350,
    accel: 950,
    friction: 3.6,
    tiltAmount: 0.05,
    bobAmp: 5.5,
    riderPose: 'sit_car',
    hideShoes: true,
    defaultColor: '#E83D5B',
    chromaColors: [
      { id: 'crimson', name: 'Đỏ Hoàng Gia', hex: '#E83D5B' },
      { id: 'jade', name: 'Ngọc Bích', hex: '#19A88C' },
      { id: 'gold', name: 'Hoàng Kim', hex: '#F5B82E' },
    ],
    seats: 2,
    priceLabel: '220 Ngọc · Lướt hồ',
    actionLabel: 'Đánh trống hội',
    actionBubble: { zh: '咚咚锵！划龙舟啦！', py: 'Dōng dōng qiāng! Huá lóng zhōu la!', vi: 'Tùng tùng xèng! Đua thuyền rồng thôi!' },
    driverSeat: { x: -8, y: -12, scale: 0.92 },
    passengerSeat: { x: -34, y: -12, scale: 0.9 },
    petSeat: { x: 24, y: -22, scale: 0.82 },
    baseHoverY: 12,
  },
  {
    id: 'khinh-khi-cau',
    nameVi: 'Khinh khí cầu sọc đỏ',
    nameZh: '热气球',
    pinyin: 'rè qì qiú',
    emoji: '🎈',
    controller: 'fly',
    maxSpeed: 255,
    accel: 720,
    friction: 3.0,
    tiltAmount: 0.07,
    bobAmp: 6.5,
    riderPose: 'sit_car',
    hideShoes: true,
    defaultColor: '#EE5270',
    chromaColors: [
      { id: 'red', name: 'Sọc Đỏ Kem', hex: '#EE5270' },
      { id: 'sky', name: 'Sọc Xanh Trời', hex: '#2DA6E8' },
      { id: 'sunset', name: 'Cam Hoàng Hôn', hex: '#F59414' },
    ],
    seats: 2,
    priceLabel: '320 Ngọc · Bay tự do',
    actionLabel: 'Thổi lửa bay cao',
    actionBubble: { zh: '飞起来了！上面风景真美！', py: 'Fēi qǐ lái le! Shàng miàn fēng jǐng zhēn měi!', vi: 'Bay lên rồi! Cảnh trên cao đẹp quá!' },
    driverSeat: { x: 9, y: -10, scale: 0.84 },
    passengerSeat: { x: -13, y: -10, scale: 0.82 },
    petSeat: { x: -13, y: -22, scale: 0.78 },
    baseHoverY: 74,
  },
  {
    id: 'ngu-kiem',
    nameVi: 'Ngự kiếm lá tre',
    nameZh: '御剑飞行',
    pinyin: 'yù jiàn fēi xíng',
    emoji: '⚔️',
    controller: 'fly',
    maxSpeed: 470,
    accel: 1500,
    friction: 4.0,
    tiltAmount: 0.11,
    bobAmp: 4.8,
    riderPose: 'float',
    hideShoes: false,
    defaultColor: '#19C29F',
    chromaColors: [
      { id: 'jade', name: 'Ngọc Bích', hex: '#19C29F' },
      { id: 'gold', name: 'Hoàng Kim', hex: '#F5B82E' },
      { id: 'frost', name: 'Băng Lam', hex: '#4CC3FF' },
      { id: 'sakura', name: 'Hồng Anh Đào', hex: '#FF7FA0' },
    ],
    seats: 1,
    priceLabel: 'Học vị Trạng Nguyên',
    actionLabel: 'Lướt kiếm khí',
    actionBubble: { zh: '御剑飞行！一起去长安！', py: 'Yù jiàn fēi xíng! Yì qǐ qù Cháng ān!', vi: 'Ngự kiếm phi hành! Đi Trường An thôi!' },
    driverSeat: { x: 2, y: -18, scale: 0.96 },
    petSeat: { x: -46, y: -42, scale: 0.82, onCloud: true },
    baseHoverY: 66,
  },
  {
    id: 'van-truot',
    nameVi: 'Ván trượt Neon Street',
    nameZh: '霓虹滑板',
    pinyin: 'ní hóng huá bǎn',
    emoji: '🛹',
    controller: 'bike',
    maxSpeed: 340,
    accel: 1220,
    friction: 4.8,
    tiltAmount: 0.09,
    bobAmp: 1.6,
    riderPose: 'float',
    hideShoes: false,
    defaultColor: '#3DF2D0',
    chromaColors: [
      { id: 'cyber', name: 'Ngọc Neon', hex: '#3DF2D0' },
      { id: 'pink', name: 'Hồng Street', hex: '#FF6B93' },
      { id: 'gold', name: 'Vàng Chanh', hex: '#FFD046' },
      { id: 'violet', name: 'Tím Đêm', hex: '#8D72CC' },
    ],
    seats: 1,
    priceLabel: '160 Xu · Lướt cực mượt',
    actionLabel: 'Bốc ván Ollie',
    actionBubble: { zh: '看我的酷炫滑板！', py: 'Kàn wǒ de kù xuàn huá bǎn!', vi: 'Xem tớ biểu diễn ván trượt Neon nè!' },
    driverSeat: { x: 0, y: -12, scale: 0.98 },
    petSeat: { x: -34, y: -14, scale: 0.78 },
    baseHoverY: 0,
  },
  {
    id: 'vespa-kem',
    nameVi: 'Xe Vespa Cổ Điển 2 chỗ',
    nameZh: '复古小摩托',
    pinyin: 'fù gǔ xiǎo mó tuō',
    emoji: '🛵',
    controller: 'bike',
    maxSpeed: 410,
    accel: 1360,
    friction: 5.0,
    tiltAmount: 0.08,
    bobAmp: 1.5,
    riderPose: 'ride_moto',
    hideShoes: false,
    defaultColor: '#8CE8D2',
    chromaColors: [
      { id: 'mint', name: 'Bạc Hà Kem', hex: '#8CE8D2' },
      { id: 'rose', name: 'Hồng Pastel', hex: '#FF9EBB' },
      { id: 'butter', name: 'Vàng Bơ', hex: '#FFE082' },
      { id: 'sky', name: 'Xanh Trời', hex: '#7EC8F2' },
    ],
    seats: 2,
    priceLabel: '240 Xu · 2 chỗ cổ điển',
    actionLabel: 'Bấm còi cổ điển',
    actionBubble: { zh: '兜风去喝珍珠奶茶吧！', py: 'Dōu fēng qù hē zhēn zhū nǎi chá ba!', vi: 'Lên Vespa đi dạo uống trà sữa nào!' },
    driverSeat: { x: 4, y: -24, scale: 0.94 },
    passengerSeat: { x: -22, y: -26, scale: 0.9 },
    petSeat: { x: -24, y: -34, scale: 0.78 },
    baseHoverY: 0,
  },
  {
    id: 'sieu-xe',
    nameVi: 'Siêu Xe Thể Thao F1',
    nameZh: '超级跑车',
    pinyin: 'chāo jí pǎo chē',
    emoji: '🏎️',
    controller: 'car',
    maxSpeed: 540,
    accel: 1680,
    friction: 4.5,
    tiltAmount: 0.05,
    bobAmp: 1.0,
    riderPose: 'sit_car',
    hideShoes: true,
    defaultColor: '#EE3B58',
    chromaColors: [
      { id: 'crimson', name: 'Đỏ Đua F1', hex: '#EE3B58' },
      { id: 'electric', name: 'Xanh Điện', hex: '#1AA3E8' },
      { id: 'cyber', name: 'Đen Ngọc', hex: '#28314A' },
      { id: 'gold', name: 'Vàng Siêu Xe', hex: '#F5B82E' },
    ],
    seats: 2,
    priceLabel: '520 Xu · Nhanh nhất 540!',
    actionLabel: 'Bật Turbo Nitro',
    actionBubble: { zh: '涡轮加速！全速前进！', py: 'Wō lún jiā sù! Quán sù qián jìn!', vi: 'Kích hoạt Turbo Nitro! Vút bay!' },
    driverSeat: { x: 3, y: -14, scale: 0.9 },
    passengerSeat: { x: -23, y: -14, scale: 0.88 },
    petSeat: { x: -24, y: -33, scale: 0.84 },
    baseHoverY: 0,
  },
  {
    id: 'xe-keo-co-phong',
    nameVi: 'Xe Kiệu Hoa Cổ Phong',
    nameZh: '古风花轿',
    pinyin: 'gǔ fēng huā jiào',
    emoji: '🏮',
    controller: 'car',
    maxSpeed: 370,
    accel: 1050,
    friction: 4.2,
    tiltAmount: 0.03,
    bobAmp: 2.2,
    riderPose: 'sit_car',
    hideShoes: true,
    defaultColor: '#C93048',
    chromaColors: [
      { id: 'royal', name: 'Đỏ Son Vàng', hex: '#C93048' },
      { id: 'jade', name: 'Ngọc Bích', hex: '#178F78' },
      { id: 'plum', name: 'Tím Hoàng Gia', hex: '#6B55B5' },
    ],
    seats: 2,
    priceLabel: '380 Xu · Quý tộc 2 chỗ',
    actionLabel: 'Rung chuông kiệu',
    actionBubble: { zh: '状元巡街啦！请让一让！', py: 'Zhuàng yuán xún jiē la! Qǐng ràng yí ràng!', vi: 'Trạng Nguyên vi hành dạo phố nè!' },
    driverSeat: { x: 12, y: -14, scale: 0.92 },
    passengerSeat: { x: -16, y: -14, scale: 0.9 },
    petSeat: { x: -16, y: -24, scale: 0.82 },
    baseHoverY: 0,
  },
  {
    id: 'may-can-dau',
    nameVi: 'Cân Đẩu Vân Tề Thiên',
    nameZh: '筋斗云',
    pinyin: 'jīn dǒu yún',
    emoji: '☁️',
    controller: 'fly',
    maxSpeed: 490,
    accel: 1550,
    friction: 3.6,
    tiltAmount: 0.09,
    bobAmp: 5.5,
    riderPose: 'float',
    hideShoes: false,
    defaultColor: '#FFE58A',
    chromaColors: [
      { id: 'gold', name: 'Mây Vàng Tề Thiên', hex: '#FFE58A' },
      { id: 'white', name: 'Bạch Vân Tiên', hex: '#FFFFFF' },
      { id: 'sakura', name: 'Mây Hồng Đào', hex: '#FFD0E0' },
      { id: 'aqua', name: 'Mây Ngọc Lam', hex: '#B8F2FF' },
    ],
    seats: 2,
    priceLabel: '460 Xu · Bay 2 chỗ',
    actionLabel: 'Lướt mây thần tốc',
    actionBubble: { zh: '筋斗云！十万八千里！', py: 'Jīn dǒu yún! Shí wàn bā qiān lǐ!', vi: 'Cân Đẩu Vân! Một bước vạn dặm!' },
    driverSeat: { x: 12, y: -20, scale: 0.95 },
    passengerSeat: { x: -20, y: -20, scale: 0.92 },
    petSeat: { x: -22, y: -24, scale: 0.84 },
    baseHoverY: 72,
  },
  {
    id: 'phi-thuyen-tre',
    nameVi: 'Đĩa Bay UFO Ngọc Bích',
    nameZh: '玉宝飞碟',
    pinyin: 'yù bǎo fēi dié',
    emoji: '🛸',
    controller: 'fly',
    maxSpeed: 520,
    accel: 1620,
    friction: 3.8,
    tiltAmount: 0.08,
    bobAmp: 4.5,
    riderPose: 'sit_car',
    hideShoes: true,
    defaultColor: '#3DF2D0',
    chromaColors: [
      { id: 'jade', name: 'Ngọc Neon', hex: '#3DF2D0' },
      { id: 'violet', name: 'Tím Vũ Trụ', hex: '#9B72CF' },
      { id: 'gold', name: 'Vàng Công Nghệ', hex: '#FFD046' },
      { id: 'coral', name: 'Đỏ Sao Hỏa', hex: '#FF6B88' },
    ],
    seats: 2,
    priceLabel: '620 Xu · UFO Bay 2 chỗ',
    actionLabel: 'Phát tia ánh sáng',
    actionBubble: { zh: '飞碟起飞！探索玉宝星！', py: 'Fēi dié qǐ fēi! Tàn suǒ Yù bǎo xīng!', vi: 'Đĩa bay UFO cất cánh khám phá Thành Phố!' },
    driverSeat: { x: 10, y: -15, scale: 0.88 },
    passengerSeat: { x: -16, y: -15, scale: 0.86 },
    petSeat: { x: -16, y: -24, scale: 0.8 },
    baseHoverY: 78,
  },
  {
    id: 'xe-dien-mini',
    nameVi: 'Xe Điện Mini Gấu Trúc',
    nameZh: '熊猫迷你电车',
    pinyin: 'xióng māo mí nǐ diàn chē',
    emoji: '🐼',
    controller: 'car',
    maxSpeed: 420,
    accel: 1260,
    friction: 4.5,
    tiltAmount: 0.04,
    bobAmp: 1.5,
    riderPose: 'sit_car',
    hideShoes: true,
    defaultColor: '#FFFDF8',
    chromaColors: [
      { id: 'panda', name: 'Trắng Gấu Trúc', hex: '#FFFDF8' },
      { id: 'mint', name: 'Bạc Hà Xanh', hex: '#8CF0D2' },
      { id: 'peach', name: 'Hồng Kem', hex: '#FFB3C6' },
      { id: 'butter', name: 'Vàng Kem', hex: '#FFE68A' },
    ],
    seats: 2,
    priceLabel: '280 Xu · 2 chỗ siêu cưng',
    actionLabel: 'Bíp còi dễ thương',
    actionBubble: { zh: '熊猫电车出发！环保又可爱！', py: 'Xióng māo diàn chē chū fā! Huán bǎo yòu kě ài!', vi: 'Xe điện Gấu Trúc xuất phát! Vừa xanh vừa siêu cưng!' },
    driverSeat: { x: 4, y: -15, scale: 0.9 },
    passengerSeat: { x: -22, y: -15, scale: 0.88 },
    petSeat: { x: -22, y: -34, scale: 0.85 },
    baseHoverY: 0,
  },
  {
    id: 'sieu-moto-cyber',
    nameVi: 'Siêu Mô Tô Cyber Neon',
    nameZh: '赛博机车',
    pinyin: 'sài bó jī chē',
    emoji: '🏍️',
    controller: 'bike',
    maxSpeed: 510,
    accel: 1620,
    friction: 4.8,
    tiltAmount: 0.12,
    bobAmp: 1.3,
    riderPose: 'ride_moto',
    hideShoes: false,
    defaultColor: '#3DF2D0',
    chromaColors: [
      { id: 'cyber', name: 'Ngọc Neon', hex: '#3DF2D0' },
      { id: 'crimson', name: 'Đỏ Laze', hex: '#FF4D6D' },
      { id: 'violet', name: 'Tím Cyber', hex: '#9B72CF' },
      { id: 'gold', name: 'Vàng Tia Chớp', hex: '#FFD046' },
    ],
    seats: 1,
    priceLabel: '450 Xu · Siêu mô tô 510',
    actionLabel: 'Bật tăng áp Neon',
    actionBubble: { zh: '霓虹引擎启动！冲呀！', py: 'Ní hóng yǐn qíng qǐ dòng! Chōng ya!', vi: 'Động cơ Neon khởi động! Phóng thôi!' },
    driverSeat: { x: -2, y: -25, scale: 0.94 },
    petSeat: { x: -30, y: -36, scale: 0.78 },
    baseHoverY: 0,
  },
  {
    id: 'bach-ma-co-phong',
    nameVi: 'Bạch Mã Cổ Phong',
    nameZh: '古风白马',
    pinyin: 'gǔ fēng bái mǎ',
    emoji: '🐎',
    controller: 'bike',
    maxSpeed: 430,
    accel: 1320,
    friction: 4.4,
    tiltAmount: 0.06,
    bobAmp: 4.2,
    riderPose: 'ride_moto',
    hideShoes: false,
    defaultColor: '#FFFBF5',
    chromaColors: [
      { id: 'white', name: 'Bạch Mã Tiên', hex: '#FFFBF5' },
      { id: 'gold', name: 'Hoàng Kim Mã', hex: '#F6D08A' },
      { id: 'chestnut', name: 'Xích Thố Nâu', hex: '#C26A4A' },
      { id: 'night', name: 'Ô Truy Đen', hex: '#3E374C' },
    ],
    seats: 1,
    priceLabel: '390 Xu · Phi nước đại',
    actionLabel: 'Hí vang phi nhanh',
    actionBubble: { zh: '策马奔腾！去游长安街！', py: 'Cè mǎ bēn téng! Qù yóu Cháng ān jiē!', vi: 'Thúc ngựa phi nước đại dạo phố cổ nào!' },
    driverSeat: { x: -6, y: -29, scale: 0.94 },
    petSeat: { x: -30, y: -38, scale: 0.78 },
    baseHoverY: 0,
  },
  {
    id: 'tham-bay-don-hoang',
    nameVi: 'Thảm Bay Đôn Hoàng',
    nameZh: '敦煌飞毯',
    pinyin: 'Dūn huáng fēi tǎn',
    emoji: '🪄',
    controller: 'fly',
    maxSpeed: 480,
    accel: 1500,
    friction: 3.7,
    tiltAmount: 0.08,
    bobAmp: 5.0,
    riderPose: 'sit_car',
    hideShoes: true,
    defaultColor: '#C93552',
    chromaColors: [
      { id: 'crimson', name: 'Đỏ Đôn Hoàng', hex: '#C93552' },
      { id: 'jade', name: 'Lụa Ngọc Bích', hex: '#199E85' },
      { id: 'indigo', name: 'Lam Tinh Tú', hex: '#3A5BA0' },
      { id: 'gold', name: 'Vàng Hoàng Kim', hex: '#E6A82E' },
    ],
    seats: 2,
    priceLabel: '490 Xu · Thảm bay 2 chỗ',
    actionLabel: 'Lướt gió cổ phong',
    actionBubble: { zh: '飞毯起飞！俯瞰玉宝城！', py: 'Fēi tǎn qǐ fēi! Fǔ kàn Yù bǎo chéng!', vi: 'Thảm bay cất cánh! Ngắm toàn cảnh Thành Phố Ngọc Bảo!' },
    driverSeat: { x: 10, y: -15, scale: 0.92 },
    passengerSeat: { x: -18, y: -15, scale: 0.9 },
    petSeat: { x: -20, y: -22, scale: 0.84 },
    baseHoverY: 70,
  },
];

export const WORLD_VEHICLE_BY_ID = new Map(WORLD_VEHICLES.map((v) => [v.id, v]));

function rRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawWheel(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, angle: number, rim = '#FFF4D6') {
  ctx.save();
  ctx.translate(cx, cy);
  // Lốp cao su dày + vệt sáng bo lốp
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = '#2B2536';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.84, Math.PI * 1.1, Math.PI * 1.85);
  ctx.stroke();

  // Má phanh thể thao nhỏ ẩn sau mâm
  ctx.fillStyle = '#EE4B6A';
  ctx.beginPath();
  ctx.arc(r * 0.34, -r * 0.14, r * 0.2, 0, Math.PI * 2);
  ctx.fill();

  // Mâm hợp kim quay 6 nan
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.64, 0, Math.PI * 2);
  ctx.fillStyle = rim;
  ctx.fill();
  ctx.strokeStyle = '#6C627A';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * r * 0.58, Math.sin(a) * r * 0.58);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Vẽ lớp SAU của xe (nằm sau lưng người lái & Pet Bao). */
export function drawWorldVehicleBack(ctx: CanvasRenderingContext2D, id: string, st: VehicleRenderState) {
  const spec = WORLD_VEHICLE_BY_ID.get(id);
  // Nếu đã có sprite `.webp` chuẩn ngang 90° trong `public/vehicles/`, ưu tiên vẽ sprite (hỗ trợ Chroma 2 lớp & hue-rotate)
  if (spec && drawVehicleSpriteIfAvailable(ctx, id, st.paintColor, spec.defaultColor, 132)) {
    if (st.night) {
      // Luồng đèn pha vàng ấm `#FFB84D` vào ban đêm
      ctx.save();
      const beam = ctx.createLinearGradient(42, -26, 155, -26);
      beam.addColorStop(0, 'rgba(255, 184, 77, 0.45)');
      beam.addColorStop(1, 'rgba(255, 184, 77, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(42, -32);
      ctx.lineTo(155, -52);
      ctx.lineTo(155, 0);
      ctx.lineTo(42, -18);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    return;
  }

  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (id) {
    case 'xe-dap': {
      drawWheel(ctx, -30, -16, 16, st.wheelAngle, '#E6FAF4');
      drawWheel(ctx, 30, -16, 16, st.wheelAngle, '#E6FAF4');
      // Khung xe tre
      ctx.strokeStyle = st.paintColor;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-30, -16);
      ctx.lineTo(-4, -16);
      ctx.lineTo(20, -40);
      ctx.lineTo(-14, -38);
      ctx.closePath();
      ctx.stroke();
      // Giá chở đồ sau + yên
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.fillStyle = '#8F5B2C';
      rRect(ctx, -24, -44, 20, 7, 3.5);
      ctx.fill();
      ctx.stroke();
      // Mặt sau giỏ tre phía trước (Pet Bao ngồi lọt vào trong!)
      ctx.fillStyle = '#B87B3B';
      rRect(ctx, 20, -48, 22, 16, 4);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'xe-may': {
      // MẪU DUYỆT ĐẦU TIÊN (Phần D1): Xe Máy thể thao-cổ điển chi tiết cao (Lớp BACK)
      // 1. Bóng đổ mềm dưới gầm xe
      ctx.fillStyle = 'rgba(24, 18, 36, 0.22)';
      ctx.beginPath();
      ctx.ellipse(2, 1, 52, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Khói ống xả nhẹ khi đang chạy
      if (st.speedRatio > 0.08 || st.boostTimer > 0) {
        for (let i = 0; i < 3; i++) {
          const phase = ((st.time * 4.5 + i * 0.33) % 1);
          const px = -55 - phase * 26;
          const py = -17 - phase * 10 + Math.sin(st.time * 8 + i) * 2;
          ctx.fillStyle = `rgba(232, 238, 248, ${(1 - phase) * 0.55})`;
          ctx.beginPath();
          ctx.arc(px, py, 3.5 + phase * 6, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 3. Ống xả thể thao mạ chrome 2 tầng + cổ pô + ốp chống nóng tối
      ctx.fillStyle = '#94A3B8';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-54, -20);
      ctx.lineTo(-22, -16);
      ctx.lineTo(-18, -11);
      ctx.lineTo(-52, -12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E2E8F0';
      rRect(ctx, -49, -18.5, 22, 3.2, 1.5);
      ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.ellipse(-53, -16, 2.6, 4.2, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 4. Cụm bánh sau & bánh trước thể thao: lốp rộng + vành hợp kim 6 nan + đĩa phanh + heo dầu đỏ
      const drawMotoWheel = (wx: number, wy: number, r: number) => {
        ctx.save();
        ctx.translate(wx, wy);
        // Lốp cao su dày
        ctx.fillStyle = '#2B2433';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Chỉ viền mâm thể thao sáng
        ctx.strokeStyle = st.paintColor;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, r - 3.6, 0, Math.PI * 2);
        ctx.stroke();
        // Mâm hợp kim bạc + đĩa phanh
        ctx.fillStyle = '#D8E0EA';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, r - 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 6 nan quay theo bánh
        ctx.save();
        ctx.rotate(st.wheelAngle);
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2.0;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * (r - 5.2), Math.sin(a) * (r - 5.2));
          ctx.stroke();
        }
        ctx.restore();
        // Đĩa phanh trung tâm + heo dầu đỏ
        ctx.fillStyle = '#F8FAFC';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.roundRect(3, -5, 4.5, 6, 1.5);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      };
      drawMotoWheel(-33, -17, 17);
      drawMotoWheel(35, -17, 17);

      // 5. Gắp sau + lò xo giảm xóc vàng-đỏ + phuộc trước kim loại nghiêng thể thao
      ctx.strokeStyle = INK;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-33, -17);
      ctx.lineTo(-8, -20);
      ctx.stroke();
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 3;
      ctx.stroke();
      // Lò xo giảm xóc sau
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-29, -22);
      ctx.lineTo(-18, -36);
      ctx.stroke();
      // Phuộc trước kép
      ctx.strokeStyle = INK;
      ctx.lineWidth = 6.2;
      ctx.beginPath();
      ctx.moveTo(35, -17);
      ctx.lineTo(22, -52);
      ctx.stroke();
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 3.2;
      ctx.stroke();

      // 6. Khối lốc máy tối màu + khe tản nhiệt
      ctx.fillStyle = '#3B4252';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      rRect(ctx, -16, -27, 26, 15, 5);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.4;
      for (let fy = -24; fy <= -16; fy += 3.5) {
        ctx.beginPath();
        ctx.moveTo(-12, fy);
        ctx.lineTo(6, fy);
        ctx.stroke();
      }

      // 7. Yên da 2 tầng có chỉ khâu (người lái ngồi trước, bạn/Pet ngồi sau)
      ctx.fillStyle = '#3F2D2E';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-42, -39);
      ctx.quadraticCurveTo(-24, -44, -14, -37);
      ctx.lineTo(8, -34);
      ctx.quadraticCurveTo(10, -29, 2, -29);
      ctx.lineTo(-40, -32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Chỉ khâu yên sáng
      ctx.strokeStyle = 'rgba(255,230,200,0.45)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(-36, -37);
      ctx.lineTo(3, -32);
      ctx.stroke();
      ctx.setLineDash([]);

      // 8. Gương chiếu hậu bên xa
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(22, -52);
      ctx.lineTo(17, -62);
      ctx.stroke();
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.ellipse(15, -63, 5.5, 3.2, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'xe-hoi': {
      // Khoang trong xe rộng rãi + 2 tựa ghế da bọc chỉ + vô lăng phía trước người lái!
      ctx.fillStyle = '#3F303B';
      rRect(ctx, -56, -42, 108, 26, 12);
      ctx.fill();
      ctx.stroke();
      // 2 ghế tựa đặt chuẩn sau lưng Pet (-42) và người lái (-12)
      ctx.fillStyle = '#9C6234';
      rRect(ctx, -43, -53, 14, 24, 5);
      ctx.fill();
      ctx.stroke();
      rRect(ctx, -14, -54, 14, 25, 5);
      ctx.fill();
      ctx.stroke();
      // Trụ & vô lăng thể thao đặt trước tay người lái (x = 18..25)
      ctx.strokeStyle = '#2B2433';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(28, -38);
      ctx.lineTo(18, -48);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(17, -48, 3.2, 6.5, -0.35, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 'thuyen-rong': {
      // Sóng nước lấp lánh dưới thuyền
      ctx.fillStyle = 'rgba(76, 195, 255, 0.34)';
      ctx.beginPath();
      ctx.ellipse(0, 2, 74, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      // Mạn thuyền sau + đuôi rồng cong
      ctx.fillStyle = '#9C1F34';
      rRect(ctx, -60, -34, 118, 22, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F5C443';
      ctx.beginPath();
      ctx.moveTo(-58, -22);
      ctx.quadraticCurveTo(-80, -40, -70, -58);
      ctx.quadraticCurveTo(-58, -42, -50, -30);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'khinh-khi-cau': {
      // Dây treo
      ctx.strokeStyle = '#8F5B2C';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-20, -38);
      ctx.lineTo(-28, -94);
      ctx.moveTo(20, -38);
      ctx.lineTo(28, -94);
      ctx.stroke();

      // Ngọn lửa đốt khí
      const fH = st.boostTimer > 0 ? 22 : 10 + Math.sin(st.time * 12) * 3;
      ctx.fillStyle = '#FF9F1C';
      ctx.beginPath();
      ctx.moveTo(-6, -88);
      ctx.quadraticCurveTo(0, -88 - fH, 6, -88);
      ctx.closePath();
      ctx.fill();

      // Quả cầu sọc màu
      ctx.save();
      ctx.translate(0, -142);
      ctx.beginPath();
      ctx.arc(0, 0, 50, 0, Math.PI * 2);
      ctx.fillStyle = st.paintColor;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(0, 0, 24, 50, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#FFF5DD';
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(0, 0, 9, 50, 0, 0, Math.PI * 2);
      ctx.fillStyle = st.paintColor;
      ctx.fill();
      ctx.stroke();

      // Highlight bóng
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.ellipse(-20, -18, 9, 18, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Lòng giỏ mây sau
      ctx.fillStyle = '#8F5B2C';
      rRect(ctx, -27, -40, 54, 36, 8);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'ngu-kiem': {
      // Hào quang gió ngọc bích
      const glow = ctx.createRadialGradient(0, -14, 4, 0, -14, 68);
      glow.addColorStop(0, `${st.paintColor}88`);
      glow.addColorStop(1, `${st.paintColor}00`);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(0, -14, 72, 20, 0, 0, Math.PI * 2);
      ctx.fill();

      if (Math.abs(st.speedRatio) > 0.12 || st.boostTimer > 0) {
        ctx.strokeStyle = 'rgba(255,255,255,0.78)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-46, -14);
        ctx.lineTo(-92 - st.boostTimer * 40, -14);
        ctx.moveTo(-36, -6);
        ctx.lineTo(-76, -4);
        ctx.stroke();
      }
      break;
    }

    case 'van-truot': {
      drawWheel(ctx, -22, -6, 6.5, st.wheelAngle, '#FFE066');
      drawWheel(ctx, 22, -6, 6.5, st.wheelAngle, '#FFE066');
      break;
    }

    case 'vespa-kem': {
      ctx.fillStyle = '#B2B8CC';
      rRect(ctx, -48, -20, 20, 7, 3.5);
      ctx.fill();
      ctx.stroke();
      drawWheel(ctx, -28, -14, 14, st.wheelAngle, '#FFFDF5');
      drawWheel(ctx, 30, -14, 14, st.wheelAngle, '#FFFDF5');
      ctx.fillStyle = '#9E663B';
      rRect(ctx, -34, -40, 46, 11, 5.5);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'sieu-xe': {
      // Cánh gió sau F1 + 2 ghế đua thể thao + vô lăng đặt chuẩn sau kính chắn gió
      ctx.fillStyle = '#1E2336';
      rRect(ctx, -70, -52, 18, 6, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-62, -46, 5, 14);
      ctx.fillStyle = '#2B3042';
      rRect(ctx, -56, -38, 108, 22, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EE3B58';
      rRect(ctx, -42, -49, 13, 21, 4);
      rRect(ctx, -13, -50, 13, 22, 4);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#E5ECF5';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(28, -36);
      ctx.lineTo(19, -45);
      ctx.stroke();
      break;
    }

    case 'xe-keo-co-phong': {
      // Khung kiệu gỗ sơn son thếp vàng + mái vòm đỏ phía sau
      ctx.fillStyle = '#5E2430';
      rRect(ctx, -48, -88, 96, 64, 8);
      ctx.fill();
      ctx.stroke();
      // Cột góc vàng
      ctx.fillStyle = '#FFD046';
      ctx.fillRect(-46, -88, 6, 64);
      ctx.fillRect(40, -88, 6, 64);
      break;
    }

    case 'may-can-dau': {
      const glow = ctx.createRadialGradient(0, -14, 8, 0, -14, 72);
      glow.addColorStop(0, 'rgba(255, 224, 102, 0.55)');
      glow.addColorStop(1, 'rgba(255, 224, 102, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(0, -14, 74, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'phi-thuyen-tre': {
      // Luồng tia ánh sáng phản trọng lực bên dưới đĩa bay
      const beam = ctx.createLinearGradient(0, -8, 0, 56);
      beam.addColorStop(0, `${st.paintColor}88`);
      beam.addColorStop(1, `${st.paintColor}00`);
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(-24, -6);
      ctx.lineTo(24, -6);
      ctx.lineTo(44, 52);
      ctx.lineTo(-44, 52);
      ctx.closePath();
      ctx.fill();
      // Khoang kính phía sau
      ctx.fillStyle = 'rgba(180, 245, 255, 0.32)';
      ctx.beginPath();
      ctx.arc(0, -24, 40, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'xe-dien-mini': {
      // Khoang trong ấm áp + tai gấu trúc nhỏ trang trí tựa ghế
      ctx.fillStyle = '#3B3447';
      rRect(ctx, -50, -42, 98, 26, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFE0EC';
      rRect(ctx, -38, -51, 13, 22, 5);
      rRect(ctx, -10, -52, 13, 23, 5);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'sieu-moto-cyber': {
      // Ống pô đôi phát sáng + bánh xe neon không trục
      ctx.fillStyle = '#252A3E';
      rRect(ctx, -54, -24, 24, 9, 4);
      ctx.fill();
      ctx.stroke();
      for (const wx of [-32, 34]) {
        ctx.save();
        ctx.translate(wx, -15);
        ctx.beginPath();
        ctx.arc(0, 0, 15.5, 0, Math.PI * 2);
        ctx.fillStyle = '#1E2235';
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = st.paintColor;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#1E2235';
      rRect(ctx, -34, -40, 42, 10, 5);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'bach-ma-co-phong': {
      // 2 chân xa + đuôi ngựa phất phơ theo tốc độ phi
      const gallop = Math.sin(st.wheelAngle * 1.4);
      const tailWave = Math.sin(st.time * 8) * 5;
      ctx.fillStyle = '#E5DFEC';
      ctx.beginPath();
      ctx.moveTo(-36, -34);
      ctx.quadraticCurveTo(-56, -30 + tailWave, -58, -10 + tailWave * 0.5);
      ctx.quadraticCurveTo(-44, -14, -34, -28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Chân sau xa & chân trước xa
      ctx.fillStyle = '#D9D2DE';
      ctx.save();
      ctx.translate(-22, -24);
      ctx.rotate(gallop * 0.35);
      rRect(ctx, -4, 0, 8, 22, 3.5);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.translate(20, -24);
      ctx.rotate(-gallop * 0.35);
      rRect(ctx, -4, 0, 8, 22, 3.5);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'tham-bay-don-hoang': {
      const glow = ctx.createRadialGradient(0, -14, 6, 0, -14, 72);
      glow.addColorStop(0, 'rgba(255, 212, 82, 0.52)');
      glow.addColorStop(1, 'rgba(255, 212, 82, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(0, -14, 74, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}

/** Vẽ lớp TRƯỚC của xe (che gọn thân dưới người lái & Pet Bao). */
export function drawWorldVehicleFront(ctx: CanvasRenderingContext2D, id: string, st: VehicleRenderState) {
  // Khi sprite `.webp` nguyên chiếc đã được vẽ ở lớp Back (hoặc mode 2layer), không vẽ đè mảng Canvas cũ lên trên
  if (hasVehicleSpriteLoaded(id)) {
    return;
  }
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (id) {
    case 'xe-dap': {
      // Càng trước + ghi đông + giỏ tre mặt trước (ôm trọn Pet Bao!)
      ctx.strokeStyle = st.paintColor;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(30, -16);
      ctx.lineTo(18, -50);
      ctx.lineTo(10, -52);
      ctx.stroke();

      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.fillStyle = '#E5B26E';
      rRect(ctx, 20, -40, 22, 13, 4);
      ctx.fill();
      ctx.stroke();

      // Chuông nhỏ
      ctx.fillStyle = '#FFE066';
      ctx.beginPath();
      ctx.arc(17, -53, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Đĩa xích + bàn đạp quay
      const px = -4 + Math.cos(st.wheelAngle) * 9;
      const py = -16 + Math.sin(st.wheelAngle) * 9;
      ctx.fillStyle = '#F5C443';
      ctx.beginPath();
      ctx.arc(-4, -16, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-4, -16);
      ctx.lineTo(px, py);
      ctx.stroke();
      break;
    }

    case 'xe-may': {
      // MẪU DUYỆT ĐẦU TIÊN (Phần D1): Thân yếm khí động học nhiều tông + đèn pha LED + đồng hồ + gác chân (Lớp FRONT)
      // 1. Chắn bùn bánh trước đồng màu sơn
      ctx.fillStyle = st.paintColor;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(35, -17, 20, Math.PI * 1.12, Math.PI * 1.72);
      ctx.lineTo(39, -31);
      ctx.arc(35, -17, 16, Math.PI * 1.72, Math.PI * 1.12, true);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 2. Mảng yếm hông & đuôi xe thể thao 3 tông (chính + bóng dưới + highlight + tem đua)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-46, -34);
      ctx.quadraticCurveTo(-40, -40, -16, -36);
      ctx.lineTo(6, -29);
      ctx.lineTo(18, -47);
      ctx.quadraticCurveTo(36, -50, 44, -36);
      ctx.quadraticCurveTo(42, -26, 26, -22);
      ctx.lineTo(14, -18);
      ctx.lineTo(-10, -18);
      ctx.lineTo(-34, -27);
      ctx.closePath();
      ctx.fillStyle = st.paintColor;
      ctx.fill();
      ctx.clip();

      // Tông bóng dưới thân xe (cel-shading sắc nét)
      ctx.fillStyle = 'rgba(28, 20, 38, 0.34)';
      ctx.fillRect(-50, -26, 100, 14);
      // Tông sáng highlight gờ trên mặt nạ & đuôi xe
      ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
      ctx.beginPath();
      ctx.ellipse(-28, -35, 14, 3.2, 0.08, 0, Math.PI * 2);
      ctx.ellipse(28, -43, 12, 3.2, 0.25, 0, Math.PI * 2);
      ctx.fill();
      // Tem sọc thể thao trắng + vàng kim chạy chéo thân xe
      ctx.fillStyle = '#FFFDF8';
      ctx.beginPath();
      ctx.moveTo(-38, -32);
      ctx.lineTo(-14, -29);
      ctx.lineTo(-18, -26);
      ctx.lineTo(-40, -29);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFD147';
      ctx.beginPath();
      ctx.moveTo(16, -36);
      ctx.lineTo(38, -40);
      ctx.lineTo(36, -36);
      ctx.lineTo(15, -32);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Viền thân yếm #3B2A2E sắc nét
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-46, -34);
      ctx.quadraticCurveTo(-40, -40, -16, -36);
      ctx.lineTo(6, -29);
      ctx.lineTo(18, -47);
      ctx.quadraticCurveTo(36, -50, 44, -36);
      ctx.quadraticCurveTo(42, -26, 26, -22);
      ctx.lineTo(14, -18);
      ctx.lineTo(-10, -18);
      ctx.lineTo(-34, -27);
      ctx.closePath();
      ctx.stroke();

      // 3. Bệ gác chân hợp kim nổi bật (đặt đúng vị trí giày của `drawMotoLeg` tại x≈4..10, y≈-21)
      ctx.fillStyle = '#CBD5E1';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      rRect(ctx, -2, -22.5, 16, 4.5, 2);
      ctx.fill();
      ctx.stroke();

      // 4. Tay lái + bao tay cao su + bảng đồng hồ + kính chắn gió tối màu trong suốt
      ctx.fillStyle = 'rgba(186, 230, 253, 0.72)';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(22, -47);
      ctx.quadraticCurveTo(27, -62, 34, -58);
      ctx.lineTo(34, -44);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Đồng hồ tốc độ + cụm tay lái
      ctx.fillStyle = '#1E293B';
      rRect(ctx, 17, -53, 10, 6, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(19, -51.5, 6, 2.5);
      // Bao tay cầm
      ctx.fillStyle = '#2B2433';
      ctx.beginPath();
      ctx.arc(16, -49, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Gương chiếu hậu bên gần
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(20, -52);
      ctx.lineTo(14, -61);
      ctx.stroke();
      ctx.fillStyle = st.paintColor;
      ctx.beginPath();
      ctx.ellipse(12, -62, 5.5, 3.2, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 5. Đèn hậu LED đỏ & xi-nhan cam phía sau
      ctx.fillStyle = '#EF4444';
      rRect(ctx, -47, -34, 6, 7, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(-43, -25, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 6. Đèn pha LED trước có chóa phản quang + luồng ánh sáng ban đêm/tăng tốc
      ctx.fillStyle = '#FEF9C3';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(41, -39, 5.5, 7.5, 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(41.5, -40, 2.4, 0, Math.PI * 2);
      ctx.fill();
      if (st.night || st.boostTimer > 0) {
        const beamGrad = ctx.createLinearGradient(45, -39, 155, -39);
        beamGrad.addColorStop(0, 'rgba(255, 248, 196, 0.52)');
        beamGrad.addColorStop(1, 'rgba(255, 248, 196, 0.0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(45, -44);
        ctx.lineTo(155, -70);
        ctx.lineTo(155, -8);
        ctx.lineTo(45, -34);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }

    case 'xe-hoi': {
      // Thân ô tô mui trần sơn bóng metallic + cản chrome + đèn hậu + đường gân cửa sắc nét
      const carGrad = ctx.createLinearGradient(0, -44, 0, -10);
      carGrad.addColorStop(0, st.paintColor);
      carGrad.addColorStop(0.68, st.paintColor);
      carGrad.addColorStop(1, 'rgba(42, 30, 50, 0.85)');
      ctx.fillStyle = carGrad;
      ctx.beginPath();
      ctx.moveTo(-62, -14);
      ctx.lineTo(-62, -35);
      ctx.quadraticCurveTo(-59, -43, -44, -43);
      ctx.lineTo(30, -41);
      ctx.quadraticCurveTo(58, -41, 66, -24);
      ctx.lineTo(66, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Kính chắn gió trong suốt dời hẳn về phía trước (x = 30..41), TUYỆT ĐỐI KHÔNG CẮT QUA MẶT NGƯỜI LÁI!
      ctx.fillStyle = 'rgba(205, 242, 255, 0.72)';
      ctx.beginPath();
      ctx.moveTo(33, -41);
      ctx.lineTo(25, -58);
      ctx.lineTo(31, -58);
      ctx.lineTo(41, -41);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Gương chiếu hậu bên hông nhỏ xinh
      ctx.fillStyle = st.paintColor;
      ctx.beginPath();
      ctx.ellipse(24, -44, 4.5, 3, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Đường gân bóng phản chiếu + đường cắt cửa + tay nắm chrome
      ctx.fillStyle = 'rgba(255,255,255,0.44)';
      rRect(ctx, -48, -38, 92, 5.5, 2.8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(58, 40, 50, 0.28)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-16, -39);
      ctx.lineTo(-16, -16);
      ctx.moveTo(22, -39);
      ctx.lineTo(22, -16);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.fillStyle = '#F5F7FA';
      rRect(ctx, -4, -30, 12, 4, 2);
      ctx.fill();
      ctx.stroke();
      // Cản chrome trước/sau + lưới tản nhiệt + đèn hậu đỏ
      ctx.fillStyle = '#E5ECF5';
      rRect(ctx, -65, -20, 7, 6, 3);
      rRect(ctx, 60, -19, 8, 5.5, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FF4D6D';
      rRect(ctx, -62, -34, 5, 9, 2);
      ctx.fill();
      ctx.stroke();

      // Đèn pha & luồng sáng gradient mềm mịn
      ctx.fillStyle = '#FFF9D6';
      ctx.beginPath();
      ctx.ellipse(62, -25, 5, 6.5, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (st.night || st.boostTimer > 0) {
        const beamGrad = ctx.createLinearGradient(67, -25, 168, -25);
        beamGrad.addColorStop(0, 'rgba(255, 245, 185, 0.42)');
        beamGrad.addColorStop(1, 'rgba(255, 245, 185, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(67, -29);
        ctx.lineTo(168, -54);
        ctx.lineTo(168, 0);
        ctx.lineTo(67, -20);
        ctx.closePath();
        ctx.fill();
      }

      drawWheel(ctx, -36, -13, 15, st.wheelAngle, '#FFF7DF');
      drawWheel(ctx, 38, -13, 15, st.wheelAngle, '#FFF7DF');
      break;
    }

    case 'thuyen-rong': {
      ctx.fillStyle = st.paintColor;
      ctx.beginPath();
      ctx.moveTo(-60, -26);
      ctx.lineTo(56, -26);
      ctx.quadraticCurveTo(48, -6, 30, -6);
      ctx.lineTo(-38, -6);
      ctx.quadraticCurveTo(-56, -6, -60, -26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F5C443';
      for (let x = -42; x <= 32; x += 15) {
        ctx.beginPath();
        ctx.arc(x, -16, 5.5, 0, Math.PI);
        ctx.fill();
      }

      // Đầu rồng uy nghiêm
      ctx.fillStyle = '#F5C443';
      ctx.beginPath();
      ctx.moveTo(50, -22);
      ctx.quadraticCurveTo(70, -30, 72, -50);
      ctx.quadraticCurveTo(84, -44, 80, -30);
      ctx.quadraticCurveTo(70, -12, 48, -10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(69, -38, 2.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'khinh-khi-cau': {
      // Mặt trước giỏ mây (che nửa người dưới cực gọn!)
      ctx.fillStyle = '#DE9E54';
      rRect(ctx, -27, -28, 54, 28, 7);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(115, 72, 28, 0.5)';
      ctx.lineWidth = 2;
      for (let y = -20; y <= -8; y += 6) {
        ctx.beginPath();
        ctx.moveTo(-24, y);
        ctx.lineTo(24, y);
        ctx.stroke();
      }
      ctx.strokeStyle = INK;
      ctx.fillStyle = '#B87B3B';
      rRect(ctx, -30, -32, 60, 7, 3.5);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'ngu-kiem': {
      ctx.fillStyle = st.paintColor;
      ctx.beginPath();
      ctx.moveTo(-46, -14);
      ctx.lineTo(42, -19);
      ctx.lineTo(64, -14);
      ctx.lineTo(42, -9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#E6FFF9';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-34, -14);
      ctx.lineTo(52, -14);
      ctx.stroke();

      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.fillStyle = '#F5C443';
      rRect(ctx, -54, -23, 8, 18, 3.5);
      ctx.fill();
      ctx.stroke();
      rRect(ctx, -68, -17, 15, 6, 3);
      ctx.fill();
      ctx.stroke();

      const wave = Math.sin(st.time * 10) * 5;
      ctx.strokeStyle = '#EE5270';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-68, -14);
      ctx.quadraticCurveTo(-80, -14 + wave, -92, -10 - wave * 0.6);
      ctx.stroke();
      break;
    }

    case 'van-truot': {
      ctx.fillStyle = st.paintColor;
      ctx.beginPath();
      ctx.moveTo(-36, -16);
      ctx.quadraticCurveTo(-30, -11, -22, -11);
      ctx.lineTo(22, -11);
      ctx.quadraticCurveTo(30, -11, 36, -16);
      ctx.quadraticCurveTo(32, -9, 22, -8);
      ctx.lineTo(-22, -8);
      ctx.quadraticCurveTo(-32, -9, -36, -16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-16, -11.5, 32, 2.2);
      break;
    }

    case 'vespa-kem': {
      ctx.fillStyle = st.paintColor;
      ctx.beginPath();
      ctx.moveTo(-40, -16);
      ctx.quadraticCurveTo(-44, -36, -14, -34);
      ctx.lineTo(12, -18);
      ctx.lineTo(24, -48);
      ctx.quadraticCurveTo(39, -46, 38, -24);
      ctx.lineTo(40, -15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFDF5';
      rRect(ctx, -30, -30, 22, 6, 3);
      ctx.fill();
      ctx.fillStyle = '#FFF5BA';
      ctx.beginPath();
      ctx.arc(33, -44, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'sieu-xe': {
      const grad = ctx.createLinearGradient(0, -40, 0, -10);
      grad.addColorStop(0, st.paintColor);
      grad.addColorStop(0.7, st.paintColor);
      grad.addColorStop(1, '#1A1F33');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-66, -12);
      ctx.lineTo(-64, -34);
      ctx.lineTo(-28, -36);
      ctx.lineTo(28, -36);
      ctx.quadraticCurveTo(64, -34, 72, -16);
      ctx.lineTo(72, -12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Sọc đua trắng + kính chắn gió thể thao đặt chuẩn phía trước người lái (x = 32..44)
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillRect(-52, -32, 92, 4);
      ctx.fillStyle = 'rgba(180, 240, 255, 0.78)';
      ctx.beginPath();
      ctx.moveTo(33, -36);
      ctx.lineTo(24, -52);
      ctx.lineTo(31, -52);
      ctx.lineTo(44, -36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Hốc gió hông thể thao + đèn LED
      ctx.fillStyle = '#1E2336';
      ctx.beginPath();
      ctx.moveTo(-8, -28);
      ctx.lineTo(12, -28);
      ctx.lineTo(6, -18);
      ctx.lineTo(-10, -18);
      ctx.closePath();
      ctx.fill();
      if (st.night || st.boostTimer > 0) {
        const bGrad = ctx.createLinearGradient(70, -22, 175, -22);
        bGrad.addColorStop(0, 'rgba(155, 240, 255, 0.42)');
        bGrad.addColorStop(1, 'rgba(155, 240, 255, 0)');
        ctx.fillStyle = bGrad;
        ctx.beginPath();
        ctx.moveTo(70, -24);
        ctx.lineTo(175, -48);
        ctx.lineTo(175, 2);
        ctx.lineTo(70, -16);
        ctx.closePath();
        ctx.fill();
      }
      if (st.boostTimer > 0) {
        ctx.fillStyle = '#5BF6FF';
        ctx.beginPath();
        ctx.moveTo(-66, -22);
        ctx.lineTo(-96 - Math.sin(st.time * 40) * 10, -18);
        ctx.lineTo(-66, -14);
        ctx.closePath();
        ctx.fill();
      }
      drawWheel(ctx, -38, -13, 15.5, st.wheelAngle, '#FFD046');
      drawWheel(ctx, 40, -13, 15.5, st.wheelAngle, '#FFD046');
      break;
    }

    case 'xe-keo-co-phong': {
      // Mái kiệu ngói cong + thân kiệu đỏ viền vàng + 2 bánh gỗ lớn
      ctx.fillStyle = st.paintColor;
      rRect(ctx, -50, -32, 100, 20, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD046';
      ctx.fillRect(-46, -26, 92, 4);
      // Mái cong cổ phong trên đầu kiệu
      ctx.fillStyle = st.paintColor;
      ctx.beginPath();
      ctx.moveTo(-60, -84);
      ctx.quadraticCurveTo(0, -112, 60, -84);
      ctx.lineTo(50, -76);
      ctx.lineTo(-50, -76);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // 2 đèn lồng đỏ treo góc kiệu
      for (const lx of [-54, 54]) {
        ctx.fillStyle = '#EE4B6A';
        ctx.beginPath();
        ctx.ellipse(lx, -70, 5.5, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      drawWheel(ctx, -32, -14, 15, st.wheelAngle, '#FFD046');
      drawWheel(ctx, 32, -14, 15, st.wheelAngle, '#FFD046');
      break;
    }

    case 'may-can-dau': {
      ctx.fillStyle = st.paintColor;
      ctx.beginPath();
      ctx.arc(-36, -14, 16, 0, Math.PI * 2);
      ctx.arc(-16, -20, 20, 0, Math.PI * 2);
      ctx.arc(10, -20, 21, 0, Math.PI * 2);
      ctx.arc(34, -14, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.ellipse(-8, -24, 24, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'phi-thuyen-tre': {
      // Đĩa bay kim loại + dải đèn LED chạy xoay vòng
      ctx.fillStyle = '#333C57';
      ctx.beginPath();
      ctx.ellipse(0, -14, 62, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = st.paintColor;
      ctx.beginPath();
      ctx.ellipse(0, -18, 52, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (let i = -3; i <= 3; i++) {
        ctx.fillStyle = (i + Math.floor(st.time * 6)) % 2 === 0 ? '#FFE680' : '#FFFFFF';
        ctx.beginPath();
        ctx.arc(i * 15, -13, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      // Vòm kính phản sáng phía trước
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, -24, 34, Math.PI * 1.15, Math.PI * 1.45);
      ctx.stroke();
      break;
    }

    case 'xe-dien-mini': {
      // Thân xe điện bo tròn siêu cưng phong cách gấu trúc + kính chắn gió dời trước + má hồng đèn xi-nhan!
      ctx.fillStyle = st.paintColor;
      ctx.beginPath();
      ctx.moveTo(-54, -14);
      ctx.quadraticCurveTo(-58, -42, -36, -42);
      ctx.lineTo(34, -42);
      ctx.quadraticCurveTo(58, -40, 60, -16);
      ctx.lineTo(58, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Dải trang trí đen gấu trúc & má hồng đèn
      ctx.fillStyle = '#2E283A';
      rRect(ctx, -46, -24, 96, 6, 3);
      ctx.fill();
      ctx.fillStyle = 'rgba(210, 244, 255, 0.78)';
      ctx.beginPath();
      ctx.moveTo(32, -42);
      ctx.lineTo(25, -57);
      ctx.lineTo(31, -57);
      ctx.lineTo(40, -42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FF9EBB';
      ctx.beginPath();
      ctx.ellipse(46, -26, 4.5, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFF9D6';
      ctx.beginPath();
      ctx.arc(54, -30, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawWheel(ctx, -32, -13, 14, st.wheelAngle, '#FFFFFF');
      drawWheel(ctx, 34, -13, 14, st.wheelAngle, '#FFFFFF');
      break;
    }

    case 'sieu-moto-cyber': {
      // Thân mô tô Cyber góc cạnh đen-neon + vệt sáng laze
      ctx.fillStyle = '#242940';
      ctx.beginPath();
      ctx.moveTo(-44, -20);
      ctx.lineTo(-34, -38);
      ctx.lineTo(-4, -34);
      ctx.lineTo(18, -48);
      ctx.lineTo(42, -38);
      ctx.lineTo(44, -18);
      ctx.lineTo(14, -16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = st.paintColor;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-30, -32);
      ctx.lineTo(6, -26);
      ctx.lineTo(36, -34);
      ctx.stroke();
      ctx.fillStyle = st.paintColor;
      ctx.beginPath();
      ctx.ellipse(40, -34, 4.5, 6, 0.2, 0, Math.PI * 2);
      ctx.fill();
      if (st.boostTimer > 0) {
        ctx.fillStyle = st.paintColor;
        ctx.beginPath();
        ctx.moveTo(-54, -24);
        ctx.lineTo(-88 - Math.sin(st.time * 38) * 9, -20);
        ctx.lineTo(-54, -15);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }

    case 'bach-ma-co-phong': {
      // Bạch Mã Cổ Phong phi nước đại sống động: thân, cổ, bờm, đầu ngựa, yên đỏ & chân động!
      const gallop = Math.sin(st.wheelAngle * 1.4);
      // 2 chân gần động
      ctx.fillStyle = st.paintColor;
      ctx.save();
      ctx.translate(-26, -24);
      ctx.rotate(-gallop * 0.42);
      rRect(ctx, -4.5, 0, 9, 23, 3.8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#3B2A2E';
      rRect(ctx, -4.5, 19, 9.5, 5, 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = st.paintColor;
      ctx.save();
      ctx.translate(22, -24);
      ctx.rotate(gallop * 0.42);
      rRect(ctx, -4.5, 0, 9, 23, 3.8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#3B2A2E';
      rRect(ctx, -4.5, 19, 9.5, 5, 2);
      ctx.fill();
      ctx.restore();

      // Thân & cổ ngựa uyển chuyển
      ctx.fillStyle = st.paintColor;
      ctx.beginPath();
      ctx.ellipse(0, -30, 36, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(16, -34);
      ctx.quadraticCurveTo(26, -54, 34, -64);
      ctx.lineTo(48, -56);
      ctx.quadraticCurveTo(49, -49, 41, -48);
      ctx.quadraticCurveTo(36, -36, 28, -24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Bờm vàng óng + mắt & dây cương đỏ
      ctx.fillStyle = '#F5D076';
      ctx.beginPath();
      ctx.moveTo(18, -42);
      ctx.quadraticCurveTo(24, -58, 34, -66);
      ctx.lineTo(29, -52);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(38, -56, 2.2, 0, Math.PI * 2);
      ctx.fill();
      // Yên gấm đỏ viền vàng
      ctx.fillStyle = '#C93552';
      rRect(ctx, -18, -44, 28, 12, 5);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#FFD046';
      ctx.lineWidth = 2;
      ctx.strokeRect(-14, -41, 20, 6);
      break;
    }

    case 'tham-bay-don-hoang': {
      // Thảm bay Đôn Hoàng uốn lượn + hoa văn vàng + 4 tua rua phất phơ
      const wave = Math.sin(st.time * 6) * 3;
      ctx.fillStyle = st.paintColor;
      ctx.beginPath();
      ctx.moveTo(-58, -14 + wave);
      ctx.quadraticCurveTo(-18, -22, 18, -18);
      ctx.quadraticCurveTo(44, -14, 60, -20 - wave);
      ctx.lineTo(54, -8 - wave);
      ctx.quadraticCurveTo(18, -4, -18, -8);
      ctx.quadraticCurveTo(-40, -10, -54, -4 + wave);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Viền gấm vàng & tua rua
      ctx.strokeStyle = '#FFD046';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-48, -11 + wave * 0.8);
      ctx.quadraticCurveTo(0, -15, 50, -14 - wave * 0.8);
      ctx.stroke();
      ctx.fillStyle = '#FFD046';
      for (const [tx, ty] of [[-56, -4 + wave], [56, -8 - wave]] as const) {
        ctx.beginPath();
        ctx.arc(tx, ty + 4, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
  }
  ctx.restore();
}
