/**
 * Hệ thống 6 Phụ Kiện Lái 2D tách lớp Sandwich (`back` → [Người lái + Pet Bao / Bạn] → `front`).
 * Đồng bộ 100% nét vẽ nâu đậm `#3B2A2E` + màu cel-shading tươi với Nhân vật Chibi 2D.
 * Hỗ trợ đổi màu sơn Chroma (trong Showroom Gara Xe) và vị trí ngồi riêng cho Pet Bao.
 */

import type { RiderPose, VehicleControllerKind } from './types';
import {
  drawVehicleFrontOverlayIfAvailable,
  drawVehicleSpriteIfAvailable,
  hasVehicleSpriteLoaded,
} from './assetLoader';

const INK = '#352832';

export interface SeatPoint {
  x: number;
  y: number;
  scale: number;
}

export type VehicleCurrency = 'xu' | 'jade' | 'jade_paid';
export type VehicleTier = 'normal' | 'legendary';
export type VehicleAccelTierVi = 'Chậm' | 'Vừa' | 'Nhanh' | 'Nhanh nhất';

export interface WorldVehicleSpec {
  id: string;
  nameVi: string;
  nameZh: string;
  pinyin: string;
  emoji: string;
  controller: VehicleControllerKind;
  /** Tốc độ hiển thị chuẩn theo bảng Phần D (km/h) */
  speedKmh: number;
  accelTierVi: VehicleAccelTierVi;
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
  currency: VehicleCurrency;
  price: number;
  tier: VehicleTier;
  raceEligible: boolean;
  /** Nếu có (vd Phi Kiếm): được mở miễn phí khi đạt học vị này */
  unlockRankTitle?: string;
  priceLabel: string;
  actionLabel: string;
  actionBubble: { zh: string; py: string; vi: string };
  driverSeat: SeatPoint;
  passengerSeat?: SeatPoint;
  petSeat: SeatPoint & { onCloud?: boolean };
  baseHoverY: number;
  /** Tâm & bán kính 2 bánh tách riêng (tọa độ cục bộ xe) để bánh xoay đồng bộ vận tốc và bám cố định mặt đất */
  wheelSpec?: {
    rear: { x: number; y: number; r: number };
    front: { x: number; y: number; r: number };
  };
  /** Tọa độ miệng ống xả (tọa độ cục bộ xe hướng phải) để phát hạt khói chibi tự đối xứng khi lật flipX */
  exhaustTip?: { x: number; y: number };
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
  // ==================== 11 XE THƯỜNG (SPEC PHẦN D) ====================
  {
    id: 'xe-dap',
    nameVi: 'Xe Đạp',
    nameZh: '自行车',
    pinyin: 'zì xíng chē',
    emoji: '🚲',
    controller: 'bike',
    speedKmh: 15,
    accelTierVi: 'Chậm',
    maxSpeed: 240,
    accel: 680,
    friction: 6.5,
    tiltAmount: 0,
    bobAmp: 1.2,
    riderPose: 'ride_bike',
    hideShoes: false,
    defaultColor: '#2EC49E',
    chromaColors: [
      { id: 'mint', name: 'Xanh Bạc Hà', hex: '#2EC49E' },
      { id: 'peach', name: 'Hồng Đào', hex: '#FF7FA0' },
      { id: 'sky', name: 'Xanh Trời', hex: '#3AA6E8' },
      { id: 'gold', name: 'Vàng Mật', hex: '#F5B82E' },
    ],
    seats: 2,
    currency: 'xu',
    price: 6000,
    tier: 'normal',
    raceEligible: true,
    priceLabel: '6.000 Xu · 2 ghế · 15 km/h',
    actionLabel: 'Bấm chuông',
    actionBubble: { zh: '叮铃铃！借过一下！', py: 'Dīng líng líng! Jiè guò yí xià!', vi: 'Kính coong! Cho qua chút nha!' },
    driverSeat: { x: -15.5, y: -34.5, scale: 1.0 },
    passengerSeat: { x: -33.5, y: -29.0, scale: 0.9 },
    petSeat: { x: 28.5, y: -52.5, scale: 0.72 },
    baseHoverY: 0,
    wheelSpec: {
      rear: { x: -29.8, y: -19.5, r: 19.5 },
      front: { x: 31.4, y: -19.5, r: 19.5 },
    },
  },
  {
    id: 'xe-dap-dien',
    nameVi: 'Xe Đạp Điện',
    nameZh: '电动车',
    pinyin: 'diàn dòng chē',
    emoji: '🛴',
    controller: 'bike',
    speedKmh: 28,
    accelTierVi: 'Vừa',
    maxSpeed: 310,
    accel: 940,
    friction: 5.8,
    tiltAmount: 0,
    bobAmp: 1.3,
    riderPose: 'ride_moto',
    hideShoes: false,
    defaultColor: '#3AA6E8',
    chromaColors: [
      { id: 'sky', name: 'Xanh Trời', hex: '#3AA6E8' },
      { id: 'mint', name: 'Bạc Hà', hex: '#2EC49E' },
      { id: 'peach', name: 'Hồng Kem', hex: '#FF85A2' },
      { id: 'cream', name: 'Trắng Sữa', hex: '#FFF4E0' },
    ],
    seats: 2,
    currency: 'xu',
    price: 15000,
    tier: 'normal',
    raceEligible: true,
    priceLabel: '15.000 Xu · 2 ghế · 28 km/h',
    actionLabel: 'Tăng ga êm',
    actionBubble: { zh: '电动车出发啦！', py: 'Diàn dòng chē chū fā la!', vi: 'Xe đạp điện lướt phố êm ru!' },
    driverSeat: { x: -11.5, y: -27.5, scale: 1.0 },
    passengerSeat: { x: -33.5, y: -29.0, scale: 0.9 },
    petSeat: { x: -34.0, y: -42.5, scale: 0.78 },
    baseHoverY: 0,
    wheelSpec: {
      rear: { x: -32.2, y: -14.8, r: 14.8 },
      front: { x: 35.8, y: -14.8, r: 14.8 },
    },
  },
  {
    id: 'xe-may',
    nameVi: 'Xe Máy',
    nameZh: '摩托车',
    pinyin: 'mó tuō chē',
    emoji: '🛵',
    controller: 'bike',
    speedKmh: 50,
    accelTierVi: 'Nhanh',
    maxSpeed: 390,
    accel: 1380,
    friction: 5.0,
    tiltAmount: 0,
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
    currency: 'jade',
    price: 120,
    tier: 'normal',
    raceEligible: true,
    priceLabel: '120 Ngọc · 2 ghế · 50 km/h',
    actionLabel: 'Bốc ga',
    actionBubble: { zh: '出发啦！好快呀！', py: 'Chū fā la! Hǎo kuài ya!', vi: 'Xuất phát nào! Nhanh quá đi!' },
    // Tỉ lệ xe tay ga thu gọn 15% (106px) để nhân vật Chibi ôm trọn xe tự nhiên, 2 bánh bám mặt đất ở góc 0°
    driverSeat: { x: -10.0, y: -27.5, scale: 1.0 },
    passengerSeat: { x: -25.0, y: -32.0, scale: 0.9 },
    petSeat: { x: -24.5, y: -41.5, scale: 0.78 },
    baseHoverY: 0,
    wheelSpec: {
      rear: { x: -31.8, y: -16.9, r: 16.9 },
      front: { x: 36.1, y: -16.9, r: 16.9 },
    },
    exhaustTip: { x: -39.5, y: -14.5 },
  },
  {
    id: 'xe-hoi-nho',
    nameVi: 'Xe Hơi Nhỏ',
    nameZh: '小轿车',
    pinyin: 'xiǎo jiào chē',
    emoji: '🚗',
    controller: 'car',
    speedKmh: 55,
    accelTierVi: 'Vừa',
    maxSpeed: 415,
    accel: 1050,
    friction: 4.6,
    tiltAmount: 0,
    bobAmp: 1.15,
    riderPose: 'sit_car',
    hideShoes: true,
    defaultColor: '#8CE8D2',
    chromaColors: [
      { id: 'mint', name: 'Bạc Hà Kem', hex: '#8CE8D2' },
      { id: 'peach', name: 'Hồng Đào', hex: '#FFB3C6' },
      { id: 'butter', name: 'Vàng Bơ', hex: '#FFE082' },
      { id: 'sky', name: 'Xanh Trời', hex: '#7EC8F2' },
    ],
    seats: 4,
    currency: 'xu',
    price: 40000,
    tier: 'normal',
    raceEligible: true,
    priceLabel: '40.000 Xu · 4 ghế · 55 km/h',
    actionLabel: 'Bấm còi',
    actionBubble: { zh: '小汽车滴答走！', py: 'Xiǎo qì chē dī dā zǒu!', vi: 'Xe hơi nhỏ gọn vi vu dạo phố!' },
    driverSeat: { x: 2.0, y: -16.0, scale: 0.88 },
    passengerSeat: { x: -30.0, y: -16.0, scale: 0.85 },
    petSeat: { x: -30.0, y: -42.0, scale: 0.78 },
    baseHoverY: 0,
    wheelSpec: {
      rear: { x: -41.5, y: -15.8, r: 15.8 },
      front: { x: 41.2, y: -15.8, r: 15.8 },
    },
    exhaustTip: { x: -64.0, y: -16.0 },
  },
  {
    id: 'xe-hoi',
    nameVi: 'Ô Tô Con',
    nameZh: '轿车',
    pinyin: 'jiào chē',
    emoji: '🚘',
    controller: 'car',
    speedKmh: 65,
    accelTierVi: 'Vừa',
    maxSpeed: 450,
    accel: 1150,
    friction: 4.3,
    tiltAmount: 0,
    bobAmp: 1.15,
    riderPose: 'sit_car',
    hideShoes: true,
    defaultColor: '#3AB4F2',
    chromaColors: [
      { id: 'azure', name: 'Xanh Biển', hex: '#3AB4F2' },
      { id: 'yellow', name: 'Vàng Nắng', hex: '#FFD046' },
      { id: 'coral', name: 'Hồng San Hô', hex: '#FF6B88' },
      { id: 'mint', name: 'Xanh Bạc Hà', hex: '#28C7A5' },
    ],
    seats: 4,
    currency: 'jade',
    price: 260,
    tier: 'normal',
    raceEligible: true,
    priceLabel: '260 Ngọc · 4 ghế · 65 km/h',
    actionLabel: 'Bấm còi',
    actionBubble: { zh: '嘀嘀！上车一起兜风吧！', py: 'Dī dī! Shàng chē yì qǐ dōu fēng ba!', vi: 'Bíp bíp! Lên ô tô đi hóng gió nào!' },
    driverSeat: { x: 9.0, y: -17.0, scale: 0.88 },
    passengerSeat: { x: -24.0, y: -17.0, scale: 0.85 },
    petSeat: { x: -25.0, y: -44.0, scale: 0.78 },
    baseHoverY: 0,
    wheelSpec: {
      rear: { x: -45.2, y: -16.8, r: 16.8 },
      front: { x: 46.2, y: -16.8, r: 16.8 },
    },
    exhaustTip: { x: -69.5, y: -13.5 },
  },
  {
    id: 'o-to-mui-tran',
    nameVi: 'Ô Tô Mui Trần',
    nameZh: '敞篷车',
    pinyin: 'chǎng péng chē',
    emoji: '🏎️',
    controller: 'car',
    speedKmh: 70,
    accelTierVi: 'Nhanh',
    maxSpeed: 475,
    accel: 1380,
    friction: 4.1,
    tiltAmount: 0,
    bobAmp: 1.1,
    riderPose: 'sit_car',
    hideShoes: true,
    defaultColor: '#FFD046',
    chromaColors: [
      { id: 'yellow', name: 'Vàng Nắng', hex: '#FFD046' },
      { id: 'crimson', name: 'Đỏ Đam Mê', hex: '#EE3B58' },
      { id: 'mint', name: 'Ngọc Bích', hex: '#19C29F' },
      { id: 'cream', name: 'Trắng Ngọc Trai', hex: '#FFF4E0' },
    ],
    seats: 4,
    currency: 'jade',
    price: 340,
    tier: 'normal',
    raceEligible: true,
    priceLabel: '340 Ngọc · 4 ghế · 70 km/h',
    actionLabel: 'Hóng gió',
    actionBubble: { zh: '敞篷兜风真舒服！', py: 'Chǎng péng dōu fēng zhēn shū fu!', vi: 'Lái xe mui trần hóng gió quá đã!' },
    driverSeat: { x: -1.0, y: -15.0, scale: 0.90 },
    passengerSeat: { x: -26.0, y: -15.0, scale: 0.86 },
    petSeat: { x: -28.0, y: -43.0, scale: 0.80 },
    baseHoverY: 0,
    wheelSpec: {
      rear: { x: -42.5, y: -16.2, r: 16.2 },
      front: { x: 43.2, y: -16.2, r: 16.2 },
    },
    exhaustTip: { x: -68.5, y: -13.5 },
  },
  {
    id: 'xe-ban-tai',
    nameVi: 'Xe Bán Tải',
    nameZh: '皮卡车',
    pinyin: 'pí kǎ chē',
    emoji: '🛻',
    controller: 'car',
    speedKmh: 58,
    accelTierVi: 'Chậm',
    maxSpeed: 425,
    accel: 820,
    friction: 4.8,
    tiltAmount: 0,
    bobAmp: 1.35,
    riderPose: 'sit_car',
    hideShoes: true,
    defaultColor: '#D97706',
    chromaColors: [
      { id: 'amber', name: 'Cam Hoàng Hôn', hex: '#D97706' },
      { id: 'forest', name: 'Xanh Rừng', hex: '#15803D' },
      { id: 'navy', name: 'Xanh Thép', hex: '#2563EB' },
      { id: 'crimson', name: 'Đỏ Đậm', hex: '#DC2626' },
    ],
    seats: 3,
    currency: 'jade',
    price: 380,
    tier: 'normal',
    raceEligible: true,
    priceLabel: '380 Ngọc · 3 ghế · 58 km/h',
    actionLabel: 'Bấm còi lớn',
    actionBubble: { zh: '皮卡载满欢乐！', py: 'Pí kǎ zài mǎn huān lè!', vi: 'Xe bán tải chở đầy đồ và pet lớn!' },
    driverSeat: { x: 14.0, y: -25.0, scale: 0.88 },
    passengerSeat: { x: -34.0, y: -22.0, scale: 0.86 },
    petSeat: { x: -36.0, y: -51.0, scale: 0.86 },
    baseHoverY: 0,
    wheelSpec: {
      rear: { x: -43.0, y: -19.2, r: 19.2 },
      front: { x: 44.5, y: -19.2, r: 19.2 },
    },
    exhaustTip: { x: -73.0, y: -15.5 },
  },
  {
    id: 'suv-gia-dinh',
    nameVi: 'SUV Gia Đình',
    nameZh: '越野车',
    pinyin: 'yuè yě chē',
    emoji: '🚙',
    controller: 'car',
    speedKmh: 62,
    accelTierVi: 'Vừa',
    maxSpeed: 440,
    accel: 1040,
    friction: 4.5,
    tiltAmount: 0.035,
    bobAmp: 1.4,
    riderPose: 'sit_car',
    hideShoes: true,
    defaultColor: '#199E85',
    chromaColors: [
      { id: 'jade', name: 'Xanh Ngọc Bích', hex: '#199E85' },
      { id: 'pearl', name: 'Trắng Ngọc', hex: '#F4F1EA' },
      { id: 'cobalt', name: 'Xanh Đậm', hex: '#2B59C3' },
      { id: 'wine', name: 'Đỏ Rượu', hex: '#B91C1C' },
    ],
    seats: 5,
    currency: 'jade',
    price: 420,
    tier: 'normal',
    raceEligible: true,
    priceLabel: '420 Ngọc · 5 ghế · 62 km/h',
    actionLabel: 'Bật đèn gầm',
    actionBubble: { zh: '全家一起去旅行！', py: 'Quán jiā yì qǐ qù lǚ xíng!', vi: 'SUV 5 chỗ rộng rãi đi chơi cả nhóm!' },
    driverSeat: { x: 14, y: -18, scale: 0.88 },
    passengerSeat: { x: -16, y: -18, scale: 0.86 },
    petSeat: { x: -34, y: -24, scale: 0.8 },
    baseHoverY: 0,
  },
  {
    id: 'xe-co-vintage',
    nameVi: 'Xe Cổ Vintage',
    nameZh: '老爷车',
    pinyin: 'lǎo yé chē',
    emoji: '🚕',
    controller: 'car',
    speedKmh: 45,
    accelTierVi: 'Chậm',
    maxSpeed: 370,
    accel: 780,
    friction: 4.8,
    tiltAmount: 0,
    bobAmp: 1.25,
    riderPose: 'sit_car',
    hideShoes: true,
    defaultColor: '#C93048',
    chromaColors: [
      { id: 'royal', name: 'Đỏ Cổ Điển', hex: '#C93048' },
      { id: 'emerald', name: 'Xanh Lục Bảo', hex: '#166534' },
      { id: 'cream', name: 'Kem Vintage', hex: '#F3DFC1' },
      { id: 'navy', name: 'Xanh Hải Quân', hex: '#1E3A8A' },
    ],
    seats: 4,
    currency: 'jade',
    price: 480,
    tier: 'normal',
    raceEligible: true,
    priceLabel: '480 Ngọc · 4 ghế · 45 km/h',
    actionLabel: 'Còi kèn cổ',
    actionBubble: { zh: '复古风情最优雅！', py: 'Fù gǔ fēng qíng zuì yōu yǎ!', vi: 'Xe cổ Vintage dạo phố cực chất!' },
    driverSeat: { x: -3.0, y: -19.0, scale: 0.88 },
    passengerSeat: { x: -35.0, y: -19.0, scale: 0.85 },
    petSeat: { x: -36.0, y: -47.0, scale: 0.78 },
    baseHoverY: 0,
    wheelSpec: {
      rear: { x: -45.5, y: -16.8, r: 16.8 },
      front: { x: 51.2, y: -16.8, r: 16.8 },
    },
    exhaustTip: { x: -73.0, y: -15.0 },
  },
  {
    id: 'xe-the-thao',
    nameVi: 'Xe Thể Thao',
    nameZh: '跑车',
    pinyin: 'pǎo chē',
    emoji: '🏎️',
    controller: 'car',
    speedKmh: 95,
    accelTierVi: 'Nhanh nhất',
    maxSpeed: 540,
    accel: 1680,
    friction: 3.7,
    tiltAmount: 0,
    bobAmp: 0.95,
    riderPose: 'sit_car',
    hideShoes: true,
    defaultColor: '#1AA3E8',
    chromaColors: [
      { id: 'electric', name: 'Xanh Điện', hex: '#1AA3E8' },
      { id: 'crimson', name: 'Đỏ Thể Thao', hex: '#EE3B58' },
      { id: 'gold', name: 'Vàng Tia Chớp', hex: '#F5B82E' },
      { id: 'obsidian', name: 'Đen Than', hex: '#28314A' },
    ],
    seats: 2,
    currency: 'jade',
    price: 550,
    tier: 'normal',
    raceEligible: true,
    priceLabel: '550 Ngọc · 2 ghế · 95 km/h',
    actionLabel: 'Bật Turbo',
    actionBubble: { zh: '跑车加速冲刺啦！', py: 'Pǎo chē jiā sù chōng cì la!', vi: 'Xe thể thao bứt tốc 95 km/h!' },
    driverSeat: { x: -2.0, y: -11.0, scale: 0.84 },
    passengerSeat: { x: -20.0, y: -11.0, scale: 0.82 },
    petSeat: { x: -21.0, y: -38.0, scale: 0.72 },
    baseHoverY: 0,
    wheelSpec: {
      rear: { x: -45.8, y: -16.5, r: 16.5 },
      front: { x: 45.2, y: -16.5, r: 16.5 },
    },
    exhaustTip: { x: -73.0, y: -13.0 },
  },
  {
    id: 'limousine',
    nameVi: 'Limousine',
    nameZh: '加长轿车',
    pinyin: 'jiā cháng jiào chē',
    emoji: '🚐',
    controller: 'car',
    speedKmh: 60,
    accelTierVi: 'Chậm',
    maxSpeed: 432,
    accel: 760,
    friction: 4.9,
    tiltAmount: 0.025,
    bobAmp: 1.0,
    riderPose: 'sit_car',
    hideShoes: true,
    defaultColor: '#2B2F42',
    chromaColors: [
      { id: 'onyx', name: 'Đen Sang Trọng', hex: '#2B2F42' },
      { id: 'pearl', name: 'Trắng Hoàng Gia', hex: '#FFFBF2' },
      { id: 'gold', name: 'Vàng Champagne', hex: '#D4A84B' },
      { id: 'rose', name: 'Hồng Dạ Tiệc', hex: '#E16C8C' },
    ],
    seats: 6,
    currency: 'jade',
    price: 750,
    tier: 'normal',
    raceEligible: true,
    priceLabel: '750 Ngọc · 6 ghế · 60 km/h',
    actionLabel: 'Mở đèn tiệc',
    actionBubble: { zh: '朋友都上车吧！', py: 'Péng you dōu shàng chē ba!', vi: 'Limousine 6 chỗ chở cả hội bạn thân!' },
    driverSeat: { x: 22, y: -16, scale: 0.86 },
    passengerSeat: { x: -14, y: -16, scale: 0.85 },
    petSeat: { x: -38, y: -22, scale: 0.78 },
    baseHoverY: 0,
  },

