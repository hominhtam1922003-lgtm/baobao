import confetti from 'canvas-confetti';
import { mountStudentBadges, renderStudentBadgeHtml } from '../components/Academy2dUi';
import { renderAppShell } from '../components/AppShell';
import { audioService } from '../services/audioPlayer';
import { loadStageWords } from '../services/contentLoader';
import { ensureProgress, ensureSettings, getCoins, recordStudyActivity } from '../services/srsEngine';
import type { WordItem } from '../types/curriculum';
import { escapeHtml } from '../utils/html';
import { colorizeTonePinyin } from '../utils/pinyinLookup';
import { shuffleWithSeed } from '../utils/shuffle';

interface ToneExampleGroup {
  base: string;
  items: { tone: 1 | 2 | 3 | 4; py: string; hanzi: string; vi: string }[];
}

const TONE_GROUPS: ToneExampleGroup[] = [
  {
    base: 'ma',
    items: [
      { tone: 1, py: 'mā', hanzi: '妈', vi: 'mẹ' },
      { tone: 2, py: 'má', hanzi: '麻', vi: 'tê / cây gai' },
      { tone: 3, py: 'mǎ', hanzi: '马', vi: 'con ngựa' },
      { tone: 4, py: 'mà', hanzi: '骂', vi: 'mắng' },
    ],
  },
  {
    base: 'ba',
    items: [
      { tone: 1, py: 'bā', hanzi: '八', vi: 'số 8' },
      { tone: 2, py: 'bá', hanzi: '拔', vi: 'nhổ lên' },
      { tone: 3, py: 'bǎ', hanzi: '把', vi: 'cầm / nắm' },
      { tone: 4, py: 'bà', hanzi: '爸', vi: 'bố / ba' },
    ],
  },
  {
    base: 'shi',
    items: [
      { tone: 1, py: 'shī', hanzi: '师', vi: 'thầy giáo' },
      { tone: 2, py: 'shí', hanzi: '十', vi: 'số 10' },
      { tone: 3, py: 'shǐ', hanzi: '史', vi: 'lịch sử' },
      { tone: 4, py: 'shì', hanzi: '是', vi: 'là' },
    ],
  },
  {
    base: 'yi',
    items: [
      { tone: 1, py: 'yī', hanzi: '一', vi: 'số 1' },
      { tone: 2, py: 'yí', hanzi: '姨', vi: 'dì / cô' },
      { tone: 3, py: 'yǐ', hanzi: '椅', vi: 'cái ghế' },
      { tone: 4, py: 'yì', hanzi: '亿', vi: 'một trăm triệu' },
    ],
  },
];

interface SoundGroup {
  title: string;
  tipVi: string;
  items: { sym: string; sampleHanzi: string; samplePy: string; guideVi: string }[];
}

