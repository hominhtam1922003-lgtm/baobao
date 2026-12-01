import confetti from 'canvas-confetti';
import { renderAppShell } from '../components/AppShell';
import {
  createBao3DStage,
  loadSavedChromas,
  type Bao3DStageHandle,
} from '../components/Bao3DStage';
import { openLegalModal } from '../components/LegalModal';
import { audioService } from '../services/audioPlayer';

function navigateToLogin(): void {
  try {
    sessionStorage.setItem('baobao-open-settings', '1');
  } catch {
    // ignore
  }
  window.location.hash = '#/profile';
}
import {
  cancelOrder,
  createBillingOrder,
  fetchBillingWallet,
  isOrderExpired,
  pollBillingOrderStatus,
  type CreateOrderResult,
  type ServerBillingWallet,
} from '../services/billingApi';
import { getFirebaseIdToken, isGuest, onSyncState } from '../services/cloudSync';
import type { BaoWardrobe } from '../services/db';
import {
  BILLING_PACKS,
  computePassProgress,
  formatVnd,
  getCurrentSeasonMeta,
  getTodayYmdVn,
  MOON_SET_ITEM_IDS,
  MOON_SET_SHOWCASE_WARDROBE,
  PASS_MAX_LEVEL,
  PASS_XP_PER_LEVEL,
  SEASON_PASS_TIERS,
  type BillingPackSpec,
  type PassRewardSpec,
} from '../services/seasonPass';
import { getJadeCoins, isStudyPassActive } from '../services/shopApi';
import { getOwnedItemIds, getShopItem, resolveWardrobe } from '../services/shopCatalog';
import {
  checkinSeasonPassDaily,
  claimSeasonPassTier,
  ensureProgress,
  ensureSettings,
  getCoins,
  syncWalletIntoProgress,
} from '../services/srsEngine';
import { buildDynamicVietQrPayload, renderQrSvg } from '../services/vietqr';
import { escapeHtml } from '../utils/html';

type PassTab = 'pass' | 'topup' | 'perks';

function rewardLabel(r: PassRewardSpec): { emoji: string; line1: string; line2?: string; isSetPiece?: boolean } {
  if (r.itemId) {
    const it = getShopItem(r.itemId);
    const extra = r.jade ? `+${r.jade} 💎` : r.xu ? `+${r.xu} 🎋` : undefined;
    return {
      emoji: '✨',
      line1: it ? it.nameVi.replace(' Nguyệt Thần', '').replace(' Hoàng Kim', '') : r.itemId,
      line2: extra,
      isSetPiece: true,
    };
  }
  if (r.freezes && r.xu) return { emoji: '🧊', line1: `+${r.freezes} Đóng băng`, line2: `+${r.xu} 🎋` };
  if (r.freezes) return { emoji: '🧊', line1: `+${r.freezes} Đóng băng` };
  if (r.xu && r.jade) return { emoji: '💎', line1: `+${r.jade} Ngọc`, line2: `+${r.xu} Xu` };
  if (r.jade) return { emoji: '💎', line1: `+${r.jade} Ngọc Tre` };
  return { emoji: '🎋', line1: `+${r.xu ?? 0} Xu Tre` };
}

