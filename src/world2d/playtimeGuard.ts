/**
 * Quản lý khuyến cáo sức khỏe & nhắc nghỉ theo quy định Việt Nam (NĐ 147/2024/NĐ-CP):
 * - Dòng khuyến cáo nhỏ hiển thị liên tục: "Chơi quá 180 phút một ngày sẽ ảnh hưởng xấu đến sức khỏe"
 * - Khi tổng thời gian chơi World trong ngày đạt 180 phút (3 tiếng): hiện thông báo nhắc
 *   "Bạn đã chơi game 3 tiếng hãy nghỉ ngơi đúng cách" (và nhắc lại mỗi 1 tiếng nếu tiếp tục chơi).
 */

export const VN_HEALTH_WARNING_TEXT = 'Chơi quá 180 phút một ngày sẽ ảnh hưởng xấu đến sức khỏe';
export const THREE_HOUR_REMINDER_TEXT = 'Bạn đã chơi game 3 tiếng hãy nghỉ ngơi đúng cách';

export const PLAYTIME_STORAGE_KEY = 'yubao_world_playtime_v1';
export const FIRST_REMINDER_SECONDS = 180 * 60; // 3 tiếng = 10.800 giây
export const REPEAT_REMINDER_INTERVAL_SECONDS = 60 * 60; // Nhắc lại mỗi 1 tiếng

export interface DailyPlaytimeRecord {
  dateKey: string;
  totalSeconds: number;
  /** Số mốc nhắc đã hiện trong ngày (0 = chưa nhắc, 1 = đã nhắc mốc 3h, 2 = mốc 4h, ...) */
  remindersShown: number;
}

export function getLocalDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function loadDailyPlaytime(now = new Date()): DailyPlaytimeRecord {
  const today = getLocalDateKey(now);
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(PLAYTIME_STORAGE_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DailyPlaytimeRecord>;
      if (parsed.dateKey === today && typeof parsed.totalSeconds === 'number') {
        return {
          dateKey: today,
          totalSeconds: Math.max(0, Math.floor(parsed.totalSeconds)),
          remindersShown: Math.max(0, Math.floor(parsed.remindersShown ?? 0)),
        };
      }
    }
  } catch {
    // Bỏ qua lỗi đọc storage
  }
  return { dateKey: today, totalSeconds: 0, remindersShown: 0 };
}

export function saveDailyPlaytime(rec: DailyPlaytimeRecord): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(PLAYTIME_STORAGE_KEY, JSON.stringify(rec));
    }
  } catch {
    // Bỏ qua lỗi ghi storage
  }
}

/**
 * Cộng thêm `deltaSeconds` vào thời gian chơi trong ngày và kiểm tra xem có chạm mốc nhắc nghỉ 3h (hoặc mỗi 1h sau đó) không.
 */
export function advanceDailyPlaytime(
  prev: DailyPlaytimeRecord,
  deltaSeconds: number,
  now = new Date(),
): { next: DailyPlaytimeRecord; shouldRemind: boolean; reminderMessage: string; hoursPlayed: number } {
  const today = getLocalDateKey(now);
  const base: DailyPlaytimeRecord =
    prev.dateKey === today ? prev : { dateKey: today, totalSeconds: 0, remindersShown: 0 };

  const added = Math.max(0, Math.floor(deltaSeconds));
  const totalSeconds = base.totalSeconds + added;
  const dueReminders =
    totalSeconds < FIRST_REMINDER_SECONDS
      ? 0
      : 1 + Math.floor((totalSeconds - FIRST_REMINDER_SECONDS) / REPEAT_REMINDER_INTERVAL_SECONDS);

  const shouldRemind = dueReminders > base.remindersShown;
  const next: DailyPlaytimeRecord = {
    dateKey: today,
    totalSeconds,
    remindersShown: shouldRemind ? dueReminders : base.remindersShown,
  };
  const hoursPlayed = Math.floor(totalSeconds / 3600);
  const reminderMessage =
    hoursPlayed <= 3
      ? THREE_HOUR_REMINDER_TEXT
      : `Bạn đã chơi game ${hoursPlayed} tiếng hãy nghỉ ngơi đúng cách`;

  return { next, shouldRemind, reminderMessage, hoursPlayed };
}

/** Khởi chạy bộ đếm thời gian chơi theo phiên; trả hàm cleanup để dừng khi rời màn World. */
export function startWorldPlaytimeGuard(onRemind: (message: string, hoursPlayed: number) => void): () => void {
  let rec = loadDailyPlaytime();
  let lastTickMs = Date.now();

  const tick = () => {
    const nowMs = Date.now();
    const visible = typeof document === 'undefined' || document.visibilityState === 'visible';
    const elapsedSec = Math.min(60, Math.max(0, Math.round((nowMs - lastTickMs) / 1000)));
    lastTickMs = nowMs;
    if (!visible || elapsedSec <= 0) return;

    const res = advanceDailyPlaytime(rec, elapsedSec, new Date(nowMs));
    rec = res.next;
    saveDailyPlaytime(rec);
    if (res.shouldRemind) {
      onRemind(res.reminderMessage, res.hoursPlayed);
    }
  };

  // Kiểm tra ngay lúc vào nếu trong ngày đã tích lũy đủ 3 tiếng nhưng chưa nhắc
  const initCheck = advanceDailyPlaytime(rec, 0);
  rec = initCheck.next;
  if (initCheck.shouldRemind) {
    saveDailyPlaytime(rec);
    onRemind(initCheck.reminderMessage, initCheck.hoursPlayed);
  }

  const timer = window.setInterval(tick, 15_000);
  return () => {
    tick();
    window.clearInterval(timer);
  };
}
