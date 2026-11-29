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
 * Mot con Bao duy nhat trong toan app: Bao dat nan (anh that).
 * Moi cho tung ve Bao SVG phang nay tra ve anh Bao dat nan theo tam trang;
 * lop wardrobe SVG cu da bo han — do mac len Bao duoc the hien bang anh
 * Bao-dang-mac rieng trong Tiem (ITEM_ART) va san Bao o Ho so.
 */
const MOOD_IMG: Record<BaoMood, string> = {
  happy: 'bao/face-happy.webp',
  wave: 'bao/bao-tet.webp',
  celebrate: 'bao/face-laugh.webp',
  love: 'bao/face-happy.webp',
  think: 'bao/face-surprised.webp',
  point: 'bao/bao-chao.webp',
  headphones: 'bao/face-happy.webp',
  backpack: 'bao/bao-tet.webp',
};

export function baoMoodSrc(mood: BaoMood): string {
  return MOOD_IMG[mood] ?? MOOD_IMG.happy;
}

export function renderBaoSvg(opts: BaoOptions = {}): string {
  const mood = opts.mood ?? 'happy';
  const size = opts.size ?? 96;
  const aria = opts.label ?? 'Gấu trúc Bao';
  const src = MOOD_IMG[mood] ?? MOOD_IMG.happy;
  return `<img class="bao-mascot ${opts.interactive ? 'is-interactive' : ''}" src="${base}${src}" width="${size}" height="${size}" alt="${aria}" draggable="false" style="object-fit:cover;border-radius:22px;" />`;
}
