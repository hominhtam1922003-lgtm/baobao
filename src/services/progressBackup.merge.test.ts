import { describe, expect, it } from 'vitest';
import { mergeBackupJson } from './progressBackup';

function payload(progress: Record<string, unknown>, extra: Record<string, unknown> = {}): string {
  return JSON.stringify({
    version: 1,
    exportedAt: '2026-12-01T00:00:00.000Z',
    stores: {
      cards: [],
      reviewLog: [],
      progress: [
        {
          id: 'main',
          xp: 0,
          streak: 0,
          bestStreak: 0,
          freezesLeft: 0,
          skillXp: { giaoTiep: 0, doc: 0, nghe: 0, viet: 0 },
          completedLessons: [],
          lessonProgress: {},
          storyBookmarks: {},
          unlockedAccessories: [],
          equippedAccessory: 'none',
          badges: [],
          activeDates: [],
          updatedAt: '2026-12-01T00:00:00.000Z',
          ...progress,
        },
      ],
      settings: [{ id: 'user' }],
      ...extra,
    },
  });
}

function mergedProgress(local: string, cloud: string): Record<string, unknown> {
  const out = JSON.parse(mergeBackupJson(local, cloud)) as {
    stores: { progress: Record<string, unknown>[] };
  };
  return out.stores.progress[0];
}

