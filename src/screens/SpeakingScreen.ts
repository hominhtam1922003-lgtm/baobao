import { mountStudentBadges, renderStudentBadgeHtml } from '../components/Academy2dUi';
import { renderAppShell } from '../components/AppShell';
import { loadStageLessons } from '../services/contentLoader';
import { ensureProgress, ensureSettings } from '../services/srsEngine';
import type { LessonItem } from '../types/curriculum';
import { escapeHtml } from '../utils/html';

/**
 * Phòng Luyện Nói 2D — Trường Hoa Ngữ Ngọc Bảo:
 * Chọn cấp độ & bài hội thoại, nghe câu mẫu, thu âm giọng đọc (PCM WAV tương thích 100% iOS/iPadOS/Android/PC)
 * và nghe lại đối chiếu thanh điệu.
 */
export async function renderSpeakingScreen(root: HTMLElement): Promise<() => void> {
  const [progress, settings, s1, s2, s3, s4] = await Promise.all([
    ensureProgress(),
    ensureSettings(),
    loadStageLessons(1),
    loadStageLessons(2),
    loadStageLessons(3),
    loadStageLessons(4),
  ]);
  const byStage: { stage: number; lessons: LessonItem[] }[] = [s1, s2, s3, s4]
    .map((list, i) => ({
      stage: i + 1,
      lessons: list.filter((l) => l.type === 'giao-tiep' && (l.dialogue?.length ?? 0) > 0),
    }))
    .filter((g) => g.lessons.length > 0);
  const doneSet = new Set(progress.completedLessons);
  const total = byStage.reduce((n, g) => n + g.lessons.length, 0);
  let activeStage = byStage[0]?.stage ?? 1;

  const body = renderAppShell({
    root,
    activeTab: 'speak',
    title: 'Phòng Luyện Nói & Thu Âm',
    progress,
    settings,
  });

  const renderCard = (l: LessonItem) => {
    const turns = l.dialogue?.length ?? 0;
    const goals = (l.dialogue ?? []).filter((t) => t.goalLabel).length;
    const done = doneSet.has(l.id);
    return `
      <article class="clay-card" style="padding:18px;display:flex;flex-direction:column;gap:10px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
          <strong style="font-size:16px;line-height:1.3;">${escapeHtml(l.title)}</strong>
          ${done ? '<span class="chip" style="background:var(--read-soft);border-color:var(--read);font-size:12px;">✓ Đã học</span>' : ''}
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <span class="chip" style="font-size:12px;">💬 ${turns} lượt thoại</span>
          ${goals ? `<span class="chip" style="font-size:12px;">🎯 ${goals} mục tiêu nói</span>` : ''}
          <span class="chip" style="font-size:12px;background:var(--review-soft);border-color:var(--review);">⭐ ${l.xp} XP</span>
        </div>
        <a href="#/dialogue/${escapeHtml(l.id)}" class="btn btn-comm" style="margin-top:auto;">🎙️ Vào phòng thu luyện nói →</a>
      </article>`;
  };

  const draw = () => {
    const curGroup = byStage.find((g) => g.stage === activeStage) ?? byStage[0];
    body.innerHTML = `
      <section class="yw-classroom-banner">
        ${renderStudentBadgeHtml({ emote: 'wave' })}
        <div style="flex:1;min-width:240px;">
          <h2 style="margin:0 0 6px;font-size:23px;">🎙️ Phòng Luyện Nói · Trường Hoa Ngữ Ngọc Bảo</h2>
          <p style="margin:0 0 10px;color:var(--ink-muted);font-size:14.5px;">Nghe câu mẫu kèm Pinyin thanh điệu, bấm thu âm giọng đọc (chuẩn WAV phát mượt trên iPad/iPhone/PC), rồi nghe lại đối chiếu. Hiện có <strong>${total} bài hội thoại</strong>.</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <span class="chip" style="background:var(--surface);">1 · 🔊 Nghe mẫu + Pinyin</span>
            <span class="chip" style="background:var(--surface);">2 · 🎙️ Thu âm đọc theo</span>
            <span class="chip" style="background:var(--surface);">3 · ▶️ Nghe lại ngay</span>
          </div>
        </div>
      </section>

      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
        ${byStage
          .map(
            (g) =>
              `<button type="button" class="btn btn-sm ${g.stage === activeStage ? 'btn-comm' : 'btn-soft'}" data-speak-stage="${g.stage}">Cấp ${g.stage} (${g.lessons.length} bài)</button>`,
          )
          .join('')}
      </div>

      ${
        curGroup
          ? `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px;">
               ${curGroup.lessons.map(renderCard).join('')}
             </div>`
          : ''
      }
    `;
    mountStudentBadges(body);
    body.querySelectorAll<HTMLElement>('[data-speak-stage]').forEach((b) => {
      b.addEventListener('click', () => {
        activeStage = Number(b.dataset.speakStage ?? 1);
        draw();
      });
    });
  };

  draw();
  return () => {};
}
