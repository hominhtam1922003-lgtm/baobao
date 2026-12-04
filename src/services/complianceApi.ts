/**
 * Làn 4 (N-007 / N-043 — Nghị định 147/2024/NĐ-CP & Nghị định 13/2023 Điều 20):
 * - Khai báo Họ tên · Ngày sinh · SĐT di động Việt Nam · Phụ huynh/Người giám hộ (< 16 tuổi)
 * - Phân loại độ tuổi: dưới 16 (`under16`) · 16–dưới 18 (`age16to17`) · từ 18 (`adult18`)
 * - Đếm giờ chơi Yubao World phía server theo ngày Việt Nam (UTC+7):
 *   dưới 18 tuổi tối đa 60 phút/ngày trong World (phần Học không giới hạn);
 *   từ 18 tuổi không giới hạn cứng (chỉ khuyến cáo 180 phút + nhắc 3 giờ/1 giờ).
 */
import { scopedWorldKey } from './accountSlots';
import { getVnDateKey } from './dailyRewardQuota';
import { TURNSTILE_VERIFY_ENDPOINT } from './firebaseConfig';

const WORKER_BASE = TURNSTILE_VERIFY_ENDPOINT.replace(/\/verify-turnstile\/?$/, '');
const COMPLIANCE_PROFILE_KEY = 'yubao-world2d-compliance-profile-v1';
const COMPLIANCE_UNDER18_PLAY_KEY = 'yubao-world2d-under18-play-v1';

export const UNDER_18_WORLD_LIMIT_SECONDS = 60 * 60; // 60 phút/ngày theo NĐ 147/2024

export type AgeTier = 'under16' | 'age16to17' | 'adult18';

export interface ComplianceProfileInput {
  fullName: string;
  dobYmd: string; // YYYY-MM-DD
  phoneVn: string;
  guardianName?: string;
  guardianPhone?: string;
  guardianConsent?: boolean;
  childConsent?: boolean;
}

export interface ComplianceProfileRecord extends ComplianceProfileInput {
  ageYears: number;
  ageTier: AgeTier;
  updatedAt: string;
}

export function isValidVnMobilePhone(raw: string): boolean {
  const clean = raw.replace(/[\s.-]/g, '').replace(/^\+84/, '0').replace(/^84/, '0');
  return /^0(3|5|7|8|9)\d{8}$/.test(clean);
}

export function normalizeVnMobilePhone(raw: string): string {
  return raw.replace(/[\s.-]/g, '').replace(/^\+84/, '0').replace(/^84/, '0');
}

export function computeAgeFromDob(dobYmd: string, nowMs = Date.now()): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dobYmd.trim());
  if (!m) return null;
  const by = Number(m[1]);
  const bm = Number(m[2]);
  const bd = Number(m[3]);
  if (bm < 1 || bm > 12 || bd < 1 || bd > 31 || by < 1900) return null;
  const vn = new Date(nowMs + 7 * 3600_000);
  const ny = vn.getUTCFullYear();
  const nm = vn.getUTCMonth() + 1;
  const nd = vn.getUTCDate();
  let age = ny - by;
  if (nm < bm || (nm === bm && nd < bd)) age -= 1;
  if (age < 0 || age > 125) return null;
  return age;
}

export function classifyAgeTier(dobYmd: string, nowMs = Date.now()): { ageYears: number; ageTier: AgeTier } | null {
  const ageYears = computeAgeFromDob(dobYmd, nowMs);
  if (ageYears === null) return null;
  const ageTier: AgeTier = ageYears < 16 ? 'under16' : ageYears < 18 ? 'age16to17' : 'adult18';
  return { ageYears, ageTier };
}

export function ageTierLabelVi(tier: AgeTier): string {
  if (tier === 'under16') return 'Dưới 16 tuổi (Giám hộ phụ huynh · Tối đa 60 phút/ngày trong World)';
  if (tier === 'age16to17') return '16–17 tuổi (Tối đa 60 phút/ngày trong World)';
  return 'Từ 18 tuổi trở lên';
}

