/**
 * Kiến trúc dữ liệu chuẩn cho Yubao World 2D (Top-Down 2.5D Full-Screen).
 * Hỗ trợ hệ thống Thời Trang & Phụ Kiện Đa Lớp cực sâu (100+ món):
 * - Giới tính (Nam / Nữ), Tông da, Kiểu tóc (14), Màu tóc (10), Kiểu mắt (8), Kiểu mặt (7)
 * - Áo/Váy (14), Quần/Chân váy rời (8), Giày/Chân (8), Set đồ nguyên bộ (8)
 * - Phụ kiện Đầu/Mũ (12), Kính & Mặt (8), Tay trái (9), Tay phải (8), 2 Tay (6), Phụ kiện lưng (11), Hào quang (9)
 * - 5 Loài Pet + 4 Trang phục Pet + 8 Kiến trúc Nhà Riêng 2D!
 */

import { scaleShopXuPrice } from '../services/shopCatalog';
import {
  normalizeHouseId,
  WORLD_HOUSE_BY_ID,
  WORLD_HOUSES,
  type HouseStyleId,
  type WorldHouseSpec,
} from './housingCatalog';
export { normalizeHouseId, WORLD_HOUSE_BY_ID, WORLD_HOUSES, type HouseStyleId, type WorldHouseSpec };

export type FacingDir = 'down' | 'up' | 'left' | 'right';
export type SpriteDir = 'down' | 'up' | 'side';
export type RiderPose = 'walk' | 'sit_car' | 'ride_bike' | 'ride_moto' | 'float';
export type VehicleControllerKind = 'bike' | 'car' | 'boat' | 'fly';
export type WorldEmote = 'none' | 'wave' | 'dance' | 'heart' | 'cheer';

export type ZoneId = 'plaza' | 'school' | 'shopping' | 'garage' | 'home' | 'park';

export type BuildingKind =
  | 'school_main'
  | 'school_arena'
  | 'shop_hair'
  | 'shop_fashion'
  | 'shop_wings'
  | 'shop_pet'
  | 'garage_showroom'
  | 'boba_cafe'
  | 'home_lot'
  | 'bamboo_garden';

export type PetSpecies =
  | 'panda'
  | 'fox'
  | 'corgi'
  | 'cat'
  | 'rabbit'
  | 'duck'
  | 'parrot'
  | 'turtle'
  | 'hamster'
  | 'dragon';
export type AvatarGender = 'female' | 'male';

export type HairStyleId =
  | 'bob'
  | 'twin_bun'
  | 'ponytail'
  | 'boy_short'
  | 'long_hanfu'
  | 'spiky'
  | 'prince_flow'
  | 'wavy_princess'
  | 'side_part'
  | 'wolf_cut'
  | 'samurai_bun'
  | 'twin_tails'
  | 'hime_cut'
  | 'braid_crown';

export type EyeStyleId =
  | 'bright'
  | 'gentle'
  | 'star'
  | 'cool'
  | 'cat_eye'
  | 'wink'
  | 'sleepy'
  | 'ruby_sparkle';

export type FaceStyleId =
  | 'smile'
  | 'cat_mouth'
  | 'smirk'
  | 'surprised'
  | 'blush_freckles'
  | 'cherry_lips'
  | 'bandage_cheek';

export type OutfitId =
  | 'modern_mint'
  | 'hanfu_blue'
  | 'hanfu_sakura'
  | 'qipao_red'
  | 'tang_gold'
  | 'school_navy'
  | 'kungfu_jade'
  | 'street_pink'
  | 'street_cyber'
  | 'royal_scholar'
  | 'hoodie_panda'
  | 'blazer_cream'
  | 'kimono_indigo'
  | 'sweater_bear'
  | 'dunhuang_silk'
  | 'cheongsam_jade'
  | 'hanfu_midnight'
  | 'detective_trench'
  | 'sporty_panda'
  | 'maid_cafe_rose';

export type BottomStyleId =
  | 'match_top'
  | 'jeans_blue'
  | 'cargo_black'
  | 'pleated_white'
  | 'pleated_plaid'
  | 'hanfu_skirt_jade'
  | 'shorts_khaki'
  | 'wide_slacks';

export type ShoesStyleId =
  | 'sneakers'
  | 'cloth_black'
  | 'embroidered_red'
  | 'boots_yellow'
  | 'high_boots_white'
  | 'roller_skates'
  | 'cyber_kicks'
  | 'cloud_sandals';

export type GlassesStyleId =
  | 'none'
  | 'round_scholar'
  | 'cool_shades'
  | 'star_glasses'
  | 'heart_blush'
  | 'monocle_gold'
  | 'cyber_visor'
  | 'fox_mask_side';

export type HatStyleId =
  | 'none'
  | 'crown'
  | 'bamboo_hat'
  | 'zhuangyuan_hat'
  | 'sakura_bow'
  | 'bunny_ears'
  | 'dragon_band'
  | 'cat_ears_bell'
  | 'beret_cream'
  | 'cap_street'
  | 'halo_angel'
  | 'panda_hood';

export type BackAccessoryId =
  | 'none'
  | 'jade_fairy'
  | 'angel_white'
  | 'paper_crane'
  | 'phoenix_gold'
  | 'devil_violet'
  | 'mech_jetpack'
  | 'bamboo_backpack'
  | 'ribbon_celestial'
  | 'sword_back'
  | 'panda_plush_bag';

export type AuraStyleId =
  | 'none'
  | 'bamboo_leaves'
  | 'golden_stars'
  | 'sakura_petals'
  | 'frost_crystals'
  | 'dragon_flames'
  | 'rainbow_hearts'
  | 'jade_runes'
  | 'music_notes'
  | 'phoenix_rings'
  | 'butterfly_dream'
  | 'galaxy_orbit';

export type VehicleTrailId =
  | 'none'
  | 'rainbow_neon'
  | 'sakura_drift'
  | 'cyber_lightning'
  | 'dragon_flame'
  | 'galaxy_stars'
  | 'bamboo_breeze'
  | 'heart_ribbon'
  | 'firework_sparks'
  | 'jade_lotus';

export type LeftPropId =
  | 'none'
  | 'boba_tea'
  | 'red_lantern'
  | 'paper_fan'
  | 'tanghulu'
  | 'jade_flute'
  | 'plush_panda'
  | 'magic_wand'
  | 'camera_retro';

export type RightPropId =
  | 'none'
  | 'wooden_sword'
  | 'scroll_calligraphy'
  | 'pink_umbrella'
  | 'bouquet_rose'
  | 'shield_jade'
  | 'coffee_cup'
  | 'microphone_star';

export type TwoHandPropId =
  | 'none'
  | 'pipa_lute'
  | 'guzheng_mini'
  | 'giant_plush_bao'
  | 'electric_guitar'
  | 'bamboo_staff';

// HouseStyleId được chuyển sang ./housingCatalog (10 nhà mới theo Phần C — bỏ 8 mẫu cũ).

export interface ChibiAvatarConfig {
  gender: AvatarGender;
  skinColor: string;
  hairStyle: HairStyleId;
  hairColor: string;
  eyeStyle: EyeStyleId;
  faceStyle: FaceStyleId;
  outfit: OutfitId;
  bottom: BottomStyleId;
  shoes: ShoesStyleId;
  glasses: GlassesStyleId;
  hat: HatStyleId;
  wing: BackAccessoryId;
  aura: AuraStyleId;
  /** Hiệu ứng vệt chạy xe (bán trong SHOP & Gara) */
  vehicleTrail: VehicleTrailId;
  /** Phụ kiện cầm tay trái nhân vật (bên phải màn hình khi nhìn Trước, tự đảo sang trái khi quay Sau) */
  prop: LeftPropId;
  /** Phụ kiện cầm tay phải nhân vật (bên trái màn hình khi nhìn Trước, tự đảo sang phải khi quay Sau) */
  rightProp: RightPropId;
  /** Phụ kiện cầm 2 tay (ôm đàn, ôm gấu, trường côn...) */
  twoHandProp: TwoHandPropId;
  petSpecies: PetSpecies;
  petSkin: 'classic' | 'tet_red' | 'kungfu' | 'moon_god' | 'bow_pastel' | 'explorer_pack';
  houseStyle: HouseStyleId;
}

