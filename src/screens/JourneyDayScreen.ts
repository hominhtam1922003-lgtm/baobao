import { renderAppShell } from '../components/AppShell';
import { iconSvg, type IconName } from '../components/Icons';
import { loadCurriculum, loadStageBundle } from '../services/contentLoader';
import {
  ensureProgress,
  ensureSettings,
  filterQueue,
  getAllCards,
} from '../services/srsEngine';
import type { LessonItem, TopicMeta } from '../types/curriculum';
import { escapeHtml } from '../utils/html';

const SKILL_META: Record<
  LessonItem['type'],
  { label: string; color: string; lip: string; soft: string; icon: IconName; route: (l: LessonItem) => string }
> = {
  'giao-tiep': {
    label: 'Giao tiếp', color: 'var(--comm)', lip: 'var(--comm-lip)', soft: 'var(--comm-soft)', icon: 'comm',
    route: (l) => `#/lesson/${l.id}`,
  },
  doc: {
    label: 'Đọc hiểu', color: 'var(--read)', lip: 'var(--read-lip)', soft: 'var(--read-soft)', icon: 'read',
    route: (l) => `#/reading/${l.readingId ?? 'r-t1'}`,
  },
  nghe: {
    label: 'Luyện nghe', color: 'var(--listen)', lip: 'var(--listen-lip)', soft: 'var(--listen-soft)', icon: 'listen',
    route: (l) => `#/listening/${l.id}`,
  },
  viet: {
    label: 'Viết chữ', color: 'var(--write)', lip: 'var(--write-lip)', soft: 'var(--write-soft)', icon: 'write',
    route: (l) => `#/writing/${l.id}`,
  },
  'stage-test': {
    label: 'Kiểm tra', color: 'var(--review)', lip: 'var(--review-lip)', soft: 'var(--review-soft)', icon: 'crown',
    route: (l) => `#/stage-test/${l.id}`,
  },
};

/**
 * Màn hình chọn bài của 1 Chủ Đề trong Trường Hoa Ngữ Ngọc Bảo (chỉ giữ lõi giáo trình,
 * bỏ hoàn toàn trang hành trình 34 thành phố Quảng Châu / Bao 3D cũ).
 */
