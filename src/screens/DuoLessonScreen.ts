import confetti from 'canvas-confetti';
import { mountStudentBadges, renderStudentBadgeHtml } from '../components/Academy2dUi';
import { renderFocusShell } from '../components/AppShell';
import { audioService } from '../services/audioPlayer';
import {
  loadCurriculum,
  loadStageLessons,
  loadStageWords,
  resolveStageForTopic,
} from '../services/contentLoader';
import { GUEST_ACCUMULATION_HINT, isGuest } from '../services/cloudSync';
import {
  listMistakes,
  markDuoUnitCompleted,
  markMistakePracticed,
  recordMistake,
  type MistakeItem,
} from '../services/mistakeBank';
import {
  createShadowRecorder,
  playRecordedAudio,
  revokeRecordedAudio,
  stopRecordedPlayback,
  type ShadowRecorder,
} from '../services/recorder';
import {
  addCardToSrs,
  ensureProgress,
  ensureSettings,
  getCoins,
  recordStudyActivity,
} from '../services/srsEngine';
import type { WordItem } from '../types/curriculum';
import { escapeHtml } from '../utils/html';
import { colorizeTonePinyin, pinyinForHanzi } from '../utils/pinyinLookup';
import { shuffleWithSeed } from '../utils/shuffle';

type DuoQuestionKind =
  | 'listen-meaning'
  | 'match-pairs'
  | 'word-bank'
  | 'translate-zh-vi'
  | 'tone-identify'
  | 'cloze-blank'
  | 'quick-speak';

interface DuoOption {
  label: string;
  sub?: string;
  value: string;
}

interface DuoQuestion {
  id: string;
  kind: DuoQuestionKind;
  badge: string;
  promptVi: string;
  hanzi?: string;
  pinyin?: string;
  meaningVi?: string;
  audio?: string;
  sentenceHanzi?: string;
  sentencePinyin?: string;
  sentenceVi?: string;
  options?: DuoOption[];
  pairs?: { id: string; hanzi: string; pinyin: string; vi: string; audio?: string }[];
  bankTiles?: string[];
  answer: string;
  explainVi: string;
  sourceWord?: WordItem;
  mistakeId?: string;
  isRetry?: boolean;
  isNewWord?: boolean;
}