const INITIAL_GROUPS: SoundGroup[] = [
  {
    title: '1. Nhóm Âm Môi (b · p · m · f)',
    tipVi: 'b đọc gần như "p" không bật hơi; p bật hơi mạnh (thổi giấy bay).',
    items: [
      { sym: 'b', sampleHanzi: '爸', samplePy: 'bà', guideVi: 'như "p" không bật hơi' },
      { sym: 'p', sampleHanzi: '怕', samplePy: 'pà', guideVi: 'như "ph/p" bật hơi mạnh' },
      { sym: 'm', sampleHanzi: '妈', samplePy: 'mā', guideVi: 'như "m" tiếng Việt' },
      { sym: 'f', sampleHanzi: '饭', samplePy: 'fàn', guideVi: 'như "ph" tiếng Việt' },
    ],
  },
  {
    title: '2. Nhóm Đầu Lưỡi (d · t · n · l)',
    tipVi: 'd đọc gần như "t" không bật hơi; t đọc như "th" bật hơi rõ.',
    items: [
      { sym: 'd', sampleHanzi: '大', samplePy: 'dà', guideVi: 'như "t" không bật hơi' },
      { sym: 't', sampleHanzi: '他', samplePy: 'tā', guideVi: 'như "th" bật hơi' },
      { sym: 'n', sampleHanzi: '你', samplePy: 'nǐ', guideVi: 'như "n" tiếng Việt' },
      { sym: 'l', sampleHanzi: '老', samplePy: 'lǎo', guideVi: 'như "l" tiếng Việt' },
    ],
  },
  {
    title: '3. Nhóm Cuống Lưỡi (g · k · h)',
    tipVi: 'g đọc như "c/k" không bật hơi; k bật hơi mạnh từ cuống họng; h hơi khàn nhẹ.',
    items: [
      { sym: 'g', sampleHanzi: '哥', samplePy: 'gē', guideVi: 'như "c" không bật hơi' },
      { sym: 'k', sampleHanzi: '口', samplePy: 'kǒu', guideVi: 'như "kh" bật hơi mạnh' },
      { sym: 'h', sampleHanzi: '好', samplePy: 'hǎo', guideVi: 'giữa "h" và "kh" nhẹ' },
    ],
  },
  {
    title: '4. Nhóm Mặt Lưỡi (j · q · x) — Miệng mỉm cười',
    tipVi: 'Đầu lưỡi tì sau răng dưới, miệng kéo ngang như mỉm cười.',
    items: [
      { sym: 'j', sampleHanzi: '家', samplePy: 'jiā', guideVi: 'như "ch" nhẹ, không bật hơi' },
      { sym: 'q', sampleHanzi: '七', samplePy: 'qī', guideVi: 'như "ch" bật hơi mạnh' },
      { sym: 'x', sampleHanzi: '谢', samplePy: 'xiè', guideVi: 'như "x" nhẹ, đầu lưỡi phẳng' },
    ],
  },
  {
    title: '5. Nhóm Uốn Lưỡi (zh · ch · sh · r)',
    tipVi: 'Cong đầu lưỡi chạm vòm miệng trên (gần như "tr/s" miền Nam).',
    items: [
      { sym: 'zh', sampleHanzi: '中', samplePy: 'zhōng', guideVi: 'như "tr" không bật hơi' },
      { sym: 'ch', sampleHanzi: '吃', samplePy: 'chī', guideVi: 'như "tr" bật hơi mạnh' },
      { sym: 'sh', sampleHanzi: '书', samplePy: 'shū', guideVi: 'như "s" cong lưỡi' },
      { sym: 'r', sampleHanzi: '人', samplePy: 'rén', guideVi: 'như "r/gi" cong lưỡi êm' },
    ],
  },
  {
    title: '6. Nhóm Đầu Răng (z · c · s)',
    tipVi: 'Đầu lưỡi thẳng chạm mặt sau răng cửa trên, KHÔNG uốn lưỡi.',
    items: [
      { sym: 'z', sampleHanzi: '早', samplePy: 'zǎo', guideVi: 'như "ch/tr" thẳng lưỡi' },
      { sym: 'c', sampleHanzi: '菜', samplePy: 'cài', guideVi: 'như "x/ch" bật hơi mạnh' },
      { sym: 's', sampleHanzi: '三', samplePy: 'sān', guideVi: 'như "x" sắc gọn' },
    ],
  },
];

