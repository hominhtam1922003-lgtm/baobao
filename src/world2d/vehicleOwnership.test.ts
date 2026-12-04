import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WORLD_VEHICLES } from './vehicles2d';
import {
  isVehicleOwned,
  loadVehicleOwnership,
  purchaseVehicleFromShowroom,
  saveVehicleOwnership,
} from './vehicleOwnership';

describe('A1: Hệ sở hữu xe 14 mẫu chuẩn Spec Phần D', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, String(v));
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => {
        store.clear();
      },
      key: (i: number) => Array.from(store.keys())[i] ?? null,
      get length() {
        return store.size;
      },
    };
    vi.stubGlobal('localStorage', mockStorage);
  });

  it('danh mục xe chuẩn có đúng 14 mẫu (11 thường + 3 Huyền Thoại chỉ Ngọc nạp)', () => {
    expect(WORLD_VEHICLES.length).toBe(14);
    const legendaries = WORLD_VEHICLES.filter((v) => v.tier === 'legendary');
    expect(legendaries.map((v) => v.id).sort()).toEqual(['ngu-kiem', 'sieu-xe', 'truc-thang']);
    for (const leg of legendaries) {
      expect(leg.currency).toBe('jade_paid');
    }
  });

  it('tài khoản mới chưa sở hữu xe nào và không thể lái xe miễn phí', () => {
    const st = loadVehicleOwnership('uid-new');
    expect(st.ownedIds).toEqual([]);
    expect(st.activeVehicleId).toBeNull();
    expect(isVehicleOwned(st, 'xe-dap')).toBe(false);
    expect(isVehicleOwned(st, 'xe-hoi')).toBe(false);
  });

  it('mua Xe Đạp (6.000 Xu) trừ tiền thật và lưu bền theo tài khoản sau khi tải lại', async () => {
    const spendXu = vi.fn(async () => ({ ok: true }));
    const spendJade = vi.fn(async () => ({ ok: true }));
    const initial = loadVehicleOwnership('uid-1');

    const res = await purchaseVehicleFromShowroom(initial, 'xe-dap', { spendXu, spendJade }, 'uid-1');
    expect(res.ok).toBe(true);
    expect(spendXu).toHaveBeenCalledWith(6000);
    expect(spendJade).not.toHaveBeenCalled();
    expect(res.nextState.ownedIds).toEqual(['xe-dap']);
    expect(res.nextState.activeVehicleId).toBe('xe-dap');

    // Mô phỏng đăng xuất rồi đăng nhập lại đúng uid-1
    const reloaded = loadVehicleOwnership('uid-1');
    expect(reloaded.ownedIds).toEqual(['xe-dap']);
    expect(reloaded.activeVehicleId).toBe('xe-dap');

    // Tài khoản khác (uid-2) vẫn trống hoàn toàn
    expect(loadVehicleOwnership('uid-2').ownedIds).toEqual([]);
  });

  it('xe Huyền Thoại (Siêu Xe 1.200 / Trực Thăng 2.000) bắt buộc allowLocked = false (chỉ Ngọc nạp)', async () => {
    const spendXu = vi.fn(async () => ({ ok: true }));
    const spendJade = vi.fn(async (_amt: number, opts: { allowLocked: boolean }) =>
      opts.allowLocked ? { ok: true } : { ok: false, error: 'Chỉ dùng Ngọc nạp' },
    );

    const st = loadVehicleOwnership('uid-leg');
    const failRes = await purchaseVehicleFromShowroom(st, 'sieu-xe', { spendXu, spendJade }, 'uid-leg');
    expect(failRes.ok).toBe(false);
    expect(spendJade).toHaveBeenCalledWith(1200, { allowLocked: false });
    expect(loadVehicleOwnership('uid-leg').ownedIds).toEqual([]);

    // Khi đủ Ngọc nạp thì mua thành công
    const paidJade = vi.fn(async () => ({ ok: true }));
    const okRes = await purchaseVehicleFromShowroom(st, 'truc-thang', { spendXu, spendJade: paidJade }, 'uid-leg');
    expect(okRes.ok).toBe(true);
    expect(paidJade).toHaveBeenCalledWith(2000, { allowLocked: false });
    expect(loadVehicleOwnership('uid-leg').ownedIds).toContain('truc-thang');
  });

  it('lưu màu sơn tùy chỉnh bền theo tài khoản', () => {
    saveVehicleOwnership(
      { ownedIds: ['xe-may'], activeVehicleId: 'xe-may', paintColors: { 'xe-may': '#15B89A' } },
      'uid-paint',
    );
    const loaded = loadVehicleOwnership('uid-paint');
    expect(loaded.paintColors['xe-may']).toBe('#15B89A');
  });
});
