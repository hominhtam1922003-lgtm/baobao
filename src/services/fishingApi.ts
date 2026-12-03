/**
 * Client API giao tiếp với Cloudflare Worker cho tính năng Câu Cá Hán Tự.
 * - Khi có Firebase ID Token: gọi 6 endpoint `/fishing/*` trên Worker (server-authoritative).
 * - Khi ở chế độ Khách / Offline không đăng nhập: fail-closed hoàn toàn với Siêu hiếm,
 *   Thần Thoại 鲲 và giao dịch Ngọc — client CHỈ mô phỏng cục bộ bể Thường → Cực hiếm bằng Xu,
 *   tuyệt đối không tự sinh Siêu hiếm / Thần Thoại / Ngọc Khóa.
 */

import { TURNSTILE_VERIFY_ENDPOINT } from './firebaseConfig';
import type { ServerBillingWallet } from './billingApi';
import {
  FISH_BY_ID,
  FISH_RARITY_META,
  FISH_SIZE_META,
  FISH_SPECIES,
  FISHING_BAIT_BY_ID,
  FISHING_BAITS,
  FISHING_CONSTANTS,
  computeFishSellPrice,
  computeReelParams,
  computeWaitMsRange,
  zoneToPool,
  type BaitId,
  type FishRarity,
  type FishSize,
  type FishZone,
} from '../world2d/fishingCatalog';

const WORKER_BASE = TURNSTILE_VERIFY_ENDPOINT.replace(/\/verify-turnstile\/?$/, '');

export interface FishingAnnouncement {
  id: string;
  playerName: string;
  fishId: string;
  hanzi: string;
  nameVi: string;
  rarity: 'super_rare' | 'mythic';
  size: FishSize;
  iat: number;
}

export interface FishingServerState {
  mode: 'server' | 'guest-local';
  ok: boolean;
  weekKey?: string;
  castsSinceLastSuperRare: number;
  totalCasts: number;
  minCastsForSuperRare: number;
  accountSuperRareWeekCount: number;
  accountSuperRareCap: number;
  serverSuperRareWeekCount: number;
  serverSuperRareCap: number;
  serverMythicWeekCount: number;
  serverMythicCap: number;
  announcements: FishingAnnouncement[];
  wallet?: ServerBillingWallet;
  error?: string;
}

export interface FishingCastResult {
  mode: 'server' | 'guest-local';
  ok: boolean;
  castId?: string;
  waitMs?: number;
  shadowTier?: number;
  isGiant?: boolean;
  fishPower?: number;
  greenZonePct?: number;
  stepsRequired?: number;
  canBreakLine?: boolean;
  castsSinceLastSuperRare?: number;
  error?: string;
}

export interface FishingResolveResult {
  mode: 'server' | 'guest-local';
  ok: boolean;
  outcome?: 'caught' | 'escaped' | 'line_broke' | 'late_hook';
  escaped?: boolean;
  fishId?: string;
  rarity?: FishRarity;
  size?: FishSize;
  xuPrice?: number;
  lockedJade?: number;
  catchToken?: string | null;
  announcement?: FishingAnnouncement | null;
  specialEffect?: 'mythic_kun' | null;
  error?: string;
}

export interface FishingSellServerResult {
  ok: boolean;
  addedLockedJade?: number;
  settledCastIds?: string[];
  wallet?: ServerBillingWallet;
  error?: string;
}

export interface FishingGearBuyResult {
  ok: boolean;
  gearId?: string;
  quantity?: number;
  costJade?: number;
  wallet?: ServerBillingWallet;
  error?: string;
}

export interface FishingRodRepairResult {
  ok: boolean;
  rodId?: string;
  costLockedJade?: number;
  wallet?: ServerBillingWallet;
  error?: string;
}

interface LocalPendingCast {
  fishId: string;
  rarity: FishRarity;
  size: FishSize;
  xuPrice: number;
}

const localPendingCasts = new Map<string, LocalPendingCast>();

