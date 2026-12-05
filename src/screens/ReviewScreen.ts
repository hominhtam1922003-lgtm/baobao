import confetti from 'canvas-confetti';
import { mountStudentBadges, renderStudentBadgeHtml } from '../components/Academy2dUi';
import { renderAppShell } from '../components/AppShell';
import { iconSvg } from '../components/Icons';
import { audioService } from '../services/audioPlayer';
import { GUEST_ACCUMULATION_HINT, isGuest } from '../services/cloudSync';
import {
  commitReview,
  ensureProgress,
  ensureSettings,
  filterQueue,
  getAllCards,
  previewIntervals,
  recordStudyActivity,
  type QueueFilter,
  type SrsCardRecord,
} from '../services/srsEngine';
import type { ReviewRating } from '../types/curriculum';
import { escapeHtml } from '../utils/html';
import { colorizeTonePinyin, pinyinForHanzi } from '../utils/pinyinLookup';

function shuffleArray<T>(items: T[]): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export async function renderReviewScreen(
  root: HTMLElement,
  opts?: { quick?: boolean },
): Promise<() => void> {
  const [progress, settings] = await Promise.all([ensureProgress(), ensureSettings()]);

  let cards = await getAllCards();

  const body = renderAppShell({
    root,
    activeTab: 'review',
    title: 'Ôn tập thông minh',
    progress,
    settings,
  });

  let filter: QueueFilter = opts?.quick ? 'all' : 'due';
  let reviewMode: 'flashcard' | 'quiz' = 'flashcard';
  let hidePinyin = settings.pinyinMode === 'off';
  let queue: SrsCardRecord[] = filterQueue(cards, filter);
  let idx = 0;
  let flipped = false;
  let quizChoices: string[] = [];
  let quizPicked: string | null = null;
  let quizTimer: number | null = null;
  let streakInSession = 0;
  let reviewedCount = 0;
  let sessionDone = false;
  let keyHandler: ((e: KeyboardEvent) => void) | null = null;

  const setKey = (fn: ((e: KeyboardEvent) => void) | null) => {
    if (keyHandler) document.removeEventListener('keydown', keyHandler);
    keyHandler = fn;
    if (fn) document.addEventListener('keydown', fn);
  };

  const clearQuizTimer = () => {
    if (quizTimer !== null) {
      window.clearTimeout(quizTimer);
      quizTimer = null;
    }
  };

  const buildQuizChoices = (card: SrsCardRecord | undefined): string[] => {
    if (!card) return [];
    const pool = Array.from(
      new Set(
        cards
          .filter((c) => c.key !== card.key && c.meaningVi && c.meaningVi !== card.meaningVi)
          .map((c) => c.meaningVi),
      ),
    );
    const distractors = shuffleArray(pool).slice(0, 3);
    return shuffleArray([card.meaningVi, ...distractors]);
  };

  const refreshCounts = () => ({
    due: filterQueue(cards, 'due').length,
    weak: filterQueue(cards, 'weak').length,
    story: filterQueue(cards, 'story').length,
    writing: filterQueue(cards, 'writing').length,
    all: cards.length,
  });

  const render = () => {
    setKey(null);
    clearQuizTimer();
    const counts = refreshCounts();
    const current = queue[idx];

    const chips: { id: QueueFilter; label: string; count: number }[] = [
      { id: 'due', label: 'Đến hạn hôm nay', count: counts.due },
      { id: 'weak', label: 'Từ yếu', count: counts.weak },
      { id: 'story', label: 'Từ trong truyện', count: counts.story },
      { id: 'writing', label: 'Chữ viết yếu', count: counts.writing },
      { id: 'all', label: 'Tất cả đã học', count: counts.all },
    ];

    const topControlsHtml = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
        <div class="yb-profile-tabs" style="margin-bottom:0;" role="tablist" aria-label="Chế độ ôn tập">
          <button type="button" role="tab" aria-selected="${reviewMode === 'flashcard'}" class="yb-profile-tab ${reviewMode === 'flashcard' ? 'is-active' : ''}" data-review-mode="flashcard">Thẻ lật FSRS</button>
          <button type="button" role="tab" aria-selected="${reviewMode === 'quiz'}" class="yb-profile-tab ${reviewMode === 'quiz' ? 'is-active' : ''}" data-review-mode="quiz">Trắc nghiệm nhanh</button>
        </div>

        <button type="button" class="btn btn-sm ${hidePinyin ? 'btn-write' : 'btn-soft'}" data-toggle-pinyin>
          ${iconSvg(hidePinyin ? 'eye-off' : 'eye', 16)} ${hidePinyin ? 'Đang ẩn Pinyin' : 'Hiện Pinyin'}
        </button>
      </div>

      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:20px;">
        ${chips
          .map(
            (c) => `<button type="button" class="btn btn-sm ${filter === c.id ? 'btn-review' : 'btn-soft'}" data-srs-filter="${c.id}">
              ${escapeHtml(c.label)} <span class="chip" style="padding:2px 8px;font-size:12px;">${c.count}</span>
            </button>`,
          )
          .join('')}
      </div>
    `;

    if (sessionDone || !current) {
      body.innerHTML = `
        <div style="max-width:680px;margin:0 auto;">
          ${topControlsHtml}
          <div class="clay-card" style="padding:32px;text-align:center;">
            <div style="display:flex;justify-content:center;margin-bottom:8px;">${renderStudentBadgeHtml({ emote: reviewedCount > 0 ? 'cheer' : 'wave' })}</div>
            <h2 style="margin:10px 0 6px;">${reviewedCount > 0 ? `Xong phiên ôn tập (${reviewedCount} thẻ)!` : 'Chưa có thẻ đến hạn ở nhóm này'}</h2>
            ${
              reviewedCount > 0
                ? `<div style="margin:8px 0;">${
                    isGuest()
                      ? `<span class="chip" style="background:var(--comm-soft);border-color:var(--comm);">${GUEST_ACCUMULATION_HINT}</span>`
                      : `<span class="chip coin-chip">+${reviewedCount * 5} Xu đã cộng vào ví!</span>`
                  }</div>`
                : ''
            }
            <p style="margin:0 0 18px;color:var(--ink-muted);">
              ${
                reviewedCount > 0
                  ? 'Trí nhớ dài hạn vừa được củng cố theo thuật toán lặp ngắt quãng FSRS.'
                  : filter === 'all'
                    ? 'Bạn chưa có thẻ nào — hãy học bài đầu tiên tại Trường Hoa Ngữ Ngọc Bảo nhé!'
                    : 'Bạn có thể chuyển sang nhóm lọc khác hoặc tiếp tục luyện 4 kỹ năng ngay bên dưới.'
              }
            </p>
            <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
              ${counts.weak > 0 ? `<button type="button" class="btn btn-review" data-extra-weak>Ôn thêm 5 thẻ yếu</button>` : ''}
              <a href="#/practice" class="btn btn-comm">Học tiếp kỹ năng →</a>
              <a href="#/" class="btn btn-soft">Về Thành Phố</a>
            </div>
          </div>
        </div>
      `;
      mountStudentBadges(body);
      bindTopControls();
      body.querySelector('[data-extra-weak]')?.addEventListener('click', () => {
        filter = 'weak';
        queue = filterQueue(cards, 'weak').slice(0, 5);
        idx = 0;
        flipped = false;
        quizPicked = null;
        quizChoices = buildQuizChoices(queue[0]);
        sessionDone = false;
        render();
      });
      return;
    }

    const intervals = previewIntervals(current);
    const facetLabel =
      current.facet === 'vocab' ? 'Từ vựng' : current.facet === 'sentence' ? 'Câu mẫu' : 'Chữ viết';

    const frontPy = current.pinyin || pinyinForHanzi(current.hanzi) || '';
    const showFrontPinyin = !hidePinyin && !!frontPy;

    const frontContent =
      current.facet === 'sentence'
        ? `<div style="text-align:center;">
             <div class="hanzi" style="font-size:28px;font-weight:600;text-align:center;">${escapeHtml(current.hanzi)}</div>
             ${showFrontPinyin ? `<div class="pinyin" style="font-size:17px;font-weight:800;margin-top:6px;">${colorizeTonePinyin(frontPy)}</div>` : ''}
           </div>`
        : `<div style="text-align:center;">
             <div class="hanzi" style="font-size:56px;font-weight:700;">${escapeHtml(current.hanzi)}</div>
             ${showFrontPinyin ? `<div class="pinyin" style="font-size:21px;font-weight:800;margin-top:4px;">${colorizeTonePinyin(frontPy)}</div>` : ''}
           </div>`;

    const ratingButtons: { key: string; rating: ReviewRating; label: string; cls: string }[] = [
      { key: '1', rating: 'Again', label: 'Quên rồi', cls: 'btn-comm' },
      { key: '2', rating: 'Hard', label: 'Hơi khó', cls: 'btn-write' },
      { key: '3', rating: 'Good', label: 'Nhớ tốt', cls: 'btn-read' },
      { key: '4', rating: 'Easy', label: 'Quá dễ', cls: 'btn-vocab' },
    ];

    if (reviewMode === 'quiz' && quizChoices.length === 0) {
      quizChoices = buildQuizChoices(current);
    }

    body.innerHTML = `
      <div style="max-width:680px;margin:0 auto;">
        ${topControlsHtml}

        ${
          opts?.quick
            ? `<div class="clay-card" style="padding:14px 18px;margin-bottom:14px;background:var(--review-soft);border-color:var(--review);">
                 <strong>Ôn tập nhanh</strong>
                 <div style="font-size:14px;color:var(--ink-muted);margin-top:2px;">Lướt lại toàn bộ ${cards.length} thẻ đã học — không chờ đến hạn.</div>
               </div>`
            : ''
        }

        ${
          streakInSession > 0 && streakInSession % 10 === 0
            ? `<div class="clay-card" style="padding:12px 18px;margin-bottom:14px;background:var(--review-soft);border-color:var(--review);display:flex;align-items:center;gap:12px;">
                 ${renderStudentBadgeHtml({ size: 'sm', emote: 'cheer' })}
                 <strong>Tuyệt đỉnh! ${streakInSession} thẻ đúng liên tiếp trong phiên!</strong>
               </div>`
            : ''
        }

        ${
          reviewMode === 'flashcard'
            ? `
          <div style="perspective:1200px;">
            <div class="flashcard-3d ${flipped ? 'is-flipped' : ''}" data-flip-card tabindex="0" role="button" aria-label="Lật thẻ flashcard (Space)" style="position:relative;width:100%;max-width:640px;min-height:360px;margin:0 auto;transform-style:preserve-3d;transition:transform var(--t-flip) ease;cursor:pointer;">
              <!-- Front -->
              <div class="clay-card" style="position:absolute;inset:0;backface-visibility:hidden;border-radius:var(--r-flash);border:2px solid var(--review);box-shadow:0 5px 0 var(--review-lip), var(--shadow-clay);padding:28px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;">
                <div style="position:absolute;top:16px;left:20px;right:20px;display:flex;justify-content:space-between;align-items:center;">
                  <span class="chip" style="background:var(--review-soft);">${escapeHtml(facetLabel)}</span>
                  <span style="font-size:13px;color:var(--ink-muted);font-weight:700;">Thẻ ${idx + 1}/${queue.length}</span>
                </div>
                ${frontContent}
                ${current.audio ? `<button type="button" class="btn btn-sm btn-vocab" data-card-audio>${iconSvg('speaker', 16)} Nghe</button>` : ''}
                <div style="font-size:13px;color:var(--ink-muted);">Chạm thẻ hoặc bấm Space để lật</div>
              </div>

              <!-- Back -->
              <div class="clay-card" style="position:absolute;inset:0;backface-visibility:hidden;transform:rotateY(180deg);border-radius:var(--r-flash);border:2px solid var(--review);box-shadow:0 5px 0 var(--review-lip), var(--shadow-clay);padding:26px;display:flex;flex-direction:column;justify-content:center;gap:10px;">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <div>
                    <div class="hanzi" style="font-size:34px;font-weight:700;">${escapeHtml(current.hanzi)}</div>
                    <div class="pinyin" style="font-size:18px;">${escapeHtml(current.pinyin)}</div>
                  </div>
                  ${current.audio ? `<button type="button" class="btn btn-sm btn-vocab" data-card-audio>${iconSvg('speaker', 16)} Nghe</button>` : ''}
                </div>
                <div style="font-size:22px;font-weight:800;">${escapeHtml(current.meaningVi)}</div>
                ${
                  current.example
                    ? `<div style="margin-top:8px;padding:12px 14px;border-radius:14px;background:var(--surface-2);border:1.5px solid var(--border);display:flex;justify-content:space-between;align-items:center;gap:10px;">
                         <div>
                           <div class="hanzi" style="font-size:20px;">${escapeHtml(current.example.hanzi)}</div>
                           <div class="pinyin">${escapeHtml(current.example.pinyin)}</div>
                           <div style="font-size:14px;color:var(--ink-muted);">${escapeHtml(current.example.vi)}</div>
                         </div>
                         ${current.example.audio ? `<button type="button" class="btn btn-sm btn-vocab" data-ex-audio aria-label="Nghe câu ví dụ">${iconSvg('speaker', 15)}</button>` : ''}
                       </div>`
                    : ''
                }
              </div>
            </div>
          </div>

          <style>.flashcard-3d.is-flipped { transform: rotateY(180deg); }</style>

          <div style="max-width:640px;margin:20px auto 0;display:grid;grid-template-columns:repeat(4,1fr);gap:10px;" data-review-actions>
            ${
              flipped
                ? ratingButtons
                    .map(
                      (b) => `<button type="button" class="btn ${b.cls}" data-rate="${b.rating}" style="flex-direction:column;padding:10px 6px;">
                        <span>[${b.key}] ${b.label}</span>
                        <span style="font-size:12px;font-weight:600;opacity:0.9;">${escapeHtml(intervals[b.rating])}</span>
                      </button>`,
                    )
                    .join('')
                : `<button type="button" class="btn btn-review btn-lg" data-show-ans style="grid-column:1 / -1;">Lật thẻ (Space)</button>`
            }
          </div>
        `
            : `
          <!-- TRẮC NGHIỆM NHANH -->
          <div class="clay-card" style="padding:28px;max-width:640px;margin:0 auto;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;">
              <span class="chip" style="background:var(--vocab-soft);">Trắc nghiệm nhanh · ${escapeHtml(facetLabel)}</span>
              <span style="font-size:13px;color:var(--ink-muted);font-weight:700;">Câu ${idx + 1}/${queue.length}</span>
            </div>

            <div style="text-align:center;margin-bottom:22px;">
              ${frontContent}
              ${current.audio ? `<div style="margin-top:10px;"><button type="button" class="btn btn-sm btn-vocab" data-card-audio>${iconSvg('speaker', 16)} Nghe</button></div>` : ''}
            </div>

            ${
              quizChoices.length < 2
                ? `<div style="text-align:center;color:var(--ink-muted);font-size:14px;">Cần ít nhất 2 từ trong kho thẻ để tạo trắc nghiệm — hãy chuyển sang chế độ Thẻ lật FSRS nhé.</div>`
                : `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;">
                     ${quizChoices
                       .map((choice, ci) => {
                         let cls = 'btn-soft';
                         if (quizPicked !== null) {
                           if (choice === current.meaningVi) cls = 'btn-read';
                           else if (choice === quizPicked) cls = 'btn-comm';
                         }
                         return `<button type="button" class="btn ${cls}" data-quiz-choice="${ci}" ${quizPicked !== null ? 'disabled' : ''} style="justify-content:flex-start;text-align:left;padding:12px 16px;">
                           <span style="opacity:0.65;margin-right:6px;">${ci + 1}.</span> ${escapeHtml(choice)}
                         </button>`;
                       })
                       .join('')}
                   </div>`
            }
          </div>
        `
        }

        <div class="clay-card" style="max-width:640px;margin:18px auto 0;padding:14px 18px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <span style="font-size:13.5px;color:var(--ink-muted);font-weight:700;">Muốn đổi nhịp sang Nghe / Đọc / Nói / Viết?</span>
          <a href="#/practice" class="btn btn-sm btn-soft">Mở Hub 4 kỹ năng →</a>
        </div>
      </div>
    `;

    bindTopControls();

    const rateCurrent = async (rating: ReviewRating) => {
      const updated = await commitReview(current, rating);
      cards = cards.map((c) => (c.key === updated.key ? updated : c));
      reviewedCount += 1;
      if (rating === 'Good' || rating === 'Easy') {
        streakInSession += 1;
        audioService.playSfx('ok');
        if (streakInSession % 10 === 0 && !settings.reducedMotion) {
          confetti({ particleCount: 25, spread: 45, origin: { y: 0.7 } });
        }
      } else {
        streakInSession = 0;
        audioService.playSfx('pop');
      }
      await recordStudyActivity({ xpEarned: 5, coinsEarned: 5 });

      if (idx + 1 < queue.length) {
        idx += 1;
        flipped = false;
        quizPicked = null;
        quizChoices = buildQuizChoices(queue[idx]);
      } else {
        sessionDone = true;
      }
      render();
    };

    const pickQuizChoice = (choiceIdx: number) => {
      if (quizPicked !== null) return;
      const picked = quizChoices[choiceIdx];
      if (!picked) return;
      quizPicked = picked;
      const isRight = picked === current.meaningVi;
      audioService.playSfx(isRight ? 'ok' : 'err');
      render();
      quizTimer = window.setTimeout(() => {
        void rateCurrent(isRight ? 'Good' : 'Again');
      }, 750);
    };

    const syncFlipDom = () => {
      const cardEl = body.querySelector('[data-flip-card]');
      const actionsEl = body.querySelector('[data-review-actions]');
      cardEl?.classList.toggle('is-flipped', flipped);
      if (actionsEl) {
        actionsEl.innerHTML = flipped
          ? ratingButtons
              .map(
                (b) => `<button type="button" class="btn ${b.cls}" data-rate="${b.rating}" style="flex-direction:column;padding:10px 6px;">
                  <span>[${b.key}] ${b.label}</span>
                  <span style="font-size:12px;font-weight:600;opacity:0.9;">${escapeHtml(intervals[b.rating])}</span>
                </button>`,
              )
              .join('')
          : `<button type="button" class="btn btn-review btn-lg" data-show-ans style="grid-column:1 / -1;">Lật thẻ (Space)</button>`;
        actionsEl.querySelector('[data-show-ans]')?.addEventListener('click', toggleFlip);
        actionsEl.querySelectorAll<HTMLElement>('[data-rate]').forEach((b) => {
          b.addEventListener('click', () => rateCurrent(b.dataset.rate as ReviewRating));
        });
      }
    };

    const toggleFlip = () => {
      flipped = !flipped;
      audioService.playSfx('pop');
      syncFlipDom();
    };

    body.querySelector('[data-flip-card]')?.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('button')) return;
      toggleFlip();
    });
    body.querySelector('[data-show-ans]')?.addEventListener('click', toggleFlip);

    body.querySelectorAll<HTMLElement>('[data-card-audio]').forEach((b) => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        if (current.audio) audioService.play(current.audio);
      });
    });
    body.querySelector('[data-ex-audio]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (current.example?.audio) audioService.play(current.example.audio);
    });

    body.querySelectorAll<HTMLElement>('[data-rate]').forEach((b) => {
      b.addEventListener('click', () => rateCurrent(b.dataset.rate as ReviewRating));
    });

    body.querySelectorAll<HTMLElement>('[data-quiz-choice]').forEach((b) => {
      b.addEventListener('click', () => pickQuizChoice(Number(b.dataset.quizChoice)));
    });

    setKey((e) => {
      if (reviewMode === 'quiz') {
        if (e.key >= '1' && e.key <= '4') pickQuizChoice(Number(e.key) - 1);
        else if ((e.key === 'a' || e.key === 'A') && current.audio) audioService.play(current.audio);
        return;
      }
      if (e.key === ' ') {
        e.preventDefault();
        toggleFlip();
      } else if (e.key === 'Enter' && !flipped) {
        e.preventDefault();
        toggleFlip();
      } else if (e.key === 'a' || e.key === 'A') {
        const src = flipped && current.example?.audio ? current.example.audio : current.audio;
        if (src) audioService.play(src);
      } else if (flipped) {
        if (e.key === '1') rateCurrent('Again');
        if (e.key === '2') rateCurrent('Hard');
        if (e.key === '3') rateCurrent('Good');
        if (e.key === '4') rateCurrent('Easy');
      }
    });
  };

  function bindTopControls() {
    body.querySelectorAll<HTMLElement>('[data-review-mode]').forEach((b) => {
      b.addEventListener('click', () => {
        const next = b.dataset.reviewMode === 'quiz' ? 'quiz' : 'flashcard';
        if (next === reviewMode) return;
        reviewMode = next;
        flipped = false;
        quizPicked = null;
        quizChoices = buildQuizChoices(queue[idx]);
        render();
      });
    });

    body.querySelector('[data-toggle-pinyin]')?.addEventListener('click', () => {
      hidePinyin = !hidePinyin;
      render();
    });

    body.querySelectorAll<HTMLElement>('[data-srs-filter]').forEach((b) => {
      b.addEventListener('click', () => {
        filter = b.dataset.srsFilter as QueueFilter;
        queue = filterQueue(cards, filter);
        idx = 0;
        flipped = false;
        quizPicked = null;
        quizChoices = buildQuizChoices(queue[0]);
        sessionDone = false;
        render();
      });
    });
  }

  render();
  return () => {
    setKey(null);
    clearQuizTimer();
    audioService.stop();
  };
}