  // ==================== 3 XE HUYỀN THOẠI (CHỈ NGỌC NẠP — SPEC PHẦN D) ====================
  {
    id: 'sieu-xe',
    nameVi: 'Siêu Xe',
    nameZh: '超级跑车',
    pinyin: 'chāo jí pǎo chē',
    emoji: '⚡',
    controller: 'car',
    speedKmh: 120,
    accelTierVi: 'Nhanh nhất',
    maxSpeed: 600,
    accel: 1850,
    friction: 3.4,
    tiltAmount: 0,
    bobAmp: 0.85,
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
    currency: 'jade_paid',
    price: 1200,
    tier: 'legendary',
    raceEligible: true,
    priceLabel: '1.200 Ngọc nạp · Huyền Thoại · 120 km/h',
    actionLabel: 'Bật Nitro',
    actionBubble: { zh: '涡轮加速！全速前进！', py: 'Wō lún jiā sù! Quán sù qián jìn!', vi: 'Siêu Xe Huyền Thoại bật Nitro 120 km/h!' },
    driverSeat: { x: -4.0, y: -5.5, scale: 0.76 },
    passengerSeat: { x: -20.0, y: -5.5, scale: 0.74 },
    petSeat: { x: -22.0, y: -30.5, scale: 0.66 },
    baseHoverY: 0,
    wheelSpec: {
      rear: { x: -49.5, y: -16.2, r: 16.2 },
      front: { x: 42.2, y: -16.2, r: 16.2 },
    },
    exhaustTip: { x: -79.5, y: -12.5 },
  },
  {
    id: 'truc-thang',
    nameVi: 'Trực Thăng',
    nameZh: '直升机',
    pinyin: 'zhí shēng jī',
    emoji: '🚁',
    controller: 'fly',
    speedKmh: 150,
    accelTierVi: 'Nhanh',
    maxSpeed: 660,
    accel: 1620,
    friction: 3.6,
    tiltAmount: 0.09,
    bobAmp: 4.5,
    riderPose: 'sit_car',
    hideShoes: true,
    defaultColor: '#2563EB',
    chromaColors: [
      { id: 'sky', name: 'Xanh Bầu Trời', hex: '#2563EB' },
      { id: 'crimson', name: 'Đỏ Cứu Hộ', hex: '#DC2626' },
      { id: 'jade', name: 'Ngọc Bích', hex: '#0D9488' },
      { id: 'gold', name: 'Vàng Hoàng Kim', hex: '#D97706' },
    ],
    seats: 4,
    currency: 'jade_paid',
    price: 2000,
    tier: 'legendary',
    raceEligible: false,
    priceLabel: '2.000 Ngọc nạp · Huyền Thoại · Bay 150 km/h',
    actionLabel: 'Bay lên cao',
    actionBubble: { zh: '直升机起飞巡航！', py: 'Zhí shēng jī qǐ fēi xún háng!', vi: 'Trực Thăng Huyền Thoại cất cánh bay ngang bầu trời!' },
    driverSeat: { x: 14, y: -24, scale: 0.86 },
    passengerSeat: { x: -12, y: -24, scale: 0.84 },
    petSeat: { x: -28, y: -26, scale: 0.76 },
    baseHoverY: 54,
  },
  {
    id: 'ngu-kiem',
    nameVi: 'Phi Kiếm',
    nameZh: '飞剑',
    pinyin: 'fēi jiàn',
    emoji: '⚔️',
    controller: 'fly',
    speedKmh: 180,
    accelTierVi: 'Nhanh nhất',
    maxSpeed: 720,
    accel: 1950,
    friction: 3.4,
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
    seats: 2,
    currency: 'jade_paid',
    price: 2500,
    tier: 'legendary',
    raceEligible: false,
    unlockRankTitle: 'Trạng Nguyên',
    priceLabel: 'Học vị Trạng Nguyên · hoặc 2.500 Ngọc nạp · 180 km/h',
    actionLabel: 'Lướt kiếm quang',
    actionBubble: { zh: '御剑飞行！一起去长安！', py: 'Yù jiàn fēi xíng! Yì qǐ qù Cháng ān!', vi: 'Ngự Phi Kiếm lướt mây 180 km/h!' },
    driverSeat: { x: 2, y: -18, scale: 0.96 },
    passengerSeat: { x: -24, y: -18, scale: 0.92 },
    petSeat: { x: -46, y: -42, scale: 0.82, onCloud: true },
    baseHoverY: 66,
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

/**
 * Bánh xe tay ga vẽ vector chuẩn hình học (tách 2 lớp đồng tâm tại `(0, 0)`, scaleX === scaleY):
 * - Lớp tĩnh (không xoay): lốp cao su tròn tuyệt đối, viền #352832, highlight cong cố định nửa trên.
 * - Lớp xoay (`wheelAngle`): đĩa phanh + vành bạc + 5 chấu đối xứng chính xác mỗi 72° + hoa 5 cánh ở tâm.
 */
export function drawScooterGeometricWheel(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  wheelAngle: number,
): void {
  const rimR = r * 0.68;
  const innerRimR = r * 0.56;
  const discR = r * 0.45;
  const hubR = r * 0.21;

  ctx.save();
  ctx.translate(cx, cy);

  // === LỚP 1 — TĨNH (KHÔNG XOAY): Lốp cao su tròn đều tuyệt đối + highlight cong trên ===
  ctx.fillStyle = '#433846';
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.8, r * 0.125);
  ctx.beginPath();
  ctx.arc(0, 0, r - ctx.lineWidth * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Viền rãnh lốp tối phía trong
  ctx.strokeStyle = '#332836';
  ctx.lineWidth = r * 0.14;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
  ctx.stroke();

  // Vệt highlight cong nhẹ cố định ở nửa trên lốp (hướng sáng trên-trái)
  ctx.strokeStyle = 'rgba(255, 244, 240, 0.24)';
  ctx.lineWidth = Math.max(1.2, r * 0.09);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.86, -Math.PI * 0.78, -Math.PI * 0.24);
  ctx.stroke();

  // === LỚP 2 — XOAY ĐỒNG TÂM THEO `wheelAngle` ===
  ctx.save();
  ctx.rotate(wheelAngle);

  // Lòng mâm tối
  ctx.fillStyle = '#4B4659';
  ctx.beginPath();
  ctx.arc(0, 0, rimR, 0, Math.PI * 2);
  ctx.fill();

  // Đĩa phanh kim loại + 10 lỗ thông gió đối xứng
  ctx.fillStyle = '#8A879C';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.arc(0, 0, discR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#3B3447';
  for (let h = 0; h < 10; h++) {
    const a = (h * Math.PI * 2) / 10;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * discR * 0.77, Math.sin(a) * discR * 0.77, Math.max(0.7, r * 0.045), 0, Math.PI * 2);
    ctx.fill();
  }

  // Vành mâm bạc sáng có viền mảnh
  ctx.strokeStyle = '#E2E8F2';
  ctx.lineWidth = r * 0.13;
  ctx.beginPath();
  ctx.arc(0, 0, (rimR + innerRimR) * 0.5, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(0, 0, rimR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, innerRimR, 0, Math.PI * 2);
  ctx.stroke();

  // 5 chấu mâm đối xứng chính xác mỗi chấu 72° (2 * PI / 5)
  const step = (Math.PI * 2) / 5;
  const baseHalfW = r * 0.095;
  const tipHalfW = r * 0.12;
  for (let i = 0; i < 5; i++) {
    ctx.save();
    ctx.rotate(i * step);
    ctx.fillStyle = '#D3DBE8';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.15;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-baseHalfW, -hubR * 0.75);
    ctx.lineTo(-tipHalfW, -innerRimR + 0.5);
    ctx.lineTo(tipHalfW, -innerRimR + 0.5);
    ctx.lineTo(baseHalfW, -hubR * 0.75);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Vệt sáng cạnh chấu
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-baseHalfW * 0.4, -hubR * 0.95);
    ctx.lineTo(-tipHalfW * 0.45, -innerRimR + 1.8);
    ctx.stroke();
    ctx.restore();
  }

