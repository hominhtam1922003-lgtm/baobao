import type { CurriculumMeta, TopicMeta } from '../types/curriculum';

const base = import.meta.env.BASE_URL;

export interface JourneyPlace {
  name: string;
  /** Vị trí ghim trên ảnh bản đồ, theo % chiều rộng/cao của ảnh. */
  x: number;
  y: number;
  /** Ảnh cảnh 3D riêng (đường dẫn tương đối từ gốc public/), nếu có. */
  scene?: string;
}

export interface JourneyLeg {
  title: string;
  places: JourneyPlace[];
}

/**
 * Hành trình 36 ngày / 8 chặng qua Trung Quốc (Nam → Bắc → Tây, đích Bắc Kinh).
 * Thứ tự địa điểm do bản thiết kế đã duyệt chốt; vị trí ghim là tương đối
 * theo địa lý trên ảnh bản đồ cách điệu.
 */
export const JOURNEY_LEGS: JourneyLeg[] = [
  {
    title: 'Chặng 1 · Miền Nam',
    places: [
      { name: 'Quảng Châu', x: 60, y: 84, scene: 'scenes/quang-chau.webp' },
      { name: 'Thâm Quyến', x: 67, y: 80 },
      { name: 'Quế Lâm', x: 47, y: 64, scene: 'scenes/que-lam.webp' },
      { name: 'Dương Sóc', x: 52, y: 70 },
      { name: 'Nam Ninh', x: 41, y: 74 },
    ],
  },
  {
    title: 'Chặng 2 · Tây Nam',
    places: [
      { name: 'Côn Minh', x: 33, y: 68 },
      { name: 'Đại Lý', x: 28, y: 61 },
      { name: 'Lệ Giang', x: 25, y: 54 },
      { name: 'Thành Đô', x: 21, y: 50, scene: 'scenes/thanh-do.webp' },
      { name: 'Trùng Khánh', x: 34, y: 54 },
    ],
  },
  {
    title: 'Chặng 3 · Miền Trung',
    places: [
      { name: 'Trương Gia Giới', x: 48, y: 45 },
      { name: 'Vũ Hán', x: 59, y: 51 },
      { name: 'Trường Sa', x: 53, y: 58 },
      { name: 'Tây An', x: 38, y: 39 },
      { name: 'Lạc Dương', x: 46, y: 36 },
    ],
  },
  {
    title: 'Chặng 4 · Miền Đông',
    places: [
      { name: 'Hàng Châu', x: 71, y: 59 },
      { name: 'Tô Châu', x: 76, y: 55 },
      { name: 'Thượng Hải', x: 80, y: 49 },
      { name: 'Nam Kinh', x: 68, y: 50 },
      { name: 'Hoàng Sơn', x: 64, y: 61 },
    ],
  },
  {
    title: 'Chặng 5 · Miền Bắc',
    places: [
      { name: 'Thanh Đảo', x: 77, y: 39 },
      { name: 'Tế Nam', x: 70, y: 37 },
      { name: 'Thiên Tân', x: 74, y: 30 },
      { name: 'Bắc Kinh', x: 70, y: 25, scene: 'scenes/bac-kinh.webp' },
      { name: 'Vạn Lý Trường Thành', x: 61, y: 19 },
    ],
  },
  {
    title: 'Chặng 6 · Đông Bắc',
    places: [
      { name: 'Thẩm Dương', x: 83, y: 23 },
      { name: 'Đại Liên', x: 85, y: 31 },
      { name: 'Cáp Nhĩ Tân', x: 87, y: 13 },
    ],
  },
  {
    title: 'Chặng 7 · Tây Bắc',
    places: [
      { name: 'Hô Hòa Hạo Đặc', x: 54, y: 23 },
      { name: 'Ngân Xuyên', x: 43, y: 27 },
      { name: 'Lan Châu', x: 35, y: 31 },
      { name: 'Đôn Hoàng', x: 23, y: 25 },
    ],
  },
  {
    title: 'Chặng 8 · Về đích',
    places: [
      { name: 'Tây Ninh', x: 29, y: 35 },
      { name: 'Lhasa', x: 15, y: 41 },
      { name: 'Bắc Kinh ôn tập', x: 66, y: 20, scene: 'scenes/bac-kinh.webp' },
      { name: 'Bắc Kinh hoàn thành', x: 75, y: 19, scene: 'scenes/bac-kinh.webp' },
    ],
  },
];

