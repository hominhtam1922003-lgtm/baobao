/**
 * Dịch vụ Điểm danh tháng (30 ngày) + Nhiệm vụ Hằng ngày & Tuần hợp nhất phía server + Theo dõi người chơi
 * Hỗ trợ đồng bộ Cloudflare Worker/KV khi đã đăng nhập và fallback an toàn ở chế độ Khách cục bộ.
 */
import { scopedWorldKey } from './accountSlots';
import { getVnDateKey } from './dailyRewardQuota';
import { TURNSTILE_VERIFY_ENDPOINT } from './firebaseConfig';

const WORKER_BASE = TURNSTILE_VERIFY_ENDPOINT.replace(/\/verify-turnstile\/?$/, '');
const LOCAL_CHECKIN_KEY = 'yubao-world2d-monthly-checkin-v1';
const LOCAL_QUESTS_KEY = 'yubao-world2d-unified-quests-v1';
const LOCAL_FOLLOWED_KEY = 'yubao-world2d-followed-users-v1';

export interface MonthlyCheckinRewardDay {
  day: number;
  xu: number;
  jadeLocked: number;
  milestone: boolean;
  labelVi: string;
}

export const MONTHLY_CHECKIN_DAYS: readonly MonthlyCheckinRewardDay[] = Array.from({ length: 30 }, (_, idx) => {
  const day = idx + 1;
  if (day === 30) return { day, xu: 250, jadeLocked: 15, milestone: true, labelVi: 'Mốc 30 ngày' };
  if (day === 21) return { day, xu: 150, jadeLocked: 10, milestone: true, labelVi: 'Mốc 21 ngày' };
  if (day === 14) return { day, xu: 100, jadeLocked: 6, milestone: true, labelVi: 'Mốc 14 ngày' };
  if (day === 7) return { day, xu: 80, jadeLocked: 4, milestone: true, labelVi: 'Mốc 7 ngày' };
  return { day, xu: 20 + (day % 5) * 5, jadeLocked: 0, milestone: false, labelVi: `Ngày ${day}` };
});

export interface MonthlyCheckinState {
  ym: string;
  ymd: string;
  checkedToday: boolean;
  checkedDates: string[];
  totalDays: number;
  source: 'server' | 'local';
}

export interface UnifiedQuestItem {
  id: string;
  period: 'daily' | 'weekly';
  titleVi: string;
  target: number;
  rewardXu: number;
  rewardJadeLocked: number;
  category: 'study' | 'world' | 'fishing' | 'pet' | 'race' | 'social';
  progress: number;
  completed: boolean;
  claimed: boolean;
}

export const UNIFIED_QUEST_DEFS: readonly Omit<UnifiedQuestItem, 'progress' | 'completed' | 'claimed'>[] = [
  { id: 'dq_study', period: 'daily', titleVi: 'Học hoặc ôn tập 1 bài tiếng Trung', target: 1, rewardXu: 45, rewardJadeLocked: 0, category: 'study' },
  { id: 'dq_explore', period: 'daily', titleVi: 'Dạo chơi qua 2 khu phố khác nhau', target: 2, rewardXu: 25, rewardJadeLocked: 0, category: 'world' },
  { id: 'dq_fish', period: 'daily', titleVi: 'Câu thành công 3 con cá bất kỳ', target: 3, rewardXu: 35, rewardJadeLocked: 0, category: 'fishing' },
  { id: 'dq_pet', period: 'daily', titleVi: 'Chăm sóc hoặc cho Pet ăn 1 lần', target: 1, rewardXu: 20, rewardJadeLocked: 0, category: 'pet' },
  { id: 'dq_race', period: 'daily', titleVi: 'Hoàn thành 1 chặng Trường Đua 16.000m', target: 1, rewardXu: 40, rewardJadeLocked: 0, category: 'race' },
  { id: 'wq_checkin', period: 'weekly', titleVi: 'Điểm danh tháng đủ 5 ngày trong tuần', target: 5, rewardXu: 120, rewardJadeLocked: 5, category: 'social' },
  { id: 'wq_study', period: 'weekly', titleVi: 'Hoàn thành 5 buổi học / ôn tập FSRS', target: 5, rewardXu: 180, rewardJadeLocked: 8, category: 'study' },
  { id: 'wq_fish', period: 'weekly', titleVi: 'Câu đủ 15 con cá trong 3 khu Hồ/Sông/Biển', target: 15, rewardXu: 150, rewardJadeLocked: 6, category: 'fishing' },
  { id: 'wq_race', period: 'weekly', titleVi: 'Hoàn thành 3 vòng Trường Đua 16.000m', target: 3, rewardXu: 160, rewardJadeLocked: 6, category: 'race' },
];

