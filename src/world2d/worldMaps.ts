/**
 * Định nghĩa toàn bộ 5 Khu Phố ngoài trời (`street_*`) và 9 Không gian Nội thất đi lại được (`int_*`)
 * theo kiến trúc Màn Hình Ngang 2.5D kiểu Avatar HD (rộng thoáng, tách khu rạch ròi).
 */

import type { SpecialPandaRole } from './characterRenderer';
import type { ChibiAvatarConfig } from './types';

export type SceneId =
  | 'street_plaza'
  | 'street_school'
  | 'street_chinatown'
  | 'street_shopping'
  | 'street_garage'
  | 'street_lakeside'
  | 'street_nightmarket'
  | 'street_culture'
  | 'street_station'
  | 'street_entertainment'
  | 'int_school'
  | 'int_arena'
  | 'int_shop_hair'
  | 'int_shop_fashion'
  | 'int_shop_wings'
  | 'int_shop_pet'
  | 'int_shop_realestate'
  | 'int_shop_furniture'
  | 'int_garage'
  | 'int_boba'
  | 'int_home'
  | 'int_hotpot'
  | 'int_theater'
  | 'int_station'
  | 'int_police'
  | 'int_hospital'
  | 'int_library'
  | 'int_bank'
  | 'int_cathedral'
  | 'int_temple';

export type StationActionId =
  | 'open_tour_bus'
  | 'open_delivery_post'
  | 'open_fishing_lake'
  | 'open_fishing_river'
  | 'open_fishing_sea'
  | 'open_cinema'
  | 'open_music_cafe'
  | 'open_fish_shop'
  | 'open_food_stall'
  | 'open_lucky_wheel'
  | 'open_idiom_tea'
  | 'open_lantern_riddle'
  | 'open_hotpot_quiz'
  | 'open_theater_quiz'
  | 'open_calligraphy_quiz'
  | 'open_museum_quiz'
  | 'open_intercity_hub'
  | 'open_study_34'
  | 'open_review_fsrs'
  | 'open_pass'
  | 'open_arena_game'
  | 'open_shop_hair'
  | 'open_shop_fashion'
  | 'open_shop_wings'
  | 'open_shop_pet'
  | 'open_shop_realestate'
  | 'open_shop_furniture'
  | 'open_my_homes'
  | 'open_pet_training'
  | 'open_garage_showroom'
  | 'open_boba_roleplay'
  | 'open_home_wardrobe'
  | 'open_bamboo_harvest'
  | 'open_police_report'
  | 'open_bug_report'
  | 'open_hospital_clinic'
  | 'open_city_library'
  | 'open_city_bank'
  | 'open_street_vendor'
  | 'open_night_fashion_bargain'
  | 'open_cathedral_bless'
  | 'open_temple_wish';

export interface ScenePortal {
  id: string;
  x: number;
  width: number;
  labelVi: string;
  labelZh: string;
  emoji: string;
  targetScene: SceneId;
  targetX: number;
  /** 'gate' = cổng 2 đầu phố, 'door' = cửa vào tòa nhà, 'exit' = cửa từ nội thất ra lại phố */
  style: 'gate' | 'door' | 'exit';
  accent: string;
  roofColor?: string;
  wallColor?: string;
}

export interface InteriorStation {
  id: string;
  x: number;
  yLane: number;
  labelVi: string;
  labelZh: string;
  emoji: string;
  accent: string;
  action: StationActionId;
  /** Nếu là bục trưng bày xe trong Showroom Gara */
  showcaseVehicleId?: string;
  /** Nếu là xe đẩy hàng rong / sạp chợ đêm */
  vendorKind?: 'tanghulu' | 'bbq' | 'jianbing' | 'lemon_tea' | 'cheap_fashion';
}

export interface SceneNpcDef {
  id: string;
  name: string;
  roleVi: string;
  streak: number;
  x: number;
  lane: number;
  walkSpeed: number;
  walkRange: number;
  avatar: Partial<ChibiAvatarConfig>;
  isPandaNpc?: boolean;
  pandaRole?: SpecialPandaRole;
  vehicleId?: string;
  phrases: { zh: string; py: string; vi: string }[];
  actionOnTalk?: StationActionId;
}

export interface WorldSceneDef {
  id: SceneId;
  kind: 'street' | 'interior';
  nameVi: string;
  nameZh: string;
  subtitleVi: string;
  width: number;
  allowVehicles: boolean;
  /** Vùng cảnh nền / sàn */
  skyDayTop: string;
  skyDayBot: string;
  skyNightTop: string;
  skyNightBot: string;
  floorTop: string;
  floorBot: string;
  wallColor?: string;
  wallTrim?: string;
  /** Có mặt nước ven đường (Khu Hồ Tây Hồ) hoặc vạch đường đua (Gara) */
  specialDeco?: 'plaza_fountain' | 'race_track' | 'lakeside_water' | 'campus_statue' | 'shop_lanterns';
  portals: ScenePortal[];
  stations: InteriorStation[];
  npcs: SceneNpcDef[];
}

/**
 * LUẬT NGÔN NGỮ THEO KHU (Phần A mục 1):
 * Tiếng Trung môi trường (biển hiệu, nhà trang trí, thoại NPC) CHỈ xuất hiện tại:
 * - Khu Người Hoa (`street_chinatown`, `int_hotpot`, `int_theater`)
 * - Khu Trường Học Tiếng Trung (`street_school`, `int_school`, `int_arena`, `int_library`)
 * Toàn bộ các khu phố & nhà chức năng khác ngoài 2 khu này: 100% THUẦN TIẾNG VIỆT!
 */
export const CHINESE_ENV_SCENES: ReadonlySet<SceneId> = new Set([
  'street_chinatown',
  'street_school',
  'int_school',
  'int_arena',
  'int_library',
  'int_hotpot',
  'int_theater',
]);

export function isChineseEnvScene(sceneId: SceneId): boolean {
  return CHINESE_ENV_SCENES.has(sceneId);
}

export const OUTDOOR_DISTRICTS: { id: SceneId; nameVi: string; nameZh: string; emoji: string; desc: string }[] = [
  { id: 'street_plaza', nameVi: 'Quảng Trường Ngọc Bảo', nameZh: '', emoji: '⛲', desc: 'Trung tâm thành phố · Trà sữa, đồn cảnh sát, bưu điện' },
  { id: 'street_school', nameVi: 'Khu Học Viện Tiếng Trung', nameZh: '中文学院区', emoji: '🏫', desc: 'Trường học, thư viện, lôi đài Hán tự, trà quán' },
  { id: 'street_chinatown', nameVi: 'Khu Người Hoa', nameZh: '唐人街', emoji: '🏮', desc: 'Phố đèn lồng · Ẩm thực Hoa, kẹo hồ lô, cổ nhạc' },
  { id: 'street_shopping', nameVi: 'Phố Mua Sắm & Nội Thất', nameZh: '', emoji: '🛍️', desc: 'Thời trang, tóc, phụ kiện, pet, nhà & nội thất' },
  { id: 'street_garage', nameVi: 'Khu Gara & Trường Đua', nameZh: '', emoji: '🏎️', desc: 'Showroom xe và đường đua' },
  { id: 'street_nightmarket', nameVi: 'Phố Ẩm Thực & Chợ Đêm', nameZh: '', emoji: '🍢', desc: 'Chợ đêm, sạp hàng và món ăn đường phố' },
  { id: 'street_culture', nameVi: 'Phố Cổ & Bảo Tàng', nameZh: '', emoji: '🏛️', desc: 'Thư pháp, bảo tàng, giao lưu nghệ thuật' },
  { id: 'street_station', nameVi: 'Nhà Ga Cao Tốc Liên Thành', nameZh: '', emoji: '🚄', desc: 'Sảnh ga và Ngân Hàng Ngọc Bảo' },
  { id: 'street_lakeside', nameVi: 'Khu Nhà & Hồ Tây', nameZh: '', emoji: '🏠', desc: 'Nhà riêng, bệnh viện và câu cá Hồ Tây' },
  { id: 'street_entertainment', nameVi: 'Khu Giải Trí', nameZh: '', emoji: '🎬', desc: 'Rạp phim, café nhạc và vòng quay' },
];

