import { renderAppShell } from '../components/AppShell';
import { achievementBadgeHtml, tierChipHtml } from '../components/AchievementBadge';
import { iconSvg } from '../components/Icons';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_GROUPS,
  TIER_LABELS,
  TIER_REWARDS,
  achievementView,
  buildAchievementStats,
  formatCount,
  getCurriculaSync,
  totalAchievementRewards,
  type AchievementDef,
  type AchievementTier,
} from '../services/achievements';
import { isGuest } from '../services/cloudSync';
import type { ProgressRecord } from '../services/db';
import { checkAchievements, ensureSettings, setShowcaseBadges } from '../services/srsEngine';
import { escapeHtml } from '../utils/html';

/**
 * Màn THÀNH TỰU (V3) — mở từ Hồ sơ (#/achievements):
 * lưới 109 huy hiệu trộn 11 nhóm: đã mở hiện màu + phát sáng theo tầng,
 * chưa mở hiện XÁM ĐẤT NẶN + ổ khoá + điều kiện/tiến độ dưới tên (đặc tả
 * khoá V3). Bấm vào xem popup: đã mở có nút Ghim; chưa mở thì nút ghim
 * xám đứt nét "Đạt thành tựu để ghim" (không bấm được) + thưởng ghi
 * "nhận khi mở khoá".
 */
