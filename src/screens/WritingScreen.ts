import confetti from 'canvas-confetti';
import HanziWriter from 'hanzi-writer';
import { mountStudentBadges, renderStudentBadgeHtml } from '../components/Academy2dUi';
import { renderFocusShell } from '../components/AppShell';
import { iconSvg } from '../components/Icons';
import { audioService } from '../services/audioPlayer';
import {
  loadRadicals,
  loadStageLessons,
  loadStageWords,
  resolveStageForLessonId,
} from '../services/contentLoader';
import { requestPersistentStorage } from '../services/pwa';
import {
  addCardToSrs,
  ensureProgress,
  ensureSettings,
  recordStudyActivity,
} from '../services/srsEngine';
import { GUEST_ACCUMULATION_HINT, isGuest } from '../services/cloudSync';
import { escapeHtml } from '../utils/html';
import { colorizeTonePinyin } from '../utils/pinyinLookup';

const base = import.meta.env.BASE_URL;

type WriteLevel = 1 | 2 | 3;

export async function renderWritingScreen(root: HTMLElement, lessonId: string): Promise<() => void> {
  requestPersistentStorage();
  const stage = resolveStageForLessonId(lessonId);
  const [lessons, radicalsBundle, words, _progress, settings] = await Promise.all([
    loadStageLessons(stage),
    loadRadicals(),
    loadStageWords(stage),
    ensureProgress(),
    ensureSettings(),
  ]);
  void _progress;
  const writingLessons = lessons.filter((l) => l.type === 'viet');
  const lesson = writingLessons.find((l) => l.id === lessonId) ?? writingLessons[0];
  if (!lesson || !lesson.writingChars?.length) {
    root.innerHTML = `<div style="padding:40px;text-align:center;"><h2>Chưa có bài viết</h2><a href="#/" class="btn btn-write">Về Thành Phố</a></div>`;
    return () => {};
  }

  const chars = lesson.writingChars;
  const coinReward = lesson.coinReward ?? 30;
  const shell = renderFocusShell({
    root,
    progressPct: 10,
    accentVar: 'var(--write)',
    wide: true,
    roomTitle: '✍️ Phòng Luyện Viết Hán Tự',
  });

  let charIdx = 0;
  let level: WriteLevel = 1; // 1 = tô mờ, 2 = mẫu nhạt, 3 = viết từ trí nhớ
  let strokeProgress = 'Sẵn sàng viết nét đầu';
  let errorHint = '';
  let charDone = false;
  // Chữ đã viết xong quiz trong phiên — dedupe theo chữ (mỗi chữ qua 3 mức
  // học lại vẫn chỉ tính 1) cho thành tựu Kỹ năng viết.
  const writtenChars = new Set<string>();
  let quizMode = false;
  let quizResult: { ok: boolean; picked: string } | null = null;
  let finishedAll = false;
  let unmounted = false;
  let writer: HanziWriter | null = null;
  let modalEl: HTMLElement | null = null;
  let keyHandler: ((e: KeyboardEvent) => void) | null = null;

  const setKey = (fn: ((e: KeyboardEvent) => void) | null) => {
    if (keyHandler) document.removeEventListener('keydown', keyHandler);
    keyHandler = fn;
    if (fn) document.addEventListener('keydown', fn);
  };

  const closeModal = () => {
    modalEl?.remove();
    modalEl = null;
  };

  const openRadicalModal = (rad: string, note: string) => {
    closeModal();
    const radInfo = radicalsBundle.radicals[rad];
    const siblings = radInfo?.chars ?? [];
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal-card" role="dialog" aria-label="Bộ thủ ${escapeHtml(rad)}">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <h2 style="margin:0;">Bộ thủ <span class="hanzi" style="font-size:28px;">${escapeHtml(rad)}</span></h2>
          <button type="button" class="btn btn-sm btn-soft" data-rad-close>${iconSvg('close', 16)}</button>
        </div>
        <p style="margin:0 0 12px;">${escapeHtml(note)}</p>
        ${radInfo?.meaning ? `<div style="font-size:14px;color:var(--ink-muted);margin-bottom:10px;">Nghĩa gốc: ${escapeHtml(radInfo.meaning)}</div>` : ''}
        <div style="font-weight:800;margin-bottom:8px;">Các chữ cùng bộ trong giáo trình:</div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;">
          ${siblings.map((c) => `<span class="chip hanzi" style="font-size:22px;padding:6px 12px;background:var(--write-soft);">${escapeHtml(c)}</span>`).join('') || '<span style="color:var(--ink-muted);">Đang cập nhật</span>'}
        </div>
      </div>
    `;
    document.body.appendChild(backdrop);
    modalEl = backdrop;
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal();
    });
    backdrop.querySelector('[data-rad-close]')?.addEventListener('click', closeModal);
  };

  const mountWriter = (ch: string) => {
    const target = shell.body.querySelector<HTMLElement>('[data-hw-target]');
    if (!target) return;
    target.innerHTML = '';

    const canvasSize = Math.min(480, Math.max(280, window.innerWidth - 48));
    target.style.width = `${canvasSize}px`;
    target.style.height = `${canvasSize}px`;

    const showOutline = level === 1 || level === 2;
    const outlineColor = level === 1 ? '#D8D2CC' : '#EFE9E0';

    writer = HanziWriter.create(target, ch, {
      width: canvasSize,
      height: canvasSize,
      padding: 24,
      showOutline,
      outlineColor,
      strokeColor: '#3D3654',
      radicalColor: '#D97E06',
      highlightColor: '#FF9600',
      drawingColor: '#3D3654',
      drawingWidth: 16,
      showHintAfterMisses: 2,
      charDataLoader: async (char) => {
        const res = await fetch(`${base}strokes/${encodeURIComponent(char)}.json`);
        if (!res.ok) throw new Error(`Missing stroke data for ${char}`);
        return res.json();
      },
    });

    writer.quiz({
      onCorrectStroke(strokeData) {
        errorHint = '';
        audioService.playSfx('pop');
        const total = strokeData.strokeNum + 1 + strokeData.strokesRemaining;
        strokeProgress = `Nét ${strokeData.strokeNum + 1}/${total}`;
        const progEl = shell.body.querySelector('[data-stroke-progress]');
        if (progEl) progEl.textContent = strokeProgress;
        const errEl = shell.body.querySelector('[data-stroke-err]');
        if (errEl) errEl.textContent = '';
      },
      onMistake(strokeData) {
        audioService.playSfx('err');
        errorHint = `Chưa đúng thứ tự ở nét ${strokeData.strokeNum + 1} — nhìn vạch gợi ý sáng để viết lại nhé!`;
        const errEl = shell.body.querySelector('[data-stroke-err]');
        if (errEl) errEl.textContent = errorHint;
      },
      onComplete() {
        audioService.playSfx('ok');
        charDone = true;
        writtenChars.add(ch);
        if (!settings.reducedMotion) {
          confetti({ particleCount: 28, spread: 50, colors: ['#FF9600', '#FFC531'], origin: { y: 0.7 } });
        }
        render();
      },
    });
  };

  const render = () => {
    setKey(null);
    if (finishedAll) {
      shell.setProgress(100, 'Hoàn thành');
      shell.body.innerHTML = `
        <div class="clay-card milestone-banner" style="max-width:720px;margin:0 auto;padding:32px;text-align:center;">
          <div style="display:flex;justify-content:center;margin-bottom:8px;">${renderStudentBadgeHtml({ emote: 'cheer' })}</div>
          <h2 style="margin:10px 0 6px;">✍️ Hoàn thành bài viết: ${escapeHtml(lesson.title)}</h2>
          <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;margin:10px 0 12px;">
            ${isGuest()
              ? `<span class="chip" style="background:var(--comm-soft);border-color:var(--comm);">🔐 ${GUEST_ACCUMULATION_HINT}</span>`
              : `<span class="chip" style="background:var(--review-soft);border-color:var(--review);">⭐ +${lesson.xp} XP</span>
                 <span class="chip coin-chip">🎋 +${coinReward} Xu</span>`}
          </div>
          <p style="margin:0 0 18px;color:var(--ink-muted);">Đã thêm ${chars.length} mặt thẻ viết vào Ôn tập FSRS.</p>
          <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
            ${(() => {
              const trackPrefix = lesson.id.match(/^(nc-|bc-)/)?.[1] ?? '';
              return lesson.topicId < 28
                ? `<a href="#/lesson/${trackPrefix}t${lesson.topicId + 1}-giao-tiep" class="btn btn-comm">🚀 Sang Chủ đề ${lesson.topicId + 1} →</a>`
                : '';
            })()}
            <a href="#/" class="btn btn-write">🏙️ Về Thành Phố</a>
          </div>
        </div>
      `;
      mountStudentBadges(shell.body);
      return;
    }

    const cur = chars[charIdx];
    shell.setProgress(((charIdx + (quizMode ? 0.6 : 0.2)) / chars.length) * 100, `Chữ ${charIdx + 1}/${chars.length}`);

    const stagePills = [1, 2, 3, 4]
      .map(
        (s) =>
          `<button type="button" class="btn btn-sm ${s === stage ? 'btn-write' : 'btn-soft'}" data-write-stage="${s}">Chặng ${s}</button>`
      )
      .join('');

    const selectOptions = writingLessons
      .map(
        (l) => `<option value="${escapeHtml(l.id)}" ${l.id === lesson.id ? 'selected' : ''}>${escapeHtml(l.title)}</option>`
      )
      .join('');

    shell.body.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          ${stagePills}
          <select data-write-select aria-label="Chọn bài viết" style="padding:8px 12px;border-radius:14px;border:1.5px solid var(--border);background:var(--surface);font-weight:700;font-size:14px;">
            ${selectOptions}
          </select>
        </div>
        <div class="segmented" aria-label="Mức viết">
          <button type="button" data-w-lvl="1" aria-pressed="${level === 1}">1. Tô nét mờ</button>
          <button type="button" data-w-lvl="2" aria-pressed="${level === 2}">2. Mẫu nhạt</button>
          <button type="button" data-w-lvl="3" aria-pressed="${level === 3}">3. Tự nhớ</button>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:minmax(0,500px) minmax(260px,360px);gap:24px;align-items:start;justify-content:center;" class="write-grid">
        <div>
          <div class="clay-card" style="padding:14px;display:flex;justify-content:center;align-items:center;position:relative;">
            <div style="position:relative;border-radius:18px;overflow:hidden;border:1.5px solid var(--border);background:linear-gradient(to right, transparent 49.5%, #F1E4D8 49.5%, #F1E4D8 50.5%, transparent 50.5%), linear-gradient(to bottom, transparent 49.5%, #F1E4D8 49.5%, #F1E4D8 50.5%, transparent 50.5%), linear-gradient(45deg, transparent 49.6%, #F6ECE2 49.6%, #F6ECE2 50.4%, transparent 50.4%), linear-gradient(-45deg, transparent 49.6%, #F6ECE2 49.6%, #F6ECE2 50.4%, transparent 50.4%), #FFFFFF;">
              <div data-hw-target></div>
            </div>
          </div>

          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px;">
            <button type="button" class="btn btn-soft" data-animate-stroke>Xem nét (Space)</button>
            <button type="button" class="btn btn-soft" data-reset-stroke>[R] Viết lại</button>
            ${
              charDone && !quizMode
                ? `<button type="button" class="btn btn-write" data-next-level>
                     ${level < 3 ? `Lên mức ${level + 1} (Enter)` : 'Sang mini-quiz nhận diện (Enter) →'}
                   </button>`
                : ''
            }
          </div>

          ${
            quizMode
              ? `<div class="clay-card" style="padding:20px;margin-top:16px;">
                   <h3 style="margin:0 0 8px;">Mini-quiz nhận diện: Đâu là chữ "${escapeHtml(cur.meaningVi)}" (${escapeHtml(cur.pinyin)})?</h3>
                   <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:12px;">
                     ${cur.lookalikes
                       .map((lk, i) => {
                         const isPicked = quizResult?.picked === lk.hanzi;
                         const cls = quizResult
                           ? lk.hanzi === cur.char
                             ? 'btn-read'
                             : isPicked
                             ? 'btn-comm'
                             : 'btn-soft'
                           : 'btn-soft';
                         return `<button type="button" class="btn ${cls}" data-lk-opt="${escapeHtml(lk.hanzi)}" style="padding:14px 8px;flex-direction:column;">
                           <span class="hanzi" style="font-size:28px;">${escapeHtml(lk.hanzi)}</span>
                           <span style="font-size:11px;color:var(--ink-muted);">[${i + 1}]</span>
                         </button>`;
                       })
                       .join('')}
                   </div>
                   ${
                     quizResult
                       ? `<div style="margin-top:12px;display:flex;justify-content:space-between;align-items:center;gap:10px;">
                            <span style="font-weight:700;">${quizResult.ok ? 'Chuẩn xác!' : `Chữ đúng là ${cur.char} (${cur.meaningVi})`}</span>
                            <button type="button" class="btn btn-write" data-next-char>${charIdx + 1 < chars.length ? 'Chữ tiếp theo (Enter) →' : 'Hoàn thành bài viết (Enter)'}</button>
                          </div>`
                       : ''
                   }
                 </div>`
              : ''
          }
        </div>

        <aside class="clay-card" style="padding:22px;display:flex;flex-direction:column;gap:14px;">
          <div style="display:flex;gap:6px;flex-wrap:wrap;" aria-label="Tiến độ chữ">
            ${chars.map((c, i) => `<span title="${escapeHtml(c.char)}" style="width:12px;height:12px;border-radius:999px;background:${i < charIdx || charDone && i === charIdx ? 'var(--write)' : i === charIdx ? 'var(--review)' : 'var(--border)'};border:1.5px solid ${i === charIdx ? 'var(--write-lip)' : 'transparent'};"></span>`).join('')}
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
            <div>
              <div class="hanzi-lg">${level === 3 && !charDone ? '？' : escapeHtml(cur.char)}</div>
              <div class="pinyin" style="font-size:19px;font-weight:800;">${colorizeTonePinyin(cur.pinyin)}</div>
              <div style="font-size:18px;font-weight:800;margin-top:4px;">${escapeHtml(cur.meaningVi)}</div>
            </div>
            ${renderStudentBadgeHtml({ size: 'sm', emote: charDone ? 'cheer' : 'none' })}
          </div>

          <div style="padding:12px;border-radius:14px;background:var(--write-soft);font-weight:700;font-size:14px;" data-stroke-progress>
            ${escapeHtml(strokeProgress)}
          </div>
          <div data-stroke-err style="font-size:14px;color:var(--comm-lip);font-weight:700;min-height:20px;">
            ${escapeHtml(errorHint)}
          </div>

          <div>
            <div style="font-size:13px;font-weight:800;color:var(--ink-muted);margin-bottom:6px;">Bộ thủ cấu thành (bấm để xem chi tiết):</div>
            <button type="button" class="btn btn-sm btn-soft" data-open-rad="${escapeHtml(cur.radical)}">
              <span class="hanzi" style="font-size:20px;">${escapeHtml(cur.radical)}</span> · Giải thích bộ thủ
            </button>
          </div>
        </aside>
      </div>
      <style>
        @media (max-width: 920px) {
          .write-grid { grid-template-columns: 1fr !important; }
        }
      </style>
    `;

    mountStudentBadges(shell.body);
    mountWriter(cur.char);

    shell.body.querySelectorAll<HTMLElement>('[data-write-stage]').forEach((b) => {
      b.addEventListener('click', async () => {
        const nextStage = Number(b.dataset.writeStage);
        const list = (await loadStageLessons(nextStage)).filter((l) => l.type === 'viet');
        if (list[0]) window.location.hash = `#/writing/${list[0].id}`;
      });
    });

    shell.body.querySelector<HTMLSelectElement>('[data-write-select]')?.addEventListener('change', (e) => {
      window.location.hash = `#/writing/${(e.currentTarget as HTMLSelectElement).value}`;
    });

    shell.body.querySelectorAll<HTMLElement>('[data-w-lvl]').forEach((b) => {
      b.addEventListener('click', () => {
        level = Number(b.dataset.wLvl) as WriteLevel;
        charDone = false;
        strokeProgress = 'Sẵn sàng viết nét đầu';
        render();
      });
    });

    const animateChar = () => {
      writer?.animateCharacter({
        onComplete: () => {
          if (!unmounted) mountWriter(cur.char);
        },
      });
    };
    shell.body.querySelector('[data-animate-stroke]')?.addEventListener('click', animateChar);

    const resetChar = () => {
      charDone = false;
      errorHint = '';
      strokeProgress = 'Sẵn sàng viết nét đầu';
      render();
    };
    shell.body.querySelector('[data-reset-stroke]')?.addEventListener('click', resetChar);

    const advanceLevel = () => {
      if (level < 3) {
        level = (level + 1) as WriteLevel;
        charDone = false;
        strokeProgress = `Mức ${level}: viết lại chữ ${cur.char}`;
      } else {
        quizMode = true;
      }
      render();
    };
    shell.body.querySelector('[data-next-level]')?.addEventListener('click', advanceLevel);

    shell.body.querySelectorAll<HTMLElement>('[data-open-rad]').forEach((b) => {
      b.addEventListener('click', () => openRadicalModal(b.dataset.openRad!, cur.radicalNoteVi));
    });

    const pickLookalike = async (picked: string) => {
      if (quizResult) return;
      const ok = picked === cur.char;
      audioService.playSfx(ok ? 'ok' : 'err');
      quizResult = { ok, picked };
      const matchedWord = words.find((w) => w.hanzi === cur.char) ?? words.find((w) => w.hanzi.includes(cur.char));
      await addCardToSrs({
        itemId: `char-${cur.char}`,
        facet: 'writing',
        hanzi: cur.char,
        pinyin: cur.pinyin,
        meaningVi: cur.meaningVi,
        example: matchedWord?.examples[0],
        audio: matchedWord?.audio,
        isWeakWriting: !ok,
      });
      render();
    };

    shell.body.querySelectorAll<HTMLElement>('[data-lk-opt]').forEach((b) => {
      b.addEventListener('click', () => pickLookalike(b.dataset.lkOpt!));
    });

    const advanceChar = async () => {
      if (charIdx + 1 < chars.length) {
        charIdx += 1;
        level = 1;
        charDone = false;
        quizMode = false;
        quizResult = null;
        strokeProgress = 'Sẵn sàng viết nét đầu';
        render();
      } else {
        finishedAll = true;
        audioService.playSfx('coin');
        await recordStudyActivity({ xpEarned: lesson.xp, coinsEarned: coinReward, skill: 'viet', completedLessonId: lesson.id, writingCorrectAdd: writtenChars.size });
        render();
      }
    };
    shell.body.querySelector('[data-next-char]')?.addEventListener('click', advanceChar);

    setKey((e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (e.key === 'Escape') {
        closeModal();
      } else if (e.key === ' ') {
        e.preventDefault();
        animateChar();
      } else if (e.key === 'r' || e.key === 'R') {
        resetChar();
      } else if (e.key === 'Enter') {
        if (quizMode && quizResult) {
          e.preventDefault();
          advanceChar();
        } else if (charDone && !quizMode) {
          e.preventDefault();
          advanceLevel();
        }
      } else if (quizMode && !quizResult) {
        const n = Number(e.key);
        if (n >= 1 && n <= cur.lookalikes.length) {
          pickLookalike(cur.lookalikes[n - 1].hanzi);
        }
      }
    });
  };

  render();
  return () => {
    unmounted = true;
    setKey(null);
    writer?.cancelQuiz();
    closeModal();
    audioService.stop();
  };
}