export const DEFAULT_FEMALE_AVATAR: ChibiAvatarConfig = {
  gender: 'female',
  skinColor: '#FFE4D0',
  hairStyle: 'twin_bun',
  hairColor: '#3B2832',
  eyeStyle: 'bright',
  faceStyle: 'smile',
  outfit: 'hanfu_blue',
  bottom: 'match_top',
  shoes: 'embroidered_red',
  glasses: 'none',
  hat: 'none',
  wing: 'none',
  aura: 'none',
  vehicleTrail: 'none',
  prop: 'boba_tea',
  rightProp: 'none',
  twoHandProp: 'none',
  petSpecies: 'panda',
  petSkin: 'classic',
  houseStyle: 'leu_tranh_nho',
};

export const DEFAULT_MALE_AVATAR: ChibiAvatarConfig = {
  gender: 'male',
  skinColor: '#FCE0C8',
  hairStyle: 'boy_short',
  hairColor: '#2B2433',
  eyeStyle: 'bright',
  faceStyle: 'smile',
  outfit: 'hanfu_blue',
  bottom: 'match_top',
  shoes: 'cloth_black',
  glasses: 'none',
  hat: 'none',
  wing: 'none',
  aura: 'none',
  vehicleTrail: 'none',
  prop: 'paper_fan',
  rightProp: 'none',
  twoHandProp: 'none',
  petSpecies: 'panda',
  petSkin: 'classic',
  houseStyle: 'leu_tranh_nho',
};

export const DEFAULT_CHIBI_AVATAR: ChibiAvatarConfig = DEFAULT_FEMALE_AVATAR;

export function presetAvatarForGender(gender: AvatarGender): ChibiAvatarConfig {
  return gender === 'male' ? { ...DEFAULT_MALE_AVATAR } : { ...DEFAULT_FEMALE_AVATAR };
}

export type CosmeticCategory =
  | 'gender'
  | 'hairStyle'
  | 'hairColor'
  | 'skinColor'
  | 'eyeStyle'
  | 'faceStyle'
  | 'outfit'
  | 'bottom'
  | 'shoes'
  | 'hat'
  | 'glasses'
  | 'wing'
  | 'aura'
  | 'vehicleTrail'
  | 'prop'
  | 'rightProp'
  | 'twoHandProp'
  | 'petSpecies'
  | 'petSkin';

export interface CosmeticCatalogItem {
  id: string;
  category: CosmeticCategory;
  shopKind: 'shop_hair' | 'shop_fashion' | 'shop_wings' | 'shop_pet';
  nameVi: string;
  nameZh: string;
  swatch?: string;
  emoji: string;
  priceXu: number;
  tag?: string;
}

export interface OutfitBundleSet {
  id: string;
  nameVi: string;
  nameZh: string;
  emoji: string;
  priceXu: number;
  tag: string;
  descVi: string;
  patch: Partial<ChibiAvatarConfig>;
}

const RAW_WORLD_OUTFIT_SETS: OutfitBundleSet[] = [
  {
    id: 'set_hanfu_lotus',
    nameVi: 'Set Tiên Tử Thanh Liên',
    nameZh: '青莲仙子套装',
    emoji: '🌸',
    priceXu: 480,
    tag: '5 món · Cổ phong',
    descVi: 'Tóc dài cổ trang · Hán phục Thanh Ngọc · Dải lụa tiên · Sáo trúc · Hào quang lá tre',
    patch: {
      hairStyle: 'long_hanfu',
      outfit: 'hanfu_blue',
      bottom: 'hanfu_skirt_jade',
      shoes: 'cloud_sandals',
      wing: 'ribbon_celestial',
      prop: 'jade_flute',
      rightProp: 'none',
      twoHandProp: 'none',
      aura: 'bamboo_leaves',
    },
  },
  {
    id: 'set_prince_jade',
    nameVi: 'Set Công Tử Kiếm Khách',
    nameZh: '白玉剑客套装',
    emoji: '⚔️',
    priceXu: 520,
    tag: '5 món · Nam Hot',
    descVi: 'Tóc Công tử · Võ phục Ngọc · Kiếm đeo lưng · Quạt xếp + Kiếm gỗ đào · Nón lá tre',
    patch: {
      hairStyle: 'prince_flow',
      outfit: 'kungfu_jade',
      bottom: 'wide_slacks',
      shoes: 'cloth_black',
      hat: 'bamboo_hat',
      wing: 'sword_back',
      prop: 'paper_fan',
      rightProp: 'wooden_sword',
      twoHandProp: 'none',
    },
  },
  {
    id: 'set_street_cyber',
    nameVi: 'Set Chiến Binh Cyber Neon',
    nameZh: '赛博霓虹套装',
    emoji: '⚡',
    priceXu: 620,
    tag: '6 món · Cực ngầu',
    descVi: 'Tóc Wolf Cut · Áo Cyber · Quần Cargo · Giày Cyber · Kính Visor · Phản lực + Guitar điện',
    patch: {
      hairStyle: 'wolf_cut',
      outfit: 'street_cyber',
      bottom: 'cargo_black',
      shoes: 'cyber_kicks',
      glasses: 'cyber_visor',
      wing: 'mech_jetpack',
      twoHandProp: 'electric_guitar',
      aura: 'jade_runes',
    },
  },
  {
    id: 'set_sakura_idol',
    nameVi: 'Set Idol Hoa Anh Đào',
    nameZh: '樱花偶像套装',
    emoji: '🌸',
    priceXu: 540,
    tag: '6 món · Dễ thương',
    descVi: 'Tóc 2 bím dài · Hoodie Đào · Váy xếp ly · Patin hồng · Tai mèo chuông · Micro + Hoa đào',
    patch: {
      hairStyle: 'twin_tails',
      outfit: 'street_pink',
      bottom: 'pleated_white',
      shoes: 'roller_skates',
      hat: 'cat_ears_bell',
      rightProp: 'microphone_star',
      prop: 'boba_tea',
      twoHandProp: 'none',
      aura: 'music_notes',
    },
  },
  {
    id: 'set_academy_ace',
    nameVi: 'Set Học Bá Học Viện',
    nameZh: '学院学霸套装',
    emoji: '🎓',
    priceXu: 360,
    tag: '5 món · Thanh lịch',
    descVi: 'Vest kem quý tộc · Váy kẻ caro / Quần âu · Kính học giả · Mũ nồi · Balo tre + Cuộn sách',
    patch: {
      outfit: 'blazer_cream',
      bottom: 'pleated_plaid',
      shoes: 'high_boots_white',
      hat: 'beret_cream',
      glasses: 'round_scholar',
      wing: 'bamboo_backpack',
      rightProp: 'scroll_calligraphy',
      twoHandProp: 'none',
    },
  },
  {
    id: 'set_royal_emperor',
    nameVi: 'Set Trạng Nguyên Hoàng Gia',
    nameZh: '状元皇朝套装',
    emoji: '👑',
    priceXu: 880,
    tag: '6 món · Huyền thoại',
    descVi: 'Áo bào Trạng Nguyên · Mũ Trạng Nguyên · Cánh Phượng Hoàng · Hào quang Sao · Đàn Tỳ Bà',
    patch: {
      outfit: 'royal_scholar',
      bottom: 'match_top',
      shoes: 'embroidered_red',
      hat: 'zhuangyuan_hat',
      wing: 'phoenix_gold',
      aura: 'golden_stars',
      twoHandProp: 'pipa_lute',
    },
  },
  {
    id: 'set_panda_cozy',
    nameVi: 'Set Gấu Trúc Bông Ấm Áp',
    nameZh: '软萌熊猫套装',
    emoji: '🐼',
    priceXu: 440,
    tag: '5 món · Siêu cưng',
    descVi: 'Hoodie Gấu Trúc · Mũ Gấu Trúc · Balo Gấu · Ôm Gấu Bao khổng lồ · Trái tim cầu vồng',
    patch: {
      outfit: 'hoodie_panda',
      bottom: 'shorts_khaki',
      shoes: 'sneakers',
      hat: 'panda_hood',
      wing: 'panda_plush_bag',
      twoHandProp: 'giant_plush_bao',
      aura: 'rainbow_hearts',
    },
  },
  {
    id: 'set_kungfu_master',
    nameVi: 'Set Tông Sư Võ Đạo',
    nameZh: '武道宗师套装',
    emoji: '🔥',
    priceXu: 590,
    tag: '5 món · Võ hiệp',
    descVi: 'Tóc kiếm khách · Đường trang vàng · Băng đô Rồng · Trường côn tre 2 tay · Hỏa diễm long',
    patch: {
      hairStyle: 'samurai_bun',
      outfit: 'tang_gold',
      bottom: 'wide_slacks',
      shoes: 'cloth_black',
      hat: 'dragon_band',
      twoHandProp: 'bamboo_staff',
      aura: 'dragon_flames',
    },
  },
];

