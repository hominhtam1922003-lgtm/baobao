import { describe, expect, it } from 'vitest';
import { ADMIN_OWNER_EMAIL, isAdminOwnerEmail } from './adminTestKit';

describe('adminTestKit single-owner lock', () => {
  it('allows ONLY hominhtam19021991@gmail.com (case-insensitive, trimmed)', () => {
    expect(ADMIN_OWNER_EMAIL).toBe('hominhtam19021991@gmail.com');
    expect(isAdminOwnerEmail('hominhtam19021991@gmail.com')).toBe(true);
    expect(isAdminOwnerEmail('  HoMinhTam19021991@GMAIL.COM ')).toBe(true);
  });

  it('rejects guests, empty strings, and every other email', () => {
    expect(isAdminOwnerEmail(null)).toBe(false);
    expect(isAdminOwnerEmail(undefined)).toBe(false);
    expect(isAdminOwnerEmail('')).toBe(false);
    expect(isAdminOwnerEmail('admin@yubao.online')).toBe(false);
    expect(isAdminOwnerEmail('tester@gmail.com')).toBe(false);
    expect(isAdminOwnerEmail('hominhtam19021991@yahoo.com')).toBe(false);
  });
});
