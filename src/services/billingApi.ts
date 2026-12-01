import { TURNSTILE_VERIFY_ENDPOINT } from './firebaseConfig';

const WORKER_BASE = TURNSTILE_VERIFY_ENDPOINT.replace(/\/verify-turnstile\/?$/, '');

export interface BillingOrderSummary {
  orderCode: number;
  transferCode?: string;
  productId: string;
  labelVi: string;
  amountVnd: number;
  status: 'pending' | 'paid';
  provider?: string;
  createdAt: number;
  paidAt?: number | null;
  receipt?: string;
}

export interface ServerBillingWallet {
  jadeCoins: number;
  vipExp?: number;
  claimedVipLevels?: number[];
  studyPassUntil: string | null;
  passSeasons: Record<string, boolean>;
  claimedFree: Record<string, number[]>;
  claimedPaid: Record<string, number[]>;
  checkinDates: string[];
  passBonusXp: Record<string, number>;
  orders: BillingOrderSummary[];
  updatedAt: number;
}

export interface WalletFetchResult {
  mode: 'server' | 'offline';
  ok: boolean;
  seasonId?: string;
  todayVn?: string;
  payosEnabled?: boolean;
  sepayEnabled?: boolean;
  activeGateway?: 'payos' | 'sepay' | null;
  passActive?: boolean;
  vipExp?: number;
  vipLevel?: number;
  wallet?: ServerBillingWallet;
  error?: string;
}

export interface VipClaimResult {
  mode: 'server' | 'offline';
  ok: boolean;
  level?: number;
  rewardXu?: number;
  rewardJade?: number;
  rewardFreezes?: number;
  vipExp?: number;
  vipLevel?: number;
  wallet?: ServerBillingWallet;
  receipt?: string;
  error?: string;
}

export interface CreateOrderResult {
  ok: boolean;
  error?: string;
  gateway?: 'payos' | 'sepay';
  orderCode?: number;
  transferCode?: string;
  amountVnd?: number;
  description?: string;
  expiresAt?: number;
  qrCode?: string;
  checkoutUrl?: string;
  bankName?: string;
  accountNumber?: string;
  accountName?: string;
  bin?: string;
}

export interface OrderStatusResult {
  ok: boolean;
  status?: 'pending' | 'paid';
  transferCode?: string | null;
  provider?: string | null;
  productId?: string;
  wallet?: ServerBillingWallet;
  error?: string;
}

export interface SpendJadeResult {
  ok: boolean;
  jadeCoins?: number;
  receipt?: string;
  error?: string;
}

export interface PassClaimResult {
  mode: 'server' | 'local-fallback';
  ok: boolean;
  rewardXu?: number;
  rewardJade?: number;
  rewardFreezes?: number;
  rewardItemId?: string | null;
  wallet?: ServerBillingWallet;
  receipt?: string;
  error?: string;
}

export interface PassCheckinResult {
  mode: 'server' | 'local-fallback';
  ok: boolean;
  ymd?: string;
  rewardXu?: number;
  rewardJade?: number;
  rewardPassXp?: number;
  wallet?: ServerBillingWallet;
  receipt?: string;
  error?: string;
}

