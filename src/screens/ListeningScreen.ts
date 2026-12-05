import { renderFocusShell } from '../components/AppShell';
import { mountStudentBadges, renderStudentBadgeHtml } from '../components/Academy2dUi';
import { iconSvg } from '../components/Icons';
import { audioService } from '../services/audioPlayer';
import { recordMistake } from '../services/mistakeBank';
import { loadStageLessons, loadStageWords, resolveStageForLessonId } from '../services/contentLoader';
import { requestPersistentStorage } from '../services/pwa';
import { ensureProgress, ensureSettings, recordStudyActivity } from '../services/srsEngine';
import { GUEST_ACCUMULATION_HINT, isGuest } from '../services/cloudSync';
import { escapeHtml } from '../utils/html';
import { shuffledOrder } from '../utils/shuffle';
import { buildPinyinMap, colorizeTonePinyin, hasHanzi, pinyinForHanzi } from '../utils/pinyinLookup';

export async function renderListeningScreen(root: HTMLElement, lessonId: string): Promise<() => void> {
  requestPersistentStorage();
  const stage = resolveStageForLessonId(lessonId);
  const [lessons, _progress, settings, stageWords] = await Promise.all([
    loadStageLessons(stage),
    ensureProgress(),
    ensureSettings(),
    loadStageWords(stage),
  ]);
  void _progress;
  const pyMap = buildPinyinMap(stageWords);
  const listeningLessons = lessons.filter((l) => l.type === 'nghe');
  const lesson = listeningLessons.find((l) => l.id === lessonId) ?? listeningLessons[0];
  if (!lesson || !lesson.exercises?.length) {
    root.innerHTML = `<div style="padding:40px;text-align:center;"><h2>Chưa có bài nghe</h2><a href="#/" class="btn btn-listen">Về Thành Phố</a></div>`;
    return () => {};
  }

  const exercises = lesson.exercises;
  const coinReward = lesson.coinReward ?? 30;
  audioService.preload(exercises.flatMap((ex) => [ex.audio, ex.audioSlow]));

  const shell = renderFocusShell({
    root,
    progressPct: 10,
    accentVar: 'var(--listen)',
    roomTitle: '🎧 Phòng Luyện Nghe',
  });

  let idx = 0;
  let speed: '0.75' | '1' | '1.25' = '1';
  let subtitleMode: 'all' | 'new' | 'off' = settings.pinyinMode === 'off' ? 'new' : 'all';
  let showPinyin = settings.pinyinMode !== 'off';
  let isPlaying = false;
  let loopTrack = false;
  let chosenTiles: string[] = [];
  let tilePool: string[] = [...(exercises[0].tiles ?? [])];
  let feedback: { ok: boolean; msg: string } | null = null;
  let completed = false;
  // Đếm câu nghe ĐÚNG cho thành tựu Kỹ năng nghe — mỗi câu chỉ tính 1 lần
  // trong phiên (kể cả khi quay lại câu cũ), cộng qua recordStudyActivity.
  let correctCount = 0;
  const countedCorrectIdx = new Set<number>();
  let keyHandler: ((e: KeyboardEvent) => void) | null = null;

  const setKey = (fn: ((e: KeyboardEvent) => void) | null) => {
    if (keyHandler) document.removeEventListener('keydown', keyHandler);
    keyHandler = fn;
    if (fn) document.addEventListener('keydown', fn);
  };

  const playCurrent = (forceSlow = false) => {
    const ex = exercises[idx];
    if (!ex) return;
    const useSlow = forceSlow || speed === '0.75';
    const src = useSlow && ex.audioSlow ? ex.audioSlow : ex.audio;
    if (!src) return;
    const rate = !useSlow && speed === '1.25' ? 1.25 : 1;
    isPlaying = true;
    render();
    audioService.play(src, rate, () => {
      isPlaying = false;
      if (loopTrack && !feedback) {
        playCurrent(false);
      } else {
        render();
      }
    });
  };

  let rewardRecorded = false;

  const goTo = (nextIdx: number) => {
    audioService.stop();
    isPlaying = false;
    feedback = null;
    if (nextIdx >= exercises.length) {
      completed = true;
      audioService.playSfx('coin');
      if (!rewardRecorded) {
        rewardRecorded = true;
        recordStudyActivity({ xpEarned: lesson.xp, coinsEarned: coinReward, skill: 'nghe', completedLessonId: lesson.id, listeningCorrectAdd: correctCount });
      }
      render();
      return;
    }
    idx = Math.max(0, nextIdx);
    chosenTiles = [];
    tilePool = [...(exercises[idx].tiles ?? [])];
    render();
  };

  const checkAnswer = (userVal: string, expected: string) => {
    const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, '');
    const ok = norm(userVal) === norm(expected);
    if (ok && !feedback && !countedCorrectIdx.has(idx)) {
      countedCorrectIdx.add(idx);
      correctCount += 1;
    }
    audioService.playSfx(ok ? 'ok' : 'err');
    if (!ok) {
      playCurrent(true);
    }
    const expectedPy = hasHanzi(expected) ? pinyinForHanzi(expected, pyMap) : undefined;
    if (!ok) {
      const exCur = exercises[idx];
      const hz = exCur?.audioText || (hasHanzi(expected) ? expected : '');
      if (hz) {
        recordMistake({
          id: `listen-${lesson.id}-${exCur?.id ?? idx}`,
          topicId: lesson.topicId,
          stage,
          hanzi: hz,
          pinyin: pinyinForHanzi(hz, pyMap) ?? '',
          meaningVi: hasHanzi(expected) ? (exCur?.promptVi ?? expected) : expected,
          audio: exCur?.audio,
        });
      }
    }
    feedback = {
      ok,
      msg: ok
        ? 'Nghe chuẩn lắm!'
        : `Đáp án đúng: ${expected}${expectedPy ? ` (${expectedPy})` : ''} — đang phát lại bản chậm 0.75×`,
    };
    render();
  };

  const render = () => {
    setKey(null);
    if (completed) {
      shell.setProgress(100, 'Hoàn thành');
      shell.body.innerHTML = `
        <div class="clay-card milestone-banner" style="max-width:760px;margin:0 auto;padding:32px;text-align:center;">
          <div style="display:flex;justify-content:center;margin-bottom:8px;">${renderStudentBadgeHtml({ emote: 'cheer' })}</div>
          <h2 style="margin:10px 0 6px;">🎧 Hoàn thành bài nghe: ${escapeHtml(lesson.title)}</h2>
          <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;margin:10px 0 18px;">
            ${isGuest()
              ? `<span class="chip" style="background:var(--comm-soft);border-color:var(--comm);">🔐 ${GUEST_ACCUMULATION_HINT}</span>`
              : `<span class="chip" style="background:var(--review-soft);border-color:var(--review);">⭐ +${lesson.xp} XP</span>
                 <span class="chip coin-chip">🎋 +${coinReward} Xu</span>`}
          </div>
          <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
            <a href="#/writing/${lesson.id.match(/^(nc-|bc-)/)?.[1] ?? ''}t${lesson.topicId}-viet" class="btn btn-write">✍️ Sang bài Viết cùng chủ đề →</a>
            <a href="#/" class="btn btn-listen">🏙️ Về Thành Phố</a>
            <button type="button" class="btn btn-soft" data-replay-listen>Nghe lại từ đầu</button>
          </div>
        </div>
      `;
      mountStudentBadges(shell.body);
      shell.body.querySelector('[data-replay-listen]')?.addEventListener('click', () => {
        completed = false;
        goTo(0);
      });
      return;
    }

    const ex = exercises[idx];
    shell.setProgress(((idx + 1) / exercises.length) * 95, `${idx + 1}/${exercises.length}`);

    const stagePills = [1, 2, 3, 4]
      .map(
        (s) =>
          `<button type="button" class="btn btn-sm ${s === stage ? 'btn-listen' : 'btn-soft'}" data-listen-stage="${s}">Chặng ${s}</button>`
      )
      .join('');

    const selectOptions = listeningLessons
      .map(
        (l) => `<option value="${escapeHtml(l.id)}" ${l.id === lesson.id ? 'selected' : ''}>${escapeHtml(l.title)}</option>`
      )
      .join('');

    const shownTranscript =
      subtitleMode !== 'off' && ex.audioText
        ? subtitleMode === 'new'
          ? `${ex.audioText.slice(0, 2)}…`
          : ex.audioText
        : '';
    const transcriptPy =
      showPinyin && shownTranscript
        ? subtitleMode === 'new'
          ? pinyinForHanzi(ex.audioText!.slice(0, 2), pyMap)
          : (ex.pinyinPrompt || pinyinForHanzi(ex.audioText!, pyMap))
        : undefined;

    shell.body.innerHTML = `
      <div style="max-width:780px;margin:0 auto;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            ${stagePills}
            <select data-listen-select aria-label="Chọn bài nghe" style="padding:8px 12px;border-radius:14px;border:2px solid #3B2A2E;background:var(--surface);font-weight:800;font-size:13.5px;">
              ${selectOptions}
            </select>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm ${showPinyin ? 'btn-read' : 'btn-soft'}" data-toggle-py title="Phím tắt P">
              ${showPinyin ? '✓ Pinyin: BẬT' : 'Pinyin: TẮT'}
            </button>
            <div class="segmented" aria-label="Phụ đề">
              <button type="button" data-sub="all" aria-pressed="${subtitleMode === 'all'}">Hiện chữ</button>
              <button type="button" data-sub="new" aria-pressed="${subtitleMode === 'new'}">Gợi ý</button>
              <button type="button" data-sub="off" aria-pressed="${subtitleMode === 'off'}">Ẩn</button>
            </div>
          </div>
        </div>

        <div class="clay-card" style="padding:22px;margin-bottom:18px;">
          <div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap;margin-bottom:16px;">
            ${renderStudentBadgeHtml({ size: 'sm', emote: isPlaying ? 'wave' : 'none' })}
            <div style="flex:1;min-width:180px;">
              <div style="font-weight:800;font-size:17px;">${isPlaying ? 'Đang phát — lắng nghe kỹ thanh điệu nhé!' : 'Bấm phát để nghe câu mẫu'}</div>
              <div style="color:var(--ink-muted);font-size:13px;">Câu ${idx + 1}/${exercises.length} · Phím Space: nghe lại · Phím P: bật/tắt Pinyin</div>
            </div>
            <div style="display:flex;gap:4px;height:22px;align-items:flex-end;" aria-hidden="true">
              ${[10, 16, 12, 18, 14, 16, 10]
                .map((h) => `<span style="width:6px;height:${isPlaying ? h : 6}px;border-radius:999px;background:var(--listen);transition:height 160ms ease;"></span>`)
                .join('')}
            </div>
          </div>

          <div style="display:flex;flex-direction:column;align-items:center;gap:14px;">
            <button type="button" data-play-toggle aria-label="Phát hoặc dừng audio" style="width:112px;height:112px;border-radius:999px;border:4px solid #3B2A2E;background:var(--listen);box-shadow:0 6px 0 var(--listen-lip), var(--shadow-clay);display:flex;align-items:center;justify-content:center;color:#FFFFFF;cursor:pointer;">
              ${iconSvg(isPlaying ? 'pause' : 'play', 44)}
            </button>

            ${
              shownTranscript
                ? `<div class="yw-transcript-box">
                     ${transcriptPy ? `<div class="pinyin" style="font-size:16px;font-weight:800;">${colorizeTonePinyin(transcriptPy)}${subtitleMode === 'new' ? '…' : ''}</div>` : ''}
                     <div class="hanzi" style="font-size:26px;font-weight:700;">${escapeHtml(shownTranscript)}</div>
                   </div>`
                : ''
            }

            <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:center;">
              <div class="segmented" aria-label="Tốc độ phát">
                <button type="button" data-spd="0.75" aria-pressed="${speed === '0.75'}">0.75× (chậm thật)</button>
                <button type="button" data-spd="1" aria-pressed="${speed === '1'}">1×</button>
                <button type="button" data-spd="1.25" aria-pressed="${speed === '1.25'}">1.25×</button>
              </div>
              <button type="button" class="btn btn-sm ${loopTrack ? 'btn-listen' : 'btn-soft'}" data-loop-btn>${iconSvg('repeat', 15)} Lặp câu</button>
              <button type="button" class="btn btn-sm btn-soft" data-prev-ex aria-label="Câu trước" ${idx === 0 ? 'disabled' : ''}>${iconSvg('arrow-left', 16)}</button>
              <button type="button" class="btn btn-sm btn-soft" data-next-ex aria-label="Câu tiếp theo" ${idx >= exercises.length - 1 ? 'disabled' : ''}>${iconSvg('arrow-right', 16)}</button>
            </div>
          </div>
        </div>

        <div class="clay-card" style="padding:24px;">
          <h2 style="margin:0 0 14px;font-size:19px;">${escapeHtml(ex.promptVi)}</h2>
          ${
            ex.kind === 'listen-tiles'
              ? `<div>
                   <div style="min-height:66px;padding:10px;border-radius:16px;background:var(--bg);border:2px dashed #3B2A2E;display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
                     ${chosenTiles
                       .map((t, i) => {
                         const tPy = showPinyin ? pinyinForHanzi(t, pyMap) : undefined;
                         return `<button type="button" class="btn btn-sm btn-listen yw-hanzi-tile" data-lt-rm="${i}">
                           ${tPy ? `<span class="pinyin" style="color:#FFFDF7;">${escapeHtml(tPy)}</span>` : ''}
                           <span class="hanzi" style="font-size:21px;">${escapeHtml(t)}</span>
                         </button>`;
                       })
                       .join('')}
                   </div>
                   <div style="display:flex;gap:9px;flex-wrap:wrap;margin-bottom:16px;">
                     ${tilePool
                       .map((t, i) => {
                         const tPy = showPinyin ? pinyinForHanzi(t, pyMap) : undefined;
                         return `<button type="button" class="btn btn-sm btn-soft yw-hanzi-tile" data-lt-add="${i}">
                           ${tPy ? `<span class="pinyin">${colorizeTonePinyin(tPy)}</span>` : ''}
                           <span class="hanzi" style="font-size:21px;">${escapeHtml(t)}</span>
                         </button>`;
                       })
                       .join('')}
                   </div>
                   <button type="button" class="btn btn-listen" data-lt-check ${chosenTiles.length === 0 || feedback ? 'disabled' : ''}>Kiểm tra (Enter)</button>
                 </div>`
              : ex.kind === 'dictation'
              ? `<div>
                   <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
                     <input type="text" data-dict-inp placeholder="Gõ pinyin hoặc bấm thẻ chữ bên dưới (vd: nihao)" style="flex:1;min-width:200px;padding:10px 14px;border-radius:14px;border:2px solid #3B2A2E;font-size:16px;" />
                     <button type="button" class="btn btn-listen" data-dict-check ${feedback ? 'disabled' : ''}>Chấm (Enter)</button>
                   </div>
                   <div style="display:flex;gap:8px;flex-wrap:wrap;">
                     ${(ex.tiles ?? [])
                       .map((t) => {
                         const tPy = showPinyin ? pinyinForHanzi(t, pyMap) : undefined;
                         return `<button type="button" class="btn btn-sm btn-soft yw-hanzi-tile" data-dict-chip="${escapeHtml(t)}">
                           ${tPy ? `<span class="pinyin">${colorizeTonePinyin(tPy)}</span>` : ''}
                           <span class="hanzi" style="font-size:21px;">${escapeHtml(t)}</span>
                         </button>`;
                       })
                       .join('')}
                   </div>
                 </div>`
              : `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;">
                   ${shuffledOrder(ex, (ex.options ?? []).length)
                     .map((origI, dispI) => {
                       const o = (ex.options ?? [])[origI];
                       const isHanziOpt = hasHanzi(o.label);
                       const optPy = showPinyin && isHanziOpt ? (o.sub || pinyinForHanzi(o.label, pyMap)) : undefined;
                       return `<button type="button" class="btn btn-soft" data-l-opt="${escapeHtml(o.value)}" ${feedback ? 'disabled' : ''} style="justify-content:flex-start;padding:12px 16px;text-align:left;">
                         <span class="chip" style="font-size:12px;">${dispI + 1}</span>
                         <span style="display:flex;flex-direction:column;align-items:flex-start;gap:2px;">
                           ${optPy ? `<span class="pinyin" style="font-size:13px;font-weight:800;">${colorizeTonePinyin(optPy)}</span>` : ''}
                           <span class="${isHanziOpt ? 'hanzi' : ''}" style="font-size:${isHanziOpt ? '22px' : '16px'};">${escapeHtml(o.label)}</span>
                         </span>
                       </button>`;
                     })
                     .join('')}
                 </div>`
          }
        </div>
      </div>

      ${
        feedback
          ? `<div class="feedback-bar ${feedback.ok ? 'is-ok' : 'is-err'}">
               <div class="feedback-inner">
                 <div><strong>${feedback.ok ? 'Chính xác!' : 'Nghe chậm lại nhé'}</strong> ${escapeHtml(feedback.msg)}</div>
                 <button type="button" class="btn ${feedback.ok ? 'btn-read' : 'btn-listen'}" data-l-next>Tiếp tục (Enter)</button>
               </div>
             </div>`
          : ''
      }
    `;
    mountStudentBadges(shell.body);

    shell.body.querySelectorAll<HTMLElement>('[data-listen-stage]').forEach((b) => {
      b.addEventListener('click', async () => {
        const nextStage = Number(b.dataset.listenStage);
        const list = (await loadStageLessons(nextStage)).filter((l) => l.type === 'nghe');
        if (list[0]) window.location.hash = `#/listening/${list[0].id}`;
      });
    });

    shell.body.querySelector<HTMLSelectElement>('[data-listen-select]')?.addEventListener('change', (e) => {
      window.location.hash = `#/listening/${(e.currentTarget as HTMLSelectElement).value}`;
    });

    shell.body.querySelector('[data-play-toggle]')?.addEventListener('click', () => {
      if (isPlaying) {
        audioService.stop();
        isPlaying = false;
        render();
      } else {
        playCurrent(false);
      }
    });
    shell.body.querySelectorAll<HTMLElement>('[data-spd]').forEach((b) => {
      b.addEventListener('click', () => {
        speed = b.dataset.spd as '0.75' | '1' | '1.25';
        render();
      });
    });
    shell.body.querySelector('[data-toggle-py]')?.addEventListener('click', () => {
      showPinyin = !showPinyin;
      render();
    });
    shell.body.querySelectorAll<HTMLElement>('[data-sub]').forEach((b) => {
      b.addEventListener('click', () => {
        subtitleMode = b.dataset.sub as 'all' | 'new' | 'off';
        render();
      });
    });
    shell.body.querySelector('[data-loop-btn]')?.addEventListener('click', () => {
      loopTrack = !loopTrack;
      render();
    });
    shell.body.querySelector('[data-prev-ex]')?.addEventListener('click', () => goTo(idx - 1));
    shell.body.querySelector('[data-next-ex]')?.addEventListener('click', () => goTo(idx + 1));

    shell.body.querySelectorAll<HTMLElement>('[data-l-opt]').forEach((b) => {
      b.addEventListener('click', () => checkAnswer(b.dataset.lOpt!, ex.answer));
    });
    shell.body.querySelectorAll<HTMLElement>('[data-lt-add]').forEach((b) => {
      b.addEventListener('click', () => {
        const [item] = tilePool.splice(Number(b.dataset.ltAdd), 1);
        if (item) chosenTiles.push(item);
        render();
      });
    });
    shell.body.querySelectorAll<HTMLElement>('[data-lt-rm]').forEach((b) => {
      b.addEventListener('click', () => {
        const [item] = chosenTiles.splice(Number(b.dataset.ltRm), 1);
        if (item) tilePool.push(item);
        render();
      });
    });
    shell.body.querySelector('[data-lt-check]')?.addEventListener('click', () => checkAnswer(chosenTiles.join(''), ex.answer));

    const dictInp = shell.body.querySelector<HTMLInputElement>('[data-dict-inp]');
    shell.body.querySelectorAll<HTMLElement>('[data-dict-chip]').forEach((b) => {
      b.addEventListener('click', () => {
        if (dictInp) dictInp.value = `${dictInp.value} ${b.dataset.dictChip!}`.trim();
      });
    });
    const submitDictation = () => {
      const val = dictInp?.value ?? '';
      const ok = val.replace(/\s+/g, '').toLowerCase() === ex.answer.replace(/\s+/g, '').toLowerCase() || val.replace(/\s+/g, '') === (ex.tiles ?? []).join('');
      checkAnswer(ok ? ex.answer : val, ex.answer);
    };
    shell.body.querySelector('[data-dict-check]')?.addEventListener('click', submitDictation);

    document.querySelector('[data-l-next]')?.addEventListener('click', () => goTo(idx + 1));

    setKey((e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (tag === 'INPUT') {
        if (e.key === 'Enter' && !feedback && ex.kind === 'dictation') submitDictation();
        return;
      }
      if (e.key === ' ') {
        e.preventDefault();
        if (isPlaying) {
          audioService.stop();
          isPlaying = false;
          render();
        } else {
          playCurrent(false);
        }
      } else if (e.key === 's' || e.key === 'S') {
        speed = speed === '0.75' ? '1' : '0.75';
        render();
      } else if (e.key === 'p' || e.key === 'P') {
        showPinyin = !showPinyin;
        render();
      } else if (e.key === 'ArrowLeft' && idx > 0) {
        goTo(idx - 1);
      } else if (e.key === 'ArrowRight' && idx < exercises.length - 1) {
        goTo(idx + 1);
      } else if (e.key === 'Backspace' && !feedback && ex.kind === 'listen-tiles' && chosenTiles.length > 0) {
        e.preventDefault();
        const item = chosenTiles.pop();
        if (item) tilePool.push(item);
        render();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (feedback) {
          goTo(idx + 1);
        } else if (ex.kind === 'listen-tiles' && chosenTiles.length > 0) {
          checkAnswer(chosenTiles.join(''), ex.answer);
        } else if (ex.kind === 'dictation') {
          submitDictation();
        }
      } else if (!feedback && ex.options) {
        const n = Number(e.key);
        if (n >= 1 && n <= ex.options.length) checkAnswer(ex.options[shuffledOrder(ex, ex.options.length)[n - 1]].value, ex.answer);
      }
    });
  };

  render();
  return () => {
    setKey(null);
    document.querySelector('.feedback-bar')?.remove();
    audioService.stop();
  };
}
