/**
 * 3 Giao diện tách bạch hoàn toàn theo PHẦN C mục 4 (YUBAO-WORLD-TONG-HOP.md):
 * 1. Tiệm Địa Ốc (`openRealEstateShopModal`): mua 10 loại nhà mới, xem mặt bằng 1–3 tầng & Phiếu Hạ Tầng.
 * 2. Tiệm Nội Thất (`openFurnitureShopModal`): lọc theo nhà đang ở, làm mờ + ghi lý do món thiếu hạ tầng,
 *    3 lớp bề mặt (Giấy dán tường · Gạch sàn · Trần), Bộ sưu tập Chủ đề, kèm thẻ Hán tự + Pinyin + phát âm.
 * 3. Nhà Của Tôi (`openMyHomesModal` — thay "Tủ Kiến Trúc" cũ): CHỈ quản lý (chọn nhà đang ở · vào nhà ·
 *    xem phiếu hạ tầng · Điểm Nhà · thăm nhà bạn bè & thả tim) — KHÔNG bán nhà tại đây.
 */

import confetti from 'canvas-confetti';
import { audioService } from '../services/audioPlayer';
import {
  buyFurnitureWithServer,
  buyHouseWithServer,
  fetchHousingServerState,
  isLimitedHouseOpen,
} from '../services/housingApi';
import { escapeHtml } from '../utils/html';
import { drawHouseFacade2D, drawHouseFloorplanPreview } from './housingArt';
import {
  checkFurnitureEligibility,
  FURNITURE_BY_ID,
  FURNITURE_CATALOG,
  isHousingItemLockedJadeAllowed,
  SURFACE_PACKS,
  THEME_LABELS,
  WORLD_HOUSE_BY_ID,
  WORLD_HOUSES,
  type FurnitureCatalogItem,
  type HouseStyleId,
  type ThemeId,
  type WorldHouseSpec,
} from './housingCatalog';
import {
  buildDefaultHouseLayout,
  computeHomeScore,
  countPlacedAcInHouse,
  getActiveHouseSpec,
  nextHousingUid,
  SAMPLE_FRIEND_HOUSES,
  type FriendHouseShowcase,
  type HousingSaveData,
} from './housingState';
import { HUD_SVG } from './hudIcons';

export type ModalOpener = (html: string, wire?: (card: HTMLElement) => void) => void;

export interface HousingModalContext {
  openModal: ModalOpener;
  closeModal: () => void;
  getCoins: () => number;
  getJadeBreakdown: () => { paid: number; locked: number; total: number };
  getIdToken: () => Promise<string | null>;
  spendXu: (amount: number) => Promise<{ ok: boolean; coins: number; error?: string }>;
  onSyncWalletFromServer: (wallet: { jadeCoins?: number; jadePaid?: number; jadeLocked?: number }) => void;
  getHousingState: () => HousingSaveData;
  onSaveHousingState: (state: HousingSaveData) => void;
  onEquipHouse: (houseId: HouseStyleId) => void;
  onEnterMyHouse: () => void;
  onVisitFriendHouse: (friend: FriendHouseShowcase) => void;
  onGoToRealEstateStreet: () => void;
  onGoToFurnitureStreet: () => void;
  onShowToast: (msg: string) => void;
}

function renderInfraBadges(h: WorldHouseSpec): string {
  const inf = h.infra;
  const items: [string, boolean][] = [
    [`🏢 ${inf.floors} tầng · ${h.rooms.length} phòng`, true],
    [inf.maxAc > 0 ? `❄️ Máy lạnh ×${inf.maxAc}` : '❄️ Không máy lạnh', inf.maxAc > 0],
    [inf.hasWaterHookup ? '🧺 Máy giặt ✓' : '🧺 Không máy giặt', inf.hasWaterHookup],
    [inf.hasBathroom ? '🛁 Bồn tắm ✓' : inf.hasStandingShowerOnly ? '🚿 Tắm đứng (không bồn)' : '🚿 Không bồn tắm', inf.hasBathroom],
    [inf.hasSeparateKitchen ? '🍳 Bếp riêng ✓' : '🍳 Không bếp riêng', inf.hasSeparateKitchen],
    [inf.hasLargeLiving ? '📺 TV lớn 65" ✓' : '📺 Không TV lớn', inf.hasLargeLiving],
    [inf.hasAquariumSpace ? '🐠 Bể cá lớn 2m ✓' : '🐠 Chưa hỗ trợ bể cá 2m', inf.hasAquariumSpace],
    [inf.hasPianoSpace ? '🎹 Đàn Piano ✓' : '🎹 Chưa hỗ trợ Piano', inf.hasPianoSpace],
  ];
  return `<div style="display:flex;flex-wrap:wrap;gap:5px;margin:8px 0;">
    ${items
      .map(
        ([label, ok]) =>
          `<span style="font-size:11px;font-weight:700;padding:3px 8px;border-radius:999px;background:${ok ? '#E6FAF7' : '#F3F4F6'};color:${ok ? '#0E7A64' : '#94A3B8'};border:1px solid ${ok ? '#99F6E4' : '#E2E8F0'};">${label}</span>`,
      )
      .join('')}
  </div>`;
}

