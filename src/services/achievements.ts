import type { ProgressRecord } from './db';
import type { CurriculumMeta } from '../types/curriculum';
import type { IconName } from '../components/Icons';
import { buildJourney, isNodeDone, completedTopicIds } from '../data/journey';
import { SHOP_CATALOG, getOwnedItemIds, resolveWardrobe } from './shopCatalog';

/**
 * THÀNH TỰU V3 — danh mục 109 huy hiệu · 11 nhóm · 5 tầng.
 * Thiết kế: ~/workspace/your_files/yubao-thanh-tuu-v2/danh-sach-thanh-tuu-v2.md
 * + đặc tả khoá V3 (huy hiệu chưa đạt hiện xám đất nặn + ổ khoá + tiến độ).
 *
 * File này THUẦN dữ liệu + hàm tính (không đụng IndexedDB): srsEngine gọi
 * `evaluateAchievements` ở điểm ghi nhận trung tâm để mở khoá + cộng thưởng.
 * Số liệu hành trình/tầng cần meta của CẢ 3 giáo trình — nạp lười bằng fetch
 * trực tiếp 3 file content (không qua contentLoader vì contentLoader chỉ nạp
 * tầng hiện tại và import ngược srsEngine). Nạp lỗi → metric đó tính 0.
 */

export type AchievementTier = 1 | 2 | 3 | 4 | 5;

export type AchievementGroupId =
  | 'khoi-dau'
  | 'chuoi-ngay'
  | 'xp'
  | 'bai-hoc'
  | 'on-tap'
  | 'hanh-trinh'
  | 'ky-nang'
  | 'suu-tam'
  | 'kinh-te'
  | 'ban-be'
  | 'dac-biet';

export interface AchievementGroup {
  id: AchievementGroupId;
  label: string;
  icon: IconName;
}

export const ACHIEVEMENT_GROUPS: AchievementGroup[] = [
  { id: 'khoi-dau', label: 'Khởi đầu', icon: 'sparkle' },
  { id: 'chuoi-ngay', label: 'Chuỗi ngày', icon: 'flame' },
  { id: 'xp', label: 'XP tích luỹ', icon: 'star' },
  { id: 'bai-hoc', label: 'Bài học & Tầng giáo trình', icon: 'book' },
  { id: 'on-tap', label: 'Ôn tập', icon: 'repeat' },
  { id: 'hanh-trinh', label: 'Hành trình 34 ngày', icon: 'map' },
  { id: 'ky-nang', label: 'Kỹ năng', icon: 'target' },
  { id: 'suu-tam', label: 'Sưu tầm & Sở hữu', icon: 'shop' },
  { id: 'kinh-te', label: 'Kinh tế Xu', icon: 'coin' },
  { id: 'ban-be', label: 'Bạn bè', icon: 'heart' },
  { id: 'dac-biet', label: 'Đặc biệt & Meta', icon: 'crown' },
];

/** Thưởng cố định theo tầng (bảng thưởng đã duyệt). */
export const TIER_REWARDS: Record<AchievementTier, { xp: number; coins: number }> = {
  1: { xp: 10, coins: 10 },
  2: { xp: 25, coins: 30 },
  3: { xp: 50, coins: 80 },
  4: { xp: 150, coins: 250 },
  5: { xp: 500, coins: 1000 },
};

export const TIER_LABELS: Record<AchievementTier, string> = {
  1: 'T1 · Tân binh',
  2: 'T2 · Chăm chỉ',
  3: 'T3 · Bản lĩnh',
  4: 'T4 · Cao thủ',
  5: 'T5 · Huyền thoại',
};

/** Màu chip tầng (bảng B3/C3). */
export const TIER_CHIP_COLORS: Record<AchievementTier, string> = {
  1: '#1FC8A9',
  2: '#1CB0F6',
  3: '#B07B4F',
  4: '#E8A812',
  5: '#8B5CF6',
};

export interface AchievementDef {
  id: string;
  group: AchievementGroupId;
  tier: AchievementTier;
  name: string;
  /** Điều kiện mở khoá — hiện dưới tên khi chưa mở và trong popup chi tiết. */
  condition: string;
  icon: IconName;
  /** Màu đĩa huy hiệu. */
  color: string;
  /** Khoá số liệu trong AchievementStats. */
  metric: string;
  threshold: number;
  /** Đơn vị cho dòng tiến độ "x/y đơn vị" (vd 'ngày', 'bài', 'Xu'). */
  unit?: string;
}

const C = {
  start: '#FF6B81',
  streak: '#FF7A45',
  xp: '#1CB0F6',
  lessons: '#7C5CD6',
  review: '#8F82C8',
  journey: '#1FC8A9',
  listen: '#8F82C8',
  speak: '#FF6B81',
  read: '#1FC8A9',
  write: '#FF9600',
  shop: '#C96F2E',
  xu: '#E8A812',
  friends: '#F06292',
  special: '#8B5CF6',
} as const;

function def(
  id: string,
  group: AchievementGroupId,
  tier: AchievementTier,
  name: string,
  condition: string,
  icon: IconName,
  color: string,
  metric: string,
  threshold: number,
  unit?: string,
): AchievementDef {
  return { id, group, tier, name, condition, icon, color, metric, threshold, unit };
}