export function validateComplianceRegistration(
  input: ComplianceProfileInput,
  nowMs = Date.now(),
): { ok: true; record: ComplianceProfileRecord } | { ok: false; errorVi: string } {
  const fullName = input.fullName.trim();
  if (fullName.length < 2) {
    return { ok: false, errorVi: 'Vui lòng nhập đầy đủ Họ và tên (tối thiểu 2 ký tự).' };
  }
  const cls = classifyAgeTier(input.dobYmd, nowMs);
  if (!cls) {
    return { ok: false, errorVi: 'Ngày sinh không hợp lệ (định dạng YYYY-MM-DD).' };
  }
  const phoneNorm = normalizeVnMobilePhone(input.phoneVn);
  if (!isValidVnMobilePhone(phoneNorm)) {
    return { ok: false, errorVi: 'Vui lòng nhập số điện thoại di động Việt Nam hợp lệ (10 số, đầu 03/05/07/08/09).' };
  }
  if (cls.ageTier === 'under16') {
    const gName = (input.guardianName ?? '').trim();
    const gPhone = normalizeVnMobilePhone(input.guardianPhone ?? '');
    if (gName.length < 2) {
      return { ok: false, errorVi: 'Người chơi dưới 16 tuổi cần nhập Họ tên cha mẹ / người giám hộ.' };
    }
    if (!isValidVnMobilePhone(gPhone)) {
      return { ok: false, errorVi: 'Vui lòng nhập SĐT di động Việt Nam hợp lệ của cha mẹ / người giám hộ.' };
    }
    if (!input.guardianConsent) {
      return { ok: false, errorVi: 'Cần xác nhận sự đồng ý của cha mẹ / người giám hộ (NĐ 147/2024 & NĐ 13/2023).' };
    }
    if (cls.ageYears >= 7 && !input.childConsent) {
      return { ok: false, errorVi: 'Trẻ từ đủ 7 tuổi trở lên cần xác nhận đồng ý của cả trẻ lẫn cha mẹ/người giám hộ (NĐ 13 Điều 20).' };
    }
  }
  return {
    ok: true,
    record: {
      fullName,
      dobYmd: input.dobYmd.trim(),
      phoneVn: phoneNorm,
      guardianName: input.guardianName?.trim() || undefined,
      guardianPhone: input.guardianPhone ? normalizeVnMobilePhone(input.guardianPhone) : undefined,
      guardianConsent: Boolean(input.guardianConsent),
      childConsent: Boolean(input.childConsent),
      ageYears: cls.ageYears,
      ageTier: cls.ageTier,
      updatedAt: new Date(nowMs).toISOString(),
    },
  };
}

export function loadLocalComplianceProfile(accountId?: string | null): ComplianceProfileRecord | null {
  try {
    const raw = localStorage.getItem(scopedWorldKey(COMPLIANCE_PROFILE_KEY, accountId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ComplianceProfileRecord;
    if (!parsed || !parsed.dobYmd || !parsed.ageTier) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveLocalComplianceProfile(record: ComplianceProfileRecord, accountId?: string | null): void {
  try {
    localStorage.setItem(scopedWorldKey(COMPLIANCE_PROFILE_KEY, accountId), JSON.stringify(record));
  } catch {
    // ignore
  }
}

export function recordLocalUnder18WorldSeconds(deltaSec: number, accountId?: string | null, nowMs = Date.now()): number {
  const ymd = getVnDateKey(nowMs);
  const key = scopedWorldKey(`${COMPLIANCE_UNDER18_PLAY_KEY}:${ymd}`, accountId);
  let cur = 0;
  try {
    cur = Math.max(0, Math.floor(Number(localStorage.getItem(key) || 0)));
  } catch {
    cur = 0;
  }
  const next = cur + Math.max(0, Math.floor(deltaSec));
  try {
    localStorage.setItem(key, String(next));
  } catch {
    // ignore
  }
  return next;
}

export async function saveComplianceProfileToServer(
  idToken: string | null,
  input: ComplianceProfileInput,
): Promise<{ ok: boolean; profile?: ComplianceProfileRecord; error?: string }> {
  if (!idToken || typeof fetch === 'undefined' || !WORKER_BASE) {
    return { ok: false, error: 'offline' };
  }
  try {
    const res = await fetch(`${WORKER_BASE}/compliance/profile`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(input),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      profile?: ComplianceProfileRecord;
      error?: string;
    };
    return { ok: Boolean(res.ok && data.ok), profile: data.profile, error: data.error };
  } catch {
    return { ok: false, error: 'network-error' };
  }
}

export interface PlaytimeHeartbeatResult {
  ok: boolean;
  ageTier: AgeTier;
  usedSeconds: number;
  limitSeconds: number | null;
  remainingSeconds: number | null;
  blocked: boolean;
  ymd: string;
}

export async function sendWorldPlaytimeHeartbeat(
  idToken: string | null,
  deltaSeconds: number,
  accountId?: string | null,
  nowMs = Date.now(),
): Promise<PlaytimeHeartbeatResult> {
  const localProfile = loadLocalComplianceProfile(accountId);
  const localTier: AgeTier = localProfile?.ageTier ?? 'adult18';
  const ymd = getVnDateKey(nowMs);

  if (idToken && typeof fetch !== 'undefined' && WORKER_BASE) {
    try {
      const res = await fetch(`${WORKER_BASE}/compliance/heartbeat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ deltaSeconds: Math.max(1, Math.min(120, Math.round(deltaSeconds))) }),
      });
      if (res.ok) {
        const data = (await res.json()) as PlaytimeHeartbeatResult;
        if (data && data.ok) return data;
      }
    } catch {
      // Fall back to local counter below
    }
  }

  const used = recordLocalUnder18WorldSeconds(deltaSeconds, accountId, nowMs);
  const isUnder18 = localTier === 'under16' || localTier === 'age16to17';
  const limitSeconds = isUnder18 ? UNDER_18_WORLD_LIMIT_SECONDS : null;
  const remainingSeconds = limitSeconds !== null ? Math.max(0, limitSeconds - used) : null;
  return {
    ok: true,
    ageTier: localTier,
    usedSeconds: used,
    limitSeconds,
    remainingSeconds,
    blocked: limitSeconds !== null && used >= limitSeconds,
    ymd,
  };
}
