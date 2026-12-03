import type { BaoAccessory, BaoWardrobe, ProgressRecord, WardrobeSlot } from './db';

export type BaoInteractivePose =
  | 'idle'
  | 'wave'
  | 'cheer'
  | 'walk'
  | 'sit'
  | 'use_prop'
  | 'sleep'
  | 'photo'
  | 'dance'
  | 'kungfu';

export type ItemRarity = 'co-ban' | 'de-thuong' | 'le-hoi' | 'huyen-thoai';

/** Tiền tệ của món: 'xu' = Xu (price là số Xu), 'jade' = Ngọc (price là số Ngọc). */
export type ShopCurrency = 'xu' | 'jade';

export interface ShopItem {
  id: string;
  slot: WardrobeSlot;
  nameVi: string;
  nameZh: string;
  pinyin: string;
  descVi: string;
  price: number;
  /** Tiền tệ tường minh của món — KHÔNG suy từ slot (xe đạp/nhà tre là ngoại lệ vẫn 'xu'). */
  currency: ShopCurrency;
  /** Món giới hạn: chỉ mở bán trong đợt sự kiện do Worker giữ cờ (GET /shop/limited). */
  limited?: boolean;
  /** Ẩn tạm khỏi Tiệm: không hiện trong lưới, không mua/thử được. Dữ liệu giữ nguyên để mở lại sau. */
  hidden?: boolean;
  /** Giá mở nhanh bằng Ngọc (nếu món hỗ trợ thanh toán Ngọc trực tiếp từ sổ cái server). */
  jadePrice?: number;
  /** Nguồn độc quyền (không bán bằng Xu trong tiệm — nhận từ Sổ Mùa / Pass Tháng). */
  exclusiveSource?: 'monthly-pass';
  rarity: ItemRarity;
  tagColor: string;
}

export const SLOT_LABELS: Record<WardrobeSlot, { label: string; emoji: string }> = {
  hat: { label: 'Mũ & Đầu', emoji: '🎀' },
  outfit: { label: 'Trang phục', emoji: '👕' },
  glasses: { label: 'Kính & Mặt', emoji: '✨' },
  prop: { label: 'Phụ kiện', emoji: '🎁' },
  bg: { label: 'Khung nền', emoji: '🌸' },
  xe: { label: 'Xe cộ', emoji: '🚗' },
  nha: { label: 'Nhà cửa', emoji: '🏠' },
  shoes: { label: 'Giày dép', emoji: '👟' },
  pose: { label: 'Tư thế', emoji: '🎭' },
};

/** 3 tư thế mở miễn phí mặc định cho mọi người học (các tư thế còn lại bán trong mục Tư thế ở Tiệm). */
export const FREE_POSES: readonly BaoInteractivePose[] = ['idle', 'wave', 'cheer'];

export const POSE_ITEM_TO_POSE: Record<string, BaoInteractivePose> = {
  'pose-walk': 'walk',
  'pose-sit': 'sit',
  'pose-use-prop': 'use_prop',
  'pose-sleep': 'sleep',
  'pose-photo': 'photo',
  'pose-dance': 'dance',
  'pose-kungfu': 'kungfu',
};

export const POSE_TO_ITEM_ID: Partial<Record<BaoInteractivePose, string>> = {
  walk: 'pose-walk',
  sit: 'pose-sit',
  use_prop: 'pose-use-prop',
  sleep: 'pose-sleep',
  photo: 'pose-photo',
  dance: 'pose-dance',
  kungfu: 'pose-kungfu',
};

export const POSE_ITEM_EMOJI: Record<string, string> = {
  'pose-walk': '🐾',
  'pose-sit': '🪑',
  'pose-use-prop': '🎁',
  'pose-sleep': '😴',
  'pose-photo': '✌️',
  'pose-dance': '💃',
  'pose-kungfu': '🥋',
};

export function getUnlockedPoses(ownedItemIds: Iterable<string>): Set<BaoInteractivePose> {
  const unlocked = new Set<BaoInteractivePose>(FREE_POSES);
  for (const id of ownedItemIds) {
    const pose = POSE_ITEM_TO_POSE[id];
    if (pose) unlocked.add(pose);
  }
  return unlocked;
}

export function resolveEquippedPose(
  wardrobe?: BaoWardrobe,
  ownedItemIds?: Iterable<string>,
): BaoInteractivePose {
  const poseItemId = wardrobe?.pose;
  if (!poseItemId || poseItemId === 'none') return 'idle';
  const pose = POSE_ITEM_TO_POSE[poseItemId];
  if (!pose) return 'idle';
  if (ownedItemIds) {
    const unlocked = getUnlockedPoses(ownedItemIds);
    if (!unlocked.has(pose)) return 'idle';
  }
  return pose;
}

export const RARITY_LABELS: Record<ItemRarity, { label: string; bg: string; border: string }> = {
  'co-ban': { label: 'Dễ thương', bg: '#E1F5FE', border: '#1CB0F6' },
  'de-thuong': { label: 'Sành điệu', bg: '#D9F6EF', border: '#1FC8A9' },
  'le-hoi': { label: 'Lễ hội', bg: '#FFE3E8', border: '#FF6B81' },
  'huyen-thoai': { label: 'Huyền thoại', bg: '#FFF6D6', border: '#FFC531' },
};

export const DEFAULT_WARDROBE: BaoWardrobe = {
  hat: 'none',
  outfit: 'none',
  glasses: 'none',
  prop: 'none',
  bg: 'none',
  xe: 'none',
  nha: 'none',
  shoes: 'none',
  pose: 'none',
};

/**
 * Hệ số nâng giá Xu mục 7 (SPEC-CAU-CA-YUBAO.md):
 * <200 → ×5 · 200–1.000 → ×4 · 1.001–5.000 → ×3 · >5.000 → ×2,5 (làm tròn lên).
 * Riêng 2 ví dụ in đậm trong spec: xe-dap 1.500 → 6.000 · nha-tre 2.500 → 10.000.
 */
export function scaleShopXuPrice(oldPrice: number, itemId?: string): number {
  if (!Number.isFinite(oldPrice) || oldPrice <= 0) return 0;
  if (itemId === 'xe-dap') return 6000;
  if (itemId === 'nha-tre') return 10000;
  if (oldPrice < 200) return Math.ceil(oldPrice * 5);
  if (oldPrice <= 1000) return Math.ceil(oldPrice * 4);
  if (oldPrice <= 5000) return Math.ceil(oldPrice * 3);
  return Math.ceil(oldPrice * 2.5);
}

