/**
 * Bảng dữ liệu chuẩn 100% theo đặc tả SPEC-CAU-CA-YUBAO.md (bản sửa 2 · 03/12/2026):
 * - 30 loài Cá Sông (Sông + Hồ Tây dùng chung) + 51 loài Cá Biển (gồm 1 Thần Thoại 鲲) = 81 loài
 * - 8 Cần câu (5 Xu + 3 Ngọc), 8 cấp Dây câu, 3 loại Mồi, 3 cấp Túi Câu
 * - Công thức Sức cá, Giá bán theo cỡ, Thanh lực (ô xanh %, số nấc), Hao bền & Sửa cần / Phế liệu.
 */

export type FishZone = 'river' | 'west_lake' | 'sea';
export type FishPool = 'river' | 'sea';
export type FishRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'super_rare' | 'mythic';
export type FishSize = 'small' | 'medium' | 'large' | 'giant';
export type BaitId = 'bait_common' | 'bait_aroma' | 'bait_gold';
export type FishBodyShape =
  | 'carp'
  | 'koi'
  | 'slender'
  | 'eel'
  | 'catfish'
  | 'sturgeon'
  | 'salamander'
  | 'mackerel'
  | 'flatfish'
  | 'squid'
  | 'octopus'
  | 'puffer'
  | 'seahorse'
  | 'reef'
  | 'ray'
  | 'tuna'
  | 'sunfish'
  | 'shark'
  | 'billfish'
  | 'oarfish'
  | 'kun';

export interface FishSpeciesDef {
  id: string;
  index: number;
  pool: FishPool;
  rarity: FishRarity;
  hanzi: string;
  pinyin: string;
  nameVi: string;
  baseXu: number;
  lockedJade: number;
  fixedPrice?: boolean;
  shape: FishBodyShape;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  baseWeightKg: number;
}

export interface FishingRodDef {
  id: string;
  tier: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  nameVi: string;
  nameZh: string;
  pinyin: string;
  power: number;
  currency: 'xu' | 'jade';
  price: number;
  lockedJadeAllowed: boolean;
  maxDurability: number;
  seaAllowed: boolean;
  lookVi: string;
  colorMain: string;
  colorAccent: string;
  glowColor?: string;
}

export interface FishingLineDef {
  id: string;
  tier: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  nameVi: string;
  nameZh: string;
  pinyin: string;
  priceXu: number;
  maxDurability: number;
}

export interface FishingBaitDef {
  id: BaitId;
  nameVi: string;
  nameZh: string;
  pinyin: string;
  priceXu: number;
  priceLockedJade?: number;
  waitMultiplier: number;
  rareMult: number;
  epicMult: number;
  superRareMult: number;
  descVi: string;
}

export interface FishingBagDef {
  id: 'bag_cloth' | 'bag_leather' | 'bag_cooler';
  tier: 1 | 2 | 3;
  nameVi: string;
  nameZh: string;
  pinyin: string;
  capacity: number;
  priceXu: number;
}

export const FISH_RARITY_META: Record<
  FishRarity,
  {
    tier: number;
    labelVi: string;
    labelZh: string;
    baseRatePct: number;
    basePower: number;
    baseGreenPct: number;
    baseSteps: number;
    shadowScale: number;
    color: string;
    bg: string;
  }
> = {
  common: {
    tier: 1,
    labelVi: 'Thường',
    labelZh: '普通',
    baseRatePct: 64,
    basePower: 1,
    baseGreenPct: 30,
    // D3 Đính chính: cá thường tối thiểu 2 nấc để có cảm giác kéo thật
    baseSteps: 2,
    shadowScale: 0.72,
    color: '#4B5563',
    bg: '#F3F4F6',
  },
  uncommon: {
    tier: 2,
    labelVi: 'Khá',
    labelZh: '优良',
    baseRatePct: 25,
    basePower: 2,
    baseGreenPct: 24,
    baseSteps: 2,
    shadowScale: 0.92,
    color: '#0D9488',
    bg: '#CCFBF1',
  },
  rare: {
    tier: 3,
    labelVi: 'Hiếm',
    labelZh: '稀有',
    baseRatePct: 8,
    basePower: 3,
    baseGreenPct: 18,
    baseSteps: 3,
    shadowScale: 1.15,
    color: '#2563EB',
    bg: '#DBEAFE',
  },
  epic: {
    tier: 4,
    labelVi: 'Cực hiếm',
    labelZh: '珍稀',
    baseRatePct: 2.7,
    basePower: 4,
    baseGreenPct: 12,
    baseSteps: 4,
    shadowScale: 1.42,
    color: '#7C3AED',
    bg: '#EDE9FE',
  },
  super_rare: {
    tier: 5,
    labelVi: 'Siêu hiếm',
    labelZh: '超稀有',
    baseRatePct: 0.05,
    basePower: 5,
    baseGreenPct: 7,
    baseSteps: 5,
    shadowScale: 1.72,
    color: '#D97706',
    bg: '#FEF3C7',
  },
  mythic: {
    tier: 6,
    labelVi: 'Thần Thoại',
    labelZh: '神话',
    baseRatePct: 0.002,
    basePower: 6,
    baseGreenPct: 4,
    baseSteps: 6,
    shadowScale: 2.15,
    color: '#DC2626',
    bg: '#FEE2E2',
  },
};

