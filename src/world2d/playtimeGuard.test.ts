import { describe, expect, it } from 'vitest';
import {
  advanceDailyPlaytime,
  FIRST_REMINDER_SECONDS,
  THREE_HOUR_REMINDER_TEXT,
  VN_HEALTH_WARNING_TEXT,
} from './playtimeGuard';

describe('playtimeGuard (Quy định 180 phút & nhắc nghỉ 3 tiếng)', () => {
  it('giữ nguyên câu khuyến cáo và câu nhắc nghỉ đúng chuẩn tiếng Việt', () => {
    expect(VN_HEALTH_WARNING_TEXT).toBe('Chơi quá 180 phút một ngày sẽ ảnh hưởng xấu đến sức khỏe');
    expect(THREE_HOUR_REMINDER_TEXT).toBe('Bạn đã chơi game 3 tiếng hãy nghỉ ngơi đúng cách');
  });

  it('không nhắc trước 180 phút, nhắc đúng khi chạm 3 tiếng và nhắc lại mỗi 1 tiếng', () => {
    const now = new Date('2026-12-04T13:00:00');
    const r0 = advanceDailyPlaytime({ dateKey: '2026-12-04', totalSeconds: 0, remindersShown: 0 }, FIRST_REMINDER_SECONDS - 10, now);
    expect(r0.shouldRemind).toBe(false);

    const r1 = advanceDailyPlaytime(r0.next, 15, now);
    expect(r1.shouldRemind).toBe(true);
    expect(r1.reminderMessage).toBe(THREE_HOUR_REMINDER_TEXT);
    expect(r1.next.remindersShown).toBe(1);

    // Chưa đủ thêm 1 tiếng -> không nhắc lặp
    const r2 = advanceDailyPlaytime(r1.next, 1800, now);
    expect(r2.shouldRemind).toBe(false);

    // Đủ 4 tiếng -> nhắc lại lần 2
    const r3 = advanceDailyPlaytime(r2.next, 1800, now);
    expect(r3.shouldRemind).toBe(true);
    expect(r3.hoursPlayed).toBe(4);
    expect(r3.next.remindersShown).toBe(2);
  });

  it('tự động reset về 0 khi sang ngày mới', () => {
    const nextDay = new Date('2026-12-05T08:00:00');
    const res = advanceDailyPlaytime({ dateKey: '2026-12-04', totalSeconds: 12000, remindersShown: 1 }, 60, nextDay);
    expect(res.next.dateKey).toBe('2026-12-05');
    expect(res.next.totalSeconds).toBe(60);
    expect(res.shouldRemind).toBe(false);
  });
});