export function getVnIsoWeekKey(nowMs = Date.now()): string {
  const vn = new Date(nowMs + 7 * 3600_000);
  const d = new Date(Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function loadLocalCheckin(accountId?: string | null, nowMs = Date.now()): MonthlyCheckinState {
  const ymd = getVnDateKey(nowMs);
  const ym = ymd.slice(0, 7);
  const key = scopedWorldKey(`${LOCAL_CHECKIN_KEY}:${ym}`, accountId);
  let checkedDates: string[] = [];
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as { checkedDates?: string[] };
      if (Array.isArray(parsed.checkedDates)) checkedDates = parsed.checkedDates.filter((x) => typeof x === 'string');
    }
  } catch {
    checkedDates = [];
  }
  return {
    ym,
    ymd,
    checkedToday: checkedDates.includes(ymd),
    checkedDates,
    totalDays: checkedDates.length,
    source: 'local',
  };
}

function saveLocalCheckin(checkedDates: string[], accountId?: string | null, nowMs = Date.now()): void {
  const ym = getVnDateKey(nowMs).slice(0, 7);
  const key = scopedWorldKey(`${LOCAL_CHECKIN_KEY}:${ym}`, accountId);
  try {
    localStorage.setItem(key, JSON.stringify({ ym, checkedDates }));
  } catch {
    // ignore
  }
}