const RAW_SHOP_CATALOG: ShopItem[] = [
  // HATS (8)
  {
    id: 'bamboo-hat', slot: 'hat', nameVi: 'Nón lá tre vàng', nameZh: '竹笠', pinyin: 'zhú lì',
    descVi: 'Chiếc nón lá đan tre xinh xắn cho chuyến du hành đầu tiên!', price: 50, currency: 'xu', rarity: 'co-ban', tagColor: 'var(--review)',
  },
  {
    id: 'sakura-bow', slot: 'hat', nameVi: 'Nơ hoa anh đào', nameZh: '樱花结', pinyin: 'yīng huā jié',
    descVi: 'Chiếc nơ hồng pastel kèm cánh hoa đào cực dễ thương!', price: 100, currency: 'xu', rarity: 'co-ban', tagColor: 'var(--comm)',
  },
  {
    id: 'tea-beret', slot: 'hat', nameVi: 'Mũ beret trà xanh', nameZh: '抹茶帽', pinyin: 'mǒ chá mào',
    descVi: 'Phong cách nghệ sĩ phố cổ, hợp ngồi quán trà đọc truyện.', price: 220, currency: 'xu', rarity: 'de-thuong', tagColor: 'var(--read)',
  },
  {
    id: 'bunny-ears', slot: 'hat', nameVi: 'Tai thỏ bông mềm', nameZh: '兔耳朵', pinyin: 'tù ěr duo',
    descVi: 'Cài tai thỏ hồng mềm mại làm Bao đáng yêu gấp bội!', price: 280, currency: 'xu', rarity: 'de-thuong', tagColor: 'var(--comm)',
  },
  {
    id: 'chef-hat', slot: 'hat', nameVi: 'Mũ đầu bếp Dimsum', nameZh: '厨师帽', pinyin: 'chú shī mào',
    descVi: 'Hóa thân siêu đầu bếp làm bánh bao và trà sữa!', price: 340, currency: 'xu', rarity: 'de-thuong', tagColor: 'var(--write)',
  },
  {
    id: 'explorer-cap', slot: 'hat', nameVi: 'Mũ thám hiểm cam', nameZh: '探险帽', pinyin: 'tàn xiǎn mào',
    descVi: 'Sẵn sàng chinh phục mọi thành phố cổ trên bản đồ!', price: 450, currency: 'xu', rarity: 'le-hoi', tagColor: 'var(--write)',
  },
  {
    id: 'grad-cap', slot: 'hat', nameVi: 'Mũ cử nhân thông thái', nameZh: '学士帽', pinyin: 'xué shì mào',
    descVi: 'Dành tặng học bá tiếng Trung chăm chỉ ôn tập mỗi ngày!', price: 550, currency: 'xu', rarity: 'le-hoi', tagColor: 'var(--listen)',
  },
  {
    id: 'crown', slot: 'hat', nameVi: 'Vương miện hoàng kim', nameZh: '皇冠', pinyin: 'huáng guān',
    descVi: 'Biểu tượng lấp lánh của bậc thầy giao tiếp tiếng Trung!', price: 3000, currency: 'xu', rarity: 'huyen-thoai', tagColor: 'var(--review)',
  },

  // OUTFITS (6)
  {
    id: 'red-scarf', slot: 'outfit', nameVi: 'Khăn choàng đào ấm', nameZh: '红围巾', pinyin: 'hóng wéi jīn',
    descVi: 'Chiếc khăn len mềm mại giữ ấm những ngày gió thu!', price: 90, currency: 'xu', rarity: 'co-ban', tagColor: 'var(--comm)',
  },
  {
    id: 'peach-hoodie', slot: 'outfit', nameVi: 'Áo hoodie đào pastel', nameZh: '卫衣', pinyin: 'wèi yī',
    descVi: 'Áo hoodie hồng đào năng động có túi trước siêu cute!', price: 260, currency: 'xu', rarity: 'de-thuong', tagColor: 'var(--comm)',
    hidden: true, // Ẩn tạm 02/12: outfit procedural hở vai/cổ mặt sau (builder ống dùng chung) — ẩn tới khi sửa builder
  },
  {
    id: 'mint-sweater', slot: 'outfit', nameVi: 'Áo len lá tre mint', nameZh: '毛衣', pinyin: 'máo yī',
    descVi: 'Áo len xanh mint dịu mắt thêu chiếc lá tre may mắn.', price: 320, currency: 'xu', rarity: 'de-thuong', tagColor: 'var(--read)',
    hidden: true, // Ẩn tạm 02/12: outfit procedural hở vai/cổ mặt sau (builder ống dùng chung) — ẩn tới khi sửa builder
  },
  {
    id: 'school-uniform', slot: 'outfit', nameVi: 'Đồng phục lớp học', nameZh: '校服', pinyin: 'xiào fú',
    descVi: 'Áo cổ thủy thủ cài nơ đỏ chuẩn bạn học cùng bàn của Linh!', price: 450, currency: 'xu', rarity: 'le-hoi', tagColor: 'var(--vocab)',
  },
  {
    id: 'tang-suit', slot: 'outfit', nameVi: 'Đường trang đỏ lễ hội', nameZh: '唐装', pinyin: 'táng zhuāng',
    descVi: 'Trang phục truyền thống đỏ viền vàng rực rỡ dịp Trung Thu!', price: 750, currency: 'xu', rarity: 'le-hoi', tagColor: 'var(--comm)',
  },
  {
    id: 'panda-hoodie', slot: 'outfit', nameVi: 'Áo hoodie gấu trúc', nameZh: '熊猫卫衣', pinyin: 'xióng māo wèi yī',
    descVi: 'Áo hoodie tai gấu trúc mềm mịn — mặc vào là thành Bao phiên bản mini!', price: 390, currency: 'xu', rarity: 'de-thuong', tagColor: 'var(--comm)',
  },
  {
    id: 'raincoat', slot: 'outfit', nameVi: 'Áo mưa vàng vịt con', nameZh: '雨衣', pinyin: 'yǔ yī',
    descVi: 'Áo mưa vàng tươi chống ướt — trời mưa vẫn dạo phố học chữ!', price: 460, currency: 'xu', rarity: 'de-thuong', tagColor: 'var(--listen)',
  },
  {
    id: 'red-tang-top', slot: 'outfit', nameVi: 'Áo đường đỏ ngắn', nameZh: '唐装上衣', pinyin: 'táng zhuāng shàng yī',
    descVi: 'Áo đường đỏ viền vàng gọn nhẹ — bản rút gọn của Đường trang lễ hội.', price: 340, currency: 'xu', rarity: 'de-thuong', tagColor: 'var(--vocab)',
  },
  {
    id: 'bamboo-cape', slot: 'outfit', nameVi: 'Áo choàng siêu nhân tre', nameZh: '披风', pinyin: 'pī fēng',
    descVi: 'Siêu anh hùng Bao bay khắp 4 chặng không sợ chữ Hán khó!', price: 1900, currency: 'xu', rarity: 'huyen-thoai', tagColor: 'var(--write)',
    hidden: true, // Ẩn tạm 02/12: outfit procedural hở vai/cổ mặt sau (builder ống dùng chung) — ẩn tới khi sửa builder
  },

  // GLASSES & FACE (4)
  {
    id: 'heart-blush', slot: 'glasses', nameVi: 'Má hồng trái tim', nameZh: '爱心腮红', pinyin: 'ài xīn sāi hóng',
    descVi: 'Hai trái tim hồng lấp lánh trên má mỗi khi trả lời đúng!', price: 110, currency: 'xu', rarity: 'co-ban', tagColor: 'var(--comm)',
  },
  {
    id: 'round-scholar', slot: 'glasses', nameVi: 'Kính tròn học giả', nameZh: '圆眼镜', pinyin: 'yuán yǎn jìng',
    descVi: 'Gọng vàng thanh lịch chuẩn mọt truyện phố cổ!', price: 240, currency: 'xu', rarity: 'de-thuong', tagColor: 'var(--review)',
  },
  {
    id: 'star-glasses', slot: 'glasses', nameVi: 'Kính ngôi sao xanh', nameZh: '星星眼镜', pinyin: 'xīng xing yǎn jìng',
    descVi: 'Cặp kính ngôi sao tỏa sáng mỗi lần đạt Combo!', price: 350, currency: 'xu', rarity: 'le-hoi', tagColor: 'var(--vocab)',
  },
  {
    id: 'cool-shades', slot: 'glasses', nameVi: 'Kính râm siêu ngầu', nameZh: '墨镜', pinyin: 'mò jìng',
    descVi: 'Gấu trúc cool ngầu tự tin dạo phố cổ ngày nắng!', price: 1500, currency: 'xu', rarity: 'huyen-thoai', tagColor: 'var(--listen)',
  },

  // PROPS (6)
  {
    id: 'bamboo-shoot', slot: 'prop', nameVi: 'Cành tre non mũm mĩm', nameZh: '嫩竹叶', pinyin: 'nèn zhú yè',
    descVi: 'Món ăn vặt yêu thích nhất của Bao trong giờ giải lao!', price: 45, currency: 'xu', rarity: 'co-ban', tagColor: 'var(--read)',
  },
  {
    id: 'boba-tea', slot: 'prop', nameVi: 'Ly trà sữa ít đường', nameZh: '珍珠奶茶', pinyin: 'zhēn zhū nǎi chá',
    descVi: 'Ly trà sữa trân châu 少糖少冰 nổi tiếng ở Bài 6!', price: 160, currency: 'xu', rarity: 'co-ban', tagColor: 'var(--write)',
  },
  {
    id: 'lantern-pin', slot: 'prop', nameVi: 'Đèn lồng đỏ lễ hội', nameZh: '红灯笼', pinyin: 'hóng dēng long',
    descVi: 'Chiếc đèn lồng đỏ tỏa sáng lung linh trong đêm Trung Thu!', price: 300, currency: 'xu', rarity: 'le-hoi', tagColor: 'var(--comm)',
  },
  {
    id: 'orange-backpack', slot: 'prop', nameVi: 'Ba lô du hành cam', nameZh: '小书包', pinyin: 'xiǎo shū bāo',
    descVi: 'Đựng đầy sổ tay ngữ pháp và bản đồ du lịch!', price: 400, currency: 'xu', rarity: 'de-thuong', tagColor: 'var(--write)',
  },
  {
    id: 'paper-fan', slot: 'prop', nameVi: 'Quạt giấy thư pháp', nameZh: '折扇', pinyin: 'zhé shàn',
    descVi: 'Chiếc quạt xếp vẽ hoa đào đậm chất văn hóa Trung Hoa!', price: 560, currency: 'xu', rarity: 'le-hoi', tagColor: 'var(--comm)',
  },
  {
    id: 'music-notes', slot: 'prop', nameVi: 'Giai điệu bay bổng', nameZh: '音符', pinyin: 'yīn fú',
    descVi: 'Những nốt nhạc màu tím bay quanh Bao khi luyện nghe!', price: 1700, currency: 'xu', rarity: 'huyen-thoai', tagColor: 'var(--listen)',
  },

  // BACKGROUNDS (4)
  {
    id: 'bamboo-grove', slot: 'bg', nameVi: 'Vườn tre bình minh', nameZh: '竹林晨光', pinyin: 'zhú lín',
    descVi: 'Nền xanh mát rợp bóng tre non tươi tắn mỗi sáng!', price: 190, currency: 'xu', rarity: 'co-ban', tagColor: 'var(--read)',
  },
  {
    id: 'boba-cafe', slot: 'bg', nameVi: 'Quán trà sữa pastel', nameZh: '奶茶小店', pinyin: 'nǎi chá diàn',
    descVi: 'Tông kem đào ngọt ngào như góc quán quen của Bao!', price: 320, currency: 'xu', rarity: 'de-thuong', tagColor: 'var(--write)',
  },
  {
    id: 'lantern-street', slot: 'bg', nameVi: 'Phố cổ đèn lồng', nameZh: '灯笼古街', pinyin: 'gǔ jiē',
    descVi: 'Ánh đèn lồng đỏ rực rỡ lễ hội cuối tuần!', price: 550, currency: 'xu', rarity: 'le-hoi', tagColor: 'var(--comm)',
  },
  {
    id: 'starry-night', slot: 'bg', nameVi: 'Bầu trời ngàn sao', nameZh: '星光夜空', pinyin: 'xīng kōng',
    descVi: 'Vầng trăng và những vì sao lấp lánh ước mơ tương lai!', price: 2200, currency: 'xu', limited: true, rarity: 'huyen-thoai', tagColor: 'var(--listen)',
  },
  // XE (4)
  {
    id: 'xe-dap', slot: 'xe', nameVi: 'Xe đạp tre xanh', nameZh: '自行车', pinyin: 'zì xíng chē',
    descVi: 'Chiếc xe đạp mint chở giỏ tre, đạp quanh phố cổ mỗi sáng!', price: 1500, currency: 'xu', rarity: 'co-ban', tagColor: 'var(--read)',
  },
  {
    id: 'xe-may', slot: 'xe', nameVi: 'Xe máy đỏ dạo phố', nameZh: '摩托车', pinyin: 'mó tuō chē',
    descVi: 'Chiếc xe máy đỏ bóng loáng, vi vu khắp các thành phố!', price: 120, currency: 'jade', rarity: 'de-thuong', tagColor: 'var(--comm)',
  },
  {
    id: 'xe-hoi', slot: 'xe', nameVi: 'Ô tô mui trần vàng', nameZh: '汽车', pinyin: 'qì chē',
    descVi: 'Ô tô mui trần vàng nắng, lái đi ngắm hoa đào mùa xuân!', price: 260, currency: 'jade', rarity: 'le-hoi', tagColor: 'var(--write)',
  },
  {
    id: 'xe-lua', slot: 'xe', nameVi: 'Tàu hỏa du hành', nameZh: '火车', pinyin: 'huǒ chē',
    descVi: 'Chuyến tàu hỏa đưa Bao qua núi qua sông tới mọi miền!', price: 380, currency: 'jade', limited: true, rarity: 'huyen-thoai', tagColor: 'var(--listen)',
  },
  // NHA (4)
  {
    id: 'nha-tre', slot: 'nha', nameVi: 'Nhà tre nhỏ xinh', nameZh: '竹屋', pinyin: 'zhú wū',
    descVi: 'Căn nhà tre mộc mạc giữa vườn, sáng nghe chim hót!', price: 2500, currency: 'xu', rarity: 'co-ban', tagColor: 'var(--read)',
  },
  {
    id: 'nha-co', slot: 'nha', nameVi: 'Nhà cổ mái ngói', nameZh: '老房子', pinyin: 'lǎo fáng zi',
    descVi: 'Ngôi nhà cổ mái ngói xám treo đèn lồng đỏ ấm cúng!', price: 180, currency: 'jade', rarity: 'de-thuong', tagColor: 'var(--comm)',
  },
  {
    id: 'biet-thu', slot: 'nha', nameVi: 'Biệt thự vườn đào', nameZh: '别墅', pinyin: 'bié shù',
    descVi: 'Biệt thự hai tầng với vườn hoa đào nở rộ quanh năm!', price: 450, currency: 'jade', rarity: 'le-hoi', tagColor: 'var(--vocab)',
  },
  {
    id: 'lau-dai', slot: 'nha', nameVi: 'Lâu đài mây hồng', nameZh: '城堡', pinyin: 'chéng bǎo',
    descVi: 'Lâu đài hồng trong mơ với tháp vàng lấp lánh trên mây!', price: 900, currency: 'jade', limited: true, rarity: 'huyen-thoai', tagColor: 'var(--review)',
  },
  {
    id: 'nha-cay', slot: 'nha', nameVi: 'Nhà trên cây ngắm sao', nameZh: '树屋', pinyin: 'shù wū',
    descVi: 'Nhà gỗ trên cây có cầu thang xoắn, xích đu và đèn lồng treo cành!', price: 620, currency: 'jade', rarity: 'huyen-thoai', tagColor: 'var(--review)',
  },
  {
    id: 'nha-may', slot: 'nha', nameVi: 'Nhà trên mây mộng mơ', nameZh: '云朵小屋', pinyin: 'yún duǒ xiǎo wū',
    descVi: 'Căn nhà bồng bềnh trên mây, ống khói nhả mây hình trái tim!', price: 780, currency: 'jade', rarity: 'huyen-thoai', tagColor: 'var(--review)',
  },
  {
    id: 'nha-bang', slot: 'nha', nameVi: 'Nhà băng tuyết ấm áp', nameZh: '冰屋', pinyin: 'bīng wū',
    descVi: 'Nhà băng ghép từng viên, ánh vàng ấm hắt ra giữa trời tuyết!', price: 240, currency: 'jade', rarity: 'le-hoi', tagColor: 'var(--listen)',
  },
  {
    id: 'xe-buyt', slot: 'xe', nameVi: 'Xe buýt hai tầng', nameZh: '双层巴士', pinyin: 'shuāng céng bā shì',
    descVi: 'Bao cầm lái xe buýt hai tầng dạo khắp thành phố!', price: 340, currency: 'jade', rarity: 'le-hoi', tagColor: 'var(--read)',
  },
  {
    id: 'thuyen-rong', slot: 'xe', nameVi: 'Thuyền rồng lễ hội', nameZh: '龙舟', pinyin: 'lóng zhōu',
    descVi: 'Bao chèo thuyền rồng đỏ vàng, trống hội rộn ràng!', price: 220, currency: 'jade', limited: true, rarity: 'de-thuong', tagColor: 'var(--read)',
  },
  {
    id: 'khinh-khi-cau', slot: 'xe', nameVi: 'Khinh khí cầu sọc đỏ', nameZh: '热气球', pinyin: 'rè qì qiú',
    descVi: 'Bay lên ngắm cả hành trình từ trên cao cùng Bao!', price: 320, currency: 'jade', rarity: 'le-hoi', tagColor: 'var(--listen)',
  },
  {
    id: 'tu-hop-vien', slot: 'nha', nameVi: 'Tứ hợp viện Bắc Kinh', nameZh: '四合院', pinyin: 'sì hé yuàn',
    descVi: 'Sân trong bốn mặt nhà ngói xám, cổng đỏ truyền thống!', price: 650, currency: 'jade', rarity: 'le-hoi', tagColor: 'var(--write)',
  },
  {
    id: 'leu-mong-co', slot: 'nha', nameVi: 'Lều Mông Cổ thảo nguyên', nameZh: '蒙古包', pinyin: 'méng gǔ bāo',
    descVi: 'Lều tròn trắng trên cỏ xanh như ở Hô Hòa Hạo Đặc!', price: 150, currency: 'jade', rarity: 'de-thuong', tagColor: 'var(--comm)',
  },
  // MO RONG 29 MON (head/face/set/hand/shoes/bg)
  {
    id: 'panda-earmuffs', slot: 'hat', nameVi: 'Bịt tai gấu trúc bông', nameZh: '熊猫耳罩', pinyin: 'xióng māo ěr zhào',
    descVi: 'Đôi bịt tai bông hình gấu trúc giữ ấm khi học bài mùa đông ở Cáp Nhĩ Tân!', price: 180, currency: 'xu', rarity: 'de-thuong', tagColor: 'var(--comm)',
  },
  {
    id: 'tiger-hat', slot: 'hat', nameVi: 'Mũ đầu hổ may mắn', nameZh: '虎头帽', pinyin: 'hǔ tóu mào',
    descVi: 'Mũ hổ truyền thống của trẻ em Trung Hoa, đội vào là thêm dũng khí và may mắn!', price: 240, currency: 'xu', rarity: 'de-thuong', tagColor: 'var(--read)',
  },
  {
    id: 'jade-hairpin', slot: 'hat', nameVi: 'Trâm ngọc bích cài tóc', nameZh: '玉簪', pinyin: 'yù zān',
    descVi: 'Chiếc trâm ngọc xanh thanh nhã như tiểu thư phố cổ Tô Châu.', price: 300, currency: 'xu', rarity: 'de-thuong', tagColor: 'var(--write)',
  },
  {
    id: 'winter-fur-hat', slot: 'hat', nameVi: 'Mũ lông ấm Đông Bắc', nameZh: '棉帽', pinyin: 'mián mào',
    descVi: 'Mũ bông dày có vành che tai, chống rét xứ tuyết Đông Bắc.', price: 320, currency: 'xu', rarity: 'de-thuong', tagColor: 'var(--listen)',
  },
  {
    id: 'dragon-headband', slot: 'hat', nameVi: 'Băng đô rồng vàng', nameZh: '龙头带', pinyin: 'lóng tóu dài',
    descVi: 'Băng đô đầu rồng vàng rực, sẵn sàng cho lễ hội đua thuyền rồng Đoan Ngọ!', price: 380, currency: 'xu', rarity: 'de-thuong', tagColor: 'var(--review)',
  },
  {
    id: 'zhuangyuan-hat', slot: 'hat', nameVi: 'Mũ trạng nguyên đỏ', nameZh: '状元帽', pinyin: 'zhuàng yuán mào',
    descVi: 'Chiếc mũ của người đỗ đầu khoa cử xưa — phần thưởng cho bạn học giỏi nhất chặng!', price: 650, currency: 'xu', rarity: 'le-hoi', tagColor: 'var(--vocab)',
  },
  {
    id: 'plum-sticker', slot: 'glasses', nameVi: 'Hình dán hoa mai má', nameZh: '梅花贴', pinyin: 'méi huā tiē',
    descVi: 'Bông hoa mai nhỏ xinh dán trên má, phong cách trang điểm cổ trang.', price: 60, currency: 'xu', rarity: 'co-ban', tagColor: 'var(--comm)',
  },
  {
    id: 'sleep-mask', slot: 'glasses', nameVi: 'Bịt mắt ngủ mây tre', nameZh: '眼罩', pinyin: 'yǎn zhào',
    descVi: 'Bịt mắt lụa mềm cho Bao chợp mắt sau buổi học chăm chỉ.', price: 130, currency: 'xu', rarity: 'co-ban', tagColor: 'var(--read)',
  },
  {
    id: 'opera-mask', slot: 'glasses', nameVi: 'Mặt nạ Kinh kịch', nameZh: '京剧脸谱', pinyin: 'jīng jù liǎn pǔ',
    descVi: 'Mặt nạ脸谱 vẽ tay của nghệ thuật Kinh kịch Bắc Kinh — đeo vào là thành nghệ sĩ!', price: 620, currency: 'xu', rarity: 'le-hoi', tagColor: 'var(--write)',
  },
  {
    id: 'pyjama-set', slot: 'outfit', nameVi: 'Bộ pyjama sao trăng', nameZh: '睡衣', pinyin: 'shuì yī',
    descVi: 'Bộ đồ ngủ mềm mại in sao trăng — Bao mặc khi ôn bài trước giờ đi ngủ.', price: 300, currency: 'xu', rarity: 'de-thuong', tagColor: 'var(--listen)',
    hidden: true, // Ẩn tạm 02/12: outfit procedural hở vai/cổ mặt sau (builder ống dùng chung) — ẩn tới khi sửa builder
  },
  {
    id: 'sport-set', slot: 'outfit', nameVi: 'Bộ thể thao năng động', nameZh: '运动服', pinyin: 'yùn dòng fú',
    descVi: 'Bộ đồ thể thao khỏe khoắn cho những ngày vận động ngoài trời.', price: 360, currency: 'xu', rarity: 'de-thuong', tagColor: 'var(--review)',
    hidden: true, // Ẩn tạm 02/12: outfit procedural hở vai/cổ mặt sau (builder ống dùng chung) — ẩn tới khi sửa builder
  },
  {
    id: 'kungfu-set', slot: 'outfit', nameVi: 'Bộ Kung Fu xanh ngọc', nameZh: '功夫服', pinyin: 'gōng fu fú',
    descVi: 'Bộ võ phục xanh viền vàng thắt đai đen — Bao tung cước như cao thủ Thiếu Lâm!', price: 480, currency: 'xu', rarity: 'de-thuong', tagColor: 'var(--comm)',
    hidden: true, // Ẩn tạm 02/12: outfit procedural hở vai/cổ mặt sau (builder ống dùng chung) — ẩn tới khi sửa builder
  },
  {
    id: 'qipao-set', slot: 'outfit', nameVi: 'Sườn xám hoa mai', nameZh: '旗袍', pinyin: 'qí páo',
    descVi: 'Sườn xám cách tân thêu hoa mai, duyên dáng như cô nàng Thượng Hải xưa.', price: 700, currency: 'xu', rarity: 'le-hoi', tagColor: 'var(--vocab)',
    hidden: true, // Ẩn tạm 02/12: outfit procedural hở vai/cổ mặt sau (builder ống dùng chung) — ẩn tới khi sửa builder
  },
  {
    id: 'hanfu-set', slot: 'outfit', nameVi: 'Hán phục lụa xanh', nameZh: '汉服', pinyin: 'hàn fú',
    descVi: 'Hán phục tay rộng thướt tha — mặc khi dạo phố cổ Tây An, Lạc Dương.', price: 850, currency: 'xu', rarity: 'le-hoi', tagColor: 'var(--comm)',
    hidden: true, // Ẩn tạm 02/12: outfit procedural hở vai/cổ mặt sau (builder ống dùng chung) — ẩn tới khi sửa builder
  },
  {
    id: 'dragon-dance-set', slot: 'outfit', nameVi: 'Bộ múa rồng lễ hội', nameZh: '舞龙服', pinyin: 'wǔ lóng fú',
    descVi: 'Trang phục múa rồng vảy vàng lấp lánh, chỉ dành cho đội trưởng lễ hội!', price: 2600, currency: 'xu', limited: true, rarity: 'huyen-thoai', tagColor: 'var(--read)',
    hidden: true, // Ẩn tạm 02/12: outfit procedural hở vai/cổ mặt sau (builder ống dùng chung) — ẩn tới khi sửa builder
  },
  {
    id: 'tanghulu', slot: 'prop', nameVi: 'Xiên kẹo hồ lô', nameZh: '糖葫芦', pinyin: 'táng hú lu',
    descVi: 'Xiên sơn tra bọc đường bóng loáng — món quà vặt huyền thoại của phố Bắc Kinh!', price: 100, currency: 'xu', rarity: 'co-ban', tagColor: 'var(--write)',
  },
  {
    id: 'rattle-drum', slot: 'prop', nameVi: 'Trống lắc tay', nameZh: '拨浪鼓', pinyin: 'bō làng gǔ',
    descVi: 'Chiếc trống lắc kêu lách cách của người bán hàng rong xưa, lắc là vui!', price: 140, currency: 'xu', rarity: 'co-ban', tagColor: 'var(--listen)',
  },
  {
    id: 'calligraphy-brush', slot: 'prop', nameVi: 'Bút lông thư pháp', nameZh: '毛笔', pinyin: 'máo bǐ',
    descVi: 'Cây bút lông cán tre — cầm vào là muốn viết chữ Hán thật đẹp!', price: 220, currency: 'xu', rarity: 'de-thuong', tagColor: 'var(--review)',
  },
  {
    id: 'paper-kite', slot: 'prop', nameVi: 'Diều giấy cá chép', nameZh: '风筝', pinyin: 'fēng zheng',
    descVi: 'Con diều cá chép rực rỡ bay cao trong lễ hội diều Duy Phường.', price: 340, currency: 'xu', rarity: 'de-thuong', tagColor: 'var(--vocab)',
  },
  {
    id: 'oil-paper-umbrella', slot: 'prop', nameVi: 'Ô giấy dầu hoa đào', nameZh: '油纸伞', pinyin: 'yóu zhǐ sǎn',
    descVi: 'Chiếc ô giấy dầu vẽ hoa đào — che mưa nắng khi dạo Tây Hồ Hàng Châu.', price: 480, currency: 'xu', rarity: 'le-hoi', tagColor: 'var(--comm)',
  },
  {
    id: 'jade-flute', slot: 'prop', nameVi: 'Sáo ngọc ngang', nameZh: '笛子', pinyin: 'dí zi',
    descVi: 'Cây sáo trúc gắn ngọc, thổi lên giai điệu cổ phong du dương.', price: 650, currency: 'xu', rarity: 'le-hoi', tagColor: 'var(--read)',
  },
  {
    id: 'rattan-slippers', slot: 'shoes', nameVi: 'Dép mây tre mát', nameZh: '藤拖鞋', pinyin: 'téng tuō xié',
    descVi: 'Đôi dép đan mây tre nhẹ tênh cho ngày hè dạo vườn tre.', price: 50, currency: 'xu', rarity: 'co-ban', tagColor: 'var(--write)',
  },
  {
    id: 'rain-boots', slot: 'shoes', nameVi: 'Ủng mưa vàng vịt con', nameZh: '雨靴', pinyin: 'yǔ xuē',
    descVi: 'Đôi ủng vàng hình vịt con — mưa Quế Lâm cũng hóa trò chơi!', price: 170, currency: 'xu', rarity: 'de-thuong', tagColor: 'var(--listen)',
  },
  {
    id: 'tiger-shoes', slot: 'shoes', nameVi: 'Giày đầu hổ trẻ thơ', nameZh: '虎头鞋', pinyin: 'hǔ tóu xié',
    descVi: 'Đôi giày vải thêu mặt hổ mà trẻ em Trung Hoa mang để trừ tà, thêm khỏe mạnh.', price: 210, currency: 'xu', rarity: 'de-thuong', tagColor: 'var(--review)',
  },
  {
    id: 'red-sneakers', slot: 'shoes', nameVi: 'Giày thể thao đỏ', nameZh: '红色运动鞋', pinyin: 'hóng sè yùn dòng xié',
    descVi: 'Đôi giày thể thao đỏ rực — chạy khắp 34 địa điểm không biết mỏi!', price: 230, currency: 'xu', rarity: 'de-thuong', tagColor: 'var(--vocab)',
  },
  {
    id: 'kungfu-cloth-shoes', slot: 'shoes', nameVi: 'Giày vải Kung Fu', nameZh: '布鞋', pinyin: 'bù xié',
    descVi: 'Giày vải đen đế mềm chuẩn võ sư — đi kèm bộ Kung Fu là hết ý!', price: 250, currency: 'xu', rarity: 'de-thuong', tagColor: 'var(--comm)',
  },
  {
    id: 'embroidered-shoes', slot: 'shoes', nameVi: 'Giày thêu hoa sen', nameZh: '绣花鞋', pinyin: 'xiù huā xié',
    descVi: 'Đôi giày lụa thêu hoa sen tinh xảo, hợp nhất với Hán phục và sườn xám.', price: 290, currency: 'xu', rarity: 'de-thuong', tagColor: 'var(--read)',
  },
  {
    id: 'west-lake-bg', slot: 'bg', nameVi: 'Tây Hồ Hàng Châu', nameZh: '西湖', pinyin: 'xī hú',
    descVi: 'Nền cảnh Tây Hồ với tháp Lôi Phong và cầu Đoạn — nơi Bao đến ở chặng Hàng Châu.', price: 480, currency: 'xu', rarity: 'le-hoi', tagColor: 'var(--write)',
  },
  {
    id: 'great-wall-bg', slot: 'bg', nameVi: 'Vạn Lý Trường Thành', nameZh: '长城', pinyin: 'cháng chéng',
    descVi: 'Nền tường thành uốn lượn trên núi xanh — đích đến tự hào của hành trình!', price: 750, currency: 'xu', rarity: 'le-hoi', tagColor: 'var(--listen)',
  },
  {
    id: 'forbidden-city-bg', slot: 'bg', nameVi: 'Tử Cấm Thành Bắc Kinh', nameZh: '故宫', pinyin: 'gù gōng',
    descVi: 'Nền cung điện mái vàng tường đỏ uy nghi — khung cảnh về đích tại Bắc Kinh.', price: 900, currency: 'xu', limited: true, jadePrice: 60, rarity: 'le-hoi', tagColor: 'var(--review)',
  },
  // ===== SET NGUYỆT THẦN (5 MÓN ĐỘC QUYỀN SỔ MÙA / PASS THÁNG) =====
  {
    id: 'moon-boots', slot: 'shoes', nameVi: 'Hài Mây Vàng Nguyệt Thần', nameZh: '金云靴', pinyin: 'jīn yún xuē',
    descVi: 'Mảnh 1/5 Set Nguyệt Thần (Mốc 5 Sổ Mùa): đôi hài vân mây viền vàng ánh trăng.', price: 0, currency: 'xu', exclusiveSource: 'monthly-pass', rarity: 'huyen-thoai', tagColor: 'var(--review)',
  },
  {
    id: 'moon-glasses', slot: 'glasses', nameVi: 'Kính Trăng Sao Hoàng Kim', nameZh: '星月眼镜', pinyin: 'xīng yuè yǎn jìng',
    descVi: 'Mảnh 2/5 Set Nguyệt Thần (Mốc 15 Sổ Mùa): gọng vàng gắn trăng lưỡi liềm và sao nhỏ.', price: 0, currency: 'xu', exclusiveSource: 'monthly-pass', rarity: 'huyen-thoai', tagColor: 'var(--listen)',
  },
  {
    id: 'moon-staff', slot: 'prop', nameVi: 'Quyền Trượng Ngọc Thố', nameZh: '玉兔权杖', pinyin: 'yù tù quán zhàng',
    descVi: 'Mảnh 3/5 Set Nguyệt Thần (Mốc 25 Sổ Mùa): trượng vàng khảm trăng khuyết phát sáng.', price: 0, currency: 'xu', exclusiveSource: 'monthly-pass', rarity: 'huyen-thoai', tagColor: 'var(--review)',
  },
  {
    id: 'moon-robe', slot: 'outfit', nameVi: 'Áo Choàng Nguyệt Thần', nameZh: '月神礼服', pinyin: 'yuè shén lǐ fú',
    descVi: 'Mảnh 4/5 Set Nguyệt Thần (Mốc 35 Sổ Mùa): lễ phục đêm trăng thêu mây vàng quý tộc.', price: 0, currency: 'xu', exclusiveSource: 'monthly-pass', rarity: 'huyen-thoai', tagColor: 'var(--comm)',
    hidden: true, // Ẩn tạm 02/12: outfit procedural hở vai/cổ mặt sau (builder ống dùng chung) — ẩn tới khi sửa builder
  },
  {
    id: 'moon-crown', slot: 'hat', nameVi: 'Vương Miện Nguyệt Thần', nameZh: '月神皇冠', pinyin: 'yuè shén huáng guān',
    descVi: 'Mảnh 5/5 Đích Mùa (Mốc 40 Sổ Mùa): vương miện trăng vàng hoàn thiện Full Set Nguyệt Thần!', price: 0, currency: 'xu', exclusiveSource: 'monthly-pass', rarity: 'huyen-thoai', tagColor: 'var(--review)',
  },
  // ===== TƯ THẾ TƯƠNG TÁC 3D (pose — Tự do, Chào hỏi, Ăn mừng miễn phí; 7 tư thế bán tại Tiệm) =====
  {
    id: 'pose-walk', slot: 'pose', nameVi: 'Tư thế Đi dạo', nameZh: '散步', pinyin: 'sàn bù',
    descVi: 'Bao đi dạo lạch bạch vòng quanh sân khấu ngắm nhà và xe cực dễ thương!', price: 120, currency: 'xu', rarity: 'co-ban', tagColor: 'var(--read)',
  },
  {
    id: 'pose-sit', slot: 'pose', nameVi: 'Tư thế Ngồi nghỉ', nameZh: '坐下', pinyin: 'zuò xià',
    descVi: 'Bao trải chiếu mây tre ngồi bệt duỗi 2 chân vẫy nhẹ thư giãn sau giờ học!', price: 160, currency: 'xu', rarity: 'co-ban', tagColor: 'var(--vocab)',
  },
  {
    id: 'pose-use-prop', slot: 'pose', nameVi: 'Tư thế Chơi đồ', nameZh: '玩宝贝', pinyin: 'wán bǎo bèi',
    descVi: 'Tự động diễn động tác riêng theo món đang cầm: uống trà sữa, phẩy quạt, thổi sáo, múa bút!', price: 190, currency: 'xu', rarity: 'de-thuong', tagColor: 'var(--write)',
  },
  {
    id: 'pose-sleep', slot: 'pose', nameVi: 'Tư thế Ngủ gật', nameZh: '打盹儿', pinyin: 'dǎ dǔnr',
    descVi: 'Bao nhắm tịt mắt ︶ ︶ gục đầu ngủ gật kèm hiệu ứng bọt ngủ siêu cưng!', price: 220, currency: 'xu', rarity: 'de-thuong', tagColor: 'var(--listen)',
  },
  {
    id: 'pose-photo', slot: 'pose', nameVi: 'Tư thế Chụp ảnh', nameZh: '拍照', pinyin: 'pāi zhào',
    descVi: 'Tạo dáng ảnh bìa Pop Mart nghiêng đầu giơ tay cực ăn ảnh khi chụp Photo Booth!', price: 260, currency: 'xu', rarity: 'de-thuong', tagColor: 'var(--comm)',
  },
  {
    id: 'pose-dance', slot: 'pose', nameVi: 'Tư thế Nhảy múa', nameZh: '跳舞', pinyin: 'tiào wǔ',
    descVi: 'Bao nhún nhảy lắc lư theo điệu nhạc lễ hội cực sung!', price: 320, currency: 'xu', rarity: 'le-hoi', tagColor: 'var(--comm)',
  },
  {
    id: 'pose-kungfu', slot: 'pose', nameVi: 'Tư thế Kung Fu', nameZh: '功夫', pinyin: 'gōng fu',
    descVi: 'Chuỗi 3 chiêu võ liên hoàn: đấm thẳng, đá cao và tấn Hạc kèm tia khí hoàng kim!', price: 380, currency: 'xu', rarity: 'le-hoi', tagColor: 'var(--review)',
  },
  // ===== ĐỢT TẾT 02/12 — 8 MÓN MỚI CỦA HADES (GLB 3D thật) =====
  {
    id: 'lion-dance-hat', slot: 'hat', nameVi: 'Mũ lân đỏ đón Tết', nameZh: '舞狮帽', pinyin: 'wǔ shī mào',
    descVi: 'Đầu lân đỏ rực với sừng vàng và tua rua — đội vào là rước lộc đầu năm!', price: 560, currency: 'xu', rarity: 'le-hoi', tagColor: 'var(--comm)',
  },
  {
    id: 'tangerine-hat', slot: 'hat', nameVi: 'Mũ quả quýt vàng', nameZh: '橘子帽', pinyin: 'jú zi mào',
    descVi: 'Quả quýt căng mọng đội đầu, kèm đồng tiền vàng chúc đại cát đại lợi!', price: 260, currency: 'xu', rarity: 'de-thuong', tagColor: 'var(--write)',
  },
  {
    id: 'peach-blossom-crown', slot: 'hat', nameVi: 'Vương miện hoa đào', nameZh: '桃花冠', pinyin: 'táo huā guān',
    descVi: 'Vòng hoa đào hồng nở rộ quanh đầu — biểu tượng mùa xuân phương Bắc!', price: 420, currency: 'xu', rarity: 'le-hoi', tagColor: 'var(--comm)',
  },
  {
    id: 'couplet-headband', slot: 'hat', nameVi: 'Băng đô câu đối đỏ', nameZh: '对联头带', pinyin: 'duì lián tóu dài',
    descVi: 'Băng đô đỏ treo đôi câu đối vàng mini, học chữ Hán ngay trên đầu!', price: 160, currency: 'xu', rarity: 'de-thuong', tagColor: 'var(--read)',
  },
  {
    id: 'red-envelope', slot: 'prop', nameVi: 'Bao lì xì đỏ may mắn', nameZh: '红包', pinyin: 'hóng bāo',
    descVi: 'Bao lì xì đỏ gắn đồng tiền vàng — cầm vào là thấy Tết về!', price: 120, currency: 'xu', rarity: 'co-ban', tagColor: 'var(--review)',
  },
  {
    id: 'peach-branch', slot: 'prop', nameVi: 'Cành đào Tết cầm tay', nameZh: '桃花枝', pinyin: 'táo huā zhī',
    descVi: 'Cành đào hồng thắm đầy hoa và nụ, cầm đi chúc Tết khắp phố!', price: 340, currency: 'xu', rarity: 'de-thuong', tagColor: 'var(--comm)',
  },
  {
    id: 'mini-lantern', slot: 'prop', nameVi: 'Đèn lồng mini cầm tay', nameZh: '小灯笼', pinyin: 'xiǎo dēng long',
    descVi: 'Chiếc đèn lồng đỏ mini phát sáng, xách đi rước đèn đêm hội!', price: 280, currency: 'xu', rarity: 'le-hoi', tagColor: 'var(--listen)',
  },
  {
    id: 'red-embroidered-shoes', slot: 'shoes', nameVi: 'Giày vải đỏ thêu hoa', nameZh: '红绣花鞋', pinyin: 'hóng xiù huā xié',
    descVi: 'Đôi giày vải đỏ thêu hoa đế cong truyền thống — diện cùng Đường trang là trọn bộ Tết!', price: 270, currency: 'xu', rarity: 'de-thuong', tagColor: 'var(--vocab)',
  },
];