export const FISH_SIZE_META: Record<
  FishSize,
  { labelVi: string; priceMult: number; powerBonus: number; weightMult: number; rollWeight: number }
> = {
  small: { labelVi: 'Nhỏ', priceMult: 0.7, powerBonus: 0, weightMult: 0.65, rollWeight: 26 },
  medium: { labelVi: 'Vừa', priceMult: 1.0, powerBonus: 0, weightMult: 1.0, rollWeight: 48 },
  large: { labelVi: 'To', priceMult: 1.6, powerBonus: 1, weightMult: 1.65, rollWeight: 20 },
  giant: { labelVi: 'Khủng', priceMult: 2.5, powerBonus: 2, weightMult: 2.7, rollWeight: 6 },
};

export const FISHING_CONSTANTS = Object.freeze({
  MIN_CASTS_FOR_SUPER_RARE: 200,
  ACCOUNT_SUPER_RARE_WEEKLY_CAP: 3,
  SERVER_SUPER_RARE_WEEKLY_CAP: 100,
  SERVER_MYTHIC_WEEKLY_CAP: 3,
  MYTHIC_SEPARATE_ROLL_PROB: 0.00002, // 0,002%
  DEX_FIRST_CATCH_BONUS_XU: 20,
  ROD_REPAIR_COST_RATE: 0.4,
  ROD_SCRAP_RATE: 0.1,
  WAIT_MIN_MS: 3000,
  WAIT_MAX_MS: 12000,
  MAX_MISSES_BEFORE_ESCAPE: 3,
  MAX_FISH_POWER: 7,
  MIN_GREEN_ZONE_PCT: 3,
});

/** 8 Cần câu — 5 cần Xu + 3 cần Ngọc (SPEC mục 2) */
export const FISHING_RODS: readonly FishingRodDef[] = Object.freeze([
  {
    id: 'rod_1',
    tier: 1,
    nameVi: 'Cần Tre',
    nameZh: '竹竿',
    pinyin: 'zhúgān',
    power: 1,
    currency: 'xu',
    price: 150,
    lockedJadeAllowed: false,
    maxDurability: 100,
    seaAllowed: false,
    lookVi: 'Tre mộc mạc',
    colorMain: '#97B85B',
    colorAccent: '#6D8B3A',
  },
  {
    id: 'rod_2',
    tier: 2,
    nameVi: 'Cần Gỗ',
    nameZh: '木竿',
    pinyin: 'mùgān',
    power: 2,
    currency: 'xu',
    price: 900,
    lockedJadeAllowed: false,
    maxDurability: 150,
    seaAllowed: false,
    lookVi: 'Gỗ bóng nhẹ',
    colorMain: '#B97848',
    colorAccent: '#7F4D2A',
  },
  {
    id: 'rod_3',
    tier: 3,
    nameVi: 'Cần Carbon',
    nameZh: '碳素竿',
    pinyin: 'tànsùgān',
    power: 3,
    currency: 'xu',
    price: 3500,
    lockedJadeAllowed: false,
    maxDurability: 220,
    seaAllowed: false,
    lookVi: 'Đen nhám thể thao',
    colorMain: '#383E4C',
    colorAccent: '#EE5270',
  },
  {
    id: 'rod_4',
    tier: 4,
    nameVi: 'Cần Biển',
    nameZh: '海钓竿',
    pinyin: 'hǎidiàogān',
    power: 4,
    currency: 'xu',
    price: 12000,
    lockedJadeAllowed: false,
    maxDurability: 300,
    seaAllowed: true,
    lookVi: 'Xanh biển, tay cầm lớn — bắt buộc để câu khu Biển',
    colorMain: '#1E88E5',
    colorAccent: '#0D47A1',
  },
  {
    id: 'rod_5',
    tier: 5,
    nameVi: 'Cần Sợi Thủy Tinh',
    nameZh: '玻璃钢竿',
    pinyin: 'bōligānggān',
    power: 5,
    currency: 'xu',
    price: 35000,
    lockedJadeAllowed: false,
    maxDurability: 400,
    seaAllowed: true,
    lookVi: 'Trong mờ ánh bạc — cần Xu cao nhất',
    colorMain: '#CBD5E1',
    colorAccent: '#38BDF8',
    glowColor: '#E0F2FE',
  },
  {
    id: 'rod_6',
    tier: 6,
    nameVi: 'Cần Titan',
    nameZh: '钛合金竿',
    pinyin: 'tàihéjīngān',
    power: 6,
    currency: 'jade',
    price: 45,
    lockedJadeAllowed: true,
    maxDurability: 550,
    seaAllowed: true,
    lookVi: 'Kim loại ánh titan — mua được bằng Ngọc Khóa',
    colorMain: '#94A3B8',
    colorAccent: '#14B8A6',
    glowColor: '#5EEAD4',
  },
  {
    id: 'rod_7',
    tier: 7,
    nameVi: 'Cần Vân Rồng',
    nameZh: '龙纹竿',
    pinyin: 'lóngwéngān',
    power: 7,
    currency: 'jade',
    price: 120,
    lockedJadeAllowed: false,
    maxDurability: 750,
    seaAllowed: true,
    lookVi: 'Khắc vân rồng vàng — chỉ Ngọc nạp',
    colorMain: '#B91C1C',
    colorAccent: '#F59E0B',
    glowColor: '#FDE047',
  },
  {
    id: 'rod_8',
    tier: 8,
    nameVi: 'Cần Kỳ Lân',
    nameZh: '麒麟竿',
    pinyin: 'qílíngān',
    power: 8,
    currency: 'jade',
    price: 300,
    lockedJadeAllowed: false,
    maxDurability: 1000,
    seaAllowed: true,
    lookVi: 'Phát sáng nhẹ, hiệu ứng khi giằng cá khủng — chỉ Ngọc nạp · mạnh nhất',
    colorMain: '#6D28D9',
    colorAccent: '#38BDF8',
    glowColor: '#A78BFA',
  },
]);