/** 1. TIỆM ĐỊA ỐC — Bán 10 loại nhà mới + xem trước mặt bằng 1–3 tầng & Phiếu Hạ Tầng. */
export function openRealEstateShopModal(ctx: HousingModalContext): void {
  let selectedId: HouseStyleId = ctx.getHousingState().activeHouseId;
  let notice = '';
  let filterGroup: 'all' | 'xu' | 'jade' | 'limited' = 'all';

  void ctx.getIdToken().then((tok) => {
    if (tok) void fetchHousingServerState(tok);
  });

  const render = (card: HTMLElement) => {
    const st = ctx.getHousingState();
    const h = WORLD_HOUSE_BY_ID.get(selectedId) ?? WORLD_HOUSES[0];
    const isOwned = st.ownedHouses.includes(h.id);
    const isActive = st.activeHouseId === h.id;
    const isLimitedClosed = Boolean(h.limited && !isLimitedHouseOpen(h.id));
    const coins = ctx.getCoins();
    const jade = ctx.getJadeBreakdown();

    const list = WORLD_HOUSES.filter((item) => {
      if (filterGroup === 'xu') return item.currency === 'xu';
      if (filterGroup === 'jade') return item.currency === 'jade' && !item.limited;
      if (filterGroup === 'limited') return Boolean(item.limited);
      return true;
    });

    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
        <div>
          <h3 style="margin:0;font-size:19.5px;color:#0F172A;">🏠 Tiệm Địa Ốc Ngọc Bảo (10 Loại Nhà Mới)</h3>
          <div style="font-size:12px;color:#64748B;display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:2px;">
            <span>Ví hiện có:</span>
            <span style="display:inline-flex;align-items:center;gap:3px;font-weight:800;color:#B45309;">${HUD_SVG.coin} ${coins.toLocaleString('vi-VN')} Xu</span>
            <span style="display:inline-flex;align-items:center;gap:3px;font-weight:800;color:#0284C7;">${HUD_SVG.jade} ${jade.paid} Ngọc nạp</span>
            <span style="display:inline-flex;align-items:center;gap:3px;font-weight:700;color:#64748B;">🔒 ${jade.locked} Ngọc Khóa</span>
          </div>
        </div>
        <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
      </div>

      <div style="display:grid;grid-template-columns:215px 1fr;gap:12px;padding:12px;border-radius:16px;background:linear-gradient(155deg,#EBFDF9,#FFF8EB);border:1.5px solid #CFECE6;margin-bottom:10px;">
        <div style="display:flex;flex-direction:column;gap:8px;">
          <canvas data-re-facade width="210" height="162" style="width:210px;height:162px;border-radius:12px;background:linear-gradient(180deg,#CBEFFF,#FFFDF7);border:1px solid #CBD5E1;"></canvas>
          <canvas data-re-plan width="210" height="114" style="width:210px;height:114px;border-radius:10px;"></canvas>
        </div>
        <div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span style="font-size:11px;font-weight:800;padding:3px 9px;border-radius:999px;background:${h.limited ? '#FEE2E2' : h.currency === 'jade' ? '#E0F2FE' : '#FEF3C7'};color:${h.limited ? '#B91C1C' : h.currency === 'jade' ? '#0369A1' : '#B45309'};">${escapeHtml(h.tag)}</span>
            <span style="font-size:11.5px;font-weight:800;color:#0E7A64;">Điểm gốc: +${h.baseScore}đ</span>
          </div>
          <div style="font-weight:800;font-size:18px;margin-top:5px;color:#0F172A;">
            ${h.emoji} ${escapeHtml(h.nameVi)}
            <span style="font-size:13px;color:#C5314E;font-weight:700;margin-left:6px;">${escapeHtml(h.nameZh)} (${escapeHtml(h.pinyin)})</span>
          </div>
          <div style="font-size:12.5px;color:#475569;margin-top:4px;line-height:1.45;">${escapeHtml(h.descVi)}</div>
          ${renderInfraBadges(h)}
          <div style="font-size:11.5px;color:#64748B;margin-bottom:8px;">
            <strong>Nội thất tặng sẵn theo nhà (không bán lại):</strong>
            ${h.defaultFurniture
              .map((df) => escapeHtml(FURNITURE_BY_ID.get(df.itemId)?.nameVi ?? df.itemId))
              .join(' · ')}
          </div>
          ${notice ? `<div style="margin-bottom:8px;padding:7px 10px;border-radius:10px;background:#FEF2F2;border:1px solid #FECACA;color:#B91C1C;font-size:12px;font-weight:700;">${escapeHtml(notice)}</div>` : ''}
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            ${
              isOwned
                ? `<span class="btn btn-sm btn-read" style="cursor:default;">${isActive ? '✓ Đang ở ngôi nhà này' : '✓ Đã sở hữu'}</span>
                   <button type="button" class="btn btn-sm btn-vocab" data-re-open-my-homes>🔑 Quản lý tại Nhà Của Tôi</button>`
                : isLimitedClosed
                  ? `<button type="button" class="btn btn-sm btn-soft" disabled>🔒 ${escapeHtml(h.eventLabelVi ?? 'LIMITED')} — Chưa tới mùa mở bán</button>`
                  : `<button type="button" class="btn btn-sm btn-comm" data-re-buy>
                      🛒 Mua ${escapeHtml(h.nameVi)} (${h.price.toLocaleString('vi-VN')} ${h.currency === 'xu' ? 'Xu' : 'Ngọc nạp'})
                    </button>`
            }
            ${h.currency === 'jade' && !isOwned ? `<span style="font-size:11px;color:#0369A1;font-weight:700;">* Nhà Ngọc cao cấp / LIMITED chỉ dùng Ngọc nạp (không dùng Ngọc Khóa)</span>` : ''}
          </div>
        </div>
      </div>

      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
        ${(
          [
            ['all', 'Tất cả (10)'],
            ['xu', '4 Nhà Xu (6k–90k)'],
            ['jade', '4 Nhà Ngọc (240–900)'],
            ['limited', '2 Nhà LIMITED (380)'],
          ] as const
        )
          .map(
            ([k, lbl]) =>
              `<button type="button" class="yw-pill yw-btn ${filterGroup === k ? 'yw-btn-primary' : ''}" style="font-size:11.5px;" data-re-filter="${k}">${lbl}</button>`,
          )
          .join('')}
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(146px,1fr));gap:7px;max-height:175px;overflow-y:auto;">
        ${list
          .map((item) => {
            const own = st.ownedHouses.includes(item.id);
            const eq = st.activeHouseId === item.id;
            const limClosed = Boolean(item.limited && !isLimitedHouseOpen(item.id));
            return `
              <button type="button" class="yw-item-btn ${item.id === selectedId ? 'is-active' : ''}" data-re-pick="${item.id}" style="padding:8px;opacity:${limClosed && !own ? 0.72 : 1};">
                <div style="font-size:21px;">${item.emoji}</div>
                <div style="font-size:12px;font-weight:800;color:#0F172A;">${escapeHtml(item.nameVi)}</div>
                <div style="font-size:10.5px;color:#64748B;">${item.infra.floors} tầng · ${item.rooms.length} phòng</div>
                <div style="font-size:11px;font-weight:800;color:${eq ? '#0E7A64' : own ? '#2563EB' : limClosed ? '#94A3B8' : item.currency === 'jade' ? '#0284C7' : '#B45309'};margin-top:2px;">
                  ${eq ? '✓ Đang ở' : own ? 'Đã sở hữu' : limClosed ? '🔒 Chưa mở' : `${item.price.toLocaleString('vi-VN')} ${item.currency === 'xu' ? 'Xu' : 'Ngọc'}`}
                </div>
              </button>`;
          })
          .join('')}
      </div>
    `;

    // Vẽ mặt tiền 2D + sơ đồ mặt bằng kiến trúc
    const fCv = card.querySelector('[data-re-facade]') as HTMLCanvasElement | null;
    const fCtx = fCv?.getContext('2d');
    if (fCv && fCtx) {
      fCtx.clearRect(0, 0, fCv.width, fCv.height);
      fCtx.save();
      fCtx.translate(104, 152);
      fCtx.scale(0.5, 0.5);
      drawHouseFacade2D(fCtx, h.id, 248, 206, false, true);
      fCtx.restore();
    }
    const pCv = card.querySelector('[data-re-plan]') as HTMLCanvasElement | null;
    const pCtx = pCv?.getContext('2d');
    if (pCv && pCtx) {
      drawHouseFloorplanPreview(pCtx, h, pCv.width, pCv.height);
    }

    card.querySelector('[data-modal-close]')?.addEventListener('click', ctx.closeModal);
    card.querySelectorAll<HTMLElement>('[data-re-filter]').forEach((b) => {
      b.addEventListener('click', () => {
        filterGroup = (b.dataset.reFilter as typeof filterGroup) ?? 'all';
        render(card);
      });
    });
    card.querySelectorAll<HTMLElement>('[data-re-pick]').forEach((b) => {
      b.addEventListener('click', () => {
        selectedId = (b.dataset.rePick as HouseStyleId) ?? selectedId;
        notice = '';
        render(card);
      });
    });
    card.querySelector('[data-re-open-my-homes]')?.addEventListener('click', () => {
      openMyHomesModal(ctx);
    });
    card.querySelector('[data-re-buy]')?.addEventListener('click', async () => {
      notice = '';
      if (h.currency === 'jade') {
        const tok = await ctx.getIdToken();
        if (!tok) {
          audioService.playSfx('err');
          notice = 'Nhà Ngọc / LIMITED yêu cầu đăng nhập tài khoản để xác thực sổ cái Ngọc nạp trên máy chủ!';
          render(card);
          return;
        }
        const srv = await buyHouseWithServer({ idToken: tok, houseId: h.id, xuBalance: ctx.getCoins() });
        if (!srv.ok) {
          audioService.playSfx('err');
          notice =
            srv.error === 'paid-jade-required'
              ? `Cần ${h.price} Ngọc nạp (nhà cao cấp / LIMITED không dùng Ngọc Khóa).`
              : srv.error === 'limited-closed'
                ? 'Nhà LIMITED hiện chưa tới mùa sự kiện mở bán!'
                : `Không thể hoàn tất mua nhà (${srv.error ?? 'lỗi máy chủ'}).`;
          render(card);
          return;
        }
        if (srv.wallet) ctx.onSyncWalletFromServer(srv.wallet);
      } else {
        const pay = await ctx.spendXu(h.price);
        if (!pay.ok) {
          audioService.playSfx('err');
          notice = pay.error ?? `Bạn cần đủ ${h.price.toLocaleString('vi-VN')} Xu để mua ${h.nameVi}!`;
          render(card);
          return;
        }
        const tok = await ctx.getIdToken();
        if (tok) {
          void buyHouseWithServer({ idToken: tok, houseId: h.id, xuBalance: pay.coins + h.price });
        }
      }

      const nextState = ctx.getHousingState();
      if (!nextState.ownedHouses.includes(h.id)) nextState.ownedHouses.push(h.id);
      nextState.activeHouseId = h.id;
      nextState.layouts[h.id] = buildDefaultHouseLayout(h.id);
      ctx.onSaveHousingState(nextState);
      ctx.onEquipHouse(h.id);
      audioService.playSfx('ok');
      confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
      ctx.onShowToast(`🎉 Chúc mừng sở hữu ${h.nameVi} (${h.infra.floors} tầng · ${h.rooms.length} phòng)!`);
      render(card);
    });
  };

  ctx.openModal('', render);
}

/** 2. TIỆM NỘI THẤT — Lọc theo nhà đang ở, làm mờ + ghi lý do món thiếu hạ tầng, 3 lớp bề mặt & Hán tự/Pinyin. */
export function openFurnitureShopModal(ctx: HousingModalContext): void {
  let tab: 'rooms' | 'appliance' | 'surfaces' | 'themes' = 'rooms';
  let catFilter: 'all' | 'bedroom' | 'living' | 'kitchen' | 'bathroom' | 'decor' = 'all';
  let notice = '';

  const renderItemCard = (
    item: FurnitureCatalogItem,
    elig: { allowed: boolean; reasonVi?: string },
    ownedCount: number,
  ): string => {
    const lockedOk = isHousingItemLockedJadeAllowed(item.currency, item.price, item.limited);
    return `
      <div style="padding:10px;border-radius:14px;border:1.5px solid ${elig.allowed ? '#E5D7C3' : '#E2E8F0'};background:${elig.allowed ? '#FFFFFF' : '#F8FAFC'};opacity:${elig.allowed ? 1 : 0.6};display:flex;flex-direction:column;justify-content:space-between;gap:6px;">
        <div>
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:6px;">
            <div>
              <div style="font-weight:800;font-size:13px;color:#0F172A;">${escapeHtml(item.nameVi)}</div>
              <div style="font-size:11.5px;color:#C5314E;font-weight:700;display:flex;align-items:center;gap:4px;">
                <span>${escapeHtml(item.nameZh)} (${escapeHtml(item.pinyin)})</span>
                <button type="button" data-speak-zh="${escapeHtml(item.nameZh)}" style="border:none;background:#FFF0F4;border-radius:6px;padding:1px 5px;cursor:pointer;font-size:11px;" title="Nghe phát âm tiếng Trung">🔊</button>
              </div>
            </div>
            <span style="font-size:10.5px;font-weight:800;padding:2px 7px;border-radius:999px;background:#F1F5F9;color:#475569;">${item.widthCells}×${item.heightCells} ô · +${item.score}đ</span>
          </div>
          <div style="font-size:11.5px;color:#64748B;margin-top:4px;line-height:1.38;">${escapeHtml(item.descVi)}</div>
          ${
            !elig.allowed
              ? `<div style="margin-top:6px;padding:5px 8px;border-radius:8px;background:#FEF2F2;border:1px solid #FECACA;color:#B91C1C;font-size:11px;font-weight:700;">🔒 ${escapeHtml(elig.reasonVi ?? 'Nhà hiện tại chưa đạt điều kiện hạ tầng.')}</div>`
              : ''
          }
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-top:4px;">
          <div style="font-size:11.5px;font-weight:800;color:${item.currency === 'jade' ? '#0284C7' : '#B45309'};">
            ${item.price.toLocaleString('vi-VN')} ${item.currency === 'xu' ? 'Xu' : lockedOk ? 'Ngọc (Ngọc Khóa OK)' : 'Ngọc nạp'}
            ${ownedCount > 0 ? `<span style="color:#0E7A64;margin-left:4px;">· Kho: ${ownedCount}</span>` : ''}
          </div>
          <button type="button" class="btn btn-sm ${elig.allowed ? 'btn-comm' : 'btn-soft'}" data-buy-furn="${item.id}" ${elig.allowed ? '' : 'disabled'}>
            ${elig.allowed ? 'Mua' : 'Thiếu hạ tầng'}
          </button>
        </div>
      </div>`;
  };

  const render = (card: HTMLElement) => {
    const st = ctx.getHousingState();
    const house = getActiveHouseSpec(st);
    const acCount = countPlacedAcInHouse(st);
    const coins = ctx.getCoins();
    const jade = ctx.getJadeBreakdown();

    const invCounts = new Map<string, number>();
    for (const e of st.inventory) invCounts.set(e.itemId, (invCounts.get(e.itemId) ?? 0) + 1);

    let bodyHtml = '';
    if (tab === 'rooms' || tab === 'appliance') {
      const pool = FURNITURE_CATALOG.filter((item) => {
        if (tab === 'appliance') return item.category === 'appliance' || Boolean(item.requirement);
        if (catFilter === 'all') return true;
        return item.category === catFilter;
      });
      const usable: { item: FurnitureCatalogItem; elig: { allowed: boolean; reasonVi?: string } }[] = [];
      const locked: { item: FurnitureCatalogItem; elig: { allowed: boolean; reasonVi?: string } }[] = [];
      for (const item of pool) {
        const elig = checkFurnitureEligibility(house, item, acCount);
        if (elig.allowed) usable.push({ item, elig });
        else locked.push({ item, elig });
      }

      bodyHtml = `
        ${
          tab === 'rooms'
            ? `<div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px;">
                ${(
                  [
                    ['all', 'Tất cả'],
                    ['bedroom', '🛏️ Phòng ngủ'],
                    ['living', '🛋️ Phòng khách'],
                    ['kitchen', '🍳 Phòng bếp'],
                    ['bathroom', '🛁 Phòng tắm'],
                    ['decor', '🪴 Trang trí & Pet'],
                  ] as const
                )
                  .map(
                    ([k, lbl]) =>
                      `<button type="button" class="yw-pill yw-btn ${catFilter === k ? 'yw-btn-primary' : ''}" style="font-size:11px;padding:4px 9px;" data-furn-cat="${k}">${lbl}</button>`,
                  )
                  .join('')}
              </div>`
            : ''
        }
        <div style="max-height:330px;overflow-y:auto;padding-right:2px;">
          <div style="font-weight:800;font-size:12.5px;color:#0E7A64;margin-bottom:6px;">✅ Nhà hiện tại dùng được (${usable.length} món):</div>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(235px,1fr));gap:8px;margin-bottom:14px;">
            ${usable.map((u) => renderItemCard(u.item, u.elig, invCounts.get(u.item.id) ?? 0)).join('')}
          </div>
          ${
            locked.length > 0
              ? `
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:8px;flex-wrap:wrap;">
                  <div style="font-weight:800;font-size:12.5px;color:#B91C1C;">🔒 Nhà bạn chưa dùng được (${locked.length} món — thiếu hạ tầng):</div>
                  <button type="button" class="btn btn-sm btn-read" data-furn-go-re style="font-size:11px;padding:4px 9px;">🏠 Xem Tiệm Địa Ốc nâng cấp nhà</button>
                </div>
                <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(235px,1fr));gap:8px;">
                  ${locked.map((l) => renderItemCard(l.item, l.elig, invCounts.get(l.item.id) ?? 0)).join('')}
                </div>`
              : ''
          }
        </div>`;
    } else if (tab === 'surfaces') {
      bodyHtml = `
        <div style="font-size:12px;color:#475569;margin-bottom:8px;padding:8px 10px;border-radius:10px;background:#FFF7EB;border:1px solid #F5C443;">
          Mỗi bộ gồm đủ <strong>3 lớp: Giấy dán tường · Gạch sàn · Trần (kèm đèn trần)</strong>, áp dụng cho <strong>1 phòng</strong> (muốn ốp cả nhà mua theo số phòng). Giá 500–8.000 Xu/bộ.
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:8px;max-height:310px;overflow-y:auto;">
          ${SURFACE_PACKS.map((sp) => {
            const owned = st.ownedSurfacePacks[sp.id] ?? 0;
            return `
              <div style="padding:10px;border-radius:14px;border:1.5px solid #E5D7C3;background:#FFFFFF;display:flex;flex-direction:column;justify-content:space-between;gap:6px;">
                <div style="display:flex;gap:10px;align-items:center;">
                  <div style="width:44px;height:44px;border-radius:10px;border:1.8px solid #3B2A2E;flex-shrink:0;background:linear-gradient(160deg,${sp.ceilingMain} 0%,${sp.wallpaperTop} 38%,${sp.floorMain} 72%,${sp.ceilingTrim} 100%);"></div>
                  <div>
                    <div style="font-weight:800;font-size:13px;">${escapeHtml(sp.nameVi)}</div>
                    <div style="font-size:11px;color:#C5314E;font-weight:700;">${escapeHtml(sp.nameZh)} (${escapeHtml(sp.pinyin)}) <button type="button" data-speak-zh="${escapeHtml(sp.nameZh)}" style="border:none;background:#FFF0F4;border-radius:6px;padding:1px 4px;cursor:pointer;">🔊</button></div>
                    <div style="font-size:11px;color:#0E7A64;font-weight:700;">+${sp.score} Điểm Nhà · Đang có: ${owned} bộ</div>
                  </div>
                </div>
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <span style="font-weight:800;font-size:12px;color:#B45309;">${sp.priceXu.toLocaleString('vi-VN')} Xu / phòng</span>
                  <button type="button" class="btn btn-sm btn-comm" data-buy-surf="${sp.id}">Mua 1 bộ</button>
                </div>
              </div>`;
          }).join('')}
        </div>`;
    } else {
      const themes = Object.keys(THEME_LABELS) as ThemeId[];
      bodyHtml = `
        <div style="font-size:12px;color:#475569;margin-bottom:8px;">
          Trang trí đủ <strong>3 lớp bề mặt + tối thiểu 3 món nội thất cùng chủ đề trong 1 phòng</strong> sẽ mở khóa <strong>+150 Điểm Nhà & Huy hiệu Bộ sưu tập</strong>!
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(225px,1fr));gap:8px;max-height:310px;overflow-y:auto;">
          ${themes
            .map((tid) => {
              const info = THEME_LABELS[tid];
              const matching = FURNITURE_CATALOG.filter((f) => f.themeId === tid);
              return `
                <div style="padding:10px;border-radius:14px;border:1.5px solid ${info.color};background:#FFFFFF;">
                  <div style="font-weight:800;font-size:13.5px;color:${info.color};">🏅 ${escapeHtml(info.badgeVi)}</div>
                  <div style="font-size:11.5px;color:#475569;margin:4px 0 6px;">Gồm ${matching.length} món đặc trưng:</div>
                  <div style="font-size:11px;color:#64748B;line-height:1.45;">
                    ${matching.map((m) => escapeHtml(m.nameVi)).join(' · ')}
                  </div>
                </div>`;
            })
            .join('')}
        </div>`;
    }

    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
        <div>
          <h3 style="margin:0;font-size:19.5px;color:#0F172A;">🛋️ Tiệm Nội Thất & Trang Trí</h3>
          <div style="font-size:12px;color:#64748B;margin-top:2px;">
            Đang lọc cho nhà ở hiện tại: <strong style="color:#0E7A64;">${house.emoji} ${escapeHtml(house.nameVi)}</strong> ·
            <strong style="color:#B45309;">${coins.toLocaleString('vi-VN')} Xu</strong> ·
            <strong style="color:#0284C7;">${jade.paid} Ngọc nạp</strong> ·
            <strong>🔒 ${jade.locked} Ngọc Khóa</strong>
          </div>
        </div>
        <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
      </div>

      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
        <button type="button" class="yw-pill yw-btn ${tab === 'rooms' ? 'yw-btn-primary' : ''}" data-ftab="rooms">🪑 Nội thất theo phòng</button>
        <button type="button" class="yw-pill yw-btn ${tab === 'appliance' ? 'yw-btn-primary' : ''}" data-ftab="appliance">❄️ Điện máy & Hạ tầng</button>
        <button type="button" class="yw-pill yw-btn ${tab === 'surfaces' ? 'yw-btn-primary' : ''}" data-ftab="surfaces">🎨 Giấy tường · Sàn · Trần</button>
        <button type="button" class="yw-pill yw-btn ${tab === 'themes' ? 'yw-btn-primary' : ''}" data-ftab="themes">🏅 Bộ sưu tập Chủ đề</button>
      </div>

      ${notice ? `<div style="margin-bottom:8px;padding:7px 10px;border-radius:10px;background:#FEF2F2;border:1px solid #FECACA;color:#B91C1C;font-size:12px;font-weight:700;">${escapeHtml(notice)}</div>` : ''}
      ${bodyHtml}
    `;

    card.querySelector('[data-modal-close]')?.addEventListener('click', ctx.closeModal);
    card.querySelectorAll<HTMLElement>('[data-ftab]').forEach((b) => {
      b.addEventListener('click', () => {
        tab = (b.dataset.ftab as typeof tab) ?? 'rooms';
        notice = '';
        render(card);
      });
    });
    card.querySelectorAll<HTMLElement>('[data-furn-cat]').forEach((b) => {
      b.addEventListener('click', () => {
        catFilter = (b.dataset.furnCat as typeof catFilter) ?? 'all';
        render(card);
      });
    });
    card.querySelectorAll<HTMLElement>('[data-speak-zh]').forEach((b) => {
      b.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const zh = b.dataset.speakZh;
        if (zh && typeof window !== 'undefined' && 'speechSynthesis' in window) {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(zh);
          u.lang = 'zh-CN';
          u.rate = 0.9;
          window.speechSynthesis.speak(u);
        }
      });
    });
    card.querySelector('[data-furn-go-re]')?.addEventListener('click', () => {
      openRealEstateShopModal(ctx);
    });
    card.querySelectorAll<HTMLElement>('[data-buy-furn]').forEach((b) => {
      b.addEventListener('click', async () => {
        const id = b.dataset.buyFurn;
        const item = id ? FURNITURE_BY_ID.get(id) : undefined;
        if (!item) return;
        const elig = checkFurnitureEligibility(house, item, acCount);
        if (!elig.allowed) {
          audioService.playSfx('err');
          notice = elig.reasonVi ?? 'Nhà hiện tại chưa đạt hạ tầng.';
          render(card);
          return;
        }
        let entryUid = nextHousingUid('furn');
        if (item.currency === 'jade') {
          const tok = await ctx.getIdToken();
          if (!tok) {
            audioService.playSfx('err');
            notice = 'Đồ mua bằng Ngọc cần đăng nhập tài khoản để trừ Ngọc từ máy chủ!';
            render(card);
            return;
          }
          const srv = await buyFurnitureWithServer({
            idToken: tok,
            itemId: item.id,
            xuBalance: ctx.getCoins(),
            currentAcCount: acCount,
          });
          if (!srv.ok) {
            audioService.playSfx('err');
            notice = `Không thể mua (${srv.error ?? 'lỗi máy chủ'}).`;
            render(card);
            return;
          }
          if (srv.wallet) ctx.onSyncWalletFromServer(srv.wallet);
          if (srv.entryUid) entryUid = srv.entryUid;
        } else {
          const pay = await ctx.spendXu(item.price);
          if (!pay.ok) {
            audioService.playSfx('err');
            notice = pay.error ?? `Chưa đủ ${item.price.toLocaleString('vi-VN')} Xu!`;
            render(card);
            return;
          }
        }

        const nextSt = ctx.getHousingState();
        nextSt.inventory.push({ uid: entryUid, itemId: item.id, isDefault: false });
        ctx.onSaveHousingState(nextSt);
        audioService.playSfx('ok');
        ctx.onShowToast(`🛋️ Đã mua ${item.nameVi} vào Kho Nội Thất! Về nhà bấm "Trang trí lưới" để đặt nhé.`);
        notice = '';
        render(card);
      });
    });

    card.querySelectorAll<HTMLElement>('[data-buy-surf]').forEach((b) => {
      b.addEventListener('click', async () => {
        const packId = b.dataset.buySurf;
        const pack = SURFACE_PACKS.find((s) => s.id === packId);
        if (!pack) return;
        const pay = await ctx.spendXu(pack.priceXu);
        if (!pay.ok) {
          audioService.playSfx('err');
          notice = pay.error ?? `Chưa đủ ${pack.priceXu.toLocaleString('vi-VN')} Xu!`;
          render(card);
          return;
        }
        const nextSt = ctx.getHousingState();
        nextSt.ownedSurfacePacks[pack.id] = (nextSt.ownedSurfacePacks[pack.id] ?? 0) + 1;
        ctx.onSaveHousingState(nextSt);
        audioService.playSfx('ok');
        ctx.onShowToast(`🎨 Đã mua 1 ${pack.nameVi} (ốp được 1 phòng)!`);
        notice = '';
        render(card);
      });
    });
  };

  ctx.openModal('', render);
}

