import { describe, expect, it, vi } from 'vitest';
import {
  OTP_WRONG_EMAIL_LABEL,
  otpBackLabel,
  otpWrongEmailVisible,
  runOtpBack,
  runOtpWrongEmail,
  type OtpBackDeps,
  type OtpWrongEmailDeps,
} from './OtpGate';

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

/**
 * LỐI THOÁT SAI EMAIL (ngữ cảnh profile): tài khoản có sẵn nhưng
 * mang email sai từ lúc đăng ký — khác nút Quay lại thường (tuyệt
 * đối không đăng xuất), lối thoát này CÓ xác nhận tại chỗ rồi mới
 * đăng xuất + mở form đăng ký.
 */
function fakeWrongDeps(
  order: string[],
  signOutImpl?: () => Promise<void>
): OtpWrongEmailDeps {
  return {
    signOut: vi.fn(async () => {
      order.push('signOut');
      await signOutImpl?.();
    }),
    close: vi.fn(() => {
      order.push('close');
    }),
    onWrongEmail: vi.fn(() => {
      order.push('onWrongEmail');
    }),
  };
}

describe('otpWrongEmailVisible — khi nào hiện link lối thoát', () => {
  const handler = () => {};

  it('profile + có callback mở form đăng ký → hiện', () => {
    expect(otpWrongEmailVisible('profile', handler)).toBe(true);
    expect(otpWrongEmailVisible(undefined, handler)).toBe(true);
  });

  it('ngữ cảnh register → không hiện (nút Quay lại đã lo việc này)', () => {
    expect(otpWrongEmailVisible('register', handler)).toBe(false);
  });

  it('không có callback → không hiện', () => {
    expect(otpWrongEmailVisible('profile', undefined)).toBe(false);
    expect(otpWrongEmailVisible('profile', null)).toBe(false);
  });

  it('chữ của link nói rõ đăng xuất & đăng ký lại', () => {
    expect(OTP_WRONG_EMAIL_LABEL).toBe('Nhập sai email khi đăng ký? Đăng xuất & đăng ký lại');
  });
});

describe('runOtpWrongEmail', () => {
  it('đăng xuất TRƯỚC, rồi đóng màn hình, rồi mới mở form đăng ký', async () => {
    const order: string[] = [];
    const deps = fakeWrongDeps(order);
    await runOtpWrongEmail(deps);
    expect(deps.signOut).toHaveBeenCalledTimes(1);
    expect(deps.close).toHaveBeenCalledTimes(1);
    expect(deps.onWrongEmail).toHaveBeenCalledTimes(1);
    expect(order).toEqual(['signOut', 'close', 'onWrongEmail']);
  });

  it('đăng xuất lỗi thì vẫn đóng + mở form đăng ký (không kẹt người dùng)', async () => {
    const order: string[] = [];
    const deps = fakeWrongDeps(order, () => Promise.reject(new Error('network')));
    await runOtpWrongEmail(deps);
    expect(deps.signOut).toHaveBeenCalledTimes(1);
    expect(order).toEqual(['signOut', 'close', 'onWrongEmail']);
  });

  it('không có callback thì vẫn đăng xuất + đóng bình thường', async () => {
    const close = vi.fn();
    const signOut = vi.fn(async () => {});
    await runOtpWrongEmail({ signOut, close });
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(close).toHaveBeenCalledTimes(1);
  });
});