export const FISHING_ROD_BY_ID = new Map(FISHING_RODS.map((r) => [r.id, r]));

/** 8 cấp Dây câu (SPEC mục 3) */
export const FISHING_LINES: readonly FishingLineDef[] = Object.freeze([
  { id: 'line_1', tier: 1, nameVi: 'Dây Cước Cấp 1', nameZh: '一级鱼线', pinyin: 'yī jí yúxiàn', priceXu: 20, maxDurability: 50 },
  { id: 'line_2', tier: 2, nameVi: 'Dây Cước Cấp 2', nameZh: '二级鱼线', pinyin: 'èr jí yúxiàn', priceXu: 60, maxDurability: 70 },
  { id: 'line_3', tier: 3, nameVi: 'Dây Bện Cấp 3', nameZh: '三级鱼线', pinyin: 'sān jí yúxiàn', priceXu: 150, maxDurability: 90 },
  { id: 'line_4', tier: 4, nameVi: 'Dây Biển Cấp 4', nameZh: '四级海线', pinyin: 'sì jí hǎixiàn', priceXu: 400, maxDurability: 120 },
  { id: 'line_5', tier: 5, nameVi: 'Dây Carbon Cấp 5', nameZh: '五级碳线', pinyin: 'wǔ jí tànxiàn', priceXu: 1000, maxDurability: 150 },
  { id: 'line_6', tier: 6, nameVi: 'Dây Titan Cấp 6', nameZh: '六级钛线', pinyin: 'liù jí tàixiàn', priceXu: 2500, maxDurability: 200 },
  { id: 'line_7', tier: 7, nameVi: 'Dây Long Ti Cấp 7', nameZh: '七级龙丝线', pinyin: 'qī jí lóngsīxiàn', priceXu: 6000, maxDurability: 260 },
  { id: 'line_8', tier: 8, nameVi: 'Dây Kỳ Lân Cấp 8', nameZh: '八级麒麟线', pinyin: 'bā jí qílínxiàn', priceXu: 15000, maxDurability: 350 },
]);

export const FISHING_LINE_BY_ID = new Map(FISHING_LINES.map((l) => [l.id, l]));

/** 3 loại Mồi câu (SPEC mục 3 & 9) */
export const FISHING_BAITS: readonly FishingBaitDef[] = Object.freeze([
  {
    id: 'bait_common',
    nameVi: 'Mồi Thường',
    nameZh: '普通鱼饵',
    pinyin: 'pǔtōng yúěr',
    priceXu: 5,
    waitMultiplier: 1.0,
    rareMult: 1.0,
    epicMult: 1.0,
    superRareMult: 1.0,
    descVi: 'Tỉ lệ chuẩn ×1 · thời gian chờ 3–12 giây',
  },
  {
    id: 'bait_aroma',
    nameVi: 'Mồi Thơm',
    nameZh: '香饵',
    pinyin: 'xiāngěr',
    priceXu: 25,
    waitMultiplier: 0.8,
    rareMult: 1.5,
    epicMult: 1.0,
    superRareMult: 1.0,
    descVi: 'Hiếm ×1,5 · giảm 20% thời gian chờ cá ăn',
  },
  {
    id: 'bait_gold',
    nameVi: 'Mồi Vàng',
    nameZh: '金饵',
    pinyin: 'jīněr',
    priceXu: 100,
    priceLockedJade: 1,
    waitMultiplier: 0.65,
    rareMult: 2.0,
    epicMult: 2.0,
    superRareMult: 1.5,
    descVi: 'Hiếm + Cực hiếm ×2 · Siêu hiếm ×1,5 (vẫn qua cổng tuần) · chờ −35% · mua bằng 100 Xu hoặc 1 Ngọc Khóa',
  },
]);

export const FISHING_BAIT_BY_ID = new Map(FISHING_BAITS.map((b) => [b.id, b]));

/** 3 cấp Túi Câu (SPEC mục 10) */
export const FISHING_BAGS: readonly FishingBagDef[] = Object.freeze([
  { id: 'bag_cloth', tier: 1, nameVi: 'Túi Vải', nameZh: '布鱼篓', pinyin: 'bù yúlǒu', capacity: 20, priceXu: 0 },
  { id: 'bag_leather', tier: 2, nameVi: 'Túi Da', nameZh: '皮鱼篓', pinyin: 'pí yúlǒu', capacity: 40, priceXu: 5000 },
  { id: 'bag_cooler', tier: 3, nameVi: 'Thùng Lạnh', nameZh: '冷藏鱼箱', pinyin: 'lěngcáng yúxiāng', capacity: 80, priceXu: 25000 },
]);