export const WORLD_OUTFIT_SETS: OutfitBundleSet[] = RAW_WORLD_OUTFIT_SETS.map((s) => ({
  ...s,
  priceXu: s.priceXu > 0 ? scaleShopXuPrice(s.priceXu, s.id) : 0,
}));

// 8 mẫu nhà cũ đã được bỏ và thay bằng 10 loại nhà mới tại ./housingCatalog (re-export đầu file).

const RAW_WORLD_COSMETICS: CosmeticCatalogItem[] = [
  // =========================================================================
  // 1. SALON TÓC & GƯƠNG MẶT (shop_hair)
  // =========================================================================
  { id: 'male', category: 'gender', shopKind: 'shop_fashion', nameVi: 'Nhân vật Nam', nameZh: '', emoji: '👦', priceXu: 0, tag: 'Đổi tại Shop Thời Trang' },
  { id: 'female', category: 'gender', shopKind: 'shop_fashion', nameVi: 'Nhân vật Nữ', nameZh: '', emoji: '👧', priceXu: 0, tag: 'Đổi tại Shop Thời Trang' },

  // 14 Kiểu tóc (Nam & Nữ đa dạng)
  { id: 'boy_short', category: 'hairStyle', shopKind: 'shop_hair', nameVi: 'Nam 7/3 Lãng Tử', nameZh: '清爽短发', emoji: '👦', priceXu: 0, tag: 'Miễn phí' },
  { id: 'spiky', category: 'hairStyle', shopKind: 'shop_hair', nameVi: 'Nam Cá Tính', nameZh: '酷炫碎发', emoji: '⚡', priceXu: 0, tag: 'Miễn phí' },
  { id: 'side_part', category: 'hairStyle', shopKind: 'shop_hair', nameVi: 'Nam Rẽ Ngôi Hàn', nameZh: '韩系分头', emoji: '✨', priceXu: 110, tag: 'Mới' },
  { id: 'wolf_cut', category: 'hairStyle', shopKind: 'shop_hair', nameVi: 'Tóc Wolf Cut Ngầu', nameZh: '狼尾潮流发', emoji: '🐺', priceXu: 160, tag: 'Hot' },
  { id: 'samurai_bun', category: 'hairStyle', shopKind: 'shop_hair', nameVi: 'Búi Kiếm Khách', nameZh: '侠客束发', emoji: '⚔️', priceXu: 180, tag: 'Mới' },
  { id: 'prince_flow', category: 'hairStyle', shopKind: 'shop_hair', nameVi: 'Công Tử Cổ Trang', nameZh: '公子长发', emoji: '🎋', priceXu: 200, tag: 'Nam Hot' },
  { id: 'twin_bun', category: 'hairStyle', shopKind: 'shop_hair', nameVi: 'Búi Na Tra', nameZh: '双丸子头', emoji: '🎀', priceXu: 0, tag: 'Miễn phí' },
  { id: 'bob', category: 'hairStyle', shopKind: 'shop_hair', nameVi: 'Tóc Bob Ngắn', nameZh: '波波头', emoji: '✂️', priceXu: 0, tag: 'Miễn phí' },
  { id: 'ponytail', category: 'hairStyle', shopKind: 'shop_hair', nameVi: 'Đuôi Ngựa Cao', nameZh: '高马尾', emoji: '🌟', priceXu: 120 },
  { id: 'twin_tails', category: 'hairStyle', shopKind: 'shop_hair', nameVi: 'Hai Bím Đuôi Dài', nameZh: '双马尾', emoji: '🍬', priceXu: 150, tag: 'Mới' },
  { id: 'hime_cut', category: 'hairStyle', shopKind: 'shop_hair', nameVi: 'Tóc Hime Tiểu Thư', nameZh: '姬发式', emoji: '🌸', priceXu: 170, tag: 'Mới' },
  { id: 'braid_crown', category: 'hairStyle', shopKind: 'shop_hair', nameVi: 'Tết Vương Miện', nameZh: '编发皇冠', emoji: '💐', priceXu: 190, tag: 'Mới' },
  { id: 'wavy_princess', category: 'hairStyle', shopKind: 'shop_hair', nameVi: 'Xoăn Công Chúa', nameZh: '波浪公主发', emoji: '👑', priceXu: 200, tag: 'Nữ Hot' },
  { id: 'long_hanfu', category: 'hairStyle', shopKind: 'shop_hair', nameVi: 'Tóc Dài Cổ Trang', nameZh: '古风长发', emoji: '🌸', priceXu: 240, tag: 'Hot' },

  // 5 Tông da
  { id: '#FFF0E6', category: 'skinColor', shopKind: 'shop_hair', nameVi: 'Sứ trắng mịn', nameZh: '瓷白', swatch: '#FFF0E6', emoji: '●', priceXu: 0 },
  { id: '#FFE8D8', category: 'skinColor', shopKind: 'shop_hair', nameVi: 'Trắng sáng', nameZh: '白皙', swatch: '#FFE8D8', emoji: '●', priceXu: 0 },
  { id: '#FFE0C8', category: 'skinColor', shopKind: 'shop_hair', nameVi: 'Hồng hào', nameZh: '自然粉', swatch: '#FFE0C8', emoji: '●', priceXu: 0 },
  { id: '#F3C7A2', category: 'skinColor', shopKind: 'shop_hair', nameVi: 'Nắng ấm', nameZh: '小麦暖', swatch: '#F3C7A2', emoji: '●', priceXu: 0 },
  { id: '#DBA47B', category: 'skinColor', shopKind: 'shop_hair', nameVi: 'Mật ong khỏe', nameZh: '健康蜜糖', swatch: '#DBA47B', emoji: '●', priceXu: 0 },

  // 10 Màu tóc
  { id: '#2B2433', category: 'hairColor', shopKind: 'shop_hair', nameVi: 'Đen huyền', nameZh: '墨黑', swatch: '#2B2433', emoji: '●', priceXu: 0 },
  { id: '#362730', category: 'hairColor', shopKind: 'shop_hair', nameVi: 'Đen nâu', nameZh: '栗黑', swatch: '#362730', emoji: '●', priceXu: 0 },
  { id: '#6B3E26', category: 'hairColor', shopKind: 'shop_hair', nameVi: 'Nâu hạt dẻ', nameZh: '栗棕', swatch: '#6B3E26', emoji: '●', priceXu: 0 },
  { id: '#C49A74', category: 'hairColor', shopKind: 'shop_hair', nameVi: 'Nâu trà sữa', nameZh: '奶茶棕', swatch: '#C49A74', emoji: '●', priceXu: 70 },
  { id: '#E07A9A', category: 'hairColor', shopKind: 'shop_hair', nameVi: 'Hồng anh đào', nameZh: '樱花粉', swatch: '#E07A9A', emoji: '●', priceXu: 80 },
  { id: '#A63A50', category: 'hairColor', shopKind: 'shop_hair', nameVi: 'Đỏ rượu vang', nameZh: '酒红色', swatch: '#A63A50', emoji: '●', priceXu: 90 },
  { id: '#3D7BC8', category: 'hairColor', shopKind: 'shop_hair', nameVi: 'Xanh bầu trời', nameZh: '晴空蓝', swatch: '#3D7BC8', emoji: '●', priceXu: 80 },
  { id: '#279B82', category: 'hairColor', shopKind: 'shop_hair', nameVi: 'Xanh ngọc bích', nameZh: '翡翠绿', swatch: '#279B82', emoji: '●', priceXu: 90 },
  { id: '#8D72CC', category: 'hairColor', shopKind: 'shop_hair', nameVi: 'Tím oải hương', nameZh: '薰衣草紫', swatch: '#8D72CC', emoji: '●', priceXu: 110 },
  { id: '#E5B24C', category: 'hairColor', shopKind: 'shop_hair', nameVi: 'Vàng mật ong', nameZh: '蜂蜜金', swatch: '#E5B24C', emoji: '●', priceXu: 80 },
  { id: '#ECE8F5', category: 'hairColor', shopKind: 'shop_hair', nameVi: 'Bạch kim', nameZh: '月光银', swatch: '#ECE8F5', emoji: '●', priceXu: 150 },

  // 8 Kiểu mắt
  { id: 'bright', category: 'eyeStyle', shopKind: 'shop_hair', nameVi: 'Mắt to long lanh', nameZh: '灵动大眼', emoji: '👀', priceXu: 0 },
  { id: 'gentle', category: 'eyeStyle', shopKind: 'shop_hair', nameVi: 'Mắt cười dịu dàng', nameZh: '温柔笑眼', emoji: '😊', priceXu: 60 },
  { id: 'star', category: 'eyeStyle', shopKind: 'shop_hair', nameVi: 'Mắt lấp lánh sao', nameZh: '星星眼', emoji: '✨', priceXu: 150 },
  { id: 'cool', category: 'eyeStyle', shopKind: 'shop_hair', nameVi: 'Mắt lạnh lùng', nameZh: '高冷眼神', emoji: '😎', priceXu: 120 },
  { id: 'cat_eye', category: 'eyeStyle', shopKind: 'shop_hair', nameVi: 'Mắt mèo sắc sảo', nameZh: '魅惑猫眼', emoji: '🐱', priceXu: 140, tag: 'Mới' },
  { id: 'wink', category: 'eyeStyle', shopKind: 'shop_hair', nameVi: 'Nháy mắt tinh nghịch', nameZh: '俏皮眨眼', emoji: '😉', priceXu: 110, tag: 'Mới' },
  { id: 'sleepy', category: 'eyeStyle', shopKind: 'shop_hair', nameVi: 'Mắt lơ mơ dễ thương', nameZh: '慵懒萌眼', emoji: '😌', priceXu: 100, tag: 'Mới' },
  { id: 'ruby_sparkle', category: 'eyeStyle', shopKind: 'shop_hair', nameVi: 'Mắt Hồng Ngọc VIP', nameZh: '红宝石瞳', emoji: '💎', priceXu: 220, tag: 'Hiếm' },

  // 7 Kiểu mặt (Miệng, nốt ruồi, tàn nhang, băng cá nhân)
  { id: 'smile', category: 'faceStyle', shopKind: 'shop_hair', nameVi: 'Cười tươi tự nhiên', nameZh: '元气微笑', emoji: '🙂', priceXu: 0 },
  { id: 'cat_mouth', category: 'faceStyle', shopKind: 'shop_hair', nameVi: 'Miệng mèo :3', nameZh: '可爱猫嘴', emoji: '😺', priceXu: 70, tag: 'Hot' },
  { id: 'smirk', category: 'faceStyle', shopKind: 'shop_hair', nameVi: 'Cười nhếch mép ngầu', nameZh: '自信坏笑', emoji: '😏', priceXu: 80, tag: 'Nam Hot' },
  { id: 'surprised', category: 'faceStyle', shopKind: 'shop_hair', nameVi: 'Miệng tròn đáng yêu', nameZh: '呆萌嘟嘴', emoji: '😮', priceXu: 70 },
  { id: 'blush_freckles', category: 'faceStyle', shopKind: 'shop_hair', nameVi: 'Tàn nhang nắng mai', nameZh: '元气雀斑', emoji: '☀️', priceXu: 90 },
  { id: 'cherry_lips', category: 'faceStyle', shopKind: 'shop_hair', nameVi: 'Môi anh đào + Nốt ruồi', nameZh: '泪痣樱唇', emoji: '🍒', priceXu: 120, tag: 'Mới' },
  { id: 'bandage_cheek', category: 'faceStyle', shopKind: 'shop_hair', nameVi: 'Băng cá nhân má', nameZh: '活力创可贴', emoji: '🩹', priceXu: 90, tag: 'Mới' },

  // =========================================================================
  // 2. TIỆM THỜI TRANG: ÁO · QUẦN/VÁY RỜI · GIÀY/CHÂN · MŨ/ĐẦU (shop_fashion)
  // =========================================================================
  // 14 Áo / Trang phục chính
  { id: 'modern_mint', category: 'outfit', shopKind: 'shop_fashion', nameVi: 'Áo dạo phố Mint', nameZh: '薄荷休闲装', emoji: '👕', priceXu: 0, tag: 'Miễn phí' },
  { id: 'hanfu_blue', category: 'outfit', shopKind: 'shop_fashion', nameVi: 'Hán phục Thanh Ngọc', nameZh: '青丝汉服', emoji: '👘', priceXu: 0, tag: 'Tặng kèm' },
  { id: 'hanfu_sakura', category: 'outfit', shopKind: 'shop_fashion', nameVi: 'Hán phục Hoa Đào', nameZh: '樱花汉服', emoji: '🌸', priceXu: 320, tag: 'Hot' },
  { id: 'qipao_red', category: 'outfit', shopKind: 'shop_fashion', nameVi: 'Sườn xám Hoa Mai', nameZh: '梅花旗袍', emoji: '👗', priceXu: 300, tag: 'Bán chạy' },
  { id: 'tang_gold', category: 'outfit', shopKind: 'shop_fashion', nameVi: 'Đường trang Lễ Hội', nameZh: '金边唐装', emoji: '🏮', priceXu: 340 },
  { id: 'school_navy', category: 'outfit', shopKind: 'shop_fashion', nameVi: 'Đồng phục Học Viện', nameZh: '学院校服', emoji: '🎓', priceXu: 160 },
  { id: 'kungfu_jade', category: 'outfit', shopKind: 'shop_fashion', nameVi: 'Võ phục Kung Fu', nameZh: '翡翠功夫服', emoji: '🥋', priceXu: 240 },
  { id: 'street_pink', category: 'outfit', shopKind: 'shop_fashion', nameVi: 'Hoodie Đào Streetwear', nameZh: '蜜桃卫衣', emoji: '🧥', priceXu: 200 },
  { id: 'hoodie_panda', category: 'outfit', shopKind: 'shop_fashion', nameVi: 'Hoodie Gấu Trúc Bông', nameZh: '熊猫卫衣', emoji: '🐼', priceXu: 240, tag: 'Mới' },
  { id: 'sweater_bear', category: 'outfit', shopKind: 'shop_fashion', nameVi: 'Áo Len Gấu Nâu Ấm', nameZh: '小熊毛衣', emoji: '🧸', priceXu: 210, tag: 'Mới' },
  { id: 'blazer_cream', category: 'outfit', shopKind: 'shop_fashion', nameVi: 'Áo Vest Kem Quý Tộc', nameZh: '奶油西装', emoji: '🤵', priceXu: 290, tag: 'Mới' },
  { id: 'kimono_indigo', category: 'outfit', shopKind: 'shop_fashion', nameVi: 'Áo Khoác Haori Chàm', nameZh: '靛蓝羽织', emoji: '🌊', priceXu: 310, tag: 'Mới' },
  { id: 'street_cyber', category: 'outfit', shopKind: 'shop_fashion', nameVi: 'Áo Khoác Cyber Ngọc', nameZh: '赛博机能风', emoji: '⚡', priceXu: 400, tag: 'Ngầu' },
  { id: 'royal_scholar', category: 'outfit', shopKind: 'shop_fashion', nameVi: 'Áo Bào Trạng Nguyên', nameZh: '状元红袍', emoji: '👑', priceXu: 620, tag: 'Học vị' },
  { id: 'dunhuang_silk', category: 'outfit', shopKind: 'shop_fashion', nameVi: 'Lụa Tiên Đôn Hoàng', nameZh: '敦煌飞天装', emoji: '✨', priceXu: 390, tag: 'Siêu đẹp' },
  { id: 'cheongsam_jade', category: 'outfit', shopKind: 'shop_fashion', nameVi: 'Sườn Xám Ngọc Bích', nameZh: '翡翠旗袍', emoji: '👗', priceXu: 310, tag: 'Thanh lịch' },
  { id: 'hanfu_midnight', category: 'outfit', shopKind: 'shop_fashion', nameVi: 'Hán Phục Tinh Hà Đêm', nameZh: '星河夜汉服', emoji: '🌙', priceXu: 360, tag: 'Hot' },
  { id: 'detective_trench', category: 'outfit', shopKind: 'shop_fashion', nameVi: 'Áo Khoác Thám Tử Cổ Điển', nameZh: '侦探风衣', emoji: '🧥', priceXu: 270, tag: 'Nam Hot' },
  { id: 'sporty_panda', category: 'outfit', shopKind: 'shop_fashion', nameVi: 'Áo Khoác Thể Thao Ngọc Bảo', nameZh: '运动潮服', emoji: '🏃', priceXu: 175, tag: 'Năng động' },
  { id: 'maid_cafe_rose', category: 'outfit', shopKind: 'shop_fashion', nameVi: 'Váy Tiệm Bánh Hoa Hồng', nameZh: '玫瑰甜品裙', emoji: '🎀', priceXu: 290, tag: 'Dễ thương' },

  // 8 Quần & Chân váy rời
  { id: 'match_top', category: 'bottom', shopKind: 'shop_fashion', nameVi: 'Mặc định theo áo', nameZh: '默认搭配', emoji: '✨', priceXu: 0 },
  { id: 'jeans_blue', category: 'bottom', shopKind: 'shop_fashion', nameVi: 'Quần Jean Xanh', nameZh: '牛仔长裤', emoji: '👖', priceXu: 90, tag: 'Mới' },
  { id: 'cargo_black', category: 'bottom', shopKind: 'shop_fashion', nameVi: 'Quần Túi Hộp Đen', nameZh: '工装黑裤', emoji: '🖤', priceXu: 120, tag: 'Street' },
  { id: 'shorts_khaki', category: 'bottom', shopKind: 'shop_fashion', nameVi: 'Quần Short Kaki', nameZh: '卡其短裤', emoji: '🩳', priceXu: 80, tag: 'Mới' },
  { id: 'wide_slacks', category: 'bottom', shopKind: 'shop_fashion', nameVi: 'Quần Ống Rộng Lịch Lãm', nameZh: '阔腿长裤', emoji: '🎋', priceXu: 110, tag: 'Mới' },
  { id: 'pleated_white', category: 'bottom', shopKind: 'shop_fashion', nameVi: 'Váy Xếp Ly Trắng', nameZh: '白色百褶裙', emoji: '🤍', priceXu: 110, tag: 'Mới' },
  { id: 'pleated_plaid', category: 'bottom', shopKind: 'shop_fashion', nameVi: 'Váy Kẻ Caro Học Sinh', nameZh: '格子百褶裙', emoji: '🎀', priceXu: 130, tag: 'Hot' },
  { id: 'hanfu_skirt_jade', category: 'bottom', shopKind: 'shop_fashion', nameVi: 'Váy Xòe Hán Phục Ngọc', nameZh: '翡翠马面裙', emoji: '👗', priceXu: 180, tag: 'Cổ phong' },

  // 8 Giày & Phụ kiện Chân
  { id: 'sneakers', category: 'shoes', shopKind: 'shop_fashion', nameVi: 'Giày Thể Thao Mint', nameZh: '薄荷运动鞋', emoji: '👟', priceXu: 0 },
  { id: 'cloth_black', category: 'shoes', shopKind: 'shop_fashion', nameVi: 'Giày Vải Cổ Phong', nameZh: '布鞋', emoji: '👞', priceXu: 0 },
  { id: 'embroidered_red', category: 'shoes', shopKind: 'shop_fashion', nameVi: 'Giày Thêu Hoa Đỏ', nameZh: '绣花鞋', emoji: '🩰', priceXu: 0 },
  { id: 'boots_yellow', category: 'shoes', shopKind: 'shop_fashion', nameVi: 'Ủng Vàng Mật Ong', nameZh: '小黄靴', emoji: '🥾', priceXu: 110 },
  { id: 'high_boots_white', category: 'shoes', shopKind: 'shop_fashion', nameVi: 'Bốt Cao Cổ Trắng', nameZh: '白色长靴', emoji: '👢', priceXu: 150, tag: 'Mới' },
  { id: 'roller_skates', category: 'shoes', shopKind: 'shop_fashion', nameVi: 'Giày Patin Hồng', nameZh: '轮滑鞋', emoji: '🛼', priceXu: 210, tag: 'Hot' },
  { id: 'cyber_kicks', category: 'shoes', shopKind: 'shop_fashion', nameVi: 'Sneaker Neon Cyber', nameZh: '赛博跑鞋', emoji: '⚡', priceXu: 220, tag: 'Mới' },
  { id: 'cloud_sandals', category: 'shoes', shopKind: 'shop_fashion', nameVi: 'Hài Mây Tiên Cảnh', nameZh: '云纹仙履', emoji: '☁️', priceXu: 190, tag: 'Cổ phong' },

  // 12 Phụ kiện Đầu / Mũ
  { id: 'none', category: 'hat', shopKind: 'shop_fashion', nameVi: 'Không đội mũ', nameZh: '无帽子', emoji: '🚫', priceXu: 0 },
  { id: 'bamboo_hat', category: 'hat', shopKind: 'shop_fashion', nameVi: 'Nón lá tre cổ phong', nameZh: '竹笠', emoji: '👒', priceXu: 90 },
  { id: 'sakura_bow', category: 'hat', shopKind: 'shop_fashion', nameVi: 'Nơ Hoa Anh Đào', nameZh: '樱花结', emoji: '🎀', priceXu: 100 },
  { id: 'cat_ears_bell', category: 'hat', shopKind: 'shop_fashion', nameVi: 'Tai Mèo Chuông Vàng', nameZh: '铃铛猫耳', emoji: '🐱', priceXu: 150, tag: 'Hot' },
  { id: 'bunny_ears', category: 'hat', shopKind: 'shop_fashion', nameVi: 'Tai thỏ bông', nameZh: '兔耳朵', emoji: '🐰', priceXu: 160 },
  { id: 'beret_cream', category: 'hat', shopKind: 'shop_fashion', nameVi: 'Mũ Nồi Họa Sĩ Kem', nameZh: '奶油贝雷帽', emoji: '🎨', priceXu: 130, tag: 'Mới' },
  { id: 'cap_street', category: 'hat', shopKind: 'shop_fashion', nameVi: 'Mũ Lưỡi Trai Street', nameZh: '潮流棒球帽', emoji: '🧢', priceXu: 120, tag: 'Nam Hot' },
  { id: 'panda_hood', category: 'hat', shopKind: 'shop_fashion', nameVi: 'Mũ Gấu Trúc Bông', nameZh: '熊猫毛绒帽', emoji: '🐼', priceXu: 190, tag: 'Mới' },
  { id: 'dragon_band', category: 'hat', shopKind: 'shop_fashion', nameVi: 'Băng đô Rồng Vàng', nameZh: '龙头带', emoji: '🐉', priceXu: 240 },
  { id: 'halo_angel', category: 'hat', shopKind: 'shop_fashion', nameVi: 'Vòng Thánh Thiên Thần', nameZh: '天使光环', emoji: '😇', priceXu: 360, tag: 'Hiếm' },
  { id: 'zhuangyuan_hat', category: 'hat', shopKind: 'shop_fashion', nameVi: 'Mũ Trạng Nguyên', nameZh: '状元帽', emoji: '🎖️', priceXu: 460, tag: 'Học vị' },
  { id: 'crown', category: 'hat', shopKind: 'shop_fashion', nameVi: 'Vương miện Hoàng kim', nameZh: '皇冠', emoji: '👑', priceXu: 750, tag: 'VIP' },

  // =========================================================================
  // 3. TIỆM PHỤ KIỆN LƯNG, TAY TRÁI, TAY PHẢI, 2 TAY, KÍNH & AURA (shop_wings)
  // =========================================================================
  // 11 Phụ kiện lưng
  { id: 'none', category: 'wing', shopKind: 'shop_wings', nameVi: 'Không đeo phụ kiện lưng', nameZh: '无背饰', emoji: '🚫', priceXu: 0 },
  { id: 'bamboo_backpack', category: 'wing', shopKind: 'shop_wings', nameVi: 'Balo Tre Đựng Sách', nameZh: '书生竹篓', emoji: '🎒', priceXu: 160, tag: 'Mới' },
  { id: 'panda_plush_bag', category: 'wing', shopKind: 'shop_wings', nameVi: 'Balo Gấu Trúc Bông', nameZh: '熊猫背包', emoji: '🐼', priceXu: 220, tag: 'Siêu cưng' },
  { id: 'sword_back', category: 'wing', shopKind: 'shop_wings', nameVi: 'Trường Kiếm Đeo Lưng', nameZh: '古风背剑', emoji: '🗡️', priceXu: 280, tag: 'Nam Hot' },
  { id: 'ribbon_celestial', category: 'wing', shopKind: 'shop_wings', nameVi: 'Dải Lụa Tiên Phiêu Bồng', nameZh: '飞天飘带', emoji: '🎗️', priceXu: 340, tag: 'Cổ phong' },
  { id: 'paper_crane', category: 'wing', shopKind: 'shop_wings', nameVi: 'Cánh Hạc Giấy', nameZh: '千纸鹤翼', emoji: '🪶', priceXu: 360 },
  { id: 'jade_fairy', category: 'wing', shopKind: 'shop_wings', nameVi: 'Cánh Tiên Ngọc Bích', nameZh: '翡翠仙翼', emoji: '🦋', priceXu: 440 },
  { id: 'devil_violet', category: 'wing', shopKind: 'shop_wings', nameVi: 'Cánh Dơi Tím Huyền Bí', nameZh: '暗夜紫翼', emoji: '🦇', priceXu: 460, tag: 'Mới' },
  { id: 'angel_white', category: 'wing', shopKind: 'shop_wings', nameVi: 'Cánh Thiên Thần', nameZh: '天使之翼', emoji: '🕊️', priceXu: 520 },
  { id: 'mech_jetpack', category: 'wing', shopKind: 'shop_wings', nameVi: 'Cánh Phản Lực Cyber', nameZh: '赛博喷射翼', emoji: '🚀', priceXu: 600, tag: 'Mới' },
  { id: 'phoenix_gold', category: 'wing', shopKind: 'shop_wings', nameVi: 'Cánh Phượng Hoàng', nameZh: '金凤羽翼', emoji: '🔥', priceXu: 880, tag: 'VIP' },

  // 9 Hào quang (Aura)
  { id: 'none', category: 'aura', shopKind: 'shop_wings', nameVi: 'Tắt hào quang', nameZh: '无光环', emoji: '🚫', priceXu: 0 },
  { id: 'bamboo_leaves', category: 'aura', shopKind: 'shop_wings', nameVi: 'Lá tre xoay quanh', nameZh: '竹叶环绕', emoji: '🎋', priceXu: 220 },
  { id: 'sakura_petals', category: 'aura', shopKind: 'shop_wings', nameVi: 'Hoa đào rơi', nameZh: '樱花飘舞', emoji: '🌸', priceXu: 300 },
  { id: 'music_notes', category: 'aura', shopKind: 'shop_wings', nameVi: 'Nốt nhạc giai điệu', nameZh: '音符律动', emoji: '🎵', priceXu: 280, tag: 'Mới' },
  { id: 'rainbow_hearts', category: 'aura', shopKind: 'shop_wings', nameVi: 'Trái tim cầu vồng', nameZh: '彩虹爱心', emoji: '💖', priceXu: 340, tag: 'Mới' },
  { id: 'frost_crystals', category: 'aura', shopKind: 'shop_wings', nameVi: 'Bông tuyết băng giá', nameZh: '冰雪晶环', emoji: '❄️', priceXu: 380, tag: 'Mới' },
  { id: 'jade_runes', category: 'aura', shopKind: 'shop_wings', nameVi: 'Trận pháp Ngọc Bích', nameZh: '翡翠法阵', emoji: '🌀', priceXu: 480, tag: 'Mới' },
  { id: 'dragon_flames', category: 'aura', shopKind: 'shop_wings', nameVi: 'Hỏa diễm Long Hồn', nameZh: '烈焰龙魂', emoji: '🔥', priceXu: 560, tag: 'Hot' },
  { id: 'golden_stars', category: 'aura', shopKind: 'shop_wings', nameVi: 'Vòng sao Hoàng kim', nameZh: '星光法阵', emoji: '✨', priceXu: 650, tag: 'Hiếm' },
  { id: 'phoenix_rings', category: 'aura', shopKind: 'shop_wings', nameVi: 'Vòng Lửa Phượng Hoàng', nameZh: '凤凰圣环', emoji: '🔥', priceXu: 720, tag: 'VIP' },
  { id: 'butterfly_dream', category: 'aura', shopKind: 'shop_wings', nameVi: 'Đàn Bướm Mộng Mơ', nameZh: '蝶舞幽梦', emoji: '🦋', priceXu: 420, tag: 'Mới' },
  { id: 'galaxy_orbit', category: 'aura', shopKind: 'shop_wings', nameVi: 'Quỹ Đạo Thiên Hà', nameZh: '星河轨道', emoji: '🪐', priceXu: 680, tag: 'Hiếm' },

  // 10 Hiệu ứng Vệt Chạy Xe (`vehicleTrail` — bán tại SHOP & Gara!)
  { id: 'none', category: 'vehicleTrail', shopKind: 'shop_wings', nameVi: 'Tắt vệt chạy xe', nameZh: '无车尾特效', emoji: '🚫', priceXu: 0 },
  { id: 'rainbow_neon', category: 'vehicleTrail', shopKind: 'shop_wings', nameVi: 'Vệt Cầu Vồng Neon', nameZh: '彩虹霓虹尾焰', emoji: '🌈', priceXu: 260, tag: 'Hot' },
  { id: 'sakura_drift', category: 'vehicleTrail', shopKind: 'shop_wings', nameVi: 'Cánh Hoa Đào Bay Theo Xe', nameZh: '落樱疾风', emoji: '🌸', priceXu: 220, tag: 'Đẹp' },
  { id: 'cyber_lightning', category: 'vehicleTrail', shopKind: 'shop_wings', nameVi: 'Tia Sét Xanh Cyber', nameZh: '赛博雷电', emoji: '⚡', priceXu: 320, tag: 'Ngầu' },
  { id: 'dragon_flame', category: 'vehicleTrail', shopKind: 'shop_wings', nameVi: 'Lửa Rồng Hoàng Kim', nameZh: '金龙烈焰', emoji: '🔥', priceXu: 380, tag: 'VIP' },
  { id: 'galaxy_stars', category: 'vehicleTrail', shopKind: 'shop_wings', nameVi: 'Bụi Sao Ngân Hà', nameZh: '星辰轨迹', emoji: '✨', priceXu: 340, tag: 'Hiếm' },
  { id: 'bamboo_breeze', category: 'vehicleTrail', shopKind: 'shop_wings', nameVi: 'Làn Gió Lá Tre Ngọc', nameZh: '翠竹清风', emoji: '🎋', priceXu: 180, tag: 'Mới' },
  { id: 'heart_ribbon', category: 'vehicleTrail', shopKind: 'shop_wings', nameVi: 'Dải Tim Hồng Lãng Mạn', nameZh: '心动粉带', emoji: '💖', priceXu: 240, tag: 'Dễ thương' },
  { id: 'firework_sparks', category: 'vehicleTrail', shopKind: 'shop_wings', nameVi: 'Tia Pháo Hoa Lễ Hội', nameZh: '庆典烟花', emoji: '🎆', priceXu: 300, tag: 'Lễ hội' },
  { id: 'jade_lotus', category: 'vehicleTrail', shopKind: 'shop_wings', nameVi: 'Sóng Sen Ngọc Đôn Hoàng', nameZh: '碧莲流光', emoji: '🪷', priceXu: 360, tag: 'Cổ phong' },

  // 8 Kính & Phụ kiện Mặt
  { id: 'none', category: 'glasses', shopKind: 'shop_wings', nameVi: 'Không đeo kính', nameZh: '无眼镜', emoji: '🚫', priceXu: 0 },
  { id: 'heart_blush', category: 'glasses', shopKind: 'shop_wings', nameVi: 'Má hồng Trái Tim', nameZh: '爱心腮红', emoji: '💕', priceXu: 90 },
  { id: 'round_scholar', category: 'glasses', shopKind: 'shop_wings', nameVi: 'Kính tròn Học giả', nameZh: '圆眼镜', emoji: '👓', priceXu: 120 },
  { id: 'cool_shades', category: 'glasses', shopKind: 'shop_wings', nameVi: 'Kính râm siêu ngầu', nameZh: '墨镜', emoji: '🕶️', priceXu: 200 },
  { id: 'star_glasses', category: 'glasses', shopKind: 'shop_wings', nameVi: 'Kính Ngôi Sao', nameZh: '星星眼镜', emoji: '⭐', priceXu: 240 },
  { id: 'monocle_gold', category: 'glasses', shopKind: 'shop_wings', nameVi: 'Kính 1 mắt Quý tộc', nameZh: '单片金镜', emoji: '🧐', priceXu: 260, tag: 'Mới' },
  { id: 'cyber_visor', category: 'glasses', shopKind: 'shop_wings', nameVi: 'Kính Visor Cyber', nameZh: '赛博护目镜', emoji: '🤖', priceXu: 320, tag: 'Mới' },
  { id: 'fox_mask_side', category: 'glasses', shopKind: 'shop_wings', nameVi: 'Mặt nạ Hồ Ly đeo lệch', nameZh: '狐狸面具', emoji: '🦊', priceXu: 340, tag: 'Hot' },

  // 9 Phụ kiện Tay Trái (`prop`)
  { id: 'none', category: 'prop', shopKind: 'shop_wings', nameVi: 'Tay trái không', nameZh: '左手空', emoji: '🚫', priceXu: 0 },
  { id: 'boba_tea', category: 'prop', shopKind: 'shop_wings', nameVi: 'Ly Trà Sữa Trân Châu', nameZh: '珍珠奶茶', emoji: '🍵', priceXu: 120 },
  { id: 'tanghulu', category: 'prop', shopKind: 'shop_wings', nameVi: 'Xiên Kẹo Hồ Lô', nameZh: '糖葫芦', emoji: '🍡', priceXu: 100 },
  { id: 'red_lantern', category: 'prop', shopKind: 'shop_wings', nameVi: 'Đèn Lồng Đỏ', nameZh: '红灯笼', emoji: '🏮', priceXu: 180 },
  { id: 'paper_fan', category: 'prop', shopKind: 'shop_wings', nameVi: 'Quạt Xếp Thư Pháp', nameZh: '折扇', emoji: '🎐', priceXu: 200 },
  { id: 'jade_flute', category: 'prop', shopKind: 'shop_wings', nameVi: 'Sáo Trúc Ngọc Bích', nameZh: '翡翠玉笛', emoji: '🎵', priceXu: 220, tag: 'Mới' },
  { id: 'plush_panda', category: 'prop', shopKind: 'shop_wings', nameVi: 'Gấu Bông Mini', nameZh: '迷你玩偶', emoji: '🧸', priceXu: 190, tag: 'Mới' },
  { id: 'magic_wand', category: 'prop', shopKind: 'shop_wings', nameVi: 'Gậy Phép Ánh Sao', nameZh: '星光魔法棒', emoji: '✨', priceXu: 260, tag: 'Hot' },
  { id: 'camera_retro', category: 'prop', shopKind: 'shop_wings', nameVi: 'Máy Ảnh Cổ Điển', nameZh: '复古相机', emoji: '📷', priceXu: 210, tag: 'Mới' },

  // 8 Phụ kiện Tay Phải (`rightProp` — có thể đeo CÙNG LÚC với Tay Trái!)
  { id: 'none', category: 'rightProp', shopKind: 'shop_wings', nameVi: 'Tay phải không', nameZh: '右手空', emoji: '🚫', priceXu: 0 },
  { id: 'coffee_cup', category: 'rightProp', shopKind: 'shop_wings', nameVi: 'Ly Cà Phê Sáng', nameZh: '手冲咖啡', emoji: '☕', priceXu: 110, tag: 'Mới' },
  { id: 'scroll_calligraphy', category: 'rightProp', shopKind: 'shop_wings', nameVi: 'Cuộn Tranh Thư Pháp', nameZh: '书法画卷', emoji: '📜', priceXu: 150, tag: 'Mới' },
  { id: 'bouquet_rose', category: 'rightProp', shopKind: 'shop_wings', nameVi: 'Bó Hoa Hồng Tươi', nameZh: '玫瑰花束', emoji: '💐', priceXu: 180, tag: 'Mới' },
  { id: 'microphone_star', category: 'rightProp', shopKind: 'shop_wings', nameVi: 'Micro Ngôi Sao', nameZh: '星光话筒', emoji: '🎤', priceXu: 200, tag: 'Idol' },
  { id: 'wooden_sword', category: 'rightProp', shopKind: 'shop_wings', nameVi: 'Kiếm Gỗ Đào Cổ Phong', nameZh: '桃木长剑', emoji: '🗡️', priceXu: 240, tag: 'Võ hiệp' },
  { id: 'pink_umbrella', category: 'rightProp', shopKind: 'shop_wings', nameVi: 'Ô Giấy Dầu Hoa Đào', nameZh: '油纸花伞', emoji: '☂️', priceXu: 260, tag: 'Hot' },
  { id: 'shield_jade', category: 'rightProp', shopKind: 'shop_wings', nameVi: 'Khiên Ngọc Bích', nameZh: '翡翠圆盾', emoji: '🛡️', priceXu: 280, tag: 'Mới' },

  // 6 Phụ kiện 2 Tay (`twoHandProp`)
  { id: 'none', category: 'twoHandProp', shopKind: 'shop_wings', nameVi: 'Không cầm đồ 2 tay', nameZh: '无双手饰品', emoji: '🚫', priceXu: 0 },
  { id: 'giant_plush_bao', category: 'twoHandProp', shopKind: 'shop_wings', nameVi: 'Ôm Gấu Bao Khổng Lồ', nameZh: '大抱枕熊猫', emoji: '🐼', priceXu: 280, tag: 'Siêu cưng' },
  { id: 'pipa_lute', category: 'twoHandProp', shopKind: 'shop_wings', nameVi: 'Đàn Tỳ Bà Cổ Phong', nameZh: '古风琵琶', emoji: '🪕', priceXu: 340, tag: 'Cổ phong' },
  { id: 'guzheng_mini', category: 'twoHandProp', shopKind: 'shop_wings', nameVi: 'Đàn Tranh Cổ Cầm', nameZh: '雅韵古琴', emoji: '🎶', priceXu: 360, tag: 'Mới' },
  { id: 'bamboo_staff', category: 'twoHandProp', shopKind: 'shop_wings', nameVi: 'Trường Côn Tre Võ Đạo', nameZh: '青竹长棍', emoji: '🎋', priceXu: 300, tag: 'Võ hiệp' },
  { id: 'electric_guitar', category: 'twoHandProp', shopKind: 'shop_wings', nameVi: 'Guitar Điện Neon', nameZh: '霓虹电吉他', emoji: '🎸', priceXu: 420, tag: 'Ngầu' },

  // =========================================================================
  // 4. TIỆM THÚ CƯNG (shop_pet — 10 Loài Pet & 6 Phụ kiện riêng cho Pet)
  // =========================================================================
  { id: 'panda', category: 'petSpecies', shopKind: 'shop_pet', nameVi: 'Gấu Trúc Bao', nameZh: '玉宝熊猫', emoji: '🐼', priceXu: 0, tag: 'Mặc định' },
  { id: 'cat', category: 'petSpecies', shopKind: 'shop_pet', nameVi: 'Mèo Tam Thể May Mắn', nameZh: '招财三花猫', emoji: '🐱', priceXu: 260, tag: 'Hot' },
  { id: 'corgi', category: 'petSpecies', shopKind: 'shop_pet', nameVi: 'Cún Corgi Bông', nameZh: '小柯基', emoji: '🐕', priceXu: 220 },
  { id: 'rabbit', category: 'petSpecies', shopKind: 'shop_pet', nameVi: 'Thỏ Tuyết Tai Dài', nameZh: '雪白长耳兔', emoji: '🐰', priceXu: 210, tag: 'Mới' },
  { id: 'duck', category: 'petSpecies', shopKind: 'shop_pet', nameVi: 'Vịt Vàng Mũm Mĩm', nameZh: '圆滚滚小黄鸭', emoji: '🦆', priceXu: 190, tag: 'Mới' },
  { id: 'parrot', category: 'petSpecies', shopKind: 'shop_pet', nameVi: 'Vẹt Cầu Vồng Biết Nói', nameZh: '彩虹小鹦鹉', emoji: '🦜', priceXu: 270, tag: 'Mới' },
  { id: 'turtle', category: 'petSpecies', shopKind: 'shop_pet', nameVi: 'Rùa Ngọc Bích Điềm Tĩnh', nameZh: '翡翠小乌龟', emoji: '🐢', priceXu: 200, tag: 'Mới' },
  { id: 'hamster', category: 'petSpecies', shopKind: 'shop_pet', nameVi: 'Hamster Bơ Mật Má Phính', nameZh: '奶油仓鼠', emoji: '🐹', priceXu: 185, tag: 'Mới' },
  { id: 'fox', category: 'petSpecies', shopKind: 'shop_pet', nameVi: 'Cáo Đỏ Tiểu Ly', nameZh: '小红狐', emoji: '🦊', priceXu: 240, tag: 'Hot' },
  { id: 'dragon', category: 'petSpecies', shopKind: 'shop_pet', nameVi: 'Tiểu Long Ngọc Bích', nameZh: '翡翠小龙', emoji: '🐉', priceXu: 580, tag: 'Huyền thoại' },

  { id: 'classic', category: 'petSkin', shopKind: 'shop_pet', nameVi: 'Trang phục Cổ điển', nameZh: '经典装扮', emoji: '🎀', priceXu: 0, tag: 'Miễn phí' },
  { id: 'bow_pastel', category: 'petSkin', shopKind: 'shop_pet', nameVi: 'Nơ Cổ Pastel Ngọt Ngào', nameZh: '粉彩蝴蝶结', emoji: '🎀', priceXu: 160, tag: 'Mới' },
  { id: 'explorer_pack', category: 'petSkin', shopKind: 'shop_pet', nameVi: 'Ba-lô Thám Hiểm Nhí', nameZh: '探险小背包', emoji: '🎒', priceXu: 240, tag: 'Mới' },
  { id: 'tet_red', category: 'petSkin', shopKind: 'shop_pet', nameVi: 'Đường Trang Tết Đỏ', nameZh: '新春红衣', emoji: '🧧', priceXu: 220 },
  { id: 'kungfu', category: 'petSkin', shopKind: 'shop_pet', nameVi: 'Đai Võ Sư Kung Fu', nameZh: '功夫腰带', emoji: '🥋', priceXu: 280 },
  { id: 'moon_god', category: 'petSkin', shopKind: 'shop_pet', nameVi: 'Vầng Trăng Nguyệt Thần', nameZh: '月神光环', emoji: '🌙', priceXu: 520, tag: 'Hiếm' },
];

