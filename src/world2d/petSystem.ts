/**
 * Hệ thống Chăm sóc Thú cưng Mở rộng (Phase 5 — Giai đoạn 4):
 * - 10 loài Pet (Gấu Trúc Bao, Mèo, Corgi, Thỏ, Vịt, Vẹt, Rùa, Hamster, Cáo, Tiểu Long)
 * - Độ đói (`hunger` 0..100), Độ vui (`mood` 0..100), Điểm thân thiết (`affection` 0..1000, 5 bậc)
 * - Thoại tiếng Việt dễ thương riêng theo từng loài & trạng thái đói/thân thiết
 */
import { scopedWorldKey } from '../services/accountSlots';
import type { PetSpecies } from './types';

const PET_CARE_KEY = 'yubao-world2d-pet-care-v2';

export interface PetCareState {
  level: number;
  exp: number;
  hunger: number; // 0..100 (độ no)
  mood: number; // 0..100
  affection: number; // 0..1000 (điểm thân thiết)
  bambooCount: number;
  fishCount: number;
  deliveriesDone: number;
  lastTickMs: number;
}

export interface AffectionTierInfo {
  tier: number;
  titleVi: string;
  minAffection: number;
  nextAffection: number | null;
  color: string;
}

export const PET_AFFECTION_TIERS: readonly AffectionTierInfo[] = [
  { tier: 1, titleVi: 'Mới làm quen', minAffection: 0, nextAffection: 100, color: '#64748B' },
  { tier: 2, titleVi: 'Bạn nhỏ đáng yêu', minAffection: 100, nextAffection: 250, color: '#0D9488' },
  { tier: 3, titleVi: 'Thân thiết gắn bó', minAffection: 250, nextAffection: 500, color: '#2563EB' },
  { tier: 4, titleVi: 'Tri kỷ đồng hành', minAffection: 500, nextAffection: 800, color: '#9333EA' },
  { tier: 5, titleVi: 'Linh thú tâm giao', minAffection: 800, nextAffection: null, color: '#D97706' },
] as const;

export function computeAffectionTier(affection: number): AffectionTierInfo {
  const val = Math.max(0, Math.floor(affection));
  let matched = PET_AFFECTION_TIERS[0];
  for (const t of PET_AFFECTION_TIERS) {
    if (val >= t.minAffection) matched = t;
  }
  return matched;
}

export function defaultPetCareState(nowMs = Date.now()): PetCareState {
  return {
    level: 1,
    exp: 20,
    hunger: 82,
    mood: 86,
    affection: 40,
    bambooCount: 3,
    fishCount: 2,
    deliveriesDone: 0,
    lastTickMs: nowMs,
  };
}

/** Độ no giảm nhẹ theo thời gian (1 điểm / 12 phút, tối thiểu còn 15 để Pet luôn vui khỏe). */
export function applyHungerDecay(state: PetCareState, nowMs = Date.now()): PetCareState {
  const elapsedMin = Math.max(0, (nowMs - (state.lastTickMs || nowMs)) / 60_000);
  const decay = Math.floor(elapsedMin / 12);
  if (decay <= 0) return state;
  return {
    ...state,
    hunger: Math.max(15, state.hunger - decay),
    mood: Math.max(30, state.mood - Math.floor(decay * 0.5)),
    lastTickMs: nowMs,
  };
}

export function loadPetCareState(accountId?: string | null, nowMs = Date.now()): PetCareState {
  try {
    const raw =
      localStorage.getItem(scopedWorldKey(PET_CARE_KEY, accountId)) ??
      localStorage.getItem(scopedWorldKey('yubao_pet_state_v1', accountId));
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PetCareState>;
      const merged: PetCareState = { ...defaultPetCareState(nowMs), ...parsed };
      return applyHungerDecay(merged, nowMs);
    }
  } catch {
    // ignore
  }
  return defaultPetCareState(nowMs);
}