export const FISHING_BAG_BY_ID = new Map(FISHING_BAGS.map((b) => [b.id, b]));

function fish(
  id: string,
  index: number,
  pool: FishPool,
  rarity: FishRarity,
  hanzi: string,
  pinyin: string,
  nameVi: string,
  baseXu: number,
  shape: FishBodyShape,
  primaryColor: string,
  secondaryColor: string,
  accentColor: string,
  baseWeightKg: number,
  lockedJade = 0,
  fixedPrice = false,
): FishSpeciesDef {
  return {
    id,
    index,
    pool,
    rarity,
    hanzi,
    pinyin,
    nameVi,
    baseXu,
    lockedJade,
    fixedPrice,
    shape,
    primaryColor,
    secondaryColor,
    accentColor,
    baseWeightKg,
  };
}

/** 30 loài Cá Sông (SPEC mục 4 — khu Sông + Hồ Tây dùng chung) */
export const RIVER_FISH: readonly FishSpeciesDef[] = Object.freeze([
  // Thường (12)
  fish('rv_01', 1, 'river', 'common', '麦穗鱼', 'màisuìyú', 'Cá mại', 4, 'slender', '#B8C4B8', '#E6ECE6', '#6D7A6D', 0.08),
  fish('rv_02', 2, 'river', 'common', '白条鱼', 'báitiáoyú', 'Cá mồi trắng', 5, 'slender', '#D8E4EE', '#F7FBFF', '#7B9AB8', 0.12),
  fish('rv_03', 3, 'river', 'common', '泥鳅', 'níqiū', 'Cá chạch bùn', 6, 'eel', '#8D775F', '#D4C2A8', '#594736', 0.15),
  fish('rv_04', 4, 'river', 'common', '鲫鱼', 'jìyú', 'Cá diếc', 7, 'carp', '#B9C4CC', '#EEF4F7', '#D99B52', 0.35),
  fish('rv_05', 5, 'river', 'common', '银鱼', 'yínyú', 'Cá ngân', 7, 'slender', '#E5F2FA', '#FFFFFF', '#94C5E8', 0.06),
  fish('rv_06', 6, 'river', 'common', '鲮鱼', 'língyú', 'Cá linh', 8, 'carp', '#8FA9A4', '#DCE8E5', '#51706B', 0.45),
  fish('rv_07', 7, 'river', 'common', '鲢鱼', 'liányú', 'Cá mè trắng', 8, 'carp', '#C5D1D8', '#F2F7FA', '#7F94A3', 1.2),
  fish('rv_08', 8, 'river', 'common', '罗非鱼', 'luófēiyú', 'Cá rô phi', 9, 'carp', '#7F9689', '#D6E3DB', '#D86C6C', 0.8),
  fish('rv_09', 9, 'river', 'common', '鲤鱼', 'lǐyú', 'Cá chép', 9, 'carp', '#D98E4E', '#F8DFC0', '#C94E3A', 1.5),
  fish('rv_10', 10, 'river', 'common', '鳊鱼', 'biānyú', 'Cá biền', 10, 'flatfish', '#9EB1BA', '#E7F0F5', '#5C727D', 0.7),
  fish('rv_11', 11, 'river', 'common', '草鱼', 'cǎoyú', 'Cá trắm cỏ', 11, 'carp', '#8EA86B', '#DCE8C5', '#5A733B', 2.4),
  fish('rv_12', 12, 'river', 'common', '黄鳝', 'huángshàn', 'Lươn đồng', 12, 'eel', '#C9963A', '#F2D68A', '#7A5418', 0.4),

  // Khá (9)
  fish('rv_13', 13, 'river', 'uncommon', '黄颡鱼', 'huángsǎngyú', 'Cá ngạnh vàng', 18, 'catfish', '#DFB03A', '#FAE6A2', '#6B4E16', 0.5),
  fish('rv_14', 14, 'river', 'uncommon', '鳙鱼', 'yōngyú', 'Cá mè hoa', 20, 'carp', '#9AA2A8', '#E2E6E9', '#4D575E', 3.2),
  fish('rv_15', 15, 'river', 'uncommon', '团头鲂', 'tuántóufáng', 'Cá vũ xương', 22, 'flatfish', '#849BB0', '#DCE7F2', '#475F75', 1.1),
  fish('rv_16', 16, 'river', 'uncommon', '鲶鱼', 'niányú', 'Cá trê', 24, 'catfish', '#5F696B', '#BCC7C9', '#353C3E', 2.8),
  fish('rv_17', 17, 'river', 'uncommon', '翘嘴鲌', 'qiàozuǐbó', 'Cá mương', 26, 'slender', '#A7C3D4', '#ECF5FA', '#507287', 1.6),
  fish('rv_18', 18, 'river', 'uncommon', '乌鳢', 'wūlǐ', 'Cá lóc', 28, 'catfish', '#4E5C50', '#A8B8AA', '#2C382E', 2.2),
  fish('rv_19', 19, 'river', 'uncommon', '青鱼', 'qīngyú', 'Cá trắm đen', 30, 'carp', '#4D6973', '#B4CBD4', '#2A4047', 4.5),
  fish('rv_20', 20, 'river', 'uncommon', '鲈鱼', 'lúyú', 'Cá vược', 38, 'mackerel', '#7EA3A8', '#E1F0F2', '#3F646B', 1.9),
  fish('rv_21', 21, 'river', 'uncommon', '鳡鱼', 'gǎnyú', 'Cá măng sông', 45, 'slender', '#B89E68', '#F2E5C6', '#7A5E2B', 5.8),

  // Hiếm (5)
  fish('rv_22', 22, 'river', 'rare', '鳜鱼', 'guìyú', 'Cá quế', 90, 'carp', '#D8A852', '#F7E5B7', '#6E4C1E', 1.8),
  fish('rv_23', 23, 'river', 'rare', '胭脂鱼', 'yānzhiyú', 'Cá hỏa quân', 110, 'koi', '#E05A6E', '#FAD4DA', '#3F2730', 2.6),
  fish('rv_24', 24, 'river', 'rare', '哲罗鲑', 'zhéluóguī', 'Cá hồi taimen', 130, 'tuna', '#5D8C7D', '#D7EBE4', '#D95D48', 8.5),
  fish('rv_25', 25, 'river', 'rare', '达氏鲟', 'dáshìxún', 'Cá tầm Kaluga', 145, 'sturgeon', '#687C8A', '#D3DFE8', '#3B4C59', 14.0),
  fish('rv_26', 26, 'river', 'rare', '刀鱼', 'dāoyú', 'Cá đao Trường Giang', 160, 'oarfish', '#DCEBF5', '#FFFFFF', '#6999BD', 0.45),

  // Cực hiếm (3)
  fish('rv_27', 27, 'river', 'epic', '大鲵', 'dàní', 'Kỳ giông khổng lồ', 280, 'salamander', '#7D5C4E', '#C9AEA1', '#4A3127', 12.0),
  fish('rv_28', 28, 'river', 'epic', '中华鲟', 'zhōnghuáxún', 'Cá tầm Trung Hoa', 400, 'sturgeon', '#587182', '#DBE7F0', '#E5B24C', 28.0),
  fish('rv_29', 29, 'river', 'epic', '长江白鲟', 'chángjiāng báixún', 'Cá kiếm trắng Dương Tử', 550, 'billfish', '#CFDDE8', '#FFFFFF', '#597C99', 36.0),

  // Siêu hiếm (1)
  fish('rv_30', 30, 'river', 'super_rare', '黄金锦鲤', 'huángjīn jǐnlǐ', 'Cá koi vàng hoàng kim', 1500, 'koi', '#F5B82E', '#FFF3B0', '#EE4B6A', 6.8, 3),
]);