async function callFishingWorker(
  path: string,
  opts: { method: 'GET' | 'POST'; idToken: string; body?: unknown },
  timeoutMs = 5000,
): Promise<Response> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${opts.idToken}`,
  };
  if (opts.method === 'POST') headers['Content-Type'] = 'application/json';
  try {
    return await fetch(`${WORKER_BASE}${path}`, {
      method: opts.method,
      headers,
      body: opts.method === 'POST' ? JSON.stringify(opts.body) : undefined,
      signal: controller?.signal,
    });
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function pickLocalWeighted(weights: number[]): number {
  const total = weights.reduce((s, w) => s + Math.max(0, w), 0);
  let r = Math.random() * total;
  for (let i = 0; i < weights.length; i++) {
    r -= Math.max(0, weights[i]);
    if (r <= 0) return i;
  }
  return weights.length - 1;
}

/**
 * Fallback cục bộ CHỈ dùng cho chế độ Khách / Offline:
 * TUYỆT ĐỐI không sinh Siêu hiếm (super_rare), Thần Thoại (mythic) hay Ngọc Khóa phía client.
 */
function createGuestLocalCast(params: {
  zone: FishZone;
  rodTier: number;
  lineTier: number;
  baitId: BaitId;
}): FishingCastResult {
  if (params.zone === 'sea' && params.rodTier < 4) {
    return { mode: 'guest-local', ok: false, error: 'sea-rod-required' };
  }
  const pool = zoneToPool(params.zone);
  const bait = FISHING_BAIT_BY_ID.get(params.baitId) ?? FISHING_BAITS[0];
  const rarities: FishRarity[] = ['common', 'uncommon', 'rare', 'epic'];
  // Dồn phần siêu hiếm 0.05% sang epic; không bao giờ roll super_rare/mythic cục bộ
  const weights = [64, 25, 8 * bait.rareMult, 2.75 * bait.epicMult];
  const rarity = rarities[pickLocalWeighted(weights)];
  const candidates = FISH_SPECIES.filter((f) => f.pool === pool && f.rarity === rarity);
  const picked = candidates[Math.floor(Math.random() * candidates.length)];
  const sizes: FishSize[] = ['small', 'medium', 'large', 'giant'];
  const size = sizes[pickLocalWeighted(sizes.map((s) => FISH_SIZE_META[s].rollWeight))];
  const reel = computeReelParams(rarity, size, params.rodTier, params.lineTier);
  const waitRange = computeWaitMsRange(params.baitId);
  const waitMs = Math.round(waitRange.minMs + Math.random() * (waitRange.maxMs - waitRange.minMs));
  const castId = `local_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const price = computeFishSellPrice(picked, size);
  localPendingCasts.set(castId, { fishId: picked.id, rarity, size, xuPrice: price.xu });

  return {
    mode: 'guest-local',
    ok: true,
    castId,
    waitMs,
    shadowTier: FISH_RARITY_META[rarity].tier,
    isGiant: size === 'giant',
    fishPower: reel.fishPower,
    greenZonePct: reel.greenZonePct,
    stepsRequired: reel.stepsRequired,
    canBreakLine: reel.canBreakLine,
  };
}

export async function fetchFishingServerState(idToken: string | null): Promise<FishingServerState> {
  const fallback: FishingServerState = {
    mode: 'guest-local',
    ok: true,
    castsSinceLastSuperRare: 0,
    totalCasts: 0,
    minCastsForSuperRare: FISHING_CONSTANTS.MIN_CASTS_FOR_SUPER_RARE,
    accountSuperRareWeekCount: 0,
    accountSuperRareCap: FISHING_CONSTANTS.ACCOUNT_SUPER_RARE_WEEKLY_CAP,
    serverSuperRareWeekCount: 0,
    serverSuperRareCap: FISHING_CONSTANTS.SERVER_SUPER_RARE_WEEKLY_CAP,
    serverMythicWeekCount: 0,
    serverMythicCap: FISHING_CONSTANTS.SERVER_MYTHIC_WEEKLY_CAP,
    announcements: [],
  };
  if (typeof fetch === 'undefined' || !idToken) return fallback;
  try {
    const res = await callFishingWorker('/fishing/state', { method: 'GET', idToken });
    if (!res.ok) return fallback;
    const data = (await res.json()) as Partial<FishingServerState>;
    if (!data.ok) return fallback;
    return { ...fallback, ...data, mode: 'server', ok: true };
  } catch {
    return fallback;
  }
}

