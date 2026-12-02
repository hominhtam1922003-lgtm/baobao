import { describe, expect, it } from 'vitest';
import { parseHashRoute } from './router';

describe('parseHashRoute', () => {
  it('tách đúng đường dẫn và query string khi cổng thanh toán chuyển hướng về #/pass?paid=...', () => {
    const paid = parseHashRoute('#/pass?paid=123456789');
    expect(paid.parts).toEqual(['pass']);
    expect(paid.query.get('paid')).toBe('123456789');

    const cancelled = parseHashRoute('#/pass?cancel=987654321');
    expect(cancelled.parts).toEqual(['pass']);
    expect(cancelled.query.get('cancel')).toBe('987654321');
  });

  it('xử lý các route thông thường và hash rỗng', () => {
    expect(parseHashRoute('').parts).toEqual([]);
    expect(parseHashRoute('#/').parts).toEqual([]);
    expect(parseHashRoute('#/lesson/t1-giao-tiep').parts).toEqual(['lesson', 't1-giao-tiep']);
  });
});
