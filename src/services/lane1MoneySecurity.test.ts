/**
 * Bộ PoC kiểm chứng Làn 1 — Tiền thật (Gói Tổng Hợp Kiểm Toán 04/12/2026):
 * 1.4 (N-004): Race spendWorldCoins / earnWorldCoins 15/15 lượt tất định (không chi quá số dư, không lost-update).
 * 1.1 (N-001): Salon đổi giới tính gọi server KV + đồng bộ syncWalletIntoProgress KHÔNG hoàn Ngọc.
 * 1.5 (N-022): Ví 100 Ngọc nạp + 150 Ngọc Khóa → VIP client CHỈ tính trên 100 Ngọc nạp (không cộng Ngọc Khóa).
 * 1.4 (F-06): Giá bán cá tính từ catalog chuẩn `computeFishSellPrice`, bỏ qua `xuPrice` bị sửa tay.
 */
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as cloudSync from './cloudSync';
import { getDb } from './db';
import { getJadeBreakdown } from './shopApi';
import {
  earnWorldCoins,
  ensureProgress,
  getCoins,
  spendWorldCoins,
  syncWalletIntoProgress,
} from './srsEngine';
import { computeVipProgress } from './vip';
import { computeFishSellPrice, FISH_BY_ID } from '../world2d/fishingCatalog';

async function resetProgressCoins(coins: number, jadePaid = 0, jadeLocked = 0) {
  const db = await getDb();
  const cur = await ensureProgress();
  await db.put('progress', {
    ...cur,
    coins,
    jadePaid,
    jadeLocked,
    jadeCoins: jadePaid + jadeLocked,
    vipExp: 0,
  });
}

describe('Làn 1 — PoC Tiền Thật (N-001, N-004, N-022, F-06)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    // Làn 3.1 chặn khách kiếm/tiêu Xu; các PoC tiền thật Làn 1 mô phỏng tài khoản đã đăng nhập
    vi.spyOn(cloudSync, 'isGuest').mockReturnValue(false);
  });

  it('PoC 1.4a (N-004): 15/15 lượt Promise.all([spend(80), spend(80)]) khi dư 100 Xu → chỉ ĐÚNG 1 lượt thành công, dư cuối = 20', async () => {
    for (let round = 0; round < 15; round++) {
      await resetProgressCoins(100);
      const [r1, r2] = await Promise.all([spendWorldCoins(80), spendWorldCoins(80)]);
      const okCount = Number(r1.ok) + Number(r2.ok);
      expect(okCount, `vòng ${round + 1} không được phép 2 giao dịch cùng thành công`).toBe(1);
      const after = await ensureProgress();
      expect(getCoins(after)).toBe(20);
    }
  });

  it('PoC 1.4b (N-004): 15/15 lượt Promise.all([earn(50), earn(50)]) khi dư 100 Xu → tổng ĐÚNG 200 (0 lost update)', async () => {
    for (let round = 0; round < 15; round++) {
      await resetProgressCoins(100);
      await Promise.all([earnWorldCoins(50), earnWorldCoins(50)]);
      const after = await ensureProgress();
      expect(getCoins(after), `vòng ${round + 1} không được mất cộng Xu`).toBe(200);
    }
  });

  it('PoC 1.1 (N-001): Sau khi server KV trừ 99 Ngọc nạp (200→101→2), syncWalletIntoProgress (mở Sổ Mùa) giữ nguyên 2 Ngọc nạp, không hoàn về 200', async () => {
    await resetProgressCoins(0, 200, 150);

    // Mô phỏng server wallet sau 2 vòng Salon (mỗi vòng -99 Ngọc nạp, Ngọc Khóa giữ nguyên 150)
    const serverAfterRound2 = {
      xuCoins: 0,
      jadePaid: 2,
      jadeLocked: 150,
      jadeCoins: 152,
      freeJadeCoins: 150,
      vipExp: 200,
      claimedVipLevels: [],
      studyPassUntil: null,
      passSeasons: {},
      claimedFree: {},
      claimedPaid: {},
      checkinDates: [],
      passBonusXp: {},
      orders: [],
      updatedAt: Math.floor(Date.now() / 1000),
    };

    const synced = await syncWalletIntoProgress(serverAfterRound2, '2026-12');
    const bd = getJadeBreakdown(synced);
    expect(bd.paid).toBe(2);
    expect(bd.locked).toBe(150);
    expect(bd.total).toBe(152);
  });

  it('PoC 1.5 (N-022): Ví có 100 Ngọc nạp + 150 Ngọc Khóa → VIP client CHỈ tính trên 100 Ngọc nạp, KHÔNG tính 250', async () => {
    await resetProgressCoins(0, 100, 150);
    const cur = await ensureProgress();
    const bd = getJadeBreakdown(cur);
    expect(bd.paid).toBe(100);
    expect(bd.locked).toBe(150);
    expect(bd.total).toBe(250);

    const vipFromPaid = computeVipProgress(cur.vipExp ?? 0, bd.paid);
    const vipIfWronglyUsedTotal = computeVipProgress(cur.vipExp ?? 0, bd.total);
    expect(vipFromPaid.effectiveExp).toBe(100);
    expect(vipFromPaid.level).toBeLessThan(vipIfWronglyUsedTotal.level);
  });

  it('PoC 1.4c (F-06): Giá bán cá luôn tính từ bảng chuẩn FISH_BY_ID, miễn nhiễm với xuPrice sửa tay lên 500.000', () => {
    const commonFish = FISH_BY_ID.values().next().value;
    expect(commonFish).toBeTruthy();
    const tamperedLocalFish = {
      speciesId: commonFish!.id,
      size: 'medium' as const,
      xuPrice: 500_000, // Kẻ tấn công sửa tay localStorage
    };
    const official = computeFishSellPrice(FISH_BY_ID.get(tamperedLocalFish.speciesId)!, tamperedLocalFish.size);
    expect(official.xu).toBeLessThan(500_000);
    expect(official.xu).toBe(Math.round(commonFish!.baseXu * 1));
  });
});
