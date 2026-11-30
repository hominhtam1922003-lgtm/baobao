import { describe, expect, it } from 'vitest';
import {
  FRIEND_ID_ALPHABET,
  formatFriendId,
  friendPairId,
  generateFriendId,
  isValidFriendId,
  normalizeFriendId,
} from './friends';

describe('Friend ID', () => {
  it('bảng chữ không chứa ký tự dễ nhầm 0/O/1/I/L', () => {
    for (const bad of ['0', 'O', '1', 'I', 'L']) {
      expect(FRIEND_ID_ALPHABET).not.toContain(bad);
    }
  });

  it('sinh ID đủ 8 ký tự thuộc bảng chữ', () => {
    let seed = 0;
    const rand = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };
    for (let i = 0; i < 50; i++) {
      const id = generateFriendId(rand);
      expect(id).toHaveLength(8);
      expect(isValidFriendId(id)).toBe(true);
    }
  });

  it('random ở biên 0 và gần 1 không tràn bảng chữ', () => {
    expect(generateFriendId(() => 0)).toBe('AAAAAAAA');
    const last = FRIEND_ID_ALPHABET[FRIEND_ID_ALPHABET.length - 1];
    expect(generateFriendId(() => 0.999999)).toBe(last.repeat(8));
  });

  it('chuẩn hoá: bỏ gạch/khoảng trắng, viết hoa', () => {
    expect(normalizeFriendId(' abcd-2345 ')).toBe('ABCD2345');
    expect(normalizeFriendId('ab cd 23 45')).toBe('ABCD2345');
  });

  it('định dạng sai bị loại: ngắn, chứa ký tự cấm', () => {
    expect(isValidFriendId('ABC234')).toBe(false);
    expect(isValidFriendId('ABCD234O')).toBe(false); // chữ O bị cấm
    expect(isValidFriendId('ABCD2341')).toBe(false); // số 1 bị cấm
    expect(isValidFriendId('ABCD2345')).toBe(true);
  });

  it('hiển thị dạng XXXX-XXXX', () => {
    expect(formatFriendId('ABCD2345')).toBe('ABCD-2345');
  });
});

describe('friendPairId', () => {
  it('hai phía ra cùng một khoá', () => {
    expect(friendPairId('uidB', 'uidA')).toBe(friendPairId('uidA', 'uidB'));
    expect(friendPairId('uidA', 'uidB')).toBe('uidA_uidB');
  });
});
