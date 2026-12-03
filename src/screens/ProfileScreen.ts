import confetti from 'canvas-confetti';
import { renderAppShell } from '../components/AppShell';
import {
  createBao3DStage,
  loadSavedChromas,
  type Bao3DStageHandle,
} from '../components/Bao3DStage';
import { renderBaoSvg } from '../components/BaoMascot';
import { achievementBadgeHtml } from '../components/AchievementBadge';
import { iconSvg } from '../components/Icons';
import { openLegalModal, type LegalDocKind } from '../components/LegalModal';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_BY_ID,
  achievementView,
  arrangeShowcase,
  buildAchievementStats,
  getCurriculaSync,
} from '../services/achievements';
import { audioService } from '../services/audioPlayer';
import type { ProgressRecord } from '../services/db';
import { exportBackupJson, importBackupJson } from '../services/progressBackup';
import {
  getOwnedItemIds,
  getUnlockedPoses,
  resolveEquippedPose,
  resolveWardrobe,
  SHOP_CATALOG,
} from '../services/shopCatalog';
import { getJadeCoins } from '../services/shopApi';
import { computeVipProgress, renderVipProfileCrestHtml } from '../services/vip';
import {
  checkAchievements,
  ensureProgress,
  ensureSettings,
  getCoins,
  markMilestoneCelebrated,
  noteFriendCount,
  NAME_CHANGE_COST,
  planNameChange,
  redeemGiftCode,
  renameLearner,
  saveSettings,
  setShowcaseBadges,
  todayIsoDate,
  useStreakFreeze,
} from '../services/srsEngine';
import { escapeHtml } from '../utils/html';
import {
  deleteCurrentAccount,
  getSyncState,
  onSyncState,
  refreshEmailVerified,
  registerWithEmail,
  resendVerificationEmail,
  resetPasswordWithEmail,
  retryCloudInit,
  signInWithEmail,
  signInWithGoogle,
  signOutUser,
  syncNow,
  type CloudUser,
  type SyncState,
} from '../services/cloudSync';
import {
  acceptFriendRequest,
  declineFriendRequest,
  findByFriendId,
  formatFriendId,
  listFriends,
  listIncomingRequests,
  listOutgoingRequests,
  publishMyProfile,
  refreshMyPublicProfile,
  removeFriend,
  sendFriendRequest,
  type FriendEntry,
  type FriendRequest,
  type PublicProfile,
} from '../services/friends';
import { isTurnstileConfigured } from '../services/firebaseConfig';
import {
  mountTurnstile,
  verifyTurnstileToken,
  type TurnstileHandle,
} from '../services/turnstile';
import { openOtpGate } from '../components/OtpGate';
import { getOtpVerifiedFlag, shouldShowLinkVerifyWarning } from '../services/otp';
import { applySettingsToDocument, applyThemeToDocument, getSavedTheme } from '../utils/settingsDom';

export { applySettingsToDocument };

