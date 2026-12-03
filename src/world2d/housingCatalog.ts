/**
 * PHẦN C — NHÀ RIÊNG & NỘI THẤT (theo YUBAO-WORLD-TONG-HOP.md, nguồn chuẩn duy nhất).
 * - Bỏ cả 8 mẫu nhà cũ, chốt 10 loại nhà mới (4 Xu · 4 Ngọc · 2 sự kiện LIMITED Giáng Sinh / Tết).
 * - Giá 10 nhà là GIÁ CHỐT (KHÔNG nhân hệ số mục 7).
 * - Mỗi nhà có Phiếu Hạ Tầng rõ ràng: số tầng, phòng từng loại, điểm nước (máy giặt),
 *   số máy lạnh tối đa (0–4), phòng tắm riêng (bồn tắm), bếp riêng, phòng khách lớn (TV lớn),
 *   góc rộng (bể cá lớn), phòng/không gian đàn piano.
 * - Nội thất phụ thuộc hạ tầng nhà: nhà thiếu hạ tầng -> làm mờ + nêu rõ lý do, không cho mua nhầm.
 * - 3 lớp bề mặt riêng cho từng phòng: Giấy dán tường · Gạch sàn · Trần (kèm đèn trần).
 */

import { generatePinyin } from './pinyinEngine';

export type HouseStyleId =
  | 'leu_tranh_nho'
  | 'nha_go_ven_ho'
  | 'nha_pho_2_tang'
  | 'biet_thu_vuon'
  | 'can_ho_cao_cap'
  | 'penthouse_ho_tay'
  | 'biet_thu_bien'
  | 'lau_dai_ngoc'
  | 'nha_banh_gung'
  | 'lau_den_long';

export type RoomKind =
  | 'common'
  | 'living'
  | 'bedroom'
  | 'kitchen'
  | 'bathroom'
  | 'study'
  | 'music'
  | 'yard';

export type SurfaceLayer = 'wallpaper' | 'floor' | 'ceiling';

export type ThemeId =
  | 'go_am'
  | 'hien_dai_trang'
  | 'co_dien_trung_hoa'
  | 'bien_xanh'
  | 'tet_do_vang'
  | 'hoc_duong'
  | 'keo_ngot';

export type FurnitureCategory =
  | 'bedroom'
  | 'living'
  | 'kitchen'
  | 'bathroom'
  | 'appliance'
  | 'decor';

export type FurnitureRequirement =
  | 'water_hookup'
  | 'ac_slot'
  | 'bathroom'
  | 'separate_kitchen'
  | 'large_living'
  | 'piano_space'
  | 'aquarium_space';

export type FurnitureInteraction =
  | 'wardrobe'
  | 'mirror'
  | 'sleep'
  | 'aquarium'
  | 'piano'
  | 'study'
  | 'pet_bed';

export interface RoomDef {
  id: string;
  floor: number;
  kind: RoomKind;
  nameVi: string;
  cols: number;
  rows: number;
}

export interface HouseInfrastructure {
  floors: 1 | 2 | 3;
  roomCount: number;
  maxAc: number;
  hasWaterHookup: boolean;
  hasBathroom: boolean;
  hasStandingShowerOnly?: boolean;
  hasSeparateKitchen: boolean;
  hasLargeLiving: boolean;
  hasPianoSpace: boolean;
  hasAquariumSpace: boolean;
  hasYardOrBalcony: boolean;
  hasMiniPool?: boolean;
  hasStudyRoom?: boolean;
  hasMusicRoom?: boolean;
  summaryVi: string;
}

export interface DefaultFurniturePlacement {
  roomId: string;
  itemId: string;
  col: number;
  row: number;
  rot: 0 | 1 | 2 | 3;
}

export interface WorldHouseSpec {
  id: HouseStyleId;
  order: number;
  nameVi: string;
  nameZh: string;
  pinyin: string;
  emoji: string;
  currency: 'xu' | 'jade';
  price: number;
  limited?: boolean;
  eventLabelVi?: string;
  tag: string;
  descVi: string;
  themeId: ThemeId;
  baseScore: number;
  /** Bảng màu kiến trúc mặt tiền 2D */
  roofMain: string;
  roofDark: string;
  wallColor: string;
  timberColor: string;
  accentColor: string;
  interiorWall: string;
  interiorFloorTop: string;
  interiorFloorBot: string;
  infra: HouseInfrastructure;
  rooms: RoomDef[];
  defaultFurniture: DefaultFurniturePlacement[];
}

export interface SurfacePackSpec {
  id: string;
  themeId: ThemeId;
  nameVi: string;
  nameZh: string;
  pinyin: string;
  priceXu: number;
  limited?: boolean;
  eventLabelVi?: string;
  score: number;
  /** Màu & họa tiết cho 3 lớp: Giấy dán tường · Gạch sàn · Trần */
  wallpaperTop: string;
  wallpaperBot: string;
  wallpaperPattern: 'stripes' | 'wood' | 'grid' | 'clouds' | 'waves' | 'lantern' | 'candy';
  floorMain: string;
  floorAlt: string;
  floorPattern: 'planks' | 'tiles' | 'checker' | 'stone' | 'sand' | 'tatami' | 'pastel';
  ceilingMain: string;
  ceilingTrim: string;
  lampColor: string;
  lampStyle: 'oil' | 'pendant' | 'chandelier' | 'lantern' | 'modern' | 'shell' | 'candy';
}

export interface FurnitureCatalogItem {
  id: string;
  nameVi: string;
  nameZh: string;
  pinyin: string;
  category: FurnitureCategory;
  themeId: ThemeId;
  allowedRooms: RoomKind[];
  widthCells: number;
  heightCells: number;
  currency: 'xu' | 'jade';
  price: number;
  limited?: boolean;
  eventLabelVi?: string;
  score: number;
  requirement?: FurnitureRequirement;
  interaction?: FurnitureInteraction;
  descVi: string;
  primaryColor: string;
  accentColor: string;
  spriteKind:
    | 'bed_single'
    | 'bed_double'
    | 'bed_princess'
    | 'bed_bunk'
    | 'wardrobe'
    | 'mirror'
    | 'study_desk'
    | 'night_lamp'
    | 'oil_lamp'
    | 'wood_table'
    | 'wood_cabinet'
    | 'wood_stove'
    | 'sofa'
    | 'coffee_table'
    | 'tv_small'
    | 'tv_large'
    | 'ac_unit'
    | 'washer'
    | 'dryer'
    | 'bathtub_ceramic'
    | 'bathtub_wood'
    | 'stove_double'
    | 'range_hood'
    | 'fridge'
    | 'dining_set'
    | 'piano_grand'
    | 'piano_electric'
    | 'aquarium'
    | 'bookshelf'
    | 'rug'
    | 'plant'
    | 'lantern_decor'
    | 'xmas_tree'
    | 'pet_bed';
}

export const ROOM_KIND_LABELS: Record<RoomKind, string> = {
  common: 'Phòng chung',
  living: 'Phòng khách',
  bedroom: 'Phòng ngủ',
  kitchen: 'Phòng bếp',
  bathroom: 'Phòng tắm',
  study: 'Thư phòng',
  music: 'Phòng nhạc',
  yard: 'Sân vườn / Ban công',
};

export const THEME_LABELS: Record<ThemeId, { nameVi: string; badgeVi: string; color: string }> = {
  go_am: { nameVi: 'Gỗ Ấm', badgeVi: 'Bộ sưu tập Gỗ Ấm', color: '#B4693B' },
  hien_dai_trang: { nameVi: 'Hiện Đại Trắng', badgeVi: 'Bộ sưu tập Hiện Đại', color: '#3B82F6' },
  co_dien_trung_hoa: { nameVi: 'Cổ Điển Trung Hoa', badgeVi: 'Bộ sưu tập Cổ Điển', color: '#C5314E' },
  bien_xanh: { nameVi: 'Biển Xanh', badgeVi: 'Bộ sưu tập Biển Xanh', color: '#0EA5E9' },
  tet_do_vang: { nameVi: 'Tết Đỏ Vàng', badgeVi: 'Bộ sưu tập Tết', color: '#DC2626' },
  hoc_duong: { nameVi: 'Học Đường', badgeVi: 'Bộ sưu tập Học Đường', color: '#15B89A' },
  keo_ngot: { nameVi: 'Kẹo Ngọt', badgeVi: 'Bộ sưu tập Kẹo Ngọt', color: '#EC4899' },
};

