import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Kiểm cache + gộp ngân hàng từ theo TẦNG của contentLoader:
 * - cache key theo tầng, đổi tầng là nạp lại (không rò nội dung tầng cũ);
 * - lessons/readings của tầng mới nạp từ content/tracks/<track>/;
 * - words của tầng mới = GỘP Cơ bản + delta của tầng, thẻ tầng thắng
 *   khi trùng hanzi.
 */

const state = vi.hoisted(() => ({ track: 'co-ban' as string }));

vi.mock('./srsEngine', () => ({
  ensureSettings: async () => ({ track: state.track }),
}));

import { loadStageLessons, loadStageWords, lookupWord } from './contentLoader';

const fetched: string[] = [];

function payloadFor(url: string): unknown {
  if (url.endsWith('content/stage-1/words.json')) {
    return [
      { id: 'w-base-hao', hanzi: '好', examples: [] },
      { id: 'w-base-xue', hanzi: '学', examples: [] },
    ];
  }
  if (url.endsWith('content/tracks/nang-cao/stage-1/words.json')) {
    return [
      { id: 'w-nc-hao', hanzi: '好', examples: [] },
      { id: 'w-nc-ye', hanzi: '也', examples: [] },
    ];
  }
  if (url.endsWith('content/stage-1/lessons.json')) return [{ id: 't1-giao-tiep' }];
  if (url.endsWith('content/tracks/nang-cao/stage-2/lessons.json')) {
    return [{ id: 'nc-t9-giao-tiep' }];
  }
  return [];
}

beforeEach(() => {
  fetched.length = 0;
  state.track = 'co-ban';
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      fetched.push(String(url));
      return { ok: true, json: async () => payloadFor(String(url)) };
    })
  );
});

describe('contentLoader theo tầng', () => {
  it('co-ban: words + lessons nạp từ đường gốc', async () => {
    const words = await loadStageWords(1);
    expect(words.map((w) => w.id)).toEqual(['w-base-hao', 'w-base-xue']);
    const lessons = await loadStageLessons(1);
    expect(lessons.map((l) => l.id)).toEqual(['t1-giao-tiep']);
    expect(fetched.some((u) => u.endsWith('content/stage-1/words.json'))).toBe(true);
    expect(fetched.some((u) => u.includes('content/tracks/'))).toBe(false);
  });

  it('đổi sang nang-cao: words GỘP (thẻ tầng thắng khi trùng hanzi), lessons nạp từ tracks/', async () => {
    await loadStageWords(1); // nạp cache co-ban trước
    state.track = 'nang-cao';
    fetched.length = 0;
    const words = await loadStageWords(1);
    // '好' trùng hanzi → thẻ Nâng cao thắng; '学' giữ của Cơ bản; '也' là từ mới của tầng.
    expect(words.map((w) => w.id)).toEqual(['w-nc-hao', 'w-base-xue', 'w-nc-ye']);
    expect(lookupWord('好')?.id).toBe('w-nc-hao');
    expect(fetched.some((u) => u.endsWith('content/stage-1/words.json'))).toBe(true);
    expect(
      fetched.some((u) => u.endsWith('content/tracks/nang-cao/stage-1/words.json'))
    ).toBe(true);

    const lessons = await loadStageLessons(2);
    expect(lessons.map((l) => l.id)).toEqual(['nc-t9-giao-tiep']);
    expect(
      fetched.some((u) => u.endsWith('content/tracks/nang-cao/stage-2/lessons.json'))
    ).toBe(true);
  });

  it('đổi TẦNG rồi quay lại co-ban: cache bị xoá, nạp lại bản gốc (không rò thẻ tầng)', async () => {
    state.track = 'nang-cao';
    await loadStageWords(1);
    expect(lookupWord('好')?.id).toBe('w-nc-hao');
    state.track = 'co-ban';
    fetched.length = 0;
    const words = await loadStageWords(1);
    expect(words.map((w) => w.id)).toEqual(['w-base-hao', 'w-base-xue']);
    expect(lookupWord('好')?.id).toBe('w-base-hao');
    expect(lookupWord('也')).toBeUndefined();
    expect(fetched.some((u) => u.endsWith('content/stage-1/words.json'))).toBe(true);
  });
});