export const WORLD_SCENES: Record<SceneId, WorldSceneDef> = {
  // =========================================================================
  // 5 KHU PHỐ NGOÀI TRỜI (ĐẠI LỘ DÀI 3200–3800px, RỘNG THOÁNG, NHIỀU TIỂU CẢNH)
  // =========================================================================
  street_plaza: {
    id: 'street_plaza',
    kind: 'street',
    nameVi: 'Quảng Trường Ngọc Bảo',
    nameZh: '中心广场',
    subtitleVi: 'Khu trung tâm · Đi trái sang Phố Mua Sắm · Đi phải sang Học Viện',
    width: 3400,
    allowVehicles: true,
    skyDayTop: '#9CD9FF',
    skyDayBot: '#FFF5E4',
    skyNightTop: '#161B38',
    skyNightBot: '#463366',
    floorTop: '#EAE2D6',
    floorBot: '#D6CBB8',
    specialDeco: 'plaza_fountain',
    portals: [
      {
        id: 'gate-to-shop',
        x: 96,
        width: 110,
        labelVi: 'Sang Phố Mua Sắm',
        labelZh: '购物街',
        emoji: '🛍️',
        targetScene: 'street_shopping',
        targetX: 4140,
        style: 'gate',
        accent: '#EE5270',
      },
      {
        id: 'door-boba',
        x: 1020,
        width: 240,
        labelVi: 'Quán Trà Sữa Bao',
        labelZh: '奶茶小店',
        emoji: '🍵',
        targetScene: 'int_boba',
        targetX: 240,
        style: 'door',
        accent: '#EE5270',
        roofColor: '#D94362',
        wallColor: '#FFF5F0',
      },
      {
        id: 'door-police',
        x: 2460,
        width: 270,
        labelVi: 'Đồn Cảnh Sát Ngọc Bảo',
        labelZh: '玉宝派出所',
        emoji: '🚔',
        targetScene: 'int_police',
        targetX: 220,
        style: 'door',
        accent: '#1D4ED8',
        roofColor: '#1E3A8A',
        wallColor: '#F4F8FF',
      },
      {
        id: 'gate-to-entertainment',
        x: 1860,
        width: 180,
        labelVi: 'Khu Giải Trí (Rạp Phim · Café)',
        labelZh: '',
        emoji: '🎬',
        targetScene: 'street_entertainment',
        targetX: 240,
        style: 'door',
        accent: '#E11D48',
        roofColor: '#BE123C',
        wallColor: '#FFF5F7',
      },
      {
        id: 'gate-to-school',
        x: 3300,
        width: 110,
        labelVi: 'Sang Khu Học Viện',
        labelZh: '',
        emoji: '🏫',
        targetScene: 'street_school',
        targetX: 240,
        style: 'gate',
        accent: '#15B89A',
      },
    ],
    stations: [
      {
        id: 'tour-bus-plaza',
        x: 420,
        yLane: 0.14,
        labelVi: 'Xe Buýt Du Lịch Thành Phố',
        labelZh: '',
        emoji: '🚌',
        accent: '#15B89A',
        action: 'open_tour_bus',
      },
      {
        id: 'fishing-sign-plaza',
        x: 1520,
        yLane: 0.14,
        labelVi: 'Chỉ đường: Câu Cá (Hồ Tây · Sông · Biển)',
        labelZh: '',
        emoji: '🎣',
        accent: '#0284C7',
        action: 'open_fishing_lake',
      },
      {
        id: 'post-office-plaza',
        x: 2920,
        yLane: 0.14,
        labelVi: 'Bưu Điện Giao Hàng',
        labelZh: '',
        emoji: '📮',
        accent: '#F59414',
        action: 'open_delivery_post',
      },
    ],
    npcs: [
      {
        id: 'plaza-roaming-vendor',
        name: 'Chú Năm Hàng Rong',
        roleVi: 'Xe Hàng Rong Di Động',
        streak: 42,
        x: 1260,
        lane: 0.24,
        walkSpeed: 42,
        walkRange: 380,
        avatar: { gender: 'male', hairStyle: 'boy_short', hairColor: '#3B2A2E', outfit: 'modern_mint', hat: 'bamboo_hat' },
        phrases: [
          { zh: '', py: '', vi: 'Ai bánh bao nóng, kẹo hồ lô giòn rụm đây!' },
          { zh: '', py: '', vi: 'Xe hàng rong dạo quanh Quảng Trường, chặn lại mua món nóng nha!' },
          { zh: '', py: '', vi: 'Trà chanh mát lạnh giải nhiệt đây các bạn ơi!' },
          { zh: '', py: '', vi: 'Mỗi ngày bán mấy chục xiên, hôm nay bạn muốn ăn gì nào?' },
        ],
        actionOnTalk: 'open_street_vendor',
      },
      {
        id: 'plaza-driver-bao',
        name: 'Bác Tài Cáo A Ly',
        roleVi: 'Tài xế Xe Buýt Du Lịch',
        streak: 180,
        x: 560,
        lane: 0.14,
        walkSpeed: 0,
        walkRange: 0,
        avatar: {},
        isPandaNpc: true,
        pandaRole: 'driver',
        phrases: [
          { zh: '', py: '', vi: 'Lên xe buýt dạo quanh thành phố và đóng mộc hộ chiếu du lịch nào!' },
        ],
        actionOnTalk: 'open_tour_bus',
      },
      {
        id: 'plaza-postman-bao',
        name: 'Bưu Tá Corgi',
        roleVi: 'Nhân viên Bưu Điện Giao Hàng',
        streak: 99,
        x: 2820,
        lane: 0.14,
        walkSpeed: 0,
        walkRange: 0,
        avatar: {},
        isPandaNpc: true,
        pandaRole: 'postman',
        phrases: [
          { zh: '', py: '', vi: 'Có đơn giao hàng mới! Lái xe đi giao kiếm thêm Xu nha!' },
        ],
        actionOnTalk: 'open_delivery_post',
      },
      {
        id: 'plaza-minh',
        name: 'Minh Khôi',
        roleVi: 'Cư dân Thành Phố Ngọc Bảo',
        streak: 24,
        x: 1320,
        lane: 0.62,
        walkSpeed: 42,
        walkRange: 240,
        avatar: { gender: 'male', hairStyle: 'boy_short', hairColor: '#362730', outfit: 'modern_mint', wing: 'none', prop: 'none' },
        vehicleId: 'xe-dap',
        phrases: [
          { zh: '', py: '', vi: 'Chào bạn! Hôm nay có sang Học Viện hay ghé Khu Người Hoa chơi không?' },
          { zh: '', py: '', vi: 'Phố Mua Sắm phía Tây mới mở Tiệm Địa Ốc và Tiệm Nội Thất đẹp lắm!' },
        ],
      },
      {
        id: 'plaza-an',
        name: 'An Nhiên',
        roleVi: 'Cư dân dạo phố',
        streak: 15,
        x: 2340,
        lane: 0.17,
        walkSpeed: 30,
        walkRange: 170,
        avatar: { hairStyle: 'ponytail', hairColor: '#6B3E26', outfit: 'street_pink', hat: 'sakura_bow', wing: 'none', prop: 'boba_tea' },
        phrases: [
          { zh: '', py: '', vi: 'Hôm nay trời mát quá, đi dạo Quảng Trường thích ghê!' },
          { zh: '', py: '', vi: 'Trà sữa trân châu trong Quán Trà Sữa Bao siêu ngon luôn đó!' },
        ],
      },
    ],
  },

  street_chinatown: {
    id: 'street_chinatown',
    kind: 'street',
    nameVi: 'Khu Người Hoa',
    nameZh: '唐人街',
    subtitleVi: 'Khu phố Hoa đậm sắc đèn lồng đỏ: Bánh Bao Mì Kéo, Kẹo Hồ Lô, Lẩu Tứ Xuyên & Cổ Nhạc!',
    width: 3800,
    allowVehicles: true,
    skyDayTop: '#FFD2B8',
    skyDayBot: '#FFF4E0',
    skyNightTop: '#1F1126',
    skyNightBot: '#57223B',
    floorTop: '#EADDD0',
    floorBot: '#D4C2B0',
    specialDeco: 'shop_lanterns',
    portals: [
      {
        id: 'gate-chinatown-to-plaza',
        x: 96,
        width: 110,
        labelVi: 'Về Quảng Trường',
        labelZh: 'Quảng Trường',
        emoji: '⛲',
        targetScene: 'street_plaza',
        targetX: 1680,
        style: 'gate',
        accent: '#EE5270',
      },
      {
        id: 'door-chinatown-hotpot',
        x: 1120,
        width: 260,
        labelVi: 'Nhà Hàng Lẩu Tứ Xuyên',
        labelZh: '四川火锅店',
        emoji: '🍲',
        targetScene: 'int_hotpot',
        targetX: 220,
        style: 'door',
        accent: '#D9344E',
        roofColor: '#B5223B',
        wallColor: '#FFF5EB',
      },
      {
        id: 'door-chinatown-theater',
        x: 2740,
        width: 270,
        labelVi: 'Rạp Hát Cổ Nhạc',
        labelZh: '古风戏院',
        emoji: '🎭',
        targetScene: 'int_theater',
        targetX: 220,
        style: 'door',
        accent: '#9B4D96',
        roofColor: '#7A3275',
        wallColor: '#FFF5F9',
      },
      {
        id: 'gate-chinatown-to-school',
        x: 3700,
        width: 110,
        labelVi: 'Sang Khu Học Viện',
        labelZh: '中文学院',
        emoji: '🏫',
        targetScene: 'street_school',
        targetX: 240,
        style: 'gate',
        accent: '#15B89A',
      },
    ],
    stations: [
      {
        id: 'food-stall-chinatown',
        x: 640,
        yLane: 0.14,
        labelVi: 'Quán Bánh Bao & Mì Kéo',
        labelZh: '包子拉面馆',
        emoji: '🥟',
        accent: '#E05A3F',
        action: 'open_food_stall',
      },
      {
        id: 'vendor-chinatown-tanghulu',
        x: 1620,
        yLane: 0.14,
        labelVi: 'Xe Kẹo Hồ Lô & Kem Bao',
        labelZh: '冰糖葫芦车',
        emoji: '🍡',
        accent: '#EE4B6A',
        action: 'open_street_vendor',
        vendorKind: 'tanghulu',
      },
      {
        id: 'lantern-riddle-chinatown',
        x: 2140,
        yLane: 0.14,
        labelVi: 'Đèn Lồng Đố Chữ Nguyên Tiêu',
        labelZh: '元宵灯谜',
        emoji: '🏮',
        accent: '#EE5270',
        action: 'open_lantern_riddle',
      },
      {
        id: 'calligraphy-chinatown',
        x: 3260,
        yLane: 0.14,
        labelVi: 'Thư Pháp & Tranh Thủy Mặc',
        labelZh: '书法馆',
        emoji: '🖌️',
        accent: '#2D6A62',
        action: 'open_calligraphy_quiz',
      },
    ],
    npcs: [
      {
        id: 'chinatown-vendor-binh',
        name: 'Chú A Bình Hàng Rong',
        roleVi: 'Bán Kẹo Hồ Lô Khu Người Hoa',
        streak: 75,
        x: 1700,
        lane: 0.16,
        walkSpeed: 0,
        walkRange: 0,
        avatar: { gender: 'male', hairStyle: 'boy_short', hairColor: '#362730', outfit: 'tang_gold', hat: 'bamboo_hat', prop: 'tanghulu' },
        phrases: [
          { zh: '卖冰糖葫芦啦！又酸又甜！', py: 'Mài bīng táng hú lu la! Yòu suān yòu tián!', vi: 'Kẹo hồ lô nóng giòn đây! Chua chua ngọt ngọt chỉ 12 Xu!' },
        ],
        actionOnTalk: 'open_street_vendor',
      },
      {
        id: 'chinatown-chef-phat',
        name: 'Đầu Bếp Lẩu A Phát',
        roleVi: 'Chủ Nhà Hàng Lẩu Tứ Xuyên',
        streak: 112,
        x: 1340,
        lane: 0.15,
        walkSpeed: 0,
        walkRange: 0,
        avatar: { gender: 'male', hairStyle: 'side_part', hairColor: '#362730', outfit: 'tang_gold', prop: 'red_lantern' },
        phrases: [
          { zh: '正宗四川火锅！进来尝一尝吧！', py: 'Zhèng zōng Sì chuān huǒ guō! Jìn lái cháng yì cháng ba!', vi: 'Lẩu Tứ Xuyên chuẩn vị! Bước vào nhà hàng gọi món nào!' },
        ],
        actionOnTalk: 'open_hotpot_quiz',
      },
      {
        id: 'chinatown-artist-hac',
        name: 'Nghệ Nhân Hạc Bạch',
        roleVi: 'Cầm Sư · Rạp Hát Cổ Nhạc',
        streak: 210,
        x: 2980,
        lane: 0.15,
        walkSpeed: 0,
        walkRange: 0,
        avatar: { gender: 'male', hairStyle: 'prince_flow', hairColor: '#ECE8F5', outfit: 'hanfu_blue', twoHandProp: 'pipa_lute' },
        phrases: [
          { zh: '欢迎来到唐人街！一起听古琴吧！', py: 'Huān yíng lái dào Táng rén jiē! Yì qǐ tīng gǔ qín ba!', vi: 'Chào mừng tới Khu Người Hoa! Cùng nghe tiếng đàn cổ cầm nhé!' },
        ],
        actionOnTalk: 'open_theater_quiz',
      },
    ],
  },

  street_school: {
    id: 'street_school',
    kind: 'street',
    nameVi: 'Khu Học Viện Tiếng Trung',
    nameZh: '中文学院区',
    subtitleVi: 'Bước vào Học Viện để học 34 ngày & Ôn FSRS kiếm học bổng Xu!',
    width: 3200,
    allowVehicles: true,
    skyDayTop: '#AEE4FF',
    skyDayBot: '#F2FCF7',
    skyNightTop: '#16203A',
    skyNightBot: '#2E4369',
    floorTop: '#E5E8DC',
    floorBot: '#D1D7C5',
    specialDeco: 'campus_statue',
    portals: [
      {
        id: 'gate-school-back-plaza',
        x: 96,
        width: 110,
        labelVi: 'Về Quảng Trường',
        labelZh: '中心广场',
        emoji: '🏮',
        targetScene: 'street_plaza',
        targetX: 3140,
        style: 'gate',
        accent: '#EE5270',
      },
      {
        id: 'door-library',
        x: 920,
        width: 260,
        labelVi: 'Thư Viện Ngọc Bảo',
        labelZh: '玉宝图书馆',
        emoji: '📚',
        targetScene: 'int_library',
        targetX: 220,
        style: 'door',
        accent: '#2D6A62',
        roofColor: '#1E524B',
        wallColor: '#FBF7EE',
      },
      {
        id: 'door-school-main',
        x: 1580,
        width: 340,
        labelVi: 'Học Viện Tiếng Trung',
        labelZh: '中文学院',
        emoji: '🏫',
        targetScene: 'int_school',
        targetX: 220,
        style: 'door',
        accent: '#C93552',
        roofColor: '#B82946',
        wallColor: '#FFF9F0',
      },
      {
        id: 'door-arena',
        x: 2420,
        width: 240,
        labelVi: 'Lôi Đài Hán Tự',
        labelZh: '汉字擂台',
        emoji: '⚔️',
        targetScene: 'int_arena',
        targetX: 220,
        style: 'door',
        accent: '#F59414',
        roofColor: '#CE7708',
        wallColor: '#FFF8E8',
      },
      {
        id: 'gate-school-to-garage',
        x: 3100,
        width: 110,
        labelVi: 'Sang Gara & Đường Đua',
        labelZh: '超级车库',
        emoji: '🏎️',
        targetScene: 'street_garage',
        targetX: 240,
        style: 'gate',
        accent: '#1AA3E8',
      },
    ],
    stations: [
      {
        id: 'idiom-tea-school',
        x: 470,
        yLane: 0.14,
        labelVi: 'Trà Quán Thành Ngữ',
        labelZh: '文人茶馆',
        emoji: '🍵',
        accent: '#1F8E78',
        action: 'open_idiom_tea',
      },
      {
        id: 'vendor-school-tea',
        x: 2040,
        yLane: 0.14,
        labelVi: 'Xe Trà Chanh Giã Tay',
        labelZh: '手打柠檬茶',
        emoji: '🍋',
        accent: '#15B89A',
        action: 'open_street_vendor',
        vendorKind: 'lemon_tea',
      },
    ],
    npcs: [
      {
        id: 'school-principal-bao',
        name: 'Hiệu Trưởng Bao',
        roleVi: 'Hiệu trưởng Học Viện',
        streak: 365,
        x: 1160,
        lane: 0.14,
        walkSpeed: 0,
        walkRange: 0,
        avatar: {},
        isPandaNpc: true,
        pandaRole: 'principal',
        phrases: [
          { zh: '欢迎来到中文学院！进教室拿奖学金吧！', py: 'Huān yíng lái dào Zhōng wén xué yuàn! Jìn jiào shì ná jiǎng xué jīn ba!', vi: 'Chào mừng tới Học Viện! Vào lớp học nhận học bổng Xu nhé!' },
          { zh: '每天复习十分钟，很快成为状元！', py: 'Měi tiān fù xí shí fēn zhōng, hěn kuài chéng wéi zhuàng yuán!', vi: 'Mỗi ngày ôn 10 phút, sớm thành Trạng Nguyên thôi!' },
        ],
        actionOnTalk: 'open_study_34',
      },
      {
        id: 'school-student-vy',
        name: 'Khánh Vy',
        roleVi: 'Tiến Sĩ · Học bá',
        streak: 62,
        x: 1960,
        lane: 0.17,
        walkSpeed: 30,
        walkRange: 170,
        avatar: { hairStyle: 'bob', hairColor: '#362730', outfit: 'school_navy', glasses: 'round_scholar', prop: 'tanghulu' },
        phrases: [
          { zh: '我刚学完第10课，赚了好多竹币！', py: 'Wǒ gāng xué wán dì shí kè, zhuàn le hǎo duō zhú bì!', vi: 'Tớ vừa học xong Bài 10, kiếm được bao nhiêu Xu!' },
        ],
      },
    ],
  },

  street_shopping: {
    id: 'street_shopping',
    kind: 'street',
    nameVi: 'Phố Mua Sắm & Nội Thất',
    nameZh: '购物街',
    subtitleVi: 'Tiệm Tóc · Thời Trang · Phụ Kiện · Pet · Tiệm Địa Ốc (10 nhà mới) & Tiệm Nội Thất riêng biệt!',
    width: 4400,
    allowVehicles: true,
    skyDayTop: '#FFD6E8',
    skyDayBot: '#FFF6E8',
    skyNightTop: '#24153B',
    skyNightBot: '#5E2B5C',
    floorTop: '#F0E4E8',
    floorBot: '#DECBD2',
    specialDeco: 'shop_lanterns',
    portals: [
      {
        id: 'gate-shop-to-lake',
        x: 96,
        width: 110,
        labelVi: 'Sang Khu Nhà & Hồ',
        labelZh: '湖畔公园',
        emoji: '🏠',
        targetScene: 'street_lakeside',
        targetX: 3220,
        style: 'gate',
        accent: '#15B89A',
      },
      {
        id: 'door-shop-hair',
        x: 640,
        width: 230,
        labelVi: 'Salon Tóc & Mặt',
        labelZh: '美发屋',
        emoji: '✂️',
        targetScene: 'int_shop_hair',
        targetX: 220,
        style: 'door',
        accent: '#FF7FA0',
        roofColor: '#E55B82',
        wallColor: '#FFF5F8',
      },
      {
        id: 'door-shop-fashion',
        x: 1360,
        width: 240,
        labelVi: 'Tiệm Thời Trang',
        labelZh: '汉服时装店',
        emoji: '👘',
        targetScene: 'int_shop_fashion',
        targetX: 220,
        style: 'door',
        accent: '#EE5270',
        roofColor: '#C93552',
        wallColor: '#FFF7F2',
      },
      {
        id: 'door-shop-wings',
        x: 2360,
        width: 240,
        labelVi: 'Tiệm Phụ Kiện Lưng',
        labelZh: '背饰工坊',
        emoji: '✨',
        targetScene: 'int_shop_wings',
        targetX: 220,
        style: 'door',
        accent: '#7E6FD1',
        roofColor: '#6152B3',
        wallColor: '#F5F2FF',
      },
      {
        id: 'door-shop-pet',
        x: 2880,
        width: 230,
        labelVi: 'Tiệm Thú Cưng Bao',
        labelZh: '宠物店',
        emoji: '🐼',
        targetScene: 'int_shop_pet',
        targetX: 220,
        style: 'door',
        accent: '#15B89A',
        roofColor: '#0E967D',
        wallColor: '#EEFCF8',
      },
      {
        id: 'door-shop-realestate',
        x: 3380,
        width: 280,
        labelVi: 'Tiệm Địa Ốc',
        labelZh: 'Tiệm Địa Ốc',
        emoji: '🏠',
        targetScene: 'int_shop_realestate',
        targetX: 220,
        style: 'door',
        accent: '#0D9488',
        roofColor: '#0F766E',
        wallColor: '#F0FDFA',
      },
      {
        id: 'door-shop-furniture',
        x: 3860,
        width: 280,
        labelVi: 'Tiệm Nội Thất',
        labelZh: 'Tiệm Nội Thất',
        emoji: '🛋️',
        targetScene: 'int_shop_furniture',
        targetX: 220,
        style: 'door',
        accent: '#D97706',
        roofColor: '#B45309',
        wallColor: '#FFFBEB',
      },
      {
        id: 'gate-shop-back-plaza',
        x: 4300,
        width: 110,
        labelVi: 'Về Quảng Trường',
        labelZh: '中心广场',
        emoji: '🏮',
        targetScene: 'street_plaza',
        targetX: 240,
        style: 'gate',
        accent: '#F5B82E',
      },
    ],
    stations: [
      {
        id: 'lucky-wheel-shop',
        x: 1860,
        yLane: 0.14,
        labelVi: 'Vòng Quay Tiếng Trung',
        labelZh: '幸运转盘',
        emoji: '🎡',
        accent: '#E85374',
        action: 'open_lucky_wheel',
      },
    ],
    npcs: [
      {
        id: 'shop-npc-hana',
        name: 'Gia Hân',
        roleVi: 'Fashionista · Trạng Nguyên',
        streak: 90,
        x: 1820,
        lane: 0.17,
        walkSpeed: 32,
        walkRange: 210,
        avatar: { hairStyle: 'long_hanfu', hairColor: '#E07A9A', outfit: 'royal_scholar', hat: 'crown', wing: 'phoenix_gold', aura: 'golden_stars' },
        phrases: [
          { zh: '这件状元袍和金凤羽翼太配了！', py: 'Zhè jiàn zhuàng yuán páo hé jīn fèng yǔ yì tài pèi le!', vi: 'Bộ Áo Bào Trạng Nguyên này hợp với Phụ kiện Cánh Phượng Hoàng quá!' },
        ],
      },
    ],
  },

  street_garage: {
    id: 'street_garage',
    kind: 'street',
    nameVi: 'Khu Gara & Đường Đua Test',
    nameZh: '超级车库',
    subtitleVi: 'Vào Showroom chọn màu xe và tăng tốc trên Trường Đua!',
    width: 3800,
    allowVehicles: true,
    skyDayTop: '#89CFFF',
    skyDayBot: '#EAF6FF',
    skyNightTop: '#12182E',
    skyNightBot: '#293961',
    floorTop: '#5E6478',
    floorBot: '#474C5E',
    specialDeco: 'race_track',
    portals: [
      {
        id: 'gate-garage-back-school',
        x: 96,
        width: 110,
        labelVi: 'Về Khu Học Viện',
        labelZh: '中文学院',
        emoji: '🏫',
        targetScene: 'street_school',
        targetX: 2940,
        style: 'gate',
        accent: '#15B89A',
      },
      {
        id: 'door-garage-showroom',
        x: 640,
        width: 290,
        labelVi: 'Showroom Gara Xe',
        labelZh: '超级车库',
        emoji: '🏎️',
        targetScene: 'int_garage',
        targetX: 220,
        style: 'door',
        accent: '#1AA3E8',
        roofColor: '#1285C2',
        wallColor: '#F0F8FF',
      },
      {
        id: 'gate-garage-to-night',
        x: 3700,
        width: 110,
        labelVi: 'Sang Phố Ẩm Thực Đêm',
        labelZh: '夜市美食街',
        emoji: '🍲',
        targetScene: 'street_nightmarket',
        targetX: 240,
        style: 'gate',
        accent: '#E05A3F',
      },
    ],
    stations: [
      {
        id: 'post-office-garage',
        x: 3580,
        yLane: 0.16,
        labelVi: 'Trạm Nhận Đơn Shipper',
        labelZh: '快递站',
        emoji: '📮',
        accent: '#F59414',
        action: 'open_delivery_post',
      },
    ],
    npcs: [
      {
        id: 'garage-racer-long',
        name: 'Tiểu Long',
        roleVi: 'Tay đua Gara',
        streak: 48,
        x: 2040,
        lane: 0.56,
        walkSpeed: 135,
        walkRange: 640,
        avatar: { gender: 'male', hairStyle: 'spiky', hairColor: '#3D7BC8', outfit: 'street_cyber', glasses: 'cool_shades' },
        vehicleId: 'xe-may',
        phrases: [
          { zh: '来赛道比一比谁最快！', py: 'Lái sài dào bǐ yì bǐ shéi zuì kuài!', vi: 'Ra đường đua so xem xe ai chạy nhanh nhất nào!' },
        ],
      },
    ],
  },

  street_lakeside: {
    id: 'street_lakeside',
    kind: 'street',
    nameVi: 'Khu Nhà Riêng & Hồ Tây Hồ',
    nameZh: '湖畔公园',
    subtitleVi: 'Vào Nhà Riêng của bạn · Thu hoạch Vườn Tre · Thả Thuyền Rồng trên hồ!',
    width: 3400,
    allowVehicles: true,
    skyDayTop: '#A3E4FF',
    skyDayBot: '#FFF5DD',
    skyNightTop: '#162038',
    skyNightBot: '#364A70',
    floorTop: '#CFE8CC',
    floorBot: '#A8D4A6',
    specialDeco: 'lakeside_water',
    portals: [
      {
        id: 'gate-lake-to-station',
        x: 96,
        width: 110,
        labelVi: 'Sang Nhà Ga Liên Thành',
        labelZh: '玉宝高铁站',
        emoji: '🚄',
        targetScene: 'street_station',
        targetX: 2940,
        style: 'gate',
        accent: '#1AA3E8',
      },
      {
        id: 'door-my-home',
        x: 740,
        width: 260,
        labelVi: 'Nhà Riêng Của Bạn',
        labelZh: '我的家',
        emoji: '🏠',
        targetScene: 'int_home',
        targetX: 220,
        style: 'door',
        accent: '#15B89A',
        roofColor: '#0E967D',
        wallColor: '#FFFDF5',
      },
      {
        id: 'door-hospital',
        x: 1320,
        width: 310,
        labelVi: 'Bệnh Viện Ngọc Bảo',
        labelZh: '玉宝医院',
        emoji: '🏥',
        targetScene: 'int_hospital',
        targetX: 220,
        style: 'door',
        accent: '#10B981',
        roofColor: '#0E947A',
        wallColor: '#F5FFFC',
      },
      {
        id: 'gate-lake-to-shop',
        x: 3300,
        width: 110,
        labelVi: 'Sang Phố Mua Sắm',
        labelZh: '购物街',
        emoji: '🛍️',
        targetScene: 'street_shopping',
        targetX: 240,
        style: 'gate',
        accent: '#EE5270',
      },
    ],
    stations: [
      {
        id: 'bamboo-garden-plot',
        x: 1920,
        yLane: 0.22,
        labelVi: 'Vườn Tre Thu Hoạch',
        labelZh: '竹园',
        emoji: '🎋',
        accent: '#15B89A',
        action: 'open_bamboo_harvest',
      },
      {
        id: 'fish-shop-lake',
        x: 2220,
        yLane: 0.16,
        labelVi: 'Tiệm Cá Hồ Tây',
        labelZh: '',
        emoji: '🐟',
        accent: '#186E8C',
        action: 'open_fish_shop',
      },
      {
        id: 'fishing-pier-lake',
        x: 2560,
        yLane: 0.34,
        labelVi: 'Câu Cá Hồ Tây',
        labelZh: '',
        emoji: '🎣',
        accent: '#1AA3E8',
        action: 'open_fishing_lake',
      },
      {
        id: 'fishing-pier-river',
        x: 2820,
        yLane: 0.34,
        labelVi: 'Bến Sông Ngọc Bảo (Câu Cá Sông)',
        labelZh: '',
        emoji: '🏞️',
        accent: '#0D9488',
        action: 'open_fishing_river',
      },
      {
        id: 'fishing-pier-sea',
        x: 3080,
        yLane: 0.34,
        labelVi: 'Vịnh Biển (Cần Biển cấp 4+)',
        labelZh: '',
        emoji: '🌊',
        accent: '#2563EB',
        action: 'open_fishing_sea',
      },
    ],
    npcs: [
      {
        id: 'lake-fisher-bao',
        name: 'Lão Ngư Mèo Tam Thể',
        roleVi: 'Mèo Tam Thể · Câu Cá Hán Tự',
        streak: 140,
        x: 2410,
        lane: 0.17,
        walkSpeed: 0,
        walkRange: 0,
        avatar: {},
        isPandaNpc: true,
        pandaRole: 'fisher',
        phrases: [
          { zh: '来西湖钓汉字锦鲤吧！', py: 'Lái Xī Hú diào Hàn zì jǐn lǐ ba!', vi: 'Ra Hồ Tây Hồ câu cá chép Hán Tự cùng mèo nào!' },
        ],
        actionOnTalk: 'open_fishing_lake',
      },
      {
        id: 'lake-boat-npc',
        name: 'Tùng Lâm',
        roleVi: 'Người dạo ven Hồ Tây',
        streak: 33,
        x: 2480,
        lane: 0.72,
        walkSpeed: 65,
        walkRange: 340,
        avatar: { gender: 'male', hairStyle: 'prince_flow', hairColor: '#362730', outfit: 'kungfu_jade', hat: 'bamboo_hat' },
        vehicleId: 'xe-dap-dien',
        phrases: [
          { zh: '西湖的风景真美呀！', py: 'Xī Hú de fēng jǐng zhēn měi ya!', vi: 'Cảnh Hồ Tây Hồ đẹp quá trời luôn!' },
        ],
      },
    ],
  },

  // =========================================================================
  // 9 KHÔNG GIAN NỘI THẤT ĐI LẠI ĐƯỢC BÊN TRONG TÒA NHÀ
  // =========================================================================
  int_school: {
    id: 'int_school',
    kind: 'interior',
    nameVi: 'Nội thất · Học Viện Tiếng Trung',
    nameZh: '中文学院教室',
    subtitleVi: 'Đi tới bàn học để mở 34 ngày học, Thư viện FSRS hoặc Sổ Mùa!',
    width: 1480,
    allowVehicles: false,
    skyDayTop: '#FFF6E8',
    skyDayBot: '#F7E9D3',
    skyNightTop: '#2B2438',
    skyNightBot: '#3C324F',
    floorTop: '#DFB687',
    floorBot: '#C99B68',
    wallColor: '#FFF8EC',
    wallTrim: '#C93552',
    portals: [
      {
        id: 'exit-school',
        x: 110,
        width: 110,
        labelVi: 'Ra Sân Trường',
        labelZh: '出去',
        emoji: '◀',
        targetScene: 'street_school',
        targetX: 1460,
        style: 'exit',
        accent: '#EE5270',
      },
    ],
    stations: [
      { id: 'st-study-34', x: 520, yLane: 0.3, labelVi: 'Bàn Hành Trình 34 Ngày', labelZh: '34天课程', emoji: '📚', accent: '#EE5270', action: 'open_study_34' },
      { id: 'st-review-fsrs', x: 880, yLane: 0.3, labelVi: 'Thư Viện Ôn Tập FSRS', labelZh: '智能复习', emoji: '🧠', accent: '#15B89A', action: 'open_review_fsrs' },
      { id: 'st-season-pass', x: 1220, yLane: 0.3, labelVi: 'Bảng Sổ Mùa & Học Bổng', labelZh: '赛季奖励', emoji: '👑', accent: '#F5B82E', action: 'open_pass' },
    ],
    npcs: [
      {
        id: 'int-school-bao',
        name: 'Hiệu Trưởng Bao',
        roleVi: 'Giảng viên chính',
        streak: 365,
        x: 700,
        lane: 0.18,
        walkSpeed: 0,
        walkRange: 0,
        avatar: {},
        isPandaNpc: true,
        pandaRole: 'principal',
        phrases: [
          { zh: '准备好开始今天的中文课了吗？', py: 'Zhǔn bèi hǎo kāi shǐ jīn tiān de Zhōng wén kè le ma?', vi: 'Sẵn sàng bắt đầu buổi học tiếng Trung hôm nay chưa?' },
        ],
        actionOnTalk: 'open_study_34',
      },
    ],
  },

  int_arena: {
    id: 'int_arena',
    kind: 'interior',
    nameVi: 'Nội thất · Võ Đường Lôi Đài Hán Tự',
    nameZh: '汉字擂台武馆',
    subtitleVi: 'Bước lên võ đài ở giữa để đấu ghép chữ Hán 60 giây kiếm Xu!',
    width: 1320,
    allowVehicles: false,
    skyDayTop: '#FCEAD2',
    skyDayBot: '#F2D2A9',
    skyNightTop: '#2E1E24',
    skyNightBot: '#4A2C32',
    floorTop: '#C98A54',
    floorBot: '#A86D3E',
    wallColor: '#FDEEDB',
    wallTrim: '#CE7708',
    portals: [
      { id: 'exit-arena', x: 110, width: 110, labelVi: 'Ra Khu Học Viện', labelZh: '出去', emoji: '◀', targetScene: 'street_school', targetX: 2420, style: 'exit', accent: '#F59414' },
    ],
    stations: [
      { id: 'st-arena-fight', x: 740, yLane: 0.36, labelVi: 'Lên Võ Đài Đấu Hán Tự', labelZh: '开始比试', emoji: '⚔️', accent: '#F59414', action: 'open_arena_game' },
    ],
    npcs: [
      {
        id: 'int-arena-master',
        name: 'Sư Phụ Hổ Kung Fu',
        roleVi: 'Hổ Vằn · Chủ Lôi Đài Hán Tự',
        streak: 120,
        x: 920,
        lane: 0.25,
        walkSpeed: 0,
        walkRange: 0,
        avatar: {},
        isPandaNpc: true,
        pandaRole: 'master',
        phrases: [
          { zh: '来比一比谁认得更多汉字！', py: 'Lái bǐ yì bǐ shéi rèn de gèng duō Hàn zì!', vi: 'Lên đài so tài xem ai nhận diện chữ Hán nhanh hơn!' },
        ],
        actionOnTalk: 'open_arena_game',
      },
    ],
  },

  int_shop_hair: {
    id: 'int_shop_hair',
    kind: 'interior',
    nameVi: 'Nội thất · Salon Tóc & Mặt',
    nameZh: '美发屋',
    subtitleVi: 'Đứng trước gương bấm E để đổi Kiểu tóc, Màu tóc & Biểu cảm mắt!',
    width: 1260,
    allowVehicles: false,
    skyDayTop: '#FFF0F5',
    skyDayBot: '#FFE0EC',
    skyNightTop: '#2B1D2E',
    skyNightBot: '#402742',
    floorTop: '#F4EAEF',
    floorBot: '#E3D1DB',
    wallColor: '#FFF5F8',
    wallTrim: '#FF7FA0',
    portals: [
      { id: 'exit-hair', x: 110, width: 110, labelVi: 'Ra Phố Mua Sắm', labelZh: '出去', emoji: '◀', targetScene: 'street_shopping', targetX: 640, style: 'exit', accent: '#FF7FA0' },
    ],
    stations: [
      { id: 'st-hair-mirror', x: 640, yLane: 0.28, labelVi: 'Ghế Gương Đổi Tóc & Mặt', labelZh: '换发型', emoji: '✂️', accent: '#FF7FA0', action: 'open_shop_hair' },
    ],
    npcs: [
      {
        id: 'npc-mai',
        name: 'Cô Tiểu Mai',
        roleVi: 'Nhà tạo mẫu tóc',
        streak: 40,
        x: 820,
        lane: 0.26,
        walkSpeed: 0,
        walkRange: 0,
        avatar: { hairStyle: 'ponytail', hairColor: '#E07A9A', outfit: 'street_pink', glasses: 'heart_blush' },
        phrases: [
          { zh: '今天想换什么新发型呢？', py: 'Jīn tiān xiǎng huàn shén me xīn fà xíng ne?', vi: 'Hôm nay bạn muốn đổi kiểu tóc mới nào nè?' },
        ],
        actionOnTalk: 'open_shop_hair',
      },
    ],
  },

  int_shop_fashion: {
    id: 'int_shop_fashion',
    kind: 'interior',
    nameVi: 'Nội thất · Tiệm Thời Trang Cổ Phong & Hiện Đại',
    nameZh: '汉服时装店',
    subtitleVi: 'Đi tới kệ đồ bấm E để thử Hán phục, Sườn xám, Đường trang, Mũ & Giày!',
    width: 1380,
    allowVehicles: false,
    skyDayTop: '#FFF5EC',
    skyDayBot: '#FCE2D2',
    skyNightTop: '#2E1E26',
    skyNightBot: '#462C36',
    floorTop: '#E5C6A8',
    floorBot: '#D1AC8A',
    wallColor: '#FFF7F2',
    wallTrim: '#EE5270',
    portals: [
      { id: 'exit-fashion', x: 110, width: 110, labelVi: 'Ra Phố Mua Sắm', labelZh: '出去', emoji: '◀', targetScene: 'street_shopping', targetX: 1360, style: 'exit', accent: '#EE5270' },
    ],
    stations: [
      { id: 'st-fashion-rack', x: 680, yLane: 0.28, labelVi: 'SHOP Thời Trang · Thử & Mua Tại Chỗ', labelZh: '试衣购物柜', emoji: '🛍️', accent: '#EE5270', action: 'open_shop_fashion' },
    ],
    npcs: [
      {
        id: 'npc-van',
        name: 'Chị Tiểu Vân',
        roleVi: 'Chủ Tiệm Thời Trang',
        streak: 55,
        x: 920,
        lane: 0.26,
        walkSpeed: 0,
        walkRange: 0,
        avatar: { hairStyle: 'long_hanfu', hairColor: '#362730', outfit: 'hanfu_blue', hat: 'sakura_bow' },
        phrases: [
          { zh: '随便试穿！汉服和旗袍都是新款哦！', py: 'Suí biàn shì chuān! Hàn fú hé qí páo dōu shì xīn kuǎn o!', vi: 'Cứ thử thoải mái! Hán phục và Sườn xám đều là mẫu mới đó!' },
        ],
        actionOnTalk: 'open_shop_fashion',
      },
    ],
  },

  int_shop_wings: {
    id: 'int_shop_wings',
    kind: 'interior',
    nameVi: 'Nội thất · Tiệm Phụ Kiện Lưng & Trang Sức',
    nameZh: '背饰工坊',
    subtitleVi: 'Thử Phụ kiện lưng (Cánh), Hào Quang xoay, Kính & Đồ cầm tay!',
    width: 1300,
    allowVehicles: false,
    skyDayTop: '#F0ECFF',
    skyDayBot: '#DFD6FF',
    skyNightTop: '#1D1836',
    skyNightBot: '#302759',
    floorTop: '#DDD6F3',
    floorBot: '#C7BDE6',
    wallColor: '#F5F2FF',
    wallTrim: '#7E6FD1',
    portals: [
      { id: 'exit-wings', x: 110, width: 110, labelVi: 'Ra Phố Mua Sắm', labelZh: '出去', emoji: '◀', targetScene: 'street_shopping', targetX: 2360, style: 'exit', accent: '#7E6FD1' },
    ],
    stations: [
      { id: 'st-wings-case', x: 680, yLane: 0.28, labelVi: 'Tủ Phụ Kiện Lưng · Hào Quang', labelZh: '背饰展柜', emoji: '✨', accent: '#7E6FD1', action: 'open_shop_wings' },
    ],
    npcs: [
      {
        id: 'npc-wings',
        name: 'Nghệ Nhân Tinh Vân',
        roleVi: 'Chế tác Cánh & Hào quang',
        streak: 77,
        x: 900,
        lane: 0.26,
        walkSpeed: 0,
        walkRange: 0,
        avatar: { hairStyle: 'long_hanfu', hairColor: '#ECE8F5', outfit: 'hanfu_blue', wing: 'angel_white', aura: 'golden_stars' },
        phrases: [
          { zh: '戴上仙翼，全城都会看见你发光！', py: 'Dài shàng xiān yì, quán chéng dōu huì kàn jiàn nǐ fā guāng!', vi: 'Đeo Cánh Tiên lên là cả thành phố thấy bạn tỏa sáng luôn!' },
        ],
        actionOnTalk: 'open_shop_wings',
      },
    ],
  },

  int_shop_pet: {
    id: 'int_shop_pet',
    kind: 'interior',
    nameVi: 'Nội thất · Nhà Kính Pet Gấu Trúc Bao',
    nameZh: '宠物店',
    subtitleVi: 'Đổi trang phục cho Pet Gấu trúc Bao đồng hành cùng bạn!',
    width: 1260,
    allowVehicles: false,
    skyDayTop: '#E4FAF2',
    skyDayBot: '#CCF2E5',
    skyNightTop: '#182B28',
    skyNightBot: '#24423D',
    floorTop: '#D4EDD6',
    floorBot: '#BCE0BE',
    wallColor: '#EEFCF8',
    wallTrim: '#15B89A',
    portals: [
      { id: 'exit-pet', x: 110, width: 110, labelVi: 'Ra Phố Mua Sắm', labelZh: '出去', emoji: '◀', targetScene: 'street_shopping', targetX: 2880, style: 'exit', accent: '#15B89A' },
    ],
    stations: [
      { id: 'st-pet-counter', x: 500, yLane: 0.28, labelVi: 'Quầy Mua & Đổi Pet', labelZh: '宠物商店', emoji: '🐾', accent: '#15B89A', action: 'open_shop_pet' },
      { id: 'st-pet-train', x: 960, yLane: 0.28, labelVi: 'Sân Huấn Luyện Pet', labelZh: '宠物训练场', emoji: '🎓', accent: '#F59414', action: 'open_pet_training' },
    ],
    npcs: [
      {
        id: 'npc-pet-bao',
        name: 'Bao Nhỏ',
        roleVi: 'Gấu trúc chào khách',
        streak: 100,
        x: 840,
        lane: 0.34,
        walkSpeed: 0,
        walkRange: 0,
        avatar: {},
        isPandaNpc: true,
        phrases: [
          { zh: '给我换一套新衣服吧！', py: 'Gěi wǒ huàn yí tào xīn yī fu ba!', vi: 'Đổi cho Bao một bộ đồ mới đi mà!' },
        ],
        actionOnTalk: 'open_shop_pet',
      },
    ],
  },

  int_shop_realestate: {
    id: 'int_shop_realestate',
    kind: 'interior',
    nameVi: 'Tiệm Địa Ốc Ngọc Bảo',
    nameZh: 'Tiệm Địa Ốc',
    subtitleVi: 'Xem thiết kế 1–3 tầng và chọn mua ngôi nhà mơ ước của bạn!',
    width: 1380,
    allowVehicles: false,
    skyDayTop: '#E6FAF7',
    skyDayBot: '#CCF2EB',
    skyNightTop: '#13292A',
    skyNightBot: '#1E4142',
    floorTop: '#DFC7A7',
    floorBot: '#C9AE8B',
    wallColor: '#F3FCFA',
    wallTrim: '#0D9488',
    portals: [
      { id: 'exit-realestate', x: 110, width: 110, labelVi: 'Ra Phố Mua Sắm', labelZh: 'Ra ngoài', emoji: '◀', targetScene: 'street_shopping', targetX: 3380, style: 'exit', accent: '#0D9488' },
    ],
    stations: [
      { id: 'st-realestate-desk', x: 340, yLane: 0.42, labelVi: 'Quầy Tư Vấn & Mua Nhà', labelZh: '', emoji: '🏠', accent: '#0D9488', action: 'open_shop_realestate' },
      { id: 'st-my-homes-kiosk', x: 1080, yLane: 0.42, labelVi: 'Nhà Của Tôi', labelZh: '', emoji: '🔑', accent: '#2563EB', action: 'open_my_homes' },
    ],
    npcs: [
      {
        id: 'npc-realestate-owner',
        name: 'Chú Hùng Địa Ốc',
        roleVi: 'Chủ Tiệm Địa Ốc',
        streak: 188,
        x: 520,
        lane: 0.22,
        walkSpeed: 0,
        walkRange: 0,
        avatar: { gender: 'male', hairStyle: 'side_part', hairColor: '#362730', outfit: 'blazer_cream', glasses: 'round_scholar' },
        phrases: [
          { zh: '', py: '', vi: 'Chào mừng tới Tiệm Địa Ốc! Có đủ 10 mẫu nhà từ Lều Tranh 6.000 Xu tới Lâu Đài Ngọc 3 tầng đó!' },
          { zh: '', py: '', vi: 'Bạn cứ xem kỹ từng tầng và tiện nghi căn nhà trước khi chọn nhé!' },
        ],
        actionOnTalk: 'open_shop_realestate',
      },
      {
        id: 'npc-realestate-staff',
        name: 'Minh Thư Tư Vấn',
        roleVi: 'Nhân viên tư vấn Địa Ốc',
        streak: 64,
        x: 860,
        lane: 0.24,
        walkSpeed: 22,
        walkRange: 80,
        avatar: { gender: 'female', hairStyle: 'ponytail', hairColor: '#6B3E26', outfit: 'blazer_cream', rightProp: 'coffee_cup' },
        phrases: [
          { zh: '', py: '', vi: 'Sở hữu nhiều nhà cùng lúc thoải mái nha! Bạn chọn 1 nhà đang ở trong mục Nhà Của Tôi.' },
        ],
        actionOnTalk: 'open_my_homes',
      },
    ],
  },

  int_shop_furniture: {
    id: 'int_shop_furniture',
    kind: 'interior',
    nameVi: 'Tiệm Nội Thất & Trang Trí',
    nameZh: 'Tiệm Nội Thất',
    subtitleVi: 'Mua nội thất theo phòng, điện máy theo hạ tầng nhà & 3 lớp Giấy dán tường · Gạch sàn · Trần!',
    width: 1380,
    allowVehicles: false,
    skyDayTop: '#FFF6E6',
    skyDayBot: '#FCE4BF',
    skyNightTop: '#2B1F16',
    skyNightBot: '#422E20',
    floorTop: '#E2C097',
    floorBot: '#CCA476',
    wallColor: '#FFFBF2',
    wallTrim: '#D97706',
    portals: [
      { id: 'exit-furniture', x: 110, width: 110, labelVi: 'Ra Phố Mua Sắm', labelZh: 'Ra ngoài', emoji: '◀', targetScene: 'street_shopping', targetX: 3860, style: 'exit', accent: '#D97706' },
    ],
    stations: [
      { id: 'st-furniture-catalog', x: 640, yLane: 0.28, labelVi: 'Quầy Nội Thất, Điện Máy & 3 Lớp Bề Mặt', labelZh: 'Tiệm Nội Thất', emoji: '🛋️', accent: '#D97706', action: 'open_shop_furniture' },
      { id: 'st-furniture-home-link', x: 1020, yLane: 0.28, labelVi: 'Về Nhà Của Tôi Trang Trí Ngay', labelZh: 'Vào Nhà Trang Trí', emoji: '🏡', accent: '#15B89A', action: 'open_my_homes' },
    ],
    npcs: [
      {
        id: 'npc-furniture-owner',
        name: 'Cô Mai Nội Thất',
        roleVi: 'Chủ Tiệm Nội Thất',
        streak: 145,
        x: 520,
        lane: 0.22,
        walkSpeed: 0,
        walkRange: 0,
        avatar: { gender: 'female', hairStyle: 'bob', hairColor: '#6B3E26', outfit: 'cheongsam_jade', glasses: 'round_scholar' },
        phrases: [
          { zh: '', py: '', vi: 'Mỗi món đồ đều tự lọc theo nhà bạn đang ở để không bao giờ mua nhầm món thiếu hạ tầng!' },
          { zh: '', py: '', vi: 'Đừng quên xem 3 lớp Giấy dán tường · Gạch sàn · Trần để nhận huy hiệu Bộ sưu tập phòng nha!' },
        ],
        actionOnTalk: 'open_shop_furniture',
      },
      {
        id: 'npc-furniture-staff',
        name: 'Tuấn Kiệt Lắp Đặt',
        roleVi: 'Nhân viên kỹ thuật nội thất',
        streak: 52,
        x: 880,
        lane: 0.24,
        walkSpeed: 24,
        walkRange: 90,
        avatar: { gender: 'male', hairStyle: 'boy_short', hairColor: '#2B2433', outfit: 'modern_mint', hat: 'cap_street' },
        phrases: [
          { zh: '', py: '', vi: 'Máy giặt cần điểm nước, bồn tắm cần phòng tắm riêng, còn bể cá 2m gắn cá Sổ Cá cần từ Biệt Thự Vườn!' },
        ],
        actionOnTalk: 'open_shop_furniture',
      },
    ],
  },

  int_garage: {
    id: 'int_garage',
    kind: 'interior',
    nameVi: 'Nội thất · Showroom Gara Xe Riêng',
    nameZh: '超级车库展厅',
    subtitleVi: 'Ngắm từng xe trên bục · Đổi màu sơn Chroma · Lái thẳng ra Đường Đua Test!',
    width: 1560,
    allowVehicles: false,
    skyDayTop: '#E6F4FF',
    skyDayBot: '#D1E8FA',
    skyNightTop: '#182035',
    skyNightBot: '#253252',
    floorTop: '#DCE2EC',
    floorBot: '#C4CDDC',
    wallColor: '#F0F6FC',
    wallTrim: '#1AA3E8',
    portals: [
      { id: 'exit-garage', x: 110, width: 110, labelVi: 'Ra Đường Đua Gara', labelZh: '去赛道', emoji: '🏁', targetScene: 'street_garage', targetX: 640, style: 'exit', accent: '#1AA3E8' },
    ],
    stations: [
      { id: 'st-veh-1', x: 420, yLane: 0.28, labelVi: 'Xe Đạp (6.000 Xu)', labelZh: '', emoji: '🚲', accent: '#15B89A', action: 'open_garage_showroom', showcaseVehicleId: 'xe-dap' },
      { id: 'st-veh-2', x: 700, yLane: 0.28, labelVi: 'Xe Máy (120 Ngọc)', labelZh: '', emoji: '🛵', accent: '#EE5270', action: 'open_garage_showroom', showcaseVehicleId: 'xe-may' },
      { id: 'st-veh-3', x: 1000, yLane: 0.28, labelVi: 'Ô Tô Mui Trần (340 Ngọc)', labelZh: '', emoji: '🚗', accent: '#F5B82E', action: 'open_garage_showroom', showcaseVehicleId: 'o-to-mui-tran' },
      { id: 'st-veh-4', x: 1320, yLane: 0.28, labelVi: 'Siêu Xe & Phi Kiếm', labelZh: '', emoji: '⚡', accent: '#7E6FD1', action: 'open_garage_showroom', showcaseVehicleId: 'sieu-xe' },
    ],
    npcs: [
      {
        id: 'npc-mechanic',
        name: 'Thợ Máy A Kiệt',
        roleVi: 'Quản lý Gara Xe',
        streak: 85,
        x: 270,
        lane: 0.24,
        walkSpeed: 0,
        walkRange: 0,
        avatar: { hairStyle: 'boy_short', hairColor: '#6B3E26', outfit: 'modern_mint', glasses: 'cool_shades' },
        phrases: [
          { zh: '想试驾哪辆车？直接开去外面赛道吧！', py: 'Xiǎng shì jià nǎ liàng chē? Zhí jiē kāi qù wài miàn sài dào ba!', vi: 'Muốn lái thử chiếc nào? Cứ lấy chạy thẳng ra đường đua ngoài kia!' },
        ],
        actionOnTalk: 'open_garage_showroom',
      },
    ],
  },

  int_boba: {
    id: 'int_boba',
    kind: 'interior',
    nameVi: 'Nội thất · Quán Trà Sữa của Bao',
    nameZh: '奶茶小店',
    subtitleVi: 'Trò chuyện gọi trà sữa tiếng Trung cùng Tiểu Linh & tra từ lưu Ôn tập!',
    width: 1260,
    allowVehicles: false,
    skyDayTop: '#FFF2EB',
    skyDayBot: '#FCE0D4',
    skyNightTop: '#2E1F28',
    skyNightBot: '#452E3B',
    floorTop: '#E8C5A0',
    floorBot: '#D5AE84',
    wallColor: '#FFF6F0',
    wallTrim: '#EE5270',
    portals: [
      { id: 'exit-boba', x: 110, width: 110, labelVi: 'Ra Quảng Trường', labelZh: '出去', emoji: '◀', targetScene: 'street_plaza', targetX: 1020, style: 'exit', accent: '#EE5270' },
    ],
    stations: [
      { id: 'st-boba-bar', x: 680, yLane: 0.28, labelVi: 'Quầy Gọi Trà Sữa (Hội thoại)', labelZh: '点奶茶', emoji: '🍵', accent: '#EE5270', action: 'open_boba_roleplay' },
    ],
    npcs: [
      {
        id: 'npc-linh-boba',
        name: 'Tiểu Linh',
        roleVi: 'Chủ Quán Trà Sữa',
        streak: 42,
        x: 840,
        lane: 0.24,
        walkSpeed: 0,
        walkRange: 0,
        avatar: { hairStyle: 'twin_bun', hairColor: '#362730', outfit: 'qipao_red', prop: 'boba_tea' },
        phrases: [
          { zh: '你好！要一杯少糖少冰的珍珠奶茶吗？', py: 'Nǐ hǎo! Yào yì bēi shǎo táng shǎo bīng de zhēn zhū nǎi chá ma?', vi: 'Chào bạn! Làm 1 ly trà sữa trân châu ít đường ít đá nhé?' },
        ],
        actionOnTalk: 'open_boba_roleplay',
      },
    ],
  },

  int_home: {
    id: 'int_home',
    kind: 'interior',
    nameVi: 'Nội thất · Nhà Riêng Của Bạn',
    nameZh: '我的家',
    subtitleVi: 'Không gian riêng của bạn · Đổi đồ miễn phí từ tủ đồ & xem nhà bạn bè!',
    width: 1320,
    allowVehicles: false,
    skyDayTop: '#FFF9EC',
    skyDayBot: '#F2E8D5',
    skyNightTop: '#1F1B2E',
    skyNightBot: '#322B4A',
    floorTop: '#DFC39F',
    floorBot: '#C9A882',
    wallColor: '#FFFBF2',
    wallTrim: '#15B89A',
    portals: [
      { id: 'exit-home', x: 110, width: 110, labelVi: 'Ra Khu Dân Cư', labelZh: '出去', emoji: '◀', targetScene: 'street_lakeside', targetX: 780, style: 'exit', accent: '#15B89A' },
    ],
    stations: [
      { id: 'st-home-wardrobe', x: 680, yLane: 0.28, labelVi: 'Tủ Đồ & Kiến Trúc Nhà', labelZh: '衣柜与房屋', emoji: '🏠', accent: '#15B89A', action: 'open_home_wardrobe' },
    ],
    npcs: [],
  },

  // =========================================================================
  // 3 KHU PHỐ NGOÀI TRỜI MỚI + 3 NHÀ CHỨC NĂNG NỘI THẤT MỚI (TỔNG 8 KHU · 12 PHÒNG)
  // =========================================================================
  street_nightmarket: {
    id: 'street_nightmarket',
    kind: 'street',
    nameVi: 'Phố Ẩm Thực & Chợ Đêm',
    nameZh: '夜市美食街',
    subtitleVi: 'Thưởng thức Lẩu Tứ Xuyên, Đèn Lồng Đố Chữ & Ẩm Thực Trung Hoa!',
    width: 3400,
    allowVehicles: true,
    skyDayTop: '#FFAE8F',
    skyDayBot: '#FFF1D6',
    skyNightTop: '#1A112E',
    skyNightBot: '#4C234A',
    floorTop: '#E8DDD2',
    floorBot: '#D1C1B4',
    specialDeco: 'shop_lanterns',
    portals: [
      { id: 'gate-night-to-garage', x: 96, width: 110, labelVi: 'Về Khu Gara Đua', labelZh: '超级车库', emoji: '🏎️', targetScene: 'street_garage', targetX: 3460, style: 'gate', accent: '#1AA3E8' },
      { id: 'door-hotpot', x: 960, width: 260, labelVi: 'Nhà Hàng Lẩu Tứ Xuyên', labelZh: '四川火锅店', emoji: '🍲', targetScene: 'int_hotpot', targetX: 220, style: 'door', accent: '#D9344E', roofColor: '#B5223B', wallColor: '#FFF5EB' },
      { id: 'gate-night-to-culture', x: 3300, width: 110, labelVi: 'Sang Phố Cổ Văn Hóa', labelZh: '非遗文化街', emoji: '🎭', targetScene: 'street_culture', targetX: 240, style: 'gate', accent: '#9B72CF' },
    ],
    stations: [
      { id: 'night-cheap-fashion', x: 1480, yLane: 0.14, labelVi: 'Sạp Quần Áo Giá Rẻ Chợ Đêm (Mặc Cả!)', labelZh: '平价潮衣摊', emoji: '👕', accent: '#9B5DE5', action: 'open_night_fashion_bargain', vendorKind: 'cheap_fashion' },
      { id: 'lantern-riddle-stall', x: 1920, yLane: 0.14, labelVi: 'Đèn Lồng Đố Chữ Nguyên Tiêu', labelZh: '元宵灯谜', emoji: '🏮', accent: '#EE5270', action: 'open_lantern_riddle' },
      { id: 'night-bbq-stall', x: 2380, yLane: 0.14, labelVi: 'Sạp Xiên Nướng & Đậu Hũ Thối Đêm', labelZh: '夜市烧烤摊', emoji: '🍢', accent: '#D93B3B', action: 'open_street_vendor', vendorKind: 'bbq' },
      { id: 'night-jianbing-stall', x: 2860, yLane: 0.14, labelVi: 'Xe Bánh Kếp Trứng & Tiểu Long Bao', labelZh: '煎饼果子摊', emoji: '🌯', accent: '#E88B28', action: 'open_street_vendor', vendorKind: 'jianbing' },
    ],
    npcs: [
      {
        id: 'night-chef-bao',
        name: 'Đầu Bếp Lẩu A Phát',
        roleVi: 'Chủ Nhà Hàng Lẩu Tứ Xuyên',
        streak: 112,
        x: 1180,
        lane: 0.15,
        walkSpeed: 0,
        walkRange: 0,
        avatar: { gender: 'male', hairStyle: 'side_part', hairColor: '#362730', outfit: 'tang_gold', prop: 'red_lantern' },
        phrases: [{ zh: '正宗四川火锅！进来尝一尝吧！', py: 'Zhèng zōng Sì chuān huǒ guō! Jìn lái cháng yì cháng ba!', vi: 'Lẩu Tứ Xuyên chuẩn vị! Bước vào nhà hàng gọi món nào!' }],
        actionOnTalk: 'open_hotpot_quiz',
      },
      {
        id: 'night-fashion-vendor',
        name: 'Cô Tiểu Hoa Chợ Đêm',
        roleVi: 'Chủ Sạp Quần Áo Bình Dân',
        streak: 54,
        x: 1550,
        lane: 0.16,
        walkSpeed: 0,
        walkRange: 0,
        avatar: { hairStyle: 'bob', hairColor: '#6B3E26', outfit: 'street_pink', hat: 'beret_cream' },
        phrases: [{ zh: '夜市潮衣大降价！欢迎来砍价哦！', py: 'Yè shì cháo yī dà jiàng jià! Huān yíng lái kǎn jià o!', vi: 'Quần áo Chợ Đêm siêu rẻ chỉ từ 15 Xu! Vào mặc cả tiếng Trung nha!' }],
        actionOnTalk: 'open_night_fashion_bargain',
      },
      {
        id: 'night-stroller',
        name: 'Bảo Ngọc',
        roleVi: 'Thánh Ăn Vặt · Chợ Đêm',
        streak: 38,
        x: 2140,
        lane: 0.17,
        walkSpeed: 32,
        walkRange: 170,
        avatar: { hairStyle: 'twin_tails', hairColor: '#E07A9A', outfit: 'hanfu_sakura', hat: 'cat_ears_bell', prop: 'tanghulu' },
        phrases: [{ zh: '夜市的糖葫芦和灯谜太好玩了！', py: 'Yè shì de táng hú lu hé dēng mí tài hǎo wán le!', vi: 'Kẹo hồ lô và đố chữ đèn lồng ở Chợ Đêm vui quá trời!' }],
      },
      {
        id: 'night-bbq-vendor',
        name: 'Anh A Cường Xiên Nướng',
        roleVi: 'Vua Xiên Nướng Chợ Đêm',
        streak: 88,
        x: 2450,
        lane: 0.16,
        walkSpeed: 0,
        walkRange: 0,
        avatar: { gender: 'male', hairStyle: 'spiky', hairColor: '#2B2433', outfit: 'sporty_panda' },
        phrases: [
          { zh: '', py: '', vi: 'Xiên nướng cừu và đậu hũ thối nóng hổi vừa thổi vừa ăn đây!' },
          { zh: '', py: '', vi: 'Mùi xiên nướng thơm lừng cả góc Chợ Đêm luôn nhé!' },
          { zh: '', py: '', vi: 'Ghé sạp anh làm vài xiên nướng nóng cho ấm bụng nào!' },
          { zh: '', py: '', vi: 'Sạp mở suốt đêm, món nào cũng nướng tươi tại chỗ nha!' },
        ],
        actionOnTalk: 'open_street_vendor',
      },
      {
        id: 'night-jianbing-vendor',
        name: 'Cô Mai Bánh Kếp',
        roleVi: 'Chủ Xe Bánh Kếp Trứng Chợ Đêm',
        streak: 67,
        x: 2920,
        lane: 0.16,
        walkSpeed: 0,
        walkRange: 0,
        avatar: { hairStyle: 'twin_tails', hairColor: '#4A3128', outfit: 'street_pink', hat: 'beret_cream' },
        phrases: [
          { zh: '', py: '', vi: 'Bánh kếp trứng giòn rụm mới tráng ra lò đây!' },
          { zh: '', py: '', vi: 'Thêm chút hành lá và sốt tương đậm đà là hết sảy nha!' },
          { zh: '', py: '', vi: 'Ghé xe cô mua bánh kếp nóng mang đi dạo Chợ Đêm nhé!' },
          { zh: '', py: '', vi: 'Cô tráng bánh nhanh lắm, chờ xíu là có ngay!' },
        ],
        actionOnTalk: 'open_street_vendor',
      },
    ],
  },

  street_culture: {
    id: 'street_culture',
    kind: 'street',
    nameVi: 'Phố Văn Hóa · Thánh Đường & Đại Bảo Tự',
    nameZh: '',
    subtitleVi: 'Chiêm ngưỡng Thánh Đường Ngọc Bảo lộng lẫy, vãn cảnh Đại Bảo Tự và khám phá Bảo Tàng!',
    width: 4000,
    allowVehicles: true,
    skyDayTop: '#B5D8FA',
    skyDayBot: '#FBF2E6',
    skyNightTop: '#161D38',
    skyNightBot: '#39325E',
    floorTop: '#E5DFD3',
    floorBot: '#CFC5B4',
    specialDeco: 'campus_statue',
    portals: [
      { id: 'gate-culture-to-night', x: 96, width: 110, labelVi: 'Về Phố Ẩm Thực Đêm', labelZh: '', emoji: '🍲', targetScene: 'street_nightmarket', targetX: 3120, style: 'gate', accent: '#E05A3F' },
      { id: 'door-cathedral', x: 1520, width: 380, labelVi: 'Thánh Đường Ngọc Bảo', labelZh: '', emoji: '⛪', targetScene: 'int_cathedral', targetX: 220, style: 'door', accent: '#4F6D9A', roofColor: '#4A5E82', wallColor: '#FAF6F0' },
      { id: 'door-temple', x: 2420, width: 380, labelVi: 'Chùa Đại Bảo Tự', labelZh: '', emoji: '🛕', targetScene: 'int_temple', targetX: 220, style: 'door', accent: '#D97706', roofColor: '#C87A18', wallColor: '#FFF7E8' },
      { id: 'gate-culture-to-station', x: 3900, width: 110, labelVi: 'Sang Nhà Ga Liên Thành', labelZh: '', emoji: '🚄', targetScene: 'street_station', targetX: 240, style: 'gate', accent: '#1AA3E8' },
    ],
    stations: [
      { id: 'calligraphy-pavilion', x: 3100, yLane: 0.14, labelVi: 'Phòng Tranh & Thư Pháp', labelZh: '', emoji: '🖌️', accent: '#2D6A62', action: 'open_calligraphy_quiz' },
      { id: 'museum-pavilion', x: 3520, yLane: 0.14, labelVi: 'Bảo Tàng Ngọc Bảo', labelZh: '', emoji: '🏛️', accent: '#B87A28', action: 'open_museum_quiz' },
    ],
    npcs: [
      {
        id: 'culture-artist',
        name: 'Nghệ Nhân Hạc Bạch',
        roleVi: 'Cầm Sư · Nhà Hát Cổ Nhạc',
        streak: 210,
        x: 1080,
        lane: 0.15,
        walkSpeed: 0,
        walkRange: 0,
        avatar: { gender: 'male', hairStyle: 'prince_flow', hairColor: '#ECE8F5', outfit: 'hanfu_blue', twoHandProp: 'pipa_lute' },
        phrases: [{ zh: '', py: '', vi: 'Mời bạn ghé Nhà Hát thưởng thức cổ nhạc hoặc dạo bước sang Thánh Đường và Chùa Đại Bảo Tự nhé!' }],
        actionOnTalk: 'open_theater_quiz',
      },
      {
        id: 'culture-choir',
        name: 'An Bình',
        roleVi: 'Hướng dẫn viên · Thánh Đường Ngọc Bảo',
        streak: 160,
        x: 1810,
        lane: 0.16,
        walkSpeed: 0,
        walkRange: 0,
        avatar: { gender: 'female', hairStyle: 'wavy_princess', hairColor: '#5C3D2E', outfit: 'blazer_cream' },
        phrases: [{ zh: '', py: '', vi: 'Thánh Đường Ngọc Bảo có cửa sổ kính màu tuyệt đẹp — mời bạn bước vào tham quan và thắp nến cầu bình an!' }],
      },
      {
        id: 'culture-monk-greeter',
        name: 'Tiểu Minh',
        roleVi: 'Phật tử · Chùa Đại Bảo Tự',
        streak: 195,
        x: 2720,
        lane: 0.16,
        walkSpeed: 0,
        walkRange: 0,
        avatar: { gender: 'male', hairStyle: 'boy_short', hairColor: '#2B2330', outfit: 'kungfu_jade' },
        phrases: [{ zh: '', py: '', vi: 'Nam Mô A Di Đà Phật! Mời bạn lên bậc đá vào Chính Điện Đại Bảo Tự vãn cảnh và xin quẻ bình an.' }],
      },
    ],
  },

  street_station: {
    id: 'street_station',
    kind: 'street',
    nameVi: 'Nhà Ga Cao Tốc Liên Thành',
    nameZh: '玉宝高铁站',
    subtitleVi: 'Cửa ngõ giao thông hiện đại — Sẵn sàng mở tuyến tàu sang các Thành Phố khác!',
    width: 3200,
    allowVehicles: true,
    skyDayTop: '#8BD0FF',
    skyDayBot: '#EEF8FF',
    skyNightTop: '#111A36',
    skyNightBot: '#293D6E',
    floorTop: '#E2E7EE',
    floorBot: '#C9D2DF',
    portals: [
      { id: 'gate-station-to-culture', x: 96, width: 110, labelVi: 'Về Phố Cổ Văn Hóa', labelZh: '非遗文化街', emoji: '🎭', targetScene: 'street_culture', targetX: 3120, style: 'gate', accent: '#9B4D96' },
      { id: 'door-station-hall', x: 1320, width: 340, labelVi: 'Sảnh Ga Cao Tốc Liên Thành', labelZh: '玉宝高铁站', emoji: '🚄', targetScene: 'int_station', targetX: 220, style: 'door', accent: '#1A7FD4', roofColor: '#125FA3', wallColor: '#F4F9FF' },
      { id: 'door-city-bank', x: 2060, width: 270, labelVi: 'Ngân Hàng Ngọc Bảo', labelZh: '玉宝银行', emoji: '🏦', targetScene: 'int_bank', targetX: 220, style: 'door', accent: '#D97706', roofColor: '#B45309', wallColor: '#FFFBEB' },
      { id: 'gate-station-to-lake', x: 3100, width: 110, labelVi: 'Sang Khu Nhà & Hồ Tây Hồ', labelZh: '湖畔公园', emoji: '🏠', targetScene: 'street_lakeside', targetX: 240, style: 'gate', accent: '#15B89A' },
    ],
    stations: [
      { id: 'intercity-kiosk', x: 2660, yLane: 0.14, labelVi: 'Quầy Vé Tàu Liên Thành', labelZh: '城际售票处', emoji: '🎫', accent: '#1A7FD4', action: 'open_intercity_hub' },
    ],
    npcs: [
      {
        id: 'station-conductor',
        name: 'Trưởng Ga Cáo A Ly',
        roleVi: 'Điều phối Tàu Cao Tốc Liên Thành',
        streak: 300,
        x: 1080,
        lane: 0.15,
        walkSpeed: 0,
        walkRange: 0,
        avatar: {},
        isPandaNpc: true,
        pandaRole: 'driver',
        phrases: [{ zh: '开往上海、长安、成都的高铁即将开通！', py: 'Kāi wǎng Shàng hǎi, Cháng ān, Chéng dū de gāo tiě jí jiāng kāi tōng!', vi: 'Tàu cao tốc đi Thượng Hải, Trường An, Thành Đô sắp khai trương rồi!' }],
        actionOnTalk: 'open_intercity_hub',
      },
    ],
  },

  int_hotpot: {
    id: 'int_hotpot',
    kind: 'interior',
    nameVi: 'Nội thất · Nhà Hàng Lẩu Tứ Xuyên',
    nameZh: '四川火锅店',
    subtitleVi: 'Ngồi bàn lẩu sôi sùng sục · Gọi món chuẩn Hán tự kiếm Xu & đồ ăn Pet!',
    width: 1360,
    allowVehicles: false,
    skyDayTop: '#FFF0E6',
    skyDayBot: '#FAD6C3',
    skyNightTop: '#2E171B',
    skyNightBot: '#4A2229',
    floorTop: '#D49A6A',
    floorBot: '#B87B4C',
    wallColor: '#FFF3E8',
    wallTrim: '#C93048',
    portals: [{ id: 'exit-hotpot', x: 110, width: 110, labelVi: 'Ra Phố Ẩm Thực Đêm', labelZh: '出去', emoji: '◀', targetScene: 'street_nightmarket', targetX: 960, style: 'exit', accent: '#D9344E' }],
    stations: [
      { id: 'st-hotpot-table', x: 680, yLane: 0.3, labelVi: 'Bàn Lẩu Uyên Ương (Gọi món)', labelZh: '鸳鸯火锅桌', emoji: '🍲', accent: '#D9344E', action: 'open_hotpot_quiz' },
    ],
    npcs: [
      {
        id: 'int-hotpot-waiter',
        name: 'Tiểu Mãn',
        roleVi: 'Phục vụ Nhà Hàng Lẩu',
        streak: 66,
        x: 920,
        lane: 0.24,
        walkSpeed: 0,
        walkRange: 0,
        avatar: { hairStyle: 'twin_bun', hairColor: '#362730', outfit: 'qipao_red', prop: 'boba_tea' },
        phrases: [{ zh: '欢迎光临！请问要微辣还是中辣锅底？', py: 'Huān yíng guāng lín! Qǐng wèn yào wēi là hái shì zhōng là guō dǐ?', vi: 'Hoan nghênh! Bạn muốn nước lẩu cay nhẹ hay cay vừa nè?' }],
        actionOnTalk: 'open_hotpot_quiz',
      },
    ],
  },

  int_theater: {
    id: 'int_theater',
    kind: 'interior',
    nameVi: 'Nội thất · Rạp Hát & Cổ Nhạc Đường',
    nameZh: '古风戏院',
    subtitleVi: 'Lên sân khấu rèm nhung đỏ · Thử thách 4 Thanh Điệu & Nhạc Cụ Trung Hoa!',
    width: 1380,
    allowVehicles: false,
    skyDayTop: '#FCECF6',
    skyDayBot: '#F2D2E8',
    skyNightTop: '#24142E',
    skyNightBot: '#3E204D',
    floorTop: '#C98A68',
    floorBot: '#A86A4C',
    wallColor: '#FFF2F7',
    wallTrim: '#9B4D96',
    portals: [{ id: 'exit-theater', x: 110, width: 110, labelVi: 'Ra Phố Cổ Văn Hóa', labelZh: '出去', emoji: '◀', targetScene: 'street_culture', targetX: 980, style: 'exit', accent: '#9B4D96' }],
    stations: [
      { id: 'st-theater-stage', x: 700, yLane: 0.32, labelVi: 'Sân Khấu Cổ Nhạc & Thanh Điệu', labelZh: '古乐舞台', emoji: '🎭', accent: '#9B4D96', action: 'open_theater_quiz' },
    ],
    npcs: [
      {
        id: 'int-theater-singer',
        name: 'Vân Khê',
        roleVi: 'Nghệ Sĩ Cổ Nhạc',
        streak: 88,
        x: 950,
        lane: 0.26,
        walkSpeed: 0,
        walkRange: 0,
        avatar: { hairStyle: 'long_hanfu', hairColor: '#2B2433', outfit: 'hanfu_sakura', twoHandProp: 'pipa_lute', wing: 'ribbon_celestial' },
        phrases: [{ zh: '听一听古琴的音调，猜对中文声调吧！', py: 'Tīng yì tīng gǔ qín de yīn diào, cāi duì Zhōng wén shēng diào ba!', vi: 'Lắng nghe giai điệu và đoán chuẩn thanh điệu tiếng Trung nhé!' }],
        actionOnTalk: 'open_theater_quiz',
      },
    ],
  },

  int_station: {
    id: 'int_station',
    kind: 'interior',
    nameVi: 'Nội thất · Sảnh Ga Cao Tốc Liên Thành',
    nameZh: '玉宝高铁候车厅',
    subtitleVi: 'Xem bảng chuyến tàu cao tốc & chuẩn bị Hộ Chiếu sang các Thành Phố mới!',
    width: 1460,
    allowVehicles: false,
    skyDayTop: '#E6F3FF',
    skyDayBot: '#CFE5FA',
    skyNightTop: '#162238',
    skyNightBot: '#24385C',
    floorTop: '#DDE5F0',
    floorBot: '#C4D0E2',
    wallColor: '#F2F7FD',
    wallTrim: '#1A7FD4',
    portals: [{ id: 'exit-station', x: 110, width: 110, labelVi: 'Ra Quảng Trường Ga', labelZh: '出去', emoji: '◀', targetScene: 'street_station', targetX: 1460, style: 'exit', accent: '#1A7FD4' }],
    stations: [
      { id: 'st-station-gate', x: 740, yLane: 0.3, labelVi: 'Cổng Soát Vé Liên Thành (Đa Thành Phố)', labelZh: '城际检票口', emoji: '🚄', accent: '#1A7FD4', action: 'open_intercity_hub' },
    ],
    npcs: [
      {
        id: 'int-station-guide',
        name: 'Tiếp Viên Minh Châu',
        roleVi: 'Hướng dẫn viên Tàu Cao Tốc',
        streak: 150,
        x: 980,
        lane: 0.25,
        walkSpeed: 0,
        walkRange: 0,
        avatar: { hairStyle: 'bob', hairColor: '#362730', outfit: 'blazer_cream', hat: 'beret_cream' },
        phrases: [{ zh: '下一站：上海、长安、成都！敬请期待！', py: 'Xià yí zhàn: Shàng hǎi, Cháng ān, Chéng dū! Jìng qǐng qī dài!', vi: 'Trạm kế tiếp: Thượng Hải, Cổ Đô Trường An, Thành Đô — chuẩn bị lên tàu nào!' }],
        actionOnTalk: 'open_intercity_hub',
      },
    ],
  },

  int_police: {
    id: 'int_police',
    kind: 'interior',
    nameVi: 'Nội thất · Đồn Cảnh Sát Ngọc Bảo',
    nameZh: '玉宝派出所',
    subtitleVi: 'Báo cáo người chơi vi phạm & Gửi Email báo cáo lỗi trực tiếp tới đội ngũ Yubao!',
    width: 1360,
    allowVehicles: false,
    skyDayTop: '#EBF4FF',
    skyDayBot: '#D6E6FA',
    skyNightTop: '#162038',
    skyNightBot: '#24355C',
    floorTop: '#DCE3EE',
    floorBot: '#C4CFDF',
    wallColor: '#F3F7FC',
    wallTrim: '#1D4ED8',
    portals: [{ id: 'exit-police', x: 110, width: 110, labelVi: 'Ra Quảng Trường', labelZh: '出去', emoji: '◀', targetScene: 'street_plaza', targetX: 2460, style: 'exit', accent: '#1D4ED8' }],
    stations: [
      { id: 'st-police-report', x: 560, yLane: 0.3, labelVi: 'Quầy Báo Cáo Người Chơi', labelZh: '举报窗口', emoji: '🚨', accent: '#DC2626', action: 'open_police_report' },
      { id: 'st-police-bug', x: 980, yLane: 0.3, labelVi: 'Hộp Thư Gửi Email Báo Lỗi', labelZh: '问题反馈邮箱', emoji: '📧', accent: '#1D4ED8', action: 'open_bug_report' },
    ],
    npcs: [
      {
        id: 'int-police-chief',
        name: 'Cảnh Sát Trưởng Minh Quân',
        roleVi: 'Đồn Trưởng Đồn Cảnh Sát Ngọc Bảo',
        streak: 320,
        x: 770,
        lane: 0.22,
        walkSpeed: 0,
        walkRange: 0,
        avatar: { gender: 'male', hairStyle: 'side_part', hairColor: '#2B2433', outfit: 'school_navy', hat: 'cap_street' },
        phrases: [{ zh: '玉宝派出所随时保护大家的安全！', py: 'Yù bǎo pài chū suǒ suí shí bǎo hù dà jiā de ān quán!', vi: 'Đồn Cảnh Sát Ngọc Bảo luôn bảo vệ an toàn và tiếp nhận báo cáo lỗi 24/7!' }],
        actionOnTalk: 'open_police_report',
      },
    ],
  },

  int_hospital: {
    id: 'int_hospital',
    kind: 'interior',
    nameVi: 'Nội thất · Bệnh Viện Ngọc Bảo',
    nameZh: '玉宝医院',
    subtitleVi: 'Hội thoại khám bệnh tiếng Trung · Chữa từ vựng yếu FSRS · Thú Y chăm sóc Pet!',
    width: 1440,
    allowVehicles: false,
    skyDayTop: '#EBFCF7',
    skyDayBot: '#D2F5EA',
    skyNightTop: '#162C2B',
    skyNightBot: '#214240',
    floorTop: '#E2F2EE',
    floorBot: '#C8E3DC',
    wallColor: '#F5FFFC',
    wallTrim: '#10B981',
    portals: [{ id: 'exit-hospital', x: 110, width: 110, labelVi: 'Ra Khu Hồ Tây Hồ', labelZh: '出去', emoji: '◀', targetScene: 'street_lakeside', targetX: 1320, style: 'exit', accent: '#10B981' }],
    stations: [
      { id: 'st-hospital-clinic', x: 660, yLane: 0.3, labelVi: 'Phòng Khám Y Tế & Thú Y Pet', labelZh: '诊疗室与宠物医馆', emoji: '🏥', accent: '#10B981', action: 'open_hospital_clinic' },
    ],
    npcs: [
      {
        id: 'int-hospital-doctor',
        name: 'Bác Sĩ Yến Nhi',
        roleVi: 'Bác Sĩ Đa Khoa & Thú Y',
        streak: 240,
        x: 940,
        lane: 0.24,
        walkSpeed: 0,
        walkRange: 0,
        avatar: { hairStyle: 'ponytail', hairColor: '#362730', outfit: 'blazer_cream', glasses: 'round_scholar' },
        phrases: [{ zh: '欢迎来玉宝医院！身体哪里不舒服吗？', py: 'Huān yíng lái Yù bǎo yī yuàn! Shēn tǐ nǎ lǐ bù shū fu ma?', vi: 'Chào mừng tới Bệnh Viện Ngọc Bảo! Bạn hoặc Pet cần khám gì nào?' }],
        actionOnTalk: 'open_hospital_clinic',
      },
    ],
  },

  int_library: {
    id: 'int_library',
    kind: 'interior',
    nameVi: 'Nội thất · Thư Viện Ngọc Bảo',
    nameZh: '玉宝图书馆',
    subtitleVi: 'Đọc truyện ngắn song ngữ Hán-Pinyin-Việt & bấm từ lưu Ôn tập FSRS!',
    width: 1380,
    allowVehicles: false,
    skyDayTop: '#FAF3E6',
    skyDayBot: '#EFE2CB',
    skyNightTop: '#262030',
    skyNightBot: '#382F47',
    floorTop: '#D4A878',
    floorBot: '#BD8D5B',
    wallColor: '#FBF6EC',
    wallTrim: '#2D6A62',
    portals: [{ id: 'exit-library', x: 110, width: 110, labelVi: 'Ra Khu Học Viện', labelZh: '出去', emoji: '◀', targetScene: 'street_school', targetX: 920, style: 'exit', accent: '#2D6A62' }],
    stations: [
      { id: 'st-library-read', x: 680, yLane: 0.3, labelVi: 'Kệ Truyện Song Ngữ Ngọc Bảo', labelZh: '双语故事书架', emoji: '📚', accent: '#2D6A62', action: 'open_city_library' },
    ],
    npcs: [
      {
        id: 'int-library-keeper',
        name: 'Thủ Thư Thanh Trúc',
        roleVi: 'Quản Lý Thư Viện Ngọc Bảo',
        streak: 290,
        x: 920,
        lane: 0.24,
        walkSpeed: 0,
        walkRange: 0,
        avatar: { hairStyle: 'hime_cut', hairColor: '#2B2433', outfit: 'cheongsam_jade', glasses: 'round_scholar', prop: 'paper_fan' },
        phrases: [{ zh: '多读书能记住好多有趣的汉字哦！', py: 'Duō dú shū néng jì zhù hǎo duō yǒu qù de Hàn zì o!', vi: 'Đọc sách mỗi ngày giúp nhớ siêu nhiều chữ Hán thú vị đó!' }],
        actionOnTalk: 'open_city_library',
      },
    ],
  },

  int_bank: {
    id: 'int_bank',
    kind: 'interior',
    nameVi: 'Nội thất · Ngân Hàng Ngọc Bảo',
    nameZh: '玉宝银行',
    subtitleVi: 'Nhận thưởng tiết kiệm Xu theo chuỗi ngày học & xem tổng tài sản!',
    width: 1360,
    allowVehicles: false,
    skyDayTop: '#FFF9E6',
    skyDayBot: '#F7E9C4',
    skyNightTop: '#29221A',
    skyNightBot: '#3E3326',
    floorTop: '#E8DEC8',
    floorBot: '#D4C5A9',
    wallColor: '#FFFDF5',
    wallTrim: '#D97706',
    portals: [{ id: 'exit-bank', x: 110, width: 110, labelVi: 'Ra Khu Nhà Ga', labelZh: '出去', emoji: '◀', targetScene: 'street_station', targetX: 2060, style: 'exit', accent: '#D97706' }],
    stations: [
      { id: 'st-bank-counter', x: 680, yLane: 0.3, labelVi: 'Quầy Tiết Kiệm & Lãi Suất Streak', labelZh: '竹币储蓄柜台', emoji: '🏦', accent: '#D97706', action: 'open_city_bank' },
    ],
    npcs: [
      {
        id: 'int-bank-teller',
        name: 'Giao Dịch Viên Kim Ngọc',
        roleVi: 'Ngân Hàng Ngọc Bảo',
        streak: 185,
        x: 920,
        lane: 0.24,
        walkSpeed: 0,
        walkRange: 0,
        avatar: { hairStyle: 'bob', hairColor: '#6B3E26', outfit: 'blazer_cream', glasses: 'monocle_gold' },
        phrases: [{ zh: '欢迎来到玉宝银行！今天领竹币利息吧！', py: 'Huān yíng lái dào Yù bǎo yín háng! Jīn tiān lǐng zhú bì lì xī ba!', vi: 'Chào mừng tới Ngân Hàng Ngọc Bảo! Nhận lãi suất Xu hôm nay nào!' }],
        actionOnTalk: 'open_city_bank',
      },
    ],
  },

  int_cathedral: {
    id: 'int_cathedral',
    kind: 'interior',
    nameVi: 'Thánh Đường Ngọc Bảo',
    nameZh: '',
    subtitleVi: 'Không gian thánh đường yên bình rực rỡ kính màu — thắp nến gửi lời chúc bình an.',
    width: 1480,
    allowVehicles: false,
    skyDayTop: '#F3EEE6',
    skyDayBot: '#E6DCCC',
    skyNightTop: '#1E233A',
    skyNightBot: '#2E3452',
    floorTop: '#EFE7D8',
    floorBot: '#D8CCB8',
    wallColor: '#F7F1E6',
    wallTrim: '#C99A49',
    portals: [
      { id: 'exit-cathedral', x: 110, width: 110, labelVi: 'Ra Phố Văn Hóa', labelZh: '', emoji: '◀', targetScene: 'street_culture', targetX: 1520, style: 'exit', accent: '#4F6D9A' },
    ],
    stations: [
      { id: 'st-cathedral-candle', x: 740, yLane: 0.34, labelVi: 'Bàn Thắp Nến Cầu Bình An', labelZh: '', emoji: '🕯️', accent: '#C99A49', action: 'open_cathedral_bless' },
    ],
    npcs: [
      {
        id: 'int-cathedral-host',
        name: 'Cha Minh Tâm',
        roleVi: 'Trông coi Thánh Đường Ngọc Bảo',
        streak: 365,
        x: 960,
        lane: 0.25,
        walkSpeed: 0,
        walkRange: 0,
        avatar: { gender: 'male', hairStyle: 'side_part', hairColor: '#7C7484', outfit: 'royal_scholar', glasses: 'round_scholar' },
        phrases: [
          { zh: '', py: '', vi: 'Chúc bạn một ngày thật an lành! Hãy thắp một ngọn nến nhỏ và gửi điều ước tốt đẹp nhé.' },
        ],
        actionOnTalk: 'open_cathedral_bless',
      },
    ],
  },

  street_entertainment: {
    id: 'street_entertainment',
    kind: 'street',
    nameVi: 'Khu Giải Trí Ngọc Bảo',
    nameZh: '',
    subtitleVi: 'Rạp Chiếu Phim YouTube · Quán Café Nhạc 3 Tầng · Vòng Quay Tiếng Trung',
    width: 3600,
    allowVehicles: true,
    skyDayTop: '#A8D8FF',
    skyDayBot: '#FFEAF4',
    skyNightTop: '#161C38',
    skyNightBot: '#3B285C',
    floorTop: '#EAE4DA',
    floorBot: '#D6CEC0',
    specialDeco: 'plaza_fountain',
    portals: [
      { id: 'gate-ent-to-plaza', x: 96, width: 110, labelVi: 'Về Quảng Trường Ngọc Bảo', labelZh: '', emoji: '⛲', targetScene: 'street_plaza', targetX: 1860, style: 'gate', accent: '#EE5270' },
      { id: 'gate-ent-to-shopping', x: 3500, width: 110, labelVi: 'Sang Phố Mua Sắm', labelZh: '', emoji: '🛍️', targetScene: 'street_shopping', targetX: 240, style: 'gate', accent: '#F59414' },
    ],
    stations: [
      { id: 'ent-cinema', x: 960, yLane: 0.14, labelVi: 'Rạp Chiếu Phim YouTube', labelZh: '', emoji: '🎬', accent: '#E11D48', action: 'open_cinema' },
      { id: 'ent-music-cafe', x: 1860, yLane: 0.14, labelVi: 'Quán Café Nhạc 3 Tầng (Jukebox)', labelZh: '', emoji: '☕', accent: '#0D9488', action: 'open_music_cafe' },
      { id: 'ent-lucky-wheel', x: 2760, yLane: 0.14, labelVi: 'Vòng Quay Tiếng Trung', labelZh: '', emoji: '🎡', accent: '#F59E0B', action: 'open_lucky_wheel' },
    ],
    npcs: [
      {
        id: 'ent-cinema-host',
        name: 'Chị Thảo Soát Vé',
        roleVi: 'Quản lý Rạp Chiếu Phim',
        streak: 92,
        x: 1120,
        lane: 0.18,
        walkSpeed: 0,
        walkRange: 0,
        avatar: { hairStyle: 'ponytail', hairColor: '#2F2438', outfit: 'qipao_red' },
        phrases: [
          { zh: '', py: '', vi: 'Chào mừng tới Rạp Chiếu Phim! Phòng Công Cộng luôn phát đúng lịch đồng bộ.' },
          { zh: '', py: '', vi: 'Bạn cũng có thể mở Phòng Riêng để cùng bạn bè chọn video YouTube yêu thích!' },
          { zh: '', py: '', vi: 'Nhớ bấm nút Xem để bật âm thanh trình phát nhé!' },
          { zh: '', py: '', vi: 'Chúc bạn có những phút giây thư giãn thật vui tại Khu Giải Trí!' },
        ],
        actionOnTalk: 'open_cinema',
      },
      {
        id: 'ent-cafe-barista',
        name: 'Anh Minh Pha Chế',
        roleVi: 'Chủ Quán Café Nhạc 3 Tầng',
        streak: 140,
        x: 2020,
        lane: 0.18,
        walkSpeed: 0,
        walkRange: 0,
        avatar: { gender: 'male', hairStyle: 'side_part', hairColor: '#4A3128', outfit: 'detective_trench' },
        phrases: [
          { zh: '', py: '', vi: 'Quán Café có 3 tầng ngồi ngắm phố, tầng thượng buổi tối cực chill luôn!' },
          { zh: '', py: '', vi: 'Bỏ 20 Xu vào máy hát Jukebox để chọn bản nhạc yêu thích cho cả quán nghe nha!' },
          { zh: '', py: '', vi: 'Nhạc nền do tác giả Chenliu tự sáng tác dành riêng cho Yubao World đó!' },
          { zh: '', py: '', vi: 'Mời bạn chọn bàn ngồi trò chuyện cùng bạn bè nhé!' },
        ],
        actionOnTalk: 'open_music_cafe',
      },
    ],
  },

  int_temple: {
    id: 'int_temple',
    kind: 'interior',
    nameVi: 'Chính Điện Đại Bảo Tự',
    nameZh: '',
    subtitleVi: 'Chính điện trang nghiêm hương trầm dịu nhẹ — dâng hoa sen & rút quẻ bình an.',
    width: 1480,
    allowVehicles: false,
    skyDayTop: '#FBF1DF',
    skyDayBot: '#EED6B2',
    skyNightTop: '#261B1A',
    skyNightBot: '#3A2824',
    floorTop: '#D9A773',
    floorBot: '#BD8652',
    wallColor: '#FAF0DC',
    wallTrim: '#B83232',
    portals: [
      { id: 'exit-temple', x: 110, width: 110, labelVi: 'Ra Phố Văn Hóa', labelZh: '', emoji: '◀', targetScene: 'street_culture', targetX: 2420, style: 'exit', accent: '#D97706' },
    ],
    stations: [
      { id: 'st-temple-wish', x: 740, yLane: 0.34, labelVi: 'Dâng Hoa Sen & Xin Quẻ Bình An', labelZh: '', emoji: '🪷', accent: '#D97706', action: 'open_temple_wish' },
    ],
    npcs: [
      {
        id: 'int-temple-monk',
        name: 'Sư Thầy Trí Minh',
        roleVi: 'Trụ Trì · Chùa Đại Bảo Tự',
        streak: 500,
        x: 960,
        lane: 0.25,
        walkSpeed: 0,
        walkRange: 0,
        avatar: { gender: 'male', hairStyle: 'boy_short', hairColor: '#3A3238', outfit: 'tang_gold' },
        phrases: [
          { zh: '', py: '', vi: 'Tâm an vạn sự an. Mời thí chủ dâng hoa sen và rút một quẻ chúc lành cho ngày học tập hanh thông.' },
        ],
        actionOnTalk: 'open_temple_wish',
      },
    ],
  },
};