/** 51 loài Cá Biển (SPEC mục 5 — khu Biển, yêu cầu cần cấp 4+) */
export const SEA_FISH: readonly FishSpeciesDef[] = Object.freeze([
  // Thường (20)
  fish('se_01', 1, 'sea', 'common', '鳀鱼', 'tíyú', 'Cá cơm', 5, 'slender', '#9CBBD1', '#EBF5FC', '#547A96', 0.05),
  fish('se_02', 2, 'sea', 'common', '玉筋鱼', 'yùjīnyú', 'Cá sụn cát', 5, 'slender', '#C7D9C9', '#F0F7F1', '#77967B', 0.08),
  fish('se_03', 3, 'sea', 'common', '沙丁鱼', 'shādīngyú', 'Cá mòi', 6, 'mackerel', '#6A9AC2', '#E3F0FA', '#356085', 0.14),
  fish('se_04', 4, 'sea', 'common', '竹荚鱼', 'zhújiáyú', 'Cá nục', 7, 'mackerel', '#5F9EA0', '#E0F4F5', '#2F6569', 0.3),
  fish('se_05', 5, 'sea', 'common', '龙头鱼', 'lóngtóuyú', 'Cá khoai', 7, 'slender', '#E0D6DC', '#FAF5F8', '#998290', 0.25),
  fish('se_06', 6, 'sea', 'common', '鲐鱼', 'táiyú', 'Cá thu Nhật', 8, 'mackerel', '#487BA6', '#DAEAF7', '#244A6E', 0.6),
  fish('se_07', 7, 'sea', 'common', '狗母鱼', 'gǒumǔyú', 'Cá mối', 8, 'slender', '#B89E82', '#EFE3D5', '#785E44', 0.35),
  fish('se_08', 8, 'sea', 'common', '红娘鱼', 'hóngniángyú', 'Cá chào mào biển', 9, 'reef', '#E66767', '#FCD7D7', '#F5B82E', 0.45),
  fish('se_09', 9, 'sea', 'common', '黄鲫', 'huángjì', 'Cá đù râu', 9, 'carp', '#D9B65B', '#FAF0CE', '#947426', 0.22),
  fish('se_10', 10, 'sea', 'common', '针鱼', 'zhēnyú', 'Cá lìm kìm', 9, 'billfish', '#89B8C7', '#E8F6FA', '#3D7385', 0.3),
  fish('se_11', 11, 'sea', 'common', '剥皮鱼', 'bāopíyú', 'Cá bò da', 10, 'flatfish', '#9EB09E', '#E3EDE3', '#5F7560', 0.55),
  fish('se_12', 12, 'sea', 'common', '小黄鱼', 'xiǎohuángyú', 'Cá đù vàng nhỏ', 10, 'carp', '#E3B94B', '#FCF1CE', '#A67C1E', 0.35),
  fish('se_13', 13, 'sea', 'common', '鲻鱼', 'zīyú', 'Cá đối', 10, 'mackerel', '#7E98A8', '#E2EDF5', '#466070', 0.8),
  fish('se_14', 14, 'sea', 'common', '梭鱼', 'suōyú', 'Cá nhọn', 11, 'slender', '#6D92A8', '#DCEAF2', '#3B5C70', 1.0),
  fish('se_15', 15, 'sea', 'common', '秋刀鱼', 'qiūdāoyú', 'Cá thu đao', 11, 'slender', '#4E82AD', '#E3F0FA', '#F5C451', 0.25),
  fish('se_16', 16, 'sea', 'common', '飞鱼', 'fēiyú', 'Cá chuồn', 12, 'reef', '#4B97D9', '#E0F2FF', '#1E5A94', 0.4),
  fish('se_17', 17, 'sea', 'common', '带鱼', 'dàiyú', 'Cá hố', 13, 'oarfish', '#CFDCE6', '#FFFFFF', '#7E97AB', 1.1),
  fish('se_18', 18, 'sea', 'common', '海鳗', 'hǎimàn', 'Cá lịch biển', 14, 'eel', '#7C8C7E', '#D9E3DA', '#435245', 1.8),
  fish('se_19', 19, 'sea', 'common', '鲅鱼', 'bàyú', 'Cá thu ngàng', 15, 'mackerel', '#3C75A6', '#D5EAF7', '#1E466B', 2.2),
  fish('se_20', 20, 'sea', 'common', '银鲳', 'yínchāng', 'Cá chim trắng', 16, 'flatfish', '#C7D6E2', '#F7FBFF', '#6F899E', 0.7),

  // Khá (15)
  fish('se_21', 21, 'sea', 'uncommon', '鲳鱼', 'chāngyú', 'Cá chim', 24, 'flatfish', '#9EB8CC', '#EAF3FA', '#527087', 0.9),
  fish('se_22', 22, 'sea', 'uncommon', '鱿鱼', 'yóuyú', 'Mực ống', 26, 'squid', '#F0B6C2', '#FFF0F3', '#C95D75', 0.8),
  fish('se_23', 23, 'sea', 'uncommon', '马头鱼', 'mǎtóuyú', 'Cá đầu ngựa', 28, 'carp', '#E68A7E', '#FCE1DD', '#F5C259', 1.2),
  fish('se_24', 24, 'sea', 'uncommon', '比目鱼', 'bǐmùyú', 'Cá bơn', 30, 'flatfish', '#A88D6D', '#E8DAC8', '#6B5338', 1.5),
  fish('se_25', 25, 'sea', 'uncommon', '章鱼', 'zhāngyú', 'Bạch tuộc', 32, 'octopus', '#D96578', '#FAD2D9', '#8F3244', 2.4),
  fish('se_26', 26, 'sea', 'uncommon', '金鲳鱼', 'jīnchāngyú', 'Cá chim vàng', 34, 'flatfish', '#E5B946', '#FFF3C4', '#8A6714', 1.3),
  fish('se_27', 27, 'sea', 'uncommon', '刺鲀', 'cìtún', 'Cá nóc nhím', 36, 'puffer', '#C9A26B', '#F5E7CE', '#6E4F26', 1.0),
  fish('se_28', 28, 'sea', 'uncommon', '黑鲷', 'hēidiāo', 'Cá tráp đen', 38, 'carp', '#576473', '#C5CFD9', '#2E3842', 1.6),
  fish('se_29', 29, 'sea', 'uncommon', '海鲈鱼', 'hǎilúyú', 'Cá vược biển', 40, 'mackerel', '#678FA3', '#DFEEF5', '#34586B', 2.8),
  fish('se_30', 30, 'sea', 'uncommon', '真鲷', 'zhēndiāo', 'Cá tráp đỏ', 44, 'carp', '#E87373', '#FDDCDC', '#F5B82E', 2.1),
  fish('se_31', 31, 'sea', 'uncommon', '多宝鱼', 'duōbǎoyú', 'Cá bơn vây ngọc', 48, 'flatfish', '#7FA198', '#DCECE8', '#44665D', 1.8),
  fish('se_32', 32, 'sea', 'uncommon', '河豚', 'hétún', 'Cá nóc', 52, 'puffer', '#8FA373', '#EFF5E4', '#4B5E34', 0.9),
  fish('se_33', 33, 'sea', 'uncommon', '石斑鱼', 'shíbānyú', 'Cá mú', 58, 'carp', '#B8694B', '#F2CFC2', '#6E321D', 4.2),
  fish('se_34', 34, 'sea', 'uncommon', '大黄鱼', 'dàhuángyú', 'Cá đù vàng lớn', 60, 'carp', '#F0BE3E', '#FFF3C2', '#A87811', 1.9),
  fish('se_35', 35, 'sea', 'uncommon', '海马', 'hǎimǎ', 'Cá ngựa', 60, 'seahorse', '#F2994A', '#FFE3C4', '#C46218', 0.15),

  // Hiếm (9)
  fish('se_36', 36, 'sea', 'rare', '蝴蝶鱼', 'húdiéyú', 'Cá bướm', 80, 'reef', '#F7C948', '#FFF7D6', '#2E2A38', 0.35),
  fish('se_37', 37, 'sea', 'rare', '小丑鱼', 'xiǎochǒuyú', 'Cá hề', 90, 'reef', '#FF7A2F', '#FFFFFF', '#2B2433', 0.25),
  fish('se_38', 38, 'sea', 'rare', '鹦鹉鱼', 'yīngwǔyú', 'Cá vẹt', 110, 'reef', '#27B89A', '#D6FAF0', '#EE5270', 2.1),
  fish('se_39', 39, 'sea', 'rare', '鳕鱼', 'xuěyú', 'Cá tuyết', 120, 'mackerel', '#8CA6B8', '#EBF3F7', '#4B6678', 5.2),
  fish('se_40', 40, 'sea', 'rare', '狮子鱼', 'shīziyú', 'Cá sư tử', 140, 'reef', '#D94B5E', '#FFF2F4', '#3B2A2E', 0.9),
  fish('se_41', 41, 'sea', 'rare', '三文鱼', 'sānwényú', 'Cá hồi', 160, 'tuna', '#E8836B', '#FCE0D9', '#4E7D8C', 6.4),
  fish('se_42', 42, 'sea', 'rare', '电鳐', 'diànyáo', 'Cá đuối điện', 180, 'ray', '#5D6EA6', '#DCE3FA', '#F5D042', 8.0),
  fish('se_43', 43, 'sea', 'rare', '金枪鱼', 'jīnqiāngyú', 'Cá ngừ', 210, 'tuna', '#38679E', '#D6E7FA', '#F5B82E', 24.0),
  fish('se_44', 44, 'sea', 'rare', '苏眉鱼', 'sūméiyú', 'Cá mó đầu gù', 240, 'carp', '#2F9E8F', '#CCF2EC', '#1D5E7A', 16.0),

  // Cực hiếm (4)
  fish('se_45', 45, 'sea', 'epic', '翻车鱼', 'fānchēyú', 'Cá mặt trăng', 380, 'sunfish', '#9EB3C2', '#ECF4FA', '#536D80', 120.0),
  fish('se_46', 46, 'sea', 'epic', '鲨鱼', 'shāyú', 'Cá mập', 550, 'shark', '#5A7185', '#DCE6EE', '#2F4254', 180.0),
  fish('se_47', 47, 'sea', 'epic', '剑鱼', 'jiànyú', 'Cá kiếm', 650, 'billfish', '#3B669C', '#D9E8FA', '#1B3A63', 95.0),
  fish('se_48', 48, 'sea', 'epic', '旗鱼', 'qíyú', 'Cá cờ', 750, 'billfish', '#2C5C9E', '#D6E8FF', '#F5B82E', 82.0),

  // Siêu hiếm (2)
  fish('se_49', 49, 'sea', 'super_rare', '皇带鱼', 'huángdàiyú', 'Cá đai vua', 1800, 'oarfish', '#DCEBF7', '#FFFFFF', '#EE3B5B', 65.0, 4),
  fish('se_50', 50, 'sea', 'super_rare', '蓝鳍金枪鱼', 'lánqí jīnqiāngyú', 'Cá ngừ vây xanh', 2200, 'tuna', '#1E4C8A', '#CCE2FF', '#38BDF8', 210.0, 5),

  // Thần Thoại (1) — cấp trên Siêu hiếm, giá cố định không nhân hệ số cỡ
  fish('se_51', 51, 'sea', 'mythic', '鲲', 'kūn', 'Cá Côn (thần thoại Bắc Minh)', 3456, 'kun', '#2C49A8', '#9EE8FF', '#FFD147', 999.0, 50, true),
]);

