import type { ProgressRecord, SettingsRecord } from '../services/db';
import { getJadeCoins } from '../services/shopApi';
import { getCoins, getTodayXp, saveSettings } from '../services/srsEngine';
import { computeVipProgress, renderVipBadgeHtml } from '../services/vip';
import { escapeHtml } from '../utils/html';
import { applyThemeToDocument, getSavedTheme } from '../utils/settingsDom';
import { jadeIconSvg } from './CurrencyIcons';
import { iconSvg, type IconName } from './Icons';
import { openLegalModal, type LegalDocKind } from './LegalModal';

export type NavTab = 'map' | 'town' | 'practice' | 'pass' | 'speak' | 'listen' | 'write' | 'review' | 'shop' | 'profile';

const SIDEBAR_ITEMS: { id: NavTab; label: string; mobileLabel: string; href: string; icon: IconName }[] = [
  { id: 'map', label: 'Bản đồ học', mobileLabel: 'Bản đồ', href: '#/', icon: 'map' },
  { id: 'town', label: 'Phố Yubao 2D', mobileLabel: 'Phố 2D', href: '#/town', icon: 'sparkle' },
  { id: 'practice', label: 'Luyện tập & Sổ từ', mobileLabel: 'Luyện tập', href: '#/practice', icon: 'target' },
  { id: 'review', label: 'Ôn tập', mobileLabel: 'Ôn tập', href: '#/review', icon: 'review' },
  { id: 'shop', label: 'Tiệm của Bao', mobileLabel: 'Tiệm Bao', href: '#/shop', icon: 'shop' },
  { id: 'pass', label: 'Sổ Mùa', mobileLabel: 'Sổ Mùa', href: '#/pass', icon: 'crown' },
  { id: 'profile', label: 'Hồ sơ', mobileLabel: 'Hồ sơ', href: '#/profile', icon: 'profile' },
];

const MOBILE_ITEMS: NavTab[] = ['map', 'practice', 'review', 'shop', 'profile'];

function isNavItemActive(itemId: NavTab, activeTab: NavTab): boolean {
  if (itemId === activeTab) return true;
  if (itemId === 'practice' && (activeTab === 'speak' || activeTab === 'listen' || activeTab === 'write')) {
    return true;
  }
  return false;
}

