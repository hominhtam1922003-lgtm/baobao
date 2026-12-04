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
  /** Giây epoch hết hạn thanh toán (đơn mới có sẵn; đơn cũ thiếu thì suy từ createdAt). */
  expiresAt?: number;
  paidAt?: number | null;
  receipt?: string;
}

/** Đơn chờ thanh toán có hạn 15 phút kể từ lúc tạo. */
export const ORDER_TTL_SECONDS = 900;

export function getOrderExpiresAt(order: BillingOrderSummary): number {
  return order.expiresAt ?? order.createdAt + ORDER_TTL_SECONDS;
}

export function isOrderExpired(
  order: BillingOrderSummary,
  nowSec: number = Math.floor(Date.now() / 1000),
): boolean {
  return order.status === 'pending' && nowSec > getOrderExpiresAt(order);
}

export interface ServerBillingWallet {
  xuCoins?: number;
  jadeCoins: number;
  jadePaid?: number;
  jadeLocked?: number;
  freeJadeCoins?: number;
  studyPassUntil: string | null;
  passSeasons: Record<string, boolean>;
  claimedFree: Record<string, number[]>;
  claimedPaid: Record<string, number[]>;
  checkinDates: string[];
  passBonusXp: Record<string, number>;
  passEarnedXp?: Record<string, number>;
  /** EXP VIP tích luỹ phía server (nạp 1.000đ = 1 EXP, cộng dồn qua các đơn đã trả). */
  vipExp: number;
  /** Các mốc VIP (1..8) đã nhận quà phía server — chống nhận trùng xuyên thiết bị. */
  claimedVipLevels: number[];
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
  /** EXP VIP hiệu dụng + cấp VIP hiện tại (Worker trả thêm ở cấp ngoài của /billing/wallet). */
  vipExp?: number;
  vipLevel?: number;
  wallet?: ServerBillingWallet;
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

export interface CancelOrderResult {
  ok: boolean;
  status?: string;
  wallet?: ServerBillingWallet;
  error?: string;
}

export interface SpendJadeResult {
  ok: boolean;
  jadeCoins?: number;
  jadePaid?: number;
  jadeLocked?: number;
  lockedUsed?: number;
  paidUsed?: number;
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

export interface VipClaimResult {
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
      vipExp: data.vipExp,
      vipLevel: data.vipLevel,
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

export async function cancelOrder(
  idToken: string,
  orderCode: number,
): Promise<CancelOrderResult> {
  if (typeof fetch === 'undefined' || !idToken) {
    return { ok: false, error: 'unauthorized' };
  }
  try {
    const res = await callBilling('/billing/cancel-order', {
      method: 'POST',
      idToken,
      body: { orderCode },
    });
    const data = (await res.json()) as CancelOrderResult;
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
}): Promise<PassClaimResult> {
  if (typeof fetch === 'undefined' || !params.idToken) {
    return { mode: 'server', ok: false, error: 'unauthorized' };
  }
  try {
    const res = await callBilling('/billing/pass/claim', {
      method: 'POST',
      idToken: params.idToken,
      body: {
        seasonId: params.seasonId,
        level: params.level,
        track: params.track,
      },
    });
    let data: Partial<Omit<PassClaimResult, 'mode'>> | null = null;
    try {
      data = (await res.json()) as Partial<Omit<PassClaimResult, 'mode'>>;
    } catch {
      data = null;
    }
    if (res.status >= 500) {
      return {
        mode: 'server',
        ok: false,
        error: data?.error || 'server-xp-unavailable',
      };
    }
    if (!data) {
      return { mode: 'server', ok: false, error: 'worker-unavailable' };
    }
    return { mode: 'server', ...data, ok: !!data.ok };
  } catch {
    return {
      mode: 'server',
      ok: false,
      error: 'network-error',
    };
  }
}

export async function claimVipRewardWithServer(
  idToken: string,
  level: number,
): Promise<VipClaimResult> {
  if (typeof fetch === 'undefined' || !idToken) {
    return { ok: false, error: 'unauthorized' };
  }
  try {
    const res = await callBilling('/billing/vip/claim', {
      method: 'POST',
      idToken,
      body: { level },
    });
    const data = (await res.json()) as VipClaimResult;
    return { ...data, ok: !!data.ok };
  } catch {
    return { ok: false, error: 'network-error' };
  }
}

export async function checkinPassWithServer(idToken: string): Promise<PassCheckinResult> {
  // Làn 2 (N-024): Bỏ local-fallback khi server lỗi để không thể đổi máy điểm danh lại!
  if (typeof fetch === 'undefined' || !idToken) {
    return { mode: 'server', ok: false, error: 'unauthorized' };
  }
  try {
    const res = await callBilling('/billing/pass/checkin', {
      method: 'POST',
      idToken,
      body: {},
    });
    if (res.status === 404 || res.status >= 500) {
      return { mode: 'server', ok: false, error: 'server-unavailable' };
    }
    const data = (await res.json()) as Omit<PassCheckinResult, 'mode'>;
    return { mode: 'server', ...data, ok: !!data.ok };
  } catch {
    return { mode: 'server', ok: false, error: 'network-error' };
  }
}

export interface SalonGenderChangeResult {
  ok: boolean;
  costJade?: number;
  paidUsed?: number;
  lockedUsed?: number;
  jadeCoins?: number;
  jadePaid?: number;
  jadeLocked?: number;
  wallet?: ServerBillingWallet;
  receipt?: string;
  error?: string;
}

/** Làn 1.1 (N-001): Trừ 99 Ngọc NẠP trực tiếp trên Worker KV khi đổi giới tính ở Salon. */
export async function spendSalonGenderChangeWithServer(
  idToken: string,
  targetGender: 'male' | 'female',
): Promise<SalonGenderChangeResult> {
  if (typeof fetch === 'undefined' || !idToken) {
    return { ok: false, error: 'unauthorized' };
  }
  try {
    const res = await callBilling('/billing/salon-gender-change', {
      method: 'POST',
      idToken,
      body: { targetGender },
    });
    const data = (await res.json()) as SalonGenderChangeResult;
    return { ...data, ok: !!data.ok };
  } catch {
    return { ok: false, error: 'network-error' };
  }
}

export interface RecordPassActivityResult {
  ok: boolean;
  grantXp?: number;
  grantXu?: number;
  serverPassXp?: number;
  wallet?: ServerBillingWallet;
  error?: string;
}

/** Làn 1.2 (N-002): Ghi nhận XP Sổ Mùa & Xu hoạt động vào sổ KV phía server (khử trùng + trần ngày). */
export async function recordPassActivityWithServer(
  idToken: string,
  payload: { activityId: string; kind: 'lesson' | 'review' | 'fishing' | 'quest'; xp: number; xu?: number },
): Promise<RecordPassActivityResult> {
  if (typeof fetch === 'undefined' || !idToken) {
    return { ok: false, error: 'unauthorized' };
  }
  try {
    const res = await callBilling('/billing/pass/record-activity', {
      method: 'POST',
      idToken,
      body: payload,
    });
    const data = (await res.json()) as RecordPassActivityResult;
    return { ...data, ok: !!data.ok };
  } catch {
    return { ok: false, error: 'network-error' };
  }
}