export const WORLD_COSMETICS: CosmeticCatalogItem[] = RAW_WORLD_COSMETICS.map((c) => ({
  ...c,
  priceXu: c.priceXu > 0 ? scaleShopXuPrice(c.priceXu, c.id) : 0,
}));

export interface ScholarRank {
  titleVi: string;
  titleZh: string;
  badgeEmoji: string;
  color: string;
  bg: string;
  bonusPct: number;
}

/** Tính Học Vị treo trên đầu nhân vật dựa theo số bài đã học trong lõi Yubao. */
export function computeScholarRank(completedLessonCount: number): ScholarRank {
  if (completedLessonCount >= 34) {
    return { titleVi: 'Trạng Nguyên', titleZh: '状元', badgeEmoji: '👑', color: '#B45309', bg: '#FEF3C7', bonusPct: 30 };
  }
  if (completedLessonCount >= 24) {
    return { titleVi: 'Tiến Sĩ', titleZh: '进士', badgeEmoji: '🏮', color: '#9D174D', bg: '#FCE7F3', bonusPct: 20 };
  }
  if (completedLessonCount >= 14) {
    return { titleVi: 'Cử Nhân', titleZh: '举人', badgeEmoji: '🎓', color: '#1D4ED8', bg: '#DBEAFE', bonusPct: 15 };
  }
  if (completedLessonCount >= 6) {
    return { titleVi: 'Tú Tài', titleZh: '秀才', badgeEmoji: '📜', color: '#047857', bg: '#D1FAE5', bonusPct: 10 };
  }
  return { titleVi: 'Học Sinh Mới', titleZh: '新生', badgeEmoji: '🌱', color: '#4B5563', bg: '#F3F4F6', bonusPct: 0 };
}

