import type { ProgressRecord } from './db';
import { TURNSTILE_VERIFY_ENDPOINT } from './firebaseConfig';

const WORKER_BASE = TURNSTILE_VERIFY_ENDPOINT.replace(/\/verify-turnstile\/?$/, '');

export interface ServerPurchaseResult {
  mode: 'server' | 'local-fallback';
  ok: boolean;
  receipt?: string;
  nextBalance?: number;
  error?: string;
}

export interface ServerGiftResult {
  mode: 'server' | 'local-fallback';
  ok: boolean;
  rewardXu?: number;
  rewardItems?: string[];
  rewardJade?: number;
  wallet?: { jadeCoins?: number };
  receipt?: string;
  error?: string;
}

/** Kiểm tra xem người dùng có đang kích hoạt Study Pass (30 ngày) hay không. */
export function isStudyPassActive(progress: ProgressRecord, nowMs = Date.now()): boolean {
  if (!progress.studyPassUntil) return false;
  const exp = Date.parse(progress.studyPassUntil);
  return Number.isFinite(exp) && exp > nowMs;
}

export function getJadeCoins(progress: ProgressRecord): number {
  if (typeof progress.jadePaid === 'number' || typeof progress.jadeLocked === 'number') {
    const paid = Math.max(0, Math.floor(progress.jadePaid ?? 0));
    const locked = Math.max(0, Math.floor(progress.jadeLocked ?? 0));
    return paid + locked;
  }
  return Math.max(0, Math.floor(progress.jadeCoins ?? 0));
}

/** Tách số dư Ngọc nạp và Ngọc Khóa (mục 7 — hiển thị 2 số dư riêng 玉 + 🔒玉). */
export function getJadeBreakdown(progress: ProgressRecord): {
  paid: number;
  locked: number;
  total: number;
} {
  if (typeof progress.jadePaid === 'number' || typeof progress.jadeLocked === 'number') {
    const paid = Math.max(0, Math.floor(progress.jadePaid ?? 0));
    const locked = Math.max(0, Math.floor(progress.jadeLocked ?? 0));
    return { paid, locked, total: paid + locked };
  }
  const total = Math.max(0, Math.floor(progress.jadeCoins ?? 0));
  return { paid: total, locked: 0, total };
}