/**
 * Số nút ÔN TẬP ở cuối mỗi chặng; các nút còn lại trong chặng là nút chủ đề.
 * Tổng: 28 nút chủ đề (gắn 28 chủ đề thật theo thứ tự) + 8 nút ôn tập = 36 ngày.
 * Chặng 6 chỉ có 3 địa điểm nên không có nút ôn tập riêng; ôn tập của chặng 6
 * nằm ở nút ôn tập đầu Chặng 7 (bao quát mọi chủ đề đã học tới đó).
 */
const LEG_REVIEW_COUNT = [1, 1, 1, 1, 1, 0, 1, 2];

export interface JourneyNode {
  day: number;
  legIndex: number;
  legTitle: string;
  place: JourneyPlace;
  kind: 'topic' | 'review';
  /** Chủ đề được gắn (chỉ với kind = 'topic'). */
  topic?: TopicMeta;
  /** Chủ đề cuối cùng đã học tới trước nút này (dùng cho nút ôn tập). */
  uptoTopic?: TopicMeta;
}

export function buildJourney(curriculum: CurriculumMeta): JourneyNode[] {
  const topics = curriculum.stages.flatMap((s) => s.topics);
  const nodes: JourneyNode[] = [];
  let topicIdx = 0;
  let day = 0;
  let lastTopic: TopicMeta | undefined;

  JOURNEY_LEGS.forEach((leg, legIndex) => {
    const reviewCount = LEG_REVIEW_COUNT[legIndex] ?? 0;
    const topicCount = leg.places.length - reviewCount;
    leg.places.forEach((place, placeIdx) => {
      day += 1;
      const topic = placeIdx < topicCount ? topics[topicIdx] : undefined;
      if (topic) {
        topicIdx += 1;
        lastTopic = topic;
        nodes.push({ day, legIndex, legTitle: leg.title, place, kind: 'topic', topic, uptoTopic: topic });
      } else {
        nodes.push({ day, legIndex, legTitle: leg.title, place, kind: 'review', uptoTopic: lastTopic });
      }
    });
  });

  return nodes;
}

export function isTopicComplete(topic: TopicMeta, completed: Set<string>): boolean {
  return topic.lessonIds.length > 0 && topic.lessonIds.every((id) => completed.has(id));
}

/** Tập id các chủ đề đã hoàn thành toàn bộ kỹ năng. */
export function completedTopicIds(curriculum: CurriculumMeta, completed: Set<string>): Set<number> {
  const done = new Set<number>();
  for (const stage of curriculum.stages) {
    for (const topic of stage.topics) {
      if (isTopicComplete(topic, completed)) done.add(topic.id);
    }
  }
  return done;
}

/** Nút ôn tập coi là "đã qua" khi mọi chủ đề tính tới uptoTopic đều hoàn thành. */
export function isReviewNodeDone(node: JourneyNode, doneTopicIds: Set<number>): boolean {
  if (!node.uptoTopic) return false;
  for (let id = 1; id <= node.uptoTopic.id; id += 1) {
    if (!doneTopicIds.has(id)) return false;
  }
  return true;
}

export function isNodeDone(node: JourneyNode, completed: Set<string>, doneTopicIds: Set<number>): boolean {
  if (node.kind === 'topic') return node.topic ? isTopicComplete(node.topic, completed) : false;
  return isReviewNodeDone(node, doneTopicIds);
}

/** Ngày hiện tại = nút chủ đề đầu tiên chưa hoàn thành; xong hết thì là ngày 36. */
export function currentNode(nodes: JourneyNode[], completed: Set<string>): JourneyNode {
  const next = nodes.find((n) => n.kind === 'topic' && n.topic && !isTopicComplete(n.topic, completed));
  return next ?? nodes[nodes.length - 1];
}

/**
 * Style nền cho màn giới thiệu khi địa điểm chưa có ảnh cảnh riêng:
 * phóng to ảnh bản đồ lớn và căn giữa vào đúng vị trí ghim của địa điểm.
 */
export function mapCropStyle(place: JourneyPlace): string {
  const size = 280;
  const visible = 100 / (size / 100); // phần ảnh nhìn thấy theo %
  const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
  const bx = clamp(((place.x - visible / 2) / (100 - visible)) * 100);
  const by = clamp(((place.y - visible / 2) / (100 - visible)) * 100);
  return `background-image:url('${base}map/china-map.webp');background-size:${size}% ${size}%;background-position:${bx}% ${by}%;`;
}

export const MAP_IMAGE_URL = `${base}map/china-map.webp`;
