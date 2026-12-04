/**
 * Hệ thống Nội Dung Sống (`npcQuests.ts` — Task C1, C2, C3, C4 + Kết Bạn & Nhắn Tin Riêng DM):
 * - Nhiệm vụ NPC có dấu `!` / `?` trên đầu NPC & phần thưởng Xu
 * - Danh mục 8 Món Hot Lề Đường (mua từ NPC hàng rong, ăn tạo hiệu ứng, giao nhiệm vụ)
 * - Sạp Quần Áo & Phụ Kiện Giá Rẻ Chợ Đêm (15–45 Xu) kèm Minigame Mặc Cả Tiếng Trung
 * - Kết bạn cục bộ + Hộp Nhắn Tin Riêng 1-1 có kiểm duyệt an toàn trẻ em
 */

import { scopedWorldKey } from '../services/accountSlots';
import { ChatRateLimiter } from './chatModeration';
import type { ChibiAvatarConfig, CosmeticCategory } from './types';

// ============================================================================
// 1. MÓN HOT LỀ ĐƯỜNG (C2 & C3)
// ============================================================================
export interface StreetFoodItem {
  id: string;
  nameVi: string;
  nameZh: string;
  py: string;
  emoji: string;
  priceXu: number;
  vendorKind: 'tanghulu' | 'bbq' | 'jianbing' | 'lemon_tea';
  eatZh: string;
  eatVi: string;
}

export const STREET_FOODS: StreetFoodItem[] = [
  {
    id: 'food_tanghulu',
    nameVi: 'Xiên Kẹo Hồ Lô Giòn Ngọt',
    nameZh: '冰糖葫芦',
    py: 'bīng táng hú lu',
    emoji: '🍡',
    priceXu: 12,
    vendorKind: 'tanghulu',
    eatZh: '冰糖葫芦又酸又甜，好好吃！',
    eatVi: 'Kẹo hồ lô chua chua ngọt ngọt giòn tan ngon quá!',
  },
  {
    id: 'food_lamb_skewer',
    nameVi: 'Xiên Nướng Cừu Thì Là',
    nameZh: '羊肉串',
    py: 'yáng ròu chuàn',
    emoji: '🍢',
    priceXu: 15,
    vendorKind: 'bbq',
    eatZh: '夜市烧烤太香了！再来一串！',
    eatVi: 'Xiên nướng Chợ Đêm thơm lừng! Cho thêm một xiên nữa!',
  },
  {
    id: 'food_stinky_tofu',
    nameVi: 'Đậu Hũ Thối Trường Sa',
    nameZh: '臭豆腐',
    py: 'chòu dòu fu',
    emoji: '🧆',
    priceXu: 14,
    vendorKind: 'bbq',
    eatZh: '闻起来臭，吃起来真香！',
    eatVi: 'Ngửi thì lạ nhưng ăn vào giòn thơm mê ly!',
  },
  {
    id: 'food_jianbing',
    nameVi: 'Bánh Kếp Trứng Giòn',
    nameZh: '煎饼果子',
    py: 'jiān bǐng guǒ zi',
    emoji: '🌯',
    priceXu: 16,
    vendorKind: 'jianbing',
    eatZh: '热乎乎的煎饼果子，太满足了！',
    eatVi: 'Bánh kếp trứng nóng hổi giòn rụm, ấm bụng quá!',
  },
  {
    id: 'food_xiaolongbao',
    nameVi: 'Tiểu Long Bao Hấp Nóng',
    nameZh: '小笼包',
    py: 'xiǎo lóng bāo',
    emoji: '🥟',
    priceXu: 18,
    vendorKind: 'jianbing',
    eatZh: '小笼包汤汁满满，小心烫哦！',
    eatVi: 'Tiểu Long Bao đầy nước súp ngọt, coi chừng nóng nha!',
  },
  {
    id: 'food_lemon_tea',
    nameVi: 'Trà Chanh Giã Tay Mát Lạnh',
    nameZh: '手打柠檬茶',
    py: 'shǒu dǎ níng méng chá',
    emoji: '🍋',
    priceXu: 12,
    vendorKind: 'lemon_tea',
    eatZh: '冰冰凉凉的手打柠檬茶真解渴！',
    eatVi: 'Trà chanh giã tay mát lạnh giải khát cực đã!',
  },
  {
    id: 'food_brown_boba',
    nameVi: 'Trà Sữa Trân Châu Đường Đen',
    nameZh: '黑糖珍珠奶茶',
    py: 'hēi táng zhēn zhū nǎi chá',
    emoji: '🧋',
    priceXu: 16,
    vendorKind: 'lemon_tea',
    eatZh: '黑糖珍珠软软糯糯的！',
    eatVi: 'Trân châu đường đen dẻo mềm siêu ngon!',
  },
  {
    id: 'food_panda_icecream',
    nameVi: 'Kem Gấu Trúc Trà Xanh',
    nameZh: '熊猫抹茶冰淇淋',
    py: 'xióng māo mǒ chá bīng qí lín',
    emoji: '🍦',
    priceXu: 10,
    vendorKind: 'tanghulu',
    eatZh: '熊猫冰淇淋可爱到舍不得吃！',
    eatVi: 'Kem Gấu Trúc dễ thương tới mức không nỡ ăn luôn!',
  },
];

