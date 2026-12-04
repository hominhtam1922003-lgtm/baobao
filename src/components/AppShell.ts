import type { ProgressRecord, SettingsRecord } from '../services/db';
import { getJadeBreakdown, getJadeCoins } from '../services/shopApi';
import { getCoins, saveSettings } from '../services/srsEngine';
import { computeVipProgress, renderVipBadgeHtml } from '../services/vip';
import { escapeHtml } from '../utils/html';
import { applyThemeToDocument, getSavedTheme } from '../utils/settingsDom';
import { jadeIconSvg } from './CurrencyIcons';
import { iconSvg } from './Icons';

export type NavTab = 'map' | 'world' | 'practice' | 'pass' | 'speak' | 'listen' | 'write' | 'review' | 'shop' | 'profile';

export function renderAppShell(opts: {
  root: HTMLElement;
  activeTab: NavTab;
  title: string;
  progress: ProgressRecord;
  settings: SettingsRecord;
  todayXp?: number;
}): HTMLElement {
  const coins = getCoins(opts.progress);
  const jade = getJadeCoins(opts.progress);
  // Làn 1.5 (N-022): VIP chỉ tính trên Ngọc nạp (paid), KHÔNG cộng Ngọc Khóa!
  const jadePaid = getJadeBreakdown(opts.progress).paid;
  const vip = computeVipProgress(opts.progress.vipExp ?? 0, jadePaid);
  const currentTheme = opts.settings.theme ?? getSavedTheme();

  // Khung Học Tập toàn màn hình kiểu Game — KHÔNG còn sidebar hay footer web cũ!
  opts.root.innerHTML = `
    <div style="min-height:100vh;background:var(--bg);padding:14px 16px 36px;">
      <div style="max-width:980px;margin:0 auto;">
        <header class="topbar yb-topbar" style="margin-bottom:14px;gap:10px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <a href="#/" class="btn btn-sm btn-comm" style="text-decoration:none;border-radius:999px;">◀ Về Thành Phố</a>
            <h1 class="topbar-title" style="margin:0;font-size:22px;">${escapeHtml(opts.title)}</h1>
          </div>
          <div class="topbar-chips yb-topbar-pills">
            <span class="yb-stat-pill" title="Chuỗi ngày học liên tiếp">
              <span class="yb-stat-ic is-flame">${iconSvg('flame', 16)}</span>
              <span>${escapeHtml(opts.progress.streak)} ngày</span>
            </span>
            <span class="yb-stat-pill" title="Xu trong ví">
              <span class="yb-stat-ic is-coin">${iconSvg('coin', 16)}</span>
              <span>${coins.toLocaleString('en-US')}</span>
            </span>
            <a href="#/pass" class="yb-stat-pill is-link" title="Ngọc & Sổ Mùa">
              ${jadeIconSvg(16)}
              <span>${jade.toLocaleString('en-US')}</span>
            </a>
            ${
              vip.level > 0
                ? `<a href="#/pass" style="text-decoration:none;" title="Đặc quyền VIP ${vip.level} (+${vip.xuBonusPct}% Xu)">${renderVipBadgeHtml(vip.level, true)}</a>`
                : ''
            }
            <button type="button" class="yb-icon-btn" data-toggle-theme aria-label="Đổi giao diện Sáng / Tối" title="${currentTheme === 'dark' ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối'}">
              ${iconSvg(currentTheme === 'dark' ? 'sun' : 'moon', 18)}
            </button>
          </div>
        </header>

        <div data-shell-body></div>
      </div>
    </div>
  `;

  const bodyEl = opts.root.querySelector('[data-shell-body]') as HTMLElement;

  opts.root.querySelector('[data-toggle-theme]')?.addEventListener('click', () => {
    const next: 'light' | 'dark' = getSavedTheme() === 'dark' ? 'light' : 'dark';
    applyThemeToDocument(next);
    opts.settings.theme = next;
    const btn = opts.root.querySelector<HTMLButtonElement>('[data-toggle-theme]');
    if (btn) {
      btn.innerHTML = iconSvg(next === 'dark' ? 'sun' : 'moon', 18);
      btn.title = next === 'dark' ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối';
    }
    void saveSettings({ ...opts.settings, theme: next });
    window.dispatchEvent(new CustomEvent('yubao-theme-change', { detail: next }));
  });

  return bodyEl;
}

export function renderFocusShell(opts: {
  root: HTMLElement;
  progressPct: number;
  accentVar: string;
  wide?: boolean;
  backHref?: string;
  labelRight?: string;
}): { body: HTMLElement; setProgress: (pct: number, labelRight?: string) => void } {
  let backHref = opts.backHref ?? '#/';
  try {
    if (backHref === '#/' && sessionStorage.getItem('yubao-return-world') === '1') {
      backHref = '#/world';
    }
  } catch {
    // Bỏ qua khi sessionStorage bị chặn
  }
  opts.root.innerHTML = `
    <div class="focus-shell ${opts.wide ? 'is-wide' : ''}">
      <div class="focus-topbar">
        <a href="${backHref}" class="btn btn-sm btn-soft" aria-label="Thoát bài học">${iconSvg('close', 18)}</a>
        <div class="progress-track" role="progressbar" aria-label="Tiến độ bài học" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(opts.progressPct)}">
          <div class="progress-fill" data-focus-fill style="--p:${opts.progressPct / 100};background:${opts.accentVar};"></div>
        </div>
        <span data-focus-label style="font-size:14px;font-weight:700;color:var(--ink-muted);min-width:56px;text-align:right;">
          ${escapeHtml(opts.labelRight ?? `${Math.round(opts.progressPct)}%`)}
        </span>
      </div>
      <div class="focus-body" data-focus-body></div>
    </div>
  `;

  const fill = opts.root.querySelector('[data-focus-fill]') as HTMLElement;
  const label = opts.root.querySelector('[data-focus-label]') as HTMLElement;
  const track = opts.root.querySelector('.progress-track') as HTMLElement;
  const body = opts.root.querySelector('[data-focus-body]') as HTMLElement;

  return {
    body,
    setProgress(pct: number, labelRight?: string) {
      const clamped = Math.max(0, Math.min(100, Math.round(pct)));
      fill.style.setProperty('--p', String(clamped / 100));
      track.setAttribute('aria-valuenow', String(clamped));
      label.textContent = labelRight ?? `${clamped}%`;
    },
  };
}
