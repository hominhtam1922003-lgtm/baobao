import { renderAppShell } from '../components/AppShell';
import { renderBaoPhoto, wireBaoPhoto } from '../components/BaoPhoto';
import { iconSvg, type IconName } from '../components/Icons';
import { sceneArtHtml, wireSceneArt } from '../components/SceneArt';
import {
  buildJourney,
  completedTopicIds,
  isNodeDone,
  isTopicComplete,
  type JourneyNode,
} from '../data/journey';
import { audioService } from '../services/audioPlayer';
import { loadCurriculum, loadStageBundle } from '../services/contentLoader';
import {
  ensureProgress,
  ensureSettings,
  filterQueue,
  getAllCards,
} from '../services/srsEngine';
import type { LessonItem } from '../types/curriculum';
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

export async function renderJourneyDayScreen(root: HTMLElement, dayParam: number): Promise<() => void> {
  const [curriculum, progress, settings, cards] = await Promise.all([
    loadCurriculum(),
    ensureProgress(),
    ensureSettings(),
    getAllCards(),
  ]);

  const nodes = buildJourney(curriculum);
  // Link cũ #/day/35, #/day/36 (trước đợt rút hành trình) hoặc số gõ tay quá
  // lớn: về ngày cuối (điểm đích mới) thay vì nhảy về ngày 1 gây khó hiểu.
  const node: JourneyNode =
    nodes.find((n) => n.day === dayParam) ?? nodes[nodes.length - 1];
  const completedSet = new Set(progress.completedLessons);
  const doneTopicIds = completedTopicIds(curriculum, completedSet);
  const done = isNodeDone(node, completedSet, doneTopicIds);
  const prev = nodes[node.day - 2];
  const next = nodes[node.day];

  // LƯU Ý HIỆU NĂNG/CLS: renderAppShell PHẢI gọi sau khi mọi dữ liệu
  // (kể cả gói chặng) đã sẵn sàng và ngay trước body.innerHTML — trước
  // đây shell (có footer) được sơn ra trong lúc chờ loadStageBundle,
  // nội dung về sau đẩy footer xuống gây CLS ~0,56 ở màn này.
  let detailHtml = '';
  let startHref = '#/review';
  let startLabel = 'Bắt đầu ôn tập →';

  if (node.kind === 'topic' && node.topic) {
    const topic = node.topic;
    const { lessons, words } = await loadStageBundle(topic.stage);
    const lessonById = new Map(lessons.map((l) => [l.id, l]));
    const wordById = new Map(words.map((w) => [w.id, w]));
    const topicDone = isTopicComplete(topic, completedSet);

    const playable = topic.lessonIds
      .map((id) => lessonById.get(id))
      .filter((l): l is LessonItem => !!l && l.type !== 'stage-test');
    const startLesson = playable.find((l) => !completedSet.has(l.id)) ?? playable[0];
    if (startLesson) {
      startHref = SKILL_META[startLesson.type].route(startLesson);
      startLabel = topicDone ? 'Học lại chủ đề này →' : 'Bắt đầu học →';
    }

    const gtLesson = lessonById.get(topic.lessonIds[0]);
    const previewHanzi = (gtLesson?.newWords ?? [])
      .slice(0, 5)
      .map((wid) => wordById.get(wid)?.hanzi)
      .filter(Boolean)
      .join(' · ');

    detailHtml = `
      <section class="clay-card" style="padding:20px 22px;margin-bottom:18px;">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
          <span class="chip" style="background:var(--comm-soft);border-color:var(--comm);">Chủ đề ${topic.id}/28</span>
          ${topic.storyTagVi ? `<span class="chip" style="background:var(--review-soft);border-color:var(--review);">📖 ${escapeHtml(topic.storyTagVi)}</span>` : ''}
          ${topicDone ? `<span class="chip" style="background:var(--read-soft);border-color:var(--read);">✓ Đã hoàn thành</span>` : ''}
        </div>
        <h3 style="margin:2px 0 4px;font-size:23px;font-weight:800;">${escapeHtml(topic.title)}</h3>
        <p style="margin:0;color:var(--ink-muted);font-size:15px;">${escapeHtml(topic.subtitle)}</p>
        ${previewHanzi ? `<div style="margin-top:8px;font-size:13px;color:var(--ink-muted);">Từ trọng tâm: <span class="hanzi" style="font-size:20px;color:var(--ink);font-weight:600;">${escapeHtml(previewHanzi)}</span></div>` : ''}

        <div style="display:flex;flex-direction:column;gap:10px;margin-top:16px;">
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
                    <div style="font-size:12px;color:var(--ink-muted);font-weight:700;">+${lesson.xp} XP · 🎋 +${coinBonus} Xu ${isDone ? '· ✓ Đã xong' : ''}</div>
                  </div>
                  <a href="${meta.route(lesson)}" class="btn btn-sm" style="--btn-bg:${meta.color};--btn-lip:${meta.lip};color:var(--ink-deep);">${isDone ? 'Học lại' : 'Học ngay'}</a>
                </div>
              `;
            })
            .join('')}
        </div>
        ${
          topic.lessonIds.some((id) => lessonById.get(id)?.type === 'giao-tiep')
            ? `<div style="margin-top:12px;font-size:13px;">💬 Có thêm <a href="#/dialogue/${escapeHtml(topic.lessonIds[0])}" style="color:var(--comm-ink);font-weight:800;">Hội thoại riêng</a> cho bài Giao tiếp của chủ đề này.</div>`
            : ''
        }
      </section>
    `;
  } else {
    const dueCount = filterQueue(cards, 'due').length;
    const upto = node.uptoTopic;
    detailHtml = `
      <section class="clay-card" style="padding:20px 22px;margin-bottom:18px;background:var(--review-soft);border-color:var(--review);">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
          <span class="chip" style="background:var(--surface);">↻ Ngày ôn tập</span>
          ${done ? `<span class="chip" style="background:var(--read-soft);border-color:var(--read);">✓ Đã qua chặng ôn này</span>` : ''}
        </div>
        <h3 style="margin:2px 0 4px;font-size:21px;font-weight:800;">Ôn lại để nhớ lâu</h3>
        <p style="margin:0;color:var(--ink-muted);font-size:15px;">
          Dừng chân tại ${escapeHtml(node.place.name)} để ôn lại toàn bộ thẻ từ vựng, mẫu câu và chữ viết
          ${upto ? `đã học tới <strong style="color:var(--ink);">Chủ đề ${upto.id} — ${escapeHtml(upto.title)}</strong>` : 'đã học từ đầu hành trình'}.
          Hiện có <strong style="color:var(--ink);">${dueCount} thẻ đến hạn</strong> đang chờ bạn trong Ôn tập Flashcard.
        </p>
      </section>
    `;
    startHref = '#/review';
    startLabel = 'Bắt đầu ôn tập →';
  }

  const body = renderAppShell({
    root,
    activeTab: 'map',
    title: `Ngày ${node.day}/34 · ${node.place.name}`,
    progress,
    settings,
  });

  body.innerHTML = `
    <div style="margin-bottom:14px;">
      <a href="#/" class="btn btn-sm btn-soft">← Về bản đồ hành trình</a>
    </div>

    <section class="clay-card" style="padding:18px;margin-bottom:18px;">
      <div class="day-hero-media">
        ${sceneArtHtml(node.place, node.legIndex, { alt: `Cảnh 3D ${node.place.name}` })}
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px;">
        <span class="chip" style="background:var(--comm-soft);border-color:var(--comm);">📍 Ngày ${node.day}/34</span>
        <span class="chip" style="background:var(--listen-soft);border-color:var(--listen);">${escapeHtml(node.legTitle)}</span>
        <span class="chip">${node.kind === 'topic' ? `Chủ đề ${node.topic?.id ?? ''}` : 'Ôn tập'}</span>
        ${done ? `<span class="chip" style="background:var(--read-soft);border-color:var(--read);">✓ Đã hoàn thành</span>` : ''}
      </div>
      <h2 style="margin:10px 0 2px;font-size:30px;font-weight:800;letter-spacing:-0.01em;">${escapeHtml(node.place.name)}</h2>
      <div class="day-intro">
        <div class="day-intro-head">📍 Giới thiệu địa điểm</div>
        <p class="day-intro-text">${escapeHtml(node.place.intro)}</p>
      </div>
    </section>

    <div style="display:flex;gap:18px;flex-wrap:wrap;align-items:flex-start;margin-bottom:18px;">
      <div data-day-bao>
        ${renderBaoPhoto({ size: 148 })}
      </div>
      <div style="flex:1;min-width:240px;display:flex;flex-direction:column;gap:12px;">
        <a href="${startHref}" class="btn btn-comm btn-lg" style="width:100%;">${startLabel}</a>
        <div style="display:flex;gap:10px;">
          ${prev ? `<a href="#/day/${prev.day}" class="btn btn-soft" style="flex:1;">← Ngày ${prev.day}: ${escapeHtml(prev.place.name)}</a>` : '<span style="flex:1;"></span>'}
          ${next ? `<a href="#/day/${next.day}" class="btn btn-soft" style="flex:1;">Ngày ${next.day}: ${escapeHtml(next.place.name)} →</a>` : '<span style="flex:1;"></span>'}
        </div>
      </div>
    </div>

    ${detailHtml}

    ${node.day === 34 && done ? `
    <section class="clay-card" style="padding:20px 22px;margin-bottom:18px;background:var(--review-soft);border-color:var(--review);">
      <h3 style="margin:2px 0 6px;font-size:21px;font-weight:800;">🏁 Bạn đã hoàn thành hành trình!</h3>
      <p style="margin:0 0 10px;color:var(--ink-muted);font-size:15px;">Ngày 34 ở Lhasa là điểm dừng cuối cùng. Bạn đã đi qua 34 địa điểm, học trọn 28 chủ đề tiếng Trung cùng Bao — từ chào hỏi, gọi món, hỏi đường đến xử lý tình huống khẩn cấp trên nóc nhà thế giới.</p>
      <p style="margin:0 0 16px;color:var(--ink-muted);font-size:15px;">Hành trình kết thúc, thói quen thì chưa: bật Ôn tập nhanh để lướt lại toàn bộ từ vựng, mẫu câu và chữ viết đã học — nhớ lâu là nhờ ôn đều.</p>
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        <a href="#/review/quick" class="btn btn-comm btn-lg">⚡ Bắt đầu Ôn tập nhanh →</a>
        <a href="#/" class="btn btn-soft btn-lg">← Về bản đồ hành trình</a>
      </div>
    </section>
    ` : ''}
  `;

  const baoScope = body.querySelector('[data-day-bao]');
  if (baoScope) {
    wireBaoPhoto(baoScope, {
      reducedMotion: settings.reducedMotion,
      onTap: () => audioService.playSfx('pop'),
    });
  }

  // Ảnh cảnh: chưa có file thì tự lộ placeholder (không crop bản đồ)
  const unwireSceneArt = wireSceneArt(body);

  return () => {
    unwireSceneArt();
  };
}
