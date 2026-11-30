import type { WordItem } from '../types/curriculum';

/** Vài nhãn lựa chọn chữ Hán không nằm trong kho từ vựng của chặng (tên riêng, phương án sai cố ý…). */
const FALLBACK_PINYIN: Record<string, string> = {
  小玲: 'xiǎo líng',
  不有: 'bù yǒu',
  几岁: 'jǐ suì',
  不是: 'bú shì',
  不叫: 'bú jiào',
  不懂: 'bù dǒng',
  热奶茶: 'rè nǎi chá',
};

export function buildPinyinMap(words: WordItem[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const w of words) {
    if (w.hanzi && w.pinyin && !map.has(w.hanzi)) map.set(w.hanzi, w.pinyin);
  }
  return map;
}

/** Tra pinyin cho một nhãn chữ Hán; trả undefined nếu không tra được (khi đó không hiện gì thêm). */
export function pinyinForHanzi(label: string, map: Map<string, string>): string | undefined {
  return map.get(label) ?? FALLBACK_PINYIN[label];
}

export function hasHanzi(text: string): boolean {
  return /[\u4e00-\u9fff]/.test(text);
}
