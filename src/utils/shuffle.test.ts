import { describe, expect, it } from 'vitest';
import { shuffledOrder } from './shuffle';

describe('shuffledOrder (xáo đáp án)', () => {
  it('trả về một hoán vị đầy đủ các chỉ số', () => {
    const owner = { id: 'q1' };
    const order = shuffledOrder(owner, 4);
    expect([...order].sort((a, b) => a - b)).toEqual([0, 1, 2, 3]);
  });

  it('ổn định cho cùng một câu hỏi qua nhiều lần gọi (render lại không nhảy vị trí)', () => {
    const owner = { id: 'q2' };
    const first = shuffledOrder(owner, 4);
    for (let k = 0; k < 5; k++) {
      expect(shuffledOrder(owner, 4)).toBe(first);
    }
  });

  it('câu hỏi khác nhau có thứ tự độc lập', () => {
    const a = { id: 'a' };
    const b = { id: 'b' };
    expect(shuffledOrder(a, 3)).not.toBe(shuffledOrder(b, 3));
  });

  it('độ dài 0/1 vẫn chạy', () => {
    expect(shuffledOrder({}, 0)).toEqual([]);
    expect(shuffledOrder({}, 1)).toEqual([0]);
  });
});
