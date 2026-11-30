import { beforeEach, describe, expect, it } from 'vitest';
import type { SyncState } from '../services/cloudSync';
import { VISIT_MODE_KEY, getVisitMode, setVisitMode, shouldShowLoginGate } from './LoginGate';

const signedOut: SyncState = { kind: 'signed-out' };
const loading: SyncState = { kind: 'loading' };
const ready: SyncState = {
  kind: 'ready',
  user: { uid: 'u1', email: 'a@b.c', displayName: null, emailVerified: true },
  lastSyncAt: null,
};

describe('shouldShowLoginGate', () => {
  it('hiện khi chưa đăng nhập và chưa từng chọn cách vào', () => {
    expect(shouldShowLoginGate(signedOut, null)).toBe(true);
  });

  it('không hiện khi đã chọn khách', () => {
    expect(shouldShowLoginGate(signedOut, 'guest')).toBe(false);
  });

  it('không hiện khi đã chọn tài khoản (kể cả lúc vừa đăng xuất)', () => {
    expect(shouldShowLoginGate(signedOut, 'account')).toBe(false);
  });

  it('không hiện trong lúc đang kiểm tra tài khoản', () => {
    expect(shouldShowLoginGate(loading, null)).toBe(false);
  });

  it('không hiện khi đã đăng nhập', () => {
    expect(shouldShowLoginGate(ready, null)).toBe(false);
  });
});

describe('visit mode storage', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    };
  });

  it('mặc định chưa chọn', () => {
    expect(getVisitMode()).toBeNull();
  });

  it('nhớ lựa chọn khách và tài khoản', () => {
    setVisitMode('guest');
    expect(getVisitMode()).toBe('guest');
    setVisitMode('account');
    expect(getVisitMode()).toBe('account');
  });

  it('giá trị lạ trong kho thì coi như chưa chọn', () => {
    localStorage.setItem(VISIT_MODE_KEY, 'xyz');
    expect(getVisitMode()).toBeNull();
  });
});