export const ACHIEVEMENTS: AchievementDef[] = [
  // ── Nhóm 1 · Khởi đầu (5) ──────────────────────────────────────────────
  def('start-first-lesson', 'khoi-dau', 1, 'Bước chân đầu tiên', 'Hoàn thành bài học đầu tiên', 'sparkle', C.start, 'lessonsTotal', 1, 'bài'),
  def('start-4-lessons', 'khoi-dau', 1, 'Bao làm quen', 'Hoàn thành 4 bài học', 'book', C.start, 'lessonsTotal', 4, 'bài'),
  def('start-first-dialogue', 'khoi-dau', 1, 'Bao mở lời', 'Hoàn thành 1 bài hội thoại', 'comm', C.start, 'dialogueLessons', 1, 'bài'),
  def('start-first-goal', 'khoi-dau', 1, 'Bao có mục tiêu', 'Đạt mục tiêu XP ngày lần đầu', 'target', C.start, 'dailyGoalMetCount', 1, 'ngày'),
  def('start-first-review', 'khoi-dau', 1, 'Bao lật thẻ', 'Ôn tập thẻ ghi nhớ lần đầu', 'repeat', C.start, 'reviewsTotal', 1, 'lượt'),

  // ── Nhóm 2 · Chuỗi ngày (9) ────────────────────────────────────────────
  def('streak-3', 'chuoi-ngay', 1, 'Bao châm lửa', 'Học 3 ngày liên tiếp', 'flame', C.streak, 'streakBest', 3, 'ngày'),
  def('streak-7', 'chuoi-ngay', 2, 'Ngọn lửa 7 ngày', 'Học 7 ngày liên tiếp', 'flame', C.streak, 'streakBest', 7, 'ngày'),
  def('streak-14', 'chuoi-ngay', 2, 'Bao giữ lửa', 'Học 14 ngày liên tiếp', 'flame', C.streak, 'streakBest', 14, 'ngày'),
  def('streak-30', 'chuoi-ngay', 3, 'Thói quen 30 ngày', 'Học 30 ngày liên tiếp', 'flame', C.streak, 'streakBest', 30, 'ngày'),
  def('streak-60', 'chuoi-ngay', 3, 'Bao bền bỉ', 'Học 60 ngày liên tiếp', 'flame', C.streak, 'streakBest', 60, 'ngày'),
  def('streak-100', 'chuoi-ngay', 4, 'Bao trăm ngày', 'Học 100 ngày liên tiếp', 'flame', C.streak, 'streakBest', 100, 'ngày'),
  def('streak-200', 'chuoi-ngay', 4, 'Bao sắt đá', 'Học 200 ngày liên tiếp', 'flame', C.streak, 'streakBest', 200, 'ngày'),
  def('streak-300', 'chuoi-ngay', 5, 'Bao ba trăm', 'Học 300 ngày liên tiếp', 'flame', C.streak, 'streakBest', 300, 'ngày'),
  def('streak-365', 'chuoi-ngay', 5, 'Bao bất diệt', 'Học 365 ngày liên tiếp — trọn một năm', 'flame', C.streak, 'streakBest', 365, 'ngày'),

  // ── Nhóm 3 · XP tích luỹ (7) ───────────────────────────────────────────
  def('xp-100', 'xp', 1, 'Nhà du hành chăm chỉ', 'Tích luỹ 100 XP', 'star', C.xp, 'xpTotal', 100, 'XP'),
  def('xp-500', 'xp', 2, 'Cao thủ 500 XP', 'Tích luỹ 500 XP', 'star', C.xp, 'xpTotal', 500, 'XP'),
  def('xp-1000', 'xp', 2, 'Bao nghìn XP', 'Tích luỹ 1.000 XP', 'star', C.xp, 'xpTotal', 1000, 'XP'),
  def('xp-2500', 'xp', 3, 'Bao bản lĩnh', 'Tích luỹ 2.500 XP', 'star', C.xp, 'xpTotal', 2500, 'XP'),
  def('xp-5000', 'xp', 4, 'Bao năm nghìn', 'Tích luỹ 5.000 XP', 'star', C.xp, 'xpTotal', 5000, 'XP'),
  def('xp-10000', 'xp', 4, 'Bao vạn XP', 'Tích luỹ 10.000 XP', 'star', C.xp, 'xpTotal', 10000, 'XP'),
  def('xp-25000', 'xp', 5, 'Bao vô địch', 'Tích luỹ 25.000 XP', 'star', C.xp, 'xpTotal', 25000, 'XP'),

  // ── Nhóm 4 · Bài học & Tầng giáo trình (12) ────────────────────────────
  def('lessons-10', 'bai-hoc', 1, 'Bao vào nhịp', 'Hoàn thành 10 bài học', 'book', C.lessons, 'lessonsTotal', 10, 'bài'),
  def('lessons-25', 'bai-hoc', 2, 'Bao chăm chỉ', 'Hoàn thành 25 bài học', 'book', C.lessons, 'lessonsTotal', 25, 'bài'),
  def('lessons-50', 'bai-hoc', 2, 'Bao miệt mài', 'Hoàn thành 50 bài học', 'book', C.lessons, 'lessonsTotal', 50, 'bài'),
  def('track-intro', 'bai-hoc', 2, 'Bao xuyên tầng', 'Hoàn thành Bài 0 của tầng Nâng cao hoặc BCT', 'sparkle', C.lessons, 'trackIntroDone', 1),
  def('lessons-100', 'bai-hoc', 3, 'Bao trăm bài', 'Hoàn thành 100 bài học', 'book', C.lessons, 'lessonsTotal', 100, 'bài'),
  def('lessons-150', 'bai-hoc', 3, 'Bao trăm rưỡi', 'Hoàn thành 150 bài học', 'book', C.lessons, 'lessonsTotal', 150, 'bài'),
  def('stage-tests-4', 'bai-hoc', 3, 'Bao bốn chặng', 'Qua cả 4 bài kiểm tra chặng của một tầng', 'check', C.lessons, 'stageTestsMax', 4, 'bài'),
  def('track-complete-co-ban', 'bai-hoc', 3, 'Bao tốt nghiệp', 'Hoàn thành toàn bộ tầng Cơ bản (117 bài)', 'check', C.lessons, 'trackLessonsCoBan', 117, 'bài'),
  def('lessons-200', 'bai-hoc', 4, 'Bao hai trăm bài', 'Hoàn thành 200 bài học', 'book', C.lessons, 'lessonsTotal', 200, 'bài'),
  def('track-complete-nang-cao', 'bai-hoc', 4, 'Bao lên cao', 'Hoàn thành toàn bộ tầng Nâng cao (117 bài)', 'check', C.lessons, 'trackLessonsNangCao', 117, 'bài'),
  def('track-complete-bct', 'bai-hoc', 4, 'Bao thương trường', 'Hoàn thành toàn bộ tầng BCT (117 bài)', 'check', C.lessons, 'trackLessonsBct', 117, 'bài'),
  def('track-lessons-351', 'bai-hoc', 5, 'Bao toàn tài', 'Hoàn thành cả 3 tầng — 351 bài', 'crown', C.lessons, 'trackLessonsTotal', 351, 'bài'),

  // ── Nhóm 5 · Ôn tập FSRS (6) ───────────────────────────────────────────
  def('reviews-50', 'on-tap', 1, 'Trí nhớ bền bỉ', 'Ôn tập 50 lượt thẻ', 'repeat', C.review, 'reviewsTotal', 50, 'lượt'),
  def('reviews-200', 'on-tap', 2, 'Bao ôn đều', 'Ôn tập 200 lượt thẻ', 'repeat', C.review, 'reviewsTotal', 200, 'lượt'),
  def('reviews-500', 'on-tap', 3, 'Bao trí tuệ', 'Ôn tập 500 lượt thẻ', 'repeat', C.review, 'reviewsTotal', 500, 'lượt'),
  def('reviews-1000', 'on-tap', 3, 'Bao nghìn lượt', 'Ôn tập 1.000 lượt thẻ', 'repeat', C.review, 'reviewsTotal', 1000, 'lượt'),
  def('reviews-2500', 'on-tap', 4, 'Bao siêu trí nhớ', 'Ôn tập 2.500 lượt thẻ', 'repeat', C.review, 'reviewsTotal', 2500, 'lượt'),
  def('reviews-5000', 'on-tap', 5, 'Bao nhớ mãi', 'Ôn tập 5.000 lượt thẻ', 'repeat', C.review, 'reviewsTotal', 5000, 'lượt'),

  // ── Nhóm 6 · Hành trình 34 ngày (8) ────────────────────────────────────
  def('journey-5', 'hanh-trinh', 1, 'Bao khởi hành', 'Hoàn thành 5 ngày trên bản đồ', 'map', C.journey, 'journeyPlaces', 5, 'ngày'),
  def('journey-10', 'hanh-trinh', 2, 'Bao dọc đường', 'Hoàn thành 10 ngày trên bản đồ', 'map', C.journey, 'journeyPlaces', 10, 'ngày'),
  def('journey-17', 'hanh-trinh', 2, 'Bao nửa chặng', 'Hoàn thành 17 ngày — nửa hành trình', 'map', C.journey, 'journeyPlaces', 17, 'ngày'),
  def('journey-beijing', 'hanh-trinh', 3, 'Bao tới Bắc Kinh', 'Hoàn thành ngày 24 — Bắc Kinh', 'map', C.journey, 'journeyDay24', 1),
  def('journey-28-topics', 'hanh-trinh', 3, 'Bao khắp Trung Hoa', 'Hoàn thành đủ 28 địa điểm học của một tầng', 'map', C.journey, 'journeyTopicPlaces', 28, 'điểm'),
  def('journey-34', 'hanh-trinh', 4, 'Bao trọn bản đồ', 'Hoàn thành 34 ngày trên bản đồ', 'map', C.journey, 'journeyPlaces', 34, 'ngày'),
  def('journey-finish', 'hanh-trinh', 4, 'Bao về đích', 'Hoàn thành ngày 34 — Lhasa, về đích!', 'map', C.journey, 'journeyDay34', 1),
  def('journey-3-tracks', 'hanh-trinh', 5, 'Bao ba vòng Trung Hoa', 'Về đích hành trình ở cả 3 tầng', 'map', C.journey, 'journeyTracksFinished', 3, 'tầng'),

  // ── Nhóm 7 · Kỹ năng (17) ──────────────────────────────────────────────
  def('listen-20', 'ky-nang', 1, 'Bao nghe được', 'Nghe đúng 20 câu', 'listen', C.listen, 'listeningCorrect', 20, 'câu'),
  def('listen-50', 'ky-nang', 2, 'Bao tai thính', 'Nghe đúng 50 câu', 'listen', C.listen, 'listeningCorrect', 50, 'câu'),
  def('listen-200', 'ky-nang', 3, 'Bao nghe như gió', 'Nghe đúng 200 câu', 'listen', C.listen, 'listeningCorrect', 200, 'câu'),
  def('listen-500', 'ky-nang', 4, 'Bao tai vàng', 'Nghe đúng 500 câu', 'listen', C.listen, 'listeningCorrect', 500, 'câu'),
  def('speak-best-80', 'ky-nang', 2, 'Bao nói hay', 'Đạt 80 điểm một lượt nói', 'mic', C.speak, 'speakingBest', 80, 'điểm'),
  def('speak-best-95', 'ky-nang', 3, 'Bao nói chuẩn', 'Đạt 95 điểm một lượt nói', 'mic', C.speak, 'speakingBest', 95, 'điểm'),
  def('speak-high-10', 'ky-nang', 3, 'Bao tự tin nói', 'Đạt 80+ điểm ở 10 lượt nói', 'mic', C.speak, 'speakingHighCount', 10, 'lượt'),
  def('speak-high-50', 'ky-nang', 4, 'Bao phát thanh viên', 'Đạt 80+ điểm ở 50 lượt nói', 'mic', C.speak, 'speakingHighCount', 50, 'lượt'),
  def('read-5', 'ky-nang', 1, 'Bao mọt sách', 'Đọc xong 5 bài đọc', 'read', C.read, 'readingsTotal', 5, 'bài'),
  def('read-20', 'ky-nang', 2, 'Bao đọc vanh vách', 'Đọc xong 20 bài đọc', 'read', C.read, 'readingsTotal', 20, 'bài'),
  def('read-track-32', 'ky-nang', 3, 'Bao đọc hết tầng', 'Đọc đủ 32 bài đọc của một tầng', 'read', C.read, 'readingsMaxTrack', 32, 'bài'),
  def('read-96', 'ky-nang', 4, 'Bao thư viện', 'Đọc xong 96 bài đọc — cả 3 tầng', 'read', C.read, 'readingsTotal', 96, 'bài'),
  def('write-20', 'ky-nang', 1, 'Bao tập viết', 'Viết xong 20 chữ Hán', 'write', C.write, 'writingCorrect', 20, 'chữ'),
  def('write-50', 'ky-nang', 2, 'Bao khéo tay', 'Viết xong 50 chữ Hán', 'write', C.write, 'writingCorrect', 50, 'chữ'),
  def('write-200', 'ky-nang', 3, 'Bao thư pháp', 'Viết xong 200 chữ Hán', 'write', C.write, 'writingCorrect', 200, 'chữ'),
  def('write-500', 'ky-nang', 4, 'Bao nét vàng', 'Viết xong 500 chữ Hán', 'write', C.write, 'writingCorrect', 500, 'chữ'),
  def('write-1000', 'ky-nang', 5, 'Bao đại thư pháp', 'Viết xong 1.000 chữ Hán', 'write', C.write, 'writingCorrect', 1000, 'chữ'),

  // ── Nhóm 8 · Sưu tầm & Sở hữu (19) ─────────────────────────────────────
  def('shop-first-buy', 'suu-tam', 1, 'Bao sắm sửa', 'Mua món đồ đầu tiên', 'shop', C.shop, 'ownedTotal', 1, 'món'),
  def('shop-first-car', 'suu-tam', 1, 'Bao có xe', 'Sở hữu chiếc xe đầu tiên', 'shop', C.shop, 'ownedCars', 1, 'xe'),
  def('shop-first-equip', 'suu-tam', 1, 'Bao lên đồ', 'Gắn món đầu tiên lên Bao', 'sparkle', C.shop, 'anyEquipped', 1),
  def('shop-first-house', 'suu-tam', 2, 'Bao có nhà', 'Sở hữu ngôi nhà đầu tiên', 'shop', C.shop, 'ownedHouses', 1, 'nhà'),
  def('shop-wearable-5', 'suu-tam', 2, 'Bao có gu', 'Sở hữu 5 món mặc được', 'shop', C.shop, 'ownedWearable', 5, 'món'),
  def('shop-wearable-10', 'suu-tam', 2, 'Bao sành điệu', 'Sở hữu 10 món mặc được', 'shop', C.shop, 'ownedWearable', 10, 'món'),
  def('shop-set-school', 'suu-tam', 2, 'Bao học sinh', 'Đủ bộ Học sinh (đồng phục + ba lô cam)', 'shop', C.shop, 'setSchool', 1),
  def('shop-house-car', 'suu-tam', 2, 'Bao an cư', 'Có cả nhà và xe', 'shop', C.shop, 'hasHouseAndCar', 1),
  def('shop-wardrobe-5', 'suu-tam', 2, 'Bao đổi phong cách', 'Mặc đủ 5 ngăn tủ cùng lúc', 'sparkle', C.shop, 'wardrobeSlotsFilled', 5, 'ngăn'),
  def('shop-wearable-20', 'suu-tam', 3, 'Bao tủ đầy', 'Sở hữu 20 món mặc được', 'shop', C.shop, 'ownedWearable', 20, 'món'),
  def('shop-castle', 'suu-tam', 3, 'Bao có lâu đài', 'Sở hữu Lâu đài — món đắt nhất Tiệm', 'crown', C.shop, 'hasCastle', 1),
  def('shop-crown', 'suu-tam', 3, 'Bao vương giả', 'Sở hữu Vương miện', 'crown', C.shop, 'hasCrown', 1),
  def('shop-set-kungfu', 'suu-tam', 3, 'Bao võ lâm', 'Đủ bộ Kung Fu (áo + giày vải)', 'shop', C.shop, 'setKungfu', 1),
  def('shop-set-hanfu', 'suu-tam', 3, 'Bao cổ phong', 'Đủ bộ Cổ phong (hán phục + trâm ngọc)', 'shop', C.shop, 'setHanfu', 1),
  def('shop-bg-7', 'suu-tam', 3, 'Bao đổi cảnh', 'Sở hữu cả 7 phong nền', 'shop', C.shop, 'ownedBackgrounds', 7, 'nền'),
  def('shop-wearable-35', 'suu-tam', 4, 'Bao kho đồ', 'Sở hữu 35 món mặc được', 'shop', C.shop, 'ownedWearable', 35, 'món'),
  def('shop-wearable-51', 'suu-tam', 4, 'Bao trọn tủ', 'Sở hữu cả 51 món mặc được', 'shop', C.shop, 'ownedWearable', 51, 'món'),
  def('shop-cars-6', 'suu-tam', 4, 'Bao đội xe', 'Sở hữu cả 6 phương tiện', 'shop', C.shop, 'ownedCars', 6, 'xe'),
  def('shop-houses-6', 'suu-tam', 4, 'Bao địa ốc', 'Sở hữu cả 6 ngôi nhà', 'shop', C.shop, 'ownedHouses', 6, 'nhà'),
  def('fish-river-30', 'suu-tam', 3, 'Ngư Vương Sông Hồ', 'Sưu tầm đủ 30 loài Cá Sông trong Sổ Cá', 'star', C.journey, 'fishRiverUnlocked', 30, 'loài'),
  def('fish-sea-51', 'suu-tam', 4, 'Bá Chủ Bắc Minh', 'Sưu tầm đủ 51 loài Cá Biển (gồm 鲲) trong Sổ Cá', 'crown', C.xp, 'fishSeaUnlocked', 51, 'loài'),

  // ── Nhóm 9 · Kinh tế Xu (11) ───────────────────────────────────────
  def('xu-earned-500', 'kinh-te', 1, 'Bao biết kiếm', 'Kiếm tổng cộng 500 Xu', 'coin', C.xu, 'xuEarned', 500, 'Xu'),
  def('xu-earned-2000', 'kinh-te', 2, 'Bao khéo kiếm', 'Kiếm tổng cộng 2.000 Xu', 'coin', C.xu, 'xuEarned', 2000, 'Xu'),
  def('xu-earned-5000', 'kinh-te', 3, 'Bao giàu dần', 'Kiếm tổng cộng 5.000 Xu', 'coin', C.xu, 'xuEarned', 5000, 'Xu'),
  def('xu-earned-10000', 'kinh-te', 4, 'Bao phú hộ', 'Kiếm tổng cộng 10.000 Xu', 'coin', C.xu, 'xuEarned', 10000, 'Xu'),
  def('xu-earned-25000', 'kinh-te', 5, 'Bao đại phú', 'Kiếm tổng cộng 25.000 Xu', 'coin', C.xu, 'xuEarned', 25000, 'Xu'),
  def('xu-spent-500', 'kinh-te', 1, 'Bao biết tiêu', 'Tiêu tổng cộng 500 Xu', 'coin', C.xu, 'xuSpent', 500, 'Xu'),
  def('xu-spent-2000', 'kinh-te', 2, 'Bao chịu chi', 'Tiêu tổng cộng 2.000 Xu', 'coin', C.xu, 'xuSpent', 2000, 'Xu'),
  def('xu-spent-5000', 'kinh-te', 3, 'Bao mạnh tay', 'Tiêu tổng cộng 5.000 Xu', 'coin', C.xu, 'xuSpent', 5000, 'Xu'),
  def('xu-spent-15000', 'kinh-te', 4, 'Bao vung tay', 'Tiêu tổng cộng 15.000 Xu', 'coin', C.xu, 'xuSpent', 15000, 'Xu'),
  def('gift-first', 'kinh-te', 1, 'Bao có lộc', 'Dùng mã quà lần đầu', 'sparkle', C.xu, 'giftCount', 1, 'mã'),
  def('xu-peak-5000', 'kinh-te', 3, 'Bao két sắt', 'Số dư đạt 5.000 Xu', 'lock', C.xu, 'peakCoins', 5000, 'Xu'),

  // ── Nhóm 10 · Bạn bè (4) ───────────────────────────────────────────────
  def('friends-1', 'ban-be', 1, 'Bao kết bạn', 'Có người bạn đầu tiên', 'heart', C.friends, 'friendCount', 1, 'bạn'),
  def('friends-3', 'ban-be', 2, 'Bao có hội', 'Có 3 người bạn', 'heart', C.friends, 'friendCount', 3, 'bạn'),
  def('friends-5', 'ban-be', 2, 'Bao hoà đồng', 'Có 5 người bạn', 'heart', C.friends, 'friendCount', 5, 'bạn'),
  def('friends-10', 'ban-be', 3, 'Bao nổi tiếng', 'Có 10 người bạn', 'heart', C.friends, 'friendCount', 10, 'bạn'),

  // ── Nhóm 11 · Đặc biệt & Meta (11) ─────────────────────────────────────
  def('special-night-5', 'dac-biet', 2, 'Bao cú đêm', 'Học sau 23 giờ — 5 lần', 'sparkle', C.special, 'nightSessions', 5, 'lần'),
  def('special-early-5', 'dac-biet', 2, 'Bao dậy sớm', 'Học trước 6 giờ sáng — 5 lần', 'sparkle', C.special, 'earlySessions', 5, 'lần'),
  def('special-comeback-1', 'dac-biet', 2, 'Bao tái xuất', 'Quay lại học sau 7 ngày nghỉ', 'repeat', C.special, 'comebackCount', 1, 'lần'),
  def('special-perfect-day-1', 'dac-biet', 2, 'Bao ngày hoàn hảo', 'Học đủ 4 loại bài trong 1 ngày', 'check', C.special, 'perfectDayCount', 1, 'ngày'),
  def('special-goal-7', 'dac-biet', 2, 'Bao đúng hẹn', 'Đạt mục tiêu ngày 7 lần', 'target', C.special, 'dailyGoalMetCount', 7, 'lần'),
  def('meta-unlock-10', 'dac-biet', 2, 'Bao góp nhặt', 'Mở khoá 10 thành tựu khác', 'star', C.special, 'unlockedOthers', 10, 'huy hiệu'),
  def('special-comeback-3', 'dac-biet', 3, 'Bao không bỏ cuộc', 'Quay lại học sau nghỉ dài — 3 lần', 'repeat', C.special, 'comebackCount', 3, 'lần'),
  def('meta-unlock-30', 'dac-biet', 3, 'Bao thợ săn huy hiệu', 'Mở khoá 30 thành tựu khác', 'star', C.special, 'unlockedOthers', 30, 'huy hiệu'),
  def('special-perfect-day-7', 'dac-biet', 4, 'Bao tuần hoàn hảo', 'Có 7 ngày hoàn hảo', 'check', C.special, 'perfectDayCount', 7, 'ngày'),
  def('meta-unlock-60', 'dac-biet', 4, 'Bao sưu tập gia', 'Mở khoá 60 thành tựu khác', 'star', C.special, 'unlockedOthers', 60, 'huy hiệu'),
  def('meta-unlock-100', 'dac-biet', 5, 'Bao huyền thoại', 'Mở khoá 100 thành tựu khác', 'crown', C.special, 'unlockedOthers', 100, 'huy hiệu'),
];