const FINAL_GROUPS: SoundGroup[] = [
  {
    title: 'Vận mẫu đơn & kép phổ biến (a · o · e · i · u · ü)',
    tipVi: 'Chú ý "ü" (tròn môi đọc chữ "i", giống "uy" ngắn); "e" đọc gần như "ơ" sâu.',
    items: [
      { sym: 'a', sampleHanzi: '啊', samplePy: 'ā', guideVi: 'a mở rộng' },
      { sym: 'o', sampleHanzi: '我', samplePy: 'wǒ', guideVi: 'ua / ô tròn môi' },
      { sym: 'e', sampleHanzi: '喝', samplePy: 'hē', guideVi: 'ơ sâu (hơi kéo nhẹ)' },
      { sym: 'i', sampleHanzi: '一', samplePy: 'yī', guideVi: 'i (sau zh/ch/sh/z/c/s đọc ư)' },
      { sym: 'u', sampleHanzi: '五', samplePy: 'wǔ', guideVi: 'u tròn môi' },
      { sym: 'ü', sampleHanzi: '女', samplePy: 'nǚ', guideVi: 'tròn môi đọc "i"' },
      { sym: 'ai', sampleHanzi: '爱', samplePy: 'ài', guideVi: 'ai' },
      { sym: 'ei', sampleHanzi: '杯', samplePy: 'bēi', guideVi: 'ây' },
      { sym: 'ao', sampleHanzi: '好', samplePy: 'hǎo', guideVi: 'ao' },
      { sym: 'ou', sampleHanzi: '口', samplePy: 'kǒu', guideVi: 'âu' },
      { sym: 'an', sampleHanzi: '看', samplePy: 'kàn', guideVi: 'an' },
      { sym: 'ang', sampleHanzi: '忙', samplePy: 'máng', guideVi: 'ang' },
      { sym: 'en', sampleHanzi: '门', samplePy: 'mén', guideVi: 'ân' },
      { sym: 'eng', sampleHanzi: '冷', samplePy: 'lěng', guideVi: 'âng' },
      { sym: 'ong', sampleHanzi: '东', samplePy: 'dōng', guideVi: 'ung' },
    ],
  },
];

function speakZh(text: string, rate = 0.9): void {
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'zh-CN';
    u.rate = rate;
    window.speechSynthesis.speak(u);
  } catch {
    // ignore
  }
}

function detectFirstTone(pinyin: string): 1 | 2 | 3 | 4 | null {
  const firstTok = pinyin.trim().split(/\s+/)[0] ?? '';
  if (/[āēīōūǖ]/.test(firstTok)) return 1;
  if (/[áéíóúǘ]/.test(firstTok)) return 2;
  if (/[ǎěǐǒǔǚ]/.test(firstTok)) return 3;
  if (/[àèìòùǜ]/.test(firstTok)) return 4;
  return null;
}

