import { iconSvg } from './Icons';
import { TIER_CHIP_COLORS, type AchievementDef } from '../services/achievements';

/**
 * Huy hiệu thành tựu V3 — vẽ bằng SVG theo 5 tầng (bảng A3):
 * T1 đĩa trơn · T2 vòng kép + ruy băng · T3 kim loại + đá + vòng khắc ·
 * T4 vàng + nguyệt quế + đá + phát sáng ấm · T5 vương miện + cánh + hào
 * quang + vòng vàng nhiều đá.
 *
 * TRẠNG THÁI KHOÁ (đặc tả V3): huy hiệu xám đất nặn (CSS filter đúng công
 * thức bảng A3) + ổ khoá đất nặn ở góc phải dưới (≈41% cỡ huy hiệu) +
 * TẮT mọi phát sáng/hào quang. Hàm này chỉ lo phần hình; tên/chip/điều
 * kiện do màn hình render kèm.
 */

function shade(hex: string, factor: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * factor)));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

function laurelLeaves(): string {
  // Hai nhánh nguyệt quế ôm nửa dưới đĩa (T4): lá là ellipse đặt dọc cung.
  let out = '';
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i += 1) {
      const deg = 90 + side * (28 + i * 13);
      const rad = (deg * Math.PI) / 180;
      const cx = 50 + 40 * Math.cos(rad);
      const cy = 50 + 40 * Math.sin(rad);
      const rot = deg + 90 + side * 24;
      out += `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="3.4" ry="6.4" fill="#D9A514" transform="rotate(${rot.toFixed(0)} ${cx.toFixed(1)} ${cy.toFixed(1)})"/>`;
    }
  }
  return out;
}

function haloRays(): string {
  let out = '';
  for (let i = 0; i < 12; i += 1) {
    const deg = i * 30;
    out += `<line x1="50" y1="2" x2="50" y2="11" stroke="#FFC531" stroke-width="3" stroke-linecap="round" transform="rotate(${deg} 50 50)"/>`;
  }
  return `<g class="ach-rays">${out}</g>`;
}

function ringGems(positions: Array<[number, number]>, fill: string): string {
  return positions.map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="2.6" fill="${fill}" stroke="#FFF6E9" stroke-width="0.8"/>`).join('');
}

function badgeSvg(def: AchievementDef, unlocked: boolean): string {
  const t = def.tier;
  const base = def.color;
  const dark = shade(base, 0.72);
  const light = shade(base, 1.18);
  const gid = `achg-${def.id}`;
  const gold = '#E8A812';
  const goldDark = '#B97F06';
  const ringFill = t >= 4 ? gold : t === 3 ? '#C89B6A' : dark;
  const ringStroke = t >= 4 ? goldDark : t === 3 ? '#8A6650' : shade(base, 0.55);

  const parts: string[] = [];
  parts.push(
    `<defs><radialGradient id="${gid}" cx="38%" cy="32%" r="80%">` +
      `<stop offset="0%" stop-color="${light}"/><stop offset="100%" stop-color="${dark}"/>` +
      `</radialGradient></defs>`,
  );

  if (t === 5 && unlocked) parts.push(haloRays());
  if (t === 5) {
    // Đôi cánh hai bên (khoá thì vẫn vẽ nhưng bị xám hoá cùng cả huy hiệu).
    parts.push(
      `<path d="M14 58 C2 50 2 34 12 28 C10 38 14 44 20 47 C13 48 12 53 14 58 Z" fill="${gold}" stroke="${goldDark}" stroke-width="1.4"/>` +
        `<path d="M86 58 C98 50 98 34 88 28 C90 38 86 44 80 47 C87 48 88 53 86 58 Z" fill="${gold}" stroke="${goldDark}" stroke-width="1.4"/>`,
    );
  }
  if (t === 2) {
    // Ruy băng dưới đĩa.
    parts.push(
      `<path d="M34 78 L26 96 L40 91 L46 99 L50 84 Z" fill="${dark}"/>` +
        `<path d="M66 78 L74 96 L60 91 L54 99 L50 84 Z" fill="${dark}"/>`,
    );
  }

  // Vòng ngoài + đĩa.
  parts.push(`<circle cx="50" cy="50" r="40" fill="${ringFill}" stroke="${ringStroke}" stroke-width="2.4"/>`);
  if (t >= 2) parts.push(`<circle cx="50" cy="50" r="34.5" fill="none" stroke="#FFF6E9" stroke-width="1.6" opacity="0.85"/>`);
  parts.push(`<circle cx="50" cy="50" r="31" fill="url(#${gid})"/>`);
  if (t === 3) parts.push(`<circle cx="50" cy="50" r="27.5" fill="none" stroke="#FFF6E9" stroke-width="1.1" stroke-dasharray="3 3.4" opacity="0.8"/>`);
  if (t >= 4) parts.push(laurelLeaves());
  if (t === 3) parts.push(`<path d="M50 7 L55.5 13.5 L50 20 L44.5 13.5 Z" fill="#7ED6F2" stroke="#FFF6E9" stroke-width="1"/>`);
  if (t === 4) parts.push(ringGems([[50, 10.5], [15.5, 32], [84.5, 32]], '#7ED6F2'));
  if (t === 5) parts.push(ringGems([[50, 10.5], [19, 21], [81, 21], [11.5, 50], [88.5, 50]], '#F28BB4'));
  if (t === 5) {
    // Vương miện trên đỉnh.
    parts.push(
      `<path d="M35 16 L39 6 L45.5 13 L50 4 L54.5 13 L61 6 L65 16 Q50 20.5 35 16 Z" fill="${gold}" stroke="${goldDark}" stroke-width="1.4" stroke-linejoin="round"/>` +
        `<circle cx="50" cy="12.5" r="1.9" fill="#F28BB4"/>`,
    );
  }
  return `<svg viewBox="0 0 100 100" class="ach-badge-svg" aria-hidden="true">${parts.join('')}</svg>`;
}

export interface BadgeHtmlOptions {
  unlocked: boolean;
  size?: number;
}

/** HTML một huy hiệu (đĩa + icon + ổ khoá nếu chưa mở). */
export function achievementBadgeHtml(def: AchievementDef, opts: BadgeHtmlOptions): string {
  const size = opts.size ?? 72;
  const iconSize = Math.round(size * 0.34);
  const glowClass = opts.unlocked && def.tier === 5 ? ' is-glow-t5' : opts.unlocked && def.tier === 4 ? ' is-glow-t4' : '';
  const lockedClass = opts.unlocked ? '' : ' is-locked';
  const lock = opts.unlocked
    ? ''
    : `<span class="ach-lock" aria-hidden="true">${iconSvg('lock', Math.round(size * 0.19))}</span>`;
  return (
    `<span class="ach-badge${glowClass}${lockedClass}" style="width:${size}px;height:${size}px;" role="img" aria-label="${def.name}">` +
    `<span class="ach-badge-art">${badgeSvg(def, opts.unlocked)}</span>` +
    `<span class="ach-badge-icon">${iconSvg(def.icon, iconSize)}</span>` +
    lock +
    `</span>`
  );
}

/** Chip tầng nhỏ (T1–T5) — xám hoá khi huy hiệu chưa mở (đặc tả V3). */
export function tierChipHtml(def: AchievementDef, unlocked: boolean): string {
  const color = unlocked ? TIER_CHIP_COLORS[def.tier] : '#B4A08D';
  return `<span class="ach-tier-chip" style="--ach-chip:${color};">T${def.tier}</span>`;
}