export async function requestFishingCast(
  idToken: string | null,
  params: { zone: FishZone; rodTier: number; lineTier: number; baitId: BaitId },
): Promise<FishingCastResult> {
  if (typeof fetch !== 'undefined' && idToken) {
    try {
      const res = await callFishingWorker('/fishing/cast', {
        method: 'POST',
        idToken,
        body: params,
      });
      if (res.status !== 404 && res.status < 500) {
        const data = (await res.json()) as Partial<FishingCastResult>;
        return { mode: 'server', ok: !!data.ok, ...data };
      }
    } catch {
      // rớt mạng → hạ cấp chế độ cục bộ (không sinh Siêu hiếm/Thần Thoại)
    }
  }
  return createGuestLocalCast(params);
}

export async function resolveFishingCast(
  idToken: string | null,
  params: {
    castId: string;
    outcome: 'caught' | 'escaped' | 'line_broke' | 'late_hook';
    playerName?: string;
  },
): Promise<FishingResolveResult> {
  if (params.castId.startsWith('local_') || !idToken || typeof fetch === 'undefined') {
    const pending = localPendingCasts.get(params.castId);
    localPendingCasts.delete(params.castId);
    if (!pending) return { mode: 'guest-local', ok: false, error: 'cast-not-found' };
    if (params.outcome !== 'caught') {
      return { mode: 'guest-local', ok: true, outcome: params.outcome, escaped: true };
    }
    const sp = FISH_BY_ID.get(pending.fishId);
    return {
      mode: 'guest-local',
      ok: true,
      outcome: 'caught',
      fishId: pending.fishId,
      rarity: pending.rarity,
      size: pending.size,
      xuPrice: sp ? computeFishSellPrice(sp, pending.size).xu : pending.xuPrice,
      lockedJade: 0,
      catchToken: null,
      announcement: null,
      specialEffect: null,
    };
  }
  try {
    const res = await callFishingWorker('/fishing/resolve', {
      method: 'POST',
      idToken,
      body: params,
    });
    const data = (await res.json()) as Partial<FishingResolveResult>;
    return { mode: 'server', ok: !!data.ok, ...data };
  } catch {
    return { mode: 'server', ok: false, error: 'network-error' };
  }
}

export async function sellRareFishWithServer(
  idToken: string | null,
  catchTokens: string[],
): Promise<FishingSellServerResult> {
  if (!catchTokens.length) return { ok: true, addedLockedJade: 0, settledCastIds: [] };
  if (!idToken || typeof fetch === 'undefined') {
    return { ok: false, error: 'login-required' };
  }
  try {
    const res = await callFishingWorker('/fishing/sell', {
      method: 'POST',
      idToken,
      body: { catches: catchTokens.map((catchToken) => ({ catchToken })) },
    });
    const data = (await res.json()) as FishingSellServerResult;
    return { ...data, ok: !!data.ok };
  } catch {
    return { ok: false, error: 'network-error' };
  }
}

export async function buyFishingJadeGearWithServer(
  idToken: string | null,
  gearId: 'rod_6' | 'rod_7' | 'rod_8' | 'bait_gold',
  quantity = 1,
): Promise<FishingGearBuyResult> {
  if (!idToken || typeof fetch === 'undefined') {
    return { ok: false, error: 'login-required' };
  }
  try {
    const res = await callFishingWorker('/fishing/buy-gear', {
      method: 'POST',
      idToken,
      body: { gearId, quantity },
    });
    const data = (await res.json()) as FishingGearBuyResult;
    return { ...data, ok: !!data.ok };
  } catch {
    return { ok: false, error: 'network-error' };
  }
}

export async function repairFishingJadeRodWithServer(
  idToken: string | null,
  rodId: 'rod_6' | 'rod_7' | 'rod_8',
): Promise<FishingRodRepairResult> {
  if (!idToken || typeof fetch === 'undefined') {
    return { ok: false, error: 'login-required' };
  }
  try {
    const res = await callFishingWorker('/fishing/repair-rod', {
      method: 'POST',
      idToken,
      body: { rodId },
    });
    const data = (await res.json()) as FishingRodRepairResult;
    return { ...data, ok: !!data.ok };
  } catch {
    return { ok: false, error: 'network-error' };
  }
}
