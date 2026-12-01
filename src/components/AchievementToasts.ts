import {
  ACHIEVEMENTS_UNLOCKED_EVENT,
  ensureProgress,
  ensureSettings,
  markAchievementsCelebrated,
  setShowcaseBadges,
} from '../services/srsEngine';
import { ACHIEVEMENT_BY_ID, TIER_REWARDS, type AchievementDef } from '../services/achievements';
import { isGuest } from '../services/cloudSync';
import { achievementBadgeHtml } from './AchievementBadge';
import { escapeHtml } from '../utils/html';

/**
 * Toast ăn mừng thành tựu — chủ nhà toàn cục (bảng C3):
 * - CHỈ nảy ở điểm ngắt tự nhiên: khi một hoạt động học kết thúc / về màn
 *   chính. Đang trong bài (route học) thì giữ hàng đợi, về màn chính mới
 *   hiện — không bao giờ cắt ngang giữa bài.
 * - T1–T3: toast gọn ~4 giây, tối đa 2 cái lẻ liên tiếp; từ 3 cái chưa
 *   mừng trở lên gộp thành một toast "+N thành tựu mới!".
 * - T4–T5: banner giữa màn hình, tối đa 8 giây, luôn hiện riêng từng cái.
 * - Mỗi thành tựu ăn mừng đúng 1 lần (celebratedAchievements trong
 *   progress là nguồn sự thật — sự kiện window chỉ là tín hiệu đánh thức).
 * - Khách không hiện (khách cũng không mở được thành tựu).
 * - Tôn trọng reducedMotion: tắt hiệu ứng nảy/pháo giấy.
 */

const IN_LESSON_ROUTES = new Set(['lesson', 'dialogue', 'listening', 'writing', 'reading', 'stage-test', 'review']);

let initialized = false;
let rootEl: HTMLElement | null = null;
let activeTimer: number | null = null;
let showing = false;
let flushQueued = false;

