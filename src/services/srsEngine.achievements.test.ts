import { beforeEach, describe, expect, it, vi } from 'vitest';
import 'fake-indexeddb/auto';

// Cùng mẫu mock cloudSync như srsEngine.guest.test.ts.
const guestFlag = vi.hoisted(() => ({ value: false }));
vi.mock('./cloudSync', () => ({
  isGuest: () => guestFlag.value,
  getSyncState: () => (guestFlag.value ? { kind: 'signed-out' } : { kind: 'unconfigured' }),
}));

import {
  applyAchievements,
  ensureProgress,
  getCoins,
  markAchievementsCelebrated,
  recordStudyActivity,
  setShowcaseBadges,
} from './srsEngine';
import { setCurriculaForTests } from './achievements';
import { getDb, resetDbForTests } from './db';

describe('thành tựu V3 — engine mở khoá ở recordStudyActivity', () => {
  beforeEach(async () => {
    guestFlag.value = false;
    await resetDbForTests();
    // Không có meta giáo trình trong môi trường test: metric hành
    // trình/tầng tính 0, các metric còn lại chạy bình thường.
    setCurriculaForTests({ 'co-ban': null, 'nang-cao': null, bct: null });
  });

  it('bài học đầu tiên mở đúng bộ huy hiệu khởi đầu + cộng thưởng 1 lần', async () => {
    const next = await recordStudyActivity({
      xpEarned: 50,
      skill: 'giaoTiep',
      completedLessonId: 't1-giao-tiep',
    });
    // Mở: Bước chân đầu tiên (T1) + Bao mở lời (T1) + Bao có mục tiêu (T1,
    // vì 50 XP đạt mục tiêu ngày 40 XP). Mỗi cái +10 XP/+10 Xu.
    expect(next.unlockedAchievements).toEqual(
      expect.arrayContaining(['start-first-lesson', 'start-first-dialogue', 'start-first-goal']),
    );
    expect(next.unlockedAchievements).toHaveLength(3);
    expect(next.xp).toBe(50 + 30);
    // 20 khởi điểm + 40 bài đầu + 40 thưởng mục tiêu ngày + 30 thưởng thành tựu
    expect(getCoins(next)).toBe(130);
    expect(next.dailyGoalMetCount).toBe(1);

    // Học tiếp bài khác: không mở lại, không cộng thưởng lần 2.
    const second = await recordStudyActivity({
      xpEarned: 10,
      skill: 'doc',
      completedLessonId: 't1-doc',
    });
    expect(second.unlockedAchievements).toHaveLength(3);
    expect(second.xp).toBe(90);
  });

  it('applyAchievements chạy lại trên cùng số liệu thì không mở thêm gì', async () => {
    const base = await ensureProgress();
    const forged = { ...base, totalReviews: 50 };
    const first = applyAchievements(forged, { guest: false });
    expect(first.newlyUnlocked).toEqual(expect.arrayContaining(['reviews-50', 'start-first-review']));
    const second = applyAchievements(first.progress, { guest: false });
    expect(second.newlyUnlocked).toEqual([]);
  });

  it('khách KHÔNG mở khoá, KHÔNG nhận thưởng thành tựu', async () => {
    guestFlag.value = true;
    const next = await recordStudyActivity({
      xpEarned: 50,
      skill: 'giaoTiep',
      completedLessonId: 't1-giao-tiep',
    });
    expect(next.unlockedAchievements ?? []).toEqual([]);
    expect(next.xp).toBe(0);
    expect(getCoins(next)).toBe(20);

    const applied = applyAchievements({ ...(await ensureProgress()), totalReviews: 500 }, { guest: true });
    expect(applied.newlyUnlocked).toEqual([]);
  });

  it('ghim showcase: chỉ huy hiệu đã mở, tối đa 3', async () => {
    await recordStudyActivity({ xpEarned: 50, skill: 'giaoTiep', completedLessonId: 't1-giao-tiep' });
    // streak-365 chưa mở → bị loại ở tầng xử lý.
    const pinned = await setShowcaseBadges(['start-first-lesson', 'streak-365']);
    expect(pinned.showcaseBadges).toEqual(['start-first-lesson']);

    // Mở thêm huy hiệu ôn tập rồi ghim 4 cái → chỉ giữ 3.
    const cur = await ensureProgress();
    const applied = applyAchievements({ ...cur, totalReviews: 50 }, { guest: false });
    const db = await getDb();
    await db.put('progress', applied.progress);
    const pinned4 = await setShowcaseBadges([
      'start-first-lesson',
      'start-first-dialogue',
      'start-first-goal',
      'reviews-50',
    ]);
    expect(pinned4.showcaseBadges).toHaveLength(3);
  });

  it('ăn mừng đúng 1 lần: celebrated không trùng', async () => {
    await recordStudyActivity({ xpEarned: 50, skill: 'giaoTiep', completedLessonId: 't1-giao-tiep' });
    await markAchievementsCelebrated(['start-first-lesson']);
    const again = await markAchievementsCelebrated(['start-first-lesson', 'start-first-dialogue']);
    expect(again.celebratedAchievements).toEqual(['start-first-lesson', 'start-first-dialogue']);
  });

  it('bản ghi cũ thiếu trường thành tựu được bù mặc định, không vỡ', async () => {
    const db = await getDb();
    const old = await ensureProgress();
    const stripped: Record<string, unknown> = { ...old };
    delete stripped.unlockedAchievements;
    delete stripped.celebratedAchievements;
    delete stripped.showcaseBadges;
    delete stripped.xuEarnedTotal;
    delete stripped.peakCoins;
    delete stripped.listeningCorrect;
    await db.put('progress', stripped as never);
    const migrated = await ensureProgress();
    expect(migrated.unlockedAchievements).toEqual([]);
    expect(migrated.showcaseBadges).toEqual([]);
    expect(migrated.listeningCorrect).toBe(0);
    expect(migrated.xuEarnedTotal).toBe(old.totalCoinsEarned ?? 20);
    expect(migrated.peakCoins).toBe(getCoins(old));
  });
});