export function renderAppShell(opts: {
  root: HTMLElement;
  activeTab: NavTab;
  title: string;
  progress: ProgressRecord;
  settings: SettingsRecord;
  todayXp?: number;
}): HTMLElement {
  const goalXp = opts.settings.dailyGoalMinutes * 4;
  const todayXp = opts.todayXp ?? getTodayXp(opts.progress);
  const pct = Math.min(100, Math.round((todayXp / Math.max(1, goalXp)) * 100));
  const remainXp = Math.max(0, goalXp - todayXp);
  const coins = getCoins(opts.progress);
  const jade = getJadeCoins(opts.progress);
  const vip = computeVipProgress(opts.progress.vipExp ?? 0, jade);
  const currentTheme = opts.settings.theme ?? getSavedTheme();
  const base = import.meta.env.BASE_URL;

  opts.root.innerHTML = `
    <div class="app-shell">
      <aside class="sidebar yb-sidebar" aria-label="Điều hướng chính">
        <div class="yb-sidebar-top">
          <a href="#/" class="sidebar-brand">
            <span class="yb-brand-tile">
              <img src="${base}bao/bao-clay.webp" alt="Yubao" width="42" height="42" />
            </span>
            <div>
              <span class="sidebar-brand-name">Yubao</span>
              <div class="yb-brand-sub">34 ngày cùng Bao</div>
            </div>
          </a>

          <nav class="yb-nav-list" aria-label="Danh mục chính">
            ${SIDEBAR_ITEMS.map((item) => {
              const active = isNavItemActive(item.id, opts.activeTab);
              return `
                <a href="${item.href}" class="nav-item ${active ? 'is-active' : ''}">
                  ${iconSvg(item.icon, 20, active)}
                  <span>${escapeHtml(item.label)}</span>
                </a>`;
            }).join('')}
          </nav>
        </div>

        <div class="yb-sidebar-foot">
          <a href="#/profile" class="yb-goal-card" title="Xem chi tiết mục tiêu ngày">
            <div class="yb-goal-row">
              <span>Mục tiêu hôm nay</span>
              <strong class="yb-goal-pct">${pct}%</strong>
            </div>
            <div class="yb-goal-track">
              <div class="yb-goal-fill" style="width:${pct}%;"></div>
            </div>
            <div class="yb-goal-sub">${remainXp > 0 ? `Còn ${remainXp} XP · ${opts.settings.dailyGoalMinutes} phút/ngày` : 'Đã đạt mục tiêu hôm nay!'}</div>
          </a>

          <div class="yb-sidebar-legal">
            <div class="yb-sidebar-legal-links">
              <button type="button" data-footer-legal="privacy">Bảo mật</button>
              <button type="button" data-footer-legal="terms">Điều khoản</button>
              <button type="button" data-footer-legal="refund">Hoàn tiền</button>
            </div>
            <span>© 2026 Yubao</span>
          </div>
        </div>
      </aside>

      <main class="main-area">
        <div class="main-inner">
          <header class="topbar yb-topbar">
            <h1 class="topbar-title">${escapeHtml(opts.title)}</h1>
            <div class="topbar-chips yb-topbar-pills">
              <span class="yb-stat-pill" title="Chuỗi ngày học liên tiếp">
                <span class="yb-stat-ic is-flame">${iconSvg('flame', 16)}</span>
                <span>${escapeHtml(opts.progress.streak)} ngày</span>
              </span>
              <a href="#/shop" class="yb-stat-pill is-link" title="Xu Tre dùng để mua trang phục & phụ kiện cho Bao">
                <span class="yb-stat-ic is-coin">${iconSvg('coin', 16)}</span>
                <span>${coins.toLocaleString('en-US')}</span>
              </a>
              <a href="#/pass" class="yb-stat-pill is-link" title="Ngọc Tre & Sổ Mùa">
                ${jadeIconSvg(16)}
                <span>${jade.toLocaleString('en-US')}</span>
              </a>
              ${
                vip.level > 0
                  ? `<a href="#/pass" style="text-decoration:none;" title="Đặc quyền VIP ${vip.level} (+${vip.xuBonusPct}% Xu Tre học bài)">${renderVipBadgeHtml(vip.level, true)}</a>`
                  : ''
              }
              <button type="button" class="yb-icon-btn" data-toggle-theme aria-label="Đổi giao diện Sáng / Tối" title="${currentTheme === 'dark' ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối'}">
                ${iconSvg(currentTheme === 'dark' ? 'sun' : 'moon', 18)}
              </button>
            </div>
          </header>

          <div data-shell-body></div>
        </div>
      </main>

      <nav class="mobile-tabbar" aria-label="Điều hướng di động">
        ${MOBILE_ITEMS.map((id) => SIDEBAR_ITEMS.find((x) => x.id === id)!)
          .map((item) => {
            const active = isNavItemActive(item.id, opts.activeTab);
            return `
              <a href="${item.href}" class="mobile-tab ${active ? 'is-active' : ''}">
                ${iconSvg(item.icon, 20, active)}
                <span>${escapeHtml(item.mobileLabel)}</span>
              </a>`;
          })
          .join('')}
      </nav>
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

  opts.root.querySelectorAll<HTMLElement>('[data-footer-legal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openLegalModal(btn.dataset.footerLegal as LegalDocKind);
    });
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
  opts.root.innerHTML = `
    <div class="focus-shell ${opts.wide ? 'is-wide' : ''}">
      <div class="focus-topbar">
        <a href="${opts.backHref ?? '#/'}" class="btn btn-sm btn-soft" aria-label="Thoát bài học">${iconSvg('close', 18)}</a>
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