const SNACK_BAG_KEY = 'yubao-world2d-snack-bag-v1';

export function loadSnackBag(): Record<string, number> {
  try {
    const raw = localStorage.getItem(scopedWorldKey(SNACK_BAG_KEY));
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export function addSnackToBag(foodId: string, delta = 1): Record<string, number> {
  const bag = loadSnackBag();
  bag[foodId] = Math.max(0, (bag[foodId] ?? 0) + delta);
  try {
    localStorage.setItem(scopedWorldKey(SNACK_BAG_KEY), JSON.stringify(bag));
  } catch {
    // ignore
  }
  // B6: Ghi nhận món nhiệm vụ CHỈ KHI mua/thu SAU lúc đã nhận nhiệm vụ!
  if (delta > 0) {
    const qStore = loadQuestStore();
    let changed = false;
    for (const q of NPC_QUESTS) {
      if (q.kind === 'bring_food' && q.requireFoodId === foodId && qStore.active.includes(q.id)) {
        const curMap = qStore.acquiredForQuest ?? {};
        curMap[q.id] = (curMap[q.id] ?? 0) + delta;
        qStore.acquiredForQuest = curMap;
        changed = true;
      }
    }
    if (changed) saveQuestStore(qStore);
  }
  return bag;
}

// ============================================================================
// 2. SẠP QUẦN ÁO GIÁ RẺ CHỢ ĐÊM & MẶC CẢ TIẾNG TRUNG (C4)
// ============================================================================
export interface NightMarketClothingDeal {
  id: string;
  cosmeticKey: string;
  category: CosmeticCategory;
  itemId: string;
  patch: Partial<ChibiAvatarConfig>;
  nameVi: string;
  nameZh: string;
  emoji: string;
  basePriceXu: number;
  bargainPriceXu: number;
}

export const NIGHT_MARKET_DEALS: NightMarketClothingDeal[] = [
  {
    id: 'nm-1',
    cosmeticKey: 'outfit:sporty_panda',
    category: 'outfit',
    itemId: 'sporty_panda',
    patch: { outfit: 'sporty_panda' },
    nameVi: 'Áo Thể Thao Chợ Đêm (Giá hời)',
    nameZh: '夜市运动潮服',
    emoji: '🏃',
    basePriceXu: 45,
    bargainPriceXu: 30,
  },
  {
    id: 'nm-2',
    cosmeticKey: 'outfit:street_pink',
    category: 'outfit',
    itemId: 'street_pink',
    patch: { outfit: 'street_pink' },
    nameVi: 'Hoodie Đào Sale Đêm',
    nameZh: '蜜桃特价卫衣',
    emoji: '🧥',
    basePriceXu: 40,
    bargainPriceXu: 28,
  },
  {
    id: 'nm-3',
    cosmeticKey: 'bottom:jeans_blue',
    category: 'bottom',
    itemId: 'jeans_blue',
    patch: { bottom: 'jeans_blue' },
    nameVi: 'Quần Jean Bình Dân',
    nameZh: '平价牛仔裤',
    emoji: '👖',
    basePriceXu: 25,
    bargainPriceXu: 18,
  },
  {
    id: 'nm-4',
    cosmeticKey: 'bottom:pleated_white',
    category: 'bottom',
    itemId: 'pleated_white',
    patch: { bottom: 'pleated_white' },
    nameVi: 'Chân Váy Xếp Ly Sale',
    nameZh: '百褶裙特惠',
    emoji: '🤍',
    basePriceXu: 28,
    bargainPriceXu: 20,
  },
  {
    id: 'nm-5',
    cosmeticKey: 'hat:cap_street',
    category: 'hat',
    itemId: 'cap_street',
    patch: { hat: 'cap_street' },
    nameVi: 'Mũ Lưỡi Trai Chợ Đêm',
    nameZh: '夜市棒球帽',
    emoji: '🧢',
    basePriceXu: 22,
    bargainPriceXu: 15,
  },
  {
    id: 'nm-6',
    cosmeticKey: 'glasses:cool_shades',
    category: 'glasses',
    itemId: 'cool_shades',
    patch: { glasses: 'cool_shades' },
    nameVi: 'Kính Râm Thời Trang Rẻ',
    nameZh: '潮流墨镜',
    emoji: '🕶️',
    basePriceXu: 30,
    bargainPriceXu: 20,
  },
  {
    id: 'nm-7',
    cosmeticKey: 'prop:tanghulu',
    category: 'prop',
    itemId: 'tanghulu',
    patch: { prop: 'tanghulu' },
    nameVi: 'Xiên Kẹo Hồ Lô Cầm Tay',
    nameZh: '手持糖葫芦',
    emoji: '🍡',
    basePriceXu: 20,
    bargainPriceXu: 14,
  },
  {
    id: 'nm-8',
    cosmeticKey: 'prop:red_lantern',
    category: 'prop',
    itemId: 'red_lantern',
    patch: { prop: 'red_lantern' },
    nameVi: 'Đèn Lồng Đỏ Cầm Tay',
    nameZh: '夜市小红灯笼',
    emoji: '🏮',
    basePriceXu: 32,
    bargainPriceXu: 22,
  },
];

export const BARGAIN_CHALLENGES = [
  {
    promptVi: 'Bạn muốn mặc cả "Đắt quá, bớt chút đi ạ!" bằng tiếng Trung — chọn câu đúng:',
    correct: '太贵了，便宜一点吧！',
    choices: ['太贵了，便宜一点吧！', '我要去学校上课！', '今天天气很冷！'],
  },
  {
    promptVi: 'Bạn muốn hỏi "Cái này bao nhiêu tiền?" — chọn câu chuẩn:',
    correct: '这个多少钱？',
    choices: ['这个多少钱？', '你叫什么名字？', '请问洗手间在哪里？'],
  },
  {
    promptVi: 'Bạn muốn nói "Có thể giảm giá chút không?" — chọn câu đúng:',
    correct: '可以打折吗？',
    choices: ['可以打折吗？', '我喜欢喝奶茶！', '谢谢再见！'],
  },
];

// ============================================================================
// 3. HỆ THỐNG NHIỆM VỤ NPC (C1 — CÓ DẤU ! VÀ ?)
// ============================================================================
export interface NpcQuestDef {
  id: string;
  npcId: string;
  titleVi: string;
  kind: 'bring_food' | 'quiz_talk';
  introZh: string;
  introVi: string;
  requireFoodId?: string;
  quizQuestionVi?: string;
  quizCorrect?: string;
  quizChoices?: string[];
  rewardXu: number;
  doneZh: string;
  doneVi: string;
}

export const NPC_QUESTS: NpcQuestDef[] = [
  {
    id: 'q-an-tanghulu',
    npcId: 'plaza-an',
    titleVi: 'Mua Kẹo Hồ Lô cho An Nhiên',
    kind: 'bring_food',
    introZh: '我好想吃冰糖葫芦！能帮我买一串吗？',
    introVi: 'Tớ thèm Kẹo Hồ Lô quá! Bạn mua ở xe hàng rong giúp tớ 1 xiên nhé (thưởng +40 Xu)!',
    requireFoodId: 'food_tanghulu',
    rewardXu: 40,
    doneZh: '哇！太谢谢你啦，真好吃！',
    doneVi: 'Oa! Cảm ơn bạn nhiều lắm, ngon tuyệt vời! (+40 Xu)',
  },
  {
    id: 'q-minh-greet',
    npcId: 'plaza-minh',
    titleVi: 'Đố nhanh Hán tự cùng Minh Khôi',
    kind: 'quiz_talk',
    introZh: '考考你！“购物街”是什么意思？',
    introVi: 'Đố bạn chút nhé! Từ “购物街” nghĩa là gì nào?',
    quizQuestionVi: 'Chọn nghĩa đúng của từ “购物街” (gòu wù jiē):',
    quizCorrect: 'Phố Mua Sắm',
    quizChoices: ['Phố Mua Sắm', 'Bệnh Viện', 'Nhà Ga Cao Tốc'],
    rewardXu: 30,
    doneZh: '答对啦！你中文真棒！',
    doneVi: 'Đúng chuẩn luôn! Tiếng Trung của bạn giỏi quá! (+30 Xu)',
  },
  {
    id: 'q-vy-lemon',
    npcId: 'school-student-vy',
    titleVi: 'Tiếp sức Trà Chanh cho học bá Khánh Vy',
    kind: 'bring_food',
    introZh: '复习好累呀，想喝一杯手打柠檬茶！',
    introVi: 'Ôn bài mệt quá, tớ muốn uống 1 ly Trà Chanh Giã Tay! Mua giúp tớ ở sạp hàng rong nhé (+45 Xu)!',
    requireFoodId: 'food_lemon_tea',
    rewardXu: 45,
    doneZh: '喝完充满能量了！谢谢朋友！',
    doneVi: 'Uống xong tràn đầy năng lượng luôn! Cảm ơn bạn! (+45 Xu)',
  },
  {
    id: 'q-ngoc-bbq',
    npcId: 'night-stroller',
    titleVi: 'Săn Xiên Nướng Chợ Đêm cùng Bảo Ngọc',
    kind: 'bring_food',
    introZh: '夜市的羊肉串超香！帮我带一串好不好？',
    introVi: 'Xiên nướng Chợ Đêm thơm quá trời! Mua giúp tớ 1 xiên Cừu Nướng ở sạp Chợ Đêm nha (+45 Xu)!',
    requireFoodId: 'food_lamb_skewer',
    rewardXu: 45,
    doneZh: '太香了！我们是最佳吃货搭档！',
    doneVi: 'Thơm nức mũi! Tụi mình đúng là cặp bài trùng ăn vặt! (+45 Xu)',
  },
  {
    id: 'q-long-race',
    npcId: 'garage-racer-long',
    titleVi: 'Thử thách khẩu lệnh Đường Đua',
    kind: 'quiz_talk',
    introZh: '赛车手问题：“快一点”怎么说？',
    introVi: 'Câu hỏi tay đua: Muốn cổ vũ "Nhanh lên chút nữa!" chọn câu nào?',
    quizQuestionVi: 'Chọn câu tiếng Trung có nghĩa "Nhanh lên một chút!":',
    quizCorrect: '快一点！(Kuài yì diǎn!)',
    quizChoices: ['快一点！(Kuài yì diǎn!)', '慢一点！(Màn yì diǎn!)', '太贵了！(Tài guì le!)'],
    rewardXu: 35,
    doneZh: '没错！全速前进！',
    doneVi: 'Chuẩn không cần chỉnh! Tăng tốc thôi! (+35 Xu)',
  },
];

export type QuestStatus = 'available' | 'active' | 'ready' | 'completed';

const QUEST_STATE_KEY = 'yubao-world2d-quests-v1';

export interface QuestProgressStore {
  active: string[];
  completed: string[];
  acquiredForQuest?: Record<string, number>;
}

export function loadQuestStore(): QuestProgressStore {
  try {
    const raw = localStorage.getItem(scopedWorldKey(QUEST_STATE_KEY));
    if (!raw) return { active: [], completed: [], acquiredForQuest: {} };
    const p = JSON.parse(raw) as Partial<QuestProgressStore>;
    return {
      active: Array.isArray(p.active) ? p.active : [],
      completed: Array.isArray(p.completed) ? p.completed : [],
      acquiredForQuest: p.acquiredForQuest && typeof p.acquiredForQuest === 'object' ? p.acquiredForQuest : {},
    };
  } catch {
    return { active: [], completed: [], acquiredForQuest: {} };
  }
}

export function saveQuestStore(store: QuestProgressStore) {
  try {
    localStorage.setItem(scopedWorldKey(QUEST_STATE_KEY), JSON.stringify(store));
  } catch {
    // ignore
  }
}

export function getNpcQuestStatus(npcId: string): { quest: NpcQuestDef; status: QuestStatus } | null {
  const q = NPC_QUESTS.find((x) => x.npcId === npcId);
  if (!q) return null;
  const store = loadQuestStore();
  if (store.completed.includes(q.id)) return { quest: q, status: 'completed' };
  if (store.active.includes(q.id)) {
    if (q.kind === 'bring_food' && q.requireFoodId) {
      const bag = loadSnackBag();
      const acquiredAfterAccept = store.acquiredForQuest?.[q.id] ?? 0;
      if ((bag[q.requireFoodId] ?? 0) > 0 && acquiredAfterAccept > 0) return { quest: q, status: 'ready' };
    }
    return { quest: q, status: 'active' };
  }
  return { quest: q, status: 'available' };
}

// ============================================================================
// 4. KẾT BẠN & NHẮN TIN RIÊNG 1-1 (AN TOÀN TRẺ EM)
// ============================================================================
const LOCAL_FRIENDS_KEY = 'yubao-world2d-local-friends-v1';
const DM_STORAGE_KEY = 'yubao-world2d-dm-v1';

export interface LocalFriend {
  id: string;
  name: string;
  roleVi: string;
  addedAt: string;
}

export interface DirectMessage {
  from: 'me' | 'them';
  text: string;
  py?: string;
  vi?: string;
  at: string;
}

export function loadLocalFriends(): LocalFriend[] {
  try {
    const raw = localStorage.getItem(scopedWorldKey(LOCAL_FRIENDS_KEY));
    return raw ? (JSON.parse(raw) as LocalFriend[]) : [];
  } catch {
    return [];
  }
}

export function isLocalFriend(id: string): boolean {
  return loadLocalFriends().some((f) => f.id === id);
}

export function toggleLocalFriend(friend: Omit<LocalFriend, 'addedAt'>): boolean {
  const list = loadLocalFriends();
  const idx = list.findIndex((f) => f.id === friend.id);
  let added = false;
  if (idx >= 0) {
    list.splice(idx, 1);
  } else {
    list.unshift({ ...friend, addedAt: new Date().toLocaleDateString('vi-VN') });
    added = true;
  }
  try {
    localStorage.setItem(scopedWorldKey(LOCAL_FRIENDS_KEY), JSON.stringify(list));
  } catch {
    // ignore
  }
  return added;
}

export function loadDmThread(peerId: string): DirectMessage[] {
  try {
    const raw = localStorage.getItem(scopedWorldKey(DM_STORAGE_KEY));
    const all = raw ? (JSON.parse(raw) as Record<string, DirectMessage[]>) : {};
    return all[peerId] ?? [];
  } catch {
    return [];
  }
}

export function sendSafeDm(
  peerId: string,
  peerName: string,
  rawText: string,
  limiter?: ChatRateLimiter,
): { ok: boolean; errorVi?: string; thread: DirectMessage[]; autoReport?: import('./chatModeration').AutoModerationReport } {
  // Làn 3.2 (N-010): DM bắt buộc đi qua cùng một ChatRateLimiter (tích lũy vi phạm & khóa 24h + auto-report như kênh công cộng)
  const activeLimiter = limiter ?? new ChatRateLimiter({ persistMute: true });
  const check = activeLimiter.checkAndRecord(rawText, Date.now(), 'dm');
  if (!check.allowed) {
    return {
      ok: false,
      errorVi: check.messageVi ?? 'Tin nhắn vi phạm quy tắc an toàn!',
      thread: loadDmThread(peerId),
      autoReport: check.autoReport,
    };
  }
  const now = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  let all: Record<string, DirectMessage[]> = {};
  try {
    const allRaw = localStorage.getItem(scopedWorldKey(DM_STORAGE_KEY));
    if (allRaw) all = JSON.parse(allRaw) as Record<string, DirectMessage[]>;
  } catch {
    all = {};
  }
  const thread = all[peerId] ?? [];
  thread.push({ from: 'me', text: check.sanitized || rawText.trim(), at: now });

  // B1.4: DM thuần tiếng Việt (không chèn chữ Hán làm nội dung chính!)
  const replies = [
    `Chào bạn! ${peerName} rất vui nhận được tin nhắn của bạn!`,
    'Cùng đi dạo Quảng Trường và Chợ Đêm chơi nhé!',
    'Cố lên nhé, tụi mình cùng khám phá Thành Phố Ngọc Bảo nha!',
  ];
  const repVi = replies[thread.length % replies.length];
  thread.push({ from: 'them', text: repVi, vi: repVi, at: now });

  all[peerId] = thread.slice(-30);
  try {
    localStorage.setItem(scopedWorldKey(DM_STORAGE_KEY), JSON.stringify(all));
  } catch {
    // ignore
  }
  return { ok: true, thread: all[peerId] };
}
