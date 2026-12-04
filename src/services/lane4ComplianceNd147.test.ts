/**
 * Bộ kiểm chứng Làn 4 — Pháp lý tuổi (Nghị định 147/2024 & NĐ 13/2023 Điều 20):
 * 1. Phân loại độ tuổi chuẩn từ ngày sinh (dưới 16 · 16–17 · từ 18) theo giờ VN.
 * 2. Bắt buộc cha mẹ/người giám hộ + đồng ý kép cho trẻ 7–15 tuổi; SĐT di động VN hợp lệ.
 * 3. Đếm giờ chơi World dưới 18 tuổi dừng đúng 60 phút/ngày (3.600s), qua ngày VN mới chơi tiếp được;
 *    người từ 18 tuổi không bị khóa cứng ở 60 phút.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  classifyAgeTier,
  isValidVnMobilePhone,
  saveLocalComplianceProfile,
  sendWorldPlaytimeHeartbeat,
  UNDER_18_WORLD_LIMIT_SECONDS,
  validateComplianceRegistration,
} from './complianceApi';

describe('Làn 4 — Cơ chế tuổi Nghị định 147/2024 & NĐ 13 Điều 20', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, String(v));
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => store.clear(),
      key: (i: number) => Array.from(store.keys())[i] ?? null,
      get length() {
        return store.size;
      },
    });
  });

  const NOW_2026_12_04 = Date.UTC(2026, 11, 4, 8, 0, 0);

  it('phân loại đúng 3 nhóm tuổi (<16 · 16–17 · 18+) và kiểm SĐT di động VN', () => {
    expect(classifyAgeTier('2014-05-10', NOW_2026_12_04)?.ageTier).toBe('under16');
    expect(classifyAgeTier('2010-01-10', NOW_2026_12_04)?.ageTier).toBe('age16to17');
    expect(classifyAgeTier('2005-06-15', NOW_2026_12_04)?.ageTier).toBe('adult18');
    expect(isValidVnMobilePhone('0912345678')).toBe(true);
    expect(isValidVnMobilePhone('+84987654321')).toBe(true);
    expect(isValidVnMobilePhone('12345')).toBe(false);
  });

  it('trẻ 7–15 tuổi bắt buộc có cha mẹ/người giám hộ + đồng ý kép (cả phụ huynh lẫn trẻ — NĐ 13 Điều 20)', () => {
    const missingGuardian = validateComplianceRegistration(
      { fullName: 'Nguyễn Minh An', dobYmd: '2015-03-01', phoneVn: '0912345678' },
      NOW_2026_12_04,
    );
    expect(missingGuardian.ok).toBe(false);

    const missingChildConsent = validateComplianceRegistration(
      {
        fullName: 'Nguyễn Minh An',
        dobYmd: '2015-03-01',
        phoneVn: '0912345678',
        guardianName: 'Nguyễn Văn Bình',
        guardianPhone: '0987654321',
        guardianConsent: true,
        childConsent: false,
      },
      NOW_2026_12_04,
    );
    expect(missingChildConsent.ok).toBe(false);

    const validUnder16 = validateComplianceRegistration(
      {
        fullName: 'Nguyễn Minh An',
        dobYmd: '2015-03-01',
        phoneVn: '0912345678',
        guardianName: 'Nguyễn Văn Bình',
        guardianPhone: '0987654321',
        guardianConsent: true,
        childConsent: true,
      },
      NOW_2026_12_04,
    );
    expect(validUnder16.ok).toBe(true);
    if (validUnder16.ok) expect(validUnder16.record.ageTier).toBe('under16');
  });

  it('dưới 18 tuổi chơi đủ 60 phút trong ngày → bị dừng World; qua ngày mới (giờ VN) chơi tiếp được; từ 18 tuổi không bị dừng 60p', async () => {
    const reg = validateComplianceRegistration(
      { fullName: 'Trần Gia Bảo', dobYmd: '2010-02-01', phoneVn: '0912345678' },
      NOW_2026_12_04,
    );
    expect(reg.ok).toBe(true);
    if (reg.ok) saveLocalComplianceProfile(reg.record, 'uid-teen');

    // Chơi 59 phút (3540s) → chưa bị dừng
    const at59 = await sendWorldPlaytimeHeartbeat(null, 3540, 'uid-teen', NOW_2026_12_04);
    expect(at59.blocked).toBe(false);
    expect(at59.limitSeconds).toBe(UNDER_18_WORLD_LIMIT_SECONDS);

    // Chơi thêm 60s → đủ 60 phút (3600s) → DỪNG WORLD!
    const at60 = await sendWorldPlaytimeHeartbeat(null, 60, 'uid-teen', NOW_2026_12_04 + 60_000);
    expect(at60.blocked).toBe(true);
    expect(at60.remainingSeconds).toBe(0);

    // Qua ngày hôm sau (giờ VN) → chơi tiếp được
    const nextDay = await sendWorldPlaytimeHeartbeat(null, 60, 'uid-teen', NOW_2026_12_04 + 86_400_000);
    expect(nextDay.blocked).toBe(false);

    // Người từ 18 tuổi chơi 65 phút → KHÔNG bị dừng cứng
    const adultReg = validateComplianceRegistration(
      { fullName: 'Lê Hoàng Nam', dobYmd: '2000-01-01', phoneVn: '0912345678' },
      NOW_2026_12_04,
    );
    if (adultReg.ok) saveLocalComplianceProfile(adultReg.record, 'uid-adult');
    const adult65 = await sendWorldPlaytimeHeartbeat(null, 3900, 'uid-adult', NOW_2026_12_04);
    expect(adult65.blocked).toBe(false);
    expect(adult65.limitSeconds).toBeNull();
  });
});
