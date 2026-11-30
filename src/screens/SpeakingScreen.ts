import { renderAppShell } from '../components/AppShell';
import { renderBaoSvg } from '../components/BaoMascot';
import { loadStageLessons } from '../services/contentLoader';
import { resolveWardrobe } from '../services/shopCatalog';
import { ensureProgress, ensureSettings } from '../services/srsEngine';
import type { LessonItem } from '../types/curriculum';
import { escapeHtml } from '../utils/html';

/**
 * Luyện nói — trung tâm shadowing: chọn một bài hội thoại, nghe câu mẫu,
 * nói theo và được chấm điểm phát âm từng chữ ngay trong màn hình Hội thoại
 * (máy không hỗ trợ nhận dạng giọng nói thì rơi về thu âm nghe lại đối chiếu).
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
  const wardrobe = resolveWardrobe(progress);
  const byStage: { stage: number; lessons: LessonItem[] }[] = [s1, s2, s3, s4]
    .map((list, i) => ({
      stage: i + 1,
      lessons: list.filter((l) => l.type === 'giao-tiep' && (l.dialogue?.length ?? 0) > 0),
    }))
    .filter((g) => g.lessons.length > 0);
  const doneSet = new Set(progress.completedLessons);
  const total = byStage.reduce((n, g) => n + g.lessons.length, 0);

  const body = renderAppShell({
    root,
    activeTab: 'speak',
    title: 'Luyện nói',
    progress,
    settings,
  });

  const card = (l: LessonItem) => {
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
        <a href="#/dialogue/${escapeHtml(l.id)}" class="btn btn-comm" style="margin-top:auto;">🎙️ Bắt đầu luyện nói →</a>
      </article>`;
  };

  body.innerHTML = `
    <section class="clay-card speak-intro" style="padding:22px;margin-bottom:20px;background:linear-gradient(118deg,#FFE7EC 0%,#FFFBF3 55%,#D8F7EE 100%);border-color:var(--comm);">
      <div style="display:flex;gap:18px;align-items:center;flex-wrap:wrap;">
        ${renderBaoSvg({ mood: 'happy', size: 96, wardrobe })}
        <div style="flex:1;min-width:240px;">
          <h2 style="margin:0 0 6px;font-size:24px;">🗣️ Luyện nói cùng Bao</h2>
          <p style="margin:0 0 12px;color:var(--ink-muted);font-size:15px;">Nghe câu mẫu, nói theo rồi để máy chấm điểm phát âm từng chữ và chỉ chỗ sai cho bạn sửa (máy nào chưa hỗ trợ chấm tự động thì thu âm nghe lại đối chiếu như cũ). Có ${total} bài hội thoại đang chờ bạn.</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <span class="chip" style="background:var(--surface);">1 · 🔊 Nghe mẫu</span>
            <span class="chip" style="background:var(--surface);">2 · 🎙️ Nói theo</span>
            <span class="chip" style="background:var(--surface);">3 · 🎯 Chấm điểm & sửa lỗi</span>
          </div>
        </div>
      </div>
    </section>

    ${byStage
      .map(
        (g) => `
      <section style="margin-bottom:22px;">
        <h3 style="margin:0 0 12px;font-size:18px;">Chặng ${g.stage} · ${g.lessons.length} bài</h3>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px;">
          ${g.lessons.map(card).join('')}
        </div>
      </section>`
      )
      .join('')}
  `;
  return () => {};
}