export const ACHIEVEMENT_BY_ID = new Map(ACHIEVEMENTS.map((a) => [a.id, a]));

export function getAchievement(id: string): AchievementDef | undefined {
  return ACHIEVEMENT_BY_ID.get(id);
}

// ── Nạp meta cả 3 giáo trình (lười, cache) ────────────────────────────────

export type TrackKey = 'co-ban' | 'nang-cao' | 'bct';
export type CurriculaMap = Record<TrackKey, CurriculumMeta | null>;

const EMPTY_CURRICULA: CurriculaMap = { 'co-ban': null, 'nang-cao': null, bct: null };
let curriculaCache: CurriculaMap | null = null;
let curriculaPromise: Promise<CurriculaMap> | null = null;

const TRACK_FILES: Record<TrackKey, string> = {
  'co-ban': 'content/curriculum.json',
  'nang-cao': 'content/curriculum-nang-cao.json',
  bct: 'content/curriculum-bct.json',
};

/** Nạp meta 3 tầng (fetch file tĩnh). Lỗi/thiếu file → tầng đó null (metric = 0). */
export function loadAllCurricula(): Promise<CurriculaMap> {
  if (curriculaCache) return Promise.resolve(curriculaCache);
  if (!curriculaPromise) {
    curriculaPromise = (async () => {
      const base = import.meta.env.BASE_URL || '/';
      const out: CurriculaMap = { ...EMPTY_CURRICULA };
      await Promise.all(
        (Object.keys(TRACK_FILES) as TrackKey[]).map(async (track) => {
          try {
            if (typeof fetch !== 'function') return;
            const res = await fetch(`${base}${TRACK_FILES[track]}`);
            if (res.ok) out[track] = (await res.json()) as CurriculumMeta;
          } catch {
            /* giữ null — metric của tầng này tính 0 */
          }
        }),
      );
      curriculaCache = out;
      return out;
    })();
  }
  return curriculaPromise;
}