  // Tâm (0, 0): bông hoa 5 cánh nhỏ / cụm 5 ốc trục
  ctx.fillStyle = '#EDF2FA';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.arc(0, 0, hubR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#B8C2D4';
  for (let i = 0; i < 5; i++) {
    const a = i * step - Math.PI / 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * hubR * 0.54, Math.sin(a) * hubR * 0.54, Math.max(0.95, r * 0.068), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = '#5F586E';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1.2, r * 0.08), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore(); // end rotating rim
  ctx.restore(); // end wheel
}

/**
 * Bánh xe đạp cổ điển vẽ vector 2 lớp đồng tâm tại `(0, 0)` (scaleX === scaleY):
 * - Lớp tĩnh: lốp nâu tím đậm + viền thành lốp màu kem ấm + vệt sáng cong trên cố định.
 * - Lớp xoay (`wheelAngle`): vành bạc + 12 nan hoa đối xứng chính xác mỗi 30° + trục bạc ở tâm.
 */
export function drawBicycleGeometricWheel(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  wheelAngle: number,
): void {
  const creamR = r * 0.83;
  const rimR = r * 0.71;
  const hubR = r * 0.14;

  ctx.save();
  ctx.translate(cx, cy);

  // Lớp 1 — Tĩnh: Lốp cao su rỗng lòng (nhìn xuyên qua 12 nan hoa thấy mặt đường!) + thành lốp kem cổ điển
  ctx.strokeStyle = INK;
  ctx.lineWidth = r * 0.28;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#4B3C47';
  ctx.lineWidth = r * 0.19;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.87, 0, Math.PI * 2);
  ctx.stroke();

