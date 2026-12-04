/**
 * Đường ống báo cáo an toàn thật gửi về Worker quản trị (F2 — Gói Fix 04/12/2026).
 * - Gửi mọi báo cáo người chơi, báo cáo tự động khi khóa chat 24h (A2.4), và báo cáo lỗi về
 *   `POST /safety/report` trên Cloudflare Worker (kèm đoạn chat liên quan).
 * - Nếu người dùng đang offline/lỗi mạng tạm thời → lưu hàng chờ `localStorage` và tự gửi lại ở lần gọi sau.
 */
import { TURNSTILE_VERIFY_ENDPOINT } from './firebaseConfig';

const WORKER_BASE = TURNSTILE_VERIFY_ENDPOINT.replace(/\/verify-turnstile\/?$/, '');
const PENDING_QUEUE_KEY = 'yubao-world2d-safety-pending-v1';

export type SafetyReportKind = 'player_report' | 'auto_chat_mod' | 'bug_report';

export interface SafetyReportPayload {
  ticketId: string;
  kind: SafetyReportKind;
  reporterName: string;
  targetOrCategory: string;
  reason: string;
  details: string;
  sceneName: string;
  channel?: string;
  chatContext?: string[];
  muteDurationMs?: number;
  createdAtMs: number;
}

export interface SafetyReportSubmitResult {
  ok: boolean;
  delivered: boolean;
  id: string;
  error?: string;
}

function loadPendingQueue(): SafetyReportPayload[] {
  try {
    const raw = localStorage.getItem(PENDING_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SafetyReportPayload[]).slice(0, 30) : [];
  } catch {
    return [];
  }
}

function savePendingQueue(list: SafetyReportPayload[]): void {
  try {
    localStorage.setItem(PENDING_QUEUE_KEY, JSON.stringify(list.slice(0, 30)));
  } catch {
    // Bỏ qua khi storage bị chặn
  }
}

function enqueuePendingReport(payload: SafetyReportPayload): void {
  const cur = loadPendingQueue().filter((x) => x.ticketId !== payload.ticketId);
  cur.unshift(payload);
  savePendingQueue(cur);
}

async function postReportOnce(
  payload: SafetyReportPayload,
  idToken?: string | null,
): Promise<{ ok: boolean; id?: string; error?: string }> {
  if (typeof fetch === 'undefined' || !WORKER_BASE) {
    return { ok: false, error: 'no-fetch' };
  }
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (idToken) headers.Authorization = `Bearer ${idToken}`;
  try {
    const res = await fetch(`${WORKER_BASE}/safety/report`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      return { ok: false, error: `http-${res.status}` };
    }
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; id?: string; error?: string };
    return { ok: Boolean(data.ok), id: data.id, error: data.error };
  } catch {
    return { ok: false, error: 'network-error' };
  }
}

/** Gửi báo cáo an toàn về quản trị thật; tự xếp hàng chờ nếu mạng tạm lỗi. */
export async function submitSafetyReport(
  payload: SafetyReportPayload,
  idToken?: string | null,
): Promise<SafetyReportSubmitResult> {
  const res = await postReportOnce(payload, idToken);
  if (res.ok) {
    // Xóa khỏi hàng chờ nếu có và thử đẩy nốt các báo cáo còn tồn
    const remaining = loadPendingQueue().filter((x) => x.ticketId !== payload.ticketId);
    savePendingQueue(remaining);
    return { ok: true, delivered: true, id: res.id ?? payload.ticketId };
  }
  enqueuePendingReport(payload);
  return { ok: false, delivered: false, id: payload.ticketId, error: res.error };
}

/** Đẩy lại các báo cáo an toàn bị kẹt khi offline trước đó. */
export async function flushPendingSafetyReports(idToken?: string | null): Promise<number> {
  const queue = loadPendingQueue();
  if (queue.length === 0) return 0;
  const stillPending: SafetyReportPayload[] = [];
  let flushed = 0;
  for (const item of queue) {
    const res = await postReportOnce(item, idToken);
    if (res.ok) {
      flushed++;
    } else {
      stillPending.push(item);
    }
  }
  savePendingQueue(stillPending);
  return flushed;
}


export interface ServerChatStatus {
  ok: boolean;
  severeViolations: number;
  mutedUntil: number;
  mutedRemainingMs: number;
}

/** Làn 3.2 (N-010): Đọc trạng thái khóa chat 24h & số lần vi phạm từ server KV. */
export async function fetchServerChatStatus(idToken: string | null): Promise<ServerChatStatus | null> {
  if (!idToken || typeof fetch === 'undefined' || !WORKER_BASE) return null;
  try {
    const res = await fetch(`${WORKER_BASE}/safety/chat-status`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as ServerChatStatus | null;
    return data && data.ok ? data : null;
  } catch {
    return null;
  }
}

/** Làn 3.2 (N-010): Ghi nhận vi phạm PII/gạ gẫm lên server KV (lần 3 tự khóa chat 24h & tạo báo cáo quản trị). */
export async function recordServerChatViolation(
  idToken: string | null,
  payload: { reason: string; channel: string; sample: string; sceneName: string; reporterName: string },
): Promise<{ ok: boolean; mutedUntil?: number; severeViolations?: number; autoReportId?: string | null }> {
  if (!idToken || typeof fetch === 'undefined' || !WORKER_BASE) return { ok: false };
  try {
    const res = await fetch(`${WORKER_BASE}/safety/chat-violation`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return { ok: false };
    return (await res.json().catch(() => ({ ok: false }))) as {
      ok: boolean;
      mutedUntil?: number;
      severeViolations?: number;
      autoReportId?: string | null;
    };
  } catch {
    return { ok: false };
  }
}
