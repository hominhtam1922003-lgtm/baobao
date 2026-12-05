/**
 * Huy hiệu nhân vật Chibi 2D + Linh Thú của chính người chơi cho toàn bộ các phòng học
 * trong Trường Hoa Ngữ Ngọc Bảo (thay thế hoàn toàn mascot Bao Panda của web cũ!).
 */
import { drawChibiCharacter, drawPetBao } from '../world2d/characterRenderer';
import { loadSavedChibiAvatar } from '../world2d/types';
import type { WorldEmote } from '../world2d/types';

export function renderStudentBadgeHtml(opts?: { size?: 'sm' | 'md'; emote?: WorldEmote }): string {
  const sz = opts?.size ?? 'md';
  const w = sz === 'sm' ? 68 : 96;
  const h = sz === 'sm' ? 64 : 92;
  const emote = opts?.emote ?? 'none';
  return `<div class="yw-student-badge ${sz === 'sm' ? 'is-sm' : ''}"><canvas data-yw-student-canvas data-emote="${emote}" width="${w * 2}" height="${h * 2}" style="width:${w}px;height:${h}px;display:block;"></canvas></div>`;
}

export function mountStudentBadges(scope: ParentNode): void {
  const avatar = loadSavedChibiAvatar();
  scope.querySelectorAll<HTMLCanvasElement>('[data-yw-student-canvas]').forEach((cv) => {
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const isSm = cv.width <= 140;
    const emote = (cv.dataset.emote as WorldEmote) || 'none';
    ctx.save();
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, cv.width / 2, cv.height / 2);
    if (isSm) {
      drawChibiCharacter(ctx, avatar, 34, 58, {
        dir: 'down',
        pose: 'walk',
        walking: false,
        emote,
        time: 0.4,
        scale: 0.72,
      });
    } else {
      drawChibiCharacter(ctx, avatar, 38, 82, {
        dir: 'down',
        pose: 'walk',
        walking: false,
        emote,
        time: 0.4,
        scale: 0.9,
      });
      drawPetBao(ctx, 74, 83, {
        dir: 'down',
        species: avatar.petSpecies,
        skin: avatar.petSkin,
        walking: false,
        mood: emote === 'cheer' || emote === 'dance' || emote === 'heart' ? 'happy' : 'idle',
        time: 0.4,
        scale: 0.78,
      });
    }
    ctx.restore();
  });
}