export async function renderProfileScreen(root: HTMLElement): Promise<() => void> {
  // Mở Hồ sơ cũng là điểm ngắt tự nhiên: nạp meta 3 tầng + đánh giá lại
  // thành tựu để showcase/số huy hiệu luôn mới nhất.
  let progress = await checkAchievements();
  let settings = await ensureSettings();
  let modalEl: HTMLElement | null = null;
  let cloudUnsub: (() => void) | null = null;
  let verifyPrompted = false;
  let friendsUnsub: (() => void) | null = null;
  let friendsData: {
    uid: string;
    friendId: string;
    friends: FriendEntry[];
    incoming: FriendRequest[];
    outgoing: FriendRequest[];
  } | null = null;
  let friendsFound: PublicProfile | null = null;
  let friendsMsg = '';
  let keyHandler: ((e: KeyboardEvent) => void) | null = null;
  let profileStage3d: Bao3DStageHandle | null = null;
  let friendModalStage3d: Bao3DStageHandle | null = null;
  let activeProfileTab: 'overview' | 'friends' | 'settings' = 'overview';

  const setKey = (fn: ((e: KeyboardEvent) => void) | null) => {
    if (keyHandler) document.removeEventListener('keydown', keyHandler);
    keyHandler = fn;
    if (fn) document.addEventListener('keydown', fn);
  };

  const closeModal = () => {
    friendModalStage3d?.dispose();
    friendModalStage3d = null;
    modalEl?.remove();
    modalEl = null;
    setKey(null);
  };

  // ---------- Bộ chọn huy hiệu trưng bày (showcase) ----------
  // Ghim tối đa 3 huy hiệu ĐÃ MỞ. Huy hiệu khoá: chạm vào chỉ xem điều
  // kiện (không ghim được) — đúng đặc tả V3.
  const openShowcasePicker = () => {
    closeModal();
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    document.body.appendChild(backdrop);
    modalEl = backdrop;

    const paintPicker = (detailId?: string) => {
      if (!backdrop.isConnected) return;
      const unlocked = new Set(progress.unlockedAchievements ?? []);
      const pinned = progress.showcaseBadges ?? [];

      if (detailId) {
        const def = ACHIEVEMENT_BY_ID.get(detailId);
        if (!def) return;
        const stats = buildAchievementStats(progress, getCurriculaSync(), unlocked.size);
        const view = achievementView(def, stats, unlocked);
        const reward = { 1: '+10 XP · +10 Xu Tre', 2: '+25 XP · +30 Xu Tre', 3: '+50 XP · +80 Xu Tre', 4: '+150 XP · +250 Xu Tre', 5: '+500 XP · +1.000 Xu Tre' }[def.tier];
        backdrop.innerHTML = `
          <div class="clay-card modal-sheet ach-picker" role="dialog" aria-modal="true" aria-label="Điều kiện huy hiệu ${escapeHtml(def.name)}">
            <button type="button" class="btn btn-sm btn-soft" data-picker-back>‹ Quay lại</button>
            <div style="text-align:center;margin-top:10px;">
              ${achievementBadgeHtml(def, { unlocked: false, size: 96 })}
              <h2 style="margin:8px 0 4px;font-size:19px;color:#A08B7D;">${escapeHtml(def.name)}</h2>
              <p style="margin:0 0 6px;font-size:13.5px;color:var(--ink-muted);">${escapeHtml(def.condition)}</p>
              ${view.state === 'in-progress' ? `<div class="progress-track" style="max-width:280px;margin:8px auto;"><div class="progress-fill" style="width:${Math.round(view.ratio * 100)}%;"></div></div><div style="font-size:13px;font-weight:700;">Đang dở · ${view.current}/${def.threshold}${def.unit ? ` ${escapeHtml(def.unit)}` : ''}</div>` : ''}
              <div style="font-size:13px;font-weight:700;color:var(--ink-muted);margin:10px 0;">${reward} — nhận khi mở khoá</div>
              <button type="button" class="ach-pin-locked" disabled>🔒 Đạt thành tựu để ghim</button>
            </div>
          </div>`;
        backdrop.querySelector('[data-picker-back]')?.addEventListener('click', () => paintPicker());
        return;
      }

      backdrop.innerHTML = `
        <div class="clay-card modal-sheet ach-picker" role="dialog" aria-modal="true" aria-label="Chọn huy hiệu trưng bày">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
            <h2 style="margin:0;font-size:19px;">Chọn huy hiệu trưng bày</h2>
            <span class="chip">${pinned.length}/3 ô</span>
            <button type="button" class="btn btn-sm btn-soft" data-picker-close aria-label="Đóng">✕</button>
          </div>
          <p style="margin:8px 0 4px;font-size:13px;color:var(--ink-muted);">Chạm huy hiệu đã mở để ghim/bỏ ghim. Huy hiệu đang khoá chỉ xem được điều kiện.</p>
          <div data-picker-msg style="min-height:18px;font-size:13px;font-weight:700;color:var(--comm-lip);"></div>
          <div class="ach-picker-grid">
            ${ACHIEVEMENTS.map((def) => {
              const isU = unlocked.has(def.id);
              const isP = pinned.includes(def.id);
              return `<button type="button" class="ach-picker-cell${isU ? '' : ' is-locked-cell'}" data-picker-cell="${def.id}">
                ${achievementBadgeHtml(def, { unlocked: isU, size: 50 })}
                <span class="ach-picker-name">${escapeHtml(def.name)}</span>
                ${isP ? '<span class="ach-picker-check">✓ Đang ghim</span>' : `<span class="ach-picker-tier">T${def.tier}</span>`}
              </button>`;
            }).join('')}
          </div>
        </div>`;
      backdrop.querySelector('[data-picker-close]')?.addEventListener('click', closeModal);
      backdrop.querySelectorAll<HTMLElement>('[data-picker-cell]').forEach((b) => {
        b.addEventListener('click', async () => {
          const id = b.dataset.pickerCell!;
          if (!unlocked.has(id)) {
            paintPicker(id);
            return;
          }
          const cur = progress.showcaseBadges ?? [];
          if (cur.includes(id)) {
            progress = await setShowcaseBadges(cur.filter((x) => x !== id));
          } else if (cur.length >= 3) {
            const msg = backdrop.querySelector('[data-picker-msg]');
            if (msg) msg.textContent = 'Đã đủ 3 ô — bỏ ghim một huy hiệu trước nhé.';
            return;
          } else {
            progress = await setShowcaseBadges([...cur, id]);
          }
          audioService.playSfx('pop');
          paintPicker();
          render();
        });
      });
    };

    paintPicker();
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal();
    });
    setKey((ev) => {
      if (ev.key === 'Escape') closeModal();
    });
  };


  const render = () => {
    if (profileStage3d && profileStage3d.element.parentNode) {
      profileStage3d.element.remove();
    }
    const body = renderAppShell({
      root,
      activeTab: 'profile',
      title: 'Hồ sơ & Streak',
      progress,
      settings,
    });

    const levelNum = Math.floor(progress.xp / 100) + 1;
    const levelPct = progress.xp % 100;
    const activeSet = new Set(progress.activeDates);
    const frozenSet = new Set(progress.frozenDates ?? []);
    const now = new Date();
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    const calendarCells = Array.from({ length: daysInMonth }, (_, i) => {
      const day = i + 1;
      const iso = `${ym}-${String(day).padStart(2, '0')}`;
      const active = activeSet.has(iso);
      const frozen = !active && frozenSet.has(iso);
      const bg = active ? 'var(--write)' : frozen ? 'var(--vocab-soft)' : 'var(--bg)';
      const border = active ? 'var(--write-lip)' : frozen ? 'var(--vocab)' : 'var(--border)';
      return `<span title="${frozen ? 'Đã đóng băng streak' : active ? 'Ngày có học' : ''}" style="width:28px;height:28px;border-radius:9px;display:inline-flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;background:${bg};border:1px solid ${border};">${day}</span>`;
    }).join('');

    const skillMax = Math.max(100, progress.skillXp.giaoTiep, progress.skillXp.doc, progress.skillXp.nghe, progress.skillXp.viet);
    const skills = [
      { label: 'Giao tiếp', xp: progress.skillXp.giaoTiep, color: 'var(--comm)' },
      { label: 'Đọc hiểu', xp: progress.skillXp.doc, color: 'var(--read)' },
      { label: 'Luyện nghe', xp: progress.skillXp.nghe, color: 'var(--listen)' },
      { label: 'Viết chữ', xp: progress.skillXp.viet, color: 'var(--write)' },
    ];

    const wardrobe = resolveWardrobe(progress);
    const coins = getCoins(progress);
    const vipProg = computeVipProgress(progress.vipExp ?? 0, getJadeCoins(progress));
    const ownedCount = getOwnedItemIds(progress).size;
    const activeMilestone = ([100, 30, 7] as const).find(
      (m) => progress.streak >= m && !(progress.celebratedMilestones ?? []).includes(m)
    );

    // Thành tựu V3: showcase ghim dưới tên (T5 tự vào ô giữa + phát sáng).
    const achUnlocked = new Set(progress.unlockedAchievements ?? []);
    const showcaseDisplay = arrangeShowcase(
      (progress.showcaseBadges ?? []).filter((id) => achUnlocked.has(id)),
    );

    const currentTheme = settings.theme ?? getSavedTheme();
    if (profileStage3d && profileStage3d.element.parentNode) {
      profileStage3d.element.remove();
    }

    body.innerHTML = `
      ${
        activeMilestone
          ? `<div class="clay-card milestone-banner" style="padding:18px 22px;margin-bottom:18px;background:var(--review-soft);border:2px solid var(--review);display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;">
               <div style="display:flex;align-items:center;gap:12px;">
                 ${renderBaoSvg({ mood: 'celebrate', size: 70, wardrobe })}
                 <div>
                   <div style="font-size:19px;font-weight:800;">Chúc mừng mốc Streak ${activeMilestone} ngày!</div>
                   <div style="font-size:14px;color:var(--ink-muted);">Thói quen bền bỉ thật đáng nể — tiếp tục giữ lửa cùng Bao nhé!</div>
                 </div>
               </div>
               <button type="button" class="btn btn-sm btn-review" data-dismiss-milestone="${activeMilestone}">Tuyệt vời!</button>
             </div>`
          : ''
      }

      <div class="yb-profile-tabs" role="tablist" aria-label="Mục Hồ sơ">
        <button type="button" role="tab" aria-selected="${activeProfileTab === 'overview'}" class="yb-profile-tab ${activeProfileTab === 'overview' ? 'is-active' : ''}" data-profile-tab="overview">Tổng quan</button>
        <button type="button" role="tab" aria-selected="${activeProfileTab === 'friends'}" class="yb-profile-tab ${activeProfileTab === 'friends' ? 'is-active' : ''}" data-profile-tab="friends">Bạn bè</button>
        <button type="button" role="tab" aria-selected="${activeProfileTab === 'settings'}" class="yb-profile-tab ${activeProfileTab === 'settings' ? 'is-active' : ''}" data-profile-tab="settings">Cài đặt & Dữ liệu</button>
      </div>

      <div class="profile-grid" ${activeProfileTab === 'overview' ? '' : 'hidden'}>
        <!-- 1. Danh tính & Tủ đồ của Bao -->
        <section class="clay-card pf-id" style="padding:20px;min-width:0;">
          <div style="display:flex;align-items:center;gap:14px;margin-bottom:14px;flex-wrap:wrap;">
            ${renderBaoSvg({ mood: 'happy', size: 96, wardrobe })}
            <div style="flex:1;min-width:180px;">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span style="font-size:20px;font-weight:800;">${escapeHtml(settings.learnerName)}</span>
                <button type="button" class="btn btn-sm btn-soft" data-open-rename>Đổi tên · ${NAME_CHANGE_COST} Xu Tre</button>
              </div>
              <div style="margin-top:6px;">
                ${renderVipProfileCrestHtml(vipProg)}
              </div>
              <div style="font-size:14px;font-weight:700;color:var(--ink-muted);margin-top:5px;">Nhà du hành cấp ${levelNum} · 🎋 ${coins} Xu Tre</div>
              <div class="progress-track" style="height:10px;margin-top:6px;">
                <div class="progress-fill" style="--p:${levelPct / 100};background:var(--review);"></div>
              </div>
              <div style="font-size:12px;color:var(--ink-muted);margin-top:3px;">${progress.xp} XP (${levelPct}/100 lên cấp ${levelNum + 1})</div>
            </div>
          </div>
          <div class="pf-showcase">
            <div class="pf-showcase-head">
              <span class="pf-showcase-label">HUY HIỆU TRƯNG BÀY</span>
              <span class="chip" style="background:var(--review-soft);border-color:var(--review);">★ ${achUnlocked.size} thành tựu đã mở</span>
            </div>
            <div class="pf-showcase-slots">
              ${[0, 1, 2]
                .map((i) => {
                  const id = showcaseDisplay[i];
                  const def = id ? ACHIEVEMENT_BY_ID.get(id) : undefined;
                  return def
                    ? `<button type="button" class="pf-showcase-slot" data-open-showcase title="${escapeHtml(def.name)}">${achievementBadgeHtml(def, { unlocked: true, size: 58 })}</button>`
                    : `<button type="button" class="pf-showcase-slot is-empty" data-open-showcase aria-label="Ô trống — chạm để ghim huy hiệu">+</button>`;
                })
                .join('')}
            </div>
            <div class="pf-showcase-actions">
              <button type="button" class="btn btn-sm btn-soft" data-open-showcase>Đổi huy hiệu ›</button>
              <a href="#/achievements" class="btn btn-sm btn-review">🏆 Thành tựu (${achUnlocked.size}/${ACHIEVEMENTS.length})</a>
            </div>
          </div>
          <div style="padding:12px 14px;border-radius:16px;background:var(--read-soft);border:1.5px solid var(--read);margin-bottom:12px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
            <div>
              <div style="font-weight:800;font-size:14px;">🛍️ Tiệm Thời Trang Bao (${ownedCount}/${SHOP_CATALOG.filter((i) => !i.hidden).length} món)</div>
              <div style="font-size:12px;color:var(--ink-muted);">Phối 9 ngăn: Mũ · Áo · Kính · Phụ kiện · Giày · Xe · Nhà · Khung nền · Biểu cảm</div>
            </div>
            <a href="#/shop" class="btn btn-sm btn-comm">Mở Tiệm →</a>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(72px,1fr));gap:8px;margin-bottom:14px;">
            ${[
              { icon: '📚', label: 'Bài đã học', value: String(progress.completedLessons.length) },
              { icon: '🏆', label: 'Chuỗi ngày dài nhất', value: String(progress.bestStreak ?? 0) },
              { icon: '🔁', label: 'Lượt ôn tập', value: String(progress.totalReviews) },
              { icon: '🧊', label: 'Đóng băng còn', value: String(progress.freezesLeft) },
            ].map((t) => `<div style="padding:10px 6px;border-radius:14px;background:var(--bg);border:1.5px solid var(--border);text-align:center;"><div style="font-size:19px;">${t.icon}</div><div style="font-size:17px;font-weight:800;line-height:1.15;">${t.value}</div><div style="font-size:11px;font-weight:700;color:var(--ink-muted);">${t.label}</div></div>`).join('')}
          </div>
          <div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;flex-wrap:wrap;">
              <div style="font-weight:800;font-size:13.5px;color:var(--ink-muted);">🏡 Sân 3D của Bao — nhà, xe, cảnh và trang phục của bạn</div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <a href="#/shop" class="btn btn-sm btn-soft" style="padding:3px 10px;font-size:12px;">🛍️ Phối đồ</a>
                <a href="#/pass" class="btn btn-sm btn-review" style="padding:3px 10px;font-size:12px;">🎟️ Sổ Mùa & Nạp</a>
              </div>
            </div>
            <div data-profile-bao-3d style="width:100%;"></div>
          </div>
        </section>

        <!-- 2. Streak + Đóng băng -->
        <section class="clay-card pf-streak" style="padding:18px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <div>
              <div style="font-size:13px;font-weight:800;color:var(--ink-muted);">STREAK HIỆN TẠI</div>
              <div style="font-size:40px;font-weight:800;line-height:1;color:var(--write-lip);">${progress.streak}</div>
              <div style="font-size:13px;color:var(--ink-muted);">Kỷ lục: ${progress.bestStreak} ngày · Mốc thưởng: 7 / 30 / 100</div>
            </div>
            <button type="button" class="btn btn-sm btn-vocab" data-use-freeze ${progress.freezesLeft <= 0 ? 'disabled' : ''}>
              Đóng băng (${progress.freezesLeft})
            </button>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:8px;">${calendarCells}</div>
          <div style="display:flex;gap:12px;margin-top:8px;font-size:12px;color:var(--ink-muted);">
            <span><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:var(--write);margin-right:4px;"></span>Ngày học</span>
            <span><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:var(--vocab-soft);border:1px solid var(--vocab);margin-right:4px;"></span>Đóng băng</span>
          </div>
        </section>

        <!-- 3. Mục tiêu ngày & Phím tắt laptop -->
        <section class="clay-card pf-goal" style="padding:18px;display:flex;flex-direction:column;gap:12px;">
          <div>
            <h2 style="margin:0 0 8px;font-size:19px;">Mục tiêu hằng ngày</h2>
            <p style="margin:0 0 10px;font-size:14px;color:var(--ink-muted);">Chọn nhịp độ học ngắn mỗi ngày — không phạt khi nghỉ.</p>
            <div style="display:flex;gap:8px;">
              ${([5, 10, 20] as const)
                .map(
                  (m) => `<button type="button" class="btn ${settings.dailyGoalMinutes === m ? 'btn-read' : 'btn-soft'}" data-goal-min="${m}" style="flex:1;">${m} phút</button>`
                )
                .join('')}
            </div>
          </div>
          <div style="padding:12px;border-radius:14px;background:var(--bg);border:1.5px solid var(--border);font-size:13px;">
            <div style="font-weight:800;margin-bottom:6px;">Phím tắt laptop nhanh</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 10px;color:var(--ink-muted);">
              <span><strong>Space</strong>: Phát audio / Lật thẻ / Xem nét</span>
              <span><strong>1–4</strong>: Chọn đáp án / Chấm thẻ</span>
              <span><strong>Enter</strong>: Kiểm tra / Tiếp tục</span>
              <span><strong>← / →</strong>: Tua câu nghe & đọc</span>
              <span><strong>P / S / R</strong>: Pinyin / Chậm / Viết lại</span>
              <span><strong>Esc</strong>: Đóng cửa sổ phụ</span>
            </div>
          </div>
        </section>

        <!-- 4. Thành tựu (109 huy hiệu) -->
        <section class="clay-card pf-ach" style="padding:22px;">
          <h2 style="margin:0 0 12px;font-size:19px;">🏆 Thành tựu</h2>
          <a href="#/achievements" class="ach-profile-entry">
            <span>🏆 <strong>${achUnlocked.size}/${ACHIEVEMENTS.length} huy hiệu</strong> · 11 nhóm · 5 tầng · mở khoá nhận XP + Xu Tre</span>
            <span class="ach-profile-entry-arrow">Mở panel →</span>
          </a>
        </section>

        <!-- 5. 4 Kỹ năng -->
        <section class="clay-card pf-skills" style="padding:22px;">
          <h2 style="margin:0 0 12px;font-size:19px;">Kỹ năng</h2>
          <div style="display:flex;flex-direction:column;gap:12px;">
            ${skills
              .map(
                (sk) => `
              <div>
                <div style="display:flex;justify-content:space-between;font-size:14px;font-weight:700;margin-bottom:4px;">
                  <span>${escapeHtml(sk.label)}</span><span>${sk.xp} XP</span>
                </div>
                <div class="progress-track" style="height:10px;">
                  <div class="progress-fill" style="--p:${Math.min(100, Math.round((sk.xp / skillMax) * 100)) / 100};background:${sk.color};"></div>
                </div>
              </div>`
              )
              .join('')}
          </div>
        </section>

      </div>

      <!-- 6. Bạn bè -->
      <section class="clay-card" style="padding:22px;margin-top:8px;" ${activeProfileTab === 'friends' ? '' : 'hidden'}>
        <h2 style="margin:0 0 8px;font-size:19px;">Bạn bè</h2>
        <div data-friends-box>
          <p style="margin:0;font-size:14px;color:var(--ink-muted);">Đang kiểm tra tài khoản…</p>
        </div>
      </section>

      <!-- 7. Cài đặt & Dữ liệu -->
      <section class="clay-card" style="padding:22px;margin-top:8px;display:flex;flex-direction:column;gap:16px;" ${activeProfileTab === 'settings' ? '' : 'hidden'}>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding-bottom:14px;border-bottom:1px solid var(--border);">
          <div>
            <h2 style="margin:0;font-size:18px;">Giao diện Sáng / Tối (Dark Mode)</h2>
            <p style="margin:4px 0 0;font-size:13.5px;color:var(--ink-muted);">Tông tím than ấm dịu mắt hơn khi học vào buổi tối.</p>
          </div>
          <div style="display:flex;gap:8px;">
            <button type="button" class="btn btn-sm ${currentTheme === 'light' ? 'btn-comm' : 'btn-soft'}" data-set-theme="light">${iconSvg('sun', 16)} Sáng</button>
            <button type="button" class="btn btn-sm ${currentTheme === 'dark' ? 'btn-comm' : 'btn-soft'}" data-set-theme="dark">${iconSvg('moon', 16)} Tối</button>
          </div>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding-bottom:14px;border-bottom:1px solid var(--border);">
          <div>
            <h3 style="margin:0;font-size:16px;font-weight:800;">Tài khoản, Đồng bộ mây, Đổi tên & Sao lưu</h3>
            <p style="margin:4px 0 0;font-size:13.5px;color:var(--ink-muted);">Quản lý đăng nhập Google/Email, xác minh OTP, mã quà tặng, cỡ chữ Hán, xuất/nhập dữ liệu hoặc xóa tài khoản.</p>
          </div>
          <button type="button" class="btn btn-comm" data-open-settings-full>${iconSvg('settings', 16)} Mở bảng Cài đặt đầy đủ</button>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <div style="font-size:13px;color:var(--ink-muted);">Tài liệu pháp lý & hỗ trợ (nihao@yubao.online)</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm btn-soft" data-profile-legal="privacy">Bảo mật</button>
            <button type="button" class="btn btn-sm btn-soft" data-profile-legal="terms">Điều khoản</button>
            <button type="button" class="btn btn-sm btn-soft" data-profile-legal="refund">Hoàn tiền</button>
          </div>
        </div>
      </section>
    `;

    if (activeMilestone && !settings.reducedMotion) {
      confetti({ particleCount: 55, spread: 75, origin: { y: 0.65 } });
    }

    body.querySelector<HTMLElement>('[data-dismiss-milestone]')?.addEventListener('click', async (e) => {
      const m = Number((e.currentTarget as HTMLElement).dataset.dismissMilestone);
      await markMilestoneCelebrated(m);
      progress = await ensureProgress();
      render();
    });

    const host3d = body.querySelector('[data-profile-bao-3d]');
    if (host3d) {
      const chromas = loadSavedChromas();
      const ownedIds = getOwnedItemIds(progress);
      const unlockedPoses = getUnlockedPoses(ownedIds);
      if (!profileStage3d) {
        const courtyardHeight = typeof window !== 'undefined' && window.innerWidth <= 640 ? 320 : 400;
        profileStage3d = createBao3DStage({
          height: courtyardHeight,
          wardrobe,
          mood: 'happy',
          initialPose: resolveEquippedPose(wardrobe, ownedIds),
          unlockedPoses,
          chromas,
          reducedMotion: settings.reducedMotion,
          onTap: () => audioService.playSfx('pop'),
        });
      } else {
        profileStage3d.setUnlockedPoses(unlockedPoses);
        profileStage3d.update(wardrobe, 'happy', chromas);
      }
      host3d.appendChild(profileStage3d.element);
    }

    // Tên KHÔNG sửa trực tiếp ở thẻ hồ sơ nữa — đổi tên chỉ qua mục
    // "Tên của bạn" trong Cài đặt (tốn 99 Xu Tre, đi qua planNameChange /
    // renameLearner). Nút này mở đúng modal Cài đặt, mục đổi tên nằm
    // ngay đầu modal. Đường lưu tên miễn phí duy nhất còn lại là popup
    // onboarding lúc mới đăng nhập (theo thiết kế).
    body.querySelectorAll<HTMLElement>('[data-open-showcase]').forEach((b) => {
      b.addEventListener('click', () => openShowcasePicker());
    });

    body.querySelectorAll<HTMLElement>('[data-open-vip]').forEach((b) => {
      b.addEventListener('click', () => {
        try {
          sessionStorage.setItem('baobao-pass-tab', 'vip');
        } catch {
          // ignore
        }
        window.location.hash = '#/pass';
      });
    });

    body.querySelectorAll<HTMLElement>('[data-profile-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        const next = b.dataset.profileTab as 'overview' | 'friends' | 'settings';
        if (next === activeProfileTab) return;
        activeProfileTab = next;
        render();
      });
    });

    body.querySelectorAll<HTMLElement>('[data-set-theme]').forEach((b) => {
      b.addEventListener('click', async () => {
        const next = b.dataset.setTheme === 'dark' ? 'dark' : 'light';
        applyThemeToDocument(next);
        settings = await saveSettings({ theme: next });
        render();
      });
    });

    body.querySelector('[data-open-settings-full]')?.addEventListener('click', () => {
      openSettingsModal();
    });

    body.querySelectorAll<HTMLElement>('[data-profile-legal]').forEach((b) => {
      b.addEventListener('click', () => {
        openLegalModal(b.dataset.profileLegal as LegalDocKind);
      });
    });

    body.querySelector('[data-open-rename]')?.addEventListener('click', () => {
      openSettingsModal();
    });

    body.querySelector('[data-use-freeze]')?.addEventListener('click', async () => {
      progress = await useStreakFreeze();
      audioService.playSfx('ok');
      if ([7, 30, 100].includes(progress.streak) && !settings.reducedMotion) {
        confetti({ particleCount: 55, spread: 70 });
      }
      render();
    });

    body.querySelectorAll<HTMLElement>('[data-goal-min]').forEach((b) => {
      b.addEventListener('click', async () => {
        settings = await saveSettings({ dailyGoalMinutes: Number(b.dataset.goalMin) as 5 | 10 | 20 });
        render();
      });
    });

    wireFriendsBox(body);
  };

  // ---------- Mục Bạn bè ----------
  const friendsErrVi = (e: unknown): string => {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.includes('permission-denied'))
      return 'Bạn bè chưa được bật ở phía máy chủ — báo lại cho đội phát triển nhé.';
    if (msg.includes('network') || msg.includes('unavailable')) return 'Mất mạng — kiểm tra kết nối rồi thử lại.';
    return msg;
  };

  const statLine = (p: { level: number; xp: number; streak: number }): string =>
    `Cấp ${p.level} · ${p.xp} XP · 🔥 ${p.streak} ngày`;

  const wireFriendsBox = (scopeEl: HTMLElement) => {
    const box = scopeEl.querySelector<HTMLElement>('[data-friends-box]');
    if (!box) return;

    const loadFriends = async (user: CloudUser): Promise<void> => {
      const friendId = await publishMyProfile(user);
      const [friends, incoming, outgoing] = await Promise.all([
        listFriends(user),
        listIncomingRequests(user),
        listOutgoingRequests(user),
      ]);
      friendsData = { uid: user.uid, friendId, friends, incoming, outgoing };
      // Ghi nhận số bạn cho thành tựu Bạn bè (mở khoá thì toast tự nảy ở
      // điểm ngắt — lỗi ở đây không được chặn luồng bạn bè).
      void noteFriendCount(friends.length)
        .then((p) => {
          progress = p;
        })
        .catch(() => {});
    };

    const paint = (s: SyncState) => {
      if (!box.isConnected) return;
      const user: CloudUser | null =
        s.kind === 'ready' || s.kind === 'syncing' ? s.user : s.kind === 'error' ? (s.user ?? null) : null;
      if (!user) {
        friendsData = null;
        friendsFound = null;
        box.innerHTML = `
          <p style="margin:0 0 10px;font-size:14px;color:var(--ink-muted);">Kết bạn cần có tài khoản: mỗi tài khoản có 1 ID riêng, nhập ID của nhau là kết bạn được. Đăng nhập (Google hoặc email) để nhận ID của bạn nhé.</p>
          <button type="button" class="btn btn-sm btn-comm" data-friends-login>Đăng nhập / Đăng ký</button>`;
        box.querySelector('[data-friends-login]')?.addEventListener('click', () => openSettingsModal());
        return;
      }
      if (!friendsData || friendsData.uid !== user.uid) {
        box.innerHTML = '<p style="margin:0;font-size:14px;color:var(--ink-muted);">Đang tải danh sách bạn bè…</p>';
        void (async () => {
          try {
            await loadFriends(user);
            paint(getSyncState());
          } catch (e) {
            if (box.isConnected) {
              box.innerHTML = `
                <p style="margin:0 0 10px;font-size:14px;color:var(--comm-ink);">⚠️ ${escapeHtml(friendsErrVi(e))}</p>
                <button type="button" class="btn btn-sm btn-soft" data-friends-retry>Thử lại</button>`;
              box.querySelector('[data-friends-retry]')?.addEventListener('click', () => paint(getSyncState()));
            }
          }
        })();
        return;
      }

      const d = friendsData;
      const found = friendsFound;
      let foundHtml = '';
      if (found) {
        let action: string;
        if (found.uid === user.uid) {
          action = '<span style="font-size:13px;font-weight:700;color:var(--ink-muted);">Đây là ID của chính bạn 😊</span>';
        } else if (d.friends.some((f) => f.uid === found.uid)) {
          action = '<span style="font-size:13px;font-weight:700;color:var(--read-lip);">Đã là bạn bè ✓</span>';
        } else if (d.outgoing.some((r) => r.toUid === found.uid)) {
          action = '<span style="font-size:13px;font-weight:700;color:var(--ink-muted);">Đã gửi lời mời — chờ bạn ấy duyệt ⏳</span>';
        } else if (d.incoming.some((r) => r.fromUid === found.uid)) {
          const req = d.incoming.find((r) => r.fromUid === found.uid)!;
          action = `<button type="button" class="btn btn-sm btn-review" data-friends-accept-found="${escapeHtml(req.pairId)}">Chấp nhận lời mời của bạn ấy</button>`;
        } else {
          action = `<button type="button" class="btn btn-sm btn-review" data-friends-send="${escapeHtml(found.friendId)}">Kết bạn</button>`;
        }
        foundHtml = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:12px 14px;border-radius:14px;background:var(--bg);border:1.5px solid var(--border);margin-top:10px;">
            <div>
              <div style="font-weight:800;font-size:15px;">${escapeHtml(found.name)}</div>
              <div style="font-size:12.5px;color:var(--ink-muted);">ID ${escapeHtml(formatFriendId(found.friendId))} · ${escapeHtml(statLine(found))}</div>
            </div>
            ${action}
          </div>`;
      }

      box.innerHTML = `
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:6px;">
          <div style="font-size:14px;">ID của bạn: <strong style="font-size:17px;letter-spacing:1px;">${escapeHtml(formatFriendId(d.friendId))}</strong></div>
          <button type="button" class="btn btn-sm btn-soft" data-friends-copy>${iconSvg('copy', 15)} Chép ID</button>
          <button type="button" class="btn btn-sm btn-soft" data-friends-refresh>Làm mới</button>
        </div>
        <p style="margin:0 0 12px;font-size:12.5px;color:var(--ink-muted);">Gửi ID này cho bạn bè, hoặc nhập ID của bạn ấy vào đây để kết bạn.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <input type="text" data-friends-input placeholder="Nhập ID bạn bè (vd ABCD-2345)" aria-label="ID bạn bè" autocomplete="off" autocapitalize="characters" spellcheck="false" style="flex:1;min-width:190px;font-size:15px;font-weight:700;letter-spacing:1px;border:1.5px solid var(--border);border-radius:12px;padding:8px 12px;background:var(--bg);" />
          <button type="button" class="btn btn-review" data-friends-find>Tìm bạn</button>
        </div>
        ${foundHtml}
        <div data-friends-msg style="font-size:13px;font-weight:700;margin-top:10px;">${escapeHtml(friendsMsg)}</div>
        ${
          d.incoming.length
            ? `<div style="font-weight:800;font-size:14px;margin:16px 0 8px;">Lời mời đang chờ (${d.incoming.length})</div>
               ${d.incoming
                 .map(
                   (r) => `
                 <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:10px 14px;border-radius:14px;background:var(--review-soft);border:1.5px solid var(--review);margin-bottom:8px;">
                   <div>
                     <div style="font-weight:800;font-size:14px;">${escapeHtml(r.fromName)}</div>
                     <div style="font-size:12px;color:var(--ink-muted);">ID ${escapeHtml(formatFriendId(r.fromFriendId))}</div>
                   </div>
                   <div style="display:flex;gap:8px;">
                     <button type="button" class="btn btn-sm btn-review" data-freq-accept="${escapeHtml(r.pairId)}">Chấp nhận</button>
                     <button type="button" class="btn btn-sm btn-soft" data-freq-decline="${escapeHtml(r.pairId)}">Từ chối</button>
                   </div>
                 </div>`,
                 )
                 .join('')}`
            : ''
        }
        ${
          d.outgoing.length
            ? `<div style="font-weight:800;font-size:14px;margin:16px 0 8px;">Đã gửi, chờ duyệt (${d.outgoing.length})</div>
               ${d.outgoing
                 .map(
                   (r) => `
                 <div style="padding:8px 14px;border-radius:14px;background:var(--bg);border:1.5px solid var(--border);margin-bottom:8px;font-size:13.5px;">
                   <strong>${escapeHtml(r.toName)}</strong> · ID ${escapeHtml(formatFriendId(r.toFriendId))} ⏳
                 </div>`,
                 )
                 .join('')}`
            : ''
        }
        <div style="font-weight:800;font-size:14px;margin:16px 0 8px;">Bạn bè (${d.friends.length})</div>
        ${
          d.friends.length
            ? d.friends
                .map(
                  (fr) => `
              <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:10px 14px;border-radius:14px;background:var(--bg);border:1.5px solid var(--border);margin-bottom:8px;">
                <div>
                  <div style="font-weight:800;font-size:14px;">${escapeHtml(fr.name)}</div>
                  <div style="font-size:12px;color:var(--ink-muted);">ID ${escapeHtml(formatFriendId(fr.friendId))} · ${escapeHtml(statLine(fr))}</div>
                  ${
                    (fr.showcase && fr.showcase.length > 0) || typeof fr.badgeCount === 'number'
                      ? `<div class="pf-friend-badges">${(fr.showcase ?? [])
                          .map((id) => {
                            const d = ACHIEVEMENT_BY_ID.get(id);
                            return d ? achievementBadgeHtml(d, { unlocked: true, size: 30 }) : '';
                          })
                          .join('')}${typeof fr.badgeCount === 'number' && Number.isFinite(fr.badgeCount) ? `<span class="chip" style="background:var(--review-soft);border-color:var(--review);">★ ${Math.max(0, Math.floor(fr.badgeCount))}</span>` : ''}</div>`
                      : ''
                  }
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-sm btn-review" data-friend-visit="${escapeHtml(fr.uid)}">🐼 Ghé thăm Bao 3D</button>
                  <button type="button" class="btn btn-sm btn-soft" data-friend-remove="${escapeHtml(fr.uid)}" data-friend-remove-name="${escapeHtml(fr.name)}">Xoá bạn</button>
                </div>
              </div>`,
                )
                .join('')
            : '<p style="margin:0;font-size:13.5px;color:var(--ink-muted);">Chưa có bạn nào — nhập ID của bạn bè ở trên để bắt đầu nhé.</p>'
        }`;

      const after = async (fn: () => Promise<string>) => {
        try {
          friendsMsg = await fn();
          await loadFriends(user);
        } catch (e) {
          friendsMsg = friendsErrVi(e);
        }
        paint(getSyncState());
      };
      box.querySelector('[data-friends-copy]')?.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(d.friendId);
          friendsMsg = '📋 Đã chép ID — gửi cho bạn bè thôi!';
        } catch {
          friendsMsg = `ID của bạn là ${formatFriendId(d.friendId)} — chép tay cũng được nhé.`;
        }
        paint(getSyncState());
      });
      box.querySelector('[data-friends-refresh]')?.addEventListener('click', () => {
        friendsMsg = '';
        void (async () => {
          try {
            await loadFriends(user);
          } catch (e) {
            friendsMsg = friendsErrVi(e);
          }
          paint(getSyncState());
        })();
      });
      const doFind = async () => {
        const input = box.querySelector<HTMLInputElement>('[data-friends-input]');
        const raw = input?.value ?? '';
        try {
          const res = await findByFriendId(raw);
          if (res.status === 'invalid') {
            friendsFound = null;
            friendsMsg = 'ID chưa đúng định dạng — ID gồm 8 ký tự chữ và số, vd ABCD-2345.';
          } else if (res.status === 'not-found') {
            friendsFound = null;
            friendsMsg = 'Không tìm thấy ID này — kiểm tra lại ký tự rồi thử lại nhé.';
          } else {
            friendsFound = res.profile;
            friendsMsg = '';
          }
        } catch (e) {
          friendsFound = null;
          friendsMsg = friendsErrVi(e);
        }
        paint(getSyncState());
        const inputAfter = box.querySelector<HTMLInputElement>('[data-friends-input]');
        if (inputAfter) inputAfter.value = raw;
      };
      box.querySelector('[data-friends-find]')?.addEventListener('click', doFind);
      box.querySelector<HTMLInputElement>('[data-friends-input]')?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          void doFind();
        }
      });
      box.querySelector('[data-friends-send]')?.addEventListener('click', () => {
        if (!friendsFound) return;
        const target = friendsFound;
        void after(async () => {
          const res = await sendFriendRequest(user, target);
          if (res.status === 'self') throw new Error('Đây là ID của chính bạn.');
          if (res.status === 'already-friends') throw new Error('Hai bạn đã là bạn bè rồi.');
          if (res.status === 'already-sent') throw new Error('Đã gửi lời mời rồi — chờ bạn ấy duyệt nhé.');
          friendsFound = null;
          return res.status === 'accepted'
            ? `🎉 ${target.name} cũng đã mời bạn — hai bạn thành bạn bè rồi!`
            : `Đã gửi lời mời tới ${target.name} — chờ bạn ấy chấp nhận nhé.`;
        });
      });
      box.querySelector('[data-friends-accept-found]')?.addEventListener('click', (e) => {
        const pairId = (e.currentTarget as HTMLElement).dataset.friendsAcceptFound!;
        void after(async () => {
          await acceptFriendRequest(user, pairId);
          friendsFound = null;
          return '🎉 Thêm bạn mới thành công!';
        });
      });
      box.querySelectorAll<HTMLElement>('[data-freq-accept]').forEach((b) => {
        b.addEventListener('click', () =>
          void after(async () => {
            await acceptFriendRequest(user, b.dataset.freqAccept!);
            return '🎉 Thêm bạn mới thành công!';
          }),
        );
      });
      box.querySelectorAll<HTMLElement>('[data-freq-decline]').forEach((b) => {
        b.addEventListener('click', () =>
          void after(async () => {
            await declineFriendRequest(user, b.dataset.freqDecline!);
            return 'Đã từ chối lời mời.';
          }),
        );
      });
      box.querySelectorAll<HTMLElement>('[data-friend-visit]').forEach((b) => {
        b.addEventListener('click', () => {
          const fr = d.friends.find((x) => x.uid === b.dataset.friendVisit);
          if (!fr) return;
          closeModal();
          const friendWardrobe = resolveWardrobe({ wardrobe: fr.wardrobe } as ProgressRecord);
          let heartsSent = 0;

          const backdrop = document.createElement('div');
          backdrop.className = 'modal-backdrop';
          backdrop.innerHTML = `
            <div class="clay-card modal-sheet" role="dialog" aria-modal="true" aria-label="Bao 3D của ${escapeHtml(fr.name)}" style="max-width:460px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px;">
                <div>
                  <h2 style="margin:0;font-size:20px;">🐼 Bao của ${escapeHtml(fr.name)}</h2>
                  <div style="font-size:12.5px;color:var(--ink-muted);margin-top:2px;">ID ${escapeHtml(formatFriendId(fr.friendId))} - Cấp ${Math.max(1, Math.floor(Number(fr.level) || 1))} - ${Math.max(0, Math.floor(Number(fr.xp) || 0))} XP - 🔥 ${Math.max(0, Math.floor(Number(fr.streak) || 0))} ngày</div>
                </div>
                <button type="button" class="btn btn-sm btn-soft" data-close-modal aria-label="Đóng">✕</button>
              </div>
              <div data-friend-3d-host style="width:100%;margin-bottom:12px;"></div>
              <div data-friend-heart-msg style="min-height:22px;text-align:center;font-size:13.5px;font-weight:700;color:var(--comm-lip);margin-bottom:10px;"></div>
              <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
                <button type="button" class="btn btn-comm" data-friend-heart>❤️ Thả tim cho Bao</button>
                <button type="button" class="btn btn-soft" data-close-modal>Đóng</button>
              </div>
            </div>
          `;
          document.body.appendChild(backdrop);
          modalEl = backdrop;

          const host = backdrop.querySelector('[data-friend-3d-host]');
          if (host) {
            friendModalStage3d = createBao3DStage({
              height: 340,
              wardrobe: friendWardrobe,
              mood: 'happy',
              reducedMotion: settings.reducedMotion,
              onTap: () => audioService.playSfx('pop'),
              getCaption: () => ({
                zh: '好朋友一起学中文！',
                py: 'Hǎo péng you yì qǐ xué Zhōng wén!',
                vi: `Ghé thăm Bao của ${fr.name}!`,
              }),
            });
            host.appendChild(friendModalStage3d.element);
          }

          backdrop.querySelector('[data-friend-heart]')?.addEventListener('click', () => {
            heartsSent += 1;
            audioService.playSfx('coin');
            friendModalStage3d?.update(friendWardrobe, 'celebrate');
            if (!settings.reducedMotion) {
              confetti({ particleCount: 40, spread: 60, origin: { y: 0.65 } });
            }
            const msgEl = backdrop.querySelector('[data-friend-heart-msg]');
            if (msgEl) {
              msgEl.textContent = `💕 Đã gửi ${heartsSent} trái tim! 谢谢你！(Cảm ơn bạn!)`;
            }
          });

          backdrop.addEventListener('click', (ev) => {
            if (ev.target === backdrop) closeModal();
          });
          backdrop.querySelectorAll('[data-close-modal]').forEach((btn) =>
            btn.addEventListener('click', () => closeModal()),
          );
          setKey((ev) => {
            if (ev.key === 'Escape') closeModal();
          });
        });
      });

      box.querySelectorAll<HTMLElement>('[data-friend-remove]').forEach((b) => {
        b.addEventListener('click', () => {
          const name = b.dataset.friendRemoveName ?? 'bạn này';
          if (!window.confirm(`Xoá ${name} khỏi danh sách bạn bè?`)) return;
          void after(async () => {
            await removeFriend(user, b.dataset.friendRemove!);
            return `Đã xoá ${name} khỏi danh sách bạn bè.`;
          });
        });
      });
    };

    if (friendsUnsub) friendsUnsub();
    friendsUnsub = onSyncState(paint);
  };

  const cloudErrVi = (e: unknown): string => {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password') || msg.includes('auth/user-not-found'))
      return 'Email hoặc mật khẩu chưa đúng.';
    if (msg.includes('auth/email-already-in-use')) return 'Email này đã có tài khoản — hãy bấm Đăng nhập.';
    if (msg.includes('auth/weak-password')) return 'Mật khẩu cần ít nhất 6 ký tự.';
    if (msg.includes('auth/invalid-email')) return 'Email chưa đúng định dạng.';
    if (msg.includes('auth/too-many-requests')) return 'Bạn thao tác hơi nhanh — chờ vài phút rồi thử lại nhé.';
    if (msg.includes('auth/popup-closed-by-user')) return 'Cửa sổ đăng nhập Google đã đóng trước khi xong.';
    if (msg.includes('auth/unauthorized-domain')) return 'Tên miền này chưa được bật đăng nhập — báo lại cho đội phát triển nhé.';
    if (msg.includes('auth/network-request-failed')) return 'Mất mạng — kiểm tra kết nối rồi thử lại.';
    if (msg.includes('auth/timeout')) return 'Quá thời gian chờ — kiểm tra mạng rồi thử lại.';
    if (msg.includes('unconfigured')) return 'Dịch vụ đăng nhập chưa sẵn sàng trên bản này.';
    return msg;
  };

  const cloudBoxHtml = (s: SyncState, otpVerified = false): string => {
    if (s.kind === 'unconfigured')
      return '<p style="margin:0;font-size:14px;color:var(--ink-muted);">Chế độ đám mây chưa được bật trên bản này. Dữ liệu hiện chỉ lưu trên máy này.</p>';
    if (s.kind === 'loading')
      return '<p style="margin:0;font-size:14px;color:var(--ink-muted);">Đang kiểm tra tài khoản…</p>';
    if (s.kind === 'signed-out')
      return `
        <p style="margin:0 0 12px;font-size:14px;color:var(--ink-muted);">Đăng nhập để lưu tiến độ, Xu Tre và tủ đồ của Bao lên mây — đổi điện thoại hay xoá trình duyệt cũng không mất dữ liệu. Chưa đăng nhập thì dữ liệu chỉ nằm trên máy này thôi.</p>
        <button type="button" class="btn btn-comm" data-cloud-google style="width:100%;margin-bottom:12px;">Đăng nhập bằng Google</button>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <input type="email" data-cloud-email placeholder="Email" aria-label="Email" autocomplete="email" style="flex:1;min-width:170px;font-size:15px;border:1.5px solid var(--border);border-radius:12px;padding:8px 12px;background:var(--bg);" />
          <input type="password" data-cloud-pass placeholder="Mật khẩu" aria-label="Mật khẩu" autocomplete="current-password" style="flex:1;min-width:130px;font-size:15px;border:1.5px solid var(--border);border-radius:12px;padding:8px 12px;background:var(--bg);" />
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;align-items:center;">
          <button type="button" class="btn btn-review" data-cloud-login>Đăng nhập bằng email</button>
          <button type="button" class="btn btn-soft" data-cloud-register>Đăng ký tài khoản mới</button>
          <button type="button" data-cloud-forgot style="background:none;border:none;padding:6px 4px;min-height:36px;font-size:13px;font-weight:700;color:var(--comm-ink);text-decoration:underline;cursor:pointer;">Quên mật khẩu?</button>
        </div>
        <div data-cloud-msg style="font-size:13px;font-weight:700;margin-top:10px;"></div>`;
    if (s.kind === 'syncing')
      return `<p style="margin:0;font-size:14px;">☁️ Đang đồng bộ dữ liệu của <strong>${escapeHtml(s.user.email ?? '')}</strong>…</p>`;
    if (s.kind === 'ready')
      return `
        <p style="margin:0 0 6px;font-size:14px;">✅ Đang đăng nhập: <strong>${escapeHtml(s.user.email ?? s.user.displayName ?? '')}</strong></p>
        ${shouldShowLinkVerifyWarning(s.user.emailVerified !== false, otpVerified) ? `
        <div data-link-verify-warning style="padding:10px 12px;border-radius:12px;background:var(--write-soft);border:1.5px solid var(--write);margin:0 0 10px;">
          <p style="margin:0 0 8px;font-size:13px;">⚠️ Email chưa được xác nhận. Mở hộp thư và bấm vào link trong thư xác nhận của Yubao (kiểm tra cả mục Spam) để hoàn tất nhé.</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm btn-review" data-cloud-verify-check>Đã xác minh xong — kiểm tra lại</button>
            <button type="button" class="btn btn-sm btn-soft" data-cloud-resend>Gửi lại thư xác nhận</button>
          </div>
        </div>` : ''}
        <div data-otp-box></div>
        ${s.note ? `<p style="margin:0 0 6px;font-size:13px;color:var(--ink-muted);">${escapeHtml(s.note)}</p>` : ''}
        ${s.lastSyncAt ? `<p style="margin:0 0 10px;font-size:12px;color:var(--ink-muted);">Đồng bộ gần nhất: ${escapeHtml(new Date(s.lastSyncAt).toLocaleString('vi-VN'))}</p>` : ''}
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-sm btn-review" data-cloud-sync>Đồng bộ ngay</button>
          <button type="button" class="btn btn-sm btn-soft" data-cloud-signout>Đăng xuất</button>
        </div>
        <div data-cloud-msg style="font-size:13px;font-weight:700;margin-top:10px;"></div>`;
    return `
      <p style="margin:0 0 10px;font-size:14px;color:var(--comm-ink);">⚠️ Lỗi đồng bộ: ${escapeHtml(s.message)}</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        ${s.user ? '<button type="button" class="btn btn-sm btn-review" data-cloud-sync>Thử đồng bộ lại</button><button type="button" class="btn btn-sm btn-soft" data-cloud-signout>Đăng xuất</button>' : '<button type="button" class="btn btn-sm btn-review" data-cloud-retry>Thử kiểm tra lại</button><button type="button" class="btn btn-sm btn-soft" data-cloud-reload>Tải lại trang</button>'}
      </div>`;
  };

  const wireCloudBox = (scopeEl: HTMLElement) => {
    const box = scopeEl.querySelector<HTMLElement>('[data-cloud-box]');
    if (!box) return;
    // Form đăng ký là một khung riêng trong box (không lẫn form
    // đăng nhập): email + mật khẩu + nhập lại mật khẩu + Turnstile.
    let boxView: 'main' | 'register' = 'main';
    let regTurnstile: TurnstileHandle | null = null;
    // Cờ xác minh bằng MÃ SỐ gần nhất đã biết — paint đồng bộ dùng
    // bản nhớ này để quyết định hộp cảnh báo link (paintOtpBox nạp
    // cờ thật bất đồng bộ rồi cập nhật bản nhớ + gỡ cảnh báo nếu đã
    // lỡ vẽ; nhờ vậy các lần paint lại sau sự kiện không mọc lại
    // cảnh báo link cho tài khoản đã xác minh bằng mã).
    let otpVerifiedCache = false;
    const registerBoxHtml = () => `
      <div data-reg-form>
        <p style="margin:0 0 10px;font-size:15px;font-weight:800;">Đăng ký tài khoản mới ✉️</p>
        <p style="margin:0 0 12px;font-size:13px;color:var(--ink-muted);">Đăng ký xong, mở hộp thư và bấm vào link xác nhận trong thư là hoàn tất (không cần nhập mã số).</p>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <input type="email" data-reg-email placeholder="Email" aria-label="Email" autocomplete="email" style="width:100%;font-size:15px;border:1.5px solid var(--border);border-radius:12px;padding:8px 12px;background:var(--bg);" />
          <input type="password" data-reg-pass placeholder="Mật khẩu (ít nhất 6 ký tự)" aria-label="Mật khẩu" autocomplete="new-password" style="width:100%;font-size:15px;border:1.5px solid var(--border);border-radius:12px;padding:8px 12px;background:var(--bg);" />
          <input type="password" data-reg-pass2 placeholder="Nhập lại mật khẩu" aria-label="Nhập lại mật khẩu" autocomplete="new-password" style="width:100%;font-size:15px;border:1.5px solid var(--border);border-radius:12px;padding:8px 12px;background:var(--bg);" />
        </div>
        <div data-reg-turnstile style="margin-top:12px;display:flex;justify-content:center;"></div>
        <div data-cloud-msg style="font-size:13px;font-weight:700;margin-top:10px;"></div>
        <div style="display:flex;flex-direction:column;gap:8px;margin-top:10px;">
          <button type="button" class="btn btn-review" data-reg-submit style="width:100%;">Tạo tài khoản</button>
          <button type="button" class="btn btn-soft" data-reg-back style="width:100%;">← Quay lại đăng nhập</button>
        </div>
      </div>`;
    // Sau khi đăng xuất (lối thoát sai email / quay lại từ màn hình
    // mã sau đăng ký): chuyển box tài khoản về FORM ĐĂNG KÝ và vẽ
    // lại theo trạng thái hiện tại (lúc này đã là signed-out).
    const goRegisterForm = () => {
      boxView = 'register';
      paint(getSyncState());
    };
    // Ô xác minh bằng MÃ SỐ trong box tài khoản (nhánh ready): có cờ
    // rồi thì báo đã xác minh; chưa có thì nút mở màn hình nhập mã.
    const paintOtpBox = async (email: string, emailVerified: boolean) => {
      const slot = box.querySelector<HTMLElement>('[data-otp-box]');
      if (!slot) return;
      const flagged = await getOtpVerifiedFlag().catch(() => false);
      otpVerifiedCache = flagged;
      if (flagged) {
        // Đã xác minh bằng mã số → gỡ hộp cảnh báo đường LINK nếu
        // lượt paint đồng bộ trước đó đã vẽ nó (chỉ nhìn
        // emailVerified của Firebase là chưa đủ — cùng lỗi v57).
        box.querySelector('[data-link-verify-warning]')?.remove();
      }
      if (!slot.isConnected) return;
      if (flagged) {
        slot.innerHTML =
          '<p style="margin:0 0 10px;font-size:13px;">✅ Email đã xác minh bằng mã số.</p>';
        return;
      }
      slot.innerHTML = `
        <div style="padding:10px 12px;border-radius:12px;background:var(--bg);border:1.5px solid var(--border);margin:0 0 10px;">
          <p style="margin:0 0 8px;font-size:13px;">🔢 <strong>Xác minh email bằng mã số:</strong> ${
            emailVerified
              ? 'tài khoản đã xác minh bằng link rồi — muốn gắn thêm cờ xác minh bằng mã thì bấm nút này.'
              : 'gửi mã 6 số về hộp thư rồi nhập ngay trong app, không cần bấm link trong thư.'
          }</p>
          <button type="button" class="btn btn-sm btn-review" data-otp-open>Gửi mã &amp; nhập mã</button>
          <div data-otp-wrongbox>
            <button type="button" data-otp-wrong-link style="background:none;border:none;padding:8px 4px;min-height:44px;font-size:12.5px;font-weight:700;color:var(--comm-ink);text-decoration:underline;cursor:pointer;">Sai email? Đăng xuất &amp; đăng ký lại</button>
            <div data-otp-wrong-confirm hidden style="margin-top:4px;">
              <p style="margin:0 0 8px;font-size:12.5px;">Bạn sẽ <strong>đăng xuất khỏi tài khoản ${escapeHtml(email)}</strong> và đăng ký lại bằng email đúng. Tiến độ gắn với tài khoản sai này sẽ không dùng nữa.</p>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="btn btn-sm btn-review" data-otp-wrong-yes>Đăng xuất &amp; đăng ký lại</button>
                <button type="button" class="btn btn-sm btn-soft" data-otp-wrong-no>Huỷ</button>
              </div>
            </div>
          </div>
        </div>`;
      slot.querySelector('[data-otp-open]')?.addEventListener('click', () => {
        openOtpGate({
          email,
          onVerified: () => paint(getSyncState()),
          onWrongEmail: goRegisterForm,
          onFallbackLink: () => openVerifyModal(email),
        });
      });
      // Lối thoát SAI EMAIL ngay trong box: bấm link → xác nhận tại
      // chỗ → đăng xuất tài khoản sai → về form đăng ký.
      const wrongLink = slot.querySelector('[data-otp-wrong-link]') as HTMLElement | null;
      const wrongConfirm = slot.querySelector('[data-otp-wrong-confirm]') as HTMLElement | null;
      wrongLink?.addEventListener('click', () => {
        if (wrongConfirm) wrongConfirm.hidden = false;
        wrongLink.style.display = 'none';
      });
      slot.querySelector('[data-otp-wrong-no]')?.addEventListener('click', () => {
        if (wrongConfirm) wrongConfirm.hidden = true;
        if (wrongLink) wrongLink.style.display = '';
      });
      slot.querySelector('[data-otp-wrong-yes]')?.addEventListener('click', async () => {
        try {
          await signOutUser();
        } catch {
          // Đăng xuất lỗi vẫn đưa về form đăng ký — không kẹt người dùng.
        }
        goRegisterForm();
      });
    };
    const paint = (s: SyncState) => {
      if (!box.isConnected) return;
      if (s.kind !== 'signed-out') boxView = 'main';
      if (boxView === 'register' && s.kind === 'signed-out') {
        if (box.querySelector('[data-reg-form]')) return; // đang mở form — giữ nguyên nội dung đang nhập
        box.innerHTML = registerBoxHtml();
        const rmsg = () => box.querySelector('[data-cloud-msg]') as HTMLElement | null;
        const rfail = (text: string) => {
          const m = rmsg();
          if (m) {
            m.style.color = 'var(--comm-ink)';
            m.textContent = text;
          }
        };
        const slot = box.querySelector('[data-reg-turnstile]') as HTMLElement | null;
        if (slot) {
          if (!isTurnstileConfigured()) {
            slot.innerHTML =
              '<p style="margin:0;font-size:12px;color:var(--ink-muted);">🛡️ Xác minh chống bot đang được bật — hiện bạn cứ đăng ký bình thường nhé.</p>';
          } else if (!regTurnstile) {
            void mountTurnstile(slot)
              .then((h) => {
                regTurnstile = h;
              })
              .catch(() => {
                slot.innerHTML =
                  '<p style="margin:0;font-size:12px;color:var(--comm-ink);">Không tải được xác minh chống bot — kiểm tra mạng rồi mở lại form đăng ký.</p>';
              });
          }
        }
        box.querySelector('[data-reg-back]')?.addEventListener('click', () => {
          boxView = 'main';
          paint(getSyncState());
        });
        box.querySelector('[data-reg-submit]')?.addEventListener('click', async () => {
          const email =
            (box.querySelector('[data-reg-email]') as HTMLInputElement | null)?.value.trim() ?? '';
          const pass =
            (box.querySelector('[data-reg-pass]') as HTMLInputElement | null)?.value ?? '';
          const pass2 =
            (box.querySelector('[data-reg-pass2]') as HTMLInputElement | null)?.value ?? '';
          if (!email || !email.includes('@')) {
            rfail('Email chưa đúng định dạng.');
            return;
          }
          if (pass.length < 6) {
            rfail('Mật khẩu cần ít nhất 6 ký tự.');
            return;
          }
          if (pass !== pass2) {
            rfail('Hai ô mật khẩu chưa khớp nhau — nhập lại cho giống nhé.');
            return;
          }
          try {
            if (isTurnstileConfigured()) {
              const token = regTurnstile?.getToken() ?? '';
              if (!token) {
                rfail('Hãy hoàn thành ô xác minh chống bot (Turnstile) trước nhé.');
                return;
              }
              const okServer = await verifyTurnstileToken(token);
              if (!okServer) {
                regTurnstile?.reset();
                rfail('Xác minh chống bot chưa qua — làm lại ô xác minh rồi thử lại nhé.');
                return;
              }
            }
            const sent = await registerWithEmail(email, pass);
            boxView = 'main';
            verifyPrompted = true;
            // Luồng chính sau đăng ký: NHẬP MÃ 6 SỐ ngay trong app.
            // Link trong thư là đường dự phòng (nút trong màn hình mã).
            openOtpGate({
              email,
              context: 'register',
              // Quay lại sửa email: OtpGate đã đăng xuất tài khoản
              // sai trước khi gọi onBack — chuyển box về form đăng
              // ký (trạng thái lúc này đã là signed-out) để nhập lại.
              onBack: goRegisterForm,
              onVerified: () => paint(getSyncState()),
              onFallbackLink: () => openVerifyModal(email, sent),
            });
          } catch (e) {
            rfail(cloudErrVi(e));
          }
        });
        return;
      }
      box.innerHTML = cloudBoxHtml(s, otpVerifiedCache);
      const msg = () => box.querySelector('[data-cloud-msg]') as HTMLElement | null;
      const fail = (e: unknown) => {
        const m = msg();
        if (m) m.textContent = cloudErrVi(e);
      };
      box.querySelector('[data-cloud-google]')?.addEventListener('click', async () => {
        try {
          await signInWithGoogle();
        } catch (e) {
          fail(e);
        }
      });
      const creds = () => ({
        email: (box.querySelector('[data-cloud-email]') as HTMLInputElement | null)?.value.trim() ?? '',
        pass: (box.querySelector('[data-cloud-pass]') as HTMLInputElement | null)?.value ?? '',
      });
      box.querySelector('[data-cloud-login]')?.addEventListener('click', async () => {
        const { email, pass } = creds();
        try {
          await signInWithEmail(email, pass);
        } catch (e) {
          fail(e);
        }
      });
      box.querySelector('[data-cloud-register]')?.addEventListener('click', () => {
        // Mở FORM ĐĂNG KÝ riêng (có nhập lại mật khẩu + Turnstile),
        // không đăng ký thẳng từ form đăng nhập nữa.
        boxView = 'register';
        paint(getSyncState());
      });
      box.querySelector('[data-cloud-forgot]')?.addEventListener('click', async () => {
        const emailEl = box.querySelector('[data-cloud-email]') as HTMLInputElement | null;
        const email = emailEl?.value.trim() ?? '';
        const m = msg();
        if (!email || !email.includes('@')) {
          if (m) {
            m.style.color = 'var(--comm-ink)';
            m.textContent = 'Nhập email của bạn vào ô phía trên rồi bấm "Quên mật khẩu?" để nhận link đặt lại nhé.';
          }
          emailEl?.focus();
          return;
        }
        try {
          await resetPasswordWithEmail(email);
          if (m) {
            m.style.color = 'var(--read-ink)';
            m.textContent = '✅ Đã gửi link đặt lại mật khẩu về hộp thư của bạn (kiểm tra cả mục Rác/Spam nhé!).';
          }
        } catch (e) {
          fail(e);
        }
      });
      box.querySelector('[data-cloud-verify-check]')?.addEventListener('click', async () => {
        try {
          const ok = await refreshEmailVerified();
          const m = msg();
          if (ok) {
            paint(getSyncState());
          } else if (m) {
            m.textContent = 'Chưa thấy xác nhận — đợi thư về rồi bấm link trong thư trước nhé.';
          }
        } catch (e) {
          fail(e);
        }
      });
      box.querySelector('[data-cloud-retry]')?.addEventListener('click', () => {
        retryCloudInit();
      });
      box.querySelector('[data-cloud-resend]')?.addEventListener('click', async () => {
        try {
          await resendVerificationEmail();
          const m = msg();
          if (m) m.textContent = '📧 Đã gửi lại thư xác nhận — kiểm tra hộp thư (và mục Spam) nhé.';
        } catch (e) {
          fail(e);
        }
      });
      box.querySelector('[data-cloud-sync]')?.addEventListener('click', async () => {
        try {
          await syncNow();
        } catch (e) {
          fail(e);
        }
      });
      box.querySelector('[data-cloud-signout]')?.addEventListener('click', async () => {
        try {
          await signOutUser();
        } catch (e) {
          fail(e);
        }
      });
      box.querySelector('[data-cloud-reload]')?.addEventListener('click', () => location.reload());
      if (s.kind === 'ready') {
        void paintOtpBox(s.user.email ?? '', s.user.emailVerified !== false);
      }
    };
    if (cloudUnsub) cloudUnsub();
    cloudUnsub = onSyncState((s) => {
      paint(s);
      // Vừa đăng nhập/đăng ký xong mà email chưa xác minh thì bật
      // ngay hộp thoại hướng dẫn xác minh (một lần mỗi phiên mở
      // Hồ sơ) — không để trạng thái này nằm im trong box.
      if (s.kind === 'ready' && s.user.emailVerified === false && !verifyPrompted) {
        verifyPrompted = true;
        // Ưu tiên luồng MÃ SỐ: chưa có cờ xác minh mã thì mở màn hình
        // nhập mã (trong đó có nút rơi về cách bấm link); có cờ rồi
        // thì thôi, không nhắc nữa.
        void (async () => {
          const flagged = await getOtpVerifiedFlag().catch(() => false);
          if (!flagged) {
            const em = s.user.email ?? '';
            openOtpGate({
              email: em,
              onVerified: () => paint(getSyncState()),
              onWrongEmail: goRegisterForm,
              onFallbackLink: () => openVerifyModal(em),
            });
          }
        })();
      }
      if (s.kind === 'ready' && s.note && s.note.startsWith('Đã tải dữ liệu từ mây')) {
        void (async () => {
          progress = await ensureProgress();
          settings = await ensureSettings();
          render();
        })();
      }
    });
  };

  // Hộp thoại xác minh email — hiện ngay sau khi đăng ký, và khi
  // tài khoản đang đăng nhập mà email chưa xác minh. Nội dung nói
  // rõ từng bước (thư chứa LINK, không có mã số) + gửi lại thư +
  // kiểm tra lại trạng thái sau khi bấm link.
  const openVerifyModal = (email: string, sent?: boolean) => {
    closeModal();
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.style.zIndex = '70';
    backdrop.innerHTML = `
      <div class="modal-card" role="dialog" aria-modal="true" aria-label="Xác minh email" style="width:min(420px, calc(100vw - 32px));max-width:calc(100vw - 32px);text-align:center;">
        <img src="bao/bao-clay.webp" alt="Bao" style="width:96px;height:96px;object-fit:contain;display:block;margin:0 auto 10px;" />
        <h2 style="margin:0 0 6px;">Xác minh email của bạn 📧</h2>
        <p style="margin:0 0 14px;font-size:14px;color:var(--ink-muted);line-height:1.6;">${sent === false ? 'Tài khoản đã tạo xong, nhưng thư xác minh chưa gửi đi được.' : 'Đã gửi thư xác minh tới'} <strong>${escapeHtml(email)}</strong>. Mở hộp thư và <strong>bấm vào đường link trong thư</strong> để kích hoạt tài khoản (đây là cách dự phòng — cách chính là nhập mã 6 số trong thư ngay trong app; nhớ kiểm tra cả mục Spam/Thư rác).</p>
        <button type="button" class="btn btn-review" data-vfy-check style="width:100%;margin-bottom:10px;">Đã bấm link rồi — kiểm tra lại</button>
        <button type="button" class="btn btn-soft" data-vfy-resend style="width:100%;margin-bottom:10px;">Gửi lại thư xác minh</button>
        <div data-vfy-msg style="font-size:13px;font-weight:700;min-height:18px;color:var(--comm-ink);"></div>
        <div style="border-top:1.5px dashed var(--border);margin-top:12px;padding-top:12px;">
          <button type="button" class="btn btn-soft" data-vfy-later style="width:100%;">Để sau — vào học trước</button>
        </div>
      </div>`;
    document.body.appendChild(backdrop);
    modalEl = backdrop;
    const vmsg = () => backdrop.querySelector('[data-vfy-msg]') as HTMLElement | null;
    backdrop.querySelector('[data-vfy-check]')?.addEventListener('click', async () => {
      try {
        const ok = await refreshEmailVerified();
        if (ok) {
          closeModal();
        } else {
          const m = vmsg();
          if (m) m.textContent = 'Chưa thấy xác nhận — đợi thư về rồi bấm link trong thư trước nhé.';
        }
      } catch (e) {
        const m = vmsg();
        if (m) m.textContent = cloudErrVi(e);
      }
    });
    backdrop.querySelector('[data-vfy-resend]')?.addEventListener('click', async () => {
      try {
        await resendVerificationEmail();
        const m = vmsg();
        if (m) m.textContent = 'Đã gửi lại thư xác minh — kiểm tra hộp thư nhé.';
      } catch (e) {
        const m = vmsg();
        if (m) m.textContent = cloudErrVi(e);
      }
    });
    backdrop.querySelector('[data-vfy-later]')?.addEventListener('click', closeModal);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal();
    });
    setKey((ev) => {
      if (ev.key === 'Escape') closeModal();
    });
  };

  const openAboutModal = () => {
    closeModal();
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal-card" role="dialog" aria-label="Giới thiệu Yubao" style="max-width:560px;max-height:86vh;overflow-y:auto;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:14px;">
          <div style="display:flex;gap:12px;align-items:center;">
            <img src="bao/bao-clay.webp" alt="Bao" style="width:56px;height:56px;object-fit:contain;" />
            <div>
              <h2 style="margin:0;">Giới thiệu Yubao</h2>
              <div style="font-size:13px;color:var(--ink-muted);font-weight:700;">yubao.online — Học tiếng Trung vui cùng Bao 🐼</div>
            </div>
          </div>
          <button type="button" class="btn btn-sm btn-soft" data-cred-close aria-label="Đóng">${iconSvg('close', 16)}</button>
        </div>

        <h3 style="margin:0 0 6px;font-size:15px;">🌏 Yubao là gì?</h3>
        <p style="margin:0 0 14px;font-size:14px;line-height:1.65;">Yubao là trang web học tiếng Trung dành riêng cho người Việt, học ngay trên trình duyệt — không cần cài app. Bạn đồng hành cùng gấu trúc <strong>Bao</strong> trong một chuyến đi xuyên Trung Quốc: vừa đi vừa học, mỗi bài học gắn với một địa danh thật, học xong là dùng được ngay trong giao tiếp hằng ngày.</p>

        <h3 style="margin:0 0 8px;font-size:15px;">📚 Bạn sẽ học được gì?</h3>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:14px;">
          <div style="padding:10px 12px;border-radius:14px;background:var(--bg);border:1.5px solid var(--border);">
            <div style="font-weight:800;font-size:13.5px;">💬 Giao tiếp</div>
            <div style="font-size:12.5px;color:var(--ink-muted);line-height:1.55;margin-top:3px;">28 chủ đề đời sống: chào hỏi, ăn uống, mua sắm, hỏi đường, du lịch… Hội thoại đóng vai cùng Bao và các bạn học, từ nào cũng có pinyin + nghĩa tiếng Việt.</div>
          </div>
          <div style="padding:10px 12px;border-radius:14px;background:var(--bg);border:1.5px solid var(--border);">
            <div style="font-weight:800;font-size:13.5px;">📖 Đọc hiểu</div>
            <div style="font-size:12.5px;color:var(--ink-muted);line-height:1.55;margin-top:3px;">Truyện ngắn theo cấp độ, viết bằng đúng vốn từ đã học — đọc tới đâu hiểu tới đó, bấm vào chữ là xem được pinyin và nghĩa.</div>
          </div>
          <div style="padding:10px 12px;border-radius:14px;background:var(--bg);border:1.5px solid var(--border);">
            <div style="font-weight:800;font-size:13.5px;">🎧 Luyện nghe</div>
            <div style="font-size:12.5px;color:var(--ink-muted);line-height:1.55;margin-top:3px;">Nghe từng câu có giọng đọc sẵn, nghe — chọn câu, nghe — chép lại; tua chậm được khi chưa nghe rõ.</div>
          </div>
          <div style="padding:10px 12px;border-radius:14px;background:var(--bg);border:1.5px solid var(--border);">
            <div style="font-weight:800;font-size:13.5px;">✍️ Viết chữ Hán</div>
            <div style="font-size:12.5px;color:var(--ink-muted);line-height:1.55;margin-top:3px;">Tập viết theo từng nét với hướng dẫn thứ tự nét và chấm nét tự động — nhớ chữ bằng tay, không chỉ nhìn.</div>
          </div>
        </div>

        <h3 style="margin:0 0 6px;font-size:15px;">🗺️ Hành trình 34 ngày</h3>
        <p style="margin:0 0 14px;font-size:14px;line-height:1.65;">Bản đồ Trung Quốc với <strong>34 địa điểm thật</strong> chia 8 chặng, đi từ Quảng Châu, Quế Lâm lên Thành Đô, Tây An, Hàng Châu, Thượng Hải… và về đích ở Lhasa trên nóc nhà thế giới. Mỗi ngày mở một địa điểm, học một bài; học xong ngày cuối, chế độ Ôn tập nhanh sẽ giúp bạn lướt lại toàn bộ những gì đã học để nhớ thật lâu.</p>

        <h3 style="margin:0 0 6px;font-size:15px;">🎋 Tiệm của Bao & Xu Tre</h3>
        <p style="margin:0 0 14px;font-size:14px;line-height:1.65;">Học chăm là có <strong>Xu Tre</strong> để sắm đồ trong Tiệm: 70 món gồm mũ, kính, quần áo, giày, đồ cầm tay, xe và nhà. Món nào mua xong cũng <strong>mặc và gắn được thật lên Bao</strong> — phối nhiều món cùng lúc, hiện ở khắp nơi: bản đồ, bài học và hồ sơ.</p>

        <h3 style="margin:0 0 6px;font-size:15px;">👤 Tài khoản & dữ liệu của bạn</h3>
        <p style="margin:0 0 14px;font-size:14px;line-height:1.65;">Không cần tài khoản vẫn học được ngay (chế độ khách, dữ liệu lưu trên máy). Đăng nhập bằng Google hoặc email thì tiến độ được <strong>đồng bộ lên mây theo đúng tài khoản của bạn</strong> — mỗi tài khoản một ngăn dữ liệu riêng, đổi điện thoại hay cập nhật web cũng không mất. Không có mạng vẫn học offline bình thường, và bạn luôn xuất/nhập được file sao lưu trong mục Cài đặt.</p>

        <h3 style="margin:0 0 6px;font-size:15px;">📬 Liên hệ & góp ý</h3>
        <p style="margin:0 0 14px;font-size:14px;line-height:1.65;">Thấy lỗi, muốn góp ý bài học hay xin mã quà cho lớp học — cứ gửi thư về <a href="mailto:nihao@yubao.online" style="color:var(--comm-ink);font-weight:700;">nihao@yubao.online</a>, đội Yubao đọc hết và trả lời sớm nhất có thể.</p>

        <h3 style="margin:0 0 8px;font-size:15px;">📜 Nguồn dữ liệu mở</h3>
        <ul style="padding-left:18px;margin:0 0 16px;display:flex;flex-direction:column;gap:8px;font-size:13.5px;line-height:1.55;">
          <li><strong>CC-CEDICT:</strong> Dữ liệu từ điển tiếng Trung mở theo giấy phép <strong>CC BY-SA 4.0</strong>.</li>
          <li><strong>Tatoeba:</strong> Câu ví dụ ngữ liệu mở theo giấy phép <strong>CC BY 2.0 FR</strong> (chỉ dùng dữ liệu câu).</li>
          <li><strong>Arphic Technology + Make Me A Hanzi + hanzi-writer-data:</strong> Dữ liệu nét chữ theo <strong>Arphic Public License</strong> & <strong>LGPL v3+</strong>.</li>
          <li><strong>Danh sách từ vựng cộng đồng (drkameleon):</strong> Dùng làm khung cấp độ nội bộ theo giấy phép <strong>MIT</strong>.</li>
          <li><strong>Audio:</strong> Tổng hợp sẵn cho toàn bộ bài học, không dùng audio bên ngoài lúc chạy.</li>
        </ul>

        <button type="button" class="btn btn-soft" data-about-back style="width:100%;">← Quay lại Cài đặt</button>
      </div>
    `;
    document.body.appendChild(backdrop);
    modalEl = backdrop;
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal();
    });
    backdrop.querySelector('[data-cred-close]')?.addEventListener('click', closeModal);
    backdrop.querySelector('[data-about-back]')?.addEventListener('click', () => openSettingsModal());
    setKey((ev) => {
      if (ev.key === 'Escape') closeModal();
    });
  };

  const openSettingsModal = () => {
    closeModal();
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal-card" role="dialog" aria-label="Cài đặt" style="max-width:560px;max-height:86vh;overflow-y:auto;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
          <h2 style="margin:0;display:flex;align-items:center;gap:8px;">${iconSvg('settings', 22)} Cài đặt</h2>
          <button type="button" class="btn btn-sm btn-soft" data-set-close aria-label="Đóng cài đặt">${iconSvg('close', 16)}</button>
        </div>

        <h3 style="margin:0 0 10px;font-size:15px;">👤 Tên của bạn</h3>
        <p style="margin:0 0 10px;font-size:13.5px;color:var(--ink-muted);">Tên hiện tại: <strong data-rename-current style="color:var(--ink);">${escapeHtml(settings.learnerName)}</strong> · 🎋 <span data-rename-balance>${getCoins(progress)}</span> Xu Tre. Đổi tên tốn ${NAME_CHANGE_COST} Xu Tre mỗi lần.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <input type="text" data-rename-input placeholder="Nhập tên mới…" aria-label="Tên mới" autocomplete="off" maxlength="40" style="flex:1;min-width:160px;font-size:15px;font-weight:700;border:1.5px solid var(--border);border-radius:12px;padding:8px 12px;background:var(--bg);" />
          <button type="button" class="btn btn-review" data-rename-btn disabled>Đổi tên · ${NAME_CHANGE_COST} Xu Tre</button>
        </div>
        <div data-rename-confirm hidden style="margin-top:10px;padding:10px 12px;border-radius:12px;background:var(--review-soft);border:1.5px solid var(--review);">
          <p data-rename-confirm-text style="margin:0 0 8px;font-size:13.5px;font-weight:700;"></p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm btn-review" data-rename-yes>Đồng ý đổi tên</button>
            <button type="button" class="btn btn-sm btn-soft" data-rename-no>Huỷ</button>
          </div>
        </div>
        <div data-rename-msg style="font-size:13px;font-weight:700;margin-top:8px;"></div>

        <h3 style="margin:20px 0 10px;font-size:15px;">☁️ Tài khoản & Lưu trữ đám mây</h3>
        <div data-cloud-box></div>

        <h3 style="margin:20px 0 8px;font-size:15px;">🎁 Mã quà tặng</h3>
        <p style="margin:0 0 10px;font-size:13.5px;color:var(--ink-muted);">Có mã quà từ bạn bè hay thầy cô? Nhập vào đây để nhận Xu Tre mua đồ cho Bao. Mỗi mã dùng được 1 lần.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <input type="text" data-gift-code placeholder="Nhập mã quà…" aria-label="Mã quà tặng" autocomplete="off" autocapitalize="none" spellcheck="false" style="flex:1;min-width:160px;font-size:15px;font-weight:700;border:1.5px solid var(--border);border-radius:12px;padding:8px 12px;background:var(--bg);" />
          <button type="button" class="btn btn-review" data-redeem-code disabled>Nhận quà</button>
        </div>
        <div data-gift-msg style="font-size:13px;font-weight:700;margin-top:8px;"></div>

        <h3 style="margin:20px 0 10px;font-size:15px;">🎛️ Tuỳ chỉnh cách học</h3>
        <div style="display:flex;flex-direction:column;gap:10px;">
          <div>
            <div style="font-size:13px;font-weight:700;margin-bottom:4px;">Pinyin mặc định</div>
            <div class="segmented">
              <button type="button" data-set-py="all" aria-pressed="${settings.pinyinMode === 'all'}">Tất cả</button>
              <button type="button" data-set-py="new" aria-pressed="${settings.pinyinMode === 'new'}">Từ mới</button>
              <button type="button" data-set-py="off" aria-pressed="${settings.pinyinMode === 'off'}">Tắt</button>
            </div>
          </div>
          <div>
            <div style="font-size:13px;font-weight:700;margin-bottom:4px;">Cỡ chữ Hán</div>
            <div class="segmented">
              <button type="button" data-set-hz="sm" aria-pressed="${settings.hanziSize === 'sm'}">Vừa</button>
              <button type="button" data-set-hz="md" aria-pressed="${settings.hanziSize === 'md'}">Lớn</button>
              <button type="button" data-set-hz="lg" aria-pressed="${settings.hanziSize === 'lg'}">Rất lớn</button>
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm ${settings.sfxEnabled ? 'btn-read' : 'btn-soft'}" data-toggle-sfx>Âm thanh: ${settings.sfxEnabled ? 'Bật' : 'Tắt'}</button>
            <button type="button" class="btn btn-sm ${settings.reducedMotion ? 'btn-read' : 'btn-soft'}" data-toggle-motion>Giảm chuyển động: ${settings.reducedMotion ? 'Bật' : 'Tắt'}</button>
            <button type="button" class="btn btn-sm ${settings.hideViShowPinyin ? 'btn-read' : 'btn-soft'}" data-toggle-hidevi>Ẩn nghĩa · hiện pinyin: ${settings.hideViShowPinyin ? 'Bật' : 'Tắt'}</button>
          </div>
        </div>

        <h3 style="margin:20px 0 10px;font-size:15px;">💾 Dữ liệu & Sao lưu</h3>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-sm btn-vocab" data-export-json>Xuất tiến độ (JSON)</button>
          <label class="btn btn-sm btn-soft" style="cursor:pointer;">
            Nhập tiến độ (JSON)
            <input type="file" accept="application/json" data-import-json style="display:none;" />
          </label>
        </div>
        <div data-backup-msg style="font-size:13px;font-weight:700;margin-top:8px;"></div>

        <div style="border-top:1.5px dashed var(--border);margin-top:20px;padding-top:14px;display:flex;flex-direction:column;gap:8px;">
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm btn-soft" data-set-legal="privacy" style="flex:1;">🔒 Chính sách bảo mật</button>
            <button type="button" class="btn btn-sm btn-soft" data-set-legal="terms" style="flex:1;">📜 Điều khoản</button>
            <button type="button" class="btn btn-sm btn-soft" data-set-legal="refund" style="flex:1;">💳 Hoàn tiền</button>
          </div>
          <button type="button" class="btn btn-soft" data-open-credits style="width:100%;">Giới thiệu Yubao & Giấy phép dữ liệu</button>
        </div>

        <div style="border-top:1.5px dashed rgba(217,4,41,.28);margin-top:16px;padding-top:14px;">
          <div style="font-weight:800;font-size:14px;color:#b91c1c;margin-bottom:4px;">⚠️ Vùng nguy hiểm — Xóa tài khoản vĩnh viễn</div>
          <p style="margin:0 0 8px;font-size:12.5px;color:var(--ink-muted);line-height:1.5;">
            Xóa toàn bộ tiến độ đồng bộ đám mây và gỡ bỏ tài khoản đăng nhập. Hành động này không thể hoàn tác.
          </p>
          <button type="button" class="btn btn-sm btn-soft" data-delete-acc-open style="border-color:#dc2626;color:#b91c1c;">Xóa tài khoản vĩnh viễn…</button>
          <div data-delete-acc-box hidden style="margin-top:10px;padding:10px 12px;border-radius:12px;background:#fef2f2;border:1.5px solid #dc2626;">
            <div style="font-size:13px;font-weight:700;color:#991b1b;margin-bottom:8px;">Nhập chữ <code>XOA</code> để xác nhận xóa vĩnh viễn tài khoản của bạn:</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <input type="text" data-delete-acc-input placeholder="Gõ XOA…" autocomplete="off" style="flex:1;min-width:120px;padding:6px 10px;border-radius:10px;border:1.5px solid #dc2626;font-weight:800;" />
              <button type="button" class="btn btn-sm" data-delete-acc-confirm style="background:#dc2626;color:#fff;border-color:#991b1b;">Xác nhận xóa</button>
            </div>
            <div data-delete-acc-msg style="font-size:12.5px;font-weight:700;margin-top:6px;color:#991b1b;"></div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(backdrop);
    modalEl = backdrop;
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal();
    });
    backdrop.querySelector('[data-set-close]')?.addEventListener('click', closeModal);
    setKey((ev) => {
      if (ev.key === 'Escape') closeModal();
    });

    wireCloudBox(backdrop);

    // ---- Đổi tên tốn 99 Xu Tre: bấm Đổi tên → kiểm trước bằng
    // planNameChange (rỗng/trùng/thiếu Xu báo ngay, không trừ) →
    // hiện xác nhận tại chỗ → Đồng ý mới gọi renameLearner trừ tiền.
    const renameMsg = backdrop.querySelector('[data-rename-msg]') as HTMLElement | null;
    const renameConfirm = backdrop.querySelector('[data-rename-confirm]') as HTMLElement | null;
    const renameConfirmText = backdrop.querySelector(
      '[data-rename-confirm-text]'
    ) as HTMLElement | null;
    const setRenameMsg = (text: string, ok = false) => {
      if (renameMsg) {
        renameMsg.style.color = ok ? 'var(--read-ink)' : 'var(--comm-ink)';
        renameMsg.textContent = text;
      }
    };
    let pendingRename = '';
    backdrop.querySelector('[data-rename-btn]')?.addEventListener('click', () => {
      const input = backdrop.querySelector('[data-rename-input]') as HTMLInputElement | null;
      const raw = input?.value ?? '';
      const plan = planNameChange(settings.learnerName, raw, getCoins(progress));
      if (!plan.ok) {
        pendingRename = '';
        if (renameConfirm) renameConfirm.hidden = true;
        setRenameMsg(plan.error ?? 'Chưa đổi được tên.');
        return;
      }
      pendingRename = raw.trim();
      setRenameMsg('');
      if (renameConfirmText) {
        renameConfirmText.textContent = `Đổi tên thành "${pendingRename}" tốn ${NAME_CHANGE_COST} Xu Tre?`;
      }
      if (renameConfirm) renameConfirm.hidden = false;
    });
    backdrop.querySelector('[data-rename-no]')?.addEventListener('click', () => {
      pendingRename = '';
      if (renameConfirm) renameConfirm.hidden = true;
    });
    backdrop.querySelector('[data-rename-yes]')?.addEventListener('click', async () => {
      if (!pendingRename) return;
      const res = await renameLearner(pendingRename);
      if (renameConfirm) renameConfirm.hidden = true;
      if (res.ok) {
        progress = res.progress;
        if (res.settings) settings = res.settings;
        pendingRename = '';
        // Tên mới lên hồ sơ công khai Bạn bè (no-op nếu chưa đăng nhập).
        void refreshMyPublicProfile().catch(() => {});
        audioService.playSfx('ok');
        render();
        const cur = backdrop.querySelector('[data-rename-current]') as HTMLElement | null;
        if (cur) cur.textContent = settings.learnerName;
        const bal = backdrop.querySelector('[data-rename-balance]') as HTMLElement | null;
        if (bal) bal.textContent = String(getCoins(progress));
        const input = backdrop.querySelector('[data-rename-input]') as HTMLInputElement | null;
        if (input) input.value = '';
        setRenameMsg(
          `🎉 Đã đổi tên thành "${settings.learnerName}" (−${NAME_CHANGE_COST} Xu Tre).`,
          true
        );
      } else {
        setRenameMsg(res.error ?? 'Chưa đổi được tên.');
      }
    });

    const refresh = async (save: () => Promise<void>) => {
      await save();
      render();
      openSettingsModal();
    };
    backdrop.querySelectorAll<HTMLElement>('[data-set-py]').forEach((b) => {
      b.addEventListener('click', () =>
        void refresh(async () => {
          settings = await saveSettings({ pinyinMode: b.dataset.setPy as 'all' | 'new' | 'off' });
        }),
      );
    });
    backdrop.querySelectorAll<HTMLElement>('[data-set-hz]').forEach((b) => {
      b.addEventListener('click', () =>
        void refresh(async () => {
          settings = await saveSettings({ hanziSize: b.dataset.setHz as 'sm' | 'md' | 'lg' });
          applySettingsToDocument(settings);
        }),
      );
    });
    backdrop.querySelector('[data-toggle-sfx]')?.addEventListener('click', () =>
      void refresh(async () => {
        settings = await saveSettings({ sfxEnabled: !settings.sfxEnabled });
        applySettingsToDocument(settings);
      }),
    );
    backdrop.querySelector('[data-toggle-motion]')?.addEventListener('click', () =>
      void refresh(async () => {
        settings = await saveSettings({ reducedMotion: !settings.reducedMotion });
        applySettingsToDocument(settings);
      }),
    );
    backdrop.querySelector('[data-toggle-hidevi]')?.addEventListener('click', () =>
      void refresh(async () => {
        settings = await saveSettings({ hideViShowPinyin: !(settings.hideViShowPinyin ?? false) });
      }),
    );

    const redeemFromInput = async () => {
      const input = backdrop.querySelector<HTMLInputElement>('[data-gift-code]');
      const msg = backdrop.querySelector('[data-gift-msg]') as HTMLElement | null;
      if (!input) return;
      const res = await redeemGiftCode(input.value);
      if (res.ok) {
        progress = res.progress;
        audioService.playSfx('ok');
        render();
        if (!settings.reducedMotion) {
          confetti({ particleCount: 60, spread: 75, origin: { y: 0.7 } });
        }
        const msgAfter = backdrop.querySelector('[data-gift-msg]') as HTMLElement | null;
        if (msgAfter) {
          msgAfter.style.color = 'var(--read-lip)';
          const giftParts: string[] = [];
          if (res.amount) giftParts.push(`${res.amount} Xu Tre`);
          if (res.jadeAmount) giftParts.push(`${res.jadeAmount} Ngọc Tre`);
          msgAfter.textContent = `🎉 Nhận được ${giftParts.join(' + ') || 'quà'}! Vào Tiệm sắm đồ cho Bao thôi nào.`;
        }
      } else if (msg) {
        msg.style.color = 'var(--comm-ink)';
        msg.textContent = res.error ?? 'Mã chưa đúng, kiểm tra lại nhé.';
      }
    };
    const renameInputEl = backdrop.querySelector<HTMLInputElement>('[data-rename-input]');
    const renameBtnEl = backdrop.querySelector<HTMLButtonElement>('[data-rename-btn]');
    const syncRenameBtn = () => {
      if (renameBtnEl && renameInputEl) renameBtnEl.disabled = !renameInputEl.value.trim();
    };
    renameInputEl?.addEventListener('input', syncRenameBtn);
    syncRenameBtn();

    const giftInputEl = backdrop.querySelector<HTMLInputElement>('[data-gift-code]');
    const giftBtnEl = backdrop.querySelector<HTMLButtonElement>('[data-redeem-code]');
    const syncGiftBtn = () => {
      if (giftBtnEl && giftInputEl) giftBtnEl.disabled = !giftInputEl.value.trim();
    };
    giftInputEl?.addEventListener('input', syncGiftBtn);
    syncGiftBtn();

    backdrop.querySelector('[data-redeem-code]')?.addEventListener('click', redeemFromInput);
    backdrop.querySelector<HTMLInputElement>('[data-gift-code]')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        void redeemFromInput();
      }
    });

    backdrop.querySelector('[data-export-json]')?.addEventListener('click', async () => {
      const raw = await exportBackupJson();
      const blob = new Blob([raw], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `yubao-tien-do-${todayIsoDate()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      const msg = backdrop.querySelector('[data-backup-msg]') as HTMLElement | null;
      if (msg) msg.textContent = 'Đã xuất file tiến độ JSON.';
    });

    backdrop.querySelector<HTMLInputElement>('[data-import-json]')?.addEventListener('change', async (e) => {
      const file = (e.currentTarget as HTMLInputElement).files?.[0];
      if (!file) return;
      const text = await file.text();
      const confirmed = window.confirm('Nhập file sẽ tự động sao lưu bản hiện tại rồi ghi đè dữ liệu. Tiếp tục?');
      if (!confirmed) return;
      const res = await importBackupJson(text);
      const msg = backdrop.querySelector('[data-backup-msg]') as HTMLElement | null;
      if (res.ok) {
        progress = await ensureProgress();
        settings = await ensureSettings();
        applySettingsToDocument(settings);
        render();
        const msgAfter = backdrop.querySelector('[data-backup-msg]') as HTMLElement | null;
        if (msgAfter) msgAfter.textContent = 'Đã khôi phục tiến độ thành công!';
      } else if (msg) {
        msg.style.color = 'var(--comm-ink)';
        msg.textContent = res.error ?? 'File nhập bị lỗi.';
      }
    });

    backdrop.querySelector('[data-open-credits]')?.addEventListener('click', () => openAboutModal());
    backdrop.querySelectorAll<HTMLElement>('[data-set-legal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openLegalModal(btn.dataset.setLegal as LegalDocKind);
      });
    });
    const delBox = backdrop.querySelector('[data-delete-acc-box]') as HTMLElement | null;
    const delMsg = backdrop.querySelector('[data-delete-acc-msg]') as HTMLElement | null;
    backdrop.querySelector('[data-delete-acc-open]')?.addEventListener('click', () => {
      if (delBox) delBox.hidden = !delBox.hidden;
    });
    backdrop.querySelector('[data-delete-acc-confirm]')?.addEventListener('click', async () => {
      const inp = backdrop.querySelector('[data-delete-acc-input]') as HTMLInputElement | null;
      if ((inp?.value ?? '').trim().toUpperCase() !== 'XOA') {
        if (delMsg) delMsg.textContent = 'Vui lòng gõ chính xác chữ XOA để xác nhận.';
        return;
      }
      if (delMsg) delMsg.textContent = 'Đang xóa tài khoản và dữ liệu đám mây…';
      const res = await deleteCurrentAccount();
      if (res.ok) {
        closeModal();
        progress = await ensureProgress();
        render();
      } else if (delMsg) {
        delMsg.textContent = res.error ?? 'Chưa xóa được tài khoản.';
      }
    });
  };

  render();
  try {
    if (sessionStorage.getItem('baobao-open-settings')) {
      sessionStorage.removeItem('baobao-open-settings');
      openSettingsModal();
    }
  } catch {
    // sessionStorage bị chặn thì bỏ qua — nút Cài đặt vẫn còn sự kiện
  }
  const onOpenSettings = () => openSettingsModal();
  window.addEventListener('baobao-open-settings', onOpenSettings);
  // Đăng nhập/đăng xuất xong, cloudSync hoán đổi ngăn dữ liệu và phát sự
  // kiện này: nạp lại tiến độ của đúng chủ hiện tại rồi vẽ lại toàn màn —
  // tránh lỗi đăng xuất rồi mà hồ sơ vẫn hiện dữ liệu của tài khoản cũ.
  const onAccountChanged = async () => {
    progress = await ensureProgress();
    settings = await ensureSettings();
    render();
  };
  window.addEventListener('baobao-account-changed', onAccountChanged);
  return () => {
    window.removeEventListener('baobao-open-settings', onOpenSettings);
    window.removeEventListener('baobao-account-changed', onAccountChanged);
    profileStage3d?.dispose();
    profileStage3d = null;
    if (cloudUnsub) cloudUnsub();
    if (friendsUnsub) friendsUnsub();
    closeModal();
  };
}
