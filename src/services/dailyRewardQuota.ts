/**
 * Làn 2 (N-006 / F-03): Bộ giới hạn theo ngày theo `uid` (giờ Việt Nam UTC+7)
 * cho toàn bộ vòi thưởng Xu / EXP trong Yubao World 2D.
 * - Mỗi hoạt động có trần ngày cứng để farmer bấm liên tục không thể vượt quá ~1,8× người chơi thường.
 * - Với tài khoản đã đăng nhập, đồng bộ đối chiếu thêm lên Worker `POST /economy/claim-daily-activity`
 *   nên đổi trình duyệt / đổi máy vẫn bị chặn theo `uid`.
 */
import { TURNSTILE_VERIFY_ENDPOINT } from './firebaseConfig';

const WORKER_BASE = TURNSTILE_VERIFY_ENDPOINT.replace(/\/verify-turnstile\/?$/, '');
const STORAGE_PREFIX = 'yubao-world2d-daily-quota-v1';

export type DailyActivityKey =
  | 'hospital_pill'
  | 'hospital_quiz'
  | 'hospital_pet'
  | 'station_checkin'
  | 'library_story'
  | 'bank_interest'
  | 'boba_roleplay'
  | 'arena_win'
  | 'bamboo_harvest'
  | 'food_stall_quiz'
  | 'lucky_wheel'
  | 'idiom_puzzle'
  | 'cultural_quiz'
  | 'delivery_order'
  | 'cathedral_bless'
  | 'temple_wish'
  | 'racetrack_finish';

export interface DailyActivitySpec {
  maxPerDay: number;
  rewardXu: number;
  labelVi: string;
}

export const DAILY_ACTIVITY_CAPS: Record<DailyActivityKey, DailyActivitySpec> = {
  hospital_pill: { maxPerDay: 1, rewardXu: 20, labelVi: 'Ôn toa thuốc Bệnh Viện' },
  hospital_quiz: { maxPerDay: 2, rewardXu: 25, labelVi: 'Khám hội thoại Y tế' },
  hospital_pet: { maxPerDay: 1, rewardXu: 0, labelVi: 'Khám thú y cho Pet' },
  station_checkin: { maxPerDay: 1, rewardXu: 20, labelVi: 'Check-in Ga Cao Tốc' },
  library_story: { maxPerDay: 1, rewardXu: 20, labelVi: 'Đọc truyện Thư Viện' },
  bank_interest: { maxPerDay: 1, rewardXu: 100, labelVi: 'Lãi suất Streak Ngân Hàng' },
  boba_roleplay: { maxPerDay: 2, rewardXu: 15, labelVi: 'Gọi Trà Sữa' },
  arena_win: { maxPerDay: 2, rewardXu: 30, labelVi: 'Thắng Lôi Đài Hán Tự' },
  bamboo_harvest: { maxPerDay: 3, rewardXu: 10, labelVi: 'Thu hoạch Vườn Tre' },
  food_stall_quiz: { maxPerDay: 3, rewardXu: 20, labelVi: 'Phục vụ Quán Bánh Bao' },
  lucky_wheel: { maxPerDay: 3, rewardXu: 35, labelVi: 'Vòng Quay Tiếng Trung' },
  idiom_puzzle: { maxPerDay: 2, rewardXu: 25, labelVi: 'Giải Thành Ngữ Trà Quán' },
  cultural_quiz: { maxPerDay: 2, rewardXu: 25, labelVi: 'Đố vui Văn Hóa' },
  delivery_order: { maxPerDay: 5, rewardXu: 35, labelVi: 'Giao hàng Bưu Điện' },
  cathedral_bless: { maxPerDay: 1, rewardXu: 10, labelVi: 'Thắp nến Thánh Đường' },
  temple_wish: { maxPerDay: 1, rewardXu: 10, labelVi: 'Dâng hoa sen Đại Bảo Tự' },
  racetrack_finish: { maxPerDay: 2, rewardXu: 30, labelVi: 'Về đích Trường Đua 16.000m' },
};

/** Ngày hiện tại theo múi giờ Việt Nam (UTC+7), định dạng YYYY-MM-DD. */
export function getVnDateKey(nowMs = Date.now()): string {
  const vn = new Date(nowMs + 7 * 3600_000);
  const y = vn.getUTCFullYear();
  const m = String(vn.getUTCMonth() + 1).padStart(2, '0');
  const d = String(vn.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function quotaStorageKey(accountId: string | null | undefined, dateKey: string): string {
  const owner = (accountId ?? '').trim() || 'guest';
  return `${STORAGE_PREFIX}:${owner}:${dateKey}`;
}

function readDailyMap(accountId: string | null | undefined, dateKey: string): Record<string, number> {
  try {
    const raw = localStorage.getItem(quotaStorageKey(accountId, dateKey));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function writeDailyMap(accountId: string | null | undefined, dateKey: string, map: Record<string, number>): void {
  try {
    localStorage.setItem(quotaStorageKey(accountId, dateKey), JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function getDailyActivityCount(
  key: DailyActivityKey,
  accountId?: string | null,
  nowMs = Date.now(),
): number {
  const map = readDailyMap(accountId, getVnDateKey(nowMs));
  return Math.max(0, Math.floor(Number(map[key]) || 0));
}

export function getDailyActivityRemaining(
  key: DailyActivityKey,
  accountId?: string | null,
  nowMs = Date.now(),
): number {
  const cap = DAILY_ACTIVITY_CAPS[key].maxPerDay;
  return Math.max(0, cap - getDailyActivityCount(key, accountId, nowMs));
}

/**
 * Thử tiêu 1 lượt nhận thưởng trong ngày cho hoạt động `key` theo `accountId` + giờ VN.
 * Trả `{ ok: false, count, max }` nếu đã hết trần ngày.
 */
export function consumeDailyActivityQuota(
  key: DailyActivityKey,
  accountId?: string | null,
  nowMs = Date.now(),
): { ok: boolean; count: number; max: number; remaining: number } {
  const dateKey = getVnDateKey(nowMs);
  const cap = DAILY_ACTIVITY_CAPS[key].maxPerDay;
  const map = readDailyMap(accountId, dateKey);
  const cur = Math.max(0, Math.floor(Number(map[key]) || 0));
  if (cur >= cap) {
    return { ok: false, count: cur, max: cap, remaining: 0 };
  }
  const next = cur + 1;
  map[key] = next;
  writeDailyMap(accountId, dateKey, map);
  return { ok: true, count: next, max: cap, remaining: Math.max(0, cap - next) };
}

/** Ghi nhận hoạt động ngày lên Worker KV để khóa xuyên thiết bị theo `uid`. */
export async function syncDailyActivityClaimWithServer(
  idToken: string | null,
  key: DailyActivityKey,
): Promise<{ ok: boolean; serverChecked: boolean; rewardXu?: number; remaining?: number; error?: string }> {
  if (!idToken || typeof fetch === 'undefined' || !WORKER_BASE) {
    return { ok: true, serverChecked: false };
  }
  try {
    const res = await fetch(`${WORKER_BASE}/economy/claim-daily-activity`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ activityKey: key }),
    });
    if (res.status === 409) {
      return { ok: false, serverChecked: true, remaining: 0, error: 'daily-limit-reached' };
    }
    if (!res.ok) {
      return { ok: false, serverChecked: true, error: `http-${res.status}` };
    }
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; rewardXu?: number; remaining?: number };
    return { ok: Boolean(data.ok), serverChecked: true, rewardXu: data.rewardXu, remaining: data.remaining };
  } catch {
    return { ok: false, serverChecked: true, error: 'network-error' };
  }
}