  // Thành lốp màu kem ấm
  ctx.strokeStyle = '#F7E7C4';
  ctx.lineWidth = r * 0.12;
  ctx.beginPath();
  ctx.arc(0, 0, creamR - r * 0.04, 0, Math.PI * 2);
  ctx.stroke();

  // Highlight cong nhẹ cố định ở nửa trên lốp
  ctx.strokeStyle = 'rgba(255, 252, 240, 0.34)';
  ctx.lineWidth = Math.max(1.1, r * 0.065);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.90, -Math.PI * 0.78, -Math.PI * 0.24);
  ctx.stroke();

  // Khoét lòng trong suốt (nền không tô đặc để thấy đường phố phía sau nan hoa!)
  ctx.save();
  ctx.rotate(wheelAngle);

  // 12 nan hoa đối xứng chính xác mỗi 30° (2 * PI / 12)
  const spokes = 12;
  ctx.strokeStyle = '#3B303D';
  ctx.lineWidth = 1.05;
  for (let i = 0; i < spokes; i++) {
    const a = (i * Math.PI * 2) / spokes;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * hubR, Math.sin(a) * hubR);
    ctx.lineTo(Math.cos(a) * rimR, Math.sin(a) * rimR);
    ctx.stroke();
  }

  // Vành mâm bạc sáng
  ctx.strokeStyle = '#DCE4F2';
  ctx.lineWidth = r * 0.085;
  ctx.beginPath();
  ctx.arc(0, 0, rimR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, rimR + r * 0.045, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, rimR - r * 0.045, 0, Math.PI * 2);
  ctx.stroke();

  // Trục tâm bạc
  ctx.fillStyle = '#E6EDF8';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(0, 0, hubR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
  ctx.restore();
}