/** 7 bộ bề mặt 3 lớp (Giấy dán tường · Gạch sàn · Trần), giá 500–8.000 Xu/bộ cho 1 phòng. */
export const SURFACE_PACKS: SurfacePackSpec[] = [
  {
    id: 'surf_go_am',
    themeId: 'go_am',
    nameVi: 'Bộ Bề Mặt Gỗ Ấm',
    nameZh: '暖木风套组',
    pinyin: 'nuǎnmùfēng tàozǔ',
    priceXu: 500,
    score: 25,
    wallpaperTop: '#FFF6E8',
    wallpaperBot: '#F2DFC4',
    wallpaperPattern: 'wood',
    floorMain: '#D8B184',
    floorAlt: '#C69A6B',
    floorPattern: 'planks',
    ceilingMain: '#F7E7CE',
    ceilingTrim: '#8E5A38',
    lampColor: '#FFD670',
    lampStyle: 'pendant',
  },
  {
    id: 'surf_hoc_duong',
    themeId: 'hoc_duong',
    nameVi: 'Bộ Bề Mặt Học Đường',
    nameZh: '学院风套组',
    pinyin: 'xuéyuànfēng tàozǔ',
    priceXu: 1200,
    score: 35,
    wallpaperTop: '#F0FAF5',
    wallpaperBot: '#D9EFE6',
    wallpaperPattern: 'grid',
    floorMain: '#D7C4A3',
    floorAlt: '#C7B18E',
    floorPattern: 'planks',
    ceilingMain: '#EBF8F2',
    ceilingTrim: '#1F8E78',
    lampColor: '#FFF0A8',
    lampStyle: 'modern',
  },
  {
    id: 'surf_hien_dai_trang',
    themeId: 'hien_dai_trang',
    nameVi: 'Bộ Bề Mặt Hiện Đại Trắng',
    nameZh: '现代简约白',
    pinyin: 'xiàndài jiǎnyuē bái',
    priceXu: 2000,
    score: 45,
    wallpaperTop: '#F8FAFC',
    wallpaperBot: '#E6EEF6',
    wallpaperPattern: 'stripes',
    floorMain: '#E2E8F0',
    floorAlt: '#CBD5E1',
    floorPattern: 'tiles',
    ceilingMain: '#FFFFFF',
    ceilingTrim: '#475569',
    lampColor: '#E0F2FE',
    lampStyle: 'modern',
  },
  {
    id: 'surf_keo_ngot',
    themeId: 'keo_ngot',
    nameVi: 'Bộ Bề Mặt Kẹo Ngọt',
    nameZh: '糖果甜心套组',
    pinyin: 'tángguǒ tiánxīn tàozǔ',
    priceXu: 2800,
    score: 55,
    wallpaperTop: '#FFF1F6',
    wallpaperBot: '#FFD9E8',
    wallpaperPattern: 'candy',
    floorMain: '#FCE7F3',
    floorAlt: '#FBCFE8',
    floorPattern: 'pastel',
    ceilingMain: '#FFF5F9',
    ceilingTrim: '#EC4899',
    lampColor: '#FFE4F0',
    lampStyle: 'candy',
  },
  {
    id: 'surf_bien_xanh',
    themeId: 'bien_xanh',
    nameVi: 'Bộ Bề Mặt Biển Xanh',
    nameZh: '蔚蓝海风套组',
    pinyin: 'wèilán hǎifēng tàozǔ',
    priceXu: 4200,
    score: 65,
    wallpaperTop: '#ECFAFF',
    wallpaperBot: '#CBEFFF',
    wallpaperPattern: 'waves',
    floorMain: '#F2E5C6',
    floorAlt: '#E2D0A8',
    floorPattern: 'sand',
    ceilingMain: '#E0F7FF',
    ceilingTrim: '#0284C7',
    lampColor: '#BAE6FD',
    lampStyle: 'shell',
  },
  {
    id: 'surf_co_dien_trung_hoa',
    themeId: 'co_dien_trung_hoa',
    nameVi: 'Bộ Bề Mặt Cổ Điển Trung Hoa',
    nameZh: '中式古典套组',
    pinyin: 'Zhōngshì gǔdiǎn tàozǔ',
    priceXu: 6000,
    score: 80,
    wallpaperTop: '#FCF5E5',
    wallpaperBot: '#EEDBB9',
    wallpaperPattern: 'clouds',
    floorMain: '#C79663',
    floorAlt: '#B07F4E',
    floorPattern: 'tatami',
    ceilingMain: '#F9EED7',
    ceilingTrim: '#9E2A2B',
    lampColor: '#FDE047',
    lampStyle: 'lantern',
  },
  {
    id: 'surf_tet_do_vang',
    themeId: 'tet_do_vang',
    nameVi: 'Bộ Bề Mặt Tết Đỏ Vàng',
    nameZh: '新春红金套组',
    pinyin: 'xīnchūn hóngjīn tàozǔ',
    priceXu: 8000,
    limited: true,
    eventLabelVi: 'Sự kiện Tết',
    score: 100,
    wallpaperTop: '#FFF2EB',
    wallpaperBot: '#FAD3C5',
    wallpaperPattern: 'lantern',
    floorMain: '#D69E6B',
    floorAlt: '#BF8452',
    floorPattern: 'checker',
    ceilingMain: '#FDE8DF',
    ceilingTrim: '#C93048',
    lampColor: '#FFD046',
    lampStyle: 'lantern',
  },
];

export const SURFACE_PACK_BY_ID = new Map(SURFACE_PACKS.map((s) => [s.id, s]));

// Chuẩn hóa 100% Pinyin từng âm tiết bằng pinyinEngine cho Surface Packs
for (const sp of SURFACE_PACKS) {
  sp.pinyin = generatePinyin(sp.nameZh);
}

/**
 * 10 LOẠI NHÀ MỚI (CHỐT 100% THEO PHẦN C MỤC 1 — BỎ 8 MẪU CŨ).
 * 4 nhà Xu (6k / 18k / 45k / 90k) · 4 nhà Ngọc (240 / 450 / 650 / 900) · 2 nhà LIMITED (380 / 380).
 */
