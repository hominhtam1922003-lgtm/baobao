import { describe, expect, it, beforeEach } from 'vitest';
import 'fake-indexeddb/auto';
import { resetDbForTests, getDb } from './db';
import {
  GUEST_OWNER,
  clearLiveState,
  hasSlot,
  loadSlot,
  planSignIn,
  saveSlot,
} from './accountSlots';
import { exportBackupJson } from './progressBackup';

async function seedProgress(xp: number): Promise<void> {
  const db = await getDb();
  await db.put('progress', {
    id: 'main',
    xp,
    streak: 1,
    bestStreak: 1,
    freezesLeft: 2,
    activeDates: ['2026-11-30'],
    completedLessons: [],
    lessonProgress: {},
    storyBookmarks: {},
    unlockedAccessories: [],
    equippedAccessory: 'none',
    badges: [],
    skillXp: { giaoTiep: xp, doc: 0, nghe: 0, viet: 0 },
    updatedAt: '2026-11-30T00:00:00.000Z',
  });
}

async function liveXp(): Promise<number> {
  const db = await getDb();
  const rec = await db.get('progress', 'main');
  return rec?.xp ?? -1;
}

describe('planSignIn', () => {
  it('keeps data when the same account signs back in', () => {
    expect(planSignIn('uid-a', 'uid-a', false, false)).toBe('keep');
    expect(planSignIn('uid-a', 'uid-a', true, true)).toBe('keep');
  });

  it('loads the account slot when it exists on this device', () => {
    expect(planSignIn('guest', 'uid-a', true, false)).toBe('load-slot');
    expect(planSignIn('uid-b', 'uid-a', true, true)).toBe('load-slot');
  });

  it('loads from cloud when no slot but cloud data exists', () => {
    expect(planSignIn('guest', 'uid-a', false, true)).toBe('load-cloud');
    expect(planSignIn('uid-b', 'uid-a', false, true)).toBe('load-cloud');
  });

  it('Làn 3.1 (N-005): KHÔNG thừa kế dữ liệu khách khi đăng nhập tài khoản mới (guest -> account = fresh)', () => {
    expect(planSignIn('guest', 'uid-a', false, false)).toBe('fresh');
  });

  it('starts fresh when switching between two accounts with nothing saved', () => {
    expect(planSignIn('uid-b', 'uid-a', false, false)).toBe('fresh');
  });
});

describe('account slots isolation', () => {
  beforeEach(async () => {
    await resetDbForTests();
  });

  it('keeps two owners fully separate through save/load swaps', async () => {
    // Guest studies up to 100 XP, gets stashed away
    await seedProgress(100);
    await saveSlot(GUEST_OWNER);
    expect(await hasSlot(GUEST_OWNER)).toBe(true);

    // Account A starts fresh and reaches 900 XP, stashed too
    await clearLiveState();
    expect(await liveXp()).toBe(-1);
    await seedProgress(900);
    await saveSlot('uid-a');

    // Back to guest: exactly the guest data, not A data
    await clearLiveState();
    expect(await loadSlot(GUEST_OWNER)).toBe(true);
    expect(await liveXp()).toBe(100);

    // Back to A: exactly A data
    expect(await loadSlot('uid-a')).toBe(true);
    expect(await liveXp()).toBe(900);
  });

  it('loadSlot returns false for an owner without a slot', async () => {
    expect(await loadSlot('uid-never')).toBe(false);
    expect(await hasSlot('uid-never')).toBe(false);
  });

  it('exported backup never contains slot records', async () => {
    await seedProgress(50);
    await saveSlot('uid-a');
    const json = await exportBackupJson();
    const parsed = JSON.parse(json) as { stores: Record<string, unknown[]> };
    expect(Object.keys(parsed.stores).sort()).toEqual(['cards', 'progress', 'reviewLog', 'settings']);
  });
});
