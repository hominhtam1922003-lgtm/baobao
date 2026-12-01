import { describe, expect, it } from 'vitest';
import {
  curriculumFileForTrack,
  resolveStageForLessonId,
  resolveStageForReadingId,
  resolveStageForTopic,
  stageDirForTrack,
  stripTrackPrefix,
} from './contentLoader';

describe('curriculumFileForTrack — ánh xạ tầng giáo trình → file', () => {
  it('mỗi tầng một file riêng', () => {
    expect(curriculumFileForTrack('co-ban')).toBe('content/curriculum.json');
    expect(curriculumFileForTrack('nang-cao')).toBe('content/curriculum-nang-cao.json');
    expect(curriculumFileForTrack('bct')).toBe('content/curriculum-bct.json');
  });

  it('chưa rõ tầng → file cơ bản', () => {
    expect(curriculumFileForTrack(undefined)).toBe('content/curriculum.json');
    expect(curriculumFileForTrack(null)).toBe('content/curriculum.json');
  });
});

describe('contentLoader stage resolution across 28 topics, 4 stories, and 4 stage tests', () => {
  it('maps topics 1-28 to stages 1-4 accurately', () => {
    expect(resolveStageForTopic(1)).toBe(1);
    expect(resolveStageForTopic(8)).toBe(1);
    expect(resolveStageForTopic(9)).toBe(2);
    expect(resolveStageForTopic(16)).toBe(2);
    expect(resolveStageForTopic(17)).toBe(3);
    expect(resolveStageForTopic(24)).toBe(3);
    expect(resolveStageForTopic(25)).toBe(4);
    expect(resolveStageForTopic(28)).toBe(4);
  });

  it('resolves lesson IDs and stage tests to the correct stage', () => {
    expect(resolveStageForLessonId('t1-giao-tiep')).toBe(1);
    expect(resolveStageForLessonId('t9-nghe')).toBe(2);
    expect(resolveStageForLessonId('t20-viet')).toBe(3);
    expect(resolveStageForLessonId('t28-doc')).toBe(4);
    expect(resolveStageForLessonId('stage-1-test')).toBe(1);
    expect(resolveStageForLessonId('stage-3-test')).toBe(3);
    expect(resolveStageForLessonId('stage-4-test')).toBe(4);
  });

  it('resolves topic readings and story chapters 1-4 to the correct stage', () => {
    expect(resolveStageForReadingId('r-t1')).toBe(1);
    expect(resolveStageForReadingId('r-t12')).toBe(2);
    expect(resolveStageForReadingId('r-t21')).toBe(3);
    expect(resolveStageForReadingId('r-t27')).toBe(4);
    expect(resolveStageForReadingId('story-c1')).toBe(1);
    expect(resolveStageForReadingId('story-c2')).toBe(2);
    expect(resolveStageForReadingId('story-c3')).toBe(3);
    expect(resolveStageForReadingId('story-c4')).toBe(4);
  });
});

describe('id của 2 tầng mới (tiền tố nc-/bc-) — bẫy rơi về stage 1', () => {
  it('stripTrackPrefix bỏ đúng tiền tố ở mọi vị trí', () => {
    expect(stripTrackPrefix('nc-t14-giao-tiep')).toBe('t14-giao-tiep');
    expect(stripTrackPrefix('bc-stage-1-test')).toBe('stage-1-test');
    expect(stripTrackPrefix('r-nc-t9')).toBe('r-t9');
    expect(stripTrackPrefix('story-bc-c4')).toBe('story-c4');
    expect(stripTrackPrefix('t9-nghe')).toBe('t9-nghe');
    expect(stripTrackPrefix('r-t9')).toBe('r-t9');
  });

  it('resolveStageForLessonId nhận id tầng mới', () => {
    expect(resolveStageForLessonId('nc-t14-giao-tiep')).toBe(2);
    expect(resolveStageForLessonId('bc-t27-giao-tiep')).toBe(4);
    expect(resolveStageForLessonId('nc-stage-3-test')).toBe(3);
    expect(resolveStageForLessonId('bc-stage-1-test')).toBe(1);
    expect(resolveStageForLessonId('nc-t9-nghe')).toBe(2);
    expect(resolveStageForLessonId('bc-t17-viet')).toBe(3);
  });

  it('resolveStageForReadingId nhận id tầng mới', () => {
    expect(resolveStageForReadingId('r-nc-t9')).toBe(2);
    expect(resolveStageForReadingId('r-bc-t27')).toBe(4);
    expect(resolveStageForReadingId('story-nc-c2')).toBe(2);
    expect(resolveStageForReadingId('story-bc-c4')).toBe(4);
  });
});

describe('stageDirForTrack — thư mục stage theo tầng', () => {
  it('co-ban dùng đường gốc, 2 tầng mới nằm dưới content/tracks/', () => {
    for (const stage of [1, 2, 3, 4]) {
      expect(stageDirForTrack('co-ban', stage)).toBe(`content/stage-${stage}`);
      expect(stageDirForTrack('nang-cao', stage)).toBe(
        `content/tracks/nang-cao/stage-${stage}`
      );
      expect(stageDirForTrack('bct', stage)).toBe(`content/tracks/bct/stage-${stage}`);
    }
    expect(stageDirForTrack(undefined, 2)).toBe('content/stage-2');
    expect(stageDirForTrack(null, 3)).toBe('content/stage-3');
  });
});