export function savePetCareState(state: PetCareState, accountId?: string | null): void {
  try {
    localStorage.setItem(scopedWorldKey(PET_CARE_KEY, accountId), JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function feedPetCare(
  state: PetCareState,
  opts: { hungerGain?: number; affectionGain?: number; expGain?: number } = {},
  nowMs = Date.now(),
): { next: PetCareState; leveledUp: boolean } {
  const hunger = Math.min(100, state.hunger + (opts.hungerGain ?? 24));
  const mood = Math.min(100, state.mood + 12);
  const affection = Math.min(1000, state.affection + (opts.affectionGain ?? 18));
  let exp = state.exp + (opts.expGain ?? 18);
  let level = state.level;
  let leveledUp = false;
  while (exp >= 100) {
    exp -= 100;
    level += 1;
    leveledUp = true;
  }
  return {
    next: { ...state, hunger, mood, affection, exp, level, lastTickMs: nowMs },
    leveledUp,
  };
}

export function cuddlePetCare(state: PetCareState, nowMs = Date.now()): PetCareState {
  return {
    ...state,
    mood: Math.min(100, state.mood + 15),
    affection: Math.min(1000, state.affection + 12),
    lastTickMs: nowMs,
  };
}

const PET_SPECIES_LINES_VI: Record<PetSpecies, readonly string[]> = {
  panda: ['Măm măm lá tre non ngon quá chủ nhân ơi!', 'Hôm nay mình đi học tiếng Trung rồi dạo phố nhé!'],
  cat: ['Meo meo~ Dạo phố mua sắm thật là thích!', 'Meo~ Cho mình nằm phơi nắng trên Ổ Pet nha!'],
  corgi: ['Gâu gâu! Đôi chân ngắn nhưng chạy nhanh lắm đó!', 'Gâu~ Chủ nhân dắt mình ra Trường Đua chơi đi!'],
  rabbit: ['Nhảy tưng tưng~ Cà rốt ngọt quá đi thôi!', 'Tai dài nghe rõ tiếng chủ nhân gọi lắm nè!'],
  duck: ['Cạp cạp! Mình thích ra Hồ Tây xem chủ nhân câu cá!', 'Cạp cạp~ Hôm nay trời đẹp quá đi dạo thôi!'],
  parrot: ['Chào chủ nhân! Hôm nay học từ mới nào đây?', 'Chíp chíp! Mình biết nhắc chủ nhân ôn bài FSRS đó!'],
  turtle: ['Chậm mà chắc, học mỗi ngày sẽ lên Trạng Nguyên!', 'Mai rùa ấm áp lắm, mình luôn theo sát chủ nhân!'],
  hamster: ['Chút chít! Hai má mình giấu đầy hạt hướng dương nè!', 'Chút chít~ Hôm nay ghé Chợ Đêm ăn vặt không chủ nhân?'],
  fox: ['Hú nhỏ~ Lông đuôi xù của mình đẹp nhất phố luôn!', 'Đi khám phá Khu Người Hoa đèn lồng rực rỡ nha!'],
  dragon: ['Rồng nhỏ bảo vệ chủ nhân bay khắp Thành Phố Ngọc Bảo!', 'Học chăm chỉ mỗi ngày, linh lực càng mạnh thêm đó!'],
};

/** Chọn câu thoại thuần tiếng Việt cho Pet tùy loài & trạng thái no/thân thiết. */
export function pickPetVietnameseSpeech(
  species: PetSpecies,
  state: Pick<PetCareState, 'hunger' | 'affection'>,
  rand = Math.random,
): string {
  if (state.hunger <= 35) {
    return 'Chủ nhân ơi bụng mình đói meo rồi, cho mình ăn chút đồ ngon nhé!';
  }
  if (state.affection >= 250 && rand() < 0.35) {
    return 'Ở bên cạnh chủ nhân là điều vui nhất mỗi ngày luôn!';
  }
  const list = PET_SPECIES_LINES_VI[species] ?? PET_SPECIES_LINES_VI.panda;
  return list[Math.floor(rand() * list.length) % list.length];
}