export function facingToSpriteDir(dir: FacingDir): { spriteDir: SpriteDir; flipX: boolean } {
  if (dir === 'left') return { spriteDir: 'side', flipX: true };
  if (dir === 'right') return { spriteDir: 'side', flipX: false };
  return { spriteDir: dir, flipX: false };
}

import { scopedWorldKey } from '../services/accountSlots';

const AVATAR_STORAGE_KEY = 'yubao-world2d-avatar-v1';
const CHAR_CREATED_KEY = 'yubao-world2d-char-created-v1';

export function hasCompletedCharacterCreation(): boolean {
  try {
    return (
      localStorage.getItem(scopedWorldKey(CHAR_CREATED_KEY)) === '1' ||
      localStorage.getItem(CHAR_CREATED_KEY) === '1'
    );
  } catch {
    return false;
  }
}

export function markCharacterCreated(): void {
  try {
    localStorage.setItem(scopedWorldKey(CHAR_CREATED_KEY), '1');
  } catch {
    // Bỏ qua
  }
}

export function loadSavedChibiAvatar(): ChibiAvatarConfig {
  try {
    const raw = localStorage.getItem(scopedWorldKey(AVATAR_STORAGE_KEY));
    if (!raw) return { ...DEFAULT_CHIBI_AVATAR };
    const parsed = JSON.parse(raw) as Partial<ChibiAvatarConfig>;
    return {
      ...DEFAULT_CHIBI_AVATAR,
      ...parsed,
      houseStyle: normalizeHouseId(parsed.houseStyle),
    };
  } catch {
    return { ...DEFAULT_CHIBI_AVATAR };
  }
}

export function saveChibiAvatar(cfg: ChibiAvatarConfig): void {
  try {
    localStorage.setItem(scopedWorldKey(AVATAR_STORAGE_KEY), JSON.stringify(cfg));
  } catch {
    // Bỏ qua nếu trình duyệt chặn storage
  }
}
