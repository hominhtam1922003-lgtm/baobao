/**
 * Client API gọi các endpoint /housing/* trên Cloudflare Worker (server-authoritative cho
 * mua nhà Ngọc/LIMITED, kiểm tra hạ tầng nội thất, bán lại 50% Xu và đồng bộ layout KV).
 */

import { TURNSTILE_VERIFY_ENDPOINT } from './firebaseConfig';
import type { HouseStyleId } from '../world2d/housingCatalog';
import type { HousingSaveData } from '../world2d/housingState';

const WORKER_BASE = TURNSTILE_VERIFY_ENDPOINT.replace(/\/verify-turnstile\/?$/, '');

export interface HousingServerWallet {
  jadeCoins?: number;
  jadePaid?: number;
  jadeLocked?: number;
}

export interface HousingBuyHouseResponse {
  ok: boolean;
  mode: 'server' | 'offline';
  houseId?: HouseStyleId;
  wallet?: HousingServerWallet;
  nextXuBalance?: number;
  receipt?: string;
  error?: string;
}

export interface HousingBuyFurnitureResponse {
  ok: boolean;
  mode: 'server' | 'offline';
  entryUid?: string;
  wallet?: HousingServerWallet;
  nextXuBalance?: number;
  receipt?: string;
  error?: string;
}

export interface HousingLimitedMap {
  nha_banh_gung: boolean;
  lau_den_long: boolean;
}

let cachedLimitedHouses: HousingLimitedMap = {
  nha_banh_gung: false,
  lau_den_long: false,
};

export function isLimitedHouseOpen(houseId: HouseStyleId): boolean {
  if (houseId === 'nha_banh_gung') return cachedLimitedHouses.nha_banh_gung;
  if (houseId === 'lau_den_long') return cachedLimitedHouses.lau_den_long;
  return true;
}

async function fetchHousingWorker(
  path: string,
  opts: { method: 'GET' | 'POST'; idToken: string; body?: unknown },
): Promise<Response> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${opts.idToken}`,
  };
  if (opts.method === 'POST') headers['Content-Type'] = 'application/json';
  return fetch(`${WORKER_BASE}${path}`, {
    method: opts.method,
    headers,
    body: opts.method === 'POST' ? JSON.stringify(opts.body) : undefined,
  });
}

export async function fetchHousingServerState(idToken: string | null): Promise<{
  limitedOpen: HousingLimitedMap;
  wallet?: HousingServerWallet;
  ownedHouses?: HouseStyleId[];
} | null> {
  if (!idToken || typeof fetch === 'undefined') return null;
  try {
    const res = await fetchHousingWorker('/housing/state', { method: 'GET', idToken });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      ok?: boolean;
      limitedOpen?: Partial<HousingLimitedMap>;
      wallet?: HousingServerWallet;
      housing?: { ownedHouses?: HouseStyleId[] };
    };
    if (!data?.ok) return null;
    cachedLimitedHouses = {
      nha_banh_gung: data.limitedOpen?.nha_banh_gung === true,
      lau_den_long: data.limitedOpen?.lau_den_long === true,
    };
    return {
      limitedOpen: cachedLimitedHouses,
      wallet: data.wallet,
      ownedHouses: data.housing?.ownedHouses,
    };
  } catch {
    return null;
  }
}

export async function buyHouseWithServer(params: {
  idToken: string | null;
  houseId: HouseStyleId;
  xuBalance: number;
}): Promise<HousingBuyHouseResponse> {
  if (!params.idToken || typeof fetch === 'undefined') {
    return { ok: false, mode: 'offline', error: 'login-required' };
  }
  try {
    const res = await fetchHousingWorker('/housing/buy-house', {
      method: 'POST',
      idToken: params.idToken,
      body: { houseId: params.houseId, xuBalance: params.xuBalance },
    });
    const data = (await res.json()) as {
      ok?: boolean;
      houseId?: HouseStyleId;
      wallet?: HousingServerWallet;
      nextXuBalance?: number;
      receipt?: string;
      error?: string;
    };
    return {
      ok: !!data?.ok,
      mode: 'server',
      houseId: data?.houseId,
      wallet: data?.wallet,
      nextXuBalance: data?.nextXuBalance,
      receipt: data?.receipt,
      error: data?.error,
    };
  } catch {
    return { ok: false, mode: 'offline', error: 'worker-unavailable' };
  }
}

export async function buyFurnitureWithServer(params: {
  idToken: string | null;
  itemId: string;
  xuBalance: number;
  currentAcCount: number;
}): Promise<HousingBuyFurnitureResponse> {
  if (!params.idToken || typeof fetch === 'undefined') {
    return { ok: false, mode: 'offline', error: 'login-required' };
  }
  try {
    const res = await fetchHousingWorker('/housing/buy-furniture', {
      method: 'POST',
      idToken: params.idToken,
      body: {
        itemId: params.itemId,
        xuBalance: params.xuBalance,
        currentAcCount: params.currentAcCount,
      },
    });
    const data = (await res.json()) as {
      ok?: boolean;
      entryUid?: string;
      wallet?: HousingServerWallet;
      nextXuBalance?: number;
      receipt?: string;
      error?: string;
    };
    return {
      ok: !!data?.ok,
      mode: 'server',
      entryUid: data?.entryUid,
      wallet: data?.wallet,
      nextXuBalance: data?.nextXuBalance,
      receipt: data?.receipt,
      error: data?.error,
    };
  } catch {
    return { ok: false, mode: 'offline', error: 'worker-unavailable' };
  }
}

export async function syncHousingLayoutToServer(
  idToken: string | null,
  state: HousingSaveData,
): Promise<boolean> {
  if (!idToken || typeof fetch === 'undefined') return false;
  try {
    const res = await fetchHousingWorker('/housing/save-layout', {
      method: 'POST',
      idToken,
      body: {
        activeHouseId: state.activeHouseId,
        layouts: state.layouts,
        inventory: state.inventory,
      },
    });
    return res.ok;
  } catch {
    return false;
  }
}