describe('mergeBackupJson — gộp đồng bộ không mất tiến độ', () => {
  it('ca gốc lỗi 01/12: Pass ngày 2 (0 XP) ở máy, mây cũ chỉ có ngày 1 → giữ cả hai', () => {
    const local = payload({
      xp: 100,
      completedLessons: ['t1-giao-tiep', 't2-giao-tiep', 't2-doc'],
      updatedAt: '2026-12-01T14:00:00.000Z',
    });
    const cloud = payload({
      xp: 100, // hoà XP — cơ chế cũ sẽ đè mây và mất t2
      completedLessons: ['t1-giao-tiep'],
      updatedAt: '2026-12-01T13:00:00.000Z',
    });
    const p = mergedProgress(local, cloud);
    expect(p.completedLessons).toEqual(
      expect.arrayContaining(['t1-giao-tiep', 't2-giao-tiep', 't2-doc']),
    );
  });

  it('mây có bài máy chưa có → hợp nhất hai chiều', () => {
    const p = mergedProgress(
      payload({ completedLessons: ['a'] }),
      payload({ completedLessons: ['b'] }),
    );
    expect(p.completedLessons).toEqual(expect.arrayContaining(['a', 'b']));
  });

  it('số liệu đơn điệu lấy max: xp, xu, skillXp, lessonProgress', () => {
    const p = mergedProgress(
      payload({ xp: 50, coins: 900, skillXp: { giaoTiep: 5, doc: 1, nghe: 0, viet: 0 }, lessonProgress: { l1: 40 } }),
      payload({ xp: 80, coins: 300, skillXp: { giaoTiep: 2, doc: 9, nghe: 0, viet: 0 }, lessonProgress: { l1: 75, l2: 10 } }),
    );
    expect(p.xp).toBe(80);
    expect(p.coins).toBe(900);
    expect(p.skillXp).toEqual({ giaoTiep: 5, doc: 9, nghe: 0, viet: 0 });
    expect(p.lessonProgress).toEqual({ l1: 75, l2: 10 });
  });

  it('mã quà đã dùng + đồ đã sở hữu: hợp nhất, không dùng lại được mã', () => {
    const p = mergedProgress(
      payload({ redeemedCodes: ['ADMINTEST'], ownedItems: ['crown'] }),
      payload({ redeemedCodes: [], ownedItems: ['boba-tea'] }),
    );
    expect(p.redeemedCodes).toEqual(expect.arrayContaining(['ADMINTEST']));
    expect(p.ownedItems).toEqual(expect.arrayContaining(['crown', 'boba-tea']));
  });

  it('thẻ ôn: hợp theo key, bản updatedAt mới hơn thắng; nhật ký ôn giữ đủ lượt', () => {
    const cardOld = { key: 'k1', updatedAt: '2026-12-01T01:00:00.000Z', card: { reps: 1 } };
    const cardNew = { key: 'k1', updatedAt: '2026-12-01T02:00:00.000Z', card: { reps: 3 } };
    const log1 = { key: 'k1', facet: 'doc', rating: 'good', state: 1, reviewedAt: '2026-12-01T01:00:00.000Z', elapsedMs: 100 };
    const log2 = { key: 'k1', facet: 'doc', rating: 'easy', state: 2, reviewedAt: '2026-12-01T02:00:00.000Z', elapsedMs: 90 };
    const out = JSON.parse(
      mergeBackupJson(
        payload({}, { cards: [cardOld], reviewLog: [log1] }),
        payload({}, { cards: [cardNew], reviewLog: [log2] }),
      ),
    ) as { stores: { cards: { card: { reps: number } }[]; reviewLog: unknown[] } };
    expect(out.stores.cards).toHaveLength(1);
    expect(out.stores.cards[0].card.reps).toBe(3);
    expect(out.stores.reviewLog).toHaveLength(2);
  });

  it('JSON hỏng một phía → trả phía còn nguyên', () => {
    const good = payload({ xp: 7 });
    expect(mergeBackupJson(good, '{hỏng')).toBe(good);
    expect(mergeBackupJson('{hỏng', good)).toBe(good);
  });

  it('gộp đầy đủ Sổ Mùa & VIP hai chiều không làm mất trạng thái Pass/VIP', () => {
    const devA = payload({
      vipExp: 149,
      vipClaimedLevels: [1, 2],
      studyPassUntil: '2027-01-15T00:00:00.000Z',
      passSeasonId: '2026-12',
      passXp: 320,
      passClaimedFree: [1, 2],
      passClaimedPaid: [1],
      passCheckinDates: ['2026-12-01'],
      updatedAt: '2026-12-01T10:00:00.000Z',
    });
    const devB = payload({
      vipExp: 59,
      vipClaimedLevels: [2, 3],
      studyPassUntil: '2026-12-20T00:00:00.000Z',
      passSeasonId: '2026-12',
      passXp: 480,
      passClaimedFree: [2, 3],
      passClaimedPaid: [2],
      passCheckinDates: ['2026-12-02'],
      updatedAt: '2026-12-02T09:00:00.000Z', // mới hơn devA nhưng chưa có VIP/Pass mới
    });
    const p = mergedProgress(devA, devB);
    expect(p.vipExp).toBe(149);
    expect(p.vipClaimedLevels).toEqual([1, 2, 3]);
    expect(p.studyPassUntil).toBe('2027-01-15T00:00:00.000Z');
    expect(p.passSeasonId).toBe('2026-12');
    expect(p.passXp).toBe(480);
    expect(p.passClaimedFree).toEqual([1, 2, 3]);
    expect(p.passClaimedPaid).toEqual([1, 2]);
    expect(p.passCheckinDates).toEqual(expect.arrayContaining(['2026-12-01', '2026-12-02']));
  });

  it('bỏ qua các khoá prototype pollution (__proto__, constructor, prototype) khi gộp record', () => {
    const poisoned = '{"version":1,"exportedAt":"2026-12-01T00:00:00.000Z","stores":{"cards":[],"reviewLog":[],"progress":[{"id":"main","xp":10,"streak":1,"bestStreak":1,"freezesLeft":0,"skillXp":{"giaoTiep":1,"doc":0,"nghe":0,"viet":0},"completedLessons":[],"lessonProgress":{"__proto__":999,"constructor":888,"prototype":777,"t1":1},"storyBookmarks":{},"unlockedAccessories":[],"equippedAccessory":"none","badges":[],"activeDates":[],"updatedAt":"2026-12-01T00:00:00.000Z"}],"settings":[{"id":"user"}]}}';
    const p = mergedProgress(poisoned, payload({ xp: 5 }));
    const lp = p.lessonProgress as Record<string, number>;
    expect(lp.t1).toBe(1);
    expect(Object.prototype.hasOwnProperty.call(lp, '__proto__')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(lp, 'constructor')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(lp, 'prototype')).toBe(false);
  });

  it('chống nhân bản Xu Tre và lá chắn đóng băng khi tiêu ở máy A rồi gộp với máy B cũ', () => {
    const devA = payload({
      coins: 100,
      xuEarnedTotal: 1000,
      totalCoinsEarned: 1000,
      xuSpentTotal: 900,
      ownedItems: ['tang-suit'],
      freezesLeft: 1,
      frozenDates: ['2026-12-01'],
      updatedAt: '2026-12-02T10:00:00.000Z',
    });
    const devB = payload({
      coins: 1000,
      xuEarnedTotal: 1000,
      totalCoinsEarned: 1000,
      xuSpentTotal: 0,
      ownedItems: [],
      freezesLeft: 2,
      frozenDates: [],
      updatedAt: '2026-12-01T10:00:00.000Z',
    });
    const p = mergedProgress(devA, devB);
    expect(p.ownedItems).toEqual(expect.arrayContaining(['tang-suit']));
    expect(p.coins).toBe(100);
    expect(p.freezesLeft).toBe(1);
  });
});