function currentRoute(): string {
  const raw = window.location.hash.replace(/^#\/?/, '');
  return raw.split('/')[0] ?? '';
}

function ensureRoot(): HTMLElement {
  if (!rootEl) {
    rootEl = document.createElement('div');
    rootEl.id = 'ach-toast-root';
    document.body.appendChild(rootEl);
  }
  return rootEl;
}

function clearActiveTimer(): void {
  if (activeTimer !== null) {
    window.clearTimeout(activeTimer);
    activeTimer = null;
  }
}

function hideActive(after?: () => void): void {
  clearActiveTimer();
  const root = rootEl;
  if (root) root.innerHTML = '';
  showing = false;
  if (after) after();
}

async function pinBadge(id: string, btn: HTMLButtonElement): Promise<void> {
  const progress = await ensureProgress();
  const showcase = [...(progress.showcaseBadges ?? [])];
  if (showcase.includes(id) || showcase.length >= 3) return;
  await setShowcaseBadges([...showcase, id]);
  btn.textContent = 'Đã ghim ✓';
  btn.disabled = true;
}

function gotoAchievements(focusId?: string): void {
  if (focusId) {
    try {
      sessionStorage.setItem('yubao-ach-focus', focusId);
    } catch {
      /* bỏ qua */
    }
  }
  window.location.hash = '#/achievements';
}

function showToast(defs: AchievementDef[], grouped: boolean, reducedMotion: boolean): void {
  const root = ensureRoot();
  showing = true;
  const first = defs[0];
  const reward = TIER_REWARDS[first.tier];
  const badge = achievementBadgeHtml(first, { unlocked: true, size: 52 });
  root.innerHTML = `
    <div class="ach-toast${reducedMotion ? ' ach-no-motion' : ''}" role="status">
      <button type="button" class="ach-toast-main" data-ach-open>
        ${badge}
        <span class="ach-toast-text">
          <strong>${grouped ? `+${defs.length} thành tựu mới! 🎉` : `Mở khoá thành tựu! ${escapeHtml(first.name)}`}</strong>
          <span>${grouped ? escapeHtml(defs.map((d) => d.name).join(' · ')) : `+${reward.xp} XP · +${reward.coins} Xu Tre`}</span>
        </span>
      </button>
      ${grouped ? '' : '<button type="button" class="btn btn-sm btn-review" data-ach-pin>Ghim</button>'}
      <button type="button" class="ach-toast-close" data-ach-close aria-label="Đóng">✕</button>
    </div>`;
  const ids = defs.map((d) => d.id);
  void markAchievementsCelebrated(ids);
  root.querySelector('[data-ach-open]')?.addEventListener('click', () => {
    hideActive();
    gotoAchievements(first.id);
  });
  root.querySelector('[data-ach-close]')?.addEventListener('click', () => hideActive(() => void flush()));
  const pinBtn = root.querySelector<HTMLButtonElement>('[data-ach-pin]');
  if (pinBtn) {
    void ensureProgress().then((p) => {
      if ((p.showcaseBadges ?? []).length >= 3 || (p.showcaseBadges ?? []).includes(first.id)) {
        pinBtn.remove();
      }
    });
    pinBtn.addEventListener('click', () => void pinBadge(first.id, pinBtn));
  }
  activeTimer = window.setTimeout(() => hideActive(() => void flush()), 4000);
}

function showBanner(def: AchievementDef, reducedMotion: boolean): void {
  const root = ensureRoot();
  showing = true;
  const reward = TIER_REWARDS[def.tier];
  const tierName = def.tier === 5 ? 'HUYỀN THOẠI' : 'CAO THỦ';
  root.innerHTML = `
    <div class="ach-banner-backdrop${reducedMotion ? ' ach-no-motion' : ''}">
      <div class="ach-banner" role="alertdialog" aria-label="Thành tựu ${escapeHtml(def.name)}">
        <div class="ach-banner-tier">🏆 THÀNH TỰU ${tierName} · T${def.tier}</div>
        ${achievementBadgeHtml(def, { unlocked: true, size: 120 })}
        <div class="ach-banner-name">${escapeHtml(def.name)}</div>
        <div class="ach-banner-cond">${escapeHtml(def.condition)}</div>
        <div class="ach-banner-reward">+${reward.xp} XP · +${reward.coins} Xu Tre 🎋</div>
        <div class="ach-banner-actions">
          <button type="button" class="btn btn-review" data-ach-pin>Ghim lên hồ sơ</button>
          <button type="button" class="btn btn-soft" data-ach-open>Xem thành tựu</button>
          <button type="button" class="btn btn-soft" data-ach-close>Để sau</button>
        </div>
      </div>
    </div>`;
  void markAchievementsCelebrated([def.id]);
  root.querySelector('[data-ach-open]')?.addEventListener('click', () => {
    hideActive();
    gotoAchievements(def.id);
  });
  root.querySelector('[data-ach-close]')?.addEventListener('click', () => hideActive(() => void flush()));
  const pinBtn = root.querySelector<HTMLButtonElement>('[data-ach-pin]');
  if (pinBtn) {
    void ensureProgress().then((p) => {
      if ((p.showcaseBadges ?? []).length >= 3 || (p.showcaseBadges ?? []).includes(def.id)) {
        pinBtn.textContent = 'Đã ghim ✓';
        pinBtn.disabled = true;
      }
    });
    pinBtn.addEventListener('click', () => void pinBadge(def.id, pinBtn));
  }
  activeTimer = window.setTimeout(() => hideActive(() => void flush()), 8000);
}

async function flush(): Promise<void> {
  if (showing) return;
  if (IN_LESSON_ROUTES.has(currentRoute())) return; // đang trong bài — chờ điểm ngắt
  if (isGuest()) return;
  const [progress, settings] = await Promise.all([ensureProgress(), ensureSettings()]);
  if (showing || IN_LESSON_ROUTES.has(currentRoute())) return;
  const celebrated = new Set(progress.celebratedAchievements ?? []);
  const pending = (progress.unlockedAchievements ?? [])
    .filter((id) => !celebrated.has(id))
    .map((id) => ACHIEVEMENT_BY_ID.get(id))
    .filter((d): d is AchievementDef => Boolean(d));
  if (pending.length === 0) return;
  const reducedMotion = Boolean(settings.reducedMotion);

  // Banner T4/T5 luôn riêng, ưu tiên tầng cao nhất trước.
  const big = pending.filter((d) => d.tier >= 4).sort((a, b) => b.tier - a.tier);
  if (big.length > 0) {
    showBanner(big[0], reducedMotion);
    return;
  }
  // Từ 3 huy hiệu lẻ trở lên: gộp một toast.
  if (pending.length >= 3) {
    showToast(pending, true, reducedMotion);
    return;
  }
  showToast([pending[0]], false, reducedMotion);
}

function scheduleFlush(): void {
  if (flushQueued) return;
  flushQueued = true;
  window.setTimeout(() => {
    flushQueued = false;
    void flush();
  }, 350);
}

/** Gắn chủ nhà toast vào app — gọi 1 lần ở main.ts. */
export function initAchievementToasts(): void {
  if (initialized) return;
  initialized = true;
  window.addEventListener(ACHIEVEMENTS_UNLOCKED_EVENT, scheduleFlush);
  window.addEventListener('hashchange', scheduleFlush);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) scheduleFlush();
  });
  scheduleFlush();
}
