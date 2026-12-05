// Tự động sinh từ gói asset Yubao (goi-c, goi-d, goi-e/manifest.json) — 46 sprite strip chuẩn HiDPI (cellH = 384px, pivot 0.5, 1.0).
export type CharSpriteGender = 'nam' | 'nu';
export type CharSpriteAction = 'di' | 'chay' | 'nhay' | 'dung' | 'xemay' | 'dapxe' | 'oto' | 'cafe';
export type CharSpriteDir = 'truoc' | 'ngang' | 'sau';

export interface CharSpriteStripSpec {
  stem: string;
  frames: number;
  cellW: number;
  cellH: number;
  fps: number;
  loop: 'loop' | 'loop-pingpong' | 'once';
}

export const CHAR_SPRITE_STRIPS: Record<string, CharSpriteStripSpec> = {
  'nam_cafe_ngang': { stem: 'characters/sheets/nam_cafe_ngang', frames: 2, cellW: 183, cellH: 384, fps: 4, loop: 'loop-pingpong' },
  'nam_cafe_sau': { stem: 'characters/sheets/nam_cafe_sau', frames: 2, cellW: 180, cellH: 384, fps: 4, loop: 'loop-pingpong' },
  'nam_cafe_truoc': { stem: 'characters/sheets/nam_cafe_truoc', frames: 2, cellW: 162, cellH: 384, fps: 4, loop: 'loop-pingpong' },
  'nam_chay_ngang': { stem: 'characters/sheets/nam_chay_ngang', frames: 6, cellW: 210, cellH: 384, fps: 12, loop: 'loop' },
  'nam_chay_sau': { stem: 'characters/sheets/nam_chay_sau', frames: 6, cellW: 181, cellH: 384, fps: 12, loop: 'loop' },
  'nam_chay_truoc': { stem: 'characters/sheets/nam_chay_truoc', frames: 6, cellW: 181, cellH: 384, fps: 12, loop: 'loop' },
  'nam_dapxe_ngang': { stem: 'characters/sheets/nam_dapxe_ngang', frames: 4, cellW: 164, cellH: 384, fps: 10, loop: 'loop' },
  'nam_dapxe_sau': { stem: 'characters/sheets/nam_dapxe_sau', frames: 2, cellW: 178, cellH: 384, fps: 10, loop: 'loop' },
  'nam_dapxe_truoc': { stem: 'characters/sheets/nam_dapxe_truoc', frames: 2, cellW: 156, cellH: 384, fps: 10, loop: 'loop' },
  'nam_di_ngang': { stem: 'characters/sheets/nam_di_ngang', frames: 6, cellW: 176, cellH: 384, fps: 8, loop: 'loop' },
  'nam_di_sau': { stem: 'characters/sheets/nam_di_sau', frames: 6, cellW: 175, cellH: 384, fps: 8, loop: 'loop' },
  'nam_di_truoc': { stem: 'characters/sheets/nam_di_truoc', frames: 6, cellW: 171, cellH: 384, fps: 8, loop: 'loop' },
  'nam_dung_ngang': { stem: 'characters/sheets/nam_dung_ngang', frames: 3, cellW: 154, cellH: 384, fps: 4, loop: 'loop-pingpong' },
  'nam_dung_sau': { stem: 'characters/sheets/nam_dung_sau', frames: 3, cellW: 156, cellH: 384, fps: 4, loop: 'loop-pingpong' },
  'nam_dung_truoc': { stem: 'characters/sheets/nam_dung_truoc', frames: 3, cellW: 159, cellH: 384, fps: 4, loop: 'loop-pingpong' },
  'nam_nhay_ngang': { stem: 'characters/sheets/nam_nhay_ngang', frames: 3, cellW: 216, cellH: 384, fps: 8, loop: 'once' },
  'nam_nhay_sau': { stem: 'characters/sheets/nam_nhay_sau', frames: 3, cellW: 225, cellH: 384, fps: 8, loop: 'once' },
  'nam_nhay_truoc': { stem: 'characters/sheets/nam_nhay_truoc', frames: 3, cellW: 227, cellH: 384, fps: 8, loop: 'once' },
  'nam_oto_ngang': { stem: 'characters/sheets/nam_oto_ngang', frames: 2, cellW: 182, cellH: 384, fps: 6, loop: 'loop-pingpong' },
  'nam_oto_truoc': { stem: 'characters/sheets/nam_oto_truoc', frames: 2, cellW: 160, cellH: 384, fps: 6, loop: 'loop-pingpong' },
  'nam_xemay_ngang': { stem: 'characters/sheets/nam_xemay_ngang', frames: 2, cellW: 189, cellH: 384, fps: 6, loop: 'loop-pingpong' },
  'nam_xemay_sau': { stem: 'characters/sheets/nam_xemay_sau', frames: 2, cellW: 223, cellH: 384, fps: 6, loop: 'loop-pingpong' },
  'nam_xemay_truoc': { stem: 'characters/sheets/nam_xemay_truoc', frames: 2, cellW: 220, cellH: 384, fps: 6, loop: 'loop-pingpong' },
  'nu_cafe_ngang': { stem: 'characters/sheets/nu_cafe_ngang', frames: 2, cellW: 196, cellH: 384, fps: 4, loop: 'loop-pingpong' },
  'nu_cafe_sau': { stem: 'characters/sheets/nu_cafe_sau', frames: 2, cellW: 214, cellH: 384, fps: 4, loop: 'loop-pingpong' },
  'nu_cafe_truoc': { stem: 'characters/sheets/nu_cafe_truoc', frames: 2, cellW: 162, cellH: 384, fps: 4, loop: 'loop-pingpong' },
  'nu_chay_ngang': { stem: 'characters/sheets/nu_chay_ngang', frames: 6, cellW: 204, cellH: 384, fps: 12, loop: 'loop' },
  'nu_chay_sau': { stem: 'characters/sheets/nu_chay_sau', frames: 6, cellW: 197, cellH: 384, fps: 12, loop: 'loop' },
  'nu_chay_truoc': { stem: 'characters/sheets/nu_chay_truoc', frames: 6, cellW: 176, cellH: 384, fps: 12, loop: 'loop' },
  'nu_dapxe_ngang': { stem: 'characters/sheets/nu_dapxe_ngang', frames: 4, cellW: 169, cellH: 384, fps: 10, loop: 'loop' },
  'nu_dapxe_sau': { stem: 'characters/sheets/nu_dapxe_sau', frames: 2, cellW: 158, cellH: 384, fps: 10, loop: 'loop' },
  'nu_dapxe_truoc': { stem: 'characters/sheets/nu_dapxe_truoc', frames: 2, cellW: 161, cellH: 384, fps: 10, loop: 'loop' },
  'nu_di_ngang': { stem: 'characters/sheets/nu_di_ngang', frames: 6, cellW: 166, cellH: 384, fps: 8, loop: 'loop' },
  'nu_di_sau': { stem: 'characters/sheets/nu_di_sau', frames: 6, cellW: 178, cellH: 384, fps: 8, loop: 'loop' },
  'nu_di_truoc': { stem: 'characters/sheets/nu_di_truoc', frames: 6, cellW: 165, cellH: 384, fps: 8, loop: 'loop' },
  'nu_dung_ngang': { stem: 'characters/sheets/nu_dung_ngang', frames: 3, cellW: 165, cellH: 384, fps: 4, loop: 'loop-pingpong' },
  'nu_dung_sau': { stem: 'characters/sheets/nu_dung_sau', frames: 3, cellW: 162, cellH: 384, fps: 4, loop: 'loop-pingpong' },
  'nu_dung_truoc': { stem: 'characters/sheets/nu_dung_truoc', frames: 3, cellW: 164, cellH: 384, fps: 4, loop: 'loop-pingpong' },
  'nu_nhay_ngang': { stem: 'characters/sheets/nu_nhay_ngang', frames: 3, cellW: 205, cellH: 384, fps: 8, loop: 'once' },
  'nu_nhay_sau': { stem: 'characters/sheets/nu_nhay_sau', frames: 3, cellW: 213, cellH: 384, fps: 8, loop: 'once' },
  'nu_nhay_truoc': { stem: 'characters/sheets/nu_nhay_truoc', frames: 3, cellW: 214, cellH: 384, fps: 8, loop: 'once' },
  'nu_oto_ngang': { stem: 'characters/sheets/nu_oto_ngang', frames: 2, cellW: 185, cellH: 384, fps: 6, loop: 'loop-pingpong' },
  'nu_oto_truoc': { stem: 'characters/sheets/nu_oto_truoc', frames: 2, cellW: 165, cellH: 384, fps: 6, loop: 'loop-pingpong' },
  'nu_xemay_ngang': { stem: 'characters/sheets/nu_xemay_ngang', frames: 2, cellW: 187, cellH: 384, fps: 6, loop: 'loop-pingpong' },
  'nu_xemay_sau': { stem: 'characters/sheets/nu_xemay_sau', frames: 2, cellW: 204, cellH: 384, fps: 6, loop: 'loop-pingpong' },
  'nu_xemay_truoc': { stem: 'characters/sheets/nu_xemay_truoc', frames: 2, cellW: 199, cellH: 384, fps: 6, loop: 'loop-pingpong' },
};

export function getCharSpriteStripSpec(gender: CharSpriteGender, action: CharSpriteAction, dir: CharSpriteDir): CharSpriteStripSpec | null {
  const direct = CHAR_SPRITE_STRIPS[`${gender}_${action}_${dir}`];
  if (direct) return direct;
  // Góc sau trong ô tô không nhìn thấy người → fallback về góc trước
  if (action === 'oto' && dir === 'sau') {
    return CHAR_SPRITE_STRIPS[`${gender}_oto_truoc`] ?? null;
  }
  return CHAR_SPRITE_STRIPS[`${gender}_dung_${dir}`] ?? CHAR_SPRITE_STRIPS[`${gender}_dung_truoc`] ?? null;
}