/** Bản đã cache (chưa nạp xong → mọi tầng null). */
export function getCurriculaSync(): CurriculaMap {
  return curriculaCache ?? EMPTY_CURRICULA;
}

/** Hook cho unit test: bơm meta giả, bỏ qua fetch. */
export function setCurriculaForTests(map: CurriculaMap | null): void {
  curriculaCache = map;
  curriculaPromise = null;
}

// ── Tính số liệu ───────────────────────────────────────────────────────────

/** Gỡ tiền tố tầng khỏi id (bản sao cục bộ của contentLoader.stripTrackPrefix
 *  để tránh vòng import achievements → contentLoader → srsEngine). */
function stripTrackPrefix(id: string): string {
  const story = id.match(/^story-(nc|bc)-(.+)$/);
  if (story) return `story-${story[2]}`;
  const reading = id.match(/^r-(nc|bc)-(.+)$/);
  if (reading) return `r-${reading[2]}`;
  return id.replace(/^(nc|bc)-/, '');
}

function trackOfLessonId(id: string): TrackKey {
  if (id.startsWith('nc-') || id.includes('-nc-')) return 'nang-cao';
  if (id.startsWith('bc-') || id.includes('-bc-')) return 'bct';
  return 'co-ban';
}

const STAGE_TEST_IDS: Record<TrackKey, string[]> = {
  'co-ban': ['stage-1-test', 'stage-2-test', 'stage-3-test', 'stage-4-test'],
  'nang-cao': ['nc-stage-1-test', 'nc-stage-2-test', 'nc-stage-3-test', 'nc-stage-4-test'],
  bct: ['bc-stage-1-test', 'bc-stage-2-test', 'bc-stage-3-test', 'bc-stage-4-test'],
};

