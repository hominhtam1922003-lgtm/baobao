import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearMistakes,
  getDuoCompletedUnitIds,
  getMatchMadnessBest,
  getMistakeCount,
  listMistakes,
  markDuoUnitCompleted,
  markMistakePracticed,
  recordMistake,
  saveMatchMadnessRun,
} from './mistakeBank';

function makeMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(k: string) {
      return map.has(k) ? map.get(k)! : null;
    },
    key(i: number) {
      return Array.from(map.keys())[i] ?? null;
    },
    removeItem(k: string) {
      map.delete(k);
    },
    setItem(k: string, v: string) {
      map.set(k, String(v));
    },
  };
}

describe('mistakeBank (Duolingo Mistakes Review & Match Madness)', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: makeMemoryStorage(),
      configurable: true,
      writable: true,
    });
    clearMistakes();
  });

  it('ghi nhận lỗi sai, cộng dồn số lần nhầm và gỡ bỏ sau 2 lần ôn đúng liên tiếp', () => {
    recordMistake({
      id: 'w-nihao',
      topicId: 1,
      stage: 1,
      hanzi: '你好',
      pinyin: 'nǐ hǎo',
      meaningVi: 'Xin chào',
    });
    recordMistake({
      id: 'w-nihao',
      topicId: 1,
      stage: 1,
      hanzi: '你好',
      pinyin: 'nǐ hǎo',
      meaningVi: 'Xin chào',
    });
    expect(getMistakeCount()).toBe(1);
    expect(listMistakes()[0].misses).toBe(2);

    const r1 = markMistakePracticed('w-nihao', true);
    expect(r1.resolved).toBe(false);
    expect(getMistakeCount()).toBe(1);

    const rFail = markMistakePracticed('w-nihao', false);
    expect(rFail.resolved).toBe(false);
    expect(listMistakes()[0].streakCorrect).toBe(0);

    markMistakePracticed('w-nihao', true);
    const rDone = markMistakePracticed('w-nihao', true);
    expect(rDone.resolved).toBe(true);
    expect(getMistakeCount()).toBe(0);
  });

  it('lưu kỷ lục Match Madness và danh sách chủ đề Duo đã hoàn thành', () => {
    const first = saveMatchMadnessRun(420, 14);
    expect(first.isNewBest).toBe(true);
    expect(getMatchMadnessBest().bestScore).toBe(420);

    const second = saveMatchMadnessRun(300, 10);
    expect(second.isNewBest).toBe(false);
    expect(getMatchMadnessBest().bestScore).toBe(420);
    expect(getMatchMadnessBest().totalRuns).toBe(2);

    markDuoUnitCompleted(3);
    markDuoUnitCompleted(1);
    expect(getDuoCompletedUnitIds()).toEqual([1, 3]);
  });
});
