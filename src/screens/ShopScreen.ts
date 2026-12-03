import confetti from 'canvas-confetti';
import { renderAppShell } from '../components/AppShell';
import {
  createBao3DStage,
  loadSavedChromas,
  renderChromaBarHtml,
  saveChromas,
  type Bao3DStageHandle,
} from '../components/Bao3DStage';
import { renderBaoSvg, type BaoMood } from '../components/BaoMascot';
import { jadeIconSvg } from '../components/CurrencyIcons';
import { iconSvg } from '../components/Icons';
import { audioService } from '../services/audioPlayer';
import { getBao3DSpec, has3DSupport } from '../services/bao3d/catalog3d';
import { getCachedItemThumb, renderItemStudioThumbnail } from '../services/bao3d/itemThumbnails';
import type { BaoWardrobe, WardrobeSlot } from '../services/db';
import { getJadeCoins, isLimitedItemOpen, refreshLimitedStatus } from '../services/shopApi';
import {
  getItemJadePrice,
  getOwnedItemIds,
  getUnlockedPoses,
  POSE_ITEM_EMOJI,
  POSE_ITEM_TO_POSE,
  RARITY_LABELS,
  resolveEquippedPose,
  resolveWardrobe,
  SHOP_CATALOG,
  SLOT_LABELS,
  type ShopItem,
} from '../services/shopCatalog';
import {
  buyShopItem,
  buyShopItemWithJade,
  ensureProgress,
  ensureSettings,
  equipWardrobeItem,
  getCoins,
  resetWardrobe,
} from '../services/srsEngine';
import { escapeHtml } from '../utils/html';
import { isEmptyBg, ITEM_ART } from '../services/itemArt';
import { isGuest, isGuestSyncState, onSyncState } from '../services/cloudSync';

const BG_CARD_SWATCH: Record<string, { gradient: string; emoji: string }> = {
  'bamboo-grove': { gradient: 'linear-gradient(155deg,#C8EFC8 0%,#95D5B2 55%,#FFF6DB 100%)', emoji: '🎋' },
  'boba-cafe': { gradient: 'linear-gradient(155deg,#FFDCE6 0%,#FFE8D6 55%,#FFF4DE 100%)', emoji: '🧋' },
  'lantern-street': { gradient: 'linear-gradient(155deg,#3C1B33 0%,#8A2945 50%,#F4A261 100%)', emoji: '🏮' },
};

type FilterTab = 'all' | WardrobeSlot | 'owned';
type CurrencyFilter = 'all' | 'xu' | 'jade' | 'afford';


const base = import.meta.env.BASE_URL;


const BAO_QUOTES = [
  { zh: '加油！今天一起学中文吧！', py: 'Jiā yóu! Jīn tiān yì qǐ xué Zhōng wén ba!', vi: 'Cố lên! Hôm nay cùng học tiếng Trung nhé!' },
  { zh: '这套衣服真可爱！', py: 'Zhè tào yī fu zhēn kě ài!', vi: 'Bộ trang phục này dễ thương quá!' },
  { zh: '我想喝一杯少糖奶茶！', py: 'Wǒ xiǎng hē yì bēi shǎo táng nǎi chá!', vi: 'Bao muốn uống một ly trà sữa ít đường!' },
  { zh: '你越来越厉害了！', py: 'Nǐ yuè lái yuè lì hai le!', vi: 'Bạn ngày càng siêu đỉnh rồi đó!' },
  { zh: '学完一课就能领竹币哦！', py: 'Xué wán yí kè jiù néng lǐng zhú bì o!', vi: 'Học xong 1 bài là nhận ngay Xu Tre nha!' },
];