const WEARABLE_SLOTS = new Set(['hat', 'outfit', 'glasses', 'prop', 'shoes']);

export type AchievementStats = Record<string, number>;

/**
 * Dựng bảng số liệu từ progress + meta 3 tầng. `unlockedCount` là số thành
 * tựu ĐÃ mở trước lượt đánh giá này — dùng cho metric 'unlockedOthers'
 * ("mở N thành tựu KHÁC": mọi cái đã mở đều là "cái khác" với một cái đang khoá).
 */
export function buildAchievementStats(
  progress: ProgressRecord,
  curricula: CurriculaMap,
  unlockedCount: number,
): AchievementStats {
  const completed = new Set(progress.completedLessons ?? []);
  const stories = new Set(progress.completedStories ?? []);

  const stats: AchievementStats = {
    lessonsTotal: completed.size,
    dialogueLessons: 0,
    dailyGoalMetCount: progress.dailyGoalMetCount ?? 0,
    reviewsTotal: progress.totalReviews ?? 0,
    streakBest: progress.bestStreak ?? 0,
    xpTotal: progress.xp ?? 0,
    trackIntroDone: completed.has('nc-t0-nen-tang') || completed.has('bc-t0-nen-tang') ? 1 : 0,
    listeningCorrect: progress.listeningCorrect ?? 0,
    writingCorrect: progress.writingCorrect ?? 0,
    speakingBest: progress.speakingBest ?? 0,
    speakingHighCount: progress.speakingHighCount ?? 0,
    xuEarned: progress.xuEarnedTotal ?? progress.totalCoinsEarned ?? 0,
    xuSpent: progress.xuSpentTotal ?? 0,
    peakCoins: progress.peakCoins ?? 0,
    giftCount: (progress.redeemedCodes ?? []).length,
    friendCount: progress.friendCount ?? 0,
    nightSessions: progress.nightSessions ?? 0,
    earlySessions: progress.earlySessions ?? 0,
    comebackCount: progress.comebackCount ?? 0,
    perfectDayCount: progress.perfectDayCount ?? 0,
    unlockedOthers: unlockedCount,
  };

  for (const id of completed) {
    if (stripTrackPrefix(id).endsWith('-giao-tiep')) stats.dialogueLessons += 1;
  }

  // Theo tầng: bài chủ đề + kiểm tra chặng + bài đọc + hành trình.
  let trackLessonsTotal = 0;
  let stageTestsMax = 0;
  let readingsTotal = 0;
  let readingsMaxTrack = 0;
  let journeyPlaces = 0;
  let journeyTopicPlaces = 0;
  let journeyDay24 = 0;
  let journeyDay34 = 0;
  let journeyTracksFinished = 0;

  const trackStatKey: Record<TrackKey, string> = {
    'co-ban': 'trackLessonsCoBan',
    'nang-cao': 'trackLessonsNangCao',
    bct: 'trackLessonsBct',
  };

  (Object.keys(TRACK_FILES) as TrackKey[]).forEach((track) => {
    const meta = curricula[track];
    const testsDone = STAGE_TEST_IDS[track].filter((id) => completed.has(id)).length;
    stageTestsMax = Math.max(stageTestsMax, testsDone);

    // Bài đọc của tầng: bài '-doc' trong completedLessons + chương truyện của tầng.
    let readings = 0;
    for (const id of completed) {
      if (trackOfLessonId(id) === track && stripTrackPrefix(id).endsWith('-doc')) readings += 1;
    }
    for (const id of stories) {
      if (trackOfLessonId(id) === track) readings += 1;
    }
    readingsTotal += readings;
    readingsMaxTrack = Math.max(readingsMaxTrack, readings);

    if (!meta) {
      stats[trackStatKey[track]] = testsDone;
      trackLessonsTotal += testsDone;
      return;
    }
    const topicLessonIds = meta.stages.flatMap((s) => s.topics.flatMap((t) => t.lessonIds));
    const topicsDone = topicLessonIds.filter((id) => completed.has(id)).length;
    const trackLessons = topicsDone + testsDone;
    stats[trackStatKey[track]] = trackLessons;
    trackLessonsTotal += trackLessons;

    const doneTopicIds = completedTopicIds(meta, completed);
    const nodes = buildJourney(meta);
    let places = 0;
    let topicPlaces = 0;
    for (const node of nodes) {
      if (!isNodeDone(node, completed, doneTopicIds)) continue;
      places += 1;
      if (node.kind === 'topic') topicPlaces += 1;
      if (node.day === 24) journeyDay24 = 1;
      if (node.day === 34) {
        journeyDay34 = 1;
        journeyTracksFinished += 1;
      }
    }
    journeyPlaces = Math.max(journeyPlaces, places);
    journeyTopicPlaces = Math.max(journeyTopicPlaces, topicPlaces);
  });

  stats.trackLessonsTotal = trackLessonsTotal;
  stats.stageTestsMax = stageTestsMax;
  stats.readingsTotal = readingsTotal;
  stats.readingsMaxTrack = readingsMaxTrack;
  stats.journeyPlaces = journeyPlaces;
  stats.journeyTopicPlaces = journeyTopicPlaces;
  stats.journeyDay24 = journeyDay24;
  stats.journeyDay34 = journeyDay34;
  stats.journeyTracksFinished = journeyTracksFinished;

  // Sưu tầm & tủ đồ — suy từ danh mục Tiệm + đồ đang sở hữu/đang mặc.
  const owned = getOwnedItemIds(progress);
  const slotOf = new Map(SHOP_CATALOG.map((item) => [item.id, item.slot]));
  let cars = 0;
  let houses = 0;
  let backgrounds = 0;
  let wearable = 0;
  for (const id of owned) {
    const slot = slotOf.get(id);
    if (!slot) continue;
    if (slot === 'xe') cars += 1;
    else if (slot === 'nha') houses += 1;
    else if (slot === 'bg') backgrounds += 1;
    if (WEARABLE_SLOTS.has(slot)) wearable += 1;
  }
  const wardrobe = resolveWardrobe(progress);
  const slotsFilled = (['hat', 'outfit', 'glasses', 'prop', 'shoes'] as const).filter(
    (slot) => wardrobe[slot] && wardrobe[slot] !== 'none',
  ).length;
  stats.ownedTotal = owned.size;
  stats.ownedCars = cars;
  stats.ownedHouses = houses;
  stats.ownedBackgrounds = backgrounds;
  stats.ownedWearable = wearable;
  stats.wardrobeSlotsFilled = slotsFilled;
  stats.anyEquipped = slotsFilled >= 1 || (progress.equippedAccessory && progress.equippedAccessory !== 'none') ? 1 : 0;
  stats.hasCastle = owned.has('lau-dai') ? 1 : 0;
  stats.hasCrown = owned.has('crown') ? 1 : 0;
  stats.setSchool = owned.has('school-uniform') && owned.has('orange-backpack') ? 1 : 0;
  stats.setKungfu = owned.has('kungfu-set') && owned.has('kungfu-cloth-shoes') ? 1 : 0;
  stats.setHanfu = owned.has('hanfu-set') && owned.has('jade-hairpin') ? 1 : 0;
  stats.hasHouseAndCar = houses >= 1 && cars >= 1 ? 1 : 0;
  const fishDex = new Set(progress.fishDexIds ?? []);
  stats.fishRiverUnlocked = Array.from(fishDex).filter((id) => id.startsWith('rv_')).length;
  stats.fishSeaUnlocked = Array.from(fishDex).filter((id) => id.startsWith('se_')).length;

  return stats;
}

