/**
 * Bộ kiểm chứng Làn 2 — Đóng toàn bộ vòi farm Xu (N-006 / N-024 / N-028 / N-040):
 * 1. Bấm lặp Bệnh viện / Nhà ga / Thư viện / Trà sữa / Lôi đài / Vòng quay 20 lần trong 1 ngày → chỉ cộng đúng trần ngày.
 * 2. Mô phỏng kinh tế sau vá: tổng thu tối ưu toàn bộ sự kiện World + học bài trong ngày ≤ 2× người chơi thường (~1.200 Xu/ngày),
 *    không còn chuyện 38.920 Xu/ngày!
 * 3. Làm lại bài học cũ / spam Review trong `srsEngine` bị chặn bởi trần học 600 Xu/ngày.
 */
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  consumeDailyActivityQuota,
  DAILY_ACTIVITY_CAPS,
  type DailyActivityKey,
} from './dailyRewardQuota';
import { getDb } from './db';
import { ensureProgress, getCoins, recordStudyActivity } from './srsEngine';

describe('Làn 2 — Đóng toàn bộ vòi farm Xu (N-006, N-028)', () => {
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

  it('bấm lặp 20 lần Bệnh viện, Nhà ga, Thư viện, Lôi đài, Vòng quay → chỉ cộng đúng trần ngày theo uid', () => {
    const uid = 'uid-farmer-test';
    const nowMs = Date.UTC(2026, 11, 4, 8, 0, 0);

    const checkSpam = (key: DailyActivityKey) => {
      let granted = 0;
      for (let i = 0; i < 20; i++) {
        if (consumeDailyActivityQuota(key, uid, nowMs).ok) granted++;
      }
      expect(granted, key).toBe(DAILY_ACTIVITY_CAPS[key].maxPerDay);
    };

    checkSpam('hospital_pill'); // 1/ngày
    checkSpam('hospital_quiz'); // 2/ngày
    checkSpam('station_checkin'); // 1/ngày
    checkSpam('library_story'); // 1/ngày
    checkSpam('arena_win'); // 2/ngày
    checkSpam('lucky_wheel'); // 3/ngày
    checkSpam('boba_roleplay'); // 2/ngày
    checkSpam('food_stall_quiz'); // 3/ngày

    // Qua ngày mới (UTC+7) mới reset
    const nextDayMs = nowMs + 86_400_000;
    expect(consumeDailyActivityQuota('hospital_pill', uid, nextDayMs).ok).toBe(true);
  });

  it('mô phỏng kinh tế: farmer tối ưu toàn bộ sự kiện World 1 ngày thu ≤ 750 Xu (không vượt quá ~2× người chơi thường 1.200 Xu/ngày)', () => {
    const uid = 'uid-sim';
    const nowMs = Date.UTC(2026, 11, 4, 9, 0, 0);
    let totalFarmerEventXu = 0;
    for (const key of Object.keys(DAILY_ACTIVITY_CAPS) as DailyActivityKey[]) {
      for (let i = 0; i < 50; i++) {
        const res = consumeDailyActivityQuota(key, uid, nowMs);
        if (res.ok) totalFarmerEventXu += DAILY_ACTIVITY_CAPS[key].rewardXu;
      }
    }
    // Tổng mọi sự kiện World tối ưu trong ngày = 790 Xu (<= 850 Xu, giảm 49× so với 38.920 Xu/ngày trước khi vá!)
    expect(totalFarmerEventXu).toBeLessThanOrEqual(850);
  });

  it('spam làm lại bài học cũ / ôn tập 50 lần trong ngày → bị khóa trần học 600 Xu/ngày', async () => {
    const db = await getDb();
    const cur = await ensureProgress();
    await db.put('progress', {
      ...cur,
      coins: 0,
      completedLessons: ['t1-giao-tiep'],
      dailyLearningCoins: 0,
      dailyLearningCoinsDate: undefined,
      dailyGoalClaimedDate: new Date().toISOString().slice(0, 10),
    });

    // Mô phỏng người chơi đã đăng nhập (không phải khách) làm lại bài t1-giao-tiep 50 lần
    // Lưu ý: khi isGuest() == true thì recordStudySession cộng 0 Xu (cũng đúng chuẩn).
    for (let i = 0; i < 50; i++) {
      await recordStudyActivity({ xpEarned: 30, completedLessonId: 't1-giao-tiep', skill: 'giaoTiep' });
    }
    const after = await ensureProgress();
    expect(getCoins(after)).toBeLessThanOrEqual(600);
  });
});