async function fetchWorkerWithTimeout(
  url: string,
  opts: { method: 'GET' | 'POST'; idToken: string; body?: unknown },
  timeoutMs = 4500
): Promise<Response> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${opts.idToken}`,
  };
  if (opts.method === 'POST') {
    headers['Content-Type'] = 'application/json';
  }
  try {
    return await fetch(url, {
      method: opts.method,
      headers,
      body: opts.method === 'POST' ? JSON.stringify(opts.body) : undefined,
      signal: controller?.signal,
    });
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Gọi Cloudflare Worker xác thực giao dịch mua đồ bằng Firebase ID Token (`Authorization: Bearer <token>`).
 * Worker tự trích `uid` từ chữ ký RS256 của Google (không tin `uid` từ client) và lưu biên lai HMAC vào `OTP_KV`.
 * Nếu offline hoặc Worker chưa bật route `/shop/validate-purchase` (404), tự hạ cấp êm sang `local-fallback`.
 */
export async function validateShopPurchaseWithServer(params: {
  idToken: string;
  itemId: string;
  balance: number;
}): Promise<ServerPurchaseResult> {
  if (typeof fetch === 'undefined' || !params.idToken) {
    return { mode: 'local-fallback', ok: true };
  }
  try {
    const res = await fetchWorkerWithTimeout(`${WORKER_BASE}/shop/validate-purchase`, {
      method: 'POST',
      idToken: params.idToken,
      body: { itemId: params.itemId, balance: params.balance },
    });
    if (res.status >= 500) {
      return { mode: 'local-fallback', ok: true };
    }
    type PurchasePayload = {
      ok?: boolean;
      receipt?: string;
      nextBalance?: number;
      error?: string;
    };
    let data: PurchasePayload | null = null;
    try {
      data = (await res.json()) as PurchasePayload;
    } catch {
      data = null;
    }
    if (res.status === 404 && (!data || data.error === 'not-found')) {
      return { mode: 'local-fallback', ok: true };
    }
    if (!data) {
      return { mode: 'local-fallback', ok: true };
    }
    return {
      mode: 'server',
      ok: !!data.ok,
      receipt: data.receipt,
      nextBalance: data.nextBalance,
      error: data.error,
    };
  } catch {
    return { mode: 'local-fallback', ok: true };
  }
}

/**
 * Gọi Cloudflare Worker đổi mã quà tặng chính chủ bằng Firebase ID Token (chống nhập trùng trên KV).
 * Fail-closed: không lưu bảng mã plaintext phía client và không cho đổi mã offline khi máy chủ lỗi/mất mạng.
 */
export async function redeemGiftWithServer(params: {
  idToken: string;
  code: string;
}): Promise<ServerGiftResult> {
  if (typeof fetch === 'undefined' || !params.idToken) {
    return { mode: 'server', ok: false, error: 'unauthorized' };
  }
  try {
    const res = await fetchWorkerWithTimeout(`${WORKER_BASE}/shop/redeem-gift`, {
      method: 'POST',
      idToken: params.idToken,
      body: { code: params.code },
    });
    if (res.status >= 500) {
      return { mode: 'server', ok: false, error: 'worker-unavailable' };
    }
    type GiftPayload = {
      ok?: boolean;
      rewardXu?: number;
      rewardJade?: number;
      rewardItems?: string[];
      wallet?: { jadeCoins?: number };
      receipt?: string;
      error?: string;
    };
    let data: GiftPayload | null = null;
    try {
      data = (await res.json()) as GiftPayload;
    } catch {
      data = null;
    }
    if (!data) {
      return { mode: 'server', ok: false, error: 'worker-unavailable' };
    }
    return {
      mode: 'server',
      ok: !!data.ok,
      rewardXu: data.rewardXu,
      rewardItems: data.rewardItems,
      rewardJade: data.rewardJade,
      wallet: data.wallet,
      receipt: data.receipt,
      error: data.error ?? (res.status === 404 ? 'unknown-code' : undefined),
    };
  } catch {
    return { mode: 'server', ok: false, error: 'network-error' };
  }
}

export interface ServerReceiptEntry {
  kind: 'purchase' | 'gift';
  itemId?: string;
  code?: string;
  cost?: number;
  rewardXu?: number;
  iat: number;
  receipt: string;
}

/**
 * ===== LIMITED: cờ mở bán do Worker giữ (GET /shop/limited, công khai) =====
 * Worker là nguồn sự thật duy nhất cho lịch sự kiện — client chỉ đọc.
 * FAIL-CLOSED: chưa đọc được, đọc lỗi hoặc dữ liệu lạ → coi như ĐANG ĐÓNG
 * (Worker cũng chặn cứng ở spend-jade / validate-purchase bằng lỗi
 * 'limited-closed' nếu client cố mua).
 */
let limitedOpenCache: Record<string, boolean> | null = null;

/** Đọc trạng thái mở bán món limited từ Worker và ghi cache. Lỗi → cache rỗng (khoá hết). */
export async function refreshLimitedStatus(): Promise<Record<string, boolean>> {
  if (typeof fetch === 'undefined') {
    limitedOpenCache = {};
    return limitedOpenCache;
  }
  try {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 4500) : null;
    try {
      const res = await fetch(`${WORKER_BASE}/shop/limited`, {
        method: 'GET',
        signal: controller?.signal,
      });
      if (!res.ok) throw new Error('limited-status-http');
      const data = (await res.json()) as { ok?: boolean; open?: Record<string, unknown> };
      if (!data.ok || !data.open || typeof data.open !== 'object') {
        throw new Error('limited-status-shape');
      }
      const map: Record<string, boolean> = {};
      for (const [key, value] of Object.entries(data.open)) {
        map[key] = value === true;
      }
      limitedOpenCache = map;
    } finally {
      if (timer) clearTimeout(timer);
    }
  } catch {
    limitedOpenCache = {};
  }
  return limitedOpenCache;
}

/** Cache trạng thái limited hiện tại (null = chưa từng đọc thành công hay thất bại). */
export function getLimitedOpenCache(): Record<string, boolean> | null {
  return limitedOpenCache;
}

/** Món limited có đang mở bán không — chưa có dữ liệu thì KHOÁ (fail-closed). */
export function isLimitedItemOpen(itemId: string): boolean {
  return limitedOpenCache?.[itemId] === true;
}

/** Đọc lịch sử biên lai HMAC đã lưu trên Cloudflare KV cho tài khoản hiện tại. */
export async function fetchShopReceiptsFromServer(
  idToken: string
): Promise<{ ok: boolean; receipts: ServerReceiptEntry[] }> {
  if (typeof fetch === 'undefined' || !idToken) {
    return { ok: false, receipts: [] };
  }
  try {
    const res = await fetchWorkerWithTimeout(`${WORKER_BASE}/shop/receipts`, {
      method: 'GET',
      idToken,
    });
    if (!res.ok) return { ok: false, receipts: [] };
    const data = (await res.json()) as { ok?: boolean; receipts?: ServerReceiptEntry[] };
    return { ok: !!data.ok, receipts: Array.isArray(data.receipts) ? data.receipts : [] };
  } catch {
    return { ok: false, receipts: [] };
  }
}