export const WORLD_HOUSES: WorldHouseSpec[] = [
  {
    id: 'leu_tranh_nho',
    order: 1,
    nameVi: 'Lều Tranh Nhỏ',
    nameZh: '小草房',
    pinyin: 'xiǎocǎofáng',
    emoji: '🏠',
    currency: 'xu',
    price: 6000,
    tag: 'Nhà Xu · Khởi đầu',
    descVi: 'Căn lều tranh 1 tầng mộc mạc ấm cúng bên Hồ Tây, vừa đủ giường đơn, bàn gỗ và đèn dầu.',
    themeId: 'go_am',
    baseScore: 50,
    roofMain: '#D4A55D',
    roofDark: '#9E7334',
    wallColor: '#FBF1DF',
    timberColor: '#7C5134',
    accentColor: '#C5873B',
    interiorWall: '#FBF3E4',
    interiorFloorTop: '#D4B489',
    interiorFloorBot: '#BC986C',
    infra: {
      floors: 1,
      roomCount: 1,
      maxAc: 0,
      hasWaterHookup: false,
      hasBathroom: false,
      hasSeparateKitchen: false,
      hasLargeLiving: false,
      hasPianoSpace: false,
      hasAquariumSpace: false,
      hasYardOrBalcony: false,
      summaryVi: '1 tầng · 1 phòng chung · Không máy lạnh · Không máy giặt · Không bồn tắm',
    },
    rooms: [
      { id: 'common', floor: 1, kind: 'common', nameVi: 'Phòng chung', cols: 8, rows: 5 },
    ],
    defaultFurniture: [
      { roomId: 'common', itemId: 'bed_single_wood', col: 1, row: 1, rot: 0 },
      { roomId: 'common', itemId: 'table_wood_basic', col: 4, row: 1, rot: 0 },
      { roomId: 'common', itemId: 'lamp_oil_warm', col: 6, row: 1, rot: 0 },
    ],
  },
  {
    id: 'nha_go_ven_ho',
    order: 2,
    nameVi: 'Nhà Gỗ Ven Hồ',
    nameZh: '湖边木屋',
    pinyin: 'húbiān mùwū',
    emoji: '🏡',
    currency: 'xu',
    price: 18000,
    tag: 'Nhà Xu · 2 Phòng',
    descVi: 'Nhà gỗ thông ven Hồ Tây 1 tầng gồm phòng khách + phòng ngủ riêng, hỗ trợ 1 máy lạnh và tắm đứng.',
    themeId: 'go_am',
    baseScore: 120,
    roofMain: '#B5633A',
    roofDark: '#824222',
    wallColor: '#F7E7CF',
    timberColor: '#6D4329',
    accentColor: '#15B89A',
    interiorWall: '#FAF0E1',
    interiorFloorTop: '#D8B48A',
    interiorFloorBot: '#C0986D',
    infra: {
      floors: 1,
      roomCount: 2,
      maxAc: 1,
      hasWaterHookup: false,
      hasBathroom: false,
      hasStandingShowerOnly: true,
      hasSeparateKitchen: false,
      hasLargeLiving: true,
      hasPianoSpace: false,
      hasAquariumSpace: false,
      hasYardOrBalcony: false,
      summaryVi: '1 tầng · Khách + Ngủ · Máy lạnh ×1 · Không máy giặt · Tắm đứng',
    },
    rooms: [
      { id: 'living', floor: 1, kind: 'living', nameVi: 'Phòng khách', cols: 9, rows: 5 },
      { id: 'bedroom', floor: 1, kind: 'bedroom', nameVi: 'Phòng ngủ', cols: 8, rows: 5 },
    ],
    defaultFurniture: [
      { roomId: 'living', itemId: 'table_wood_basic', col: 2, row: 2, rot: 0 },
      { roomId: 'living', itemId: 'stove_wood_cozy', col: 6, row: 0, rot: 0 },
      { roomId: 'bedroom', itemId: 'bed_single_wood', col: 1, row: 1, rot: 0 },
      { roomId: 'bedroom', itemId: 'wardrobe_small_wood', col: 5, row: 0, rot: 0 },
      { roomId: 'bedroom', itemId: 'lamp_oil_warm', col: 3, row: 0, rot: 0 },
    ],
  },
  {
    id: 'nha_pho_2_tang',
    order: 3,
    nameVi: 'Nhà Phố 2 Tầng',
    nameZh: '两层小楼',
    pinyin: 'liǎngcéng xiǎolóu',
    emoji: '🏘️',
    currency: 'xu',
    price: 45000,
    tag: 'Nhà Xu · 2 Tầng',
    descVi: 'Nhà phố 2 tầng đầy đủ 4 phòng riêng (khách, ngủ, bếp, tắm), có điểm nước cho máy giặt và bồn tắm.',
    themeId: 'hoc_duong',
    baseScore: 260,
    roofMain: '#3D6B8E',
    roofDark: '#264863',
    wallColor: '#FFFDF7',
    timberColor: '#5C4A42',
    accentColor: '#2B8CC4',
    interiorWall: '#F7FBF8',
    interiorFloorTop: '#DFC7A7',
    interiorFloorBot: '#C9AE8C',
    infra: {
      floors: 2,
      roomCount: 4,
      maxAc: 2,
      hasWaterHookup: true,
      hasBathroom: true,
      hasSeparateKitchen: true,
      hasLargeLiving: true,
      hasPianoSpace: false,
      hasAquariumSpace: false,
      hasYardOrBalcony: false,
      summaryVi: '2 tầng · Khách + Ngủ + Bếp + Tắm · Máy lạnh ×2 · Máy giặt ✓ · Bồn tắm ✓',
    },
    rooms: [
      { id: 'living', floor: 1, kind: 'living', nameVi: 'Phòng khách (T1)', cols: 10, rows: 5 },
      { id: 'kitchen', floor: 1, kind: 'kitchen', nameVi: 'Phòng bếp (T1)', cols: 8, rows: 5 },
      { id: 'bedroom', floor: 2, kind: 'bedroom', nameVi: 'Phòng ngủ (T2)', cols: 9, rows: 5 },
      { id: 'bathroom', floor: 2, kind: 'bathroom', nameVi: 'Phòng tắm (T2)', cols: 7, rows: 5 },
    ],
    defaultFurniture: [
      { roomId: 'living', itemId: 'sofa_warm_fabric', col: 2, row: 1, rot: 0 },
      { roomId: 'living', itemId: 'tv_small_desk', col: 6, row: 0, rot: 0 },
      { roomId: 'kitchen', itemId: 'table_wood_basic', col: 3, row: 2, rot: 0 },
      { roomId: 'bedroom', itemId: 'bed_double_cozy', col: 1, row: 1, rot: 0 },
      { roomId: 'bedroom', itemId: 'wardrobe_small_wood', col: 6, row: 0, rot: 0 },
    ],
  },
  {
    id: 'biet_thu_vuon',
    order: 4,
    nameVi: 'Biệt Thự Vườn',
    nameZh: '花园别墅',
    pinyin: 'huāyuán biéshù',
    emoji: '🌳',
    currency: 'xu',
    price: 90000,
    tag: 'Nhà Xu Cao Nhất · 5 Phòng',
    descVi: 'Biệt thự 2 tầng kèm sân vườn xanh mát, hỗ trợ 3 máy lạnh, máy giặt, bồn tắm và bể cá lớn trưng cá từ Sổ Cá!',
    themeId: 'co_dien_trung_hoa',
    baseScore: 480,
    roofMain: '#1E8E75',
    roofDark: '#126351',
    wallColor: '#FFFBF2',
    timberColor: '#7A4C32',
    accentColor: '#15B89A',
    interiorWall: '#FCF7EC',
    interiorFloorTop: '#D9B890',
    interiorFloorBot: '#C09C70',
    infra: {
      floors: 2,
      roomCount: 5,
      maxAc: 3,
      hasWaterHookup: true,
      hasBathroom: true,
      hasSeparateKitchen: true,
      hasLargeLiving: true,
      hasPianoSpace: false,
      hasAquariumSpace: true,
      hasYardOrBalcony: true,
      summaryVi: '2 tầng + Sân vườn · 5 phòng · Máy lạnh ×3 · Máy giặt ✓ · Bồn tắm ✓ · Bể cá lớn ✓',
    },
    rooms: [
      { id: 'living', floor: 1, kind: 'living', nameVi: 'Phòng khách (T1)', cols: 10, rows: 6 },
      { id: 'kitchen', floor: 1, kind: 'kitchen', nameVi: 'Phòng bếp (T1)', cols: 8, rows: 5 },
      { id: 'yard', floor: 1, kind: 'yard', nameVi: 'Sân vườn (T1)', cols: 10, rows: 5 },
      { id: 'bedroom', floor: 2, kind: 'bedroom', nameVi: 'Phòng ngủ (T2)', cols: 10, rows: 5 },
      { id: 'bathroom', floor: 2, kind: 'bathroom', nameVi: 'Phòng tắm (T2)', cols: 8, rows: 5 },
    ],
    defaultFurniture: [
      { roomId: 'living', itemId: 'sofa_warm_fabric', col: 1, row: 1, rot: 0 },
      { roomId: 'living', itemId: 'tv_small_desk', col: 6, row: 0, rot: 0 },
      { roomId: 'living', itemId: 'plant_jade_pot', col: 8, row: 0, rot: 0 },
      { roomId: 'kitchen', itemId: 'dining_set_wood', col: 2, row: 2, rot: 0 },
      { roomId: 'bedroom', itemId: 'bed_double_cozy', col: 1, row: 1, rot: 0 },
      { roomId: 'bedroom', itemId: 'wardrobe_classic', col: 5, row: 0, rot: 0 },
      { roomId: 'bedroom', itemId: 'mirror_vanity', col: 8, row: 0, rot: 0 },
      { roomId: 'bathroom', itemId: 'bathtub_ceramic', col: 2, row: 1, rot: 0 },
    ],
  },
  {
    id: 'can_ho_cao_cap',
    order: 5,
    nameVi: 'Căn Hộ Cao Cấp',
    nameZh: '高级公寓',
    pinyin: 'gāojí gōngyù',
    emoji: '🏢',
    currency: 'jade',
    price: 240,
    tag: 'Nhà Ngọc · 3 Phòng',
    descVi: 'Căn hộ hiện đại 1 tầng siêu rộng gồm khách, ngủ và bếp hiện đại; trang bị sẵn nội thất khách + ngủ hoàn chỉnh.',
    themeId: 'hien_dai_trang',
    baseScore: 520,
    roofMain: '#475569',
    roofDark: '#293548',
    wallColor: '#F5F8FC',
    timberColor: '#3B4863',
    accentColor: '#3B82F6',
    interiorWall: '#F5F8FC',
    interiorFloorTop: '#DFE6F0',
    interiorFloorBot: '#CBD5E1',
    infra: {
      floors: 1,
      roomCount: 3,
      maxAc: 2,
      hasWaterHookup: true,
      hasBathroom: false,
      hasStandingShowerOnly: true,
      hasSeparateKitchen: true,
      hasLargeLiving: true,
      hasPianoSpace: false,
      hasAquariumSpace: false,
      hasYardOrBalcony: false,
      summaryVi: '1 tầng rộng · 3 phòng · Máy lạnh ×2 · Máy giặt ✓ · Bếp hiện đại ✓',
    },
    rooms: [
      { id: 'living', floor: 1, kind: 'living', nameVi: 'Phòng khách', cols: 10, rows: 6 },
      { id: 'bedroom', floor: 1, kind: 'bedroom', nameVi: 'Phòng ngủ', cols: 9, rows: 5 },
      { id: 'kitchen', floor: 1, kind: 'kitchen', nameVi: 'Bếp hiện đại', cols: 8, rows: 5 },
    ],
    defaultFurniture: [
      { roomId: 'living', itemId: 'sofa_modern_white', col: 1, row: 1, rot: 0 },
      { roomId: 'living', itemId: 'coffee_table_glass', col: 2, row: 3, rot: 0 },
      { roomId: 'living', itemId: 'tv_small_desk', col: 6, row: 0, rot: 0 },
      { roomId: 'bedroom', itemId: 'bed_double_cozy', col: 1, row: 1, rot: 0 },
      { roomId: 'bedroom', itemId: 'wardrobe_classic', col: 5, row: 0, rot: 0 },
      { roomId: 'bedroom', itemId: 'desk_study_oak', col: 7, row: 1, rot: 0 },
      { roomId: 'kitchen', itemId: 'fridge_silver', col: 1, row: 0, rot: 0 },
    ],
  },
  {
    id: 'penthouse_ho_tay',
    order: 6,
    nameVi: 'Penthouse Hồ Tây',
    nameZh: '湖景顶层',
    pinyin: 'hújǐng dǐngcéng',
    emoji: '🏙️',
    currency: 'jade',
    price: 450,
    tag: 'Nhà Ngọc · View Hồ',
    descVi: 'Penthouse 2 tầng ngắm toàn cảnh Hồ Tây với 4 phòng sang trọng, hỗ trợ 3 máy lạnh, bồn tắm và TV treo tường 65 inch.',
    themeId: 'hien_dai_trang',
    baseScore: 760,
    roofMain: '#2E3C5C',
    roofDark: '#1B253B',
    wallColor: '#EEF5FC',
    timberColor: '#2B3A55',
    accentColor: '#0EA5E9',
    interiorWall: '#F2F7FD',
    interiorFloorTop: '#DAE4F2',
    interiorFloorBot: '#C0CFE3',
    infra: {
      floors: 2,
      roomCount: 4,
      maxAc: 3,
      hasWaterHookup: true,
      hasBathroom: true,
      hasSeparateKitchen: true,
      hasLargeLiving: true,
      hasPianoSpace: false,
      hasAquariumSpace: false,
      hasYardOrBalcony: true,
      summaryVi: '2 tầng · View hồ · 4 phòng · Máy lạnh ×3 · Máy giặt ✓ · Bồn tắm ✓ · TV lớn ✓',
    },
    rooms: [
      { id: 'living', floor: 1, kind: 'living', nameVi: 'Phòng khách View Hồ (T1)', cols: 11, rows: 6 },
      { id: 'kitchen', floor: 1, kind: 'kitchen', nameVi: 'Bếp Penthouse (T1)', cols: 9, rows: 5 },
      { id: 'bedroom', floor: 2, kind: 'bedroom', nameVi: 'Phòng ngủ Master (T2)', cols: 10, rows: 6 },
      { id: 'bathroom', floor: 2, kind: 'bathroom', nameVi: 'Phòng tắm kính (T2)', cols: 8, rows: 5 },
    ],
    defaultFurniture: [
      { roomId: 'living', itemId: 'sofa_modern_white', col: 1, row: 1, rot: 0 },
      { roomId: 'living', itemId: 'coffee_table_glass', col: 2, row: 3, rot: 0 },
      { roomId: 'living', itemId: 'tv_wall_65', col: 6, row: 0, rot: 0 },
      { roomId: 'kitchen', itemId: 'fridge_silver', col: 1, row: 0, rot: 0 },
      { roomId: 'kitchen', itemId: 'stove_double_induct', col: 4, row: 0, rot: 0 },
      { roomId: 'bedroom', itemId: 'bed_double_cozy', col: 1, row: 1, rot: 0 },
      { roomId: 'bedroom', itemId: 'wardrobe_classic', col: 5, row: 0, rot: 0 },
      { roomId: 'bedroom', itemId: 'mirror_vanity', col: 8, row: 0, rot: 0 },
      { roomId: 'bathroom', itemId: 'bathtub_ceramic', col: 2, row: 1, rot: 0 },
    ],
  },
  {
    id: 'biet_thu_bien',
    order: 7,
    nameVi: 'Biệt Thự Biển',
    nameZh: '海边别墅',
    pinyin: 'hǎibiān biéshù',
    emoji: '🏖️',
    currency: 'jade',
    price: 650,
    tag: 'Nhà Ngọc · Hồ Bơi Mini',
    descVi: 'Biệt thự ven biển 2 tầng có ban công ngắm sóng, hồ bơi mini, hỗ trợ đầy đủ đàn piano và bể cá lớn.',
    themeId: 'bien_xanh',
    baseScore: 1050,
    roofMain: '#0284C7',
    roofDark: '#0369A1',
    wallColor: '#F6FCFF',
    timberColor: '#1E5B7A',
    accentColor: '#38BDF8',
    interiorWall: '#EFFAFF',
    interiorFloorTop: '#EFE3C6',
    interiorFloorBot: '#DCCAA4',
    infra: {
      floors: 2,
      roomCount: 5,
      maxAc: 4,
      hasWaterHookup: true,
      hasBathroom: true,
      hasSeparateKitchen: true,
      hasLargeLiving: true,
      hasPianoSpace: true,
      hasAquariumSpace: true,
      hasYardOrBalcony: true,
      hasMiniPool: true,
      summaryVi: '2 tầng + Ban công · 5 phòng · Đầy đủ + Hồ bơi mini · Đàn piano ✓ · Bể cá lớn ✓',
    },
    rooms: [
      { id: 'living', floor: 1, kind: 'living', nameVi: 'Phòng khách Biển (T1)', cols: 11, rows: 6 },
      { id: 'kitchen', floor: 1, kind: 'kitchen', nameVi: 'Bếp Hải Đảo (T1)', cols: 9, rows: 5 },
      { id: 'yard', floor: 1, kind: 'yard', nameVi: 'Ban công & Hồ bơi (T1)', cols: 11, rows: 5 },
      { id: 'bedroom', floor: 2, kind: 'bedroom', nameVi: 'Phòng ngủ Biển Xanh (T2)', cols: 10, rows: 6 },
      { id: 'bathroom', floor: 2, kind: 'bathroom', nameVi: 'Phòng tắm Spa (T2)', cols: 8, rows: 5 },
    ],
    defaultFurniture: [
      { roomId: 'living', itemId: 'sofa_modern_white', col: 1, row: 1, rot: 0 },
      { roomId: 'living', itemId: 'tv_wall_65', col: 6, row: 0, rot: 0 },
      { roomId: 'living', itemId: 'aquarium_large_2m', col: 6, row: 3, rot: 0 },
      { roomId: 'kitchen', itemId: 'fridge_silver', col: 1, row: 0, rot: 0 },
      { roomId: 'kitchen', itemId: 'stove_double_induct', col: 4, row: 0, rot: 0 },
      { roomId: 'bedroom', itemId: 'bed_princess_cloud', col: 1, row: 1, rot: 0 },
      { roomId: 'bedroom', itemId: 'wardrobe_classic', col: 5, row: 0, rot: 0 },
      { roomId: 'bedroom', itemId: 'mirror_vanity', col: 8, row: 0, rot: 0 },
      { roomId: 'bathroom', itemId: 'bathtub_wood_spa', col: 2, row: 1, rot: 0 },
    ],
  },
  {
    id: 'lau_dai_ngoc',
    order: 8,
    nameVi: 'Lâu Đài Ngọc',
    nameZh: '玉宝城堡',
    pinyin: 'yùbǎo chéngbǎo',
    emoji: '🏰',
    currency: 'jade',
    price: 900,
    tag: 'Siêu To · 3 Tầng · 7 Phòng',
    descVi: 'Lâu đài 3 tầng lộng lẫy bậc nhất Yubao World với 7 phòng đầy đủ hạ tầng, có Thư phòng và Phòng nhạc riêng.',
    themeId: 'co_dien_trung_hoa',
    baseScore: 1500,
    roofMain: '#6D54C7',
    roofDark: '#473391',
    wallColor: '#FAF5FF',
    timberColor: '#6C56B5',
    accentColor: '#FFD046',
    interiorWall: '#F7F2FF',
    interiorFloorTop: '#DDD4F2',
    interiorFloorBot: '#C4B6E6',
    infra: {
      floors: 3,
      roomCount: 7,
      maxAc: 4,
      hasWaterHookup: true,
      hasBathroom: true,
      hasSeparateKitchen: true,
      hasLargeLiving: true,
      hasPianoSpace: true,
      hasAquariumSpace: true,
      hasYardOrBalcony: true,
      hasMiniPool: true,
      hasStudyRoom: true,
      hasMusicRoom: true,
      summaryVi: '3 tầng · 7 phòng · Đầy đủ mọi hạ tầng · Thư phòng + Phòng nhạc riêng',
    },
    rooms: [
      { id: 'living', floor: 1, kind: 'living', nameVi: 'Đại sảnh Khách (T1)', cols: 12, rows: 6 },
      { id: 'kitchen', floor: 1, kind: 'kitchen', nameVi: 'Bếp Hoàng Gia (T1)', cols: 9, rows: 5 },
      { id: 'yard', floor: 1, kind: 'yard', nameVi: 'Vườn Thượng Uyển (T1)', cols: 11, rows: 5 },
      { id: 'bedroom', floor: 2, kind: 'bedroom', nameVi: 'Phòng ngủ Hoàng Gia (T2)', cols: 11, rows: 6 },
      { id: 'bathroom', floor: 2, kind: 'bathroom', nameVi: 'Phòng tắm Ngọc (T2)', cols: 8, rows: 5 },
      { id: 'study', floor: 3, kind: 'study', nameVi: 'Thư phòng Học Giả (T3)', cols: 10, rows: 5 },
      { id: 'music', floor: 3, kind: 'music', nameVi: 'Phòng Nhạc Cung Đình (T3)', cols: 10, rows: 5 },
    ],
    defaultFurniture: [
      { roomId: 'living', itemId: 'sofa_royal_jade', col: 1, row: 1, rot: 0 },
      { roomId: 'living', itemId: 'tv_wall_65', col: 6, row: 0, rot: 0 },
      { roomId: 'living', itemId: 'aquarium_large_2m', col: 7, row: 3, rot: 0 },
      { roomId: 'kitchen', itemId: 'fridge_silver', col: 1, row: 0, rot: 0 },
      { roomId: 'kitchen', itemId: 'stove_double_induct', col: 4, row: 0, rot: 0 },
      { roomId: 'kitchen', itemId: 'dining_set_wood', col: 3, row: 2, rot: 0 },
      { roomId: 'bedroom', itemId: 'bed_princess_cloud', col: 1, row: 1, rot: 0 },
      { roomId: 'bedroom', itemId: 'wardrobe_classic', col: 5, row: 0, rot: 0 },
      { roomId: 'bedroom', itemId: 'mirror_vanity', col: 8, row: 0, rot: 0 },
      { roomId: 'bathroom', itemId: 'bathtub_wood_spa', col: 2, row: 1, rot: 0 },
      { roomId: 'study', itemId: 'desk_study_oak', col: 2, row: 1, rot: 0 },
      { roomId: 'study', itemId: 'bookshelf_scholar', col: 6, row: 0, rot: 0 },
      { roomId: 'music', itemId: 'piano_grand_concert', col: 3, row: 1, rot: 0 },
    ],
  },
  {
    id: 'nha_banh_gung',
    order: 9,
    nameVi: 'Nhà Bánh Gừng',
    nameZh: '姜饼屋',
    pinyin: 'jiāngbǐngwū',
    emoji: '🍪',
    currency: 'jade',
    price: 380,
    limited: true,
    eventLabelVi: 'LIMITED · Giáng Sinh',
    tag: 'LIMITED · Giáng Sinh',
    descVi: 'Ngôi nhà bánh gừng phủ kem trắng và kẹo gậy ngọt ngào, chỉ mở bán trong mùa lễ hội Giáng Sinh.',
    themeId: 'keo_ngot',
    baseScore: 700,
    roofMain: '#D96B43',
    roofDark: '#A14626',
    wallColor: '#E5A978',
    timberColor: '#FFFFFF',
    accentColor: '#EE5270',
    interiorWall: '#FFF3F7',
    interiorFloorTop: '#F3D1B8',
    interiorFloorBot: '#DFAF8E',
    infra: {
      floors: 1,
      roomCount: 2,
      maxAc: 1,
      hasWaterHookup: false,
      hasBathroom: false,
      hasSeparateKitchen: false,
      hasLargeLiving: true,
      hasPianoSpace: false,
      hasAquariumSpace: false,
      hasYardOrBalcony: false,
      summaryVi: '1 tầng · 2 phòng · LIMITED Giáng Sinh · Máy lạnh ×1 · TV lớn ✓',
    },
    rooms: [
      { id: 'living', floor: 1, kind: 'living', nameVi: 'Phòng khách Kẹo Ngọt', cols: 9, rows: 5 },
      { id: 'bedroom', floor: 1, kind: 'bedroom', nameVi: 'Phòng ngủ Bánh Gừng', cols: 8, rows: 5 },
    ],
    defaultFurniture: [
      { roomId: 'living', itemId: 'sofa_warm_fabric', col: 1, row: 1, rot: 0 },
      { roomId: 'living', itemId: 'xmas_tree_glow', col: 6, row: 1, rot: 0 },
      { roomId: 'bedroom', itemId: 'bed_princess_cloud', col: 1, row: 1, rot: 0 },
      { roomId: 'bedroom', itemId: 'wardrobe_small_wood', col: 5, row: 0, rot: 0 },
    ],
  },
  {
    id: 'lau_den_long',
    order: 10,
    nameVi: 'Lầu Đèn Lồng',
    nameZh: '灯笼楼',
    pinyin: 'dēnglónglóu',
    emoji: '🏮',
    currency: 'jade',
    price: 380,
    limited: true,
    eventLabelVi: 'LIMITED · Tết',
    tag: 'LIMITED · Tết',
    descVi: 'Lầu 2 tầng son đỏ treo đèn lồng vàng rực rỡ không khí đoàn viên, chỉ mở bán trong mùa sự kiện Tết.',
    themeId: 'tet_do_vang',
    baseScore: 740,
    roofMain: '#C93048',
    roofDark: '#8F1C30',
    wallColor: '#FFF5E8',
    timberColor: '#9E263B',
    accentColor: '#F5B82E',
    interiorWall: '#FFF3E4',
    interiorFloorTop: '#D9A773',
    interiorFloorBot: '#BE8750',
    infra: {
      floors: 2,
      roomCount: 3,
      maxAc: 2,
      hasWaterHookup: true,
      hasBathroom: false,
      hasSeparateKitchen: true,
      hasLargeLiving: true,
      hasPianoSpace: false,
      hasAquariumSpace: false,
      hasYardOrBalcony: true,
      summaryVi: '2 tầng · 3 phòng · LIMITED Tết · Máy lạnh ×2 · Máy giặt ✓ · Bếp riêng ✓',
    },
    rooms: [
      { id: 'living', floor: 1, kind: 'living', nameVi: 'Sảnh Đèn Lồng (T1)', cols: 10, rows: 5 },
      { id: 'kitchen', floor: 1, kind: 'kitchen', nameVi: 'Bếp Đoàn Viên (T1)', cols: 8, rows: 5 },
      { id: 'bedroom', floor: 2, kind: 'bedroom', nameVi: 'Lầu Ngủ Hoa Mai (T2)', cols: 9, rows: 5 },
    ],
    defaultFurniture: [
      { roomId: 'living', itemId: 'sofa_royal_jade', col: 1, row: 1, rot: 0 },
      { roomId: 'living', itemId: 'lantern_stand_tet', col: 7, row: 0, rot: 0 },
      { roomId: 'kitchen', itemId: 'dining_set_wood', col: 2, row: 2, rot: 0 },
      { roomId: 'bedroom', itemId: 'bed_double_cozy', col: 1, row: 1, rot: 0 },
      { roomId: 'bedroom', itemId: 'wardrobe_classic', col: 5, row: 0, rot: 0 },
    ],
  },
];

