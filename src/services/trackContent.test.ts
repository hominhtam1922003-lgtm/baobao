import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { resolveStageForLessonId, resolveStageForReadingId } from './contentLoader';

/**
 * TEST TOÀN VẸN DỮ LIỆU THẬT — đọc thẳng JSON trên đĩa cho cả 3 tầng
 * giáo trình (Cơ bản + Nâng cao + BCT). Mọi tham chiếu chéo (bài học,
 * bài đọc, từ vựng, audio, file nét) phải trỏ tới đích có thật, và
 * mọi id phải resolve về đúng stage qua 2 hàm resolve của loader
 * (bắt tận tay bẫy tiền tố nc-/bc- trên dữ liệu thật, không phải id mẫu).
 */

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function readJson<T>(rel: string): T {
  return JSON.parse(readFileSync(path.join(ROOT, rel), 'utf8')) as T;
}

interface Topic {
  id: number;
  lessonIds: string[];
  readingId?: string;
}
interface StageMeta {
  id: number;
  stageTestId?: string;
  storyChapter?: { readingId?: string };
  topics: Topic[];
}
interface Curriculum {
  stages: StageMeta[];
}
interface Word {
  id: string;
  hanzi: string;
  audio?: string;
  examples?: { audio?: string }[];
}
interface Lesson {
  id: string;
  newWords?: string[];
  recapWordIds?: string[];
  patterns?: { audio?: string }[];
  grammarSpotlight?: { examples?: { audio?: string }[] };
  dialogue?: { audio?: string }[];
  roleplay?: { npcAudio?: string; replyAudio?: string }[];
  exercises?: { audio?: string; audioSlow?: string }[];
  listeningTracks?: { audio?: string; audioSlow?: string }[];
  writingChars?: { char: string }[];
  stageTestItems?: { audio?: string; audioSlow?: string; writingChar?: { char: string } }[];
}
interface Reading {
  id: string;
  audioFull?: string;
  audioSentences?: string[];
}

const TRACKS = [
  { track: 'co-ban', curriculumFile: 'content/curriculum.json', dir: (s: number) => `content/stage-${s}` },
  {
    track: 'nang-cao',
    curriculumFile: 'content/curriculum-nang-cao.json',
    dir: (s: number) => `content/tracks/nang-cao/stage-${s}`,
  },
  { track: 'bct', curriculumFile: 'content/curriculum-bct.json', dir: (s: number) => `content/tracks/bct/stage-${s}` },
] as const;

const LESSONS_PER_STAGE = [34, 33, 33, 17];
const READINGS_PER_STAGE = [9, 9, 9, 5];
const TOPICS_PER_STAGE = [8, 8, 8, 4];

function collectAudioRefs(words: Word[], lessons: Lesson[], readings: Reading[]): string[] {
  const refs: string[] = [];
  const add = (r?: string) => {
    if (r) refs.push(r);
  };
  for (const w of words) {
    add(w.audio);
    for (const ex of w.examples ?? []) add(ex.audio);
  }
  for (const l of lessons) {
    for (const p of l.patterns ?? []) add(p.audio);
    for (const g of l.grammarSpotlight?.examples ?? []) add(g.audio);
    for (const d of l.dialogue ?? []) add(d.audio);
    for (const rp of l.roleplay ?? []) {
      add(rp.npcAudio);
      add(rp.replyAudio);
    }
    for (const ex of l.exercises ?? []) {
      add(ex.audio);
      add(ex.audioSlow);
    }
    for (const tr of l.listeningTracks ?? []) {
      add(tr.audio);
      add(tr.audioSlow);
    }
    for (const it of l.stageTestItems ?? []) {
      add(it.audio);
      add(it.audioSlow);
    }
  }
  for (const r of readings) {
    add(r.audioFull);
    for (const s of r.audioSentences ?? []) add(s);
  }
  return refs;
}