export async function renderPinyinLabScreen(root: HTMLElement): Promise<() => void> {
  const [progress, settings, w1, w2] = await Promise.all([
    ensureProgress(),
    ensureSettings(),
    loadStageWords(1).catch(() => [] as WordItem[]),
    loadStageWords(2).catch(() => [] as WordItem[]),
  ]);
  const allWords = [...w1, ...w2];
  const wordByHanzi = new Map(allWords.map((w) => [w.hanzi, w]));

  const playSample = (hanzi: string, rate = 0.92) => {
    const found = wordByHanzi.get(hanzi) ?? allWords.find((w) => w.hanzi.includes(hanzi) && w.audio);
    if (found?.audio && found.hanzi === hanzi) {
      audioService.play(found.audio, rate);
      return;
    }
    speakZh(hanzi, rate);
  };

  const body = renderAppShell({
    root,
    activeTab: 'practice',
    title: 'Bảng Pinyin & 4 Thanh Điệu',
    progress,
    settings,
  });

  let tab: 'tones' | 'chart' | 'quiz' = 'tones';
  let toneGroupIdx = 0;
  let activeSymbol = 'b';

  // Quiz state (10 câu luyện tai thanh điệu dùng audio thật của giáo trình)
  const toneEligible = allWords.filter((w) => w.audio && detectFirstTone(w.pinyin) !== null);
  let quizItems: { word: WordItem; tone: 1 | 2 | 3 | 4 }[] = [];
  let quizIdx = 0;
  let quizScore = 0;
  let quizAnswered: { picked: number; ok: boolean } | null = null;
  let quizDone = false;
  let quizCoins = 0;

  const startQuiz = () => {
    quizItems = shuffleWithSeed(toneEligible, Date.now() % 100000)
      .slice(0, 10)
      .map((w) => ({ word: w, tone: detectFirstTone(w.pinyin)! }));
    quizIdx = 0;
    quizScore = 0;
    quizAnswered = null;
    quizDone = false;
    quizCoins = 0;
    tab = 'quiz';
    render();
    if (quizItems[0]?.word.audio) {
      window.setTimeout(() => audioService.play(quizItems[0].word.audio!, 0.95), 220);
    }
  };

  const render = () => {
    const grp = TONE_GROUPS[toneGroupIdx] ?? TONE_GROUPS[0];
    const toneMeta: Record<1 | 2 | 3 | 4, { name: string; pitch: string; desc: string; svg: string; bg: string }> = {
      1: {
        name: 'Thanh 1 (ˉ)',
        pitch: 'Cao bằng · 5→5',
        desc: 'Đọc cao, đều, kéo dài ngang như nốt La cao.',
        bg: '#FFF1F2',
        svg: '<svg width="84" height="34" viewBox="0 0 84 34"><path d="M8 9 L76 9" stroke="#E11D48" stroke-width="4.5" stroke-linecap="round" fill="none"/></svg>',
      },
      2: {
        name: 'Thanh 2 (ˊ)',
        pitch: 'Đi lên · 3→5',
        desc: 'Giống dấu sắc nhưng lên nhanh dứt khoát từ giữa giọng.',
        bg: '#FEF3C7',
        svg: '<svg width="84" height="34" viewBox="0 0 84 34"><path d="M10 26 L74 8" stroke="#D97706" stroke-width="4.5" stroke-linecap="round" fill="none"/></svg>',
      },
      3: {
        name: 'Thanh 3 (ˇ)',
        pitch: 'Xuống rồi lên · 2→1→4',
        desc: 'Hạ giọng trầm xuống thấp rồi mới cong nhẹ lên (gần dấu hỏi).',
        bg: '#ECFDF5',
        svg: '<svg width="84" height="34" viewBox="0 0 84 34"><path d="M8 14 Q38 32 76 11" stroke="#059669" stroke-width="4.5" stroke-linecap="round" fill="none"/></svg>',
      },
      4: {
        name: 'Thanh 4 (ˋ)',
        pitch: 'Dốc xuống · 5→1',
        desc: 'Rơi mạnh, ngắn và dứt khoát từ cao xuống thấp.',
        bg: '#EFF6FF',
        svg: '<svg width="84" height="34" viewBox="0 0 84 34"><path d="M10 8 L74 27" stroke="#2563EB" stroke-width="4.5" stroke-linecap="round" fill="none"/></svg>',
      },
    };

    // Tìm các từ ví dụ trong giáo trình khớp thanh mẫu/vận mẫu đang chọn
    const matchedWords = allWords
      .filter((w) => {
        const clean = w.pinyin
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/ü/g, 'v');
        const symNorm = activeSymbol === 'ü' ? 'v' : activeSymbol;
        return clean.split(/\s+/).some((tok) => tok.startsWith(symNorm) || tok.includes(symNorm));
      })
      .slice(0, 6);

    let mainHtml = '';
    if (tab === 'tones') {
      mainHtml = `
        <section class="clay-card" style="padding:20px;margin-bottom:16px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
            <div>
              <h2 style="margin:0;font-size:19px;">🎵 Sơ đồ 4 Thanh Điệu Tiếng Trung</h2>
              <div style="font-size:13px;color:var(--ink-muted);">Bấm từng thẻ để nghe sự khác biệt cao độ và nghĩa khi đổi thanh điệu!</div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${TONE_GROUPS.map(
                (g, i) => `
                  <button type="button" class="btn btn-sm ${toneGroupIdx === i ? 'btn-comm' : 'btn-soft'}" data-tone-grp="${i}">
                    Âm “${g.base}”
                  </button>
                `,
              ).join('')}
            </div>
          </div>

          <div class="yw-tone-grid">
            ${grp.items
              .map((it) => {
                const m = toneMeta[it.tone];
                return `
                  <button type="button" class="yw-tone-card" data-tone-hear="${escapeHtml(it.hanzi)}" style="background:${m.bg};">
                    ${m.svg}
                    <div style="font-size:12px;font-weight:900;">${m.name}</div>
                    <div style="font-size:11px;color:var(--ink-muted);font-weight:700;">${m.pitch}</div>
                    <div class="pinyin" style="font-size:20px;font-weight:900;">${colorizeTonePinyin(it.py)}</div>
                    <div class="hanzi" style="font-size:30px;font-weight:900;">${escapeHtml(it.hanzi)}</div>
                    <div style="font-size:13.5px;font-weight:800;">${escapeHtml(it.vi)}</div>
                    <div style="font-size:11.5px;color:var(--ink-muted);line-height:1.35;">${m.desc}</div>
                  </button>
                `;
              })
              .join('')}
          </div>
          <div style="margin-top:14px;padding:12px 14px;border-radius:14px;background:#FFF7E8;border:1.8px solid #3B2A2E;font-size:13px;line-height:1.5;">
            <strong>💡 Mẹo biến điệu cực quan trọng:</strong> Khi hai <strong>Thanh 3</strong> đi liền nhau (vd: <span class="hanzi">你好</span> nǐ hǎo), chữ đầu tự biến thành <strong>Thanh 2</strong> → đọc là <strong>ní hǎo</strong>!
          </div>
        </section>
      `;
    } else if (tab === 'chart') {
      mainHtml = `
        <section class="clay-card" style="padding:18px;margin-bottom:16px;">
          <div style="font-size:13.5px;font-weight:800;color:#0F766E;margin-bottom:10px;">
            🔊 Bấm vào bất kỳ Thanh mẫu hoặc Vận mẫu nào để nghe âm mẫu + xem từ thực tế trong giáo trình!
          </div>
          ${[...INITIAL_GROUPS, ...FINAL_GROUPS]
            .map(
              (group) => `
              <div style="margin-bottom:16px;">
                <h3 style="margin:0 0 3px;font-size:15.5px;">${escapeHtml(group.title)}</h3>
                <div style="font-size:12.5px;color:var(--ink-muted);margin-bottom:8px;">${escapeHtml(group.tipVi)}</div>
                <div class="yw-pinyin-grid">
                  ${group.items
                    .map(
                      (it) => `
                      <button type="button" class="yw-pinyin-cell ${activeSymbol === it.sym ? 'is-active' : ''}" data-py-cell="${escapeHtml(it.sym)}" data-py-hanzi="${escapeHtml(it.sampleHanzi)}">
                        <strong style="font-size:19px;">${escapeHtml(it.sym)}</strong>
                        <span class="hanzi" style="font-size:17px;">${escapeHtml(it.sampleHanzi)}</span>
                        <span class="pinyin" style="font-size:11.5px;">${colorizeTonePinyin(it.samplePy)}</span>
                        <span style="font-size:10.5px;color:var(--ink-muted);line-height:1.2;">${escapeHtml(it.guideVi)}</span>
                      </button>
                    `,
                    )
                    .join('')}
                </div>
              </div>
            `,
            )
            .join('')}
        </section>

        ${
          matchedWords.length > 0
            ? `<section class="clay-card" style="padding:16px 18px;">
                <h3 style="margin:0 0 10px;font-size:15.5px;">📚 Từ vựng giáo trình có âm “${escapeHtml(activeSymbol)}” (bấm để nghe):</h3>
                <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(175px,1fr));gap:8px;">
                  ${matchedWords
                    .map(
                      (w) => `
                      <button type="button" class="yw-match-card" data-py-word="${escapeHtml(w.id)}" style="min-height:54px;padding:8px 10px;">
                        <span class="pinyin" style="font-size:12.5px;">${colorizeTonePinyin(w.pinyin)}</span>
                        <span class="hanzi" style="font-size:20px;">${escapeHtml(w.hanzi)}</span>
                        <span style="font-size:12px;color:var(--ink-muted);">${escapeHtml(w.meaningVi)}</span>
                      </button>
                    `,
                    )
                    .join('')}
                </div>
              </section>`
            : ''
        }
      `;
    } else {
      // Quiz 10 câu luyện tai thanh điệu
      if (quizDone) {
        const xp = Math.max(15, quizScore * 4);
        mainHtml = `
          <section class="clay-card" style="padding:28px 22px;text-align:center;max-width:560px;margin:0 auto;">
            <div style="display:flex;justify-content:center;margin-bottom:10px;">${renderStudentBadgeHtml({ emote: 'cheer' })}</div>
            <h2 style="margin:0 0 6px;font-size:24px;">🎯 Hoàn thành Luyện Tai Thanh Điệu!</h2>
            <p style="margin:0 0 16px;color:var(--ink-muted);">Bạn nghe chuẩn <strong>${quizScore}/${quizItems.length}</strong> câu (+${xp} XP${quizCoins > 0 ? `, +${quizCoins} Xu` : ''})!</p>
            <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
              <button type="button" class="btn btn-comm" data-py-restart>🔁 Luyện thêm 10 câu mới</button>
              <a href="#/path" class="btn btn-read">🗺️ Về Lộ Trình Học Tập</a>
            </div>
          </section>
        `;
      } else {
        const cur = quizItems[quizIdx];
        mainHtml = `
          <section class="clay-card" style="padding:22px 20px;max-width:640px;margin:0 auto;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
              <span class="yw-room-pill">🎧 Câu ${quizIdx + 1}/${quizItems.length}</span>
              <span class="yw-combo-pill">✓ Đúng ${quizScore}</span>
            </div>
            <h2 style="margin:0 0 12px;font-size:19px;">Nghe từ thật và chọn đúng THANH ĐIỆU của âm tiết đầu tiên:</h2>
            <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:16px;">
              <button type="button" class="btn btn-listen" data-quiz-play="1">🔊 Nghe chuẩn</button>
              <button type="button" class="btn btn-soft" data-quiz-play="0.72">🐢 Chậm 0.75×</button>
              <div class="yw-transcript-box">
                ${quizAnswered ? `<div class="pinyin" style="font-size:15px;font-weight:900;">${colorizeTonePinyin(cur.word.pinyin)}</div>` : `<div style="font-size:12px;color:var(--ink-muted);font-weight:700;">Đoán thanh điệu nhé!</div>`}
                <div class="hanzi" style="font-size:28px;font-weight:900;">${escapeHtml(cur.word.hanzi)}</div>
                <div style="font-size:12.5px;color:var(--ink-muted);">${escapeHtml(cur.word.meaningVi)}</div>
              </div>
            </div>

            <div class="yw-tone-grid">
              {OPTIONS}
            </div>

            ${
              quizAnswered
                ? `<div style="margin-top:16px;padding:12px 14px;border-radius:14px;background:${quizAnswered.ok ? '#DCFCE7' : '#FFE4E6'};border:2px solid #3B2A2E;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                    <strong>${quizAnswered.ok ? '🎉 Chuẩn xác!' : `💡 Đáp án đúng là Thanh ${cur.tone} (${cur.word.pinyin})`}</strong>
                    <button type="button" class="btn btn-sm btn-comm" data-quiz-next>Câu tiếp theo →</button>
                  </div>`
                : ''
            }
          </section>
        `.replace(
          '{OPTIONS}',
          ([1, 2, 3, 4] as const)
            .map((t) => {
              const m = toneMeta[t];
              const isSelected = quizAnswered?.picked === t;
              const isCorrect = quizAnswered && cur.tone === t;
              const cls = isCorrect ? 'is-selected' : isSelected && !quizAnswered?.ok ? 'is-wrong' : '';
              return `
                <button type="button" class="yw-tone-card ${cls}" data-quiz-pick="${t}" ${quizAnswered ? 'disabled' : ''}>
                  ${m.svg}
                  <strong>${m.name}</strong>
                  <span style="font-size:11.5px;color:var(--ink-muted);">${m.pitch}</span>
                </button>
              `;
            })
            .join(''),
        );
      }
    }

    body.innerHTML = `
      <div class="yw-classroom-banner">
        ${renderStudentBadgeHtml({ emote: 'wave' })}
        <div style="flex:1;min-width:220px;">
          <div class="yw-room-pill" style="margin-bottom:6px;background:#0D9488;">🔤 PHÒNG PINYIN & THANH ĐIỆU</div>
          <h1 style="margin:0 0 4px;font-size:23px;">Làm chủ Pinyin & 4 Thanh Điệu kiểu Duolingo</h1>
          <div style="font-size:13.5px;color:var(--ink-muted);">Luyện khẩu hình từng âm tiết, phân biệt 4 đường cong thanh điệu và rèn tai nghe chuẩn giọng Bắc Kinh.</div>
        </div>
        <a href="#/path" class="btn btn-sm btn-comm">🗺️ Lộ Trình Học Tập</a>
      </div>

      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;">
        <button type="button" class="btn btn-sm ${tab === 'tones' ? 'btn-comm' : 'btn-soft'}" data-py-tab="tones">🎵 4 Thanh Điệu</button>
        <button type="button" class="btn btn-sm ${tab === 'chart' ? 'btn-comm' : 'btn-soft'}" data-py-tab="chart">🔤 Bảng Thanh Mẫu & Vận Mẫu</button>
        <button type="button" class="btn btn-sm ${tab === 'quiz' ? 'btn-comm' : 'btn-soft'}" data-py-tab="quiz">🎧 Thử Thách Tai Nghe (10 câu)</button>
      </div>

      ${mainHtml}
    `;

    mountStudentBadges(body);

    body.querySelectorAll<HTMLElement>('[data-py-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        const next = b.dataset.pyTab as 'tones' | 'chart' | 'quiz';
        if (next === 'quiz') {
          startQuiz();
        } else {
          tab = next;
          render();
        }
      });
    });

    body.querySelectorAll<HTMLElement>('[data-tone-grp]').forEach((b) => {
      b.addEventListener('click', () => {
        toneGroupIdx = Number(b.dataset.toneGrp) || 0;
        render();
      });
    });

    body.querySelectorAll<HTMLElement>('[data-tone-hear]').forEach((b) => {
      b.addEventListener('click', () => {
        const hz = b.dataset.toneHear ?? '';
        playSample(hz, 0.85);
      });
    });

    body.querySelectorAll<HTMLElement>('[data-py-cell]').forEach((b) => {
      b.addEventListener('click', () => {
        activeSymbol = b.dataset.pyCell ?? 'b';
        const hz = b.dataset.pyHanzi ?? '';
        playSample(hz, 0.88);
        render();
      });
    });

    body.querySelectorAll<HTMLElement>('[data-py-word]').forEach((b) => {
      b.addEventListener('click', () => {
        const w = allWords.find((x) => x.id === b.dataset.pyWord);
        if (!w) return;
        if (w.audio) audioService.play(w.audio, 0.95);
        else speakZh(w.hanzi, 0.9);
      });
    });

    body.querySelectorAll<HTMLElement>('[data-quiz-play]').forEach((b) => {
      b.addEventListener('click', () => {
        const cur = quizItems[quizIdx];
        if (!cur) return;
        const rate = Number(b.dataset.quizPlay) || 1;
        if (cur.word.audio) audioService.play(cur.word.audio, rate);
        else speakZh(cur.word.hanzi, rate);
      });
    });

    body.querySelectorAll<HTMLElement>('[data-quiz-pick]').forEach((b) => {
      b.addEventListener('click', () => {
        if (quizAnswered) return;
        const picked = Number(b.dataset.quizPick);
        const cur = quizItems[quizIdx];
        const ok = picked === cur.tone;
        if (ok) {
          quizScore += 1;
          audioService.playSfx('ok');
        } else {
          audioService.playSfx('err');
        }
        quizAnswered = { picked, ok };
        render();
      });
    });

    body.querySelector('[data-quiz-next]')?.addEventListener('click', async () => {
      if (quizIdx + 1 >= quizItems.length) {
        quizDone = true;
        const xp = Math.max(15, quizScore * 4);
        confetti({ particleCount: 55, spread: 65, origin: { y: 0.65 } });
        audioService.playSfx('cheer');
        const before = await ensureProgress();
        const after = await recordStudyActivity({
          xpEarned: xp,
          skill: 'nghe',
          lessonRatio: quizScore / Math.max(1, quizItems.length),
        });
        quizCoins = Math.max(0, getCoins(after) - getCoins(before));
        render();
        return;
      }
      quizIdx += 1;
      quizAnswered = null;
      render();
      const nextItem = quizItems[quizIdx];
      if (nextItem?.word.audio) {
        audioService.play(nextItem.word.audio, 0.95);
      }
    });

    body.querySelector('[data-py-restart]')?.addEventListener('click', startQuiz);
  };

  render();

  return () => {
    audioService.stop();
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // ignore
    }
  };
}
