import { describe, expect, it, vi } from 'vitest';
import { otpBackLabel, runOtpBack, type OtpBackDeps } from './OtpGate';

/**
 * Nút QUAY LẠI ở màn hình nhập mã OTP — logic phân ngữ cảnh:
 * - 'register' (mở ngay sau đăng ký): phải ĐĂNG XUẤT tài khoản vừa
 *   tạo (thường do gõ sai email) TRƯỚC khi đóng màn hình + mở lại
 *   form đăng ký.
 * - 'profile' (mở từ Hồ sơ, tài khoản có sẵn): TUYỆT ĐỐI không
 *   đăng xuất — chỉ đóng màn hình.
 */

function fakeDeps(order: string[], signOutImpl?: () => Promise<void>): OtpBackDeps {
  return {
    signOut: vi.fn(async () => {
      order.push('signOut');
      await signOutImpl?.();
    }),
    close: vi.fn(() => {
      order.push('close');
    }),
    onBack: vi.fn(() => {
      order.push('onBack');
    }),
  };
}

describe('otpBackLabel', () => {
  it('ngữ cảnh đăng ký: chữ nói rõ việc sửa email', () => {
    expect(otpBackLabel('register')).toBe('← Nhập sai email? Quay lại sửa');
  });

  it('ngữ cảnh hồ sơ: chữ quay lại thường', () => {
    expect(otpBackLabel('profile')).toBe('← Quay lại');
  });

  it('không truyền ngữ cảnh thì coi như hồ sơ', () => {
    expect(otpBackLabel(undefined)).toBe('← Quay lại');
  });
});

describe('runOtpBack', () => {
  it('đăng ký: đăng xuất TRƯỚC, rồi đóng màn hình, rồi mới mở lại form', async () => {
    const order: string[] = [];
    const deps = fakeDeps(order);
    await runOtpBack('register', deps);
    expect(deps.signOut).toHaveBeenCalledTimes(1);
    expect(deps.close).toHaveBeenCalledTimes(1);
    expect(deps.onBack).toHaveBeenCalledTimes(1);
    expect(order).toEqual(['signOut', 'close', 'onBack']);
  });

  it('đăng ký: đăng xuất lỗi thì vẫn đóng + mở lại form (không kẹt người dùng)', async () => {
    const order: string[] = [];
    const deps = fakeDeps(order, () => Promise.reject(new Error('network')));
    await runOtpBack('register', deps);
    expect(deps.signOut).toHaveBeenCalledTimes(1);
    expect(order).toEqual(['signOut', 'close', 'onBack']);
  });

  it('hồ sơ: KHÔNG đăng xuất — chỉ đóng màn hình', async () => {
    const order: string[] = [];
    const deps = fakeDeps(order);
    await runOtpBack('profile', deps);
    expect(deps.signOut).not.toHaveBeenCalled();
    expect(deps.close).toHaveBeenCalledTimes(1);
    expect(order).toEqual(['close', 'onBack']);
  });

  it('không truyền ngữ cảnh: coi như hồ sơ — không đăng xuất', async () => {
    const order: string[] = [];
    const deps = fakeDeps(order);
    await runOtpBack(undefined, deps);
    expect(deps.signOut).not.toHaveBeenCalled();
    expect(deps.close).toHaveBeenCalledTimes(1);
  });

  it('không có onBack thì vẫn đóng bình thường', async () => {
    const close = vi.fn();
    const signOut = vi.fn(async () => {});
    await runOtpBack('profile', { signOut, close });
    expect(signOut).not.toHaveBeenCalled();
    expect(close).toHaveBeenCalledTimes(1);
  });
});