export async function renderAchievementsScreen(root: HTMLElement): Promise<() => void> {
  let progress: ProgressRecord = await checkAchievements();
  const settings = await ensureSettings();
  const body = renderAppShell({
    root,
    activeTab: 'profile',
    title: 'Thành tựu',
    progress,
    settings,
  });

  let tierFilter: 0 | AchievementTier = 0;
  let modalEl: HTMLElement | null = null;

  const closeModal = () => {
    if (modalEl) {
      modalEl.remove();
      modalEl = null;
    }
  };

  const unlockedSet = () => new Set(progress.unlockedAchievements ?? []);

  const openDetail = (def: AchievementDef) => {
    closeModal();
    const unlocked = unlockedSet();
    const stats = buildAchievementStats(progress, getCurriculaSync(), unlocked.size);
    const view = achievementView(def, stats, unlocked);
    const isUnlocked = view.state === 'unlocked';
    const reward = TIER_REWARDS[def.tier];
    const pinned = (progress.showcaseBadges ?? []).includes(def.id);
    const showcaseFull = (progress.showcaseBadges ?? []).length >= 3;
    const groupLabel = ACHIEVEMENT_GROUPS.find((g) => g.id === def.group)?.label ?? '';

    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="clay-card modal-sheet ach-detail" role="dialog" aria-modal="true" aria-label="Thành tựu ${escapeHtml(def.name)}">
        <button type="button" class="ach-detail-close" data-close aria-label="Đóng">${iconSvg('close', 18)}</button>
        <div class="ach-detail-badge">${achievementBadgeHtml(def, { unlocked: isUnlocked, size: 118 })}</div>
        <h2 class="ach-detail-name${isUnlocked ? '' : ' is-locked-name'}">${escapeHtml(def.name)}</h2>
        <div class="ach-detail-meta">${tierChipHtml(def, isUnlocked)}<span>${escapeHtml(TIER_LABELS[def.tier])}</span><span>·</span><span>${escapeHtml(groupLabel)}</span></div>
        ${
          isUnlocked
            ? `<div class="ach-detail-state is-open">✓ ĐÃ MỞ KHOÁ</div>
               <p class="ach-detail-cond">${escapeHtml(def.condition)}</p>
               <div class="ach-detail-reward">Đã nhận: +${reward.xp} XP · +${reward.coins} Xu Tre 🎋</div>`
            : `<div class="ach-detail-state is-locked">${view.state === 'in-progress' ? 'ĐANG DỞ' : 'CHƯA MỞ'}</div>
               <p class="ach-detail-cond">${escapeHtml(def.condition)}</p>
               ${
                 view.state === 'in-progress'
                   ? `<div class="progress-track ach-detail-track"><div class="progress-fill" style="width:${Math.round(view.ratio * 100)}%;"></div></div>
                      <div class="ach-detail-progress">${formatCount(view.current)}/${formatCount(def.threshold)}${def.unit ? ` ${escapeHtml(def.unit)}` : ''}</div>`
                   : ''
               }
               <div class="ach-detail-reward is-locked-reward">+${reward.xp} XP · +${reward.coins} Xu Tre — nhận khi mở khoá</div>`
        }
        <div class="ach-detail-actions">
          ${
            isUnlocked
              ? pinned
                ? `<button type="button" class="btn btn-soft" data-unpin>Bỏ ghim</button>`
                : showcaseFull
                  ? `<button type="button" class="btn btn-comm" disabled title="Đã đủ 3 ô trưng bày">Đã đủ 3 ô ghim</button>`
                  : `<button type="button" class="btn btn-comm" data-pin>📌 Ghim lên hồ sơ</button>`
              : `<button type="button" class="ach-pin-locked" disabled>🔒 Đạt thành tựu để ghim</button>`
          }
          <button type="button" class="btn btn-soft" data-close>Đóng</button>
        </div>
      </div>`;
    document.body.appendChild(backdrop);
    modalEl = backdrop;
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal();
    });
    backdrop.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closeModal));
    backdrop.querySelector('[data-pin]')?.addEventListener('click', async () => {
      progress = await setShowcaseBadges([...(progress.showcaseBadges ?? []), def.id]);
      closeModal();
      paint();
    });
    backdrop.querySelector('[data-unpin]')?.addEventListener('click', async () => {
      progress = await setShowcaseBadges((progress.showcaseBadges ?? []).filter((id) => id !== def.id));
      closeModal();
      paint();
    });
  };

  const paint = () => {
    const unlocked = unlockedSet();
    const stats = buildAchievementStats(progress, getCurriculaSync(), unlocked.size);
    const rewards = totalAchievementRewards(unlocked);
    const total = ACHIEVEMENTS.length;
    const pct = Math.round((unlocked.size / total) * 100);

    const tierChips = ([0, 1, 2, 3, 4, 5] as const)
      .map((t) => {
        if (t === 0) {
          return `<button type="button" class="ach-filter-chip${tierFilter === 0 ? ' is-active' : ''}" data-tier-filter="0">Tất cả · ${unlocked.size}/${total}</button>`;
        }
        const inTier = ACHIEVEMENTS.filter((a) => a.tier === t);
        const opened = inTier.filter((a) => unlocked.has(a.id)).length;
        return `<button type="button" class="ach-filter-chip${tierFilter === t ? ' is-active' : ''}" data-tier-filter="${t}">T${t} · ${opened}/${inTier.length}</button>`;
      })
      .join('');

    // Banner mục tiêu tối thượng: huy hiệu T5 chưa mở có tiến độ cao nhất.
    const lockedT5 = ACHIEVEMENTS.filter((a) => a.tier === 5 && !unlocked.has(a.id))
      .map((a) => ({ def: a, view: achievementView(a, stats, unlocked) }))
      .sort((x, y) => y.view.ratio - x.view.ratio);
    const target = lockedT5[0];
    const targetHtml = target
      ? `<button type="button" class="ach-target" data-ach-cell="${target.def.id}">
           <span class="ach-target-badge">${achievementBadgeHtml(target.def, { unlocked: false, size: 64 })}</span>
           <span class="ach-target-text">
             <strong>🎯 Mục tiêu tối thượng · T5</strong>
             <span>${escapeHtml(target.def.name)} — ${escapeHtml(target.def.condition)}</span>
             <span class="ach-target-progress">${target.view.state === 'in-progress' ? `Đã đi ${formatCount(target.view.current)}/${formatCount(target.def.threshold)}${target.def.unit ? ` ${escapeHtml(target.def.unit)}` : ''}` : 'Chưa bắt đầu'}</span>
           </span>
           <span class="ach-target-arrow">›</span>
         </button>`
      : `<div class="ach-target is-done"><strong>👑 Bao đã mở hết huy hiệu Huyền thoại T5!</strong></div>`;

    const groupsHtml = ACHIEVEMENT_GROUPS.map((group) => {
      const defs = ACHIEVEMENTS.filter((a) => a.group === group.id && (tierFilter === 0 || a.tier === tierFilter));
      if (defs.length === 0) return '';
      const openedInGroup = ACHIEVEMENTS.filter((a) => a.group === group.id && unlocked.has(a.id)).length;
      const totalInGroup = ACHIEVEMENTS.filter((a) => a.group === group.id).length;
      const cells = defs
        .map((def) => {
          const view = achievementView(def, stats, unlocked);
          const isUnlocked = view.state === 'unlocked';
          return `
            <button type="button" class="ach-cell${isUnlocked ? ' is-unlocked' : ' is-locked-cell'}" data-ach-cell="${def.id}">
              ${achievementBadgeHtml(def, { unlocked: isUnlocked, size: 68 })}
              <span class="ach-cell-name${isUnlocked ? '' : ' is-locked-name'}">${escapeHtml(def.name)}</span>
              ${tierChipHtml(def, isUnlocked)}
              <span class="ach-cell-state">${view.state === 'unlocked' ? '✓ Đã mở khoá' : escapeHtml(view.label)}</span>
              ${view.state === 'in-progress' ? `<span class="progress-track ach-cell-track"><span class="progress-fill" style="width:${Math.round(view.ratio * 100)}%;"></span></span>` : ''}
            </button>`;
        })
        .join('');
      return `
        <section class="ach-group">
          <h3 class="ach-group-title">${iconSvg(group.icon, 18)} ${escapeHtml(group.label)} <span class="ach-group-count">${openedInGroup}/${totalInGroup} đã mở</span></h3>
          <div class="ach-grid">${cells}</div>
        </section>`;
    }).join('');

    body.innerHTML = `
      <div class="ach-screen">
        <a href="#/profile" class="ach-back">‹ Hồ sơ</a>
        <header class="clay-card ach-summary">
          <div class="ach-summary-main">
            <div class="ach-summary-count">🏆 ${unlocked.size}<span>/${total} huy hiệu</span></div>
            <div class="progress-track ach-summary-track"><div class="progress-fill" style="width:${pct}%;"></div></div>
            <div class="ach-summary-sub">Đã nhận từ thành tựu: +${formatCount(rewards.xp)} XP · +${formatCount(rewards.coins)} Xu Tre 🎋</div>
            ${isGuest() ? '<div class="ach-summary-sub">🔐 Đăng nhập để mở khoá và nhận thưởng thành tựu nhé!</div>' : ''}
          </div>
        </header>
        <div class="ach-filters">${tierChips}</div>
        ${targetHtml}
        ${groupsHtml || '<p class="ach-empty">Không có huy hiệu nào ở tầng này.</p>'}
      </div>`;

    body.querySelectorAll<HTMLElement>('[data-tier-filter]').forEach((b) => {
      b.addEventListener('click', () => {
        tierFilter = Number(b.dataset.tierFilter) as 0 | AchievementTier;
        paint();
      });
    });
    body.querySelectorAll<HTMLElement>('[data-ach-cell]').forEach((b) => {
      b.addEventListener('click', () => {
        const def = ACHIEVEMENTS.find((a) => a.id === b.dataset.achCell);
        if (def) openDetail(def);
      });
    });
  };

  paint();

  // Toast bấm vào sẽ mang theo huy hiệu cần xem: mở thẳng popup của nó.
  try {
    const focusId = sessionStorage.getItem('yubao-ach-focus');
    if (focusId) {
      sessionStorage.removeItem('yubao-ach-focus');
      const def = ACHIEVEMENTS.find((a) => a.id === focusId);
      if (def) openDetail(def);
    }
  } catch {
    /* bỏ qua */
  }

  return () => {
    closeModal();
  };
}