// ── Đánh giá mở khoá (thuần) ───────────────────────────────────────────────

export function statOf(a: AchievementDef, stats: AchievementStats): number {
  return stats[a.metric] ?? 0;
}

/** Các thành tựu ĐỦ điều kiện nhưng chưa mở. Thứ tự: tầng thấp → cao, rồi theo danh mục. */
export function evaluateAchievements(stats: AchievementStats, alreadyUnlocked: Set<string>): AchievementDef[] {
  return ACHIEVEMENTS.filter((a) => !alreadyUnlocked.has(a.id) && statOf(a, stats) >= a.threshold).sort(
    (x, y) => x.tier - y.tier || ACHIEVEMENTS.indexOf(x) - ACHIEVEMENTS.indexOf(y),
  );
}

export type AchievementState = 'unlocked' | 'in-progress' | 'locked';

export interface AchievementView {
  def: AchievementDef;
  state: AchievementState;
  current: number;
  /** Dòng trạng thái hiện dưới tên huy hiệu. */
  label: string;
  /** 0–1 cho thanh tiến độ. */
  ratio: number;
}

export function formatCount(n: number): string {
  return n.toLocaleString('vi-VN');
}

export function achievementView(a: AchievementDef, stats: AchievementStats, unlocked: Set<string>): AchievementView {
  const current = statOf(a, stats);
  if (unlocked.has(a.id)) {
    return { def: a, state: 'unlocked', current, label: 'Đã mở khoá', ratio: 1 };
  }
  if (current > 0) {
    const unit = a.unit ? ` ${a.unit}` : '';
    return {
      def: a,
      state: 'in-progress',
      current,
      label: `Đang dở · ${formatCount(current)}/${formatCount(a.threshold)}${unit}`,
      ratio: Math.min(1, current / a.threshold),
    };
  }
  return { def: a, state: 'locked', current, label: `Chưa mở · ${a.condition}`, ratio: 0 };
}

/** Tổng thưởng đã nhận từ các thành tựu đã mở (để hiện ở đầu panel). */
export function totalAchievementRewards(unlocked: Set<string>): { xp: number; coins: number } {
  let xp = 0;
  let coins = 0;
  for (const id of unlocked) {
    const a = ACHIEVEMENT_BY_ID.get(id);
    if (!a) continue;
    xp += TIER_REWARDS[a.tier].xp;
    coins += TIER_REWARDS[a.tier].coins;
  }
  return { xp, coins };
}

/**
 * Thứ tự trưng bày showcase: huy hiệu T5 (nếu có) vào Ô GIỮA + phát sáng,
 * các huy hiệu còn lại giữ nguyên thứ tự ghim.
 */
export function arrangeShowcase(ids: string[]): string[] {
  const valid = ids.filter((id) => ACHIEVEMENT_BY_ID.has(id)).slice(0, 3);
  if (valid.length < 2) return valid;
  const t5Index = valid.findIndex((id) => ACHIEVEMENT_BY_ID.get(id)!.tier === 5);
  if (t5Index === -1 || t5Index === 1) return valid;
  const copy = [...valid];
  const [t5] = copy.splice(t5Index, 1);
  copy.splice(1, 0, t5);
  return copy;
}
