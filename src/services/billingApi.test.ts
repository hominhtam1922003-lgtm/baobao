import { describe, expect, it } from 'vitest';
import {
  getOrderExpiresAt,
  isOrderExpired,
  ORDER_TTL_SECONDS,
  type BillingOrderSummary,
} from './billingApi';

function order(partial: Partial<BillingOrderSummary>): BillingOrderSummary {
  return {
    orderCode: 123,
    productId: 'jade-60',
    labelVi: 'Túi 60 Ngọc Tre',
    amountVnd: 29000,
    status: 'pending',
    createdAt: 1_000_000,
    ...partial,
  };
}

describe('billingApi — hết hạn đơn chờ thanh toán', () => {
  it('đơn mới: dùng thẳng expiresAt có sẵn trong ví', () => {
    const o = order({ expiresAt: 1_000_500 });
    expect(getOrderExpiresAt(o)).toBe(1_000_500);
    expect(isOrderExpired(o, 1_000_500)).toBe(false);
    expect(isOrderExpired(o, 1_000_501)).toBe(true);
  });

  it('đơn cũ thiếu expiresAt: tự cộng createdAt + 900 giây (15 phút)', () => {
    const o = order({});
    expect(ORDER_TTL_SECONDS).toBe(900);
    expect(getOrderExpiresAt(o)).toBe(1_000_900);
    expect(isOrderExpired(o, 1_000_900)).toBe(false);
    expect(isOrderExpired(o, 1_000_901)).toBe(true);
  });

  it('đơn đã thanh toán không bao giờ bị coi là hết hạn', () => {
    const o = order({ status: 'paid', paidAt: 1_000_100 });
    expect(isOrderExpired(o, 9_999_999)).toBe(false);
  });
});
