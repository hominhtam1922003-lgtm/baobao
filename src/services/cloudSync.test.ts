import { describe, expect, it } from 'vitest';
import { isGuest, isGuestSyncState, type CloudUser, type SyncState } from './cloudSync';
import { CURRENT_GAME_EPOCH, isCurrentEpochBackup } from './progressBackup';

const user: CloudUser = { uid: 'u1', email: 'a@b.c', displayName: null, emailVerified: true };

describe('isGuestSyncState — ánh xạ trạng thái tài khoản → khách', () => {
  it('signed-out là khách', () => {
    expect(isGuestSyncState({ kind: 'signed-out' })).toBe(true);
  });

  it('loading KHÔNG phải khách (tránh khoá nhầm lúc đang nạp)', () => {
    expect(isGuestSyncState({ kind: 'loading' })).toBe(false);
  });

  it('syncing / ready (đã có user) KHÔNG phải khách', () => {
    expect(isGuestSyncState({ kind: 'syncing', user })).toBe(false);
    expect(isGuestSyncState({ kind: 'ready', user, lastSyncAt: null })).toBe(false);
  });

  it('error / unconfigured KHÔNG phải khách', () => {
    expect(isGuestSyncState({ kind: 'error', message: 'x' })).toBe(false);
    expect(isGuestSyncState({ kind: 'unconfigured' })).toBe(false);
  });

  it('isGuest() đọc state hiện tại — mặc định lúc khởi động là loading nên chưa phải khách', () => {
    expect(isGuest()).toBe(false);
  });

  it('mọi biến thể SyncState đều được ánh xạ xác định', () => {
    const all: SyncState[] = [
      { kind: 'unconfigured' },
      { kind: 'loading' },
      { kind: 'signed-out' },
      { kind: 'syncing', user },
      { kind: 'ready', user, lastSyncAt: null },
      { kind: 'error', message: 'x' },
    ];
    expect(all.map(isGuestSyncState)).toEqual([false, false, true, false, false, false]);
  });

  it('bỏ qua bản sao lưu app cũ không có cờ gameEpoch, chỉ chấp nhận dữ liệu sạch game mới', () => {
    const legacy = JSON.stringify({ version: 1, exportedAt: '2026-12-01T00:00:00Z', stores: { cards: [], reviewLog: [], progress: [], settings: [] } });
    const fresh = JSON.stringify({ version: 1, gameEpoch: CURRENT_GAME_EPOCH, exportedAt: '2026-12-03T00:00:00Z', stores: { cards: [], reviewLog: [], progress: [], settings: [] } });
    expect(isCurrentEpochBackup(legacy)).toBe(false);
    expect(isCurrentEpochBackup(fresh)).toBe(true);
    expect(isCurrentEpochBackup('not-json')).toBe(false);
  });
});
