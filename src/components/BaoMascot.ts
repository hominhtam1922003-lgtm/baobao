import type { BaoAccessory, BaoWardrobe } from '../services/db';

export type BaoMood = 'happy' | 'wave' | 'headphones' | 'backpack' | 'celebrate' | 'point' | 'love' | 'think';

export interface BaoOptions {
  mood?: BaoMood;
  size?: number;
  accessory?: BaoAccessory;
  wardrobe?: Partial<BaoWardrobe>;
  label?: string;
  interactive?: boolean;
}

const base = import.meta.env.BASE_URL;

/**
 * Mascot 2D chuẩn Cozy Oriental Chibi 2D (đã gỡ bỏ hoàn toàn style 3D đất sét `bao-clay.webp`).
 */
const MOOD_IMG: Record<BaoMood, string> = {
  happy: 'characters/nhan-vat_hanfu_blue.png',
  wave: 'characters/nhan-vat_hanfu_blue.png',
  celebrate: 'characters/nhan-vat_hanfu_blue.png',
  love: 'characters/nhan-vat_hanfu_blue.png',
  think: 'characters/nhan-vat_nam-modern.png',
  point: 'characters/nhan-vat_hanfu_blue.png',
  headphones: 'characters/nhan-vat_nam-modern.png',
  backpack: 'characters/nhan-vat_hanfu_blue.png',
};

export function baoMoodSrc(mood: BaoMood): string {
  return MOOD_IMG[mood] ?? MOOD_IMG.happy;
}

export function renderBaoSvg(opts: BaoOptions = {}): string {
  const mood = opts.mood ?? 'happy';
  const size = opts.size ?? 96;
  const aria = opts.label ?? 'Gấu trúc Bao';
  const src = MOOD_IMG[mood] ?? MOOD_IMG.happy;
  return `<img class="bao-mascot ${opts.interactive ? 'is-interactive' : ''}" src="${base}${src}" width="${size}" height="${size}" alt="${aria}" draggable="false" style="object-fit:contain;" />`;
}
