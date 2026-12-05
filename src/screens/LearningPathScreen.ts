import { mountStudentBadges, renderStudentBadgeHtml } from '../components/Academy2dUi';
import { renderAppShell } from '../components/AppShell';
import { audioService } from '../services/audioPlayer';
import { loadCurriculum, loadStageLessons, loadStageWords } from '../services/contentLoader';
import {
  getDuoCompletedUnitIds,
  getMatchMadnessBest,
  getMistakeCount,
} from '../services/mistakeBank';
import {
  ensureProgress,
  ensureSettings,
  filterQueue,
  getAllCards,
  getTodayXp,
} from '../services/srsEngine';
import type { LessonItem, TopicMeta, WordItem } from '../types/curriculum';
import { escapeHtml } from '../utils/html';
import { colorizeTonePinyin } from '../utils/pinyinLookup';

interface PathNodeSpec {
  key: string;
  icon: string;
  label: string;
  href: string;
  done: boolean;
  isDuo?: boolean;
}

const SNAKE_OFFSETS = [0, 56, 82, 42, -46, -78];

export async function renderLearningPathScreen(root: HTMLElement): Promise<() => void> {
  const [curriculum, progress, settings, allCards] = await Promise.all([
    loadCurriculum(),
    ensureProgress(),
    ensureSettings(),
    getAllCards(),
  ]);

  const completedSet = new Set(progress.completedLessons);
  const duoDoneSet = new Set(getDuoCompletedUnitIds());
  const dueCount = filterQueue(allCards, 'due').length;
  const mistakeCount = getMistakeCount();
  const matchBest = getMatchMadnessBest();
  const todayXp = getTodayXp(progress);
  const dailyGoal = Math.max(30, (settings.dailyGoalMinutes ?? 10) * 5);
  const goalPct = Math.min(100, Math.round((todayXp / Math.max(1, dailyGoal)) * 100));

  const allTopics = curriculum.stages.flatMap((s) => s.topics);
  const firstUnfinishedTopic =
    allTopics.find((t) => !duoDoneSet.has(t.id) || t.lessonIds.some((id) => !completedSet.has(id))) ??
    allTopics[0];

  let activeStageId = firstUnfinishedTopic?.stage ?? 1;
  let guidebookModalEl: HTMLElement | null = null;

  const closeGuidebook = () => {
    guidebookModalEl?.remove();
    guidebookModalEl = null;
  };

  const openGuidebook = async (topic: TopicMeta) => {
    closeGuidebook();
    const [stageWords, stageLessons] = await Promise.all([
      loadStageWords(topic.stage),
      loadStageLessons(topic.stage),
    ]);
    const wordMap = new Map(stageWords.map((w) => [w.id, w]));
    const topicLessons = stageLessons.filter((l) => l.topicId === topic.id);
    const wordIds = new Set<string>();
    topicLessons.forEach((l) => l.newWords.forEach((id) => wordIds.add(id)));
    const words = Array.from(wordIds)
      .map((id) => wordMap.get(id))
      .filter((w): w is WordItem => Boolean(w));
    const grammars = topicLessons
      .map((l) => l.grammarSpotlight)
      .filter((g): g is NonNullable<LessonItem['grammarSpotlight']> => Boolean(g));

    const modal = document.createElement('div');
    modal.className = 'yw-guidebook-modal';
    modal.innerHTML = `
      <div class="yw-guidebook-card">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:14px;">
          <div>
            <div class="yw-room-pill" style="margin-bottom:6px;background:#0D9488;">📖 SỔ TAY CHỦ ĐỀ ${topic.id}</div>
            <h2 style="margin:0;font-size:21px;">${escapeHtml(topic.title)}</h2>
            <div style="font-size:13px;color:var(--ink-muted);">${escapeHtml(topic.subtitle)}</div>
          </div>
          <button type="button" class="btn btn-sm btn-soft" data-gb-close>✕ Đóng</button>
        </div>

        ${
          grammars.length > 0
            ? `<div style="margin-bottom:16px;">
                <h3 style="margin:0 0 8px;font-size:15.5px;">📐 Công thức ngữ pháp trọng tâm</h3>
                ${grammars
                  .map(
                    (g) => `
                    <div style="padding:12px 14px;border-radius:16px;background:#FFF7E8;border:2px solid #3B2A2E;margin-bottom:10px;">
                      <div style="font-weight:900;font-size:15px;color:#9A3412;">${escapeHtml(g.title)}</div>
                      <div style="font-weight:800;font-size:14px;margin:4px 0;color:#1D4ED8;">${escapeHtml(g.formula)}</div>
                      <div style="font-size:13.5px;line-height:1.45;">${escapeHtml(g.explainVi)}</div>
                      ${
                        g.examples?.[0]
                          ? `<div style="margin-top:8px;padding:8px 10px;border-radius:12px;background:#FFFDF8;border:1.5px dashed #D6C7B2;">
                              <div class="pinyin" style="font-size:12.5px;font-weight:800;">${colorizeTonePinyin(g.examples[0].pinyin)}</div>
                              <div class="hanzi" style="font-size:18px;font-weight:800;">${escapeHtml(g.examples[0].hanzi)}</div>
                              <div style="font-size:12.5px;color:var(--ink-muted);">${escapeHtml(g.examples[0].vi)}</div>
                            </div>`
                          : ''
                      }
                    </div>
                  `,
                  )
                  .join('')}
              </div>`
            : ''
        }

        <h3 style="margin:0 0 8px;font-size:15.5px;">🗣️ Từ vựng cốt lõi (${words.length} từ — chạm để nghe phát âm):</h3>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(175px,1fr));gap:8px;margin-bottom:16px;">
          ${words
            .map(
              (w) => `
              <button type="button" class="yw-match-card" data-gb-audio="${escapeHtml(w.audio ?? '')}" style="min-height:60px;padding:8px 10px;">
                <span class="pinyin" style="font-size:12.5px;">${colorizeTonePinyin(w.pinyin)}</span>
                <span class="hanzi" style="font-size:21px;">${escapeHtml(w.hanzi)}</span>
                <span style="font-size:12px;color:var(--ink-muted);">${escapeHtml(w.meaningVi)}</span>
              </button>
            `,
            )
            .join('')}
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;">
          <a href="#/duo/unit/${topic.id}" class="btn btn-comm">⚡ Vào Học Nhanh Chủ đề ${topic.id} →</a>
        </div>
      </div>
    `;

    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeGuidebook();
    });
    modal.querySelector('[data-gb-close]')?.addEventListener('click', closeGuidebook);
    modal.querySelectorAll<HTMLElement>('[data-gb-audio]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const a = btn.dataset.gbAudio;
        if (a) audioService.play(a, 0.95);
      });
    });
    document.body.appendChild(modal);
    guidebookModalEl = modal;
  };

  const body = renderAppShell({
    root,
    activeTab: 'practice',
    title: 'Lộ Trình Học Tập 2D',
    progress,
    settings,
  });

  const render = () => {
    const stage = curriculum.stages.find((s) => s.id === activeStageId) ?? curriculum.stages[0];
    let assignedCurrent = false;

    body.innerHTML = `
      <div class="yw-classroom-banner">
        ${renderStudentBadgeHtml({ emote: 'wave' })}
        <div style="flex:1;min-width:230px;">
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
            <span class="yw-room-pill" style="background:#16A34A;">🗺️ LỘ TRÌNH KIỂU DUOLINGO</span>
            <span class="yw-combo-pill">🔥 ${progress.streak} ngày liên tiếp</span>
            <span class="yw-hearts-pill" style="background:#FEF9C3;color:#854D0E;">⚡ ${todayXp}/${dailyGoal} XP hôm nay (${goalPct}%)</span>
          </div>
          <h1 style="margin:0 0 4px;font-size:23px;">Lộ Trình Tiếng Trung Ngọc Bảo · 4 Cấp · 28 Chủ Đề</h1>
          <div style="font-size:13.5px;color:var(--ink-muted);">Mỗi Chủ đề gồm <strong>Bài học Đa kỹ năng 3 phút</strong> (nghe, ghép cặp, xếp câu, thanh điệu, nói) cùng 5 phòng chuyên sâu & Sổ tay Ngữ pháp.</div>
        </div>
      </div>

      <!-- Dải 4 phòng luyện tập đặc trưng kiểu Duolingo -->
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;margin-bottom:18px;">
        <a href="#/pinyin-lab" class="clay-card" style="padding:14px;text-decoration:none;color:inherit;display:flex;align-items:center;gap:12px;">
          <span style="font-size:28px;">🔤</span>
          <div>
            <div style="font-weight:900;font-size:14.5px;">Bảng Pinyin & 4 Thanh</div>
            <div style="font-size:12px;color:var(--ink-muted);">Sơ đồ cao độ & luyện tai</div>
          </div>
        </a>
        <a href="#/match-madness" class="clay-card" style="padding:14px;text-decoration:none;color:inherit;display:flex;align-items:center;gap:12px;">
          <span style="font-size:28px;">⚡</span>
          <div>
            <div style="font-weight:900;font-size:14.5px;">Ghép Cặp 60 Giây</div>
            <div style="font-size:12px;color:var(--ink-muted);">${matchBest.bestScore > 0 ? `Kỷ lục: ${matchBest.bestScore}đ` : 'Phản xạ tốc độ ×5'}</div>
          </div>
        </a>
        <a href="#/duo/mistakes" class="clay-card" style="padding:14px;text-decoration:none;color:inherit;display:flex;align-items:center;gap:12px;">
          <span style="font-size:28px;">🎯</span>
          <div>
            <div style="font-weight:900;font-size:14.5px;">Sửa Lỗi Sai (${mistakeCount})</div>
            <div style="font-size:12px;color:var(--ink-muted);">${mistakeCount > 0 ? 'Ôn đúng các câu vừa nhầm' : 'Chưa có câu sai nào!'}</div>
          </div>
        </a>
        <a href="#/review" class="clay-card" style="padding:14px;text-decoration:none;color:inherit;display:flex;align-items:center;gap:12px;">
          <span style="font-size:28px;">🧠</span>
          <div>
            <div style="font-weight:900;font-size:14.5px;">Ôn Thẻ FSRS (${dueCount})</div>
            <div style="font-size:12px;color:var(--ink-muted);">Nhắc nhớ thông minh</div>
          </div>
        </a>
      </div>

      <!-- Chọn Cấp học -->
      <div class="yw-path-stage-tabs">
        ${curriculum.stages
          .map(
            (st) => `
            <button type="button" class="btn btn-sm ${st.id === stage.id ? 'btn-comm' : 'btn-soft'}" data-path-stage="${st.id}">
              Cấp ${st.id}: ${escapeHtml(st.title)}
            </button>
          `,
          )
          .join('')}
      </div>

      <!-- Đường Path các Chủ đề trong Cấp đang chọn -->
      <div>
        ${stage.topics
          .map((t) => {
            const gtId = t.lessonIds[0] ?? `t${t.id}-giao-tiep`;
            const listenId = t.lessonIds.find((id) => id.includes('nghe')) ?? `t${t.id}-nghe`;
            const writeId = t.lessonIds.find((id) => id.includes('viet')) ?? `t${t.id}-viet`;
            const readId = t.readingId ?? `r-t${t.id}`;
            const nodes: PathNodeSpec[] = [
              {
                key: `duo-${t.id}`,
                icon: '⚡',
                label: 'Học Nhanh 3 Phút',
                href: `#/duo/unit/${t.id}`,
                done: duoDoneSet.has(t.id),
                isDuo: true,
              },
              {
                key: `gt-${t.id}`,
                icon: '💬',
                label: 'Từ vựng & Mẫu câu',
                href: `#/lesson/${gtId}`,
                done: completedSet.has(gtId),
              },
              {
                key: `nghe-${t.id}`,
                icon: '🎧',
                label: 'Luyện Nghe',
                href: `#/listening/${listenId}`,
                done: completedSet.has(listenId),
              },
              {
                key: `hoi-${t.id}`,
                icon: '🗣️',
                label: 'Hội Thoại & Thu Âm',
                href: `#/dialogue/${gtId}`,
                done: completedSet.has(gtId),
              },
              {
                key: `doc-${t.id}`,
                icon: '📖',
                label: 'Đọc Hiểu',
                href: `#/reading/${readId}`,
                done: completedSet.has(readId),
              },
              {
                key: `viet-${t.id}`,
                icon: '✍️',
                label: 'Viết Chữ Hán',
                href: `#/writing/${writeId}`,
                done: completedSet.has(writeId),
              },
            ];

            const doneCount = nodes.filter((n) => n.done).length;
            const isActiveUnit = t.id === firstUnfinishedTopic?.id;

            return `
              <section class="yw-path-unit">
                <div class="yw-path-unit-header stage-${stage.id}">
                  <div>
                    <div style="font-size:12px;font-weight:800;opacity:0.9;letter-spacing:0.04em;">CẤP ${stage.id} · CHỦ ĐỀ ${t.id} · ${doneCount}/${nodes.length} CHẶNG</div>
                    <h2 style="margin:2px 0 0;font-size:20px;color:#FFFDF8;">${escapeHtml(t.title)}</h2>
                    <div style="font-size:13px;opacity:0.92;">${escapeHtml(t.subtitle)}</div>
                  </div>
                  <button type="button" class="btn btn-sm" style="background:rgba(255,253,248,0.95);color:#2B1F24;" data-open-guidebook="${t.id}">
                    📖 Sổ tay Unit
                  </button>
                </div>

                <div class="yw-path-track">
                  ${nodes
                    .map((n, idx) => {
                      const offset = SNAKE_OFFSETS[idx % SNAKE_OFFSETS.length];
                      let isCurrent = false;
                      if (!assignedCurrent && !n.done) {
                        isCurrent = true;
                        assignedCurrent = true;
                      }
                      const stateCls = isCurrent
                        ? 'is-current'
                        : n.done
                          ? 'is-done'
                          : n.isDuo
                            ? 'is-duo'
                            : '';
                      const showCompanion = idx === 2 && isActiveUnit;
                      return `
                        <div class="yw-path-row">
                          <div class="yw-path-node-wrap" style="transform:translateX(${offset}px);">
                            ${isCurrent ? `<span class="yw-path-start-tag">▶ BẮT ĐẦU</span>` : ''}
                            <a href="${escapeHtml(n.href)}" class="yw-path-node ${stateCls}" title="${escapeHtml(n.label)}">
                              <span>${n.done ? '⭐' : n.icon}</span>
                            </a>
                            <span class="yw-path-node-label">${escapeHtml(n.label)}</span>
                          </div>
                          ${showCompanion ? `<div style="margin-left:18px;">${renderStudentBadgeHtml({ size: 'sm', emote: 'cheer' })}</div>` : ''}
                        </div>
                      `;
                    })
                    .join('')}
                </div>
              </section>
            `;
          })
          .join('')}

        ${
          stage.stageTestId
            ? `<div style="display:flex;flex-direction:column;align-items:center;gap:8px;padding:12px 0 24px;">
                <a href="#/stage-test/${escapeHtml(stage.stageTestId)}" class="yw-path-node is-boss" title="Thi Lên Cấp ${stage.id}">🏆</a>
                <div style="font-weight:900;font-size:15px;">🏆 Thi Tốt Nghiệp Cấp ${stage.id}</div>
                <div style="font-size:12.5px;color:var(--ink-muted);">Kiểm tra tổng hợp 4 kỹ năng Nghe · Nói · Đọc · Viết</div>
              </div>`
            : ''
        }
      </div>
    `;

    mountStudentBadges(body);

    body.querySelectorAll<HTMLElement>('[data-path-stage]').forEach((b) => {
      b.addEventListener('click', () => {
        activeStageId = Number(b.dataset.pathStage) || 1;
        render();
      });
    });

    body.querySelectorAll<HTMLElement>('[data-open-guidebook]').forEach((b) => {
      b.addEventListener('click', () => {
        const tid = Number(b.dataset.openGuidebook);
        const topic = allTopics.find((x) => x.id === tid);
        if (topic) void openGuidebook(topic);
      });
    });
  };

  render();

  return () => {
    closeGuidebook();
    audioService.stop();
  };
}