/**
 * Bánh xe cổ điển thành kem (Whitewall) + chụp mâm chrome sáng bóng (2 lớp đồng tâm tại `(0, 0)`):
 * - Lớp tĩnh: lốp cao su + dải whitewall kem rộng cổ điển + highlight cong nửa trên cố định.
 * - Lớp xoay (`wheelAngle`): vành trong chrome + 6 đinh tán/khía xoay nhẹ để cảm nhận chuyển động lăn thật!
 */
export function drawVintageWhitewallWheel(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  wheelAngle: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Lớp 1 — Tĩnh: Lốp cao su + viền trắng kem cổ điển
  ctx.fillStyle = '#423645';
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.8, r * 0.12);
  ctx.beginPath();
  ctx.arc(0, 0, r - ctx.lineWidth * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Dải whitewall kem ấm cổ điển
  ctx.fillStyle = '#FFF5DC';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Highlight cong cố định trên lốp
  ctx.strokeStyle = 'rgba(255, 250, 240, 0.28)';
  ctx.lineWidth = Math.max(1.1, r * 0.08);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.86, -Math.PI * 0.78, -Math.PI * 0.24);
  ctx.stroke();

  // Lớp 2 — Xoay đồng tâm theo `wheelAngle`: Vành chrome + 6 ốc trang trí + nắp chụp chrome
  ctx.save();
  ctx.rotate(wheelAngle);
  ctx.fillStyle = '#C6D2E2';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 6 đinh tán chrome quanh nắp chụp quay rõ nhịp lăn
  ctx.fillStyle = '#6B768B';
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.36, Math.sin(a) * r * 0.36, Math.max(1.0, r * 0.06), 0, Math.PI * 2);
    ctx.fill();
  }

  // Nắp chụp dome chrome trung tâm + khe chữ thập nhẹ
  ctx.fillStyle = '#EEF4FC';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#9BA8BE';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-r * 0.14, 0);
  ctx.lineTo(r * 0.14, 0);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

