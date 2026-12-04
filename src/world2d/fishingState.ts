/**
 * Quản lý trạng thái nghề Câu Cá Hán Tự (SPEC-CAU-CA-YUBAO.md mục 3, 8, 10):
 * - Túi Câu: cần đang dùng + cần dự phòng kèm độ bền từng cây, cuộn dây + bền,
 *   số lượng 3 loại mồi, sức chứa cá theo cấp túi (20 / 40 / 80 con), danh sách cá câu được.
 * - Sổ Cá (81 loài): mở khóa lần đầu thưởng +20 Xu, đếm tiến độ 30 sông & 51 biển cho thành tựu.
 */

import { scopedWorldKey } from '../services/accountSlots';
import {
  FISH_BY_ID,
  FISH_SIZE_META,
  FISHING_BAG_BY_ID,
  FISHING_BAGS,
  FISHING_CONSTANTS,
  FISHING_LINE_BY_ID,
  FISHING_LINES,
  FISHING_ROD_BY_ID,
  FISHING_RODS,
  RIVER_FISH,
  SEA_FISH,
  computeFishSellPrice,
  computeRodRepairCost,
  computeRodScrapValue,
  type BaitId,
  type FishSize,
  type FishZone,
} from './fishingCatalog';

export interface OwnedRodItem {
  uid: string;
  rodId: string;
  durability: number;
  maxDurability: number;
}

export interface CaughtFishItem {
  uid: string;
  fishId: string;
  size: FishSize;
  weightKg: number;
  xuPrice: number;
  lockedJade: number;
  catchToken?: string | null;
  caughtAt: number;
}

export interface FishDexEntry {
  fishId: string;
  count: number;
  bestWeightKg: number;
  firstCaughtAt: number;
}

export interface FishingSaveState {
  rods: OwnedRodItem[];
  equippedRodUid: string;
  lineId: string;
  lineDurability: number;
  baits: Record<BaitId, number>;
  selectedBait: BaitId;
  bagId: 'bag_cloth' | 'bag_leather' | 'bag_cooler';
  bagFish: CaughtFishItem[];
  dex: Record<string, FishDexEntry>;
  totalCaught: number;
}

const STORAGE_KEY = 'yubao-world2d-fishing-v1';

function makeUid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createDefaultFishingState(): FishingSaveState {
  const starterRod = FISHING_RODS[0]; // Cần Tre
  const starterLine = FISHING_LINES[0]; // Dây Cấp 1
  const starterUid = 'rod_starter_1';
  return {
    rods: [
      {
        uid: starterUid,
        rodId: starterRod.id,
        durability: starterRod.maxDurability,
        maxDurability: starterRod.maxDurability,
      },
    ],
    equippedRodUid: starterUid,
    lineId: starterLine.id,
    lineDurability: starterLine.maxDurability,
    baits: {
      bait_common: 12,
      bait_aroma: 2,
      bait_gold: 0,
    },
    selectedBait: 'bait_common',
    bagId: 'bag_cloth',
    bagFish: [],
    dex: {},
    totalCaught: 0,
  };
}

export function loadFishingState(): FishingSaveState {
  try {
    const raw = localStorage.getItem(scopedWorldKey(STORAGE_KEY));
    if (!raw) return createDefaultFishingState();
    const parsed = JSON.parse(raw) as Partial<FishingSaveState>;
    const def = createDefaultFishingState();
    const rods = Array.isArray(parsed.rods) && parsed.rods.length > 0 ? parsed.rods : def.rods;
    const equippedRodUid = rods.some((r) => r.uid === parsed.equippedRodUid)
      ? String(parsed.equippedRodUid)
      : rods[0].uid;
    return {
      rods,
      equippedRodUid,
      lineId: parsed.lineId && FISHING_LINE_BY_ID.has(parsed.lineId) ? parsed.lineId : def.lineId,
      lineDurability: Math.max(0, Math.floor(Number(parsed.lineDurability ?? def.lineDurability))),
      baits: {
        bait_common: Math.max(0, Math.floor(Number(parsed.baits?.bait_common ?? def.baits.bait_common))),
        bait_aroma: Math.max(0, Math.floor(Number(parsed.baits?.bait_aroma ?? def.baits.bait_aroma))),
        bait_gold: Math.max(0, Math.floor(Number(parsed.baits?.bait_gold ?? def.baits.bait_gold))),
      },
      selectedBait:
        parsed.selectedBait && ['bait_common', 'bait_aroma', 'bait_gold'].includes(parsed.selectedBait)
          ? parsed.selectedBait
          : 'bait_common',
      bagId: parsed.bagId && FISHING_BAG_BY_ID.has(parsed.bagId) ? parsed.bagId : 'bag_cloth',
      bagFish: Array.isArray(parsed.bagFish) ? parsed.bagFish : [],
      dex: parsed.dex && typeof parsed.dex === 'object' ? parsed.dex : {},
      totalCaught: Math.max(0, Math.floor(Number(parsed.totalCaught ?? 0))),
    };
  } catch {
    return createDefaultFishingState();
  }
}