export const WORLD_HOUSE_BY_ID = new Map<HouseStyleId, WorldHouseSpec>(
  WORLD_HOUSES.map((h) => [h.id, h]),
);

// Chuẩn hóa 100% Pinyin từng âm tiết bằng pinyinEngine cho 10 Nhà mới
for (const h of WORLD_HOUSES) {
  h.pinyin = generatePinyin(h.nameZh);
}

export const LIMITED_HOUSE_IDS: HouseStyleId[] = WORLD_HOUSES
  .filter((h) => h.limited)
  .map((h) => h.id);

/** Chuyển êm mọi mã nhà cũ (8 mẫu đã bỏ) về Lều Tranh Nhỏ để tài khoản cũ không lỗi. */
export function normalizeHouseId(raw?: string | null): HouseStyleId {
  if (raw && WORLD_HOUSE_BY_ID.has(raw as HouseStyleId)) {
    return raw as HouseStyleId;
  }
  return 'leu_tranh_nho';
}

/**
 * DANH MỤC NỘI THẤT (Tiệm Nội Thất riêng trên phố).
 * Mỗi món đều có Hán tự + Pinyin + điều kiện hạ tầng nhà rõ ràng theo Phần C mục 3.
 */
export const FURNITURE_CATALOG: FurnitureCatalogItem[] = [
  // ===== PHÒNG NGỦ (Giường · Tủ quần áo mở thẳng Tủ Đồ · Bàn học · Đèn ngủ · Gương soi) =====
  {
    id: 'bed_single_wood',
    nameVi: 'Giường Đơn Gỗ Ấm',
    nameZh: '单人木床',
    pinyin: 'dānrén mùchuáng',
    category: 'bedroom',
    themeId: 'go_am',
    allowedRooms: ['common', 'bedroom'],
    widthCells: 2,
    heightCells: 3,
    currency: 'xu',
    price: 800,
    score: 20,
    interaction: 'sleep',
    descVi: 'Giường đơn gỗ thông êm ái. Chạm để nằm nghỉ hồi trạng thái nhân vật.',
    primaryColor: '#A97149',
    accentColor: '#FFE5B4',
    spriteKind: 'bed_single',
  },
  {
    id: 'bed_double_cozy',
    nameVi: 'Giường Đôi Êm Ái',
    nameZh: '双人床',
    pinyin: 'shuāngrénchuáng',
    category: 'bedroom',
    themeId: 'hien_dai_trang',
    allowedRooms: ['common', 'bedroom'],
    widthCells: 3,
    heightCells: 3,
    currency: 'xu',
    price: 2200,
    score: 40,
    interaction: 'sleep',
    descVi: 'Giường đôi nệm dày 2 gối ôm cực êm. Chạm để nghỉ ngơi.',
    primaryColor: '#7C5846',
    accentColor: '#93C5FD',
    spriteKind: 'bed_double',
  },
  {
    id: 'bed_princess_cloud',
    nameVi: 'Giường Công Chúa Mây Hồng',
    nameZh: '公主床',
    pinyin: 'gōngzhǔchuáng',
    category: 'bedroom',
    themeId: 'keo_ngot',
    allowedRooms: ['common', 'bedroom'],
    widthCells: 3,
    heightCells: 3,
    currency: 'xu',
    price: 4200,
    score: 65,
    interaction: 'sleep',
    descVi: 'Giường công chúa rèm voan hồng ngọt ngào. Chạm để nghỉ ngơi.',
    primaryColor: '#F472B6',
    accentColor: '#FCE7F3',
    spriteKind: 'bed_princess',
  },
  {
    id: 'bed_bunk_kids',
    nameVi: 'Giường Tầng Trẻ Em',
    nameZh: '双层床',
    pinyin: 'shuāngcéngchuáng',
    category: 'bedroom',
    themeId: 'hoc_duong',
    allowedRooms: ['common', 'bedroom'],
    widthCells: 2,
    heightCells: 3,
    currency: 'xu',
    price: 2600,
    score: 48,
    interaction: 'sleep',
    descVi: 'Giường tầng tiết kiệm diện tích, phù hợp phòng ngủ mọi nhà.',
    primaryColor: '#15B89A',
    accentColor: '#FEF3C7',
    spriteKind: 'bed_bunk',
  },
  {
    id: 'wardrobe_small_wood',
    nameVi: 'Tủ Quần Áo Gỗ Nhỏ',
    nameZh: '小衣柜',
    pinyin: 'xiǎo yīguì',
    category: 'bedroom',
    themeId: 'go_am',
    allowedRooms: ['common', 'bedroom'],
    widthCells: 2,
    heightCells: 1,
    currency: 'xu',
    price: 1200,
    score: 28,
    interaction: 'wardrobe',
    descVi: 'Tủ gỗ 2 cánh gọn gàng. Chạm vào để mở thẳng Tủ Đồ trang phục của nhân vật!',
    primaryColor: '#9A633C',
    accentColor: '#F5D0A9',
    spriteKind: 'wardrobe',
  },
  {
    id: 'wardrobe_classic',
    nameVi: 'Tủ Quần Áo Sang Trọng',
    nameZh: '大衣柜',
    pinyin: 'dà yīguì',
    category: 'bedroom',
    themeId: 'hien_dai_trang',
    allowedRooms: ['common', 'bedroom'],
    widthCells: 2,
    heightCells: 1,
    currency: 'xu',
    price: 3200,
    score: 52,
    interaction: 'wardrobe',
    descVi: 'Tủ quần áo lớn viền vàng tinh tế. Chạm để mở thẳng Tủ Đồ nhân vật!',
    primaryColor: '#F1F5F9',
    accentColor: '#F5B82E',
    spriteKind: 'wardrobe',
  },
  {
    id: 'mirror_vanity',
    nameVi: 'Gương Soi Toàn Thân',
    nameZh: '穿衣镜',
    pinyin: 'chuānyījìng',
    category: 'bedroom',
    themeId: 'keo_ngot',
    allowedRooms: ['common', 'bedroom', 'bathroom'],
    widthCells: 1,
    heightCells: 1,
    currency: 'xu',
    price: 1500,
    score: 32,
    interaction: 'mirror',
    descVi: 'Gương soi khung vàng sáng bóng. Chạm vào để mở đổi tóc, mắt & gương mặt!',
    primaryColor: '#F5B82E',
    accentColor: '#DFF6FF',
    spriteKind: 'mirror',
  },
  {
    id: 'desk_study_oak',
    nameVi: 'Bàn Học Hán Tự',
    nameZh: '书桌',
    pinyin: 'shūzhuō',
    category: 'bedroom',
    themeId: 'hoc_duong',
    allowedRooms: ['common', 'bedroom', 'study'],
    widthCells: 2,
    heightCells: 1,
    currency: 'xu',
    price: 1600,
    score: 35,
    interaction: 'study',
    descVi: 'Bàn học gỗ sồi kèm giá sách mini. Chạm vào để ôn nhanh thẻ từ!',
    primaryColor: '#B57B4C',
    accentColor: '#15B89A',
    spriteKind: 'study_desk',
  },
  {
    id: 'lamp_night_moon',
    nameVi: 'Đèn Ngủ Ánh Trăng',
    nameZh: '床头灯',
    pinyin: 'chuángtóudēng',
    category: 'bedroom',
    themeId: 'hien_dai_trang',
    allowedRooms: ['common', 'bedroom', 'living'],
    widthCells: 1,
    heightCells: 1,
    currency: 'xu',
    price: 750,
    score: 18,
    descVi: 'Đèn ngủ tỏa ánh sáng vàng dịu ấm áp đầu giường.',
    primaryColor: '#FDE68A',
    accentColor: '#94A3B8',
    spriteKind: 'night_lamp',
  },
  {
    id: 'lamp_oil_warm',
    nameVi: 'Đèn Dầu Cổ Mộc',
    nameZh: '煤油灯',
    pinyin: 'méiyóudēng',
    category: 'decor',
    themeId: 'go_am',
    allowedRooms: ['common', 'living', 'bedroom', 'study'],
    widthCells: 1,
    heightCells: 1,
    currency: 'xu',
    price: 450,
    score: 14,
    descVi: 'Chiếc đèn dầu ấm áp mộc mạc, rất hợp với Lều Tranh và Nhà Gỗ.',
    primaryColor: '#D97706',
    accentColor: '#FEF08A',
    spriteKind: 'oil_lamp',
  },

  // ===== PHÒNG KHÁCH & ĐỒ GỖ CHUNG =====
  {
    id: 'table_wood_basic',
    nameVi: 'Bàn Gỗ Mộc',
    nameZh: '木桌',
    pinyin: 'mùzhuō',
    category: 'living',
    themeId: 'go_am',
    allowedRooms: ['common', 'living', 'kitchen', 'study', 'yard'],
    widthCells: 2,
    heightCells: 1,
    currency: 'xu',
    price: 700,
    score: 18,
    descVi: 'Bàn gỗ nguyên tấm chắc chắn, kê phòng khách hay bếp đều hợp.',
    primaryColor: '#A66C41',
    accentColor: '#D7A87B',
    spriteKind: 'wood_table',
  },
  {
    id: 'sofa_warm_fabric',
    nameVi: 'Sofa Vải Ấm Áp',
    nameZh: '布艺沙发',
    pinyin: 'bùyì shāfā',
    category: 'living',
    themeId: 'go_am',
    allowedRooms: ['common', 'living', 'music'],
    widthCells: 3,
    heightCells: 1,
    currency: 'xu',
    price: 2400,
    score: 42,
    descVi: 'Ghế sofa 3 chỗ bọc vải mềm kèm gối ôm vàng rực rỡ.',
    primaryColor: '#2EA88D',
    accentColor: '#FFD046',
    spriteKind: 'sofa',
  },
  {
    id: 'sofa_modern_white',
    nameVi: 'Sofa Da Kem Hiện Đại',
    nameZh: '现代沙发',
    pinyin: 'xiàndài shāfā',
    category: 'living',
    themeId: 'hien_dai_trang',
    allowedRooms: ['living', 'study', 'music'],
    widthCells: 3,
    heightCells: 1,
    currency: 'xu',
    price: 3800,
    score: 60,
    descVi: 'Sofa da kem phong cách tối giản cho căn hộ và penthouse.',
    primaryColor: '#F8FAFC',
    accentColor: '#60A5FA',
    spriteKind: 'sofa',
  },
  {
    id: 'sofa_royal_jade',
    nameVi: 'Trường Kỷ Gỗ Hương',
    nameZh: '红木沙发',
    pinyin: 'hóngmù shāfā',
    category: 'living',
    themeId: 'co_dien_trung_hoa',
    allowedRooms: ['living', 'study', 'music'],
    widthCells: 3,
    heightCells: 1,
    currency: 'xu',
    price: 5500,
    score: 78,
    descVi: 'Trường kỷ gỗ hương chạm trổ tinh xảo đệm gấm đỏ vàng.',
    primaryColor: '#8B2635',
    accentColor: '#F5B82E',
    spriteKind: 'sofa',
  },
  {
    id: 'coffee_table_glass',
    nameVi: 'Bàn Trà Kính Hiện Đại',
    nameZh: '玻璃茶几',
    pinyin: 'bōli chájī',
    category: 'living',
    themeId: 'hien_dai_trang',
    allowedRooms: ['common', 'living', 'yard'],
    widthCells: 2,
    heightCells: 1,
    currency: 'xu',
    price: 1400,
    score: 30,
    descVi: 'Bàn trà mặt kính cường lực kèm bình hoa nhỏ.',
    primaryColor: '#BAE6FD',
    accentColor: '#64748B',
    spriteKind: 'coffee_table',
  },
  {
    id: 'tv_small_desk',
    nameVi: 'TV Để Bàn Nhỏ',
    nameZh: '小电视',
    pinyin: 'xiǎo diànshì',
    category: 'living',
    themeId: 'hoc_duong',
    allowedRooms: ['common', 'living', 'bedroom'],
    widthCells: 2,
    heightCells: 1,
    currency: 'xu',
    price: 1800,
    score: 34,
    descVi: 'TV nhỏ gọn đặt trên kệ gỗ, hợp cho mọi loại nhà.',
    primaryColor: '#334155',
    accentColor: '#38BDF8',
    spriteKind: 'tv_small',
  },
  {
    id: 'tv_wall_65',
    nameVi: 'TV Treo Tường 65" & Dàn Loa',
    nameZh: '大屏电视',
    pinyin: 'dàpíng diànshì',
    category: 'appliance',
    themeId: 'hien_dai_trang',
    allowedRooms: ['living'],
    widthCells: 3,
    heightCells: 1,
    currency: 'xu',
    price: 6800,
    score: 85,
    requirement: 'large_living',
    descVi: 'TV màn hình lớn 65 inch kèm loa thanh — cần phòng khách của nhà từ 2 phòng trở lên.',
    primaryColor: '#1E293B',
    accentColor: '#60A5FA',
    spriteKind: 'tv_large',
  },
  {
    id: 'bookshelf_scholar',
    nameVi: 'Tủ Sách Học Giả',
    nameZh: '书架',
    pinyin: 'shūjià',
    category: 'living',
    themeId: 'hoc_duong',
    allowedRooms: ['common', 'living', 'bedroom', 'study'],
    widthCells: 2,
    heightCells: 1,
    currency: 'xu',
    price: 2100,
    score: 40,
    descVi: 'Kệ gỗ 4 tầng xếp đầy sách tiếng Trung và tranh cuộn.',
    primaryColor: '#8B5A3C',
    accentColor: '#EE5270',
    spriteKind: 'bookshelf',
  },

  // ===== ĐIỆN MÁY PHỤ THUỘC HẠ TẦNG (MÁY LẠNH · MÁY GIẶT · BẾP · BỒN TẮM) =====
  {
    id: 'ac_bedroom_mint',
    nameVi: 'Máy Lạnh Phòng Ngủ',
    nameZh: '卧室空调',
    pinyin: 'wòshì kōngtiáo',
    category: 'appliance',
    themeId: 'hien_dai_trang',
    allowedRooms: ['living', 'bedroom', 'study', 'music'],
    widthCells: 2,
    heightCells: 1,
    currency: 'xu',
    price: 3600,
    score: 55,
    requirement: 'ac_slot',
    descVi: 'Máy lạnh Inverter êm dịu — tổng số máy trong nhà không vượt quá trần hạ tầng nhà.',
    primaryColor: '#F8FAFC',
    accentColor: '#38BDF8',
    spriteKind: 'ac_unit',
  },
  {
    id: 'ac_living_pro',
    nameVi: 'Máy Lạnh Phòng Khách Cao Cấp',
    nameZh: '客厅空调',
    pinyin: 'kètīng kōngtiáo',
    category: 'appliance',
    themeId: 'bien_xanh',
    allowedRooms: ['living', 'study', 'music'],
    widthCells: 2,
    heightCells: 1,
    currency: 'xu',
    price: 5200,
    score: 70,
    requirement: 'ac_slot',
    descVi: 'Máy lạnh công suất lớn làm mát tức thì cho phòng khách rộng.',
    primaryColor: '#E0F2FE',
    accentColor: '#0284C7',
    spriteKind: 'ac_unit',
  },
  {
    id: 'washer_front_load',
    nameVi: 'Máy Giặt Cửa Trước',
    nameZh: '洗衣机',
    pinyin: 'xǐyījī',
    category: 'appliance',
    themeId: 'hien_dai_trang',
    allowedRooms: ['bathroom', 'kitchen', 'yard'],
    widthCells: 1,
    heightCells: 1,
    currency: 'xu',
    price: 4800,
    score: 65,
    requirement: 'water_hookup',
    descVi: 'Máy giặt cửa trước tự động — cần nhà có điểm nước (từ Nhà Phố 2 Tầng / Căn Hộ Cao Cấp trở lên).',
    primaryColor: '#F1F5F9',
    accentColor: '#3B82F6',
    spriteKind: 'washer',
  },
  {
    id: 'dryer_smart',
    nameVi: 'Máy Sấy Quần Áo',
    nameZh: '烘干机',
    pinyin: 'hōnggānjī',
    category: 'appliance',
    themeId: 'hien_dai_trang',
    allowedRooms: ['bathroom', 'kitchen', 'yard'],
    widthCells: 1,
    heightCells: 1,
    currency: 'xu',
    price: 4500,
    score: 62,
    requirement: 'water_hookup',
    descVi: 'Máy sấy thơm mềm quần áo — yêu cầu nhà có điểm nước/giặt.',
    primaryColor: '#E2E8F0',
    accentColor: '#F59E0B',
    spriteKind: 'dryer',
  },

  // ===== PHÒNG TẮM =====
  {
    id: 'bathtub_ceramic',
    nameVi: 'Bồn Tắm Sứ Trắng',
    nameZh: '陶瓷浴缸',
    pinyin: 'táocí yùgāng',
    category: 'bathroom',
    themeId: 'hien_dai_trang',
    allowedRooms: ['bathroom'],
    widthCells: 2,
    heightCells: 2,
    currency: 'xu',
    price: 5400,
    score: 72,
    requirement: 'bathroom',
    descVi: 'Bồn tắm sứ trắng sáng bóng — yêu cầu nhà có phòng tắm riêng.',
    primaryColor: '#FFFFFF',
    accentColor: '#38BDF8',
    spriteKind: 'bathtub_ceramic',
  },
  {
    id: 'bathtub_wood_spa',
    nameVi: 'Bồn Gỗ Ngâm Thư Giãn',
    nameZh: '木质泡澡桶',
    pinyin: 'mùzhì pàozǎotǒng',
    category: 'bathroom',
    themeId: 'co_dien_trung_hoa',
    allowedRooms: ['bathroom'],
    widthCells: 2,
    heightCells: 2,
    currency: 'xu',
    price: 7200,
    score: 90,
    requirement: 'bathroom',
    descVi: 'Bồn gỗ tuyết tùng ngâm nước nóng phong cách cổ điển — cần nhà có phòng tắm riêng.',
    primaryColor: '#B57B4C',
    accentColor: '#7DD3FC',
    spriteKind: 'bathtub_wood',
  },

  // ===== PHÒNG BẾP =====
  {
    id: 'stove_wood_cozy',
    nameVi: 'Bếp Củi Nhỏ Ấm Cúng',
    nameZh: '小木灶',
    pinyin: 'xiǎo mùzào',
    category: 'kitchen',
    themeId: 'go_am',
    allowedRooms: ['common', 'living', 'kitchen'],
    widthCells: 2,
    heightCells: 1,
    currency: 'xu',
    price: 1100,
    score: 25,
    descVi: 'Bếp nhỏ xinh cho Lều Tranh hoặc Nhà Gỗ Ven Hồ.',
    primaryColor: '#9A633C',
    accentColor: '#F97316',
    spriteKind: 'wood_stove',
  },
  {
    id: 'stove_double_induct',
    nameVi: 'Bếp Từ Đôi Hiện Đại',
    nameZh: '双头电磁炉',
    pinyin: 'shuāngtóu diàncílú',
    category: 'kitchen',
    themeId: 'hien_dai_trang',
    allowedRooms: ['kitchen'],
    widthCells: 2,
    heightCells: 1,
    currency: 'xu',
    price: 4600,
    score: 64,
    requirement: 'separate_kitchen',
    descVi: 'Bếp từ đôi mặt kính sang trọng — cần nhà có phòng bếp riêng.',
    primaryColor: '#334155',
    accentColor: '#EF4444',
    spriteKind: 'stove_double',
  },
  {
    id: 'range_hood_pro',
    nameVi: 'Máy Hút Mùi Bếp',
    nameZh: '抽油烟机',
    pinyin: 'chōuyóuyānjī',
    category: 'kitchen',
    themeId: 'hien_dai_trang',
    allowedRooms: ['kitchen'],
    widthCells: 2,
    heightCells: 1,
    currency: 'xu',
    price: 3900,
    score: 56,
    requirement: 'separate_kitchen',
    descVi: 'Máy hút mùi inox sáng bóng — cần nhà có phòng bếp riêng.',
    primaryColor: '#CBD5E1',
    accentColor: '#475569',
    spriteKind: 'range_hood',
  },
  {
    id: 'fridge_silver',
    nameVi: 'Tủ Lạnh Hai Cánh',
    nameZh: '双门冰箱',
    pinyin: 'shuāngmén bīngxiāng',
    category: 'kitchen',
    themeId: 'hien_dai_trang',
    allowedRooms: ['kitchen', 'living'],
    widthCells: 1,
    heightCells: 2,
    currency: 'xu',
    price: 3400,
    score: 50,
    descVi: 'Tủ lạnh 2 cánh bảo quản trà sữa và nguyên liệu nấu ăn.',
    primaryColor: '#E2E8F0',
    accentColor: '#38BDF8',
    spriteKind: 'fridge',
  },
  {
    id: 'dining_set_wood',
    nameVi: 'Bộ Bàn Ăn Gia Đình',
    nameZh: '餐桌椅',
    pinyin: 'cānzhuōyǐ',
    category: 'kitchen',
    themeId: 'go_am',
    allowedRooms: ['kitchen', 'living', 'yard'],
    widthCells: 2,
    heightCells: 2,
    currency: 'xu',
    price: 2900,
    score: 48,
    descVi: 'Bàn ăn 4 ghế gỗ ấm áp cho bữa cơm đoàn viên.',
    primaryColor: '#B57B4C',
    accentColor: '#FDE68A',
    spriteKind: 'dining_set',
  },

  // ===== ĐỒ ĐẶC BIỆT (PIANO · BỂ CÁ LỚN · TRANG TRÍ CHỦ ĐỀ · Ổ PET) =====
  {
    id: 'piano_grand_concert',
    nameVi: 'Đàn Piano Cơ Hoàng Gia',
    nameZh: '三角钢琴',
    pinyin: 'sānjiǎo gāngqín',
    category: 'decor',
    themeId: 'co_dien_trung_hoa',
    allowedRooms: ['living', 'music'],
    widthCells: 2,
    heightCells: 2,
    currency: 'jade',
    price: 85,
    score: 140,
    requirement: 'piano_space',
    interaction: 'piano',
    descVi: 'Đàn đại dương cầm bóng mượt (dùng được Ngọc Khóa) — cần nhà Ngọc từ Biệt Thự Biển trở lên. Chạm để tấu nhạc!',
    primaryColor: '#1E1B2E',
    accentColor: '#F5B82E',
    spriteKind: 'piano_grand',
  },
  {
    id: 'piano_electric_sea',
    nameVi: 'Đàn Piano Điện Trắng',
    nameZh: '电钢琴',
    pinyin: 'diàngāngqín',
    category: 'decor',
    themeId: 'bien_xanh',
    allowedRooms: ['living', 'music', 'study'],
    widthCells: 2,
    heightCells: 1,
    currency: 'xu',
    price: 12000,
    score: 110,
    requirement: 'piano_space',
    interaction: 'piano',
    descVi: 'Đàn piano điện thanh lịch — cần nhà Ngọc từ Biệt Thự Biển trở lên. Chạm để tấu nhạc!',
    primaryColor: '#F8FAFC',
    accentColor: '#38BDF8',
    spriteKind: 'piano_electric',
  },
  {
    id: 'aquarium_large_2m',
    nameVi: 'Bể Cá Lớn 2m (Gắn Cá Sổ Cá!)',
    nameZh: '大型鱼缸',
    pinyin: 'dàxíng yúgāng',
    category: 'decor',
    themeId: 'bien_xanh',
    allowedRooms: ['living', 'yard', 'study'],
    widthCells: 3,
    heightCells: 1,
    currency: 'xu',
    price: 15000,
    score: 130,
    requirement: 'aquarium_space',
    interaction: 'aquarium',
    descVi: 'Bể kính thủy sinh 2m thả cá thật từ Sổ Cá Hán Tự! Yêu cầu nhà có sân/góc rộng (từ Biệt Thự Vườn trở lên).',
    primaryColor: '#0EA5E9',
    accentColor: '#7DD3FC',
    spriteKind: 'aquarium',
  },
  {
    id: 'rug_cloud_pastel',
    nameVi: 'Thảm Mây Kẹo Ngọt',
    nameZh: '云朵地毯',
    pinyin: 'yúnduǒ dìtǎn',
    category: 'decor',
    themeId: 'keo_ngot',
    allowedRooms: ['common', 'living', 'bedroom', 'music', 'study'],
    widthCells: 2,
    heightCells: 2,
    currency: 'xu',
    price: 1100,
    score: 26,
    descVi: 'Thảm lông mềm mịn hình đám mây hồng phấn cực êm chân.',
    primaryColor: '#FBCFE8',
    accentColor: '#F472B6',
    spriteKind: 'rug',
  },
  {
    id: 'plant_jade_pot',
    nameVi: 'Chậu Trúc Ngọc Phong Thủy',
    nameZh: '翡翠盆栽',
    pinyin: 'fěicuì pénzāi',
    category: 'decor',
    themeId: 'co_dien_trung_hoa',
    allowedRooms: ['common', 'living', 'bedroom', 'kitchen', 'bathroom', 'study', 'music', 'yard'],
    widthCells: 1,
    heightCells: 1,
    currency: 'xu',
    price: 650,
    score: 20,
    descVi: 'Chậu trúc xanh mát giúp không gian sống thêm tươi mới.',
    primaryColor: '#15B89A',
    accentColor: '#D97706',
    spriteKind: 'plant',
  },
  {
    id: 'pet_bed_bao',
    nameVi: 'Ổ Nằm Mềm Cho Pet Bao',
    nameZh: '宠物小窝',
    pinyin: 'chǒngwù xiǎowō',
    category: 'decor',
    themeId: 'go_am',
    allowedRooms: ['common', 'living', 'bedroom', 'yard'],
    widthCells: 1,
    heightCells: 1,
    currency: 'xu',
    price: 950,
    score: 24,
    interaction: 'pet_bed',
    descVi: 'Ổ đệm bông hình gấu trúc — về nhà là Pet tự chạy vào nằm cuộn tròn!',
    primaryColor: '#FBBF24',
    accentColor: '#FEF3C7',
    spriteKind: 'pet_bed',
  },
  {
    id: 'lantern_stand_tet',
    nameVi: 'Đèn Lồng Đứng Đón Tết',
    nameZh: '新春灯笼',
    pinyin: 'xīnchūn dēnglong',
    category: 'decor',
    themeId: 'tet_do_vang',
    allowedRooms: ['common', 'living', 'yard'],
    widthCells: 1,
    heightCells: 1,
    currency: 'xu',
    price: 2500,
    limited: true,
    eventLabelVi: 'Sự kiện Tết',
    score: 68,
    descVi: 'Cột đèn lồng đỏ tua vàng phát sáng rực rỡ mùa Tết.',
    primaryColor: '#DC2626',
    accentColor: '#FFD046',
    spriteKind: 'lantern_decor',
  },
  {
    id: 'xmas_tree_glow',
    nameVi: 'Cây Thông Giáng Sinh Lung Linh',
    nameZh: '圣诞树',
    pinyin: 'shèngdànshù',
    category: 'decor',
    themeId: 'keo_ngot',
    allowedRooms: ['common', 'living', 'yard'],
    widthCells: 2,
    heightCells: 2,
    currency: 'xu',
    price: 3000,
    limited: true,
    eventLabelVi: 'Sự kiện Giáng Sinh',
    score: 75,
    descVi: 'Cây thông Noel treo sao vàng và đèn nhấp nháy ấm áp.',
    primaryColor: '#15803D',
    accentColor: '#FACC15',
    spriteKind: 'xmas_tree',
  },
];