export async function fetchMonthlyCheckinState(
  idToken: string | null,
  accountId?: string | null,
  nowMs = Date.now(),
): Promise<MonthlyCheckinState> {
  if (idToken && typeof fetch !== 'undefined' && WORKER_BASE) {
    try {
      const res = await fetch(`${WORKER_BASE}/social/checkin-state`, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (res.ok) {
        const data = (await res.json()) as Partial<MonthlyCheckinState> & { ok?: boolean };
        if (data.ok && Array.isArray(data.checkedDates)) {
          saveLocalCheckin(data.checkedDates, accountId, nowMs);
          return {
            ym: data.ym ?? getVnDateKey(nowMs).slice(0, 7),
            ymd: data.ymd ?? getVnDateKey(nowMs),
            checkedToday: Boolean(data.checkedToday),
            checkedDates: data.checkedDates,
            totalDays: data.checkedDates.length,
            source: 'server',
          };
        }
      }
    } catch {
      // fallback local
    }
  }
  return loadLocalCheckin(accountId, nowMs);
}

export async function claimMonthlyCheckin(
  idToken: string | null,
  accountId?: string | null,
  nowMs = Date.now(),
): Promise<{
  ok: boolean;
  dayNumber?: number;
  rewardXu?: number;
  rewardJadeLocked?: number;
  state: MonthlyCheckinState;
  error?: string;
}> {
  if (idToken && typeof fetch !== 'undefined' && WORKER_BASE) {
    try {
      const res = await fetch(`${WORKER_BASE}/social/checkin-claim`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}`, 'Content-Type': 'application/json' },
        body: '{}',
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        dayNumber?: number;
        rewardXu?: number;
        rewardJadeLocked?: number;
        checkedDates?: string[];
        ym?: string;
        ymd?: string;
        error?: string;
      };
      if (res.ok && data.ok && Array.isArray(data.checkedDates)) {
        saveLocalCheckin(data.checkedDates, accountId, nowMs);
        return {
          ok: true,
          dayNumber: data.dayNumber,
          rewardXu: data.rewardXu ?? 0,
          rewardJadeLocked: data.rewardJadeLocked ?? 0,
          state: {
            ym: data.ym ?? getVnDateKey(nowMs).slice(0, 7),
            ymd: data.ymd ?? getVnDateKey(nowMs),
            checkedToday: true,
            checkedDates: data.checkedDates,
            totalDays: data.checkedDates.length,
            source: 'server',
          },
        };
      }
      if (res.status === 409) {
        const cur = await fetchMonthlyCheckinState(idToken, accountId, nowMs);
        return { ok: false, error: 'Hôm nay bạn đã điểm danh rồi!', state: cur };
      }
    } catch {
      // fallback local below
    }
  }

  const cur = loadLocalCheckin(accountId, nowMs);
  if (cur.checkedToday) {
    return { ok: false, error: 'Hôm nay bạn đã điểm danh rồi!', state: cur };
  }
  const nextDates = [...cur.checkedDates, cur.ymd];
  const dayNumber = Math.min(30, nextDates.length);
  const reward = MONTHLY_CHECKIN_DAYS[dayNumber - 1] ?? MONTHLY_CHECKIN_DAYS[0];
  saveLocalCheckin(nextDates, accountId, nowMs);
  return {
    ok: true,
    dayNumber,
    rewardXu: reward.xu,
    rewardJadeLocked: reward.jadeLocked,
    state: {
      ...cur,
      checkedToday: true,
      checkedDates: nextDates,
      totalDays: nextDates.length,
    },
  };
}

// ---------- Nhiệm vụ Hằng ngày & Tuần hợp nhất ----------

interface LocalQuestBucket {
  progress: Record<string, number>;
  claimed: string[];
}

function loadLocalQuestBucket(period: 'daily' | 'weekly', accountId?: string | null, nowMs = Date.now()): LocalQuestBucket {
  const tag = period === 'daily' ? `d:${getVnDateKey(nowMs)}` : `w:${getVnIsoWeekKey(nowMs)}`;
  const key = scopedWorldKey(`${LOCAL_QUESTS_KEY}:${tag}`, accountId);
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const p = JSON.parse(raw) as Partial<LocalQuestBucket>;
      return {
        progress: p.progress && typeof p.progress === 'object' ? p.progress : {},
        claimed: Array.isArray(p.claimed) ? p.claimed : [],
      };
    }
  } catch {
    // ignore
  }
  return { progress: {}, claimed: [] };
}

function saveLocalQuestBucket(
  period: 'daily' | 'weekly',
  bucket: LocalQuestBucket,
  accountId?: string | null,
  nowMs = Date.now(),
): void {
  const tag = period === 'daily' ? `d:${getVnDateKey(nowMs)}` : `w:${getVnIsoWeekKey(nowMs)}`;
  const key = scopedWorldKey(`${LOCAL_QUESTS_KEY}:${tag}`, accountId);
  try {
    localStorage.setItem(key, JSON.stringify(bucket));
  } catch {
    // ignore
  }
}

export function loadLocalUnifiedQuests(accountId?: string | null, nowMs = Date.now()): UnifiedQuestItem[] {
  const d = loadLocalQuestBucket('daily', accountId, nowMs);
  const w = loadLocalQuestBucket('weekly', accountId, nowMs);
  return UNIFIED_QUEST_DEFS.map((q) => {
    const b = q.period === 'daily' ? d : w;
    const progress = Math.min(q.target, Math.max(0, Math.floor(Number(b.progress[q.id]) || 0)));
    const claimed = b.claimed.includes(q.id);
    return { ...q, progress, claimed, completed: progress >= q.target };
  });
}

export async function fetchUnifiedQuests(
  idToken: string | null,
  accountId?: string | null,
  nowMs = Date.now(),
): Promise<{ quests: UnifiedQuestItem[]; source: 'server' | 'local' }> {
  if (idToken && typeof fetch !== 'undefined' && WORKER_BASE) {
    try {
      const res = await fetch(`${WORKER_BASE}/social/quests-state`, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (res.ok) {
        const data = (await res.json()) as { ok?: boolean; quests?: UnifiedQuestItem[] };
        if (data.ok && Array.isArray(data.quests)) {
          return { quests: data.quests, source: 'server' };
        }
      }
    } catch {
      // fallback local
    }
  }
  return { quests: loadLocalUnifiedQuests(accountId, nowMs), source: 'local' };
}

export async function recordUnifiedQuestProgress(
  questId: string,
  delta: number,
  idToken: string | null,
  accountId?: string | null,
  nowMs = Date.now(),
): Promise<UnifiedQuestItem[]> {
  const def = UNIFIED_QUEST_DEFS.find((q) => q.id === questId);
  if (!def) return loadLocalUnifiedQuests(accountId, nowMs);

  const b = loadLocalQuestBucket(def.period, accountId, nowMs);
  b.progress[questId] = Math.min(def.target, (b.progress[questId] ?? 0) + Math.max(1, delta));
  saveLocalQuestBucket(def.period, b, accountId, nowMs);

  if (idToken && typeof fetch !== 'undefined' && WORKER_BASE) {
    try {
      const res = await fetch(`${WORKER_BASE}/social/quests-progress`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ questId, delta }),
      });
      if (res.ok) {
        const data = (await res.json()) as { ok?: boolean; quests?: UnifiedQuestItem[] };
        if (data.ok && Array.isArray(data.quests)) return data.quests;
      }
    } catch {
      // keep local
    }
  }
  return loadLocalUnifiedQuests(accountId, nowMs);
}

export async function claimUnifiedQuestReward(
  questId: string,
  idToken: string | null,
  accountId?: string | null,
  nowMs = Date.now(),
): Promise<{ ok: boolean; rewardXu: number; rewardJadeLocked: number; quests: UnifiedQuestItem[]; error?: string }> {
  const def = UNIFIED_QUEST_DEFS.find((q) => q.id === questId);
  if (!def) {
    return { ok: false, rewardXu: 0, rewardJadeLocked: 0, quests: loadLocalUnifiedQuests(accountId, nowMs), error: 'Nhiệm vụ không tồn tại.' };
  }

  if (idToken && typeof fetch !== 'undefined' && WORKER_BASE) {
    try {
      const res = await fetch(`${WORKER_BASE}/social/quests-claim`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ questId }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        rewardXu?: number;
        rewardJadeLocked?: number;
        quests?: UnifiedQuestItem[];
        error?: string;
      };
      if (res.ok && data.ok && Array.isArray(data.quests)) {
        return {
          ok: true,
          rewardXu: data.rewardXu ?? def.rewardXu,
          rewardJadeLocked: data.rewardJadeLocked ?? def.rewardJadeLocked,
          quests: data.quests,
        };
      }
      if (res.status === 409) {
        return { ok: false, rewardXu: 0, rewardJadeLocked: 0, quests: loadLocalUnifiedQuests(accountId, nowMs), error: 'Bạn đã nhận thưởng nhiệm vụ này rồi!' };
      }
      if (res.status === 400) {
        return { ok: false, rewardXu: 0, rewardJadeLocked: 0, quests: loadLocalUnifiedQuests(accountId, nowMs), error: 'Nhiệm vụ chưa đủ tiến độ để nhận thưởng.' };
      }
    } catch {
      // fallback local below
    }
  }

  const b = loadLocalQuestBucket(def.period, accountId, nowMs);
  if (b.claimed.includes(questId)) {
    return { ok: false, rewardXu: 0, rewardJadeLocked: 0, quests: loadLocalUnifiedQuests(accountId, nowMs), error: 'Bạn đã nhận thưởng nhiệm vụ này rồi!' };
  }
  if ((b.progress[questId] ?? 0) < def.target) {
    return { ok: false, rewardXu: 0, rewardJadeLocked: 0, quests: loadLocalUnifiedQuests(accountId, nowMs), error: 'Nhiệm vụ chưa hoàn thành.' };
  }
  b.claimed.push(questId);
  saveLocalQuestBucket(def.period, b, accountId, nowMs);
  return {
    ok: true,
    rewardXu: def.rewardXu,
    rewardJadeLocked: def.rewardJadeLocked,
    quests: loadLocalUnifiedQuests(accountId, nowMs),
  };
}

// ---------- Hệ thống Theo dõi người chơi (Follow) ----------

export interface FollowedUserEntry {
  id: string;
  name: string;
  roleVi: string;
  followedAt: string;
}

export function loadFollowedUsers(accountId?: string | null): FollowedUserEntry[] {
  try {
    const raw = localStorage.getItem(scopedWorldKey(LOCAL_FOLLOWED_KEY, accountId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as FollowedUserEntry[]) : [];
  } catch {
    return [];
  }
}

export function isUserFollowed(targetId: string, accountId?: string | null): boolean {
  return loadFollowedUsers(accountId).some((u) => u.id === targetId);
}

export function toggleFollowUser(
  entry: { id: string; name: string; roleVi: string },
  accountId?: string | null,
): { following: boolean; list: FollowedUserEntry[] } {
  const list = loadFollowedUsers(accountId);
  const idx = list.findIndex((u) => u.id === entry.id);
  let following = false;
  if (idx >= 0) {
    list.splice(idx, 1);
    following = false;
  } else {
    list.unshift({ ...entry, followedAt: new Date().toISOString() });
    following = true;
  }
  try {
    localStorage.setItem(scopedWorldKey(LOCAL_FOLLOWED_KEY, accountId), JSON.stringify(list));
  } catch {
    // ignore
  }
  return { following, list };
}