export const SHOP_CATALOG: ShopItem[] = RAW_SHOP_CATALOG.map((item) =>
  item.currency === 'xu' && item.price > 0 && !item.exclusiveSource
    ? { ...item, price: scaleShopXuPrice(item.price, item.id) }
    : item
);

/**
 * Giá Ngọc mở nhanh cho 5 món Xu biểu tượng — đồng bộ với
 * `JADE_SHOP_PRICES` trên Cloudflare Worker (giữ nguyên giá Ngọc theo mục 7).
 */
export const JADE_QUICK_PRICES: Record<string, number> = {
  crown: 60,
  'hanfu-set': 55,
  'dragon-dance-set': 70,
  'great-wall-bg': 50,
  'forbidden-city-bg': 60,
};

/**
 * Toàn bộ giá Ngọc phía app (14 món xe/nhà giá chính thức + 5 giá mở
 * nhanh) — phải khớp 100% `JADE_SHOP_PRICES` phía Worker, test đối
 * chiếu ở shopPrices.test.ts.
 */
export const JADE_SHOP_PRICES: Record<string, number> = {
  ...Object.fromEntries(
    SHOP_CATALOG.filter((i) => i.currency === 'jade').map((i) => [i.id, i.price])
  ),
  ...JADE_QUICK_PRICES,
};