/**
 * Bánh xe thể thao / siêu xe 2 lớp đồng tâm tại `(0, 0)`:
 * - Lớp tĩnh: lốp mỏng thể thao + heo dầu phanh cố định (đỏ cho `xe-the-thao`, vàng gold cho `sieu-xe`).
 * - Lớp xoay (`wheelAngle`): đĩa phanh đục lỗ + mâm 5 chấu thể thao sắc nét + 5 ốc trục.
 */
export function drawSportCaliperWheel(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  wheelAngle: number,
  caliperColor: string,
): void {
  const rimR = r * 0.74;
  const innerRimR = r * 0.63;
  const discR = r * 0.50;
  const hubR = r * 0.20;

  ctx.save();
  ctx.translate(cx, cy);

  // Lớp 1 — Tĩnh: Lốp thể thao viền mỏng + highlight trên
  ctx.fillStyle = '#3B3242';
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.8, r * 0.11);
  ctx.beginPath();
  ctx.arc(0, 0, r - ctx.lineWidth * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 246, 240, 0.26)';
  ctx.lineWidth = Math.max(1.1, r * 0.075);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.87, -Math.PI * 0.78, -Math.PI * 0.24);
  ctx.stroke();

  // Lòng mâm tối
  ctx.fillStyle = '#343044';
  ctx.beginPath();
  ctx.arc(0, 0, rimR, 0, Math.PI * 2);
  ctx.fill();

  // Đĩa phanh kim loại tĩnh + heo dầu phanh (caliper) cố định phía sau mâm!
  ctx.fillStyle = '#8F95A8';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.arc(0, 0, discR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Heo dầu phanh cố định nằm ở góc phải (không xoay theo mâm!)
  ctx.fillStyle = caliperColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(0, 0, discR * 0.96, -0.58, 0.58);
  ctx.arc(0, 0, discR * 0.56, 0.58, -0.58, true);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Lớp 2 — Xoay đồng tâm theo `wheelAngle`: Vành + 5 chấu thể thao + ốc trục
  ctx.save();
  ctx.rotate(wheelAngle);

  ctx.strokeStyle = '#E6ECF7';
  ctx.lineWidth = r * 0.11;
  ctx.beginPath();
  ctx.arc(0, 0, (rimR + innerRimR) * 0.5, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, rimR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, innerRimR, 0, Math.PI * 2);
  ctx.stroke();

  const step = (Math.PI * 2) / 5;
  for (let i = 0; i < 5; i++) {
    ctx.save();
    ctx.rotate(i * step);
    ctx.fillStyle = '#DCE4F2';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-r * 0.08, -hubR * 0.7);
    ctx.lineTo(-r * 0.105, -innerRimR + 0.5);
    ctx.lineTo(r * 0.105, -innerRimR + 0.5);
    ctx.lineTo(r * 0.08, -hubR * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.fillStyle = '#F0F4FC';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(0, 0, hubR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#4B465E';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1.2, r * 0.075), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

/** Kiểm tra xe có lớp bánh xoay tách riêng để tách nhún thân xe (`chassisBob`) khỏi 2 bánh bám mặt đất. */
export function hasSeparateVehicleWheels(id: string): boolean {
  const spec = WORLD_VEHICLE_BY_ID.get(id);
  return Boolean(spec?.wheelSpec && hasVehicleSpriteLoaded(id));
}

/** Vẽ 2 bánh xe trước/sau chuẩn hình học bám cố định trên mặt đất và xoay quanh đúng tâm theo `st.wheelAngle`. */
export function drawWorldVehicleWheels(ctx: CanvasRenderingContext2D, id: string, st: VehicleRenderState): boolean {
  const spec = WORLD_VEHICLE_BY_ID.get(id);
  if (!spec?.wheelSpec || !hasVehicleSpriteLoaded(id)) return false;
  const { rear, front } = spec.wheelSpec;
  if (id === 'xe-dap') {
    drawBicycleGeometricWheel(ctx, rear.x, rear.y, rear.r, st.wheelAngle);
    drawBicycleGeometricWheel(ctx, front.x, front.y, front.r, st.wheelAngle);
  } else if (id === 'xe-co-vintage') {
    drawVintageWhitewallWheel(ctx, rear.x, rear.y, rear.r, st.wheelAngle);
    drawVintageWhitewallWheel(ctx, front.x, front.y, front.r, st.wheelAngle);
  } else if (id === 'xe-the-thao') {
    drawSportCaliperWheel(ctx, rear.x, rear.y, rear.r, st.wheelAngle, '#E53955');
    drawSportCaliperWheel(ctx, front.x, front.y, front.r, st.wheelAngle, '#E53955');
  } else if (id === 'sieu-xe') {
    drawSportCaliperWheel(ctx, rear.x, rear.y, rear.r, st.wheelAngle, '#F5B82E');
    drawSportCaliperWheel(ctx, front.x, front.y, front.r, st.wheelAngle, '#F5B82E');
  } else {
    drawScooterGeometricWheel(ctx, rear.x, rear.y, rear.r, st.wheelAngle);
    drawScooterGeometricWheel(ctx, front.x, front.y, front.r, st.wheelAngle);
  }
  return true;
}

/**
 * Vẽ 3 Contact Shadow (bóng tiếp xúc elip đen mờ alpha 0.28–0.34) lên yên và sàn/giỏ xe
 * để nhân vật và gấu trúc có trọng lượng thật, không bị cảm giác "dán đè".
 */
export function drawVehicleContactShadows(ctx: CanvasRenderingContext2D, id: string): void {
  if (id === 'xe-may') {
    ctx.save();
    // 1) Dưới mông/váy nhân vật chính trên nửa trước yên đen
    ctx.fillStyle = 'rgba(18, 12, 28, 0.34)';
    ctx.beginPath();
    ctx.ellipse(-9.5, -42.5, 11.5, 3.4, 0.06, 0, Math.PI * 2);
    ctx.fill();
    // 2) Dưới đế giày nhân vật trên sàn để chân xe tay ga
    ctx.fillStyle = 'rgba(18, 12, 28, 0.30)';
    ctx.beginPath();
    ctx.ellipse(4.5, -21.8, 8.8, 2.3, 0, 0, Math.PI * 2);
    ctx.fill();
    // 3) Dưới gấu trúc / người ngồi sau trên nửa sau yên đen
    ctx.fillStyle = 'rgba(18, 12, 28, 0.32)';
    ctx.beginPath();
    ctx.ellipse(-25.0, -45.5, 9.2, 2.8, 0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (id === 'xe-dap-dien') {
    ctx.save();
    ctx.fillStyle = 'rgba(18, 12, 28, 0.34)';
    ctx.beginPath();
    ctx.ellipse(-11.5, -43.0, 10.5, 3.0, 0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(18, 12, 28, 0.30)';
    ctx.beginPath();
    ctx.ellipse(-34.0, -42.5, 9.0, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (id === 'xe-dap') {
    ctx.save();
    // 1) Dưới mông/váy nhân vật trên yên da nâu
    ctx.fillStyle = 'rgba(18, 12, 28, 0.34)';
    ctx.beginPath();
    ctx.ellipse(-15.5, -49.5, 10.2, 3.0, 0.04, 0, Math.PI * 2);
    ctx.fill();
    // 2) Dưới gấu trúc trong giỏ mây phía trước
    ctx.fillStyle = 'rgba(18, 12, 28, 0.30)';
    ctx.beginPath();
    ctx.ellipse(28.5, -52.5, 8.2, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/** Chiều rộng hiển thị chuẩn (đơn vị world-vehicle) đồng bộ giữa lớp Back và lớp Front cabin cho từng mẫu xe V4 */
export function getVehicleSpriteTargetW(id: string): number {
  switch (id) {
    case 'xe-dap':
      return 104;
    case 'xe-dap-dien':
      return 104;
    case 'xe-may':
      return 106;
    case 'xe-hoi-nho':
      return 136;
    case 'xe-hoi':
      return 152;
    case 'o-to-mui-tran':
      return 150;
    case 'xe-ban-tai':
      return 160;
    case 'suv-gia-dinh':
      return 156;
    case 'xe-co-vintage':
      return 156;
    case 'xe-the-thao':
      return 156;
    case 'limousine':
      return 192;
    case 'sieu-xe':
      return 162;
    case 'truc-thang':
      return 178;
    case 'ngu-kiem':
      return 142;
    default:
      return 132;
  }
}

/** Vẽ lớp SAU của xe (nằm sau lưng người lái & Pet Bao — nằm trong nhóm nhún cùng thân xe). */
export function drawWorldVehicleBack(ctx: CanvasRenderingContext2D, id: string, st: VehicleRenderState) {
  const spec = WORLD_VEHICLE_BY_ID.get(id);
  const spriteTargetW = getVehicleSpriteTargetW(id);
  // Nếu đã có sprite `.webp` chuẩn ngang 90° trong `public/vehicles/`, ưu tiên vẽ sprite (hỗ trợ Chroma 2 lớp & hue-rotate)
  if (spec && drawVehicleSpriteIfAvailable(ctx, id, st.paintColor, spec.defaultColor, spriteTargetW)) {
    if (st.night) {
      // Luồng đèn pha vàng ấm `#FFB84D` đúng vị trí đèn pha vào ban đêm
      ctx.save();
      const hlMap: Record<string, [number, number]> = {
        'xe-may': [30, -61],
        'xe-dap': [30, -43],
        'xe-dap-dien': [28, -55],
        'xe-hoi-nho': [64, -36],
        'xe-hoi': [70, -34],
        'o-to-mui-tran': [68, -32],
        'xe-ban-tai': [74, -38],
        'xe-co-vintage': [70, -36],
        'xe-the-thao': [70, -28],
        'sieu-xe': [70, -24],
      };
      const [hlX, hlY] = hlMap[id] ?? [42, -26];
      const beam = ctx.createLinearGradient(hlX, hlY, hlX + 135, hlY + 38);
      beam.addColorStop(0, 'rgba(255, 210, 110, 0.52)');
      beam.addColorStop(1, 'rgba(255, 184, 77, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(hlX, hlY - 6);
      ctx.lineTo(hlX + 140, hlY - 14);
      ctx.lineTo(hlX + 140, hlY + 62);
      ctx.lineTo(hlX, hlY + 6);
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

    case 'xe-dap-dien': {
      drawWheel(ctx, -28, -14, 14, st.wheelAngle, '#E6FAF4');
      drawWheel(ctx, 28, -14, 14, st.wheelAngle, '#E6FAF4');
      ctx.fillStyle = st.paintColor;
      rRect(ctx, -34, -36, 48, 18, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#3B2A2E';
      rRect(ctx, -32, -41, 30, 8, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFF7EA';
      rRect(ctx, 18, -46, 18, 14, 4);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'xe-hoi-nho':
    case 'o-to-mui-tran':
    case 'xe-ban-tai':
    case 'suv-gia-dinh':
    case 'xe-co-vintage':
    case 'xe-the-thao':
    case 'limousine': {
      const isLong = id === 'limousine';
      const isTall = id === 'suv-gia-dinh' || id === 'xe-ban-tai' || id === 'xe-co-vintage';
      const halfW = isLong ? 74 : id === 'xe-hoi-nho' ? 48 : 58;
      ctx.fillStyle = '#2B2536';
      rRect(ctx, -halfW + 6, -16, halfW * 2 - 12, 10, 4);
      ctx.fill();
      ctx.fillStyle = '#FFF1DC';
      rRect(ctx, -halfW + 18, -36, 22, 18, 6);
      ctx.fill();
      ctx.stroke();
      rRect(ctx, 6, -36, 22, 18, 6);
      ctx.fill();
      ctx.stroke();
      if (id !== 'o-to-mui-tran' && id !== 'xe-ban-tai') {
        ctx.fillStyle = st.paintColor;
        rRect(ctx, -halfW + 14, isTall ? -56 : -50, halfW * 1.35, isTall ? 26 : 20, 10);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(218, 244, 255, 0.72)';
        rRect(ctx, -halfW + 22, isTall ? -51 : -45, halfW * 1.15, isTall ? 18 : 14, 6);
        ctx.fill();
        ctx.stroke();
      } else if (id === 'xe-ban-tai') {
        ctx.fillStyle = st.paintColor;
        rRect(ctx, -6, -54, 44, 24, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(218, 244, 255, 0.75)';
        rRect(ctx, 2, -49, 28, 16, 5);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'truc-thang': {
      ctx.fillStyle = st.paintColor;
      ctx.beginPath();
      ctx.moveTo(-20, -32);
      ctx.lineTo(-74, -40);
      ctx.lineTo(-78, -54);
      ctx.lineTo(-66, -54);
      ctx.lineTo(-60, -40);
      ctx.lineTo(-20, -24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#DCEEFF';
      rRect(ctx, -28, -56, 68, 34, 16);
      ctx.fill();
      ctx.stroke();
      const rotorW = 66 + Math.sin(st.time * 42) * 18;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(4, -56);
      ctx.lineTo(4, -68);
      ctx.moveTo(4 - rotorW, -68);
      ctx.lineTo(4 + rotorW, -68);
      ctx.stroke();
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

/** Vẽ lớp TRƯỚC của xe (che gọn thân dưới người lái & Pet Bao bằng cửa xe/kính cabin). */
export function drawWorldVehicleFront(ctx: CanvasRenderingContext2D, id: string, st: VehicleRenderState) {
  // Nếu xe đã có sprite V4, vẽ lớp overlay cabin trước (`-front-mask` + `-front`) nếu có rồi return (không vẽ mảng Canvas cũ)
  if (hasVehicleSpriteLoaded(id)) {
    drawVehicleFrontOverlayIfAvailable(ctx, id, st.paintColor, getVehicleSpriteTargetW(id));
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

    case 'xe-dap-dien': {
      ctx.fillStyle = st.paintColor;
      rRect(ctx, 12, -42, 16, 28, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFE066';
      ctx.beginPath();
      ctx.arc(30, -36, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'xe-hoi-nho':
    case 'o-to-mui-tran':
    case 'xe-ban-tai':
    case 'suv-gia-dinh':
    case 'xe-co-vintage':
    case 'xe-the-thao':
    case 'limousine': {
      const isLong = id === 'limousine';
      const isSport = id === 'xe-the-thao';
      const halfW = isLong ? 74 : id === 'xe-hoi-nho' ? 48 : 58;
      const bodyH = isSport ? 22 : 28;
      ctx.fillStyle = st.paintColor;
      rRect(ctx, -halfW, -bodyH - 12, halfW * 2, bodyH, isSport ? 10 : 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      rRect(ctx, -halfW + 10, -bodyH - 7, halfW * 2 - 20, 6, 3);
      ctx.fill();
      if (id === 'o-to-mui-tran' || isSport) {
        ctx.strokeStyle = '#9BE3FF';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(22, -bodyH - 12);
        ctx.lineTo(10, -bodyH - 28);
        ctx.stroke();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
      }
      ctx.fillStyle = st.night ? '#FFF59D' : '#FFE066';
      ctx.beginPath();
      ctx.ellipse(halfW - 4, -bodyH + 2, 5.5, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FF4D6D';
      ctx.beginPath();
      ctx.ellipse(-halfW + 4, -bodyH + 2, 4.5, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const wheelX = halfW - 18;
      drawWheel(ctx, -wheelX, -14, 15, st.wheelAngle, '#FFF4D6');
      drawWheel(ctx, wheelX, -14, 15, st.wheelAngle, '#FFF4D6');
      break;
    }

    case 'truc-thang': {
      ctx.fillStyle = st.paintColor;
      rRect(ctx, -32, -34, 76, 22, 11);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD046';
      rRect(ctx, -26, -26, 62, 6, 3);
      ctx.fill();
      ctx.strokeStyle = '#352832';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-16, -12);
      ctx.lineTo(-16, -3);
      ctx.moveTo(24, -12);
      ctx.lineTo(24, -3);
      ctx.moveTo(-28, -3);
      ctx.lineTo(38, -3);
      ctx.stroke();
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
