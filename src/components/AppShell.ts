import type { ProgressRecord, SettingsRecord } from '../services/db';
import { getJadeCoins } from '../services/shopApi';
import { resolveWardrobe, SHOP_CATALOG } from '../services/shopCatalog';
import { getCoins, getTodayXp } from '../services/srsEngine';
import { computeVipProgress, renderVipBadgeHtml } from '../services/vip';
import { escapeHtml } from '../utils/html';
import { renderBaoSvg } from './BaoMascot';
import { jadeIconSvg } from './CurrencyIcons';
import { iconSvg, type IconName } from './Icons';
import { openLegalModal, type LegalDocKind } from './LegalModal';

export type NavTab = 'map' | 'pass' | 'speak' | 'listen' | 'write' | 'review' | 'shop' | 'profile';

const SIDEBAR_ITEMS: { id: NavTab; label: string; mobileLabel: string; href: string; icon: IconName }[] = [
  { id: 'map', label: 'Bản đồ học', mobileLabel: 'Bản đồ', href: '#/', icon: 'map' },
  { id: 'pass', label: 'Sổ Mùa & Nạp', mobileLabel: 'Sổ Mùa', href: '#/pass', icon: 'crown' },
  { id: 'shop', label: 'Tiệm của Bao', mobileLabel: 'Tiệm Bao', href: '#/shop', icon: 'shop' },
  { id: 'speak', label: 'Luyện nói', mobileLabel: 'Nói', href: '#/speaking', icon: 'speak' },
  { id: 'listen', label: 'Luyện nghe', mobileLabel: 'Nghe', href: '#/listening/t1-nghe', icon: 'listen' },
  { id: 'write', label: 'Viết chữ', mobileLabel: 'Viết', href: '#/writing/t1-viet', icon: 'write' },
  { id: 'review', label: 'Ôn tập', mobileLabel: 'Ôn tập', href: '#/review', icon: 'review' },
  { id: 'profile', label: 'Hồ sơ', mobileLabel: 'Hồ sơ', href: '#/profile', icon: 'profile' },
];