/** Danh sách món LIMITED (chỉ mở bán theo sự kiện, cờ do Worker giữ). */
export const LIMITED_ITEM_IDS: string[] = SHOP_CATALOG.filter((i) => i.limited).map((i) => i.id);

/**
 * Món Ngọc có được mua bằng Ngọc Khóa hay không (SPEC-CAU-CA-YUBAO.md mục 7):
 * Chỉ món KHÔNG LIMITED và giá Ngọc ≤ 150 mới được trừ Ngọc Khóa trước.
 */
export function isShopItemLockedJadeAllowed(itemId: string): boolean {
  if (LIMITED_ITEM_IDS.includes(itemId)) return false;
  const cost = JADE_SHOP_PRICES[itemId];
  return typeof cost === 'number' && cost > 0 && cost <= 150;
}

export function getItemJadePrice(itemId: string): number | undefined {
  return JADE_QUICK_PRICES[itemId] ?? SHOP_BY_ID.get(itemId)?.jadePrice;
}

export const SHOP_BY_ID = new Map(SHOP_CATALOG.map((item) => [item.id, item]));

export function getShopItem(id: string): ShopItem | undefined {
  return SHOP_BY_ID.get(id);
}

/** Map legacy single BaoAccessory into multi-slot BaoWardrobe cleanly */
export function legacyAccessoryToWardrobe(acc?: BaoAccessory): BaoWardrobe {
  const base = { ...DEFAULT_WARDROBE };
  if (!acc || acc === 'none') return base;
  const item = SHOP_BY_ID.get(acc);
  if (item) {
    base[item.slot] = item.id;
  }
  return base;
}

export function resolveWardrobe(progress: ProgressRecord): BaoWardrobe {
  if (progress.wardrobe) {
    return {
      ...DEFAULT_WARDROBE,
      ...progress.wardrobe,
    };
  }
  return legacyAccessoryToWardrobe(progress.equippedAccessory);
}

export function getOwnedItemIds(progress: ProgressRecord): Set<string> {
  return new Set(progress.ownedItems ?? []);
}
