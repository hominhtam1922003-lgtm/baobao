import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  buildJourney,
  currentNode,
  isJourneyComplete,
  isReviewNodeDone,
  completedTopicIds,
  type JourneyNode,
} from './journey';
import type { CurriculumMeta } from '../types/curriculum';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const curriculum = JSON.parse(
  readFileSync(join(ROOT, 'content/curriculum.json'), 'utf8'),
) as CurriculumMeta;

const nodes: JourneyNode[] = buildJourney(curriculum);
const topics = curriculum.stages.flatMap((s) => s.topics);

/** Tập completedLessons giả lập: học xong toàn bộ bài của các chủ đề cho trước. */
function completedForTopics(topicIds: number[]): Set<string> {
  const set = new Set<string>();
  for (const t of topics) {
    if (topicIds.includes(t.id)) t.lessonIds.forEach((id) => set.add(id));
  }
  return set;
}

const ALL_TOPIC_IDS = topics.map((t) => t.id);

describe('journey 34 ngày — khóa bất biến "cắt đuôi, không đánh số lại"', () => {
  it('buildJourney cho đúng 34 nút, day liên tục 1→34', () => {
    expect(nodes).toHaveLength(34);
    expect(nodes.map((n) => n.day)).toEqual(Array.from({ length: 34 }, (_, i) => i + 1));
  });

  it('đúng 28 nút topic + 6 nút review; ngày ôn là 5, 10, 15, 20, 25, 32', () => {
    expect(nodes.filter((n) => n.kind === 'topic')).toHaveLength(28);
    expect(nodes.filter((n) => n.kind === 'review').map((n) => n.day)).toEqual([
      5, 10, 15, 20, 25, 32,
    ]);
  });

  it('chặng 8 còn đúng 2 nút: ngày 33 Tây Ninh, ngày 34 Lhasa — không còn nút Bắc Kinh ôn/hoàn thành', () => {
    const leg8 = nodes.filter((n) => n.legIndex === 7);
    expect(leg8.map((n) => [n.day, n.place.name, n.kind])).toEqual([
      [33, 'Tây Ninh', 'topic'],
      [34, 'Lhasa', 'topic'],
    ]);
    expect(nodes.some((n) => n.place.name === 'Bắc Kinh ôn tập')).toBe(false);
    expect(nodes.some((n) => n.place.name === 'Bắc Kinh hoàn thành')).toBe(false);
  });

  it('ánh xạ chủ đề không lệch: nút topic thứ k mang topic.id === k (k = 1..28)', () => {
    const topicNodes = nodes.filter((n) => n.kind === 'topic');
    topicNodes.forEach((n, i) => {
      expect(n.topic?.id).toBe(i + 1);
    });
  });

  it('currentNode: chưa học gì → ngày 1; xong 27 chủ đề → ngày 34; xong 28 chủ đề → ngày 34', () => {
    expect(currentNode(nodes, new Set()).day).toBe(1);
    expect(currentNode(nodes, completedForTopics(ALL_TOPIC_IDS.slice(0, 27))).day).toBe(34);
    expect(currentNode(nodes, completedForTopics(ALL_TOPIC_IDS)).day).toBe(34);
  });

  it('isJourneyComplete: thiếu 1 bài của 1 chủ đề bất kỳ → false; đủ mọi bài của 28 chủ đề → true', () => {
    const full = completedForTopics(ALL_TOPIC_IDS);
    expect(isJourneyComplete(nodes, full)).toBe(true);

    const missingOne = new Set(full);
    const someLesson = topics[13].lessonIds[0];
    missingOne.delete(someLesson);
    expect(isJourneyComplete(nodes, missingOne)).toBe(false);

    expect(isJourneyComplete(nodes, new Set())).toBe(false);
  });

  it('isReviewNodeDone cho nút ôn ngày 32 vẫn đúng (uptoTopic = chủ đề 26)', () => {
    const day32 = nodes.find((n) => n.day === 32);
    expect(day32?.kind).toBe('review');
    expect(day32?.uptoTopic?.id).toBe(26);

    const done26 = completedTopicIds(curriculum, completedForTopics(ALL_TOPIC_IDS.slice(0, 26)));
    expect(isReviewNodeDone(day32!, done26)).toBe(true);

    const done25 = completedTopicIds(curriculum, completedForTopics(ALL_TOPIC_IDS.slice(0, 25)));
    expect(isReviewNodeDone(day32!, done25)).toBe(false);
  });
});
