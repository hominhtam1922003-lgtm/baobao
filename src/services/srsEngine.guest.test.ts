import { beforeEach, describe, expect, it, vi } from 'vitest';
import 'fake-indexeddb/auto';

// Điều khiển trạng thái khách qua mock cloudSync — srsEngine chỉ hỏi
// isGuest() ở tầng trung tâm nên mock đúng 1 hàm này là đủ.
const guestFlag = vi.hoisted(() => ({ value: true }));
vi.mock('./cloudSync', () => ({
  isGuest: () => guestFlag.value,
  getSyncState: () => (guestFlag.value ? { kind: 'signed-out' } : { kind: 'unconfigured' }),
}));

import {
  buyShopItem,
  ensureProgress,
  getCoins,
  recordStudyActivity,
  redeemGiftCode,
  todayIsoDate,
} from './srsEngine';
import { resetDbForTests } from './db';

describe('chặn tích lũy cho khách (chưa đăng nhập)', () => {
  beforeEach(async () => {
    guestFlag.value = true;
    await resetDbForTests();
  });

  it('recordStudyActivity: khách học vẫn ghi nhận hoàn thành nhưng XP/Xu/skillXp cộng 0', async () => {
    const next = await recordStudyActivity({
      xpEarned: 50,
      coinsEarned: 30,
      skill: 'giaoTiep',
      completedLessonId: 't1-giao-tiep',
    });
    expect(next.xp).toBe(0);
    expect(next.dailyXp).toBe(0);
    expect(getCoins(next)).toBe(20); // giữ nguyên số Xu khởi điểm, không cộng
    expect(next.totalCoinsEarned).toBe(20);
    expect(next.skillXp.giaoTiep).toBe(0);
    // …nhưng việc học vẫn được ghi nhận:
    expect(next.completedLessons).toContain('t1-giao-tiep');
    expect(next.activeDates).toContain(todayIsoDate());
    expect(next.streak).toBeGreaterThanOrEqual(1);
  });

  it('recordStudyActivity: khách không nhận thưởng Xu đạt mục tiêu ngày', async () => {
    // dailyGoal mặc định 10 phút → goalXp = 40; đưa 100 XP vẫn không có thưởng.
    const next = await recordStudyActivity({ xpEarned: 100, completedLessonId: 't2-giao-tiep' });
    expect(next.xp).toBe(0);
    expect(getCoins(next)).toBe(20);
    expect(next.dailyGoalClaimedDate).toBeUndefined();
  });

  it('redeemGiftCode: khách bị chặn thân thiện và mã KHÔNG bị đốt — đăng nhập xong dùng lại được', async () => {
    const blocked = await redeemGiftCode('daybyday');
    expect(blocked.ok).toBe(false);
    expect(blocked.error).toContain('Đăng nhập');
    expect(getCoins(blocked.progress)).toBe(20);
    expect(blocked.progress.redeemedCodes ?? []).not.toContain('daybyday');

    guestFlag.value = false;
    const ok = await redeemGiftCode('daybyday');
    expect(ok.ok).toBe(true);
    expect(ok.amount).toBe(500);
    expect(getCoins(ok.progress)).toBe(520);
  });

  it('buyShopItem: khách bị chặn ở tầng xử lý dù ví đủ tiền', async () => {
    guestFlag.value = false;
    await redeemGiftCode('learnforever'); // ví: 20 + 1000 = 1020 Xu
    guestFlag.value = true;

    const res = await buyShopItem('rattan-slippers');
    expect(res.ok).toBe(false);
    expect(res.error).toContain('đăng nhập');
    expect(getCoins(res.progress)).toBe(1020);
    expect(res.progress.ownedItems ?? []).not.toContain('rattan-slippers');
  });

  it('đã đăng nhập: cộng XP/Xu và mua sắm như bình thường (đối chứng)', async () => {
    guestFlag.value = false;
    const next = await recordStudyActivity({
      xpEarned: 50,
      coinsEarned: 30,
      skill: 'nghe',
      completedLessonId: 't1-nghe',
    });
    // 50 XP bài + 20 XP thưởng thành tựu V3 (mở 2 huy hiệu T1: Bước chân
    // đầu tiên + Bao có mục tiêu — mỗi cái +10 XP).
    expect(next.xp).toBe(70);
    // 20 khởi điểm + 30 Xu bài + 40 thưởng đạt mục tiêu ngày (50 XP ≥ 40)
    // + 20 Xu thưởng 2 huy hiệu T1 = 110.
    expect(getCoins(next)).toBe(110);
    expect(next.skillXp.nghe).toBe(50);

    const buy = await buyShopItem('rattan-slippers');
    expect(buy.ok).toBe(true);
    expect(buy.progress.ownedItems ?? []).toContain('rattan-slippers');
  });

  it('ensureProgress mặc định không đổi cho khách (ví khởi điểm 20 Xu giữ nguyên)', async () => {
    const p = await ensureProgress();
    expect(p.xp).toBe(0);
    expect(getCoins(p)).toBe(20);
  });
});
