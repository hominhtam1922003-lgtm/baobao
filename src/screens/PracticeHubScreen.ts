import { renderAppShell } from '../components/AppShell';
import { iconSvg } from '../components/Icons';
import { audioService } from '../services/audioPlayer';
import { getMistakeCount } from '../services/mistakeBank';
import { loadCurriculum, loadStageWords } from '../services/contentLoader';
import {
  addCardToSrs,
  cardKey,
  ensureProgress,
  ensureSettings,
  getAllCards,
} from '../services/srsEngine';
import type { WordItem } from '../types/curriculum';
import { escapeHtml } from '../utils/html';

function stripDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export async function renderPracticeHubScreen(
  root: HTMLElement,
  opts?: { initialTab?: 'hub' | 'vocab' },
): Promise<() => void> {
  const [curriculum, progress, settings, existingCards] = await Promise.all([
    loadCurriculum(),
    ensureProgress(),
    ensureSettings(),
    getAllCards(),
  ]);

  const completedSet = new Set(progress.completedLessons);
  const srsKeys = new Set(existingCards.map((c) => c.key));

  // Collect all topics across stages with derived lesson links
  const allTopics = curriculum.stages.flatMap((st) =>
    st.topics.map((t) => ({
      stageId: st.id,
      stageTitle: st.title,
      id: t.id,
      title: t.title,
      gtId: t.lessonIds[0] ?? `t${t.id}-gt`,
      listenId: t.lessonIds.find((id) => id.includes('nghe')) ?? `t${t.id}-nghe`,
      writeId: t.lessonIds.find((id) => id.includes('viet')) ?? `t${t.id}-viet`,
      readId: `r-t${t.id}`,
      done: t.lessonIds.length > 0 && t.lessonIds.every((id) => completedSet.has(id)),
    })),
  );

  const recommendedTopic =
    allTopics.find((t) => !t.done) ??
    allTopics[0];

  let activeTab: 'hub' | 'vocab' = opts?.initialTab ?? 'hub';
  let selectedListenId = recommendedTopic?.listenId ?? 't1-nghe';
  let selectedReadId = recommendedTopic?.readId ?? 'r-t1';
  let selectedWriteId = recommendedTopic?.writeId ?? 't1-viet';

  // Vocab dictionary state (lazy-loaded on tab switch or upfront if vocab tab)
  let vocabLoaded = false;
  let vocabLoading = false;
  let allWords: (WordItem & { stageId: number })[] = [];
  let vocabQuery = '';
  let vocabStageFilter: number | 'all' = 'all';
  let vocabToast = '';

  const loadAllVocab = async () => {
    if (vocabLoaded || vocabLoading) return;
    vocabLoading = true;
    render();
    try {
      const stageLists = await Promise.all(
        curriculum.stages.map(async (st) => {
          const words = await loadStageWords(st.id).catch(() => [] as WordItem[]);
          return words.map((w) => ({ ...w, stageId: st.id }));
        }),
      );
      const seen = new Set<string>();
      allWords = [];
      for (const list of stageLists) {
        for (const w of list) {
          if (seen.has(w.id)) continue;
          seen.add(w.id);
          allWords.push(w);
        }
      }
      vocabLoaded = true;
    } finally {
      vocabLoading = false;
      render();
    }
  };

  const body = renderAppShell({
    root,
    activeTab: 'practice',
    title: 'Luyện tập & Sổ từ vựng',
    progress,
    settings,
  });

  const render = () => {
    const q = stripDiacritics(vocabQuery.trim());
    const filteredWords = allWords.filter((w) => {
      if (vocabStageFilter !== 'all' && w.stageId !== vocabStageFilter) return false;
      if (!q) return true;
      return (
        w.hanzi.includes(vocabQuery.trim()) ||
        stripDiacritics(w.pinyin).includes(q) ||
        stripDiacritics(w.meaningVi).includes(q)
      );
    });
    const visibleWords = filteredWords.slice(0, 80);

    body.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:18px;">
        <div class="yb-profile-tabs" style="margin-bottom:0;" role="tablist" aria-label="Chế độ luyện tập">
          <button type="button" role="tab" aria-selected="${activeTab === 'hub'}" class="yb-profile-tab ${activeTab === 'hub' ? 'is-active' : ''}" data-practice-tab="hub">
            Hub 4 kỹ năng
          </button>
          <button type="button" role="tab" aria-selected="${activeTab === 'vocab'}" class="yb-profile-tab ${activeTab === 'vocab' ? 'is-active' : ''}" data-practice-tab="vocab">
            Sổ từ vựng & Tra cứu
          </button>
        </div>
        <a href="#/lesson/${escapeHtml(recommendedTopic?.gtId ?? 't1-gt')}" class="btn btn-sm btn-comm">▶ Vào Chủ đề ${recommendedTopic?.id ?? 1}/${allTopics.length} →</a>
      </div>

      ${
        activeTab === 'hub'
          ? `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;margin-bottom:16px;">
          <a href="#/path" class="clay-card" style="padding:14px;text-decoration:none;color:inherit;display:flex;align-items:center;gap:12px;">
            <span style="font-size:28px;">🗺️</span>
            <div>
              <div style="font-weight:900;font-size:15px;">Lộ Trình Path (Kiểu Duolingo)</div>
              <div style="font-size:12.5px;color:var(--ink-muted);">4 Cấp · 28 Chủ Đề & Sổ tay Ngữ pháp</div>
            </div>
          </a>
          <a href="#/duo/unit/${recommendedTopic?.id ?? 1}" class="clay-card" style="padding:14px;text-decoration:none;color:inherit;display:flex;align-items:center;gap:12px;">
            <span style="font-size:28px;">⚡</span>
            <div>
              <div style="font-weight:900;font-size:15px;">Học Nhanh 3 Phút (Đa Kỹ Năng)</div>
              <div style="font-size:12.5px;color:var(--ink-muted);">Nghe · Ghép cặp · Xếp câu · Thanh điệu</div>
            </div>
          </a>
          <a href="#/pinyin-lab" class="clay-card" style="padding:14px;text-decoration:none;color:inherit;display:flex;align-items:center;gap:12px;">
            <span style="font-size:28px;">🔤</span>
            <div>
              <div style="font-weight:900;font-size:15px;">Bảng Pinyin & 4 Thanh Điệu</div>
              <div style="font-size:12.5px;color:var(--ink-muted);">Sơ đồ cao độ & Luyện tai 10 câu</div>
            </div>
          </a>
          <a href="#/match-madness" class="clay-card" style="padding:14px;text-decoration:none;color:inherit;display:flex;align-items:center;gap:12px;">
            <span style="font-size:28px;">🔥</span>
            <div>
              <div style="font-weight:900;font-size:15px;">Ghép Cặp 60s · Sửa Lỗi (${getMistakeCount()})</div>
              <div style="font-size:12.5px;color:var(--ink-muted);">Phản xạ tốc độ ×5 nhân điểm</div>
            </div>
          </a>
        </div>
        <div class="yb-hub-grid">
          <!-- 1. Luyện nói -->
          <section class="yb-skill-card">
            <div style="display:flex;gap:14px;align-items:flex-start;">
              <span style="width:46px;height:46px;border-radius:15px;background:var(--comm-soft);color:var(--comm-ink);display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">
                ${iconSvg('mic', 22)}
              </span>
              <div>
                <h2 style="margin:0;font-size:18px;font-weight:800;">Luyện nói giao tiếp</h2>
                <p style="margin:4px 0 0;font-size:13.5px;color:var(--ink-muted);line-height:1.5;">Nhập vai hội thoại thực tế, chấm phát âm từng câu theo giáo trình Trường Hoa Ngữ.</p>
              </div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <a href="#/speaking" class="btn btn-comm" style="flex:1;">Mở phòng Luyện nói →</a>
            </div>
          </section>

          <!-- 2. Luyện nghe -->
          <section class="yb-skill-card">
            <div style="display:flex;gap:14px;align-items:flex-start;">
              <span style="width:46px;height:46px;border-radius:15px;background:var(--listen-soft);color:var(--listen);display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">
                ${iconSvg('listen', 22)}
              </span>
              <div style="flex:1;min-width:0;">
                <h2 style="margin:0;font-size:18px;font-weight:800;">Luyện nghe phản xạ</h2>
                <p style="margin:4px 0 0;font-size:13.5px;color:var(--ink-muted);line-height:1.5;">Chọn bài nghe theo đúng chủ đề bạn đang học (đề xuất: Chủ đề ${recommendedTopic?.id ?? 1}).</p>
              </div>
            </div>
            <div style="display:flex;flex-direction:column;gap:8px;">
              <select data-pick-listen aria-label="Chọn chủ đề luyện nghe" style="width:100%;padding:9px 12px;border-radius:12px;border:1.5px solid var(--border);background:var(--surface-2);color:var(--ink);font-size:13.5px;font-weight:700;">
                ${allTopics
                  .map(
                    (t) =>
                      `<option value="${escapeHtml(t.listenId)}" ${selectedListenId === t.listenId ? 'selected' : ''}>Chủ đề ${t.id}: ${escapeHtml(t.title)}${t.done ? ' ✓' : ''}</option>`,
                  )
                  .join('')}
              </select>
              <a href="#/listening/${escapeHtml(selectedListenId)}" data-go-listen class="btn btn-listen" style="width:100%;">Bắt đầu Luyện nghe →</a>
            </div>
          </section>

          <!-- 3. Luyện đọc -->
          <section class="yb-skill-card">
            <div style="display:flex;gap:14px;align-items:flex-start;">
              <span style="width:46px;height:46px;border-radius:15px;background:var(--read-soft);color:var(--read-ink);display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">
                ${iconSvg('read', 22)}
              </span>
              <div style="flex:1;min-width:0;">
                <h2 style="margin:0;font-size:18px;font-weight:800;">Luyện đọc hiểu</h2>
                <p style="margin:4px 0 0;font-size:13.5px;color:var(--ink-muted);line-height:1.5;">Đọc đoạn văn ngắn có giải nghĩa từng từ và bật/tắt Pinyin linh hoạt.</p>
              </div>
            </div>
            <div style="display:flex;flex-direction:column;gap:8px;">
              <select data-pick-read aria-label="Chọn bài luyện đọc" style="width:100%;padding:9px 12px;border-radius:12px;border:1.5px solid var(--border);background:var(--surface-2);color:var(--ink);font-size:13.5px;font-weight:700;">
                ${allTopics
                  .map(
                    (t) =>
                      `<option value="${escapeHtml(t.readId)}" ${selectedReadId === t.readId ? 'selected' : ''}>Chủ đề ${t.id}: ${escapeHtml(t.title)}${t.done ? ' ✓' : ''}</option>`,
                  )
                  .join('')}
              </select>
              <a href="#/reading/${escapeHtml(selectedReadId)}" data-go-read class="btn btn-read" style="width:100%;">Bắt đầu Luyện đọc →</a>
            </div>
          </section>

          <!-- 4. Luyện viết -->
          <section class="yb-skill-card">
            <div style="display:flex;gap:14px;align-items:flex-start;">
              <span style="width:46px;height:46px;border-radius:15px;background:var(--write-soft);color:var(--write-lip);display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">
                ${iconSvg('write', 22)}
              </span>
              <div style="flex:1;min-width:0;">
                <h2 style="margin:0;font-size:18px;font-weight:800;">Viết chữ Hán từng nét</h2>
                <p style="margin:4px 0 0;font-size:13.5px;color:var(--ink-muted);line-height:1.5;">Tập tô đúng thứ tự nét chữ Hán theo đúng chủ đề đang học.</p>
              </div>
            </div>
            <div style="display:flex;flex-direction:column;gap:8px;">
              <select data-pick-write aria-label="Chọn chủ đề viết chữ" style="width:100%;padding:9px 12px;border-radius:12px;border:1.5px solid var(--border);background:var(--surface-2);color:var(--ink);font-size:13.5px;font-weight:700;">
                ${allTopics
                  .map(
                    (t) =>
                      `<option value="${escapeHtml(t.writeId)}" ${selectedWriteId === t.writeId ? 'selected' : ''}>Chủ đề ${t.id}: ${escapeHtml(t.title)}${t.done ? ' ✓' : ''}</option>`,
                  )
                  .join('')}
              </select>
              <a href="#/writing/${escapeHtml(selectedWriteId)}" data-go-write class="btn btn-write" style="width:100%;">Bắt đầu Viết chữ →</a>
            </div>
          </section>
        </div>
      `
          : `
        <section class="clay-card" style="padding:20px;display:flex;flex-direction:column;gap:14px;">
          ${
            vocabToast
              ? `<div style="padding:10px 14px;border-radius:14px;background:var(--read-soft);border:1.5px solid var(--read);font-size:13.5px;font-weight:800;">${escapeHtml(vocabToast)}</div>`
              : ''
          }
          <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">
            <input type="search" class="yb-shop-search-input" data-vocab-search value="${escapeHtml(vocabQuery)}" placeholder="Tra Hán tự, Pinyin (không dấu cũng được) hoặc nghĩa Việt..." aria-label="Tìm kiếm từ vựng" />
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm ${vocabStageFilter === 'all' ? 'btn-comm' : 'btn-soft'}" data-vocab-stage="all">Tất cả</button>
              ${curriculum.stages
                .map(
                  (st) =>
                    `<button type="button" class="btn btn-sm ${vocabStageFilter === st.id ? 'btn-comm' : 'btn-soft'}" data-vocab-stage="${st.id}">Chặng ${st.id}</button>`,
                )
                .join('')}
            </div>
          </div>

          <div style="font-size:13px;color:var(--ink-muted);font-weight:700;">
            ${
              vocabLoading
                ? 'Đang tải kho từ vựng các chặng…'
                : `Tìm thấy ${filteredWords.length} từ${filteredWords.length > visibleWords.length ? ` (đang hiện ${visibleWords.length} từ đầu)` : ''} · Bấm loa để nghe phát âm hoặc thêm vào bộ Ôn tập SRS.`
            }
          </div>

          <div style="display:flex;flex-direction:column;gap:8px;">
            ${
              vocabLoading
                ? ''
                : visibleWords.length === 0
                  ? `<div style="padding:28px;text-align:center;color:var(--ink-muted);font-size:14px;">Không tìm thấy từ nào khớp từ khóa “${escapeHtml(vocabQuery)}”.</div>`
                  : visibleWords
                      .map((w) => {
                        const inSrs = srsKeys.has(cardKey(w.id, 'vocab'));
                        return `
                          <div class="yb-vocab-row">
                            <div style="display:flex;align-items:center;gap:12px;min-width:0;flex:1;">
                              ${
                                w.audio
                                  ? `<button type="button" class="btn btn-sm btn-soft" data-vocab-audio="${escapeHtml(w.audio)}" aria-label="Nghe ${escapeHtml(w.hanzi)}" style="min-width:42px;padding:6px;">${iconSvg('speaker', 17)}</button>`
                                  : ''
                              }
                              <div style="min-width:0;">
                                <div style="display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;">
                                  <span class="hanzi" style="font-size:22px;font-weight:700;">${escapeHtml(w.hanzi)}</span>
                                  <span class="pinyin" style="font-size:14px;">${escapeHtml(w.pinyin)}</span>
                                  <span class="chip" style="padding:2px 8px;font-size:11px;">Chặng ${w.stageId}</span>
                                </div>
                                <div style="font-size:14px;font-weight:700;margin-top:2px;">${escapeHtml(w.meaningVi)}</div>
                                ${
                                  w.examples?.[0]
                                    ? `<div style="font-size:12.5px;color:var(--ink-muted);margin-top:2px;">${escapeHtml(w.examples[0].hanzi)} — ${escapeHtml(w.examples[0].vi)}</div>`
                                    : ''
                                }
                              </div>
                            </div>
                            <button type="button" class="btn btn-sm ${inSrs ? 'btn-read' : 'btn-soft'}" data-add-srs="${escapeHtml(w.id)}" ${inSrs ? 'disabled' : ''}>
                              ${inSrs ? `${iconSvg('check', 15)} Đang trong SRS` : '+ Thêm vào SRS'}
                            </button>
                          </div>`;
                      })
                      .join('')
            }
          </div>
        </section>
      `
      }
    `;

    body.querySelectorAll<HTMLElement>('[data-practice-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.practiceTab === 'vocab' ? 'vocab' : 'hub';
        activeTab = next;
        if (next === 'vocab' && !vocabLoaded) {
          void loadAllVocab();
        } else {
          render();
        }
      });
    });

    const pickListen = body.querySelector<HTMLSelectElement>('[data-pick-listen]');
    if (pickListen) {
      pickListen.addEventListener('change', () => {
        selectedListenId = pickListen.value;
        const link = body.querySelector<HTMLAnchorElement>('[data-go-listen]');
        if (link) link.href = `#/listening/${selectedListenId}`;
      });
    }
    const pickRead = body.querySelector<HTMLSelectElement>('[data-pick-read]');
    if (pickRead) {
      pickRead.addEventListener('change', () => {
        selectedReadId = pickRead.value;
        const link = body.querySelector<HTMLAnchorElement>('[data-go-read]');
        if (link) link.href = `#/reading/${selectedReadId}`;
      });
    }
    const pickWrite = body.querySelector<HTMLSelectElement>('[data-pick-write]');
    if (pickWrite) {
      pickWrite.addEventListener('change', () => {
        selectedWriteId = pickWrite.value;
        const link = body.querySelector<HTMLAnchorElement>('[data-go-write]');
        if (link) link.href = `#/writing/${selectedWriteId}`;
      });
    }

    const searchEl = body.querySelector<HTMLInputElement>('[data-vocab-search]');
    if (searchEl) {
      searchEl.addEventListener('input', () => {
        const pos = searchEl.selectionStart ?? searchEl.value.length;
        vocabQuery = searchEl.value;
        render();
        const nextEl = root.querySelector<HTMLInputElement>('[data-vocab-search]');
        if (nextEl) {
          nextEl.focus();
          nextEl.setSelectionRange(pos, pos);
        }
      });
    }

    body.querySelectorAll<HTMLElement>('[data-vocab-stage]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const raw = btn.dataset.vocabStage;
        vocabStageFilter = raw === 'all' ? 'all' : Number(raw);
        render();
      });
    });

    body.querySelectorAll<HTMLElement>('[data-vocab-audio]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const src = btn.dataset.vocabAudio;
        if (src) audioService.play(src);
      });
    });

    body.querySelectorAll<HTMLElement>('[data-add-srs]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const wid = btn.dataset.addSrs;
        const w = allWords.find((x) => x.id === wid);
        if (!w) return;
        const rec = await addCardToSrs({
          itemId: w.id,
          facet: 'vocab',
          hanzi: w.hanzi,
          pinyin: w.pinyin,
          meaningVi: w.meaningVi,
          example: w.examples?.[0],
          audio: w.audio,
        });
        srsKeys.add(rec.key);
        vocabToast = `Đã thêm "${w.hanzi}" (${w.meaningVi}) vào bộ Ôn tập SRS!`;
        audioService.playSfx('ok');
        render();
      });
    });
  };

  if (activeTab === 'vocab') {
    void loadAllVocab();
  } else {
    render();
  }

  return () => {
    audioService.stop();
  };
}