const MOBILE_ITEMS: NavTab[] = ['map', 'pass', 'shop', 'review', 'profile'];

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
  const coins = getCoins(opts.progress);
  const jade = getJadeCoins(opts.progress);
  const vip = computeVipProgress(opts.progress.vipExp ?? 0, jade);
  const wardrobe = resolveWardrobe(opts.progress);

  opts.root.innerHTML = `
    <div class="app-shell">
      <aside class="sidebar" aria-label="Điều hướng chính">
        <a href="#/" class="sidebar-brand">
          ${renderBaoSvg({ mood: 'happy', size: 50, wardrobe })}
          <div>
            <span class="sidebar-brand-name">Yubao</span>
            <div style="font-size:11px;font-weight:700;color:var(--ink-muted);margin-top:-3px;">Học tiếng Trung vui!</div>
          </div>
        </a>

        <a href="#/shop" class="sidebar-coin-banner" title="Vào tiệm sắm đồ cho Bao">
          <span style="font-size:18px;">🎋</span>
          <div style="flex:1;line-height:1.2;">
            <div style="font-size:14px;font-weight:800;color:var(--ink);">${coins} Xu Tre</div>
            <div style="font-size:11px;color:var(--ink-muted);font-weight:700;">Sắm đồ cho Bao →</div>
          </div>
        </a>

        ${SIDEBAR_ITEMS.map(
          (item) => `
          <a href="${item.href}" class="nav-item ${opts.activeTab === item.id ? 'is-active' : ''}">
            ${iconSvg(item.icon, 20, opts.activeTab === item.id)}
            <span>${escapeHtml(item.label)}</span>
          </a>`
        ).join('')}
      </aside>

      <main class="main-area">
        <div class="main-inner">
          <header class="topbar">
            <h1 class="topbar-title">${escapeHtml(opts.title)}</h1>
            <div class="topbar-chips">
              <a href="#/shop" class="chip coin-chip" title="Xu Tre dùng để mua trang phục & phụ kiện cho Bao" style="text-decoration:none;">
                🎋 ${coins} Xu
              </a>
              <a href="#/pass" class="chip jade-chip" title="Ngọc Tre & Sổ Mùa" style="text-decoration:none;">
                ${jadeIconSvg(16)} ${jade} Ngọc
              </a>
              ${
                vip.level > 0
                  ? `<a href="#/pass" style="text-decoration:none;" title="Đặc quyền VIP ${vip.level} (+${vip.xuBonusPct}% Xu Tre học bài)">${renderVipBadgeHtml(vip.level, true)}</a>`
                  : ''
              }
              <span class="chip" title="Chuỗi ngày học liên tiếp" style="background:var(--write-soft);border-color:var(--write);">
                ${iconSvg('flame', 16)} ${escapeHtml(opts.progress.streak)} ngày
              </span>
              <span class="chip hide-xs" title="Điểm kinh nghiệm tích lũy" style="background:var(--review-soft);border-color:var(--review);">
                ${iconSvg('star', 16)} ${escapeHtml(opts.progress.xp)} XP
              </span>
              <a href="#/profile" class="chip hide-xs" title="Mục tiêu ngày" style="text-decoration:none;background:var(--read-soft);border-color:var(--read);">
                ${iconSvg('target', 16)} ${pct}% mục tiêu
              </a>
              <a href="#/profile" class="chip" data-open-settings title="Mở cài đặt" style="text-decoration:none;background:var(--listen-soft);border-color:var(--listen);">
                ${iconSvg('settings', 16)} Cài đặt
              </a>
            </div>
          </header>
          <nav class="mobile-skills-bar" aria-label="Kỹ năng luyện nhanh">
            <a href="#/speaking" class="chip ${opts.activeTab === 'speak' ? 'is-active' : ''}" style="text-decoration:none;">🗣️ Luyện nói</a>
            <a href="#/listening/t1-nghe" class="chip ${opts.activeTab === 'listen' ? 'is-active' : ''}" style="text-decoration:none;">🎧 Luyện nghe</a>
            <a href="#/writing/t1-viet" class="chip ${opts.activeTab === 'write' ? 'is-active' : ''}" style="text-decoration:none;">✍️ Viết chữ</a>
          </nav>
          <div data-shell-body></div>
          <footer class="clay-card" style="margin-top:26px;padding:20px;">
            <div style="display:flex;gap:14px;align-items:flex-start;flex-wrap:wrap;">
              <img src="bao/bao-clay.webp" alt="Bao" style="width:58px;height:58px;object-fit:contain;flex:none;" />
              <div style="flex:1;min-width:230px;">
                <div style="font-weight:800;font-size:16px;">Yubao — Học tiếng Trung vui cùng Bao 🐼</div>
                <p style="margin:5px 0 10px;font-size:13.5px;color:var(--ink-muted);line-height:1.6;">Trang web học tiếng Trung giao tiếp & đọc hiểu cho người Việt: theo Bao đi hết hành trình 34 ngày vòng quanh Trung Quốc, học đủ nghe — nói — đọc — viết, ôn tập thông minh theo trí nhớ và kiếm Xu Tre sắm đồ cho Bao.</p>
                <div style="display:flex;gap:6px;flex-wrap:wrap;font-size:12px;font-weight:700;">
                  <span style="padding:4px 10px;border-radius:999px;background:var(--read-soft);border:1.5px solid var(--read);">🗺️ 34 ngày · 34 địa điểm</span>
                  <span style="padding:4px 10px;border-radius:999px;background:var(--comm-soft);border:1.5px solid var(--comm);">📚 4 kỹ năng</span>
                  <span style="padding:4px 10px;border-radius:999px;background:var(--review-soft);border:1.5px solid var(--review);">🎋 Tiệm ${SHOP_CATALOG.filter((i) => !i.hidden).length} món đồ 3D</span>
                  <span style="padding:4px 10px;border-radius:999px;background:var(--listen-soft);border:1.5px solid var(--listen);">☁️ Đồng bộ theo tài khoản</span>
                </div>
              </div>
            </div>
            <div style="border-top:1.5px dashed var(--border);margin-top:14px;padding-top:12px;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:13px;color:var(--ink-muted);align-items:center;">
              <span>📧 Liên hệ: <a href="mailto:nihao@yubao.online" style="color:var(--comm-ink);font-weight:700;">nihao@yubao.online</a> · 🌐 <a href="https://yubao.online" style="color:var(--comm-ink);font-weight:700;">yubao.online</a></span>
              <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
                <button type="button" data-footer-legal="privacy" style="background:none;border:none;padding:0;font:inherit;color:var(--comm-ink);font-weight:700;cursor:pointer;">Bảo mật</button>
                <button type="button" data-footer-legal="terms" style="background:none;border:none;padding:0;font:inherit;color:var(--comm-ink);font-weight:700;cursor:pointer;">Điều khoản</button>
                <button type="button" data-footer-legal="refund" style="background:none;border:none;padding:0;font:inherit;color:var(--comm-ink);font-weight:700;cursor:pointer;">Hoàn tiền</button>
                <span>© 2026 Yubao</span>
              </div>
            </div>
          </footer>
        </div>
      </main>

      <nav class="mobile-tabbar" aria-label="Điều hướng di động">
        ${MOBILE_ITEMS.map((id) => SIDEBAR_ITEMS.find((x) => x.id === id)!)
          .map(
            (item) => `
          <a href="${item.href}" class="mobile-tab ${opts.activeTab === item.id ? 'is-active' : ''}">
            ${iconSvg(item.icon, 20, opts.activeTab === item.id)}
            <span>${escapeHtml(item.mobileLabel)}</span>
          </a>`
          )
          .join('')}
      </nav>
    </div>
  `;

  const bodyEl = opts.root.querySelector('[data-shell-body]') as HTMLElement;
  opts.root.querySelector('[data-open-settings]')?.addEventListener('click', (e) => {
    try {
      sessionStorage.setItem('baobao-open-settings', '1');
    } catch {
      // sessionStorage bị chặn thì vẫn còn sự kiện bên dưới
    }
    if (window.location.hash === '#/profile') {
      e.preventDefault();
      window.dispatchEvent(new Event('baobao-open-settings'));
    }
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