export const FISH_SPECIES: readonly FishSpeciesDef[] = Object.freeze([...RIVER_FISH, ...SEA_FISH]);
export const FISH_BY_ID = new Map(FISH_SPECIES.map((f) => [f.id, f]));

export function zoneToPool(zone: FishZone): FishPool {
  return zone === 'sea' ? 'sea' : 'river';
}

export function getFishPower(rarity: FishRarity, size: FishSize): number {
  const base = FISH_RARITY_META[rarity].basePower;
  const bonus = FISH_SIZE_META[size].powerBonus;
  return Math.min(FISHING_CONSTANTS.MAX_FISH_POWER, base + bonus);
}

/**
 * Giá bán tại Tiệm Cá (SPEC mục 1 & mục 5):
 * - Thường..Siêu hiếm: giá gốc × hệ số cỡ, làm tròn.
 * - Thần Thoại 鲲 (`fixedPrice: true`): cố định 3.456 Xu + 50 Ngọc Khóa, không nhân hệ số cỡ.
 */
export function computeFishSellPrice(
  species: FishSpeciesDef,
  size: FishSize,
): { xu: number; lockedJade: number } {
  if (species.fixedPrice) {
    return { xu: species.baseXu, lockedJade: species.lockedJade };
  }
  const mult = FISH_SIZE_META[size].priceMult;
  return {
    xu: Math.round(species.baseXu * mult),
    lockedJade: species.lockedJade,
  };
}