export async function renderShopScreen(root: HTMLElement): Promise<() => void> {
  let progress = await ensureProgress();
  const settings = await ensureSettings();

  let activeTab: FilterTab = 'all';
  let searchQuery = '';
  let currencyFilter: CurrencyFilter = 'all';
  try {
    const requestedTab = sessionStorage.getItem('baobao-shop-tab');
    if (requestedTab === 'pose') {
      activeTab = 'pose';
      sessionStorage.removeItem('baobao-shop-tab');
    }
  } catch {
    // Bỏ qua khi sessionStorage bị chặn
  }
  let previewWardrobe: Partial<BaoWardrobe> = {};
  // Món mặc thử GẦN NHẤT là tâm điểm của sân khấu. Trước đây sân khấu lấy
  // món thử ĐẦU TIÊN (Object.values[0]) nên thử mũ sau khi đã thử cảnh thì
  // sân khấu kẹt ở ảnh cảnh đóng sẵn, mũ không hiện và tưởng đồ bị lỗi.
  const refreshPreviewFocus = () => {};
  let previewMood: BaoMood = 'happy';
  // KHOÁ TIỆM VỚI KHÁCH: khách (signed-out) chỉ thấy popup mời đăng
  // nhập + bảng khoá, không thấy lưới món. 'loading' không tính là
  // khách — trạng thái được cập nhật qua onSyncState bên dưới.
  let guest = isGuest();
  let guestPopupEl: HTMLElement | null = null;
  let quoteIdx = 0;
  let activeQuote = BAO_QUOTES[0];
  let toastMsg = '';
  let toastOk = true;
  let toastTimer: number | null = null;

  let itemChromas: Record<string, string> = loadSavedChromas();
  let stage3d: Bao3DStageHandle | null = null;
  let thumbObserver: IntersectionObserver | null = null;

  const updateSpeechDom = (q: { zh: string; py: string; vi: string }) => {
    activeQuote = q;
    const bubble = root.querySelector('[data-bao-speech]');
    if (!bubble) return;
    bubble.innerHTML = `
      <div class="hanzi" style="font-size:20px;font-weight:700;">${escapeHtml(q.zh)}</div>
      <div class="pinyin" style="font-size:13px;">${escapeHtml(q.py)}</div>
      <div style="font-size:13px;color:var(--ink-muted);margin-top:2px;">${escapeHtml(q.vi)}</div>
    `;
  };

  const closeGuestPopup = () => {
    if (guestPopupEl) {
      guestPopupEl.remove();
      guestPopupEl = null;
    }
  };

  // Điều hướng tới chỗ đăng nhập có sẵn: Hồ sơ + tự mở hộp Cài đặt
  // (nơi chứa box tài khoản) — dùng đúng cơ chế của nút Cài đặt ở
  // AppShell: ghi sessionStorage + phát sự kiện baobao-open-settings.
  const goToLogin = () => {
    closeGuestPopup();
    try {
      sessionStorage.setItem('baobao-open-settings', '1');
    } catch {
      // sessionStorage bị chặn thì vẫn còn sự kiện bên dưới
    }
    window.dispatchEvent(new Event('baobao-open-settings'));
    window.location.hash = '#/profile';
  };

  const showGuestPopup = () => {
    if (guestPopupEl || !guest) return;
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.style.zIndex = '90';
    backdrop.innerHTML = `
      <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="shop-guest-title" style="max-width:420px;text-align:center;">
        ${renderBaoSvg({ mood: 'wave', size: 96 })}
        <h2 id="shop-guest-title" style="margin:10px 0 8px;font-size:22px;">Tiệm đang khoá với khách ghé thăm 🔐</h2>
        <p style="margin:0 0 18px;color:var(--ink-muted);font-size:15px;">Bạn ơi, cần đăng nhập để tích lũy Xu Tre mua sắm cho Bao nhé! Học vẫn thoải mái, chỉ là XP và Xu Tre chỉ cộng cho tài khoản đã đăng nhập thôi.</p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
          <button type="button" class="btn btn-comm" data-guest-login>Đăng nhập ngay</button>
          <button type="button" class="btn btn-soft" data-guest-later>Để sau</button>
        </div>
      </div>`;
    backdrop.querySelector('[data-guest-login]')?.addEventListener('click', goToLogin);
    backdrop.querySelector('[data-guest-later]')?.addEventListener('click', () => {
      closeGuestPopup();
    });
    document.body.appendChild(backdrop);
    guestPopupEl = backdrop;
  };

  const setToast = (msg: string, ok = true) => {
    toastMsg = msg;
    toastOk = ok;
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastMsg = '';
      const el = root.querySelector('[data-shop-toast]');
      if (el) el.remove();
    }, 3200);
  };

  const render = () => {
    // Tách sân khấu 3D trước khi ghi đè body.innerHTML để giữ nguyên WebGL & góc xoay
    if (stage3d && stage3d.element.parentNode) {
      stage3d.element.remove();
    }

    const coins = getCoins(progress);
    const owned = getOwnedItemIds(progress);
    const equipped = resolveWardrobe(progress);
    const displayedWardrobe: BaoWardrobe = { ...equipped, ...previewWardrobe };
    const hasPreview = Object.keys(previewWardrobe).length > 0;
    const quote = activeQuote;

    const chromaItems: { id: string; nameVi: string; chromas: { id: string; label: string; hex: string }[] }[] = [];
    for (const slot of ['hat', 'outfit', 'glasses', 'prop', 'shoes', 'xe', 'nha'] as WardrobeSlot[]) {
      const id = displayedWardrobe[slot];
      const spec = getBao3DSpec(id);
      const shopItem = id && id !== 'none' ? SHOP_CATALOG.find((x) => x.id === id) : undefined;
      if (spec?.chromas?.length && shopItem) {
        chromaItems.push({ id: shopItem.id, nameVi: shopItem.nameVi, chromas: spec.chromas });
      }
    }

    const body = renderAppShell({
      root,
      activeTab: 'shop',
      title: 'Tiệm thời trang của Bao',
      progress,
      settings,
    });

    // Khách ghé thăm vẫn được mặc thử 3D toàn bộ đồ/nhà/xe; chỉ yêu cầu đăng nhập khi bấm Mua.
    const guestBannerHtml = guest
      ? `<div class="clay-card" style="padding:14px 18px;margin-bottom:16px;background:var(--vocab-soft);border-color:var(--vocab);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
           <div style="font-size:13.5px;font-weight:700;">Bạn đang ở chế độ Khách: mặc thử 3D toàn bộ trang phục, nhà và xe tự do — đăng nhập để tích Xu Tre và lưu đồ về tủ nhé!</div>
           <button type="button" class="btn btn-sm btn-comm" data-guest-login>Đăng nhập ngay</button>
         </div>`
      : '';

    const visibleCatalog: ShopItem[] = SHOP_CATALOG.filter((item) => !item.hidden);
    const q = searchQuery.trim().toLowerCase();
    const jadeNow = getJadeCoins(progress);
    const filteredItems: ShopItem[] = visibleCatalog.filter((item) => {
      if (activeTab === 'owned' && !owned.has(item.id)) return false;
      if (activeTab !== 'all' && activeTab !== 'owned' && item.slot !== activeTab) return false;
      if (currencyFilter === 'xu' && item.currency === 'jade') return false;
      if (currencyFilter === 'jade' && item.currency !== 'jade') return false;
      if (currencyFilter === 'afford') {
        const affordable = item.currency === 'jade' ? jadeNow >= item.price : coins >= item.price;
        if (!affordable && !owned.has(item.id)) return false;
      }
      if (q) {
        const hay = `${item.nameVi} ${item.nameZh} ${item.pinyin} ${SLOT_LABELS[item.slot].label}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const tabs: { id: FilterTab; label: string }[] = [
      { id: 'all', label: `✨ Tất cả (${visibleCatalog.length})` },
      { id: 'hat', label: `${SLOT_LABELS.hat.emoji} ${SLOT_LABELS.hat.label}` },
      { id: 'outfit', label: `${SLOT_LABELS.outfit.emoji} ${SLOT_LABELS.outfit.label}` },
      { id: 'glasses', label: `${SLOT_LABELS.glasses.emoji} ${SLOT_LABELS.glasses.label}` },
      { id: 'prop', label: `${SLOT_LABELS.prop.emoji} ${SLOT_LABELS.prop.label}` },
      { id: 'shoes', label: `${SLOT_LABELS.shoes.emoji} ${SLOT_LABELS.shoes.label}` },
      { id: 'bg', label: `${SLOT_LABELS.bg.emoji} ${SLOT_LABELS.bg.label}` },
      { id: 'xe', label: `${SLOT_LABELS.xe.emoji} ${SLOT_LABELS.xe.label}` },
      { id: 'nha', label: `${SLOT_LABELS.nha.emoji} ${SLOT_LABELS.nha.label}` },
      { id: 'pose', label: `${SLOT_LABELS.pose.emoji} ${SLOT_LABELS.pose.label}` },
      { id: 'owned', label: `🎒 Tủ đồ (${owned.size})` },
    ];

    const moodChoices: { id: BaoMood; label: string }[] = [
      { id: 'happy', label: '😊 Vui vẻ' },
      { id: 'celebrate', label: '🥳 Ăn mừng' },
      { id: 'love', label: '🥰 Đáng yêu' },
      { id: 'wave', label: '👋 Vẫy tay' },
    ];

    body.innerHTML = `
      ${guestBannerHtml}
      ${
        toastMsg
          ? `<div data-shop-toast class="clay-card milestone-banner" style="padding:12px 18px;margin-bottom:16px;background:${
              toastOk ? 'var(--read-soft)' : 'var(--comm-soft)'
            };border-color:${toastOk ? 'var(--read)' : 'var(--comm)'};font-weight:800;display:flex;align-items:center;gap:10px;">
               ${toastOk ? '🎉' : '💡'} <span>${escapeHtml(toastMsg)}</span>
             </div>`
          : ''
      }

      <div class="shop-layout">
        <!-- Left: Live Interactive BaoBao Dressing Stage -->
        <aside class="clay-card shop-stage-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;width:100%;margin-bottom:10px;flex-wrap:wrap;">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <span class="chip coin-chip" style="font-size:14px;">🎋 ${coins} Xu</span>
              <a href="#/pass" class="chip jade-chip" style="font-size:14px;text-decoration:none;" title="Vào Sổ Mùa & Nạp Ngọc Tre">${jadeIconSvg(16)} ${getJadeCoins(progress)} Ngọc</a>
            </div>
            <div style="display:flex;align-items:center;gap:6px;">
              <a href="#/pass" class="btn btn-sm btn-review" style="padding:4px 10px;font-size:12px;">🎟️ Sổ Mùa</a>
              <span class="chip" style="background:var(--bg);font-size:12px;">${owned.size}/${visibleCatalog.length}</span>
            </div>
          </div>

          <div class="bao-speech-bubble" data-bao-speech>
            <div class="hanzi" style="font-size:20px;font-weight:700;">${escapeHtml(quote.zh)}</div>
            <div class="pinyin" style="font-size:13px;">${escapeHtml(quote.py)}</div>
            <div style="font-size:13px;color:var(--ink-muted);margin-top:2px;">${escapeHtml(quote.vi)}</div>
          </div>

          <div data-bao-3d-host style="width:100%;"></div>

          ${renderChromaBarHtml(chromaItems, itemChromas)}

          ${
            hasPreview
              ? `<div style="margin-top:10px;padding:8px 12px;border-radius:14px;background:var(--review-soft);border:1.5px solid var(--review);font-size:13px;font-weight:700;width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;">
                   <span>👀 Đang mặc thử đồ mới</span>
                   <button type="button" class="btn btn-sm btn-soft" data-clear-preview>Bỏ mặc thử</button>
                 </div>`
              : ''
          }

          <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center;margin-top:12px;">
            ${moodChoices
              .map(
                (m) => `<button type="button" class="btn btn-sm ${previewMood === m.id ? 'btn-comm' : 'btn-soft'}" data-set-mood="${m.id}" style="padding:5px 10px;font-size:12px;">${m.label}</button>`
              )
              .join('')}
          </div>

          <!-- Active 9 named slots bar -->
          <div style="width:100%;margin-top:14px;padding:12px;border-radius:16px;background:var(--surface-2);border:1.5px solid var(--border);">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
              <strong style="font-size:13px;">Đang phối (9 ngăn đồ):</strong>
              <button type="button" class="btn btn-sm btn-soft" data-reset-wardrobe style="min-height:30px;padding:2px 10px;font-size:12px;">Mặc nguyên bản</button>
            </div>
            <div class="yb-slot-dock">
              ${(['hat', 'outfit', 'glasses', 'prop', 'shoes', 'bg', 'xe', 'nha', 'pose'] as WardrobeSlot[])
                .map((slot) => {
                  const activeId = displayedWardrobe[slot];
                  const activeItem = SHOP_CATALOG.find((x) => x.id === activeId);
                  return `<button type="button" class="yb-slot-chip ${activeItem ? 'is-equipped' : ''}" data-unequip-slot="${slot}" title="${activeItem ? `Bấm để tháo ${activeItem.nameVi}` : SLOT_LABELS[slot].label}">
                    <div class="yb-slot-chip-label">${escapeHtml(SLOT_LABELS[slot].label)}</div>
                    <div class="yb-slot-chip-name">${activeItem ? escapeHtml(activeItem.nameVi) : 'Trống'}</div>
                  </button>`;
                })
                .join('')}
            </div>
          </div>

          <!-- How to earn Xu Tre card -->
          <div style="width:100%;margin-top:12px;padding:12px 14px;border-radius:16px;background:var(--read-soft);border:1.5px solid var(--read);text-align:left;font-size:13px;">
            <div style="font-weight:800;margin-bottom:4px;">🎋 Cách kiếm Xu Tre siêu nhanh:</div>
            <ul style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:3px;color:var(--ink);">
              <li>Hoàn thành 1 bài Giao tiếp / Đọc / Nghe / Viết: <strong>+30 ~ +55 Xu</strong></li>
              <li>Đạt 100% mục tiêu mỗi ngày: <strong>+40 Xu thưởng</strong></li>
              <li>Vượt qua Kiểm tra cuối chặng: <strong>+100 Xu</strong></li>
            </ul>
          </div>
        </aside>

        <!-- Right: Shop Catalog Grid -->
        <div>
          <div class="yb-shop-search-bar">
            <input type="search" class="yb-shop-search-input" data-shop-search value="${escapeHtml(searchQuery)}" placeholder="Tìm món đồ (Hán Phục, Vương miện, Khinh khí cầu, Nhà Cây...)" aria-label="Tìm kiếm món đồ trong Tiệm" />
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${([
                ['all', 'Mọi loại tiền'],
                ['xu', 'Xu Tre'],
                ['jade', 'Ngọc Tre'],
                ['afford', 'Đủ mua'],
              ] as [CurrencyFilter, string][])
                .map(
                  ([id, lbl]) =>
                    `<button type="button" class="btn btn-sm ${currencyFilter === id ? 'btn-read' : 'btn-soft'}" data-shop-currency="${id}">${lbl}</button>`,
                )
                .join('')}
            </div>
          </div>

          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;" role="tablist" aria-label="Danh mục cửa hàng">
            ${tabs
              .map(
                (t) => `<button type="button" role="tab" aria-selected="${activeTab === t.id}" class="btn btn-sm ${activeTab === t.id ? 'btn-comm' : 'btn-soft'}" data-shop-tab="${t.id}">${escapeHtml(t.label)}</button>`
              )
              .join('')}
          </div>

          ${
            filteredItems.length === 0
              ? `<div class="clay-card" style="padding:36px;text-align:center;">
                   ${renderBaoSvg({ mood: 'wave', size: 108, wardrobe: equipped })}
                   <h3 style="margin:10px 0 6px;">Tủ đồ đang chờ món đầu tiên!</h3>
                   <p style="color:var(--ink-muted);margin:0 0 16px;">Học xong 1 bài trên Bản đồ là bạn có ngay Xu Tre để sắm đồ siêu xinh cho Bao!</p>
                   <a href="#/" class="btn btn-comm">Học bài kiếm Xu Tre →</a>
                 </div>`
              : `<div class="shop-grid">
                   ${filteredItems
                     .map((item) => {
                       const isOwned = owned.has(item.id);
                       const isEquipped = equipped[item.slot] === item.id;
                       const isPreviewing = previewWardrobe[item.slot] === item.id;
                       const canAfford = coins >= item.price;
                       const rarity = RARITY_LABELS[item.rarity];
                       const isJadeItem = item.currency === 'jade';
                       // LIMITED: cờ mở bán do Worker giữ — chưa đọc được = khoá.
                       const limitedLocked = !!item.limited && !isLimitedItemOpen(item.id);
                       const canAffordJade = getJadeCoins(progress) >= item.price;

                       return `
                         <article class="clay-card shop-item-card ${isEquipped ? 'is-equipped' : ''}">
                           <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;width:100%;">
                             <span class="chip" style="font-size:11px;padding:3px 9px;background:${rarity.bg};border-color:${rarity.border};">${escapeHtml(rarity.label)}</span>
                             ${item.limited ? `<span class="chip" style="font-size:11px;padding:3px 9px;background:${limitedLocked ? '#ECEFF1' : '#FFF3E0'};border-color:${limitedLocked ? '#90A4AE' : '#FF9800'};">${limitedLocked ? '🔒 Giới hạn' : '🎉 Đang mở bán'}</span>` : ''}
                             <span style="font-size:12px;font-weight:800;color:var(--ink-muted);">${SLOT_LABELS[item.slot].emoji} ${SLOT_LABELS[item.slot].label}</span>
                           </div>

                           <div class="shop-item-preview" style="position:relative;">
                             ${has3DSupport(item.id) ? '<span class="shop-3d-pill" title="Hỗ trợ mặc 3D tương tác">✨ 3D</span>' : ''}
                             ${
                               item.slot === 'pose'
                                 ? `<div style="width:104px;height:104px;border-radius:18px;background:linear-gradient(150deg,#FFE5EC,#FFF3D6 55%,#D9F6EF);border:1.5px solid var(--border);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;"><span style="font-size:44px;line-height:1;">${POSE_ITEM_EMOJI[item.id] ?? '🎭'}</span><span style="font-size:10.5px;font-weight:800;color:var(--comm);">Tư thế 3D</span></div>`
                                 : item.slot === 'bg'
                                   ? isEmptyBg(item.id) && ITEM_ART[item.id]
                                     ? `<img class="shop-item-art" src="${base}${ITEM_ART[item.id]}" alt="${escapeHtml(item.nameVi)}" loading="lazy" style="object-fit:cover;border-radius:16px;" />`
                                     : `<div style="width:104px;height:104px;border-radius:16px;background:${BG_CARD_SWATCH[item.id]?.gradient ?? 'linear-gradient(150deg,#FFF6D6,#D9F6EF)'};border:1.5px solid var(--border);display:flex;align-items:center;justify-content:center;font-size:38px;">${BG_CARD_SWATCH[item.id]?.emoji ?? '🌸'}</div>`
                                   : (() => {
                                       const cachedUrl = getCachedItemThumb(item.id);
                                       return `<div class="shop-item-3d-thumb" data-item-thumb="${escapeHtml(item.id)}" data-item-slot="${escapeHtml(item.slot)}">${
                                         cachedUrl
                                           ? `<img class="shop-item-art" src="${cachedUrl}" alt="${escapeHtml(item.nameVi)}" />`
                                           : `<span style="font-size:34px;opacity:0.55;">${SLOT_LABELS[item.slot].emoji}</span>`
                                       }</div>`;
                                     })()
                             }
                           </div>

                           <div style="text-align:center;width:100%;">
                             <div style="font-weight:800;font-size:16px;line-height:1.25;">${escapeHtml(item.nameVi)}</div>
                             <div style="margin-top:2px;">
                               <span class="hanzi" style="font-size:20px;font-weight:700;">${escapeHtml(item.nameZh)}</span>
                               <span class="pinyin" style="margin-left:5px;font-size:13px;">${escapeHtml(item.pinyin)}</span>
                             </div>
                             <p style="margin:6px 0 12px;font-size:13px;color:var(--ink-muted);min-height:36px;">${escapeHtml(item.descVi)}</p>
                           </div>

                           <div style="display:flex;gap:6px;width:100%;margin-top:auto;flex-wrap:wrap;">
                             ${
                               isOwned
                                 ? `<button type="button" class="btn btn-sm ${isEquipped ? 'btn-read' : 'btn-vocab'}" data-equip-item="${item.id}" style="flex:1;">
                                      ${isEquipped ? `${iconSvg('check', 15)} Đang mặc (Tháo)` : 'Mặc ngay'}
                                    </button>`
                                 : item.exclusiveSource === 'monthly-pass'
                                   ? `<button type="button" class="btn btn-sm ${isPreviewing ? 'btn-review' : 'btn-soft'}" data-try-item="${item.id}" title="Mặc thử lên Bao">
                                        ${isPreviewing ? 'Đang thử' : 'Thử'}
                                      </button>
                                      <a href="#/pass" class="btn btn-sm btn-review" style="flex:1;text-decoration:none;text-align:center;">
                                        🎟️ Quà Sổ Mùa
                                      </a>`
                                   : limitedLocked
                                     ? `<button type="button" class="btn btn-sm ${isPreviewing ? 'btn-review' : 'btn-soft'}" data-try-item="${item.id}" title="Mặc thử lên Bao">
                                          ${isPreviewing ? 'Đang thử' : 'Thử'}
                                        </button>
                                        <button type="button" class="btn btn-sm btn-soft" style="flex:1;" disabled title="Món giới hạn chỉ mở bán trong sự kiện">
                                          🔒 Giới hạn — chờ sự kiện
                                        </button>`
                                     : isJadeItem
                                       ? `<button type="button" class="btn btn-sm ${isPreviewing ? 'btn-review' : 'btn-soft'}" data-try-item="${item.id}" title="Mặc thử lên Bao">
                                            ${isPreviewing ? 'Đang thử' : 'Thử'}
                                          </button>
                                          <button type="button" class="btn btn-sm" data-buy-jade="${item.id}" title="Mua bằng Ngọc Tre" style="flex:1;border-color:#059669;${canAffordJade ? 'background:#10b981;color:#fff;' : 'color:#065f46;background:#ecfdf5;'}">
                                            ${jadeIconSvg(15)} ${item.price} Ngọc
                                          </button>`
                                       : `<button type="button" class="btn btn-sm ${isPreviewing ? 'btn-review' : 'btn-soft'}" data-try-item="${item.id}" title="Mặc thử lên Bao">
                                        ${isPreviewing ? 'Đang thử' : 'Thử'}
                                      </button>
                                      <button type="button" class="btn btn-sm ${canAfford ? 'btn-comm' : 'btn-soft'}" data-buy-item="${item.id}" style="flex:1;">
                                        🎋 ${item.price} Xu
                                      </button>
                                      ${
                                        getItemJadePrice(item.id)
                                          ? `<button type="button" class="btn btn-sm btn-soft" data-buy-jade="${item.id}" title="Mở nhanh bằng Ngọc Tre" style="padding:4px 8px;border-color:#10b981;color:#065f46;background:#ecfdf5;">${jadeIconSvg(14)} ${getItemJadePrice(item.id)}</button>`
                                          : ''
                                      }`
                             }
                           </div>
                         </article>
                       `;
                     })
                     .join('')}
                 </div>`
          }
        </div>
      </div>
    `;

    // Gắn sân khấu 3D bền vững (không khởi tạo lại WebGL khi đổi tab / thử đồ)
    const host3d = body.querySelector('[data-bao-3d-host]');
    const unlockedPoses = getUnlockedPoses(owned);
    if (host3d) {
      if (!stage3d) {
        const shopStageHeight = typeof window !== 'undefined' && window.innerWidth <= 640 ? 340 : 396;
        stage3d = createBao3DStage({
          height: shopStageHeight,
          wardrobe: displayedWardrobe,
          mood: previewMood,
          chromas: itemChromas,
          reducedMotion: settings.reducedMotion,
          initialPose: resolveEquippedPose(displayedWardrobe, owned),
          unlockedPoses,
          showPoseBar: true,
          getCaption: () => activeQuote,
          onLockedPoseClick: (pose, shopItemId) => {
            const poseItem = SHOP_CATALOG.find((x) => x.id === shopItemId);
            activeTab = 'pose';
            previewWardrobe.pose = shopItemId;
            stage3d?.setPose(pose, true);
            audioService.playSfx('pop');
            if (poseItem) {
              setToast(`🔒 Đang thử "${poseItem.nameVi}" — mua với ${poseItem.price} Xu ở mục Tư thế để dùng mọi lúc!`, false);
            }
            render();
          },
          onTap: (ev) => {
            audioService.playSfx('pop');
            updateSpeechDom(ev.quote);
            if (!settings.reducedMotion) {
              confetti({
                particleCount: 14,
                spread: 46,
                origin: { x: 0.25, y: 0.48 },
                colors: ['#FF6B81', '#FFC531', '#1FC8A9'],
              });
            }
          },
          onPhotoCapture: (dataUrl) => {
            const a = document.createElement('a');
            a.href = dataUrl;
            a.download = `yubao-bao-${Date.now()}.png`;
            a.click();
            audioService.playSfx('coin');
            setToast('📸 Đã lưu ảnh Bao 3D về máy! Chia sẻ khoe bạn bè nhé!', true);
            render();
          },
        });
      } else {
        stage3d.setUnlockedPoses(unlockedPoses);
        stage3d.update(displayedWardrobe, previewMood, itemChromas);
      }
      host3d.appendChild(stage3d.element);
    }

    // Chụp lazy ảnh studio 3D tách riêng từng món (chỉ món đồ, không có Bao) khi thẻ cuộn gần màn hình
    thumbObserver?.disconnect();
    thumbObserver = null;
    const renderOneThumb = (el: HTMLElement) => {
      if (el.dataset.thumbRequested === '1' || el.querySelector('img')) return;
      const itemId = el.dataset.itemThumb;
      const slot = el.dataset.itemSlot as WardrobeSlot | undefined;
      if (!itemId || !slot) return;
      el.dataset.thumbRequested = '1';
      void renderItemStudioThumbnail(itemId, slot).then((dataUrl) => {
        if (!dataUrl || !el.isConnected) return;
        const item = SHOP_CATALOG.find((x) => x.id === itemId);
        el.innerHTML = `<img class="shop-item-art" src="${dataUrl}" alt="${escapeHtml(item?.nameVi ?? itemId)}" />`;
      });
    };
    const thumbHosts = Array.from(body.querySelectorAll<HTMLElement>('[data-item-thumb]'));
    if (thumbHosts.length > 0) {
      if (typeof IntersectionObserver !== 'undefined') {
        thumbObserver = new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (!entry.isIntersecting) continue;
              const target = entry.target as HTMLElement;
              thumbObserver?.unobserve(target);
              renderOneThumb(target);
            }
          },
          { rootMargin: '220px' },
        );
        for (const el of thumbHosts) {
          if (!el.querySelector('img')) thumbObserver.observe(el);
        }
      } else {
        for (const el of thumbHosts) renderOneThumb(el);
      }
    }

    body.querySelectorAll<HTMLElement>('[data-chroma-item]').forEach((b) => {
      b.addEventListener('click', () => {
        const itemId = b.dataset.chromaItem;
        const chromaId = b.dataset.chromaId;
        if (!itemId || !chromaId) return;
        itemChromas[itemId] = chromaId;
        saveChromas(itemChromas);
        stage3d?.setChroma(itemId, chromaId);
        audioService.playSfx('pop');
        body.querySelectorAll<HTMLElement>(`[data-chroma-item="${itemId}"]`).forEach((btn) => {
          btn.classList.toggle('is-active', btn.dataset.chromaId === chromaId);
        });
      });
    });

    // Interactive events (2D mode)
    body.querySelector('[data-pet-bao]')?.addEventListener('click', () => {
      audioService.playSfx('pop');
      quoteIdx = (quoteIdx + 1) % BAO_QUOTES.length;
      activeQuote = BAO_QUOTES[quoteIdx];
      previewMood = previewMood === 'love' ? 'celebrate' : 'love';
      if (!settings.reducedMotion) {
        confetti({
          particleCount: 16,
          spread: 50,
          origin: { x: 0.25, y: 0.5 },
          colors: ['#FF6B81', '#FFC531', '#1FC8A9'],
        });
      }
      render();
    });

    body.querySelectorAll<HTMLElement>('[data-set-mood]').forEach((b) => {
      b.addEventListener('click', () => {
        previewMood = b.dataset.setMood as BaoMood;
        audioService.playSfx('pop');
        render();
      });
    });

    body.querySelector('[data-clear-preview]')?.addEventListener('click', () => {
      previewWardrobe = {};
      render();
    });

    body.querySelector('[data-reset-wardrobe]')?.addEventListener('click', async () => {
      if (isGuest()) { showGuestPopup(); return; }
      previewWardrobe = {};
      progress = await resetWardrobe();
      audioService.playSfx('pop');
      setToast('Bao đã trở về bộ lông gấu trúc nguyên bản!');
      render();
    });

    body.querySelectorAll<HTMLElement>('[data-unequip-slot]').forEach((b) => {
      b.addEventListener('click', async () => {
        const slot = b.dataset.unequipSlot as WardrobeSlot;
        if (previewWardrobe[slot]) {
          delete previewWardrobe[slot];
          refreshPreviewFocus();
          render();
          return;
        }
        if (equipped[slot] !== 'none') {
          progress = await equipWardrobeItem(slot, 'none');
          audioService.playSfx('pop');
          render();
        }
      });
    });

    body.querySelector('[data-guest-login]')?.addEventListener('click', goToLogin);

    const searchInput = body.querySelector<HTMLInputElement>('[data-shop-search]');
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        const pos = searchInput.selectionStart ?? searchInput.value.length;
        searchQuery = searchInput.value;
        render();
        const nextInput = root.querySelector<HTMLInputElement>('[data-shop-search]');
        if (nextInput) {
          nextInput.focus();
          nextInput.setSelectionRange(pos, pos);
        }
      });
    }

    body.querySelectorAll<HTMLElement>('[data-shop-currency]').forEach((b) => {
      b.addEventListener('click', () => {
        currencyFilter = (b.dataset.shopCurrency as CurrencyFilter) ?? 'all';
        render();
      });
    });

    body.querySelectorAll<HTMLElement>('[data-shop-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        activeTab = b.dataset.shopTab as FilterTab;
        render();
      });
    });

    body.querySelectorAll<HTMLElement>('[data-try-item]').forEach((b) => {
      b.addEventListener('click', () => {
        const item = SHOP_CATALOG.find((x) => x.id === b.dataset.tryItem);
        if (!item) return;
        if (previewWardrobe[item.slot] === item.id) {
          delete previewWardrobe[item.slot];
          if (item.slot === 'pose') stage3d?.setPose(resolveEquippedPose(equipped, owned), false);
        } else {
          previewWardrobe[item.slot] = item.id;
          if (item.slot === 'pose' && POSE_ITEM_TO_POSE[item.id]) {
            stage3d?.setPose(POSE_ITEM_TO_POSE[item.id], true);
          }
        }
        refreshPreviewFocus();
        previewMood = 'happy';
        audioService.playSfx('pop');
        render();
      });
    });

    body.querySelectorAll<HTMLElement>('[data-buy-item]').forEach((b) => {
      b.addEventListener('click', async () => {
        if (isGuest()) { showGuestPopup(); return; }
        const item = SHOP_CATALOG.find((x) => x.id === b.dataset.buyItem);
        if (!item) return;
        const res = await buyShopItem(item.id);
        progress = res.progress;
        if (res.ok) {
          delete previewWardrobe[item.slot];
          refreshPreviewFocus();
          previewMood = 'celebrate';
          audioService.playSfx('coin');
          setToast(`Đã mua và mặc ngay "${item.nameVi}" (${item.nameZh}) cho Bao!`, true);
          if (!settings.reducedMotion) {
            confetti({ particleCount: 55, spread: 70, origin: { y: 0.65 } });
          }
        } else {
          audioService.playSfx('err');
          setToast(res.error ?? 'Chưa đủ Xu Tre!', false);
        }
        render();
      });
    });

    body.querySelectorAll<HTMLElement>('[data-buy-jade]').forEach((b) => {
      b.addEventListener('click', async () => {
        if (isGuest()) { showGuestPopup(); return; }
        const item = SHOP_CATALOG.find((x) => x.id === b.dataset.buyJade);
        if (!item) return;
        const res = await buyShopItemWithJade(item.id);
        progress = res.progress;
        if (res.ok) {
          delete previewWardrobe[item.slot];
          refreshPreviewFocus();
          previewMood = 'celebrate';
          audioService.playSfx('coin');
          setToast(`Đã mở khóa "${item.nameVi}" bằng Ngọc Tre cho Bao!`, true);
          if (!settings.reducedMotion) {
            confetti({ particleCount: 60, spread: 75, origin: { y: 0.65 } });
          }
        } else {
          audioService.playSfx('err');
          setToast(res.error ?? 'Chưa đủ Ngọc Tre!', false);
        }
        render();
      });
    });

    body.querySelectorAll<HTMLElement>('[data-equip-item]').forEach((b) => {
      b.addEventListener('click', async () => {
        if (isGuest()) { showGuestPopup(); return; }
        const item = SHOP_CATALOG.find((x) => x.id === b.dataset.equipItem);
        if (!item) return;
        delete previewWardrobe[item.slot];
        refreshPreviewFocus();
        const nextVal = equipped[item.slot] === item.id ? 'none' : item.id;
        progress = await equipWardrobeItem(item.slot, nextVal);
        previewMood = nextVal === 'none' ? 'happy' : 'love';
        audioService.playSfx('pop');
        render();
      });
    });
  };

  render();
  // Đọc cờ mở bán LIMITED từ Worker (cờ do server giữ) rồi vẽ lại lưới
  // món. Đọc lỗi → cache rỗng → mọi món limited hiện khoá (fail-closed).
  void refreshLimitedStatus().then(() => render());
  // Theo dõi trạng thái tài khoản trong lúc đang ở Tiệm: vừa đăng xuất
  // (ở tab khác / hết phiên) thì khoá ngay; vừa đăng nhập xong quay
  // lại thì mở khoá và vẽ lại lưới món như bình thường.
  const unsubSync = onSyncState((s) => {
    const g = isGuestSyncState(s);
    if (g !== guest) {
      guest = g;
      if (!g) closeGuestPopup();
      render();
    }
  });
  return () => {
    unsubSync();
    closeGuestPopup();
    thumbObserver?.disconnect();
    thumbObserver = null;
    stage3d?.dispose();
    stage3d = null;
    if (toastTimer) window.clearTimeout(toastTimer);
  };
}
