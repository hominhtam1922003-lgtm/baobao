import { beforeEach, describe, expect, it, vi } from 'vitest';
import 'fake-indexeddb/auto';

// Mock cloudSync như bản test khách: chỉ cần isGuest/getSyncState.
const guestFlag = vi.hoisted(() => ({ value: false }));
vi.mock('./cloudSync', () => ({
  isGuest: () => guestFlag.value,
  getSyncState: () => (guestFlag.value ? { kind: 'signed-out' } : { kind: 'unconfigured' }),
}));

import { ensureProgress, getCoins, passLessons } from './srsEngine';
import { resetDbForTests } from './db';

describe('passLessons (nút Pass khôi phục tiến độ)', () => {
  beforeEach(async () => {
    guestFlag.value = false;
    await resetDbForTests();
  });

  it('đánh dấu đủ bài đã hoàn thành, KHÔNG cộng XP/Xu', async () => {
    const before = await ensureProgress();
    const next = await passLessons(['t1-a', 't1-b', 't2-a']);
    expect(next.completedLessons).toEqual(expect.arrayContaining(['t1-a', 't1-b', 't2-a']));
    expect(next.xp).toBe(before.xp);
    expect(getCoins(next)).toBe(getCoins(before));
    expect(next.totalCoinsEarned).toBe(before.totalCoinsEarned);
    expect(next.lessonProgress['t1-a']).toBe(1);
  });

  it('bỏ qua bài đã hoàn thành, không nhân đôi', async () => {
    await passLessons(['t1-a']);
    const next = await passLessons(['t1-a', 't1-b']);
    expect(next.completedLessons.filter((id) => id === 't1-a')).toHaveLength(1);
    expect(next.completedLessons).toHaveLength(2);
  });
});