export const FURNITURE_BY_ID = new Map(FURNITURE_CATALOG.map((f) => [f.id, f]));

// Chuẩn hóa 100% Pinyin từng âm tiết bằng pinyinEngine cho toàn bộ Tiệm Nội Thất
for (const f of FURNITURE_CATALOG) {
  f.pinyin = generatePinyin(f.nameZh);
}

/** Kiểm tra món nội thất có được phép dùng/mua trong ngôi nhà hiện tại hay không (luật Phần C mục 3). */
export function checkFurnitureEligibility(
  house: WorldHouseSpec,
  item: FurnitureCatalogItem,
  currentAcCount = 0,
): { allowed: boolean; reasonVi?: string } {
  const req = item.requirement;
  if (!req) return { allowed: true };

  switch (req) {
    case 'water_hookup':
      if (!house.infra.hasWaterHookup) {
        return {
          allowed: false,
          reasonVi: `${house.nameVi} không có điểm nước cho ${item.nameVi.toLowerCase()} (cần từ Nhà Phố 2 Tầng / Căn Hộ Cao Cấp trở lên).`,
        };
      }
      return { allowed: true };

    case 'ac_slot':
      if (house.infra.maxAc <= 0) {
        return {
          allowed: false,
          reasonVi: `${house.nameVi} không hỗ trợ lắp máy lạnh (cần từ Nhà Gỗ Ven Hồ trở lên).`,
        };
      }
      if (currentAcCount >= house.infra.maxAc) {
        return {
          allowed: false,
          reasonVi: `${house.nameVi} đã đủ trần ${house.infra.maxAc}/${house.infra.maxAc} máy lạnh.`,
        };
      }
      return { allowed: true };

    case 'bathroom':
      if (!house.infra.hasBathroom) {
        return {
          allowed: false,
          reasonVi: `${house.nameVi} không có phòng tắm riêng cho bồn tắm (cần từ Nhà Phố 2 Tầng trở lên).`,
        };
      }
      return { allowed: true };

    case 'separate_kitchen':
      if (!house.infra.hasSeparateKitchen) {
        return {
          allowed: false,
          reasonVi: `${house.nameVi} không có phòng bếp riêng cho ${item.nameVi.toLowerCase()}.`,
        };
      }
      return { allowed: true };

    case 'large_living':
      if (!house.infra.hasLargeLiving) {
        return {
          allowed: false,
          reasonVi: `${house.nameVi} chỉ có 1 phòng chung, chưa đủ chỗ cho TV treo tường lớn (cần nhà từ 2 phòng trở lên).`,
        };
      }
      return { allowed: true };

    case 'piano_space':
      if (!house.infra.hasPianoSpace) {
        return {
          allowed: false,
          reasonVi: `${house.nameVi} chưa có không gian đặt đàn piano (cần nhà Ngọc từ Biệt Thự Biển trở lên).`,
        };
      }
      return { allowed: true };

    case 'aquarium_space':
      if (!house.infra.hasAquariumSpace) {
        return {
          allowed: false,
          reasonVi: `${house.nameVi} chưa có sân/góc rộng cho bể cá lớn 2m (cần từ Biệt Thự Vườn trở lên).`,
        };
      }
      return { allowed: true };

    default:
      return { allowed: true };
  }
}

/** Tính giá bán lại nội thất mua thêm (50% giá Xu; đồ mặc định & đồ Ngọc KHÔNG bán lại được). */
export function getFurnitureSellRefundXu(
  item: FurnitureCatalogItem,
  isDefault: boolean,
): { canSell: boolean; refundXu: number; reasonVi?: string } {
  if (isDefault) {
    return { canSell: false, refundXu: 0, reasonVi: 'Đồ mặc định theo nhà không thể bán lại.' };
  }
  if (item.currency === 'jade') {
    return { canSell: false, refundXu: 0, reasonVi: 'Đồ mua bằng Ngọc không bán lại được, chỉ cất Kho Nội Thất.' };
  }
  return { canSell: true, refundXu: Math.floor(item.price * 0.5) };
}

/** Quy tắc Ngọc Khóa cho nhà/nội thất (Phần B mục 7: không LIMITED và giá ≤ 150 Ngọc). */
export function isHousingItemLockedJadeAllowed(
  currency: 'xu' | 'jade',
  price: number,
  limited?: boolean,
): boolean {
  if (currency !== 'jade') return false;
  if (limited) return false;
  return price > 0 && price <= 150;
}
