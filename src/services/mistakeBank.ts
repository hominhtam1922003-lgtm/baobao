import { scopedWorldKey } from './accountSlots';

export interface MistakeItem {
  id: string;
  topicId: number;
  stage: number;
  hanzi: string;
  pinyin: string;
  meaningVi: string;
  audio?: string;
  exampleHanzi?: string;
  examplePinyin?: string;
  exampleVi?: string;
  misses: number;
  streakCorrect: number;
  updatedAt: string;
}

export interface MatchMadnessRecord {
  bestScore: number;
  bestPairs: number;
  totalRuns: number;
  updatedAt: string;
}

const MISTAKE_STORAGE_BASE = 'yubao-mistake-bank-v1';
const MATCH_BEST_BASE = 'yubao-match-madness-best-v1';
const DUO_UNITS_BASE = 'yubao-duo-units-done-v1';
const MAX_MISTAKES = 80;

function mistakeKey(): string {
  return scopedWorldKey(MISTAKE_STORAGE_BASE);
}

function matchBestKey(): string {
  return scopedWorldKey(MATCH_BEST_BASE);
}

function duoUnitsKey(): string {
  return scopedWorldKey(DUO_UNITS_BASE);
}

export function listMistakes(): MistakeItem[] {
  try {
    const raw = localStorage.getItem(mistakeKey());
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is MistakeItem => Boolean(x && typeof x.id === 'string' && typeof x.hanzi === 'string'))
      .sort((a, b) => (b.misses - a.misses) || b.updatedAt.localeCompare(a.updatedAt));
  } catch {
    return [];
  }
}

function saveMistakes(items: MistakeItem[]): void {
  try {
    localStorage.setItem(mistakeKey(), JSON.stringify(items.slice(0, MAX_MISTAKES)));
  } catch {
    // Bỏ qua lỗi bộ nhớ
  }
}

export function recordMistake(input: {
  id: string;
  topicId?: number;
  stage?: number;
  hanzi: string;
  pinyin: string;
  meaningVi: string;
  audio?: string;
  exampleHanzi?: string;
  examplePinyin?: string;
  exampleVi?: string;
}): MistakeItem[] {
  const cleanHanzi = input.hanzi.trim();
  if (!cleanHanzi) return listMistakes();
  const list = listMistakes();
  const key = input.id || cleanHanzi;
  const now = new Date().toISOString();
  const existing = list.find((m) => m.id === key || m.hanzi === cleanHanzi);
  if (existing) {
    existing.misses += 1;
    existing.streakCorrect = 0;
    existing.updatedAt = now;
    if (input.pinyin) existing.pinyin = input.pinyin;
    if (input.meaningVi) existing.meaningVi = input.meaningVi;
    if (input.audio) existing.audio = input.audio;
    if (input.exampleHanzi) existing.exampleHanzi = input.exampleHanzi;
    if (input.examplePinyin) existing.examplePinyin = input.examplePinyin;
    if (input.exampleVi) existing.exampleVi = input.exampleVi;
  } else {
    list.unshift({
      id: key,
      topicId: input.topicId ?? 1,
      stage: input.stage ?? 1,
      hanzi: cleanHanzi,
      pinyin: input.pinyin,
      meaningVi: input.meaningVi,
      audio: input.audio,
      exampleHanzi: input.exampleHanzi,
      examplePinyin: input.examplePinyin,
      exampleVi: input.exampleVi,
      misses: 1,
      streakCorrect: 0,
      updatedAt: now,
    });
  }
  saveMistakes(list);
  return list;
}

/**
 * Đánh dấu kết quả ôn 1 lỗi sai.
 * Đúng liên tiếp 2 lần sẽ tự động gỡ khỏi kho lỗi sai (đã khắc phục!).
 */
export function markMistakePracticed(id: string, ok: boolean): { resolved: boolean; remaining: number } {
  const list = listMistakes();
  const idx = list.findIndex((m) => m.id === id);
  if (idx < 0) return { resolved: false, remaining: list.length };
  const item = list[idx];
  item.updatedAt = new Date().toISOString();
  if (ok) {
    item.streakCorrect += 1;
    if (item.streakCorrect >= 2) {
      list.splice(idx, 1);
      saveMistakes(list);
      return { resolved: true, remaining: list.length };
    }
  } else {
    item.misses += 1;
    item.streakCorrect = 0;
  }
  saveMistakes(list);
  return { resolved: false, remaining: list.length };
}

export function getMistakeCount(): number {
  return listMistakes().length;
}

export function clearMistakes(): void {
  try {
    localStorage.removeItem(mistakeKey());
  } catch {
    // ignore
  }
}

export function getMatchMadnessBest(): MatchMadnessRecord {
  try {
    const raw = localStorage.getItem(matchBestKey());
    if (!raw) return { bestScore: 0, bestPairs: 0, totalRuns: 0, updatedAt: '' };
    const parsed = JSON.parse(raw) as Partial<MatchMadnessRecord>;
    return {
      bestScore: Number(parsed.bestScore ?? 0) || 0,
      bestPairs: Number(parsed.bestPairs ?? 0) || 0,
      totalRuns: Number(parsed.totalRuns ?? 0) || 0,
      updatedAt: String(parsed.updatedAt ?? ''),
    };
  } catch {
    return { bestScore: 0, bestPairs: 0, totalRuns: 0, updatedAt: '' };
  }
}

export function saveMatchMadnessRun(score: number, pairs: number): { record: MatchMadnessRecord; isNewBest: boolean } {
  const prev = getMatchMadnessBest();
  const isNewBest = score > prev.bestScore;
  const next: MatchMadnessRecord = {
    bestScore: Math.max(prev.bestScore, score),
    bestPairs: Math.max(prev.bestPairs, pairs),
    totalRuns: prev.totalRuns + 1,
    updatedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(matchBestKey(), JSON.stringify(next));
  } catch {
    // ignore
  }
  return { record: next, isNewBest };
}

export function getDuoCompletedUnitIds(): number[] {
  try {
    const raw = localStorage.getItem(duoUnitsKey());
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((n) => Number(n)).filter((n) => Number.isFinite(n) && n > 0);
  } catch {
    return [];
  }
}

export function markDuoUnitCompleted(topicId: number): number[] {
  const set = new Set(getDuoCompletedUnitIds());
  if (topicId > 0) set.add(topicId);
  const arr = Array.from(set).sort((a, b) => a - b);
  try {
    localStorage.setItem(duoUnitsKey(), JSON.stringify(arr));
  } catch {
    // ignore
  }
  return arr;
}