describe.each(TRACKS)('toàn vẹn dữ liệu thật — tầng $track', ({ curriculumFile, dir }) => {
  const curriculum = readJson<Curriculum>(curriculumFile);
  const stages = [1, 2, 3, 4].map((s) => ({
    stage: s,
    words: readJson<Word[]>(`${dir(s)}/words.json`),
    lessons: readJson<Lesson[]>(`${dir(s)}/lessons.json`),
    readings: readJson<Reading[]>(`${dir(s)}/readings.json`),
  }));
  // Ngân hàng từ GỘP như loader dựng: Cơ bản (mọi stage) + delta của tầng.
  const baseWords: Word[] = [1, 2, 3, 4].flatMap((s) =>
    readJson<Word[]>(`content/stage-${s}/words.json`)
  );
  const bankIds = new Set([...baseWords, ...stages.flatMap((x) => x.words)].map((w) => w.id));

  it('đúng khung 34 ngày: 4 chặng, 28 chủ đề, số bài/bài đọc từng chặng khớp chuẩn', () => {
    expect(curriculum.stages).toHaveLength(4);
    curriculum.stages.forEach((st, i) => {
      expect(st.topics).toHaveLength(TOPICS_PER_STAGE[i]);
    });
    stages.forEach(({ lessons, readings }, i) => {
      expect(lessons).toHaveLength(LESSONS_PER_STAGE[i]);
      expect(readings).toHaveLength(READINGS_PER_STAGE[i]);
    });
  });

  it('mọi tham chiếu trong curriculum trỏ đúng đích và resolve đúng stage', () => {
    curriculum.stages.forEach((st, i) => {
      const s = i + 1;
      const { lessons, readings } = stages[i];
      const lessonIds = new Set(lessons.map((l) => l.id));
      const readingIds = new Set(readings.map((r) => r.id));
      for (const topic of st.topics) {
        for (const id of topic.lessonIds) {
          expect(lessonIds.has(id), `topic ${topic.id} → lesson ${id}`).toBe(true);
          expect(resolveStageForLessonId(id), `stage của ${id}`).toBe(s);
        }
        if (topic.readingId) {
          expect(readingIds.has(topic.readingId), `topic ${topic.id} → reading`).toBe(true);
          expect(resolveStageForReadingId(topic.readingId)).toBe(s);
        }
      }
      if (st.stageTestId) {
        expect(lessonIds.has(st.stageTestId), `stageTestId ${st.stageTestId}`).toBe(true);
        expect(resolveStageForLessonId(st.stageTestId)).toBe(s);
      }
      if (st.storyChapter?.readingId) {
        expect(readingIds.has(st.storyChapter.readingId), 'story reading').toBe(true);
        expect(resolveStageForReadingId(st.storyChapter.readingId)).toBe(s);
      }
      for (const r of readings) {
        expect(resolveStageForReadingId(r.id), `stage của reading ${r.id}`).toBe(s);
      }
    });
  });

  it('mọi newWords/recapWordIds của bài học tồn tại trong ngân hàng từ gộp', () => {
    const missing: string[] = [];
    for (const { lessons } of stages) {
      for (const l of lessons) {
        for (const id of [...(l.newWords ?? []), ...(l.recapWordIds ?? [])]) {
          if (!bankIds.has(id)) missing.push(`${l.id} → ${id}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it('mọi tham chiếu audio trỏ tới file có thật trong public/audio', () => {
    const missing = new Set<string>();
    for (const { words, lessons, readings } of stages) {
      for (const ref of collectAudioRefs(words, lessons, readings)) {
        if (!existsSync(path.join(ROOT, 'public', ref))) missing.add(ref);
      }
    }
    expect([...missing]).toEqual([]);
  });

  it('mọi ký tự viết có file nét trong public/strokes', () => {
    const missing = new Set<string>();
    for (const { lessons } of stages) {
      for (const l of lessons) {
        for (const wc of l.writingChars ?? []) {
          if (!existsSync(path.join(ROOT, 'public/strokes', `${wc.char}.json`))) {
            missing.add(wc.char);
          }
        }
        for (const it of l.stageTestItems ?? []) {
          const ch = it.writingChar?.char;
          if (ch && !existsSync(path.join(ROOT, 'public/strokes', `${ch}.json`))) {
            missing.add(ch);
          }
        }
      }
    }
    expect([...missing]).toEqual([]);
  });
});
