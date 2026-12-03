import { describe, expect, it } from 'vitest';
import 'fake-indexeddb/auto';
import {
  ACHIEVEMENTS,
  TIER_REWARDS,
  achievementView,
  arrangeShowcase,
  buildAchievementStats,
  evaluateAchievements,
  totalAchievementRewards,
  type CurriculaMap,
} from './achievements';
import { createDefaultProgress } from './srsEngine';
import type { CurriculumMeta, TopicMeta } from '../types/curriculum';
import type { ProgressRecord } from './db';

function fakeCurriculum(prefix = ''): CurriculumMeta {
  const topics: TopicMeta[] = Array.from({ length: 28 }, (_, i) => ({
    id: i,
    stage: 1,
    title: `Chủ đề ${i}`,
    subtitle: '',
    ready: true,
    lessonIds: [
      ...(i === 0 ? [`${prefix}t0-nen-tang`] : []),
      `${prefix}t${i}-giao-tiep`,
      `${prefix}t${i}-doc`,
      `${prefix}t${i}-nghe`,
      `${prefix}t${i}-viet`,
    ],
  }));
  return {
    stages: [
      {
        id: 1,
        title: 'Chặng 1',
        subtitle: '',
        colorToken: '',
        grammarNotes: [],
        storyChapter: { title: '', teaserVi: '' },
        topics,
      },
    ],
  };
}

const NO_CURRICULA: CurriculaMap = { 'co-ban': null, 'nang-cao': null, bct: null };

function progressWith(patch: Partial<ProgressRecord>): ProgressRecord {
  return { ...createDefaultProgress(), ...patch };
}

describe('danh mục 111 thành tựu (109 gốc + 2 sưu tầm Sổ Cá)', () => {
  it('đủ 111 cái, id không trùng, chia tầng đúng 20/30/29/23/9', () => {
    expect(ACHIEVEMENTS.length).toBe(111);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(111);
    const byTier = [1, 2, 3, 4, 5].map((t) => ACHIEVEMENTS.filter((a) => a.tier === t).length);
    expect(byTier).toEqual([20, 30, 29, 23, 9]);
  });

  it('chia nhóm đúng 5/9/7/12/6/8/17/21/11/4/11', () => {
    const counts = Object.fromEntries(
      ['khoi-dau', 'chuoi-ngay', 'xp', 'bai-hoc', 'on-tap', 'hanh-trinh', 'ky-nang', 'suu-tam', 'kinh-te', 'ban-be', 'dac-biet'].map(
        (g) => [g, ACHIEVEMENTS.filter((a) => a.group === g).length],
      ),
    );
    expect(counts).toEqual({
      'khoi-dau': 5,
      'chuoi-ngay': 9,
      xp: 7,
      'bai-hoc': 12,
      'on-tap': 6,
      'hanh-trinh': 8,
      'ky-nang': 17,
      'suu-tam': 21,
      'kinh-te': 11,
      'ban-be': 4,
      'dac-biet': 11,
    });
  });

  it('thưởng theo tầng đúng bảng đã duyệt', () => {
    expect(TIER_REWARDS).toEqual({
      1: { xp: 10, coins: 10 },
      2: { xp: 25, coins: 30 },
      3: { xp: 50, coins: 80 },
      4: { xp: 150, coins: 250 },
      5: { xp: 500, coins: 1000 },
    });
  });
});

describe('đánh giá mở khoá (thuần)', () => {
  it('đạt ngưỡng streak thì mở đúng bậc, chưa đạt thì không', () => {
    const stats = buildAchievementStats(progressWith({ bestStreak: 30 }), NO_CURRICULA, 0);
    const fresh = evaluateAchievements(stats, new Set()).map((a) => a.id);
    expect(fresh).toEqual(expect.arrayContaining(['streak-3', 'streak-7', 'streak-14', 'streak-30']));
    expect(fresh).not.toContain('streak-60');
  });

  it('đã mở rồi thì không mở lại', () => {
    const stats = buildAchievementStats(progressWith({ bestStreak: 30 }), NO_CURRICULA, 4);
    const already = new Set(['streak-3', 'streak-7', 'streak-14', 'streak-30']);
    const fresh = evaluateAchievements(stats, already).map((a) => a.id);
    expect(fresh.filter((id) => id.startsWith('streak-'))).toEqual([]);
  });

  it('tiến độ khoá tính đúng: đang dở hiện x/y, chưa bắt đầu hiện điều kiện', () => {
    const def30 = ACHIEVEMENTS.find((a) => a.id === 'streak-30')!;
    const stats12 = buildAchievementStats(progressWith({ bestStreak: 12 }), NO_CURRICULA, 0);
    const view = achievementView(def30, stats12, new Set());
    expect(view.state).toBe('in-progress');
    expect(view.label).toBe('Đang dở · 12/30 ngày');
    expect(view.ratio).toBeCloseTo(0.4);

    const stats0 = buildAchievementStats(progressWith({ bestStreak: 0 }), NO_CURRICULA, 0);
    const locked = achievementView(def30, stats0, new Set());
    expect(locked.state).toBe('locked');
    expect(locked.label).toContain('Chưa mở');
    expect(locked.label).toContain('30 ngày liên tiếp');
  });

  it('meta "mở N thành tựu khác" đếm theo số đã mở trước đó', () => {
    const stats = buildAchievementStats(progressWith({}), NO_CURRICULA, 10);
    const already = new Set(ACHIEVEMENTS.slice(0, 10).map((a) => a.id));
    const fresh = evaluateAchievements(stats, already).map((a) => a.id);
    expect(fresh).toContain('meta-unlock-10');
    expect(fresh).not.toContain('meta-unlock-30');
  });
});