export function saveFishingState(state: FishingSaveState): void {
  try {
    localStorage.setItem(scopedWorldKey(STORAGE_KEY), JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function getEquippedRod(state: FishingSaveState): OwnedRodItem | null {
  return state.rods.find((r) => r.uid === state.equippedRodUid) ?? state.rods[0] ?? null;
}

export function getBagCapacity(state: FishingSaveState): number {
  return FISHING_BAG_BY_ID.get(state.bagId)?.capacity ?? FISHING_BAGS[0].capacity;
}

export function canStartCast(
  state: FishingSaveState,
  zone: FishZone,
): { ok: true; rod: OwnedRodItem; rodTier: number; lineTier: number } | { ok: false; reason: string } {
  const cap = getBagCapacity(state);
  if (state.bagFish.length >= cap) {
    return { ok: false, reason: `Túi Câu đã đầy (${state.bagFish.length}/${cap} con)! Ghé Tiệm Cá bán bớt trước khi thả cần nhé.` };
  }
  const rod = getEquippedRod(state);
  if (!rod) {
    return { ok: false, reason: 'Bạn chưa có cần câu! Hãy ghé Tiệm Cá mua cần mới.' };
  }
  const rodDef = FISHING_ROD_BY_ID.get(rod.rodId);
  if (!rodDef) {
    return { ok: false, reason: 'Cần câu không hợp lệ.' };
  }
  if (rod.durability <= 0) {
    return { ok: false, reason: `${rodDef.nameVi} đã hỏng (0/${rod.maxDurability} bền)! Mang tới Tiệm Cá sửa (40%) hoặc đổi cần khác.` };
  }
  if (zone === 'sea' && !rodDef.seaAllowed) {
    return { ok: false, reason: 'Khu Biển cần tối thiểu Cần Biển (Cấp 4 · 12.000 Xu) trở lên mới thả cần được!' };
  }
  const lineDef = FISHING_LINE_BY_ID.get(state.lineId);
  if (!lineDef || state.lineDurability <= 0) {
    return { ok: false, reason: 'Dây câu đã hết bền/đứt! Ghé Tiệm Cá mua cuộn dây mới nhé.' };
  }
  if ((state.baits[state.selectedBait] ?? 0) <= 0) {
    return { ok: false, reason: 'Hết loại mồi đang chọn! Đổi loại mồi khác hoặc mua thêm tại Tiệm Cá.' };
  }
  return { ok: true, rod, rodTier: rodDef.tier, lineTier: lineDef.tier };
}

/** Bước 1: Quăng cần 1 chạm → trừ ngay 1 mồi + 1 bền dây + 1 bền cần (SPEC mục 3 & 9). */
export function consumeCastResources(state: FishingSaveState): FishingSaveState {
  const rod = getEquippedRod(state);
  if (!rod) return state;
  const nextRods = state.rods.map((r) =>
    r.uid === rod.uid ? { ...r, durability: Math.max(0, r.durability - 1) } : r,
  );
  return {
    ...state,
    rods: nextRods,
    lineDurability: Math.max(0, state.lineDurability - 1),
    baits: {
      ...state.baits,
      [state.selectedBait]: Math.max(0, (state.baits[state.selectedBait] ?? 0) - 1),
    },
  };
}

/** Áp hao bền bổ sung khi giằng cá Sức ≥ Power cần (-2 bền cần), trượt, hoặc đứt dây (-5 bền cần, bền dây về 0). */
export function applyStruggleWear(
  state: FishingSaveState,
  opts: { fishPower: number; rodPower: number; lineTier: number; misses: number; lineBroke: boolean },
): FishingSaveState {
  const rod = getEquippedRod(state);
  if (!rod) return state;
  const extraRodLoss = (opts.fishPower >= opts.rodPower ? 2 : 0) + (opts.lineBroke ? 5 : 0);
  const extraLineLoss = opts.lineBroke
    ? state.lineDurability
    : Math.max(0, opts.fishPower - opts.lineTier) + Math.max(0, opts.misses);
  return {
    ...state,
    rods: state.rods.map((r) =>
      r.uid === rod.uid ? { ...r, durability: Math.max(0, r.durability - extraRodLoss) } : r,
    ),
    lineDurability: Math.max(0, state.lineDurability - extraLineLoss),
  };
}

/** Bước 3: Thêm cá lên bờ vào Túi Câu & cập nhật Sổ Cá (lần đầu +20 Xu theo SPEC mục 8). */
export function recordCaughtFish(
  state: FishingSaveState,
  params: {
    fishId: string;
    size: FishSize;
    catchToken?: string | null;
    nowMs?: number;
  },
): {
  nextState: FishingSaveState;
  caught: CaughtFishItem;
  isFirstDiscovery: boolean;
  dexBonusXu: number;
} {
  const sp = FISH_BY_ID.get(params.fishId);
  if (!sp) {
    throw new Error(`Unknown fish species: ${params.fishId}`);
  }
  const nowMs = params.nowMs ?? Date.now();
  const price = computeFishSellPrice(sp, params.size);
  const weightKg = Number(
    (sp.baseWeightKg * FISH_SIZE_META[params.size].weightMult * (0.9 + Math.random() * 0.2)).toFixed(2),
  );
  const caught: CaughtFishItem = {
    uid: makeUid('fish'),
    fishId: sp.id,
    size: params.size,
    weightKg: Math.max(0.02, weightKg),
    xuPrice: price.xu,
    lockedJade: price.lockedJade,
    catchToken: params.catchToken ?? null,
    caughtAt: nowMs,
  };
  const existingDex = state.dex[sp.id];
  const isFirstDiscovery = !existingDex;
  const nextDexEntry: FishDexEntry = existingDex
    ? {
        ...existingDex,
        count: existingDex.count + 1,
        bestWeightKg: Math.max(existingDex.bestWeightKg, caught.weightKg),
      }
    : {
        fishId: sp.id,
        count: 1,
        bestWeightKg: caught.weightKg,
        firstCaughtAt: nowMs,
      };

  const nextState: FishingSaveState = {
    ...state,
    bagFish: [...state.bagFish, caught],
    dex: { ...state.dex, [sp.id]: nextDexEntry },
    totalCaught: state.totalCaught + 1,
  };

  return {
    nextState,
    caught,
    isFirstDiscovery,
    dexBonusXu: isFirstDiscovery ? FISHING_CONSTANTS.DEX_FIRST_CATCH_BONUS_XU : 0,
  };
}

export function addBoughtRod(state: FishingSaveState, rodId: string, equipNow = true): FishingSaveState {
  const def = FISHING_ROD_BY_ID.get(rodId);
  if (!def) return state;
  const item: OwnedRodItem = {
    uid: makeUid('rod'),
    rodId: def.id,
    durability: def.maxDurability,
    maxDurability: def.maxDurability,
  };
  return {
    ...state,
    rods: [...state.rods, item],
    equippedRodUid: equipNow ? item.uid : state.equippedRodUid,
  };
}

export function repairOwnedRod(state: FishingSaveState, rodUid: string): {
  nextState: FishingSaveState;
  cost: { currency: 'xu' | 'locked_jade'; amount: number } | null;
} {
  const rod = state.rods.find((r) => r.uid === rodUid);
  const def = rod ? FISHING_ROD_BY_ID.get(rod.rodId) : null;
  if (!rod || !def) return { nextState: state, cost: null };
  const cost = computeRodRepairCost(def);
  return {
    cost,
    nextState: {
      ...state,
      rods: state.rods.map((r) => (r.uid === rodUid ? { ...r, durability: r.maxDurability } : r)),
    },
  };
}

export function scrapBrokenRod(state: FishingSaveState, rodUid: string): {
  nextState: FishingSaveState;
  scrapValue: { currency: 'xu' | 'locked_jade'; amount: number } | null;
} {
  const rod = state.rods.find((r) => r.uid === rodUid);
  const def = rod ? FISHING_ROD_BY_ID.get(rod.rodId) : null;
  if (!rod || !def || rod.durability > 0) return { nextState: state, scrapValue: null };
  const remaining = state.rods.filter((r) => r.uid !== rodUid);
  const nextEquipped =
    state.equippedRodUid === rodUid ? (remaining[0]?.uid ?? '') : state.equippedRodUid;
  return {
    scrapValue: computeRodScrapValue(def),
    nextState: {
      ...state,
      rods: remaining,
      equippedRodUid: nextEquipped,
    },
  };
}

/** Đếm số loài Sông (max 30) và Biển (max 51) đã mở khóa trong Sổ Cá (cho 2 huy hiệu mục 8). */
export function countDexProgress(dex: Record<string, FishDexEntry> | string[]): {
  riverUnlocked: number;
  riverTotal: number;
  seaUnlocked: number;
  seaTotal: number;
  totalUnlocked: number;
} {
  const ids = Array.isArray(dex) ? new Set(dex) : new Set(Object.keys(dex));
  let riverUnlocked = 0;
  let seaUnlocked = 0;
  for (const f of RIVER_FISH) {
    if (ids.has(f.id)) riverUnlocked++;
  }
  for (const f of SEA_FISH) {
    if (ids.has(f.id)) seaUnlocked++;
  }
  return {
    riverUnlocked,
    riverTotal: RIVER_FISH.length,
    seaUnlocked,
    seaTotal: SEA_FISH.length,
    totalUnlocked: riverUnlocked + seaUnlocked,
  };
}