/**
 * Tham số thanh lực kéo cá (SPEC mục 3 & mục 9):
 * - Ô xanh gốc theo cấp: 30 / 24 / 18 / 12 / 7 / 4%
 * - Mỗi 1 Power cần > Sức cá: +3%; yếu hơn: −3%; nhỏ nhất 3%.
 * - Số nấc kéo theo cấp: 1..6; Cá Khủng thêm 1 nấc.
 * - Nguy cơ đứt dây: khi `lineTier < fishPower - 1` (dây yếu hơn cá từ 2 cấp trở lên).
 */
export interface FishingJunkItem {
  id: string;
  nameVi: string;
  scrapXu: number;
}

/** D3.4: Tỉ lệ câu phải rác 12% (trừ từ phần cá Thường), bán phế liệu được vài Xu tại Tiệm Cá */
export const FISHING_JUNK_RATE = 0.12;
export const FISHING_JUNK_ITEMS: FishingJunkItem[] = [
  { id: 'junk_old_boot', nameVi: 'Chiếc giày cũ rách', scrapXu: 4 },
  { id: 'junk_rusty_can', nameVi: 'Lon thiếc rỉ sét', scrapXu: 3 },
  { id: 'junk_seaweed', nameVi: 'Bó rong rêu rối', scrapXu: 5 },
  { id: 'junk_glass_bottle', nameVi: 'Chai thủy tinh cũ', scrapXu: 6 },
];