export async function renderJourneyDayScreen(root: HTMLElement, topicParam: number): Promise<() => void> {
  const [curriculum, progress, settings, cards] = await Promise.all([
    loadCurriculum(),
    ensureProgress(),
    ensureSettings(),
    getAllCards(),
  ]);

  const allTopics: TopicMeta[] = curriculum.stages.flatMap((s) => s.topics);
  const idx = Math.max(0, Math.min(allTopics.length - 1, (Number.isFinite(topicParam) ? Math.floor(topicParam) : 1) - 1));
  const topic = allTopics[idx] ?? allTopics[0];
  const prev = allTopics[idx - 1];
  const next = allTopics[idx + 1];
  const completedSet = new Set(progress.completedLessons);

  const { lessons, words } = await loadStageBundle(topic.stage);
  const lessonById = new Map(lessons.map((l) => [l.id, l]));
  const wordById = new Map(words.map((w) => [w.id, w]));
  const topicDone = topic.lessonIds.length > 0 && topic.lessonIds.every((id) => completedSet.has(id));
  const dueCount = filterQueue(cards, 'due').length;

  const playable = topic.lessonIds
    .map((id) => lessonById.get(id))
    .filter((l): l is LessonItem => !!l && l.type !== 'stage-test');
  const startLesson = playable.find((l) => !completedSet.has(l.id)) ?? playable[0];
  const startHref = startLesson ? SKILL_META[startLesson.type].route(startLesson) : '#/review';
  const startLabel = topicDone ? 'Học lại chủ đề này →' : '▶ Vào lớp học ngay →';

  const gtLesson = playable.find((l) => l.type === 'giao-tiep');
  const previewHanzi = (gtLesson?.newWords ?? [])
    .slice(0, 6)
    .map((wid) => wordById.get(wid)?.hanzi)
    .filter(Boolean)
    .join(' · ');

  const body = renderAppShell({
    root,
    activeTab: 'practice',
    title: `Trường Hoa Ngữ · Chủ đề ${topic.id}/${allTopics.length}`,
    progress,
    settings,
  });

  body.innerHTML = `
    <section class="clay-card" style="padding:22px 24px;margin-bottom:16px;">
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <span class="chip" style="background:var(--comm-soft);border-color:var(--comm);">🏫 Cấp ${topic.stage} · Chủ đề ${topic.id}/${allTopics.length}</span>
        ${topicDone ? `<span class="chip" style="background:var(--read-soft);border-color:var(--read);">✓ Đã hoàn thành</span>` : ''}
        <a href="#/review" class="chip" style="text-decoration:none;background:var(--review-soft);border-color:var(--review);">🧠 Ôn FSRS (${dueCount})</a>
      </div>
      <h2 style="margin:4px 0 6px;font-size:28px;font-weight:800;letter-spacing:-0.01em;">${escapeHtml(topic.title)}</h2>
      <p style="margin:0;color:var(--ink-muted);font-size:15px;">${escapeHtml(topic.subtitle)}</p>
      ${previewHanzi ? `<div style="margin-top:10px;font-size:13.5px;color:var(--ink-muted);">Từ trọng tâm: <span class="hanzi" style="font-size:21px;color:var(--ink);font-weight:600;">${escapeHtml(previewHanzi)}</span></div>` : ''}

      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:16px;">
        <a href="${startHref}" class="btn btn-comm btn-lg" style="flex:1;min-width:220px;">${startLabel}</a>
        ${gtLesson ? `<a href="#/dialogue/${escapeHtml(gtLesson.id)}" class="btn btn-soft btn-lg">🗣️ Hội thoại riêng</a>` : ''}
      </div>
    </section>

    <section class="clay-card" style="padding:20px 22px;margin-bottom:16px;">
      <div style="font-weight:800;font-size:15px;margin-bottom:12px;">Danh sách bài học trong Chủ đề ${topic.id}</div>
      <div style="display:flex;flex-direction:column;gap:10px;">
        ${playable
          .map((lesson) => {
            const meta = SKILL_META[lesson.type];
            const isDone = completedSet.has(lesson.id);
            const coinBonus = lesson.coinReward ?? (lesson.type === 'giao-tiep' ? 40 : 30);
            return `
              <div class="day-skill-row" style="--skill:${meta.color};--skill-lip:${meta.lip};--skill-soft:${meta.soft};">
                <span class="day-skill-ico">${iconSvg(meta.icon, 20)}</span>
                <div style="flex:1;min-width:180px;">
                  <div style="font-weight:800;font-size:15px;">${escapeHtml(meta.label)} — ${escapeHtml(lesson.title)}</div>
                  <div style="font-size:12px;color:var(--ink-muted);font-weight:700;">+${lesson.xp} XP · +${coinBonus} Xu ${isDone ? '· ✓ Đã xong' : ''}</div>
                </div>
                <a href="${meta.route(lesson)}" class="btn btn-sm" style="--btn-bg:${meta.color};--btn-lip:${meta.lip};color:var(--ink-deep);">${isDone ? 'Học lại' : 'Học ngay'}</a>
              </div>
            `;
          })
          .join('')}
      </div>
    </section>

    <div style="display:flex;gap:10px;justify-content:space-between;flex-wrap:wrap;">
      ${prev ? `<a href="#/day/${prev.id}" class="btn btn-soft" style="flex:1;">← Chủ đề ${prev.id}: ${escapeHtml(prev.title)}</a>` : '<span style="flex:1;"></span>'}
      ${next ? `<a href="#/day/${next.id}" class="btn btn-soft" style="flex:1;">Chủ đề ${next.id}: ${escapeHtml(next.title)} →</a>` : '<span style="flex:1;"></span>'}
    </div>
  `;

  return () => {};
}