describe('số liệu theo tầng + hành trình (meta giả)', () => {
  const curricula: CurriculaMap = { 'co-ban': fakeCurriculum(''), 'nang-cao': fakeCurriculum('nc-'), bct: null };

  it('hoàn thành trọn tầng Cơ bản (113 bài chủ đề + 4 kiểm tra) = 117', () => {
    const meta = fakeCurriculum('');
    const allLessons = meta.stages.flatMap((s) => s.topics.flatMap((t) => t.lessonIds));
    const p = progressWith({
      completedLessons: [...allLessons, 'stage-1-test', 'stage-2-test', 'stage-3-test', 'stage-4-test'],
      completedStories: ['story-c1', 'story-c2', 'story-c3', 'story-c4'],
    });
    const stats = buildAchievementStats(p, curricula, 0);
    expect(stats.trackLessonsCoBan).toBe(117);
    expect(stats.readingsMaxTrack).toBe(32); // 28 bài -doc + 4 chương truyện
    expect(stats.journeyPlaces).toBe(34);
    expect(stats.journeyDay34).toBe(1);
    const fresh = evaluateAchievements(stats, new Set()).map((a) => a.id);
    expect(fresh).toEqual(
      expect.arrayContaining(['track-complete-co-ban', 'read-track-32', 'journey-34', 'journey-finish', 'stage-tests-4']),
    );
    expect(fresh).not.toContain('track-lessons-351');
  });

  it('Bài 0 của tầng Nâng cao mở "Bao xuyên tầng"', () => {
    const p = progressWith({ completedLessons: ['nc-t0-nen-tang'] });
    const stats = buildAchievementStats(p, curricula, 0);
    expect(stats.trackIntroDone).toBe(1);
    expect(evaluateAchievements(stats, new Set()).map((a) => a.id)).toContain('track-intro');
  });

  it('bài hội thoại đếm qua id đã gỡ tiền tố tầng', () => {
    const p = progressWith({ completedLessons: ['t1-giao-tiep', 'nc-t2-giao-tiep', 'bc-t3-doc'] });
    const stats = buildAchievementStats(p, curricula, 0);
    expect(stats.dialogueLessons).toBe(2);
    expect(stats.lessonsTotal).toBe(3);
  });
});

describe('sưu tầm + showcase', () => {
  it('sở hữu lâu đài/vương miện/xe suy ra đúng từ Tiệm', () => {
    const p = progressWith({ ownedItems: ['lau-dai', 'crown', 'xe-dap'] });
    const stats = buildAchievementStats(p, NO_CURRICULA, 0);
    expect(stats.hasCastle).toBe(1);
    expect(stats.hasCrown).toBe(1);
    expect(stats.ownedCars).toBe(1);
    const fresh = evaluateAchievements(stats, new Set()).map((a) => a.id);
    expect(fresh).toEqual(expect.arrayContaining(['shop-castle', 'shop-crown', 'shop-first-car', 'shop-first-buy']));
  });

  it('showcase: huy hiệu T5 tự vào ô giữa', () => {
    expect(arrangeShowcase(['xp-100', 'streak-365', 'xp-500'])).toEqual(['xp-100', 'streak-365', 'xp-500']);
    expect(arrangeShowcase(['streak-365', 'xp-100', 'xp-500'])).toEqual(['xp-100', 'streak-365', 'xp-500']);
    expect(arrangeShowcase(['xp-100', 'xp-500'])).toEqual(['xp-100', 'xp-500']);
  });

  it('tổng thưởng đã nhận cộng đúng theo tầng', () => {
    expect(totalAchievementRewards(new Set(['streak-3', 'xp-25000']))).toEqual({ xp: 510, coins: 1010 });
  });
});