async function callBilling(
  path: string,
  opts: { method: 'GET' | 'POST'; idToken: string; body?: unknown },
  timeoutMs = 5500,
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

export async function fetchBillingWallet(idToken: string): Promise<WalletFetchResult> {
  if (typeof fetch === 'undefined' || !idToken) {
    return { mode: 'offline', ok: false, error: 'no-token' };
  }
  try {
    const res = await callBilling('/billing/wallet', { method: 'GET', idToken });
    if (res.status === 404 || res.status >= 500) {
      return { mode: 'offline', ok: false, error: 'worker-unavailable' };
    }
    const data = (await res.json()) as {
      ok?: boolean;
      seasonId?: string;
      todayVn?: string;
      payosEnabled?: boolean;
      sepayEnabled?: boolean;
      activeGateway?: 'payos' | 'sepay' | null;
      passActive?: boolean;
      vipExp?: number;
      vipLevel?: number;
      wallet?: ServerBillingWallet;
      error?: string;
    };
    return {
      mode: 'server',
      ok: !!data.ok,
      seasonId: data.seasonId,
      todayVn: data.todayVn,
      payosEnabled: !!data.payosEnabled,
      sepayEnabled: !!data.sepayEnabled,
      activeGateway: data.activeGateway ?? (data.payosEnabled ? 'payos' : data.sepayEnabled ? 'sepay' : null),
      passActive: !!data.passActive,
      vipExp: typeof data.vipExp === 'number' ? data.vipExp : undefined,
      vipLevel: typeof data.vipLevel === 'number' ? data.vipLevel : undefined,
      wallet: data.wallet,
      error: data.error,
    };
  } catch {
    return { mode: 'offline', ok: false, error: 'network-error' };
  }
}

export async function createBillingOrder(
  idToken: string,
  productId: string,
): Promise<CreateOrderResult> {
  if (typeof fetch === 'undefined' || !idToken) {
    return { ok: false, error: 'unauthorized' };
  }
  try {
    const res = await callBilling('/billing/create-order', {
      method: 'POST',
      idToken,
      body: { productId },
    });
    if (res.status === 404) {
      return { ok: false, error: 'worker-not-updated' };
    }
    const data = (await res.json()) as CreateOrderResult;
    return { ...data, ok: !!data.ok };
  } catch {
    return { ok: false, error: 'network-error' };
  }
}

export async function pollBillingOrderStatus(
  idToken: string,
  orderCode: number,
): Promise<OrderStatusResult> {
  if (typeof fetch === 'undefined' || !idToken) {
    return { ok: false, error: 'unauthorized' };
  }
  try {
    const res = await callBilling(`/billing/order-status?orderCode=${encodeURIComponent(String(orderCode))}`, {
      method: 'GET',
      idToken,
    });
    const data = (await res.json()) as OrderStatusResult;
    return { ...data, ok: !!data.ok };
  } catch {
    return { ok: false, error: 'network-error' };
  }
}

export async function spendJadeWithServer(
  idToken: string,
  itemId: string,
): Promise<SpendJadeResult> {
  if (typeof fetch === 'undefined' || !idToken) {
    return { ok: false, error: 'unauthorized' };
  }
  try {
    const res = await callBilling('/billing/spend-jade', {
      method: 'POST',
      idToken,
      body: { itemId },
    });
    const data = (await res.json()) as SpendJadeResult;
    return { ...data, ok: !!data.ok };
  } catch {
    return { ok: false, error: 'network-error' };
  }
}

export async function claimPassRewardWithServer(params: {
  idToken: string;
  seasonId: string;
  level: number;
  track: 'free' | 'paid';
  passXp: number;
}): Promise<PassClaimResult> {
  if (typeof fetch === 'undefined' || !params.idToken) {
    return { mode: 'local-fallback', ok: params.track === 'free', error: params.track === 'paid' ? 'pass-required' : undefined };
  }
  try {
    const res = await callBilling('/billing/pass/claim', {
      method: 'POST',
      idToken: params.idToken,
      body: {
        seasonId: params.seasonId,
        level: params.level,
        track: params.track,
        passXp: params.passXp,
      },
    });
    if (res.status === 404 || res.status >= 500) {
      return {
        mode: 'local-fallback',
        ok: params.track === 'free',
        error: params.track === 'paid' ? 'worker-not-updated' : undefined,
      };
    }
    const data = (await res.json()) as Omit<PassClaimResult, 'mode'>;
    return { mode: 'server', ...data, ok: !!data.ok };
  } catch {
    return {
      mode: 'local-fallback',
      ok: params.track === 'free',
      error: params.track === 'paid' ? 'network-error' : undefined,
    };
  }
}

export async function checkinPassWithServer(idToken: string): Promise<PassCheckinResult> {
  if (typeof fetch === 'undefined' || !idToken) {
    return { mode: 'local-fallback', ok: true };
  }
  try {
    const res = await callBilling('/billing/pass/checkin', {
      method: 'POST',
      idToken,
      body: {},
    });
    if (res.status === 404 || res.status >= 500) {
      return { mode: 'local-fallback', ok: true };
    }
    const data = (await res.json()) as Omit<PassCheckinResult, 'mode'>;
    return { mode: 'server', ...data, ok: !!data.ok };
  } catch {
    return { mode: 'local-fallback', ok: true };
  }
}

export async function claimVipRewardWithServer(idToken: string, level: number): Promise<VipClaimResult> {
  if (typeof fetch === 'undefined' || !idToken) {
    return { mode: 'offline', ok: false, error: 'unauthorized' };
  }
  try {
    const res = await callBilling('/billing/vip/claim', {
      method: 'POST',
      idToken,
      body: { level },
    });
    if (res.status === 404 || res.status >= 500) {
      return { mode: 'offline', ok: false, error: 'worker-unavailable' };
    }
    const data = (await res.json()) as Omit<VipClaimResult, 'mode'>;
    return { mode: 'server', ...data, ok: !!data.ok };
  } catch {
    return { mode: 'offline', ok: false, error: 'network-error' };
  }
}
