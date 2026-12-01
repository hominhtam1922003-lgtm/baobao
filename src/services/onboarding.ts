import type { SyncState } from './cloudSync';
import type {
  CurriculumTrack,
  LearnerGoal,
  LearnerLevel,
  SettingsRecord,
} from './db';

/**
 * Popup giới thiệu bản thân SAU KHI ĐĂNG NHẬP: người học đặt tên,
 * chọn trình độ + mục tiêu → hệ thống suy ra TẦNG GIÁO TRÌNH riêng
 * (mỗi tầng là một bộ giáo trình phù hợp trình độ + mong muốn):
 * - Mục tiêu Thương mại & công việc → tầng 'bct' (giáo trình thương mại).
 * - Chưa biết gì → tầng 'co-ban' (giáo trình hiện tại).
 * - Đã có nền / khá giỏi → tầng 'nang-cao'.
 * File này chỉ chứa hàm thuần + hằng số hiển thị để test độc lập;
 * phần giao diện nằm ở components/OnboardingGate.ts.
 */

export const LEVEL_OPTIONS: { id: LearnerLevel; label: string; hint: string }[] = [
  { id: 'chua-biet', label: 'Chưa biết gì', hint: 'Bắt đầu từ con số 0' },
  { id: 'co-ban', label: 'Đã biết cơ bản', hint: 'Chào hỏi, giao tiếp đơn giản' },
  { id: 'gioi', label: 'Khá / giỏi rồi', hint: 'Muốn học sâu và khó hơn' },
];

export const GOAL_OPTIONS: { id: LearnerGoal; label: string; hint: string }[] = [
  { id: 'giao-tiep', label: 'Giao tiếp hằng ngày & du lịch', hint: 'Nói chuyện, đi chơi, sinh hoạt' },
  { id: 'luyen-thi', label: 'Luyện thi & học chắc nền tảng', hint: 'Học bài bản, chắc từ gốc' },
  { id: 'thuong-mai', label: 'Thương mại & công việc', hint: 'Tiếng Trung công sở, kinh doanh' },
];

export const TRACK_LABELS: Record<CurriculumTrack, string> = {
  'co-ban': 'Giáo trình Cơ bản',
  'nang-cao': 'Giáo trình Nâng cao',
  bct: 'Giáo trình Thương mại (BCT)',
};

/** Suy ra tầng giáo trình từ trình độ + mục tiêu — hàm thuần. */
export function deriveTrack(level: LearnerLevel, goal: LearnerGoal): CurriculumTrack {
  if (goal === 'thuong-mai') return 'bct';
  if (level === 'chua-biet') return 'co-ban';
  return 'nang-cao';
}

/**
 * Popup chỉ hiện khi ĐÃ đăng nhập xong (trạng thái 'ready') và tài
 * khoản chưa từng điền onboarding. Khách (signed-out) và các trạng
 * thái đang nạp/lỗi tuyệt đối không hiện.
 */
export function shouldShowOnboarding(
  state: SyncState,
  settings: Pick<SettingsRecord, 'onboarding'> | null | undefined
): boolean {
  if (state.kind !== 'ready') return false;
  return !settings?.onboarding;
}