function normalizeViAnswer(s: string): string {
  return s
    .toLowerCase()
    .replace(/[.,!?;:"'“”‘’()—–-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitViTokens(sentenceVi: string): string[] {
  return sentenceVi
    .replace(/[.,!?;:"'“”‘’()—–]/g, '')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);
}

function detectFirstTone(pinyin: string): 1 | 2 | 3 | 4 | null {
  const firstTok = pinyin.trim().split(/\s+/)[0] ?? '';
  if (/[āēīōūǖ]/.test(firstTok)) return 1;
  if (/[áéíóúǘ]/.test(firstTok)) return 2;
  if (/[ǎěǐǒǔǚ]/.test(firstTok)) return 3;
  if (/[àèìòùǜ]/.test(firstTok)) return 4;
  return null;
}

function splitSentenceTokens(sentence: string, vocabList: WordItem[]): string[] {
  const clean = sentence.replace(/[，。！？、,.!?“”"'：:\s]/g, '');
  if (!clean) return [];
  const dict = vocabList
    .map((w) => w.hanzi.trim())
    .filter((h) => h.length >= 2)
    .sort((a, b) => b.length - a.length);
  const out: string[] = [];
  let i = 0;
  while (i < clean.length) {
    let matched = '';
    for (const w of dict) {
      if (clean.startsWith(w, i)) {
        matched = w;
        break;
      }
    }
    if (matched) {
      out.push(matched);
      i += matched.length;
    } else {
      out.push(clean[i]);
      i += 1;
    }
  }
  return out;
}

function speakFallbackZh(text: string, rate = 1): void {
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'zh-CN';
    u.rate = rate;
    window.speechSynthesis.speak(u);
  } catch {
    // Bỏ qua nếu trình duyệt không hỗ trợ Web Speech
  }
}

function playWordAudio(audio?: string, fallbackHanzi?: string, rate = 1): void {
  if (audio) {
    audioService.play(audio, rate);
    return;
  }
  if (fallbackHanzi) {
    speakFallbackZh(fallbackHanzi, rate);
  }
}

function buildDuoQuestionsForTopic(
  topicId: number,
  topicWords: WordItem[],
  poolWords: WordItem[],
): DuoQuestion[] {
  const seed = topicId * 97 + (Date.now() % 1000);
  const words = topicWords.length >= 4 ? topicWords : poolWords.slice(0, Math.min(10, poolWords.length));
  const distractPool = poolWords.length >= 6 ? poolWords : words;
  const qs: DuoQuestion[] = [];

  const pickMeaningOptions = (target: WordItem, salt: number): DuoOption[] => {
    const others = shuffleWithSeed(
      distractPool.filter((w) => w.id !== target.id && w.meaningVi !== target.meaningVi),
      seed + salt,
    ).slice(0, 3);
    const list = shuffleWithSeed([target, ...others], seed + salt + 7);
    return list.map((w) => ({
      label: w.meaningVi,
      value: w.id,
    }));
  };

  // 1. Nghe & chọn nghĩa (2 câu đầu — câu 1 gắn nhãn tím ✨ TỪ MỚI giống Duolingo zh/vi)
  const listenCandidates = shuffleWithSeed(words, seed + 1).slice(0, 2);
  listenCandidates.forEach((w, i) => {
    qs.push({
      id: `duo-lm-${w.id}-${i}`,
      kind: 'listen-meaning',
      badge: i === 0 ? '✨ TỪ MỚI · Nghe & Chọn nghĩa' : '🎧 Nghe & Chọn nghĩa',
      promptVi: 'Nghe phát âm và chọn nghĩa tiếng Việt đúng nhất:',
      hanzi: w.hanzi,
      pinyin: w.pinyin,
      meaningVi: w.meaningVi,
      audio: w.audio,
      options: pickMeaningOptions(w, 10 + i * 13),
      answer: w.id,
      explainVi: `${w.hanzi} (${w.pinyin}) = ${w.meaningVi}`,
      sourceWord: w,
      isNewWord: i === 0,
    });
  });

  // 1b. Dịch Trung → Việt bằng kho từ tiếng Việt (dạng chủ lực của Duolingo zh/vi!)
  const zhViCandidate = shuffleWithSeed(
    words.filter((w) => w.examples && w.examples.length > 0),
    seed + 15,
  ).find((w) => {
    const toks = splitViTokens(w.examples[0].vi);
    return toks.length >= 2 && toks.length <= 8;
  });
  if (zhViCandidate) {
    const ex = zhViCandidate.examples[0];
    const viTokens = splitViTokens(ex.vi);
    const extraVi = shuffleWithSeed(
      ['tôi', 'bạn', 'rất', 'không', 'uống', 'ăn', 'hôm nay', 'cảm ơn', 'xin chào', 'đẹp'].filter(
        (t) => !viTokens.some((v) => v.toLowerCase() === t),
      ),
      seed + 19,
    ).slice(0, 3);
    qs.push({
      id: `duo-zhvi-${zhViCandidate.id}`,
      kind: 'translate-zh-vi',
      badge: '✨ TỪ MỚI · Viết lại bằng tiếng Việt',
      promptVi: 'Viết lại câu sau bằng tiếng Việt (chạm thẻ từ hoặc chuyển sang gõ bàn phím):',
      sentenceHanzi: ex.hanzi,
      sentencePinyin: ex.pinyin,
      sentenceVi: ex.vi,
      audio: ex.audio ?? zhViCandidate.audio,
      bankTiles: shuffleWithSeed([...viTokens, ...extraVi], seed + 21),
      answer: normalizeViAnswer(ex.vi),
      explainVi: `${ex.hanzi} (${ex.pinyin}) → "${ex.vi}"`,
      sourceWord: zhViCandidate,
      isNewWord: true,
    });
  }

  // 2. Ghép cặp 4×2 (Match Pairs kiểu Duolingo)
  const pairWords = shuffleWithSeed(words, seed + 22).slice(0, Math.min(4, words.length));
  if (pairWords.length >= 3) {
    qs.push({
      id: `duo-mp-${topicId}`,
      kind: 'match-pairs',
      badge: '🧩 Ghép cặp từ nhanh',
      promptVi: 'Chạm từng thẻ Hán tự bên trái rồi ghép với nghĩa tiếng Việt bên phải:',
      pairs: pairWords.map((w) => ({
        id: w.id,
        hanzi: w.hanzi,
        pinyin: w.pinyin,
        vi: w.meaningVi,
        audio: w.audio,
      })),
      answer: 'ALL_MATCHED',
      explainVi: `Đã ghép chuẩn ${pairWords.length} cặp từ vựng của Chủ đề ${topicId}!`,
    });
  }

  // 3. Phân biệt 4 Thanh điệu (Tone Trainer)
  const toneWord = shuffleWithSeed(
    words.filter((w) => detectFirstTone(w.pinyin) !== null),
    seed + 33,
  )[0];
  if (toneWord) {
    const toneNum = detectFirstTone(toneWord.pinyin)!;
    qs.push({
      id: `duo-tone-${toneWord.id}`,
      kind: 'tone-identify',
      badge: '🎵 Nhận diện Thanh điệu',
      promptVi: `Nghe và chọn đúng THANH ĐIỆU của âm tiết đầu tiên trong từ "${toneWord.hanzi}":`,
      hanzi: toneWord.hanzi,
      pinyin: toneWord.pinyin,
      meaningVi: toneWord.meaningVi,
      audio: toneWord.audio,
      options: [
        { label: 'Thanh 1 (ˉ)', sub: 'Cao bằng · 55', value: '1' },
        { label: 'Thanh 2 (ˊ)', sub: 'Đi lên · 35', value: '2' },
        { label: 'Thanh 3 (ˇ)', sub: 'Xuống rồi lên · 214', value: '3' },
        { label: 'Thanh 4 (ˋ)', sub: 'Dốc xuống mạnh · 51', value: '4' },
      ],
      answer: String(toneNum),
      explainVi: `"${toneWord.hanzi}" đọc là ${toneWord.pinyin} — âm tiết đầu mang Thanh ${toneNum}.`,
      sourceWord: toneWord,
    });
  }

  // 4. Xếp thẻ thành câu (Word Bank kiểu Duolingo) — tối đa 2 câu ví dụ
  const exampleWords = shuffleWithSeed(
    words.filter((w) => w.examples && w.examples.length > 0),
    seed + 44,
  );
  let bankCount = 0;
  for (const w of exampleWords) {
    if (bankCount >= 2) break;
    const ex = w.examples[0];
    const tokens = splitSentenceTokens(ex.hanzi, distractPool);
    if (tokens.length < 3 || tokens.length > 7) continue;
    const distractor = shuffleWithSeed(
      distractPool.filter((d) => !tokens.includes(d.hanzi) && d.hanzi.length <= 2),
      seed + 50 + bankCount,
    )
      .slice(0, 2)
      .map((d) => d.hanzi);
    qs.push({
      id: `duo-wb-${w.id}-${bankCount}`,
      kind: 'word-bank',
      badge: '🧱 Xếp câu kiểu Duolingo',
      promptVi: 'Dịch câu sau sang tiếng Trung bằng cách chạm các thẻ từ:',
      sentenceHanzi: ex.hanzi,
      sentencePinyin: ex.pinyin,
      sentenceVi: ex.vi,
      audio: ex.audio ?? w.audio,
      bankTiles: shuffleWithSeed([...tokens, ...distractor], seed + 60 + bankCount),
      answer: tokens.join(''),
      explainVi: `${ex.hanzi} (${ex.pinyin}) — ${ex.vi}`,
      sourceWord: w,
    });
    bankCount += 1;
  }

  // 5. Điền từ vào chỗ trống (Cloze Blank)
  const clozeWord = exampleWords.find(
    (w) => w.examples[0]?.hanzi.includes(w.hanzi) && w.examples[0].hanzi.length > w.hanzi.length + 1,
  );
  if (clozeWord) {
    const ex = clozeWord.examples[0];
    const blanked = ex.hanzi.replace(clozeWord.hanzi, '＿＿');
    const others = shuffleWithSeed(
      distractPool.filter((w) => w.id !== clozeWord.id && w.hanzi !== clozeWord.hanzi),
      seed + 77,
    ).slice(0, 3);
    const opts = shuffleWithSeed([clozeWord, ...others], seed + 81).map((w) => ({
      label: w.hanzi,
      sub: w.pinyin,
      value: w.hanzi,
    }));
    qs.push({
      id: `duo-cloze-${clozeWord.id}`,
      kind: 'cloze-blank',
      badge: '✏️ Điền từ vào câu',
      promptVi: 'Chọn từ thích hợp điền vào chỗ trống:',
      hanzi: blanked,
      pinyin: ex.pinyin,
      sentenceHanzi: ex.hanzi,
      sentenceVi: ex.vi,
      audio: ex.audio ?? clozeWord.audio,
      options: opts,
      answer: clozeWord.hanzi,
      explainVi: `${ex.hanzi} (${ex.pinyin}) — ${ex.vi}`,
      sourceWord: clozeWord,
    });
  }

  // 6. Luyện nói nhanh (Quick Shadowing với nút "Không nói được lúc này")
  const speakWord = exampleWords[0] ?? words[0];
  if (speakWord) {
    const ex = speakWord.examples?.[0];
    qs.push({
      id: `duo-speak-${speakWord.id}`,
      kind: 'quick-speak',
      badge: '🎙️ Đọc to theo mẫu',
      promptVi: 'Nghe câu mẫu rồi thu âm đọc theo (có thể bấm bỏ qua nếu đang ở nơi ồn):',
      hanzi: ex?.hanzi ?? speakWord.hanzi,
      pinyin: ex?.pinyin ?? speakWord.pinyin,
      meaningVi: ex?.vi ?? speakWord.meaningVi,
      audio: ex?.audio ?? speakWord.audio,
      answer: 'SPOKEN',
      explainVi: `${ex?.hanzi ?? speakWord.hanzi} (${ex?.pinyin ?? speakWord.pinyin})`,
      sourceWord: speakWord,
    });
  }

  // Thêm 1 câu nghe-chọn nghĩa cuối để đủ nhịp 8 câu tròn trịa
  const extraWord = words.find((w) => !listenCandidates.some((c) => c.id === w.id));
  if (extraWord && qs.length < 8) {
    qs.push({
      id: `duo-lm-end-${extraWord.id}`,
      kind: 'listen-meaning',
      badge: '🎧 Phản xạ nhanh',
      promptVi: 'Nghe nhanh và chọn nghĩa tiếng Việt đúng:',
      hanzi: extraWord.hanzi,
      pinyin: extraWord.pinyin,
      meaningVi: extraWord.meaningVi,
      audio: extraWord.audio,
      options: pickMeaningOptions(extraWord, 99),
      answer: extraWord.id,
      explainVi: `${extraWord.hanzi} (${extraWord.pinyin}) = ${extraWord.meaningVi}`,
      sourceWord: extraWord,
    });
  }

  return qs;
}

function buildMistakeQuestions(mistakes: MistakeItem[], fallbackWords: WordItem[]): DuoQuestion[] {
  const seed = Date.now() % 10000;
  const qs: DuoQuestion[] = [];
  const slice = mistakes.slice(0, 8);
  slice.forEach((m, i) => {
    const distractors = shuffleWithSeed(
      fallbackWords.filter((w) => w.hanzi !== m.hanzi && w.meaningVi !== m.meaningVi),
      seed + i * 17,
    ).slice(0, 3);
    const opts = shuffleWithSeed(
      [
        { label: m.meaningVi, value: m.id },
        ...distractors.map((d) => ({ label: d.meaningVi, value: d.id })),
      ],
      seed + i * 31,
    );
    qs.push({
      id: `mistake-q-${m.id}-${i}`,
      kind: 'listen-meaning',
      badge: `🎯 Sửa lỗi sai (đã nhầm ${m.misses} lần)`,
      promptVi: 'Ôn lại từ bạn vừa nhầm — chọn nghĩa tiếng Việt đúng:',
      hanzi: m.hanzi,
      pinyin: m.pinyin || pinyinForHanzi(m.hanzi),
      meaningVi: m.meaningVi,
      audio: m.audio,
      options: opts,
      answer: m.id,
      explainVi: `${m.hanzi} (${m.pinyin || pinyinForHanzi(m.hanzi)}) = ${m.meaningVi}`,
      mistakeId: m.id,
    });
  });

  if (slice.length >= 3) {
    qs.push({
      id: `mistake-mp`,
      kind: 'match-pairs',
      badge: '🧩 Ghép cặp củng cố lỗi sai',
      promptVi: 'Ghép lại toàn bộ các từ hay nhầm để nhớ chắc hơn:',
      pairs: slice.slice(0, 4).map((m) => ({
        id: m.id,
        hanzi: m.hanzi,
        pinyin: m.pinyin || pinyinForHanzi(m.hanzi) || '',
        vi: m.meaningVi,
        audio: m.audio,
      })),
      answer: 'ALL_MATCHED',
      explainVi: 'Tuyệt vời! Bạn đã ghép chính xác nhóm từ cần củng cố.',
    });
  }
  return qs;
}

export async function renderDuoLessonScreen(
  root: HTMLElement,
  opts: { mode: 'unit'; topicId: number } | { mode: 'mistakes' },
): Promise<() => void> {
  const [curriculum, progress, settings] = await Promise.all([
    loadCurriculum(),
    ensureProgress(),
    ensureSettings(),
  ]);
  void progress;

  let titleLabel = '⚡ Học Nhanh 3 Phút (Đa Kỹ Năng)';
  let subtitleLabel = '';
  let topicId = opts.mode === 'unit' ? opts.topicId : 1;
  let stageId = resolveStageForTopic(topicId);
  let questions: DuoQuestion[] = [];
  let topicWords: WordItem[] = [];
  let allStageWords: WordItem[] = [];

  if (opts.mode === 'unit') {
    const topicMeta = curriculum.stages
      .flatMap((s) => s.topics)
      .find((t) => t.id === topicId);
    stageId = topicMeta?.stage ?? resolveStageForTopic(topicId);
    const [stageWords, stageLessons] = await Promise.all([
      loadStageWords(stageId),
      loadStageLessons(stageId),
    ]);
    allStageWords = stageWords;
    const wordById = new Map(stageWords.map((w) => [w.id, w]));
    const topicWordIds = new Set<string>();
    stageLessons
      .filter((l) => l.topicId === topicId)
      .forEach((l) => l.newWords.forEach((wid) => topicWordIds.add(wid)));
    topicWords = Array.from(topicWordIds)
      .map((id) => wordById.get(id))
      .filter((w): w is WordItem => Boolean(w));
    if (topicWords.length < 4) {
      const start = ((topicId - 1) * 6) % Math.max(1, stageWords.length);
      topicWords = stageWords.slice(start, start + 8);
    }
    titleLabel = `⚡ Học Nhanh · Chủ đề ${topicId}`;
    subtitleLabel = topicMeta ? `${topicMeta.title}` : `Chủ đề ${topicId}`;
    questions = buildDuoQuestionsForTopic(topicId, topicWords, stageWords);
  } else {
    titleLabel = '🎯 Phòng Sửa Lỗi Sai';
    subtitleLabel = 'Luyện tập đúng các từ bạn vừa nhầm (đúng 2 lần sẽ xóa khỏi danh sách!)';
    const [w1, w2] = await Promise.all([
      loadStageWords(1).catch(() => [] as WordItem[]),
      loadStageWords(2).catch(() => [] as WordItem[]),
    ]);
    allStageWords = [...w1, ...w2];
    const mistakes = listMistakes();
    questions = buildMistakeQuestions(mistakes, allStageWords);
  }

  const shell = renderFocusShell({
    root,
    progressPct: 6,
    accentVar: '#16A34A',
    roomTitle: titleLabel,
  });

  if (questions.length === 0) {
    shell.body.innerHTML = `
      <section class="clay-card" style="padding:32px;text-align:center;max-width:560px;margin:0 auto;">
        <div style="display:flex;justify-content:center;margin-bottom:12px;">${renderStudentBadgeHtml({ emote: 'cheer' })}</div>
        <h2 style="margin:0 0 8px;">🎉 Kho lỗi sai đang trống sạch!</h2>
        <p style="color:var(--ink-muted);margin:0 0 20px;">Bạn chưa có câu sai nào cần sửa. Hãy tiếp tục Lộ Trình Học Tập hoặc thử sức với Ghép Cặp 60s nhé!</p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
          <a href="#/path" class="btn btn-comm">🗺️ Mở Lộ Trình Học Tập</a>
          <a href="#/match-madness" class="btn btn-listen">⚡ Chơi Ghép Cặp 60s</a>
        </div>
      </section>
    `;
    mountStudentBadges(shell.body);
    return () => {};
  }

  const queue: DuoQuestion[] = [...questions];
  let qIdx = 0;
  let hearts = 5;
  let combo = 0;
  let maxCombo = 0;
  let correctCount = 0;
  let attemptCount = 0;
  let earnedXp = 0;
  let showPinyin = settings.pinyinMode !== 'off';
  let feedback: { ok: boolean; msg: string } | null = null;
  let done = false;
  let recordedSummary = false;
  let resolvedMistakesCount = 0;
  let heartEmptyPrompt = false;
  const startedAt = Date.now();

  // State cho match-pairs
  let mpLeftOrder: { id: string; hanzi: string; pinyin: string; audio?: string }[] = [];
  let mpRightOrder: { id: string; vi: string }[] = [];
  let mpSelectedLeft: string | null = null;
  let mpSelectedRight: string | null = null;
  let mpMatchedIds = new Set<string>();
  let mpWrongPair: { left?: string; right?: string } | null = null;

  // State cho word-bank & translate-zh-vi (kèm chuyển đổi bàn phím / kho thẻ từ)
  let wbChosen: { idx: number; text: string }[] = [];
  let wbPool: { idx: number; text: string }[] = [];
  let useKeyboardMode = false;
  let typedAnswer = '';
  let showLessonReview = false;
  const reviewLog: { badge: string; title: string; answer: string; ok: boolean }[] = [];

  // State cho quick-speak
  const recorder: ShadowRecorder = createShadowRecorder();
  let isRecording = false;
  let recordedUrl: string | null = null;
  let speakStatus = '';

  const initQuestionState = (q: DuoQuestion) => {
    feedback = null;
    mpSelectedLeft = null;
    mpSelectedRight = null;
    mpMatchedIds = new Set<string>();
    mpWrongPair = null;
    wbChosen = [];
    wbPool = [];
    useKeyboardMode = false;
    typedAnswer = '';
    isRecording = false;
    speakStatus = '';
    if (recordedUrl) {
      revokeRecordedAudio(recordedUrl);
      recordedUrl = null;
    }
    if (q.kind === 'match-pairs' && q.pairs) {
      mpLeftOrder = shuffleWithSeed(
        q.pairs.map((p) => ({ id: p.id, hanzi: p.hanzi, pinyin: p.pinyin, audio: p.audio })),
        qIdx * 19 + 3,
      );
      mpRightOrder = shuffleWithSeed(
        q.pairs.map((p) => ({ id: p.id, vi: p.vi })),
        qIdx * 29 + 11,
      );
    }
    if ((q.kind === 'word-bank' || q.kind === 'translate-zh-vi') && q.bankTiles) {
      wbPool = q.bankTiles.map((text, i) => ({ idx: i, text }));
    }
  };

  initQuestionState(queue[0]);

  const finishQuestion = (ok: boolean, q: DuoQuestion, extraMsg?: string) => {
    if (feedback) return;
    attemptCount += 1;
    reviewLog.push({
      badge: q.badge,
      title: q.sentenceHanzi ?? q.hanzi ?? q.promptVi,
      answer: q.explainVi,
      ok,
    });
    if (ok) {
      correctCount += 1;
      combo += 1;
      maxCombo = Math.max(maxCombo, combo);
      earnedXp += combo >= 3 ? 15 : 10;
      audioService.playSfx(combo >= 3 ? 'cheer' : 'ok');
      if (q.mistakeId) {
        const res = markMistakePracticed(q.mistakeId, true);
        if (res.resolved) resolvedMistakesCount += 1;
      }
      feedback = {
        ok: true,
        msg: extraMsg ?? q.explainVi,
      };
    } else {
      combo = 0;
      hearts = Math.max(0, hearts - 1);
      audioService.playSfx('err');
      // Ghi vào kho lỗi sai để luyện lại
      if (q.mistakeId) {
        markMistakePracticed(q.mistakeId, false);
      } else if (q.sourceWord) {
        recordMistake({
          id: q.sourceWord.id,
          topicId,
          stage: stageId,
          hanzi: q.sourceWord.hanzi,
          pinyin: q.sourceWord.pinyin,
          meaningVi: q.sourceWord.meaningVi,
          audio: q.sourceWord.audio,
          exampleHanzi: q.sourceWord.examples?.[0]?.hanzi,
          examplePinyin: q.sourceWord.examples?.[0]?.pinyin,
          exampleVi: q.sourceWord.examples?.[0]?.vi,
        });
      }
      // Đưa câu vừa nhầm xuống cuối hàng đợi (vòng lặp sửa lỗi kiểu Duolingo!)
      if (!q.isRetry) {
        queue.push({
          ...q,
          id: `${q.id}-retry`,
          badge: '🔁 Sửa lại câu vừa nhầm',
          isRetry: true,
        });
      }
      if (hearts === 0) {
        heartEmptyPrompt = true;
      }
      feedback = {
        ok: false,
        msg: extraMsg ?? q.explainVi,
      };
    }
    render();
  };

  const goNext = () => {
    document.querySelector('.feedback-bar')?.remove();
    audioService.stop();
    stopRecordedPlayback();
    if (qIdx + 1 >= queue.length) {
      done = true;
      render();
      return;
    }
    qIdx += 1;
    initQuestionState(queue[qIdx]);
    render();
  };

  const renderSummary = async () => {
    document.querySelector('.feedback-bar')?.remove();
    shell.setProgress(100);
    const acc = attemptCount > 0 ? Math.round((correctCount / attemptCount) * 100) : 100;
    const elapsedSec = Math.max(5, Math.round((Date.now() - startedAt) / 1000));
    const minStr = `${Math.floor(elapsedSec / 60)}:${String(elapsedSec % 60).padStart(2, '0')}`;
    const totalXp = Math.max(25, earnedXp + (acc === 100 ? 20 : 0));

    let coinsDelta = 0;
    if (!recordedSummary) {
      recordedSummary = true;
      confetti({ particleCount: 70, spread: 70, origin: { y: 0.65 } });
      audioService.playSfx('cheer');
      if (opts.mode === 'unit') {
        markDuoUnitCompleted(topicId);
        // Nạp từ mới vào SRS FSRS
        for (const w of topicWords.slice(0, 6)) {
          await addCardToSrs({
            itemId: w.id,
            facet: 'vocab',
            hanzi: w.hanzi,
            pinyin: w.pinyin,
            meaningVi: w.meaningVi,
            example: w.examples?.[0],
            audio: w.audio,
            tags: [`topic-${topicId}`],
          }).catch(() => {});
        }
      }
      const before = await ensureProgress();
      const after = await recordStudyActivity({
        xpEarned: totalXp,
        skill: 'all',
        lessonRatio: acc / 100,
      });
      coinsDelta = Math.max(0, getCoins(after) - getCoins(before));
    }

    const nextTopicId = Math.min(28, topicId + 1);
    shell.body.innerHTML = `
      <section class="clay-card" style="padding:28px 24px;max-width:600px;margin:0 auto;text-align:center;">
        <div style="display:flex;justify-content:center;margin-bottom:12px;">
          ${renderStudentBadgeHtml({ emote: 'cheer' })}
        </div>
        <div class="yw-room-pill" style="margin-bottom:10px;background:#16A34A;">🏆 HOÀN THÀNH BÀI HỌC</div>
        <h1 style="margin:0 0 6px;font-size:26px;">${opts.mode === 'unit' ? `Tuyệt đỉnh Chủ đề ${topicId}!` : 'Đã dọn sạch lỗi sai!'}</h1>
        <p style="margin:0 0 18px;color:var(--ink-muted);font-size:14.5px;">
          ${opts.mode === 'unit' ? `${escapeHtml(subtitleLabel)} · Từ mới đã được lưu vào bộ Ôn tập FSRS.` : `Đã khắc phục hoàn toàn ${resolvedMistakesCount} từ hay nhầm.`}
        </p>

        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:18px;">
          <div style="padding:14px 10px;border-radius:16px;background:#FEF9C3;border:2px solid #3B2A2E;">
            <div style="font-size:11.5px;font-weight:800;color:#854D0E;">TỔNG XP</div>
            <div style="font-size:24px;font-weight:900;color:#A16207;">+${totalXp}</div>
          </div>
          <div style="padding:14px 10px;border-radius:16px;background:#DCFCE7;border:2px solid #3B2A2E;">
            <div style="font-size:11.5px;font-weight:800;color:#166534;">CHÍNH XÁC</div>
            <div style="font-size:24px;font-weight:900;color:#15803D;">${acc}%</div>
          </div>
          <div style="padding:14px 10px;border-radius:16px;background:#E0F2FE;border:2px solid #3B2A2E;">
            <div style="font-size:11.5px;font-weight:800;color:#075985;">THỜI GIAN</div>
            <div style="font-size:24px;font-weight:900;color:#0369A1;">${minStr}</div>
          </div>
        </div>

        <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;margin-bottom:18px;font-size:13.5px;font-weight:800;">
          <span class="yw-combo-pill">🔥 Combo tối đa ×${maxCombo}</span>
          ${coinsDelta > 0 ? `<span class="yw-hearts-pill" style="background:#FEF3C7;color:#B45309;">🪙 +${coinsDelta} Xu học bổng</span>` : ''}
        </div>

        ${isGuest() ? `<div style="font-size:12.5px;color:var(--ink-muted);margin-bottom:14px;">${escapeHtml(GUEST_ACCUMULATION_HINT)}</div>` : ''}

        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-bottom:14px;">
          <button type="button" class="btn btn-soft" data-duo-toggle-review>
            ${showLessonReview ? '▲ Ẩn bảng xem lại' : `📋 Xem lại bài học (${reviewLog.length} câu)`}
          </button>
          <a href="#/path" class="btn btn-comm">🗺️ Về Lộ Trình Học Tập</a>
          ${opts.mode === 'unit' && nextTopicId !== topicId ? `<a href="#/duo/unit/${nextTopicId}" class="btn btn-read">⚡ Sang Chủ đề ${nextTopicId} →</a>` : ''}
          <a href="#/match-madness" class="btn btn-listen">⚡ Thử Ghép Cặp 60s</a>
          <a href="#/" class="btn btn-soft">🏙️ Về Thành Phố</a>
        </div>

        ${
          showLessonReview && reviewLog.length > 0
            ? `<div style="margin-top:12px;text-align:left;display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:8px;">
                ${reviewLog
                  .map(
                    (item, i) => `
                    <div style="padding:10px 12px;border-radius:14px;background:${item.ok ? '#ECFDF5' : '#FFF1F2'};border:2px solid ${item.ok ? '#16A34A' : '#E11D48'};">
                      <div style="font-size:11.5px;font-weight:900;color:${item.ok ? '#166534' : '#9F1239'};">${item.ok ? '✅' : '❌'} Câu ${i + 1} · ${escapeHtml(item.badge)}</div>
                      <div style="font-size:14px;font-weight:800;margin:3px 0;">${escapeHtml(item.title)}</div>
                      <div style="font-size:12px;color:var(--ink-muted);">${escapeHtml(item.answer)}</div>
                    </div>
                  `,
                  )
                  .join('')}
              </div>`
            : ''
        }
      </section>
    `;
    mountStudentBadges(shell.body);
    shell.body.querySelector('[data-duo-toggle-review]')?.addEventListener('click', () => {
      showLessonReview = !showLessonReview;
      void renderSummary();
    });
  };

  const render = () => {
    if (done) {
      void renderSummary();
      return;
    }
    const q = queue[qIdx];
    const pct = Math.min(98, Math.max(5, Math.round(((qIdx + (feedback ? 1 : 0)) / Math.max(1, queue.length)) * 100)));
    shell.setProgress(pct);
    const fillEl = root.querySelector<HTMLElement>('[data-focus-fill]');
    if (fillEl) {
      fillEl.style.background =
        combo >= 4 ? 'linear-gradient(90deg, #F59E0B 0%, #FACC15 100%)' : '#16A34A';
    }

    const heartsStr = '❤️'.repeat(hearts) + '🤍'.repeat(Math.max(0, 5 - hearts));
    const retryBanner = q.isRetry
      ? `<div style="padding:8px 14px;border-radius:14px;background:#FEF3C7;border:2px solid #D97706;font-size:13px;font-weight:800;color:#92400E;margin-bottom:12px;">🔁 Vòng sửa lỗi sai kiểu Duolingo — làm đúng câu này để vượt qua nhé!</div>`
      : '';

    let bodyHtml = '';

    if (q.kind === 'listen-meaning') {
      const py = q.pinyin || (q.hanzi ? pinyinForHanzi(q.hanzi) : '');
      bodyHtml = `
        <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin:14px 0 18px;">
          ${renderStudentBadgeHtml({ size: 'sm', emote: feedback ? (feedback.ok ? 'cheer' : 'none') : 'none' })}
          <div style="display:flex;flex-direction:column;gap:8px;flex:1;min-width:200px;">
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
              <button type="button" class="btn btn-listen" data-duo-play="1">🔊 Nghe mẫu</button>
              <button type="button" class="btn btn-soft" data-duo-play="0.72">🐢 Đọc chậm</button>
            </div>
            ${
              q.hanzi
                ? `<div class="yw-transcript-box" style="align-self:flex-start;">
                    ${showPinyin && py ? `<div class="pinyin" style="font-size:14.5px;font-weight:800;">${colorizeTonePinyin(py)}</div>` : ''}
                    <div class="hanzi" style="font-size:28px;font-weight:800;">${escapeHtml(q.hanzi)}</div>
                  </div>`
                : ''
            }
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;">
          ${(q.options ?? [])
            .map((opt, idx) => {
              const isRight = feedback && opt.value === q.answer;
              return `
                <button type="button" class="yw-match-card ${isRight ? 'is-selected' : ''}" data-duo-opt="${escapeHtml(opt.value)}" ${feedback ? 'disabled' : ''}>
                  <span style="font-size:11px;opacity:0.65;">Phím ${idx + 1}</span>
                  <span style="font-size:15.5px;">${escapeHtml(opt.label)}</span>
                </button>
              `;
            })
            .join('')}
        </div>
        ${
          !feedback
            ? `<div style="margin-top:12px;text-align:right;">
                <button type="button" class="btn btn-sm btn-soft" data-duo-cant-listen>🔇 Hiện không nghe được (bỏ qua)</button>
              </div>`
            : ''
        }
      `;
    } else if (q.kind === 'translate-zh-vi') {
      const py = q.sentencePinyin || (q.sentenceHanzi ? pinyinForHanzi(q.sentenceHanzi) : '');
      bodyHtml = `
        <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin:12px 0 16px;">
          ${renderStudentBadgeHtml({ size: 'sm' })}
          <div class="yw-transcript-box" style="flex:1;min-width:220px;align-items:flex-start;">
            ${showPinyin && py ? `<div class="pinyin" style="font-size:15px;font-weight:800;">${colorizeTonePinyin(py)}</div>` : ''}
            <div class="hanzi" style="font-size:26px;font-weight:900;">${escapeHtml(q.sentenceHanzi ?? '')}</div>
            <div style="display:flex;gap:8px;margin-top:8px;">
              <button type="button" class="btn btn-sm btn-listen" data-duo-play="1">🔊 Nghe chuẩn</button>
              <button type="button" class="btn btn-sm btn-soft" data-duo-play="0.72">🐢 Đọc chậm</button>
            </div>
          </div>
        </div>

        ${
          useKeyboardMode
            ? `<div style="margin-bottom:14px;">
                <textarea data-duo-typed rows="2" placeholder="Nhập câu dịch tiếng Việt của bạn..." style="width:100%;padding:12px 14px;border-radius:16px;border:2.2px solid #3B2A2E;font-size:16px;font-weight:700;background:#FFFDF8;color:#2B1F24;" ${feedback ? 'disabled' : ''}>${escapeHtml(typedAnswer)}</textarea>
              </div>`
            : `<div style="min-height:64px;padding:10px 12px;border-radius:16px;border:2.2px dashed #94A3B8;background:rgba(255,253,248,0.8);display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:14px;">
                ${
                  wbChosen.length === 0
                    ? `<span style="color:var(--ink-muted);font-size:13.5px;font-weight:700;">Chạm các thẻ tiếng Việt bên dưới để ghép câu dịch…</span>`
                    : wbChosen
                        .map(
                          (t) => `<button type="button" class="btn btn-soft" data-wb-remove="${t.idx}" ${feedback ? 'disabled' : ''}>${escapeHtml(t.text)}</button>`,
                        )
                        .join('')
                }
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
                ${wbPool
                  .map(
                    (t) => `<button type="button" class="btn btn-soft" data-wb-pick="${t.idx}" ${feedback ? 'disabled' : ''}>${escapeHtml(t.text)}</button>`,
                  )
                  .join('')}
              </div>`
        }

        ${
          !feedback
            ? `<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between;">
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-comm" data-wb-check ${(!useKeyboardMode && wbChosen.length === 0) || (useKeyboardMode && !typedAnswer.trim()) ? 'disabled' : ''}>Kiểm tra đáp án (Enter)</button>
                  ${!useKeyboardMode ? `<button type="button" class="btn btn-soft" data-wb-clear ${wbChosen.length === 0 ? 'disabled' : ''}>↺ Xếp lại</button>` : ''}
                </div>
                <button type="button" class="btn btn-sm btn-soft" data-duo-toggle-kb>
                  ${useKeyboardMode ? '🧱 Dùng kho thẻ từ' : '⌨️ Dùng bàn phím'}
                </button>
              </div>`
            : ''
        }
      `;
    } else if (q.kind === 'match-pairs') {
      bodyHtml = `
        <div class="yw-match-grid">
          <div class="yw-match-col">
            ${mpLeftOrder
              .map((item) => {
                const matched = mpMatchedIds.has(item.id);
                const selected = mpSelectedLeft === item.id;
                const wrong = mpWrongPair?.left === item.id;
                const cls = matched ? 'is-matched' : wrong ? 'is-wrong' : selected ? 'is-selected' : '';
                return `
                  <button type="button" class="yw-match-card ${cls}" data-mp-left="${escapeHtml(item.id)}" ${matched || feedback ? 'disabled' : ''}>
                    ${showPinyin ? `<span class="pinyin" style="font-size:12.5px;">${colorizeTonePinyin(item.pinyin)}</span>` : ''}
                    <span class="hanzi" style="font-size:22px;">${escapeHtml(item.hanzi)}</span>
                  </button>
                `;
              })
              .join('')}
          </div>
          <div class="yw-match-col">
            ${mpRightOrder
              .map((item) => {
                const matched = mpMatchedIds.has(item.id);
                const selected = mpSelectedRight === item.id;
                const wrong = mpWrongPair?.right === item.id;
                const cls = matched ? 'is-matched' : wrong ? 'is-wrong' : selected ? 'is-selected' : '';
                return `
                  <button type="button" class="yw-match-card ${cls}" data-mp-right="${escapeHtml(item.id)}" ${matched || feedback ? 'disabled' : ''}>
                    <span style="font-size:15px;">${escapeHtml(item.vi)}</span>
                  </button>
                `;
              })
              .join('')}
          </div>
        </div>
      `;
    } else if (q.kind === 'tone-identify') {
      const py = q.pinyin || '';
      const toneSvgs: Record<string, string> = {
        '1': '<svg width="64" height="26" viewBox="0 0 64 26"><path d="M8 7 L56 7" stroke="#E11D48" stroke-width="4" stroke-linecap="round" fill="none"/></svg>',
        '2': '<svg width="64" height="26" viewBox="0 0 64 26"><path d="M10 20 L54 6" stroke="#D97706" stroke-width="4" stroke-linecap="round" fill="none"/></svg>',
        '3': '<svg width="64" height="26" viewBox="0 0 64 26"><path d="M8 10 Q28 24 56 8" stroke="#059669" stroke-width="4" stroke-linecap="round" fill="none"/></svg>',
        '4': '<svg width="64" height="26" viewBox="0 0 64 26"><path d="M10 6 L54 21" stroke="#2563EB" stroke-width="4" stroke-linecap="round" fill="none"/></svg>',
      };
      bodyHtml = `
        <div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap;margin:14px 0 18px;">
          <button type="button" class="btn btn-listen" data-duo-play="1" style="padding:12px 20px;font-size:16px;">🔊 Nghe thanh điệu</button>
          <button type="button" class="btn btn-soft" data-duo-play="0.72">🐢 Chậm 0.75×</button>
          <div class="yw-transcript-box">
            ${feedback && py ? `<div class="pinyin" style="font-size:15px;font-weight:800;">${colorizeTonePinyin(py)}</div>` : `<div style="font-size:12px;font-weight:800;color:var(--ink-muted);">Nghe kỹ dấu thanh nhé!</div>`}
            <div class="hanzi" style="font-size:30px;font-weight:800;">${escapeHtml(q.hanzi ?? '')}</div>
            <div style="font-size:13px;color:var(--ink-muted);">${escapeHtml(q.meaningVi ?? '')}</div>
          </div>
        </div>
        <div class="yw-tone-grid">
          ${(q.options ?? [])
            .map(
              (opt) => `
              <button type="button" class="yw-tone-card ${feedback && opt.value === q.answer ? 'is-selected' : ''}" data-duo-opt="${escapeHtml(opt.value)}" ${feedback ? 'disabled' : ''}>
                ${toneSvgs[opt.value] ?? ''}
                <strong style="font-size:15px;">${escapeHtml(opt.label)}</strong>
                <span style="font-size:12px;color:var(--ink-muted);">${escapeHtml(opt.sub ?? '')}</span>
              </button>
            `,
            )
            .join('')}
        </div>
      `;
    } else if (q.kind === 'word-bank') {
      bodyHtml = `
        <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin:12px 0 16px;">
          ${renderStudentBadgeHtml({ size: 'sm' })}
          <div style="flex:1;min-width:200px;padding:12px 16px;border-radius:16px;background:#FFF7E8;border:2px solid #3B2A2E;">
            <div style="font-size:12px;font-weight:800;color:#9A3412;margin-bottom:2px;">DỊCH SANG TIẾNG TRUNG</div>
            <div style="font-size:18px;font-weight:900;">“${escapeHtml(q.sentenceVi ?? '')}”</div>
            <button type="button" class="btn btn-sm btn-soft" data-duo-play="1" style="margin-top:8px;">🔊 Nghe gợi ý âm thanh</button>
          </div>
        </div>

        ${
          useKeyboardMode
            ? `<div style="margin-bottom:14px;">
                <textarea data-duo-typed rows="2" placeholder="Nhập câu tiếng Trung giản thể..." style="width:100%;padding:12px 14px;border-radius:16px;border:2.2px solid #3B2A2E;font-size:20px;font-weight:700;background:#FFFDF8;color:#2B1F24;" ${feedback ? 'disabled' : ''}>${escapeHtml(typedAnswer)}</textarea>
              </div>`
            : `<div style="min-height:68px;padding:10px 12px;border-radius:16px;border:2.2px dashed #94A3B8;background:rgba(255,253,248,0.8);display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:14px;">
                ${
                  wbChosen.length === 0
                    ? `<span style="color:var(--ink-muted);font-size:13.5px;font-weight:700;">Chạm các thẻ từ bên dưới để xếp thành câu…</span>`
                    : wbChosen
                        .map((t) => {
                          const py = pinyinForHanzi(t.text);
                          return `
                            <button type="button" class="btn btn-soft yw-hanzi-tile" data-wb-remove="${t.idx}" ${feedback ? 'disabled' : ''}>
                              ${showPinyin && py ? `<span class="pinyin">${colorizeTonePinyin(py)}</span>` : ''}
                              <span class="hanzi" style="font-size:20px;">${escapeHtml(t.text)}</span>
                            </button>
                          `;
                        })
                        .join('')
                }
              </div>

              <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
                ${wbPool
                  .map((t) => {
                    const py = pinyinForHanzi(t.text);
                    return `
                      <button type="button" class="btn btn-soft yw-hanzi-tile" data-wb-pick="${t.idx}" ${feedback ? 'disabled' : ''}>
                        ${showPinyin && py ? `<span class="pinyin">${colorizeTonePinyin(py)}</span>` : ''}
                        <span class="hanzi" style="font-size:20px;">${escapeHtml(t.text)}</span>
                      </button>
                    `;
                  })
                  .join('')}
              </div>`
        }

        ${
          !feedback
            ? `<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between;">
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-comm" data-wb-check ${(!useKeyboardMode && wbChosen.length === 0) || (useKeyboardMode && !typedAnswer.trim()) ? 'disabled' : ''}>Kiểm tra đáp án (Enter)</button>
                  ${!useKeyboardMode ? `<button type="button" class="btn btn-soft" data-wb-clear ${wbChosen.length === 0 ? 'disabled' : ''}>↺ Xếp lại</button>` : ''}
                </div>
                <button type="button" class="btn btn-sm btn-soft" data-duo-toggle-kb>
                  ${useKeyboardMode ? '🧱 Dùng kho thẻ từ' : '⌨️ Dùng bàn phím'}
                </button>
              </div>`
            : ''
        }
      `;
    } else if (q.kind === 'cloze-blank') {
      bodyHtml = `
        <div style="padding:16px 18px;border-radius:18px;background:#F4EEFF;border:2px solid #A78BFA;margin:14px 0 16px;">
          ${showPinyin && q.pinyin ? `<div class="pinyin" style="font-size:14.5px;font-weight:800;margin-bottom:4px;">${colorizeTonePinyin(q.pinyin)}</div>` : ''}
          <div class="hanzi" style="font-size:26px;font-weight:900;margin-bottom:6px;">${escapeHtml(q.hanzi ?? '')}</div>
          <div style="font-size:14.5px;color:var(--ink-muted);font-weight:700;">Nghĩa: ${escapeHtml(q.sentenceVi ?? '')}</div>
          <button type="button" class="btn btn-sm btn-listen" data-duo-play="1" style="margin-top:10px;">🔊 Nghe câu mẫu</button>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;">
          ${(q.options ?? [])
            .map(
              (opt) => `
              <button type="button" class="yw-match-card ${feedback && opt.value === q.answer ? 'is-selected' : ''}" data-duo-opt="${escapeHtml(opt.value)}" ${feedback ? 'disabled' : ''}>
                ${showPinyin && opt.sub ? `<span class="pinyin" style="font-size:13px;">${colorizeTonePinyin(opt.sub)}</span>` : ''}
                <span class="hanzi" style="font-size:24px;">${escapeHtml(opt.label)}</span>
              </button>
            `,
            )
            .join('')}
        </div>
      `;
    } else if (q.kind === 'quick-speak') {
      const py = q.pinyin || (q.hanzi ? pinyinForHanzi(q.hanzi) : '');
      const canRec = recorder.supported;
      bodyHtml = `
        <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin:14px 0 18px;">
          ${renderStudentBadgeHtml({ emote: isRecording ? 'wave' : 'none' })}
          <div class="yw-transcript-box" style="flex:1;min-width:220px;align-items:flex-start;">
            ${showPinyin && py ? `<div class="pinyin" style="font-size:15px;font-weight:800;">${colorizeTonePinyin(py)}</div>` : ''}
            <div class="hanzi" style="font-size:28px;font-weight:900;">${escapeHtml(q.hanzi ?? '')}</div>
            <div style="font-size:14px;color:var(--ink-muted);">${escapeHtml(q.meaningVi ?? '')}</div>
          </div>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
          <button type="button" class="btn btn-listen" data-duo-play="1">🔊 Nghe mẫu</button>
          <button type="button" class="btn btn-soft" data-duo-play="0.75">🐢 Đọc chậm</button>
          ${
            canRec
              ? `<button type="button" class="btn ${isRecording ? 'btn-write' : 'btn-comm'}" data-duo-rec>
                  ${isRecording ? '⏹ Dừng thu âm' : recordedUrl ? '🎙️ Thu lại' : '🎙️ Thu âm đọc theo'}
                </button>`
              : ''
          }
          ${recordedUrl ? `<button type="button" class="btn btn-read" data-duo-play-rec>▶ Nghe lại giọng mình</button>` : ''}
        </div>
        ${speakStatus ? `<div style="margin-top:10px;font-size:13px;font-weight:800;color:#0F766E;">${escapeHtml(speakStatus)}</div>` : ''}
        ${
          !feedback
            ? `<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:16px;padding-top:12px;border-top:1.5px dashed #E2D5C0;">
                <button type="button" class="btn btn-comm" data-duo-speak-done>✓ Tôi đã đọc theo rõ ràng</button>
                <button type="button" class="btn btn-soft" data-duo-speak-skip>🔇 Không nói được lúc này (bỏ qua)</button>
              </div>`
            : ''
        }
      `;
    }

    shell.body.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <span class="yw-hearts-pill" title="Tim luyện tập">${heartsStr}</span>
          ${combo >= 2 ? `<span class="yw-combo-pill" style="${combo >= 4 ? 'background:linear-gradient(135deg,#FDE047,#F59E0B);color:#78350F;' : ''}">🔥 ${combo} LẦN LIÊN TIẾP</span>` : ''}
          <span style="font-size:13px;font-weight:800;color:var(--ink-muted);">Câu ${qIdx + 1}/${queue.length}</span>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-sm ${showPinyin ? 'btn-comm' : 'btn-soft'}" data-duo-toggle-py>
            ${showPinyin ? '✓ Pinyin: BẬT' : 'Pinyin: TẮT'}
          </button>
          <a href="#/path" class="btn btn-sm btn-soft">🗺️ Lộ trình</a>
        </div>
      </div>

      ${
        heartEmptyPrompt
          ? `<div style="padding:14px 16px;border-radius:16px;background:#FFF1F2;border:2px solid #E11D48;margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
              <div style="font-size:13.5px;font-weight:800;color:#9F1239;">💔 Bạn vừa hết 5 tim — bấm hồi đầy tim miễn phí để học tiếp nhé!</div>
              <button type="button" class="btn btn-sm btn-comm" data-duo-refill-hearts>❤️ Hồi đầy 5 tim miễn phí</button>
            </div>`
          : ''
      }

      ${retryBanner}

      <section class="clay-card" style="padding:22px 20px;">
        <div class="yw-room-pill" style="margin-bottom:10px;${q.isNewWord ? 'background:#7C3AED;' : ''}">${escapeHtml(q.badge)}</div>
        <h2 style="margin:0 0 8px;font-size:20px;line-height:1.35;">${escapeHtml(q.promptVi)}</h2>
        ${bodyHtml}
      </section>
    `;

    mountStudentBadges(shell.body);

    // Thanh phản hồi Duolingo cố định đáy
    document.querySelector('.feedback-bar')?.remove();
    if (feedback) {
      const bar = document.createElement('div');
      bar.className = `feedback-bar ${feedback.ok ? 'is-ok' : 'is-err'}`;
      bar.innerHTML = `
        <div class="feedback-inner">
          <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
            <strong style="font-size:18px;">${feedback.ok ? (combo >= 3 ? `🔥 Combo ×${combo}! Xuất sắc!` : '🎉 Chính xác!') : '💡 Xem lại đáp án nhé'}</strong>
            <span>${escapeHtml(feedback.msg)}</span>
            ${feedback.ok ? `<span class="xp-float">+${combo >= 3 ? 15 : 10} XP</span>` : ''}
          </div>
          <button type="button" class="btn ${feedback.ok ? 'btn-read' : 'btn-comm'}" data-duo-next>Tiếp tục (Enter)</button>
        </div>
      `;
      document.body.appendChild(bar);
      bar.querySelector('[data-duo-next]')?.addEventListener('click', goNext);
    }

    // Event bindings
    shell.body.querySelector('[data-duo-toggle-py]')?.addEventListener('click', () => {
      showPinyin = !showPinyin;
      render();
    });

    shell.body.querySelector('[data-duo-refill-hearts]')?.addEventListener('click', () => {
      hearts = 5;
      heartEmptyPrompt = false;
      audioService.playSfx('coin');
      render();
    });

    shell.body.querySelectorAll<HTMLElement>('[data-duo-play]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rate = Number(btn.dataset.duoPlay) || 1;
        playWordAudio(q.audio, q.sentenceHanzi ?? q.hanzi, rate);
      });
    });

    shell.body.querySelectorAll<HTMLElement>('[data-duo-opt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.duoOpt ?? '';
        finishQuestion(val === q.answer, q);
      });
    });

    // Match Pairs logic
    const checkMatchPair = () => {
      if (!mpSelectedLeft || !mpSelectedRight) return;
      if (mpSelectedLeft === mpSelectedRight) {
        mpMatchedIds.add(mpSelectedLeft);
        mpSelectedLeft = null;
        mpSelectedRight = null;
        mpWrongPair = null;
        audioService.playSfx('ok');
        if (q.pairs && mpMatchedIds.size >= q.pairs.length) {
          finishQuestion(true, q);
          return;
        }
        render();
      } else {
        mpWrongPair = { left: mpSelectedLeft, right: mpSelectedRight };
        audioService.playSfx('err');
        render();
        window.setTimeout(() => {
          mpWrongPair = null;
          mpSelectedLeft = null;
          mpSelectedRight = null;
          render();
        }, 380);
      }
    };

    shell.body.querySelectorAll<HTMLElement>('[data-mp-left]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.mpLeft ?? '';
        mpSelectedLeft = id;
        const p = mpLeftOrder.find((x) => x.id === id);
        if (p) playWordAudio(p.audio, p.hanzi, 1);
        checkMatchPair();
        if (!feedback && !mpWrongPair) render();
      });
    });

    shell.body.querySelectorAll<HTMLElement>('[data-mp-right]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mpSelectedRight = btn.dataset.mpRight ?? '';
        checkMatchPair();
        if (!feedback && !mpWrongPair) render();
      });
    });

    // Word bank logic
    shell.body.querySelectorAll<HTMLElement>('[data-wb-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.wbPick);
        const found = wbPool.findIndex((t) => t.idx === idx);
        if (found < 0) return;
        const [item] = wbPool.splice(found, 1);
        wbChosen.push(item);
        audioService.playSfx('pop');
        render();
      });
    });

    shell.body.querySelectorAll<HTMLElement>('[data-wb-remove]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.wbRemove);
        const found = wbChosen.findIndex((t) => t.idx === idx);
        if (found < 0) return;
        const [item] = wbChosen.splice(found, 1);
        wbPool.push(item);
        audioService.playSfx('pop');
        render();
      });
    });

    shell.body.querySelector('[data-wb-clear]')?.addEventListener('click', () => {
      wbPool = [...wbPool, ...wbChosen];
      wbChosen = [];
      render();
    });

    shell.body.querySelector('[data-wb-check]')?.addEventListener('click', () => {
      if (q.kind === 'translate-zh-vi') {
        const raw = useKeyboardMode ? typedAnswer : wbChosen.map((t) => t.text).join(' ');
        finishQuestion(normalizeViAnswer(raw) === q.answer, q);
      } else {
        const raw = useKeyboardMode
          ? typedAnswer.replace(/[，。！？、,.!?\s]/g, '')
          : wbChosen.map((t) => t.text).join('');
        finishQuestion(raw === q.answer, q);
      }
    });

    shell.body.querySelector('[data-duo-toggle-kb]')?.addEventListener('click', () => {
      useKeyboardMode = !useKeyboardMode;
      render();
    });

    shell.body.querySelector<HTMLTextAreaElement>('[data-duo-typed]')?.addEventListener('input', (e) => {
      typedAnswer = (e.target as HTMLTextAreaElement).value;
      const checkBtn = shell.body.querySelector<HTMLButtonElement>('[data-wb-check]');
      if (checkBtn) checkBtn.disabled = !typedAnswer.trim();
    });

    shell.body.querySelector('[data-duo-cant-listen]')?.addEventListener('click', () => {
      goNext();
    });

    // Quick Speak logic (PCM WAV recording compatible with iPad/iOS!)
    shell.body.querySelector('[data-duo-rec]')?.addEventListener('click', async () => {
      if (isRecording) {
        try {
          const url = await recorder.stop();
          isRecording = false;
          if (url) {
            if (recordedUrl) revokeRecordedAudio(recordedUrl);
            recordedUrl = url;
            speakStatus = '✓ Đã thu xong — bấm "Nghe lại giọng mình" để tự so với giọng mẫu nhé!';
          } else {
            speakStatus = 'Chưa thu được tiếng — bạn thử đọc rõ hơn rồi bấm dừng nhé.';
          }
        } catch {
          isRecording = false;
          speakStatus = 'Không lưu được bản thu — bạn thử bấm thu lại nhé.';
        }
        render();
        return;
      }
      audioService.stop();
      stopRecordedPlayback();
      const okStart = await recorder.start();
      if (okStart) {
        isRecording = true;
        speakStatus = '🔴 Đang thu âm... đọc to câu mẫu rồi bấm Dừng nhé!';
      } else {
        isRecording = false;
        speakStatus = 'Chưa mở được micro — bạn có thể bấm bỏ qua phần nói.';
      }
      render();
    });

    shell.body.querySelector('[data-duo-play-rec]')?.addEventListener('click', async () => {
      if (!recordedUrl) return;
      const ok = await playRecordedAudio(recordedUrl);
      if (!ok) {
        speakStatus = 'Không phát được bản thu — bạn thử thu lại nhé.';
        render();
      }
    });

    shell.body.querySelector('[data-duo-speak-done]')?.addEventListener('click', () => {
      finishQuestion(true, q, 'Tuyệt vời! Phát âm mỗi ngày giúp phản xạ nói bật nhanh gấp đôi.');
    });

    shell.body.querySelector('[data-duo-speak-skip]')?.addEventListener('click', () => {
      goNext();
    });
  };

  const onKey = (e: KeyboardEvent) => {
    if (done) return;
    const tag = document.activeElement?.tagName;
    const typingInField = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    if (!typingInField && (e.key === 'p' || e.key === 'P')) {
      showPinyin = !showPinyin;
      render();
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      if (feedback) {
        e.preventDefault();
        goNext();
        return;
      }
      const q = queue[qIdx];
      if (q.kind === 'translate-zh-vi') {
        const raw = useKeyboardMode ? typedAnswer : wbChosen.map((t) => t.text).join(' ');
        if (raw.trim()) {
          e.preventDefault();
          finishQuestion(normalizeViAnswer(raw) === q.answer, q);
        }
        return;
      }
      if (q.kind === 'word-bank') {
        const raw = useKeyboardMode
          ? typedAnswer.replace(/[，。！？、,.!?\s]/g, '')
          : wbChosen.map((t) => t.text).join('');
        if (raw.trim()) {
          e.preventDefault();
          finishQuestion(raw === q.answer, q);
        }
        return;
      }
      return;
    }
    if (typingInField) return;
    const q = queue[qIdx];
    if (!feedback && (q.kind === 'listen-meaning' || q.kind === 'tone-identify' || q.kind === 'cloze-blank') && q.options) {
      const n = Number(e.key);
      if (n >= 1 && n <= q.options.length) {
        finishQuestion(q.options[n - 1].value === q.answer, q);
      }
    }
  };

  document.addEventListener('keydown', onKey);
  render();
  // Tự phát âm cho câu đầu tiên nếu là dạng nghe
  if (queue[0]?.audio) {
    window.setTimeout(() => playWordAudio(queue[0].audio, queue[0].hanzi, 1), 220);
  }

  return () => {
    document.removeEventListener('keydown', onKey);
    document.querySelector('.feedback-bar')?.remove();
    audioService.stop();
    stopRecordedPlayback();
    if (isRecording) {
      void recorder.stop();
    }
    if (recordedUrl) {
      revokeRecordedAudio(recordedUrl);
      recordedUrl = null;
    }
  };
}
