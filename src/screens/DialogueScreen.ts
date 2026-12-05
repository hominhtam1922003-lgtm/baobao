import confetti from 'canvas-confetti';
import { mountStudentBadges, renderStudentBadgeHtml } from '../components/Academy2dUi';
import { renderFocusShell } from '../components/AppShell';
import { iconSvg } from '../components/Icons';
import { audioService } from '../services/audioPlayer';
import { loadStageLessons, resolveStageForLessonId } from '../services/contentLoader';
import {
  createShadowRecorder,
  playRecordedAudio,
  revokeRecordedAudio,
  stopRecordedPlayback,
} from '../services/recorder';
import { addCardToSrs, ensureProgress, ensureSettings, recordStudyActivity, saveSettings } from '../services/srsEngine';
import { GUEST_ACCUMULATION_HINT, isGuest } from '../services/cloudSync';
import { escapeHtml } from '../utils/html';
import { colorizeTonePinyin, pinyinForHanzi } from '../utils/pinyinLookup';
import { shuffledOrder } from '../utils/shuffle';

export async function renderDialogueScreen(root: HTMLElement, lessonId: string): Promise<() => void> {
  const stage = resolveStageForLessonId(lessonId);
  const [lessons, _progress, settingsInitial] = await Promise.all([
    loadStageLessons(stage),
    ensureProgress(),
    ensureSettings(),
  ]);
  void _progress;
  let settings = settingsInitial;
  const lesson = lessons.find((l) => l.id === lessonId);
  if (!lesson || !lesson.dialogue?.length) {
    root.innerHTML = `<div style="padding:40px;text-align:center;"><h2>Không tìm thấy hội thoại</h2><a href="#/" class="btn btn-comm">Về Thành Phố</a></div>`;
    return () => {};
  }

  const turns = lesson.dialogue;
  const learnerDisplay = settings.learnerName?.trim() || 'Bạn';
  const goals = turns.filter((t) => t.goalLabel).map((t) => t.goalLabel!);
  audioService.preload(turns.map((t) => t.audio));

  const shell = renderFocusShell({
    root,
    progressPct: 10,
    accentVar: 'var(--comm)',
    roomTitle: '🗣️ Phòng Hội Thoại & Thu Âm',
  });

  let revealedCount = 1;
  while (revealedCount < turns.length && (!turns[revealedCount - 1].mode || turns[revealedCount - 1].mode === 'npc')) {
    revealedCount += 1;
  }
  const completedGoals = new Set<string>();
  const completedTurnIndices = new Set<number>();
  let showAllPinyin = settings.pinyinMode !== 'off';
  const openPinyinIdx = new Set<number>();
  let hideVi = settings.hideViShowPinyin ?? false;
  // Luyện nói MỘT luồng duy nhất ở mọi lượt của Bao: nghe mẫu → thu âm
  // đọc theo → nghe lại giọng mình đối chiếu. (Bản cũ chạy song song hai
  // hệ thu âm + nhận dạng chấm điểm: nút tùm lum, nhận dạng trên iPhone
  // không chạy được, nghe lại cũng lỗi — đã bỏ hẳn theo lệnh user 01/12.)
  const shadowUrls = new Map<number, string>();
  let recordingIdx: number | null = null;
  let selfCorrectCount = 0;
  let activeTiles: string[] = [];
  let tilePool: string[] = [...(turns[revealedCount - 1]?.tilePrompt ?? [])].reverse();
  let keyHandler: ((e: KeyboardEvent) => void) | null = null;
  const recorder = createShadowRecorder();

  const setKey = (fn: ((e: KeyboardEvent) => void) | null) => {
    if (keyHandler) document.removeEventListener('keydown', keyHandler);
    keyHandler = fn;
    if (fn) document.addEventListener('keydown', fn);
  };

  const advanceTurn = () => {
    while (revealedCount < turns.length) {
      const cur = turns[revealedCount - 1];
      if (cur.goalLabel) completedGoals.add(cur.goalLabel);
      const nextTurn = turns[revealedCount];
      revealedCount += 1;
      if (nextTurn.mode && nextTurn.mode !== 'npc') {
        activeTiles = [];
        tilePool = [...(nextTurn.tilePrompt ?? [])].reverse();
        break;
      }
      if (nextTurn.goalLabel) completedGoals.add(nextTurn.goalLabel);
    }
    if (revealedCount >= turns.length && turns[turns.length - 1].mode === 'npc') {
      const last = turns[turns.length - 1];
      if (last.goalLabel) completedGoals.add(last.goalLabel);
    }
    render();
  };

  const render = () => {
    setKey(null);
    const activeTurnIdx = Math.min(revealedCount - 1, turns.length - 1);
    const activeTurn = turns[activeTurnIdx];
    const awaitingInput =
      activeTurn.mode &&
      activeTurn.mode !== 'npc' &&
      !completedTurnIndices.has(activeTurnIdx);

    const pct = Math.min(92, Math.round((revealedCount / turns.length) * 90));
    shell.setProgress(pct, `${Math.min(revealedCount, turns.length)}/${turns.length}`);

    const visibleTurns = turns.slice(0, awaitingInput ? revealedCount - 1 : revealedCount);
    const isFinished = !awaitingInput && revealedCount >= turns.length;

    shell.body.innerHTML = `
      <div style="max-width:760px;margin:0 auto;">
        <div class="clay-card" style="padding:14px 18px;margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <strong style="font-size:14px;">Mục tiêu hội thoại:</strong>
            ${goals
              .map((g) => {
                const done = completedGoals.has(g);
                return `<span class="chip" style="background:${done ? 'var(--read-soft)' : 'var(--bg)'};border-color:${done ? 'var(--read)' : 'var(--border)'};">
                  ${done ? iconSvg('check', 14) : '☐'} ${escapeHtml(g)}
                </span>`;
              })
              .join('')}
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm ${showAllPinyin ? 'btn-read' : 'btn-soft'}" data-toggle-dlg-py>
              ${showAllPinyin ? '✓ Pinyin: BẬT' : 'Pinyin: TẮT'}
            </button>
            <button type="button" class="btn btn-sm ${hideVi ? 'btn-comm' : 'btn-soft'}" data-toggle-hidevi aria-pressed="${hideVi}">
              Ẩn nghĩa Việt: ${hideVi ? 'Bật' : 'Tắt'}
            </button>
          </div>
          <div style="flex-basis:100%;font-size:13px;color:var(--ink-muted);">🎙️ Ở mỗi lượt của bạn: nghe câu mẫu + Pinyin, bấm "Thu âm đọc theo" (chuẩn WAV chạy mượt trên iPad/iPhone/PC), rồi bấm "Nghe lại giọng mình" để so sánh.</div>
        </div>

        <div class="clay-card" style="padding:20px;background:var(--comm-chat-bg);display:flex;flex-direction:column;gap:14px;">
          ${visibleTurns
            .map((t, i) => {
              const isLearner = t.speaker === 'Bao';
              const speakerLabel = isLearner ? learnerDisplay : t.speaker;
              const showPy = showAllPinyin || hideVi || openPinyinIdx.has(i);
              const pyText = t.pinyin || pinyinForHanzi(t.hanzi) || '';
              const recUrl = shadowUrls.get(i);
              return `
                <div style="display:flex;gap:10px;align-items:flex-end;${isLearner ? 'flex-direction:row-reverse;' : ''}">
                  <div style="flex:0 0 auto;">
                    ${
                      isLearner
                        ? renderStudentBadgeHtml({ size: 'sm' })
                        : `<div style="width:46px;height:46px;border-radius:14px;background:var(--surface);border:2px solid #3B2A2E;display:flex;align-items:center;justify-content:center;font-weight:900;">${escapeHtml(speakerLabel[0] ?? 'A')}</div>`
                    }
                  </div>
                  <div style="max-width:78%;background:var(--surface);border:2px solid #3B2A2E;border-radius:18px;padding:12px 16px;">
                    <div style="font-size:12px;font-weight:800;color:var(--ink-muted);margin-bottom:4px;">${escapeHtml(speakerLabel)}</div>
                    ${showPy && pyText ? `<div class="pinyin" style="font-size:14.5px;font-weight:800;margin-bottom:2px;">${colorizeTonePinyin(pyText)}</div>` : ''}
                    <div class="hanzi" style="font-size:22px;font-weight:700;">${escapeHtml(t.hanzi)}</div>
                    ${hideVi ? '' : `<div style="font-size:14px;color:var(--ink-muted);margin-top:4px;">${escapeHtml(t.vi)}</div>`}
                    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
                      ${t.audio ? `<button type="button" class="btn btn-sm btn-soft" data-turn-play="${i}">${iconSvg('speaker', 15)} Nghe mẫu</button>` : ''}
                      ${!showAllPinyin && !hideVi ? `<button type="button" class="btn btn-sm btn-soft" data-turn-py="${i}">${showPy ? 'Ẩn pinyin' : 'Hiện pinyin'}</button>` : ''}
                      ${
                        isLearner
                          ? `<button type="button" class="btn btn-sm ${recordingIdx === i ? 'btn-comm' : 'btn-vocab'}" data-rec-turn="${i}">
                               ${iconSvg('mic', 15)} ${recordingIdx === i ? '⏹ Dừng thu' : recUrl ? 'Thu lại' : 'Thu âm đọc theo'}
                             </button>
                             ${recUrl && recordingIdx !== i ? `<button type="button" class="btn btn-sm btn-read" data-play-rec="${i}">▶️ Nghe lại giọng mình</button>` : ''}`
                          : ''
                      }
                    </div>
                  </div>
                </div>
              `;
            })
            .join('')}

          ${
            awaitingInput
              ? `<div style="margin-top:8px;padding:16px;border-radius:18px;background:var(--surface);border:2px solid #3B2A2E;">
                   <div style="font-weight:800;margin-bottom:10px;">Lượt của ${escapeHtml(learnerDisplay)} (${escapeHtml(activeTurn.goalLabel ?? 'Trả lời')}):</div>
                   ${
                     activeTurn.mode === 'choice'
                       ? `<div style="display:flex;flex-direction:column;gap:8px;">
                            ${shuffledOrder(activeTurn, (activeTurn.choices ?? []).length)
                              .map((origIdx, dispIdx) => {
                                const c = (activeTurn.choices ?? [])[origIdx];
                                const cPy = c.pinyin || pinyinForHanzi(c.hanzi);
                                return `<button type="button" class="btn btn-soft" data-dlg-choice="${origIdx}" style="justify-content:flex-start;text-align:left;padding:10px 14px;">
                                  <span class="chip" style="font-size:12px;">${dispIdx + 1}</span>
                                  <span style="display:flex;flex-direction:column;align-items:flex-start;gap:2px;">
                                    ${showAllPinyin && cPy ? `<span class="pinyin" style="font-size:13px;font-weight:800;">${colorizeTonePinyin(cPy)}</span>` : ''}
                                    <span class="hanzi" style="font-size:20px;">${escapeHtml(c.hanzi)}</span>
                                    ${hideVi ? '' : `<span style="font-size:12.5px;color:var(--ink-muted);">${escapeHtml(c.vi)}</span>`}
                                  </span>
                                </button>`;
                              })
                              .join('')}
                          </div>`
                       : activeTurn.mode === 'tiles'
                       ? `<div>
                            <div style="font-size:14px;color:var(--ink-muted);margin-bottom:8px;">${hideVi ? `Ghép câu theo pinyin: "<span class="pinyin">${colorizeTonePinyin(activeTurn.pinyin)}</span>"` : `Ghép câu nghĩa là: "<strong>${escapeHtml(activeTurn.vi)}</strong>"${showAllPinyin && activeTurn.pinyin ? ` · <span class="pinyin">${colorizeTonePinyin(activeTurn.pinyin)}</span>` : ''}`}</div>
                            <div style="min-height:60px;padding:10px;border-radius:14px;background:var(--bg);border:2px dashed #3B2A2E;display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
                              ${activeTiles
                                .map((t, idx) => {
                                  const tPy = showAllPinyin ? pinyinForHanzi(t) : undefined;
                                  return `<button type="button" class="btn btn-sm btn-comm yw-hanzi-tile" data-dlg-rm="${idx}">
                                    ${tPy ? `<span class="pinyin" style="color:#FFFDF7;">${escapeHtml(tPy)}</span>` : ''}
                                    <span class="hanzi" style="font-size:20px;">${escapeHtml(t)}</span>
                                  </button>`;
                                })
                                .join('')}
                            </div>
                            <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
                              ${tilePool
                                .map((t, idx) => {
                                  const tPy = showAllPinyin ? pinyinForHanzi(t) : undefined;
                                  return `<button type="button" class="btn btn-sm btn-soft yw-hanzi-tile" data-dlg-add="${idx}">
                                    ${tPy ? `<span class="pinyin">${colorizeTonePinyin(tPy)}</span>` : ''}
                                    <span class="hanzi" style="font-size:20px;">${escapeHtml(t)}</span>
                                  </button>`;
                                })
                                .join('')}
                            </div>
                            <button type="button" class="btn btn-comm" data-dlg-tiles-check ${activeTiles.length === 0 ? 'disabled' : ''}>Gửi câu (Enter)</button>
                          </div>`
                       : `<div>
                            <div style="font-size:14px;color:var(--ink-muted);margin-bottom:8px;">Gõ pinyin không dấu/có dấu cho câu: "<strong>${escapeHtml(activeTurn.vi)}</strong>"</div>
                            <div style="display:flex;gap:8px;flex-wrap:wrap;">
                              <input type="text" data-dlg-pinyin-input placeholder="Ví dụ: zai jian" style="flex:1;min-width:180px;padding:10px 14px;border-radius:14px;border:2px solid #3B2A2E;font-size:16px;" />
                              <button type="button" class="btn btn-comm" data-dlg-pinyin-check>Gửi (Enter)</button>
                              <button type="button" class="btn btn-soft" data-dlg-pinyin-hint>Gợi ý từ</button>
                            </div>
                          </div>`
                   }
                   <div data-dlg-err style="margin-top:8px;color:var(--comm-ink);font-weight:700;font-size:14px;"></div>
                 </div>`
              : ''
          }
        </div>

        ${
          isFinished
            ? `<div class="clay-card milestone-banner" style="padding:26px;margin-top:18px;text-align:center;">
                 <div style="display:flex;justify-content:center;margin-bottom:8px;">${renderStudentBadgeHtml({ emote: 'cheer' })}</div>
                 <h2 style="margin:8px 0 4px;">🎉 Hoàn thành hội thoại!</h2>
                 <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin:8px 0 12px;">
                   ${isGuest()
                     ? `<span class="chip" style="background:var(--comm-soft);border-color:var(--comm);">🔐 ${GUEST_ACCUMULATION_HINT}</span>`
                     : `<span class="chip" style="background:var(--review-soft);border-color:var(--review);">⭐ +20 XP</span>
                        <span class="chip coin-chip">🎋 +20 Xu</span>`}
                 </div>
                 <p style="margin:0 0 14px;color:var(--ink-muted);">Bạn đã hoàn thành ${selfCorrectCount} lượt phản hồi. Bạn có thể bấm "Thu âm đọc theo" ở các lượt trên rồi "Nghe lại giọng mình" để luyện thêm phát âm.</p>
                 <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
                   <button type="button" class="btn btn-read" data-save-sentences>Lưu câu hay vào Ôn tập</button>
                   <button type="button" class="btn btn-soft" data-replay-dlg>Luyện lại</button>
                   <a href="#/" class="btn btn-comm">🏙️ Về Thành Phố</a>
                 </div>
               </div>`
            : ''
        }
      </div>
    `;
    mountStudentBadges(shell.body);

    shell.body.querySelector('[data-toggle-dlg-py]')?.addEventListener('click', () => {
      showAllPinyin = !showAllPinyin;
      render();
    });

    shell.body.querySelectorAll<HTMLElement>('[data-turn-play]').forEach((b) => {
      b.addEventListener('click', () => {
        const t = turns[Number(b.dataset.turnPlay)];
        if (t?.audio) audioService.play(t.audio);
      });
    });
    shell.body.querySelectorAll<HTMLElement>('[data-turn-py]').forEach((b) => {
      b.addEventListener('click', () => {
        const idx = Number(b.dataset.turnPy);
        if (openPinyinIdx.has(idx)) openPinyinIdx.delete(idx);
        else openPinyinIdx.add(idx);
        render();
      });
    });
    shell.body.querySelector('[data-toggle-hidevi]')?.addEventListener('click', async () => {
      hideVi = !hideVi;
      settings = await saveSettings({ hideViShowPinyin: hideVi });
      render();
    });
    shell.body.querySelectorAll<HTMLElement>('[data-rec-turn]').forEach((b) => {
      b.addEventListener('click', async () => {
        const idx = Number(b.dataset.recTurn);
        if (!recorder.supported) {
          alert('Trình duyệt hiện tại không hỗ trợ thu âm micro.');
          return;
        }
        if (recordingIdx === idx) {
          const url = await recorder.stop();
          recordingIdx = null;
          if (url) {
            revokeRecordedAudio(shadowUrls.get(idx));
            shadowUrls.set(idx, url);
          } else {
            alert('Bản thu hơi ngắn hoặc chưa bắt được tiếng micro — bạn bấm thu và nói rõ 1–2 giây rồi bấm dừng nhé!');
          }
          render();
        } else {
          if (recordingIdx !== null) {
            const prevIdx = recordingIdx;
            const prevUrl = await recorder.stop();
            recordingIdx = null;
            if (prevUrl) {
              revokeRecordedAudio(shadowUrls.get(prevIdx));
              shadowUrls.set(prevIdx, prevUrl);
            }
          }
          const ok = await recorder.start();
          if (ok) {
            recordingIdx = idx;
            render();
          } else {
            alert('Không truy cập được micro — kiểm tra quyền Micro cho trình duyệt rồi thử lại nhé.');
          }
        }
      });
    });
    shell.body.querySelectorAll<HTMLElement>('[data-play-rec]').forEach((b) => {
      b.addEventListener('click', async () => {
        const url = shadowUrls.get(Number(b.dataset.playRec));
        if (!url) return;
        const ok = await playRecordedAudio(url);
        if (!ok) {
          alert('Chưa phát lại được bản thu — bạn thử thu lại nhé.');
        }
      });
    });

    const showErr = (msg: string) => {
      audioService.playSfx('err');
      const el = shell.body.querySelector('[data-dlg-err]') as HTMLElement | null;
      if (el) el.textContent = msg;
    };

    const succeedTurn = async (hard = false) => {
      audioService.playSfx('ok');
      selfCorrectCount += 1;
      completedTurnIndices.add(activeTurnIdx);
      if (activeTurn.goalLabel) completedGoals.add(activeTurn.goalLabel);
      if (hard && !settings.reducedMotion) {
        confetti({ particleCount: 30, spread: 50, origin: { y: 0.72 } });
      }
      if (revealedCount >= turns.length) {
        await recordStudyActivity({ xpEarned: 20, coinsEarned: 20, skill: 'giaoTiep' });
        audioService.playSfx('coin');
        render();
      } else {
        advanceTurn();
      }
    };

    if (awaitingInput) {
      if (activeTurn.mode === 'choice') {
        const pickChoice = (idx: number) => {
          const c = activeTurn.choices?.[idx];
          if (!c) return;
          if (c.correct) succeedTurn(false);
          else showErr('Chưa hợp ngữ cảnh lắm — thử câu khác nhé!');
        };
        shell.body.querySelectorAll<HTMLElement>('[data-dlg-choice]').forEach((b) => {
          b.addEventListener('click', () => pickChoice(Number(b.dataset.dlgChoice)));
        });
        setKey((e) => {
          if (e.key === ' ') {
            e.preventDefault();
            const lastAudio = [...visibleTurns].reverse().find((x) => x.audio)?.audio;
            if (lastAudio) audioService.play(lastAudio);
            return;
          }
          const n = Number(e.key);
          const order = shuffledOrder(activeTurn, (activeTurn.choices ?? []).length);
          if (n >= 1 && n <= order.length) pickChoice(order[n - 1]);
        });
      } else if (activeTurn.mode === 'tiles') {
        shell.body.querySelectorAll<HTMLElement>('[data-dlg-add]').forEach((b) => {
          b.addEventListener('click', () => {
            const [item] = tilePool.splice(Number(b.dataset.dlgAdd), 1);
            if (item) activeTiles.push(item);
            render();
          });
        });
        shell.body.querySelectorAll<HTMLElement>('[data-dlg-rm]').forEach((b) => {
          b.addEventListener('click', () => {
            const [item] = activeTiles.splice(Number(b.dataset.dlgRm), 1);
            if (item) tilePool.push(item);
            render();
          });
        });
        const checkTiles = () => {
          const expected = (activeTurn.tilePrompt ?? []).join('');
          if (activeTiles.join('') === expected) succeedTurn(true);
          else showErr(`Thử sắp xếp lại cho khớp: "${hideVi ? activeTurn.pinyin : activeTurn.vi}"`);
        };
        shell.body.querySelector('[data-dlg-tiles-check]')?.addEventListener('click', checkTiles);
        setKey((e) => {
          if (e.key === ' ') {
            e.preventDefault();
            const lastAudio = [...visibleTurns].reverse().find((x) => x.audio)?.audio;
            if (lastAudio) audioService.play(lastAudio);
          } else if (e.key === 'Enter' && activeTiles.length > 0) {
            checkTiles();
          } else if (e.key === 'Backspace' && activeTiles.length > 0) {
            e.preventDefault();
            const removed = activeTiles.pop();
            if (removed) tilePool.push(removed);
            render();
          }
        });
      } else if (activeTurn.mode === 'pinyin') {
        const inp = shell.body.querySelector<HTMLInputElement>('[data-dlg-pinyin-input]');
        const checkPy = () => {
          const raw = (inp?.value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
          const normalized = raw.replace(/\s+/g, '');
          const accepted = (activeTurn.acceptedPinyin ?? []).map((x) => x.toLowerCase());
          if (accepted.some((a) => a === raw || a.replace(/\s+/g, '') === normalized)) {
            succeedTurn(true);
          } else {
            showErr(`Gợi ý pinyin: ${activeTurn.pinyin}`);
          }
        };
        shell.body.querySelector('[data-dlg-pinyin-check]')?.addEventListener('click', checkPy);
        shell.body.querySelector('[data-dlg-pinyin-hint]')?.addEventListener('click', () => {
          if (inp) inp.value = activeTurn.acceptedPinyin?.[0] ?? activeTurn.pinyin;
        });
        inp?.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') checkPy();
        });
      }
    }

    shell.body.querySelector('[data-save-sentences]')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget as HTMLButtonElement;
      for (const [idx, t] of turns.entries()) {
        if (t.speaker === 'Bao') {
          await addCardToSrs({
            itemId: `${lesson.id}-s${idx}`,
            facet: 'sentence',
            hanzi: t.hanzi,
            pinyin: t.pinyin,
            meaningVi: t.vi,
            example: { hanzi: t.hanzi, pinyin: t.pinyin, vi: t.vi, audio: t.audio },
            audio: t.audio,
          });
        }
      }
      btn.textContent = 'Đã lưu câu vào Ôn tập';
      btn.disabled = true;
      audioService.playSfx('ok');
    });

    shell.body.querySelector('[data-replay-dlg]')?.addEventListener('click', () => {
      revealedCount = 1;
      while (revealedCount < turns.length && (!turns[revealedCount - 1].mode || turns[revealedCount - 1].mode === 'npc')) {
        revealedCount += 1;
      }
      completedGoals.clear();
      completedTurnIndices.clear();
      stopRecordedPlayback();
      for (const url of shadowUrls.values()) revokeRecordedAudio(url);
      shadowUrls.clear();
      recordingIdx = null;
      selfCorrectCount = 0;
      activeTiles = [];
      tilePool = [...(turns[revealedCount - 1]?.tilePrompt ?? [])].reverse();
      render();
    });
  };

  render();
  return () => {
    setKey(null);
    if (recordingIdx !== null) {
      recorder.stop().catch(() => {});
    }
    stopRecordedPlayback();
    for (const url of shadowUrls.values()) {
      revokeRecordedAudio(url);
    }
    shadowUrls.clear();
    audioService.stop();
  };
}