/**
 * 3. NHÀ CỦA TÔI (đổi từ "Tủ Kiến Trúc" cũ — Phần C mục 4):
 * CHỈ quản lý: chọn nhà đang ở · vào nhà trang trí · xem phiếu hạ tầng · Điểm Nhà · thăm nhà bạn bè & thả tim.
 * TUYỆT ĐỐI KHÔNG bán nhà ở đây (dẫn ra Tiệm Địa Ốc / Tiệm Nội Thất trên phố).
 */
export function openMyHomesModal(ctx: HousingModalContext): void {
  let tab: 'my_homes' | 'friends' = 'my_homes';

  const render = (card: HTMLElement) => {
    const st = ctx.getHousingState();
    const active = getActiveHouseSpec(st);
    const score = computeHomeScore(st);

    const bodyHtml =
      tab === 'my_homes'
        ? `
          <div style="display:grid;grid-template-columns:200px 1fr;gap:12px;padding:12px;border-radius:16px;background:linear-gradient(155deg,#FFF8EB,#EBFDF9);border:1.5px solid #E5D7C3;margin-bottom:12px;">
            <canvas data-mh-preview width="196" height="156" style="width:196px;height:156px;border-radius:12px;background:linear-gradient(180deg,#CBEFFF,#FFFDF7);border:1px solid #CBD5E1;"></canvas>
            <div>
              <div style="font-size:11px;font-weight:800;color:#0E7A64;">NHÀ ĐANG Ở (HIỂN THỊ TẠI HỒ TÂY HỒ)</div>
              <div style="font-weight:800;font-size:18px;color:#0F172A;margin-top:2px;">${active.emoji} ${escapeHtml(active.nameVi)}</div>
              <div style="font-size:12px;color:#475569;margin-top:3px;">
                🏆 Điểm Nhà: <strong>${score.totalScore.toLocaleString('vi-VN')}</strong> (${escapeHtml(score.rankBadgeVi)}) · ❤️ <strong>${st.heartsReceived}</strong> tim
              </div>
              ${renderInfraBadges(active)}
              ${
                score.completedThemes.length > 0
                  ? `<div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px;">
                      ${score.completedThemes
                        .map(
                          (t) =>
                            `<span style="font-size:11px;font-weight:800;padding:2px 8px;border-radius:999px;background:#FEF3C7;color:#B45309;">🏅 ${escapeHtml(t.badgeVi)} (${escapeHtml(t.roomNameVi)})</span>`,
                        )
                        .join('')}
                    </div>`
                  : ''
              }
              <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;">
                <button type="button" class="btn btn-sm btn-comm" data-mh-enter>🚪 Vào Nhà Trang Trí (Lưới 4 hướng)</button>
                <button type="button" class="btn btn-sm btn-vocab" data-mh-go-furn>🛋️ Tới Tiệm Nội Thất</button>
                <button type="button" class="btn btn-sm btn-read" data-mh-go-re>🏠 Tới Tiệm Địa Ốc Mua Thêm Nhà</button>
              </div>
            </div>
          </div>

          <div style="font-weight:800;font-size:13px;color:#0F172A;margin-bottom:6px;">
            Các ngôi nhà bạn đang sở hữu (${st.ownedHouses.length}/10) — Bấm để đổi nhà đang ở:
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:8px;max-height:165px;overflow-y:auto;">
            ${st.ownedHouses
              .map((hId) => {
                const h = WORLD_HOUSE_BY_ID.get(hId);
                if (!h) return '';
                const isAct = st.activeHouseId === h.id;
                return `
                  <button type="button" class="yw-item-btn ${isAct ? 'is-active' : ''}" data-mh-select="${h.id}" style="padding:9px;text-align:left;">
                    <div style="font-size:22px;">${h.emoji}</div>
                    <div style="font-weight:800;font-size:12.5px;color:#0F172A;">${escapeHtml(h.nameVi)}</div>
                    <div style="font-size:10.5px;color:#64748B;">${h.infra.floors} tầng · ${h.rooms.length} phòng</div>
                    <div style="font-size:11px;font-weight:800;color:${isAct ? '#0E7A64' : '#2563EB'};margin-top:3px;">${isAct ? '✓ Đang ở' : 'Chọn ở nhà này'}</div>
                  </button>`;
              })
              .join('')}
          </div>
        `
        : `
          <div style="font-size:12.5px;color:#475569;margin-bottom:10px;padding:9px 12px;border-radius:12px;background:#FFF7EB;border:1px solid #F5C443;">
            Ghé thăm nhà bạn bè để tham khảo cách phối 3 lớp bề mặt, xem bể cá Sổ Cá và <strong>thả tim ❤️</strong> (tính danh vọng & bảng xếp hạng, không phát tài nguyên).
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;max-height:300px;overflow-y:auto;">
            ${SAMPLE_FRIEND_HOUSES.map((f, idx) => {
              const fh = WORLD_HOUSE_BY_ID.get(f.houseId) ?? WORLD_HOUSES[0];
              const hearted = st.heartedFriendIds.includes(f.friendId);
              return `
                <div style="padding:10px 12px;border-radius:14px;border:1.5px solid #E5D7C3;background:#FFFFFF;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                  <div>
                    <div style="font-weight:800;font-size:14px;color:#0F172A;">
                      #${idx + 1} ${escapeHtml(f.name)} · ${fh.emoji} ${escapeHtml(fh.nameVi)}
                    </div>
                    <div style="font-size:11.5px;color:#64748B;margin-top:2px;">
                      🏆 Điểm Nhà: <strong>${f.homeScore.toLocaleString('vi-VN')}</strong> · ❤️ <strong>${f.hearts + (hearted ? 1 : 0)}</strong> tim ${f.themeBadge ? `· 🏅 ${escapeHtml(f.themeBadge)}` : ''}
                    </div>
                    <div style="font-size:11.5px;color:#475569;margin-top:2px;">${escapeHtml(f.taglineVi)}</div>
                  </div>
                  <button type="button" class="btn btn-sm btn-comm" data-visit-friend="${f.friendId}">🏡 Thăm nhà</button>
                </div>`;
            }).join('')}
          </div>
        `;

    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
        <div>
          <h3 style="margin:0;font-size:19.5px;color:#0F172A;">🔑 Nhà Của Tôi (Quản Lý & Xếp Hạng)</h3>
          <div style="font-size:12px;color:#64748B;">Chọn nhà đang ở · Xem Phiếu Hạ Tầng · Thăm nhà bạn bè (Mua nhà mới tại Tiệm Địa Ốc trên phố)</div>
        </div>
        <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
      </div>

      <div style="display:flex;gap:6px;margin-bottom:10px;">
        <button type="button" class="yw-pill yw-btn ${tab === 'my_homes' ? 'yw-btn-primary' : ''}" data-mhtab="my_homes">🏠 Nhà đang sở hữu (${st.ownedHouses.length})</button>
        <button type="button" class="yw-pill yw-btn ${tab === 'friends' ? 'yw-btn-primary' : ''}" data-mhtab="friends">🏆 BXH Điểm Nhà & Thăm Bạn Bè</button>
      </div>

      ${bodyHtml}
    `;

    const cv = card.querySelector('[data-mh-preview]') as HTMLCanvasElement | null;
    const c2d = cv?.getContext('2d');
    if (cv && c2d) {
      c2d.clearRect(0, 0, cv.width, cv.height);
      c2d.save();
      c2d.translate(98, 146);
      c2d.scale(0.48, 0.48);
      drawHouseFacade2D(c2d, active.id, 248, 206, false, true);
      c2d.restore();
    }

    card.querySelector('[data-modal-close]')?.addEventListener('click', ctx.closeModal);
    card.querySelectorAll<HTMLElement>('[data-mhtab]').forEach((b) => {
      b.addEventListener('click', () => {
        tab = (b.dataset.mhtab as typeof tab) ?? 'my_homes';
        render(card);
      });
    });
    card.querySelectorAll<HTMLElement>('[data-mh-select]').forEach((b) => {
      b.addEventListener('click', () => {
        const hId = b.dataset.mhSelect as HouseStyleId;
        const nextSt = ctx.getHousingState();
        if (!nextSt.ownedHouses.includes(hId)) return;
        nextSt.activeHouseId = hId;
        if (!nextSt.layouts[hId]) nextSt.layouts[hId] = buildDefaultHouseLayout(hId);
        ctx.onSaveHousingState(nextSt);
        ctx.onEquipHouse(hId);
        audioService.playSfx('ok');
        const spec = WORLD_HOUSE_BY_ID.get(hId);
        ctx.onShowToast(`🏠 Đã chuyển nhà đang ở sang ${spec?.nameVi ?? hId}!`);
        render(card);
      });
    });
    card.querySelector('[data-mh-enter]')?.addEventListener('click', () => {
      ctx.closeModal();
      ctx.onEnterMyHouse();
    });
    card.querySelector('[data-mh-go-re]')?.addEventListener('click', () => {
      ctx.closeModal();
      ctx.onGoToRealEstateStreet();
    });
    card.querySelector('[data-mh-go-furn]')?.addEventListener('click', () => {
      ctx.closeModal();
      ctx.onGoToFurnitureStreet();
    });
    card.querySelectorAll<HTMLElement>('[data-visit-friend]').forEach((b) => {
      b.addEventListener('click', () => {
        const fid = b.dataset.visitFriend;
        const found = SAMPLE_FRIEND_HOUSES.find((x) => x.friendId === fid);
        if (!found) return;
        ctx.closeModal();
        ctx.onVisitFriendHouse(found);
      });
    });
  };

  ctx.openModal('', render);
}