export async function renderPassScreen(root: HTMLElement): Promise<() => void> {
  let progress = await ensureProgress();
  const settings = await ensureSettings();
  let activeTab: PassTab = 'pass';
  try {
    const requestedTab = sessionStorage.getItem('baobao-pass-tab');
    if (requestedTab === 'vip' || requestedTab === 'topup' || requestedTab === 'perks' || requestedTab === 'pass') {
      activeTab = requestedTab;
    }
    sessionStorage.removeItem('baobao-pass-tab');
  } catch {
    // ignore
  }
  let wallet: ServerBillingWallet | null = null;
  let activeGateway: 'payos' | 'sepay' | null = null;
  let toastMsg = '';
  let toastOk = true;
  let toastTimer: number | null = null;
  let stage3d: Bao3DStageHandle | null = null;
  let previewMode: 'full-set' | 'mine' = 'full-set';
  let highlightedPieceId: string | null = null;
  let disposed = false;

  // Payment QR modal state
  let activeOrder: (CreateOrderResult & { pack: BillingPackSpec; qrSvg: string }) | null = null;
  let orderPollTimer: number | null = null;
  let countdownTimer: number | null = null;
  let creatingOrderId: string | null = null;
  let checkingOrderNow = false;

  // Xoá đơn chờ thanh toán trong lịch sử: xác nhận ngay trong hàng rồi gọi server.
  let confirmCancelOrderCode: number | null = null;
  let cancellingOrderCode: number | null = null;
  let cancelError: { orderCode: number; msg: string } | null = null;

  const setToast = (msg: string, ok = true) => {
    toastMsg = msg;
    toastOk = ok;
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastMsg = '';
      if (!disposed) render();
    }, 4200);
  };

  const stopOrderPolling = () => {
    if (orderPollTimer) {
      window.clearInterval(orderPollTimer);
      orderPollTimer = null;
    }
    if (countdownTimer) {
      window.clearInterval(countdownTimer);
      countdownTimer = null;
    }
  };

  const cancelErrorText = (error?: string): string => {
    switch (error) {
      case 'unauthorized':
        return 'Cần đăng nhập lại để xoá đơn.';
      case 'forbidden':
        return 'Đơn này không thuộc tài khoản của bạn.';
      case 'already-paid':
      case 'order-already-paid':
        return 'Đơn đã thanh toán nên không xoá được.';
      case 'invalid-order-code':
        return 'Mã đơn không hợp lệ.';
      case 'network-error':
        return 'Lỗi kết nối — thử lại sau nhé.';
      default:
        return 'Chưa xoá được đơn — thử lại sau nhé.';
    }
  };

  const formatCountdown = (expiresAtSec?: number): string => {
    if (!expiresAtSec) return '15:00';
    const rem = Math.max(0, expiresAtSec - Math.floor(Date.now() / 1000));
    const mm = String(Math.floor(rem / 60)).padStart(2, '0');
    const ss = String(rem % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  };

  const syncServerWallet = async () => {
    if (isGuest()) return;
    const idToken = await getFirebaseIdToken();
    if (!idToken || disposed) return;
    const res = await fetchBillingWallet(idToken);
    if (disposed) return;
    if (res.ok && res.wallet) {
      wallet = res.wallet;
      activeGateway = res.activeGateway ?? (res.payosEnabled ? 'payos' : res.sepayEnabled ? 'sepay' : null);
      progress = await syncWalletIntoProgress(res.wallet, res.seasonId);
      if (!disposed) render();
    }
  };

  const pollOrderOnce = async (orderCode: number, pack: BillingPackSpec, manual = false): Promise<boolean> => {
    const idToken = await getFirebaseIdToken();
    if (!idToken || disposed) return false;
    const st = await pollBillingOrderStatus(idToken, orderCode);
    if (disposed) return false;
    if (st.ok && st.status === 'paid') {
      stopOrderPolling();
      if (st.wallet) {
        wallet = st.wallet;
        progress = await syncWalletIntoProgress(st.wallet);
      }
      activeOrder = null;
      audioService.playSfx('coin');
      if (!settings.reducedMotion) {
        confetti({ particleCount: 90, spread: 85, origin: { y: 0.6 } });
      }
      setToast(`🎉 Thanh toán thành công "${pack.titleVi}"! Quyền lợi đã được cộng ngay!`, true);
      render();
      return true;
    }
    if (manual) {
      setToast('Chưa ghi nhận tiền vào MB Bank — nếu bạn vừa chuyển, chờ thêm 3–5 giây rồi bấm lại nhé!', true);
      render();
    }
    return false;
  };

  const startOrderPolling = (orderCode: number, pack: BillingPackSpec) => {
    stopOrderPolling();
    orderPollTimer = window.setInterval(() => {
      void pollOrderOnce(orderCode, pack, false);
    }, 3000);
    countdownTimer = window.setInterval(() => {
      if (!activeOrder || disposed) {
        stopOrderPolling();
        return;
      }
      const el = root.querySelector<HTMLElement>('[data-order-countdown]');
      if (el) {
        el.textContent = formatCountdown(activeOrder.expiresAt);
      }
    }, 1000);
  };

  const render = () => {
    const season = getCurrentSeasonMeta();
    const todayVn = getTodayYmdVn();
    const guest = isGuest();
    const coins = getCoins(progress);
    const jade = wallet ? wallet.jadeCoins : getJadeCoins(progress);
    const passActive =
      !!wallet?.passSeasons?.[season.seasonId] || isStudyPassActive(progress);
    const serverBonusXp = Number(wallet?.passBonusXp?.[season.seasonId] ?? 0);
    const localPassXp = progress.passSeasonId === season.seasonId ? (progress.passXp ?? 0) : 0;
    const totalPassXp = localPassXp + serverBonusXp;
    const passProg = computePassProgress(totalPassXp);

    const claimedFree = new Set<number>([
      ...(progress.passSeasonId === season.seasonId ? (progress.passClaimedFree ?? []) : []),
      ...(wallet?.claimedFree?.[season.seasonId] ?? []),
    ]);
    const claimedPaid = new Set<number>([
      ...(progress.passSeasonId === season.seasonId ? (progress.passClaimedPaid ?? []) : []),
      ...(wallet?.claimedPaid?.[season.seasonId] ?? []),
    ]);
    const checkedInToday =
      (progress.passCheckinDates ?? []).includes(todayVn) ||
      (wallet?.checkinDates ?? []).includes(todayVn);

    const owned = getOwnedItemIds(progress);
    const ownedMoonCount = MOON_SET_ITEM_IDS.filter((id) => owned.has(id)).length;

    const showcaseWardrobe: BaoWardrobe =
      previewMode === 'full-set'
        ? { ...MOON_SET_SHOWCASE_WARDROBE }
        : resolveWardrobe(progress);
    if (highlightedPieceId) {
      const sp = getShopItem(highlightedPieceId);
      if (sp) showcaseWardrobe[sp.slot] = sp.id;
    }

    const body = renderAppShell({
      root,
      activeTab: 'pass',
      title: 'Sổ Mùa & Nạp Ngọc Tre',
      progress,
      settings,
    });

    const passPack = BILLING_PACKS[0];
    const jadePacks = BILLING_PACKS.filter((p) => p.kind === 'jade');

    body.innerHTML = `
      ${
        toastMsg
          ? `<div class="shop-toast ${toastOk ? 'is-ok' : 'is-err'}" role="status">${escapeHtml(toastMsg)}</div>`
          : ''
      }

      <section class="clay-card pass-hero">
        <div class="pass-hero-left">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
            <span class="chip" style="background:linear-gradient(135deg,#262A56,#3F37C9);color:#FFD166;border-color:#FFD166;font-size:12px;">
              🌙 ${escapeHtml(season.titleZh)} · Còn ${season.daysRemaining} ngày
            </span>
            <span class="chip" style="background:${passActive ? 'var(--read-soft)' : 'var(--review-soft)'};border-color:${passActive ? 'var(--read)' : 'var(--review)'};font-size:12px;">
              ${passActive ? '✅ Đã mở Pass Tháng' : '🎟️ Chưa mở Pass Tháng'}
            </span>
          </div>

          <h2 style="margin:0;font-size:22px;font-weight:800;line-height:1.25;">${escapeHtml(season.titleVi)}</h2>
          <p style="margin:6px 0 12px;font-size:13.5px;color:var(--ink-muted);line-height:1.55;">
            Học bài & điểm danh mỗi ngày để lên cấp Sổ Mùa! Hàng trên nhận <b>quà miễn phí</b>, hàng dưới mở khóa <b>Pass Tháng</b> nhận cả <b>Xu Tre + Ngọc Tre</b> và ghép trọn <b>Full Set 5 món 3D Nguyệt Thần (${ownedMoonCount}/5)</b>.
          </p>

          <div class="pass-level-box">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
              <strong style="font-size:15px;">⭐ Cấp Sổ Mùa ${passProg.level}/${PASS_MAX_LEVEL}</strong>
              <span style="font-size:12.5px;font-weight:700;color:var(--ink-muted);">
                ${passProg.level >= PASS_MAX_LEVEL ? 'Đã đạt cấp tối đa!' : `${passProg.xpInLevel}/${PASS_XP_PER_LEVEL} XP lên cấp ${passProg.level + 1}`}
              </span>
            </div>
            <div class="progress-track" style="height:12px;">
              <div class="progress-fill" style="--p:${passProg.pct / 100};background:linear-gradient(90deg,#FFC531,#FF6B81);"></div>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:10px;">
              <div style="display:flex;gap:8px;flex-wrap:wrap;font-size:13px;font-weight:800;">
                <span class="chip coin-chip" style="padding:4px 10px;">🎋 ${coins} Xu Tre</span>
                <span class="chip jade-chip" style="padding:4px 10px;">💎 ${jade} Ngọc Tre</span>
              </div>
              <button type="button" class="btn btn-sm ${checkedInToday ? 'btn-soft' : 'btn-read'}" data-pass-checkin ${checkedInToday ? 'disabled' : ''}>
                ${checkedInToday ? '✅ Đã điểm danh hôm nay' : passActive ? '📅 Điểm danh (+25 Xu, +5 💎, +30 XP)' : '📅 Điểm danh hôm nay (+15 Xu, +30 XP)'}
              </button>
            </div>
          </div>

          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;">
            ${
              !passActive
                ? `<button type="button" class="btn btn-comm" data-buy-pack="pass-monthly" ${creatingOrderId ? 'disabled' : ''}>
                    🎟️ Mở Pass Tháng — ${formatVnd(passPack.amountVnd)}
                  </button>`
                : `<span class="btn btn-sm btn-read" style="pointer-events:none;">👑 Pass Tháng đang hoạt động</span>`
            }
            <button type="button" class="btn btn-sm btn-soft" data-switch-tab="topup">💎 Nạp Ngọc Tre</button>
          </div>
        </div>

        <div class="pass-hero-right">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;">
            <span style="font-size:12px;font-weight:800;color:var(--ink-muted);">🐼 Xem trước 3D Full Set Nguyệt Thần</span>
            <div style="display:flex;gap:4px;">
              <button type="button" class="btn btn-sm ${previewMode === 'full-set' ? 'btn-comm' : 'btn-soft'}" data-preview-mode="full-set" style="padding:4px 8px;font-size:11.5px;">Full Set</button>
              <button type="button" class="btn btn-sm ${previewMode === 'mine' ? 'btn-comm' : 'btn-soft'}" data-preview-mode="mine" style="padding:4px 8px;font-size:11.5px;">Bao của tôi</button>
            </div>
          </div>
          <div data-pass-bao-3d style="width:100%;"></div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;justify-content:center;margin-top:8px;">
            ${MOON_SET_ITEM_IDS.map((id, idx) => {
              const it = getShopItem(id);
              const isOwned = owned.has(id);
              return `<button type="button" data-preview-piece="${id}" class="chip" style="cursor:pointer;font-size:11.5px;padding:4px 8px;background:${isOwned ? 'var(--read-soft)' : 'var(--bg)'};border-color:${highlightedPieceId === id ? 'var(--comm)' : 'var(--border)'};">
                ${isOwned ? '✓' : `${idx + 1}/5`} ${escapeHtml(it?.nameVi.replace(' Nguyệt Thần', '').replace(' Hoàng Kim', '') ?? id)}
              </button>`;
            }).join('')}
          </div>
        </div>
      </section>

      <div class="pass-tabs" role="tablist" aria-label="Mục Sổ Mùa và Nạp Ngọc Tre">
        <button type="button" role="tab" aria-selected="${activeTab === 'pass'}" class="btn ${activeTab === 'pass' ? 'btn-comm' : 'btn-soft'}" data-switch-tab="pass">🎟️ Sổ Mùa (15 mốc)</button>
        <button type="button" role="tab" aria-selected="${activeTab === 'topup'}" class="btn ${activeTab === 'topup' ? 'btn-comm' : 'btn-soft'}" data-switch-tab="topup">💎 Nạp Ngọc Tre (VietQR)</button>
        <button type="button" role="tab" aria-selected="${activeTab === 'perks'}" class="btn ${activeTab === 'perks' ? 'btn-comm' : 'btn-soft'}" data-switch-tab="perks">📜 Quyền lợi & Minh bạch</button>
      </div>

      ${
        activeTab === 'pass'
          ? `
        <section class="clay-card" style="padding:16px 18px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
            <div>
              <div style="font-weight:800;font-size:16px;">🎁 Lộ trình Quà Sổ Mùa — Kéo ngang xem đủ 15 mốc</div>
              <div style="font-size:12.5px;color:var(--ink-muted);">Hàng trên: Quà Miễn Phí (680 Xu + 30 Ngọc + 1 Đóng băng) · Hàng dưới: Pass Tháng (1.300 Xu + 260 Ngọc + Full Set 5 món 3D)</div>
            </div>
            ${guest ? `<button type="button" class="btn btn-sm btn-comm" data-open-login>Đăng nhập để nhận quà</button>` : ''}
          </div>

          <div class="pass-track-scroller">
            <div class="pass-track-grid">
              <div class="pass-track-labels">
                <div class="pass-row-head is-free">🎁 Quà Miễn Phí</div>
                <div class="pass-row-axis">Cấp</div>
                <div class="pass-row-head is-paid">👑 Quà Pass Tháng</div>
              </div>
              ${SEASON_PASS_TIERS.map((tier) => {
                const unlocked = passProg.level >= tier.level;
                const freeDone = claimedFree.has(tier.level);
                const paidDone = claimedPaid.has(tier.level);
                const freeLbl = rewardLabel(tier.free);
                const paidLbl = rewardLabel(tier.paid);
                return `
                  <div class="pass-tier-col ${unlocked ? 'is-unlocked' : ''}">
                    <div class="pass-cell is-free ${freeDone ? 'is-claimed' : unlocked ? 'is-claimable' : 'is-locked'}">
                      <div class="pass-cell-emoji">${freeLbl.emoji}</div>
                      <div class="pass-cell-title">${escapeHtml(freeLbl.line1)}</div>
                      ${freeLbl.line2 ? `<div class="pass-cell-sub">${escapeHtml(freeLbl.line2)}</div>` : ''}
                      ${
                        freeDone
                          ? `<span class="pass-pill is-done">✓ Đã nhận</span>`
                          : unlocked
                            ? `<button type="button" class="pass-claim-btn" data-claim-tier="${tier.level}" data-claim-track="free">Nhận</button>`
                            : `<span class="pass-pill">Cấp ${tier.level}</span>`
                      }
                    </div>

                    <div class="pass-level-node ${unlocked ? 'is-reached' : ''}">${tier.level}</div>

                    <div class="pass-cell is-paid ${paidLbl.isSetPiece ? 'is-featured' : ''} ${paidDone ? 'is-claimed' : unlocked && passActive ? 'is-claimable' : 'is-locked'}">
                      ${paidLbl.isSetPiece ? `<span class="pass-set-tag">SET 3D</span>` : ''}
                      <div class="pass-cell-emoji">${paidLbl.emoji}</div>
                      <div class="pass-cell-title">${escapeHtml(paidLbl.line1)}</div>
                      ${paidLbl.line2 ? `<div class="pass-cell-sub">${escapeHtml(paidLbl.line2)}</div>` : ''}
                      ${
                        paidDone
                          ? `<span class="pass-pill is-done">✓ Đã nhận</span>`
                          : !passActive
                            ? `<button type="button" class="pass-claim-btn is-lock" data-buy-pack="pass-monthly">🔒 Mở Pass</button>`
                            : unlocked
                              ? `<button type="button" class="pass-claim-btn is-gold" data-claim-tier="${tier.level}" data-claim-track="paid">Nhận Pass</button>`
                              : `<span class="pass-pill">Cấp ${tier.level}</span>`
                      }
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </section>
      `
          : activeTab === 'topup'
            ? `
        <section class="clay-card" style="padding:18px 20px;margin-bottom:16px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
            <div>
              <h3 style="margin:0;font-size:18px;font-weight:800;">💎 Nạp Ngọc Tre & Gói Pass Tháng qua VietQR (MB Bank)</h3>
              <p style="margin:4px 0 0;font-size:13px;color:var(--ink-muted);">
                Quét bằng mọi app Ngân hàng VN hoặc ví MoMo / ZaloPay. Mỗi đơn tự gán ID giao dịch riêng và tự cộng Ngọc Tre vào sổ cái máy chủ sau 3–10 giây.
              </p>
            </div>
            <span class="chip" style="background:${activeGateway ? 'var(--read-soft)' : 'var(--review-soft)'};font-size:12px;">
              ${
                activeGateway === 'payos'
                  ? '🟢 Tự động đối soát VietQR (PayOS — MB Bank)'
                  : activeGateway === 'sepay'
                    ? '🟢 Tự động đối soát VietQR (SePay — MB Bank)'
                    : '🟡 Sẵn sàng nhận VietQR (chờ bật khóa SePay hoặc PayOS trên Worker)'
              }
            </span>
          </div>

          <div class="jade-pack-grid">
            ${[passPack, ...jadePacks]
              .map(
                (p) => `
              <div class="jade-pack-card ${p.featured ? 'is-featured' : ''}">
                ${p.bonusTag ? `<span class="jade-pack-badge">${escapeHtml(p.bonusTag)}</span>` : ''}
                <div style="font-size:28px;margin-bottom:4px;">${p.kind === 'pass' ? '🎟️' : '💎'}</div>
                <div style="font-weight:800;font-size:15.5px;">${escapeHtml(p.titleVi)}</div>
                <p style="margin:6px 0 12px;font-size:12.5px;color:var(--ink-muted);line-height:1.45;flex:1;">${escapeHtml(p.subtitleVi)}</p>
                <div style="font-size:20px;font-weight:900;color:var(--comm-ink);margin-bottom:10px;">${formatVnd(p.amountVnd)}</div>
                <button type="button" class="btn ${p.featured ? 'btn-comm' : 'btn-soft'}" style="width:100%;" data-buy-pack="${p.id}" ${creatingOrderId === p.id ? 'disabled' : ''}>
                  ${creatingOrderId === p.id ? 'Đang tạo mã QR…' : 'Thanh toán VietQR'}
                </button>
              </div>`
              )
              .join('')}
          </div>
        </section>

        <section class="clay-card" style="padding:16px 18px;">
          <div style="font-weight:800;font-size:15px;margin-bottom:10px;">🧾 Lịch sử đơn hàng trên máy chủ</div>
          ${
            wallet && wallet.orders.length > 0
              ? `<div style="display:flex;flex-direction:column;gap:8px;">
                  ${wallet.orders
                    .slice()
                    .reverse()
                    .map((o) => {
                      const expired = isOrderExpired(o);
                      const confirming = confirmCancelOrderCode === o.orderCode;
                      const cancelling = cancellingOrderCode === o.orderCode;
                      const errMsg =
                        cancelError && cancelError.orderCode === o.orderCode ? cancelError.msg : '';
                      return `
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 12px;border-radius:12px;background:var(--bg);border:1.5px solid var(--border);font-size:13px;">
                      <div>
                        <strong>${escapeHtml(o.labelVi)}</strong>
                        <div style="font-size:12px;color:var(--ink-muted);">
                          ${o.transferCode ? `Mã GD <code>${escapeHtml(o.transferCode)}</code> — ` : ''}Đơn #${o.orderCode} — ${formatVnd(o.amountVnd)}
                        </div>
                      </div>
                      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                        <span class="chip" style="font-size:12px;background:${o.status === 'paid' ? 'var(--read-soft)' : 'var(--review-soft)'};${expired ? 'opacity:.55;' : ''}">
                          ${o.status === 'paid' ? '✅ Đã thanh toán' : expired ? '⌛ Đã hết hạn' : '⏳ Chờ chuyển khoản'}
                        </span>
                        ${
                          o.status === 'pending'
                            ? confirming
                              ? `<button type="button" class="btn btn-sm btn-comm" style="padding:4px 10px;font-size:12px;" data-cancel-confirm="${o.orderCode}" ${cancelling ? 'disabled' : ''}>${cancelling ? 'Đang xoá…' : 'Xoá thật?'}</button>
                                 <button type="button" class="btn btn-sm btn-soft" style="padding:4px 10px;font-size:12px;" data-cancel-abort ${cancelling ? 'disabled' : ''}>Huỷ bỏ</button>`
                              : `<button type="button" class="btn btn-sm btn-soft" style="padding:4px 10px;font-size:12px;" data-cancel-order="${o.orderCode}">🗑️ Xoá đơn</button>`
                            : ''
                        }
                      </div>
                      ${errMsg ? `<div style="flex-basis:100%;font-size:12px;color:#D9480F;">⚠️ ${escapeHtml(errMsg)}</div>` : ''}
                    </div>`;
                    })
                    .join('')}
                </div>`
              : `<p style="margin:0;font-size:13.5px;color:var(--ink-muted);">${guest ? 'Đăng nhập để xem lịch sử giao dịch và số dư Ngọc Tre của bạn.' : 'Chưa có đơn hàng nào. Mọi giao dịch thành công đều được ký biên lai HMAC lưu tại đây.'}</p>`
          }
        </section>
      `
            : `
        <section class="clay-card" style="padding:18px 20px;">
          <h3 style="margin:0 0 10px;font-size:18px;font-weight:800;">📜 Cam kết học tập miễn phí & Quyền lợi Pass Tháng</h3>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:12px;margin-bottom:16px;">
            <div style="padding:14px;border-radius:16px;background:var(--bg);border:1.5px solid var(--border);">
              <div style="font-weight:800;font-size:15px;margin-bottom:6px;">🌱 Tài khoản Miễn Phí (Mãi mãi)</div>
              <ul style="margin:0;padding-left:18px;font-size:13.5px;line-height:1.7;color:var(--ink-muted);">
                <li>Học trọn bộ 34 ngày & 4 kỹ năng không giới hạn Tim/Năng lượng</li>
                <li>Nhận trọn 15 mốc hàng Quà Miễn Phí Sổ Mùa (680 Xu + 30 Ngọc + 1 Đóng băng)</li>
                <li>Tự kiếm Xu Tre mua 70 món trang phục 3D trong Tiệm</li>
                <li>Đồng bộ đám mây & kết bạn ghé thăm Bao 3D</li>
              </ul>
            </div>
            <div style="padding:14px;border-radius:16px;background:linear-gradient(135deg,#FFF8E6,#FFF0F5);border:2px solid #FFC531;">
              <div style="font-weight:800;font-size:15px;margin-bottom:6px;">👑 Sổ Mùa / Pass Tháng (59.000đ / 30 ngày)</div>
              <ul style="margin:0;padding-left:18px;font-size:13.5px;line-height:1.7;color:var(--ink);">
                <li>Tặng ngay <b>+60 Ngọc Tre</b> khi mở khóa</li>
                <li>Mở toàn bộ hàng dưới: <b>Full Set 5 món 3D Nguyệt Thần</b> độc quyền mùa</li>
                <li>Tổng nhận thêm <b>+260 Ngọc Tre</b>, <b>+1.300 Xu Tre</b> và <b>+2 Đóng băng chuỗi</b></li>
                <li>Điểm danh mỗi ngày thưởng thêm <b>+10 Xu Tre & +5 Ngọc Tre</b></li>
              </ul>
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm btn-soft" data-open-legal="privacy">🔒 Chính sách bảo mật</button>
            <button type="button" class="btn btn-sm btn-soft" data-open-legal="terms">📜 Điều khoản sử dụng</button>
            <button type="button" class="btn btn-sm btn-soft" data-open-legal="refund">💳 Chính sách hoàn tiền</button>
          </div>
        </section>
      `
      }

      ${
        activeOrder
          ? `
        <div class="modal-backdrop" data-close-qr-backdrop role="dialog" aria-modal="true" aria-label="Thanh toán VietQR">
          <div class="clay-card modal-card qr-pay-modal" style="max-width:450px;width:92vw;padding:20px;text-align:center;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
              <strong style="font-size:16px;">💳 Quét VietQR (${activeOrder.gateway === 'payos' ? 'PayOS' : 'SePay'} — ${escapeHtml(activeOrder.bankName || 'MB Bank')})</strong>
              <button type="button" class="btn btn-sm btn-soft" data-close-qr aria-label="Đóng">✕</button>
            </div>
            <div style="font-size:12px;color:var(--ink-muted);margin-bottom:8px;">
              Mở app Ngân hàng hoặc ví <b>MoMo / ZaloPay</b> để quét mã bên dưới (đã điền sẵn số tiền & mã giao dịch)
            </div>
            <div style="font-size:14px;font-weight:800;margin-bottom:2px;">${escapeHtml(activeOrder.pack.titleVi)}</div>
            <div style="display:flex;align-items:center;justify-content:center;gap:8px;margin-bottom:10px;">
              <span style="font-size:22px;font-weight:900;color:var(--comm-ink);">${formatVnd(activeOrder.amountVnd ?? activeOrder.pack.amountVnd)}</span>
              <span class="chip" style="font-size:11.5px;padding:3px 8px;background:var(--review-soft);">⏱ <span data-order-countdown>${formatCountdown(activeOrder.expiresAt)}</span></span>
            </div>
            ${
              activeOrder.qrSvg
                ? `<div style="width:236px;height:236px;margin:0 auto 10px;padding:6px;border-radius:16px;border:2px solid var(--border);background:#fff;display:flex;align-items:center;justify-content:center;">${activeOrder.qrSvg}</div>`
                : ''
            }
            <div style="text-align:left;background:var(--bg);border:1.5px solid var(--border);border-radius:12px;padding:10px 12px;font-size:12.5px;margin-bottom:10px;display:flex;flex-direction:column;gap:6px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                <span><b>Ngân hàng:</b> ${escapeHtml(activeOrder.bankName || 'MB Bank')}</span>
                <span><b>Chủ TK:</b> ${escapeHtml(activeOrder.accountName || 'HO MINH TAM')}</span>
              </div>
              ${
                activeOrder.accountNumber
                  ? `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                      <span><b>Số TK:</b> <code>${escapeHtml(activeOrder.accountNumber)}</code></span>
                      <button type="button" class="btn btn-sm btn-soft" style="padding:2px 8px;font-size:11.5px;" data-copy-text="${escapeHtml(activeOrder.accountNumber)}">Sao chép</button>
                    </div>`
                  : ''
              }
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                <span><b>Số tiền:</b> <code>${activeOrder.amountVnd ?? activeOrder.pack.amountVnd}</code> đ</span>
                <button type="button" class="btn btn-sm btn-soft" style="padding:2px 8px;font-size:11.5px;" data-copy-text="${activeOrder.amountVnd ?? activeOrder.pack.amountVnd}">Sao chép</button>
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 8px;border-radius:8px;background:#FFF8E6;border:1.5px dashed #F59F00;">
                <span><b>Mã GD (bắt buộc):</b> <code style="font-weight:900;font-size:14px;color:#D9480F;">${escapeHtml(activeOrder.transferCode ?? activeOrder.description ?? '')}</code></span>
                <button type="button" class="btn btn-sm btn-comm" style="padding:3px 9px;font-size:11.5px;" data-copy-text="${escapeHtml(activeOrder.transferCode ?? activeOrder.description ?? '')}">Sao chép mã</button>
              </div>
            </div>
            <div style="font-size:12px;color:var(--ink-muted);margin-bottom:12px;">
              🔄 Hệ thống đang tự quét giao dịch mỗi 3 giây — giữ đúng nội dung <b>${escapeHtml(activeOrder.transferCode ?? activeOrder.description ?? '')}</b> để tự động cộng ngay!
            </div>
            <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
              <button type="button" class="btn btn-read btn-sm" data-check-order-now ${checkingOrderNow ? 'disabled' : ''}>
                ${checkingOrderNow ? 'Đang kiểm tra…' : 'Tôi đã chuyển — Quét ngay'}
              </button>
              ${
                activeOrder.checkoutUrl
                  ? `<a href="${escapeHtml(activeOrder.checkoutUrl)}" target="_blank" rel="noopener" class="btn btn-comm btn-sm">Trang PayOS ↗</a>`
                  : ''
              }
              <button type="button" class="btn btn-soft btn-sm" data-close-qr>Đóng</button>
            </div>
          </div>
        </div>
      `
          : ''
      }
    `;

    const host3d = body.querySelector('[data-pass-bao-3d]');
    if (host3d) {
      const chromas = loadSavedChromas();
      if (!stage3d) {
        stage3d = createBao3DStage({
          height: 250,
          wardrobe: showcaseWardrobe,
          mood: 'celebrate',
          chromas,
          reducedMotion: settings.reducedMotion,
          onTap: () => audioService.playSfx('pop'),
        });
      } else {
        stage3d.update(showcaseWardrobe, 'celebrate', chromas);
      }
      host3d.appendChild(stage3d.element);
    }

    body.querySelectorAll<HTMLElement>('[data-switch-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        activeTab = b.dataset.switchTab as PassTab;
        audioService.playSfx('pop');
        render();
      });
    });

    body.querySelectorAll<HTMLElement>('[data-preview-mode]').forEach((b) => {
      b.addEventListener('click', () => {
        previewMode = b.dataset.previewMode === 'mine' ? 'mine' : 'full-set';
        highlightedPieceId = null;
        audioService.playSfx('pop');
        render();
      });
    });

    body.querySelectorAll<HTMLElement>('[data-preview-piece]').forEach((b) => {
      b.addEventListener('click', () => {
        const id = b.dataset.previewPiece || null;
        highlightedPieceId = highlightedPieceId === id ? null : id;
        audioService.playSfx('pop');
        render();
      });
    });

    body.querySelector('[data-open-login]')?.addEventListener('click', () => navigateToLogin());

    body.querySelectorAll<HTMLElement>('[data-open-legal]').forEach((b) => {
      b.addEventListener('click', () => {
        openLegalModal(b.dataset.openLegal as 'privacy' | 'terms' | 'refund');
      });
    });

    body.querySelector('[data-pass-checkin]')?.addEventListener('click', async () => {
      if (isGuest()) {
        navigateToLogin();
        return;
      }
      const res = await checkinSeasonPassDaily();
      progress = res.progress;
      if (res.ok) {
        audioService.playSfx('coin');
        setToast(`📅 Điểm danh thành công: ${res.rewardText}!`, true);
        if (!settings.reducedMotion) confetti({ particleCount: 40, spread: 65, origin: { y: 0.6 } });
        void syncServerWallet();
      } else {
        audioService.playSfx('err');
        setToast(res.error ?? 'Chưa điểm danh được.', false);
      }
      render();
    });

    body.querySelectorAll<HTMLElement>('[data-claim-tier]').forEach((b) => {
      b.addEventListener('click', async () => {
        if (isGuest()) {
          navigateToLogin();
          return;
        }
        const level = Number(b.dataset.claimTier);
        const track = b.dataset.claimTrack === 'paid' ? 'paid' : 'free';
        const res = await claimSeasonPassTier(level, track, serverBonusXp);
        progress = res.progress;
        if (res.ok) {
          audioService.playSfx('coin');
          setToast(`🎁 Đã nhận mốc ${level}: ${res.rewardText}!`, true);
          if (!settings.reducedMotion) confetti({ particleCount: 55, spread: 72, origin: { y: 0.65 } });
          void syncServerWallet();
        } else {
          audioService.playSfx('err');
          setToast(res.error ?? 'Chưa nhận được mốc này.', false);
        }
        render();
      });
    });

    body.querySelectorAll<HTMLElement>('[data-buy-pack]').forEach((b) => {
      b.addEventListener('click', async () => {
        if (isGuest()) {
          navigateToLogin();
          return;
        }
        const pack = BILLING_PACKS.find((x) => x.id === b.dataset.buyPack);
        if (!pack) return;
        const idToken = await getFirebaseIdToken();
        if (!idToken) {
          setToast('Vui lòng đăng nhập lại để tạo mã thanh toán an toàn.', false);
          render();
          return;
        }
        creatingOrderId = pack.id;
        render();
        const res = await createBillingOrder(idToken, pack.id);
        creatingOrderId = null;
        if (res.ok && res.orderCode) {
          const qrPayload =
            res.qrCode && res.qrCode.trim()
              ? res.qrCode.trim()
              : res.bin && res.accountNumber
                ? buildDynamicVietQrPayload({
                    bin: res.bin,
                    accountNumber: res.accountNumber,
                    amountVnd: res.amountVnd ?? pack.amountVnd,
                    transferCode: res.transferCode ?? res.description ?? `YUBAO${res.orderCode}`,
                  })
                : '';
          let qrSvg = '';
          if (qrPayload) {
            try {
              qrSvg = await renderQrSvg(qrPayload);
            } catch {
              qrSvg = '';
            }
          }
          if (disposed) return;
          activeOrder = { ...res, pack, qrSvg };
          startOrderPolling(res.orderCode, pack);
        } else if (res.error === 'payment-gateway-not-configured' || res.error === 'worker-not-updated') {
          setToast(
            'Cổng VietQR MB Bank đã sẵn sàng — hãy thêm SEPAY_API_KEY (SePay miễn phí) hoặc 3 khóa PAYOS trên Cloudflare Worker để bật đối soát tự động!',
            false
          );
        } else {
          setToast(`Chưa tạo được đơn hàng (${res.error ?? 'lỗi kết nối'}). Vui lòng thử lại.`, false);
        }
        render();
      });
    });

    body.querySelectorAll<HTMLElement>('[data-cancel-order]').forEach((b) => {
      b.addEventListener('click', () => {
        confirmCancelOrderCode = Number(b.dataset.cancelOrder) || null;
        cancelError = null;
        audioService.playSfx('pop');
        render();
      });
    });

    body.querySelectorAll<HTMLElement>('[data-cancel-abort]').forEach((b) => {
      b.addEventListener('click', () => {
        confirmCancelOrderCode = null;
        render();
      });
    });

    body.querySelectorAll<HTMLElement>('[data-cancel-confirm]').forEach((b) => {
      b.addEventListener('click', async () => {
        const orderCode = Number(b.dataset.cancelConfirm);
        if (!orderCode || cancellingOrderCode) return;
        const idToken = await getFirebaseIdToken();
        if (!idToken) {
          confirmCancelOrderCode = null;
          cancelError = { orderCode, msg: cancelErrorText('unauthorized') };
          render();
          return;
        }
        cancellingOrderCode = orderCode;
        render();
        const res = await cancelOrder(idToken, orderCode);
        cancellingOrderCode = null;
        if (disposed) return;
        confirmCancelOrderCode = null;
        if (res.ok) {
          cancelError = null;
          if (res.wallet) {
            wallet = res.wallet;
            progress = await syncWalletIntoProgress(res.wallet);
          } else {
            void syncServerWallet();
          }
          audioService.playSfx('pop');
          setToast('🗑️ Đã xoá đơn chờ thanh toán.', true);
        } else {
          cancelError = { orderCode, msg: cancelErrorText(res.error) };
        }
        render();
      });
    });

    body.querySelectorAll<HTMLButtonElement>('[data-copy-text]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const value = btn.dataset.copyText || '';
        if (!value) return;
        try {
          await navigator.clipboard.writeText(value);
          const orig = btn.textContent || 'Sao chép';
          btn.textContent = '✓ Đã chép';
          audioService.playSfx('pop');
          window.setTimeout(() => {
            if (!disposed) btn.textContent = orig;
          }, 1600);
        } catch {
          setToast(`Hãy sao chép thủ công: ${value}`, true);
          render();
        }
      });
    });

    body.querySelector<HTMLButtonElement>('[data-check-order-now]')?.addEventListener('click', async () => {
      if (!activeOrder?.orderCode || checkingOrderNow) return;
      checkingOrderNow = true;
      render();
      try {
        await pollOrderOnce(activeOrder.orderCode, activeOrder.pack, true);
      } finally {
        checkingOrderNow = false;
        if (!disposed) render();
      }
    });

    body.querySelectorAll('[data-close-qr]').forEach((el) => {
      el.addEventListener('click', () => {
        stopOrderPolling();
        activeOrder = null;
        render();
      });
    });
    body.querySelector('[data-close-qr-backdrop]')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) {
        stopOrderPolling();
        activeOrder = null;
        render();
      }
    });
  };

  render();
  void syncServerWallet();

  const unsubSync = onSyncState(() => {
    void syncServerWallet();
  });

  return () => {
    disposed = true;
    unsubSync();
    stopOrderPolling();
    stage3d?.dispose();
    stage3d = null;
    if (toastTimer) window.clearTimeout(toastTimer);
  };
}
