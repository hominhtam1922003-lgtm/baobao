import { beforeEach, describe, expect, it } from 'vitest';
import 'fake-indexeddb/auto';
import {
  ensureProgress,
  ensureSettings,
  getCoins,
  NAME_CHANGE_COST,
  planCoinSpend,
  planNameChange,
  renameLearner,
} from './srsEngine';
import { getDb, resetDbForTests } from './db';

async function seedCoins(coins: number): Promise<void> {
  const db = await getDb();
  const p = await ensureProgress();
  await db.put('progress', { ...p, coins });
}

describe('planCoinSpend — cơ chế trừ Xu dùng chung', () => {
  it('đủ tiền → trừ đúng số, trả số dư sau', () => {
    expect(planCoinSpend(150, 99)).toEqual({ ok: true, balanceAfter: 51 });
    expect(planCoinSpend(99, 99)).toEqual({ ok: true, balanceAfter: 0 });
  });
  it('thiếu tiền → không trừ, giữ nguyên số dư', () => {
    expect(planCoinSpend(50, 99)).toEqual({ ok: false, balanceAfter: 50 });
  });
});

describe('planNameChange — tính trước đổi tên 99 Xu', () => {
  it('tên mới hợp lệ + đủ Xu → trừ đúng 99 một lần', () => {
    const plan = planNameChange('Bạn mới', 'Minh Anh', 150);
    expect(plan.ok).toBe(true);
    expect(plan.charge).toBe(true);
    expect(plan.balanceAfter).toBe(150 - NAME_CHANGE_COST);
  });
  it('thiếu Xu → không đổi, không trừ', () => {
    const plan = planNameChange('Bạn mới', 'Minh Anh', NAME_CHANGE_COST - 1);
    expect(plan.ok).toBe(false);
    expect(plan.charge).toBe(false);
    expect(plan.balanceAfter).toBe(NAME_CHANGE_COST - 1);
    expect(plan.error).toContain('Chưa đủ Xu Tre');
  });
  it('trùng tên cũ → không trừ', () => {
    const plan = planNameChange('Minh Anh', '  Minh Anh  ', 500);
    expect(plan.ok).toBe(false);
    expect(plan.charge).toBe(false);
    expect(plan.balanceAfter).toBe(500);
  });
  it('tên rỗng → không trừ', () => {
    const plan = planNameChange('Bạn mới', '   ', 500);
    expect(plan.ok).toBe(false);
    expect(plan.charge).toBe(false);
  });
});

describe('renameLearner — đổi tên thật qua ví Xu', () => {
  beforeEach(async () => {
    await resetDbForTests();
  });

  it('đủ Xu: trừ đúng 99, tên mới được lưu', async () => {
    await seedCoins(150);
    const res = await renameLearner('Minh Anh');
    expect(res.ok).toBe(true);
    expect(getCoins(res.progress)).toBe(51);
    expect(res.settings?.learnerName).toBe('Minh Anh');
    const settings = await ensureSettings();
    expect(settings.learnerName).toBe('Minh Anh');
    const progress = await ensureProgress();
    expect(getCoins(progress)).toBe(51);
  });

  it('đổi tiếp lần 2 sang tên khác: trừ thêm đúng 99 (mỗi lần đổi thật trừ 1 lần)', async () => {
    await seedCoins(300);
    const r1 = await renameLearner('Tên Một');
    expect(r1.ok).toBe(true);
    const r2 = await renameLearner('Tên Hai');
    expect(r2.ok).toBe(true);
    expect(getCoins(r2.progress)).toBe(300 - 2 * NAME_CHANGE_COST);
  });

  it('trùng tên hiện tại: không trừ, tên giữ nguyên', async () => {
    await seedCoins(300);
    await renameLearner('Tên Một');
    const res = await renameLearner('Tên Một');
    expect(res.ok).toBe(false);
    expect(getCoins(res.progress)).toBe(300 - NAME_CHANGE_COST);
  });

  it('thiếu Xu: không đổi tên, ví giữ nguyên', async () => {
    await seedCoins(50);
    const before = await ensureSettings();
    const res = await renameLearner('Tên Mới');
    expect(res.ok).toBe(false);
    expect(getCoins(res.progress)).toBe(50);
    const after = await ensureSettings();
    expect(after.learnerName).toBe(before.learnerName);
  });
});