export function rollFishingJunk(rng: () => number = Math.random): FishingJunkItem | null {
  if (rng() >= FISHING_JUNK_RATE) return null;
  const idx = Math.min(FISHING_JUNK_ITEMS.length - 1, Math.floor(rng() * FISHING_JUNK_ITEMS.length));
  return FISHING_JUNK_ITEMS[idx];
}

/** D3 Đính chính: Cửa sổ giật cần thu hẹp dần theo độ hiếm cá */
export function getBiteWindowMsByRarity(rarity: FishRarity): number {
  switch (rarity) {
    case 'common':
      return 2000;
    case 'uncommon':
      return 1800;
    case 'rare':
      return 1550;
    case 'epic':
      return 1350;
    case 'super_rare':
      return 1200;
    case 'mythic':
      return 1050;
  }
}

export function computeReelParams(
  rarity: FishRarity,
  size: FishSize,
  rodPower: number,
  lineTier: number,
): {
  fishPower: number;
  greenZonePct: number;
  stepsRequired: number;
  canBreakLine: boolean;
  powerDiff: number;
} {
  const meta = FISH_RARITY_META[rarity];
  const fishPower = getFishPower(rarity, size);
  const powerDiff = rodPower - fishPower;
  const rawGreen = meta.baseGreenPct + powerDiff * 3;
  const greenZonePct = Math.max(FISHING_CONSTANTS.MIN_GREEN_ZONE_PCT, Math.min(60, rawGreen));
  const stepsRequired = meta.baseSteps + (size === 'giant' ? 1 : 0);
  const canBreakLine = lineTier < fishPower - 1;
  return { fishPower, greenZonePct, stepsRequired, canBreakLine, powerDiff };
}

/** Phí sửa cần = 40% giá mua (cần Xu trả Xu; cần Ngọc trả bằng Ngọc Khóa — SPEC mục 3). */
export function computeRodRepairCost(rod: FishingRodDef): {
  currency: 'xu' | 'locked_jade';
  amount: number;
} {
  return {
    currency: rod.currency === 'jade' ? 'locked_jade' : 'xu',
    amount: Math.round(rod.price * FISHING_CONSTANTS.ROD_REPAIR_COST_RATE),
  };
}

/** Bán phế liệu cần hỏng = 10% giá mua (SPEC mục 3). */
export function computeRodScrapValue(rod: FishingRodDef): {
  currency: 'xu' | 'locked_jade';
  amount: number;
} {
  return {
    currency: rod.currency === 'jade' ? 'locked_jade' : 'xu',
    amount: Math.max(1, Math.round(rod.price * FISHING_CONSTANTS.ROD_SCRAP_RATE)),
  };
}

/** Hao bền cần mỗi lần thả: 1 cơ bản + 2 nếu Sức cá ≥ Power cần + 5 nếu đứt dây (SPEC mục 3). */
export function computeRodDurabilityLoss(opts: {
  fishPower: number;
  rodPower: number;
  lineBroke?: boolean;
}): number {
  let loss = 1;
  if (opts.fishPower >= opts.rodPower) loss += 2;
  if (opts.lineBroke) loss += 5;
  return loss;
}

/** Hao bền dây: 1 cơ bản + (fishPower - lineTier) khi giằng cá Sức cao hơn cấp dây + thêm mỗi lần trượt. */
export function computeLineDurabilityLoss(opts: {
  fishPower: number;
  lineTier: number;
  misses?: number;
  lineBroke?: boolean;
}): number {
  if (opts.lineBroke) return 9999;
  const base = 1;
  const powerOver = Math.max(0, opts.fishPower - opts.lineTier);
  const missPenalty = Math.max(0, opts.misses ?? 0);
  return base + powerOver + missPenalty;
}

export function computeWaitMsRange(baitId: BaitId): { minMs: number; maxMs: number } {
  const bait = FISHING_BAIT_BY_ID.get(baitId) ?? FISHING_BAITS[0];
  return {
    minMs: Math.round(FISHING_CONSTANTS.WAIT_MIN_MS * bait.waitMultiplier),
    maxMs: Math.round(FISHING_CONSTANTS.WAIT_MAX_MS * bait.waitMultiplier),
  };
}
