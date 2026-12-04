/**
 * Modal Tiệm Cá (SPEC-CAU-CA-YUBAO.md mục 10) — nằm ngay trong mỗi khu câu (Sông · Hồ Tây · Biển).
 * 1 NPC lo đủ 4 chức năng, đồng giá mọi khu:
 *  1. Bán cá: bán từng con hoặc "Bán hết túi" (cá siêu hiếm / 鲲 cộng Ngọc Khóa qua Worker)
 *  2. Mua đồ câu: 8 Cần câu · 8 cấp Dây · 3 loại Mồi · nâng cấp Túi Câu (40 / 80)
 *  3. Sửa cần: phí 40% giá mua khôi phục đầy bền (cần Ngọc trả bằng Ngọc Khóa)
 *  4. Bán phế liệu: cần hỏng (0 bền) bán lại 10% giá mua
 */

import { escapeHtml } from '../utils/html';
import { audioService } from '../services/audioPlayer';
import {
  earnWorldCoins,
  ensureProgress,
  getCoins,
  getSignedInIdToken,
  spendWorldCoins,
  syncWalletIntoProgress,
} from '../services/srsEngine';
import { getJadeBreakdown } from '../services/shopApi';
import {
  buyFishingJadeGearWithServer,
  repairFishingJadeRodWithServer,
  sellRareFishWithServer,
} from '../services/fishingApi';
import {
  computeFishSellPrice,
  FISH_BY_ID,
  FISH_RARITY_META,
  FISH_SIZE_META,
  FISHING_BAGS,
  FISHING_BAITS,
  FISHING_LINE_BY_ID,
  FISHING_LINES,
  FISHING_ROD_BY_ID,
  FISHING_RODS,
  computeRodRepairCost,
  computeRodScrapValue,
  type BaitId,
} from './fishingCatalog';
import { drawFishIllustration } from './fishingArt';
import {
  addBoughtRod,
  getBagCapacity,
  repairOwnedRod,
  saveFishingState,
  scrapBrokenRod,
  type FishingSaveState,
} from './fishingState';

export interface FishShopCallbacks {
  getState: () => FishingSaveState;
  setState: (next: FishingSaveState) => void;
  onWalletChanged: (coins: number, jadePaid: number, jadeLocked: number) => void;
  onToast: (msg: string) => void;
}

type ShopTab = 'sell' | 'buy' | 'repair' | 'scrap';

export function openFishShopModal(
  hostOverlayParent: HTMLElement,
  zoneLabelVi: string,
  cb: FishShopCallbacks,
): () => void {
  const overlay = document.createElement('div');
  overlay.className = 'yw-modal-backdrop';
  overlay.style.cssText =
    'position:fixed;inset:0;z-index:85;background:rgba(15,23,42,0.48);backdrop-filter:blur(5px);display:flex;align-items:center;justify-content:center;padding:12px;';

  const card = document.createElement('div');
  card.style.cssText =
    'width:min(920px,100%);max-height:90vh;overflow:auto;background:#FAF6F0;border:2.5px solid #5C4033;border-radius:22px;padding:16px 18px;box-shadow:0 20px 48px rgba(15,23,42,0.34);color:#352832;font-family:"Baloo 2","Segoe UI",sans-serif;';
  overlay.appendChild(card);

  let activeTab: ShopTab = 'sell';
  let notice = '';
  let shopBusy = false;
  let coins = 0;
  let jadePaid = 0;
  let jadeLocked = 0;

  const refreshWallet = async () => {
    const p = await ensureProgress();
    coins = getCoins(p);
    const jb = getJadeBreakdown(p);
    jadePaid = jb.paid;
    jadeLocked = jb.locked;
    cb.onWalletChanged(coins, jadePaid, jadeLocked);
  };

  const close = () => {
    overlay.remove();
  };

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });

  const render = async () => {
    await refreshWallet();
    const st = cb.getState();
    const cap = getBagCapacity(st);
    const totalBagXu = st.bagFish.reduce((s, f) => s + f.xuPrice, 0);
    const totalBagJade = st.bagFish.reduce((s, f) => s + f.lockedJade, 0);
    const curLine = FISHING_LINE_BY_ID.get(st.lineId) ?? FISHING_LINES[0];

    const tabBtn = (id: ShopTab, label: string) =>
      `<button type="button" data-fshop-tab="${id}" style="padding:7px 14px;border-radius:12px;border:2px solid #3B2A2E;font:800 13px inherit;cursor:pointer;background:${
        activeTab === id ? '#186E8C' : '#FFF6EA'
      };color:${activeTab === id ? '#FFFFFF' : '#3B2A2E'};">${label}</button>`;

    let bodyHtml = '';

    if (activeTab === 'sell') {
      if (st.bagFish.length === 0) {
        bodyHtml = `
          <div style="text-align:center;padding:28px 16px;background:#F6F1E7;border-radius:16px;border:2px dashed #C7B9A5;">
            <div style="font-size:34px;margin-bottom:6px;">🧺</div>
            <div style="font-weight:800;font-size:16px;">Túi Câu đang trống (0/${cap} con)</div>
            <div style="font-size:13px;color:#57534E;margin-top:4px;">Ra bờ hồ hoặc cầu gỗ thả cần câu cá rồi mang qua đây bán lấy Xu & Ngọc Khóa nhé!</div>
          </div>
        `;
      } else {
        bodyHtml = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;background:#EEF9F6;border:2px solid #15B89A;border-radius:14px;padding:10px 14px;margin-bottom:12px;">
            <div>
              <div style="font-weight:800;font-size:14px;">Túi Câu hiện có ${st.bagFish.length}/${cap} con</div>
              <div style="font-size:12.5px;color:#0E6B59;">Tổng giá trị: <b>${totalBagXu.toLocaleString('vi-VN')} Xu</b>${
                totalBagJade > 0 ? ` + <b>🔒 ${totalBagJade} Ngọc Khóa</b>` : ''
              }</div>
            </div>
            <button type="button" data-sell-all style="padding:9px 16px;border-radius:12px;border:2px solid #3B2A2E;background:#15B89A;color:#fff;font:800 13px inherit;cursor:pointer;">
              💰 Bán hết túi (+${totalBagXu.toLocaleString('vi-VN')} Xu${totalBagJade > 0 ? ` · +${totalBagJade}🔒` : ''})
            </button>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px;">
            ${st.bagFish
              .map((item) => {
                const sp = FISH_BY_ID.get(item.fishId);
                if (!sp) return '';
                const rm = FISH_RARITY_META[sp.rarity];
                const sm = FISH_SIZE_META[item.size];
                return `
                  <div style="background:#FFFFFF;border:2px solid #E5DAC8;border-radius:14px;padding:10px;display:flex;flex-direction:column;gap:6px;">
                    <div style="display:flex;align-items:center;gap:8px;">
                      <canvas data-fish-thumb="${sp.id}" width="92" height="58" style="width:74px;height:46px;background:#EFF8FC;border-radius:10px;border:1.5px solid #D5E8F0;flex-shrink:0;"></canvas>
                      <div style="min-width:0;">
                        <div style="font-weight:800;font-size:14px;">${escapeHtml(sp.hanzi)} <span style="font-size:11.5px;color:#57534E;font-weight:600;">${escapeHtml(sp.pinyin)}</span></div>
                        <div style="font-size:12px;font-weight:700;">${escapeHtml(sp.nameVi)}</div>
                        <div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:2px;">
                          <span style="font-size:10.5px;font-weight:800;padding:1px 6px;border-radius:99px;background:${rm.bg};color:${rm.color};">${rm.labelVi}</span>
                          <span style="font-size:10.5px;font-weight:700;padding:1px 6px;border-radius:99px;background:#F5EFE4;color:#44403C;">${sm.labelVi} · ${item.weightKg}kg</span>
                        </div>
                      </div>
                    </div>
                    <button type="button" data-sell-one="${item.uid}" style="padding:6px 10px;border-radius:10px;border:2px solid #3B2A2E;background:#FFD147;color:#3B2A2E;font:800 12px inherit;cursor:pointer;">
                      Bán · +${item.xuPrice.toLocaleString('vi-VN')} Xu${item.lockedJade > 0 ? ` + 🔒${item.lockedJade} Ngọc` : ''}
                    </button>
                  </div>
                `;
              })
              .join('')}
          </div>
        `;
      }
    } else if (activeTab === 'buy') {
      bodyHtml = `
        <h3 style="margin:4px 0 8px;font-size:15px;">🎣 8 Cần Câu (5 Cần Xu + 3 Cần Ngọc)</h3>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px;margin-bottom:16px;">
          ${FISHING_RODS.map((r) => {
            const priceText =
              r.currency === 'xu'
                ? `${r.price.toLocaleString('vi-VN')} Xu`
                : `${r.price} Ngọc${r.lockedJadeAllowed ? ' (Ngọc Khóa OK)' : ' (Chỉ Ngọc nạp)'}`;
            const badge = r.seaAllowed ? '🌊 Câu Biển OK' : '🏞️ Sông & Hồ Tây';
            return `
              <div style="background:#FFFFFF;border:2px solid ${r.currency === 'jade' ? '#7C3AED' : '#E5DAC8'};border-radius:14px;padding:10px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;">
                <div>
                  <div style="display:flex;justify-content:space-between;align-items:center;">
                    <span style="font-weight:800;font-size:13.5px;">#${r.tier} ${escapeHtml(r.nameVi)}</span>
                    <span style="font-size:11px;font-weight:800;padding:1px 6px;border-radius:99px;background:#EEF6FF;color:#1D4ED8;">Power ${r.power}</span>
                  </div>
                  <div style="font-size:11.5px;color:#57534E;">${escapeHtml(r.nameZh)} · ${escapeHtml(r.pinyin)}</div>
                  <div style="font-size:11px;color:#44403C;margin-top:3px;">${escapeHtml(r.lookVi)}</div>
                  <div style="font-size:11px;font-weight:700;color:#0D826C;margin-top:3px;">Bền: ${r.maxDurability} · ${badge}</div>
                </div>
                <button type="button" data-buy-rod="${r.id}" style="padding:6px 8px;border-radius:10px;border:2px solid #3B2A2E;background:${
                  r.currency === 'jade' ? (r.lockedJadeAllowed ? '#14B8A6' : '#7C3AED') : '#FFD147'
                };color:${r.currency === 'jade' ? '#fff' : '#3B2A2E'};font:800 12px inherit;cursor:pointer;">
                  Mua · ${priceText}
                </button>
              </div>
            `;
          }).join('')}
        </div>

        <h3 style="margin:4px 0 8px;font-size:15px;">🦐 Mồi Câu (đang có: Thường ${st.baits.bait_common} · Thơm ${st.baits.bait_aroma} · Vàng ${st.baits.bait_gold})</h3>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:8px;margin-bottom:16px;">
          ${FISHING_BAITS.map((b) => `
            <div style="background:#FFFFFF;border:2px solid #E5DAC8;border-radius:14px;padding:10px;display:flex;flex-direction:column;gap:6px;">
              <div style="font-weight:800;font-size:13.5px;">${escapeHtml(b.nameVi)} <span style="font-size:11.5px;color:#57534E;font-weight:600;">${escapeHtml(b.nameZh)} ${escapeHtml(b.pinyin)}</span></div>
              <div style="font-size:11.5px;color:#57534E;">${escapeHtml(b.descVi)}</div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" data-buy-bait="${b.id}" data-qty="1" data-pay="xu" style="flex:1;padding:6px;border-radius:10px;border:2px solid #3B2A2E;background:#FFF4D6;font:800 12px inherit;cursor:pointer;">×1 (${b.priceXu} Xu)</button>
                <button type="button" data-buy-bait="${b.id}" data-qty="10" data-pay="xu" style="flex:1;padding:6px;border-radius:10px;border:2px solid #3B2A2E;background:#FFD147;font:800 12px inherit;cursor:pointer;">×10 (${(b.priceXu * 10).toLocaleString('vi-VN')} Xu)</button>
                ${
                  b.priceLockedJade
                    ? `<button type="button" data-buy-bait="${b.id}" data-qty="1" data-pay="jade" style="flex:1;padding:6px;border-radius:10px;border:2px solid #3B2A2E;background:#14B8A6;color:#fff;font:800 12px inherit;cursor:pointer;">×1 (🔒${b.priceLockedJade} Ngọc)</button>`
                    : ''
                }
              </div>
            </div>
          `).join('')}
        </div>

        <h3 style="margin:4px 0 8px;font-size:15px;">🧵 Dây Câu 8 Cấp (đang lắp: ${escapeHtml(curLine.nameVi)} · ${st.lineDurability}/${curLine.maxDurability} bền)</h3>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:8px;margin-bottom:16px;">
          ${FISHING_LINES.map((l) => `
            <div style="background:#FFFFFF;border:2px solid #E5DAC8;border-radius:12px;padding:9px;display:flex;flex-direction:column;gap:5px;">
              <div style="font-weight:800;font-size:13px;">${escapeHtml(l.nameVi)}</div>
              <div style="font-size:11px;color:#57534E;">${escapeHtml(l.nameZh)} · Bền ${l.maxDurability} lần</div>
              <button type="button" data-buy-line="${l.id}" style="padding:5px 8px;border-radius:10px;border:2px solid #3B2A2E;background:#E0F2FE;font:800 12px inherit;cursor:pointer;">
                Lắp mới · ${l.priceXu.toLocaleString('vi-VN')} Xu
              </button>
            </div>
          `).join('')}
        </div>

        <h3 style="margin:4px 0 8px;font-size:15px;">🎒 Nâng Cấp Túi Câu (đang dùng: sức chứa ${cap} con)</h3>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px;">
          ${FISHING_BAGS.map((bg) => {
            const ownedOrLower = bg.capacity <= cap;
            return `
              <div style="background:#FFFFFF;border:2px solid ${ownedOrLower ? '#15B89A' : '#E5DAC8'};border-radius:12px;padding:10px;display:flex;flex-direction:column;gap:5px;">
                <div style="font-weight:800;font-size:13.5px;">${escapeHtml(bg.nameVi)} · ${bg.capacity} con</div>
                <div style="font-size:11.5px;color:#57534E;">${escapeHtml(bg.nameZh)} · ${escapeHtml(bg.pinyin)}</div>
                <button type="button" ${ownedOrLower ? 'disabled' : `data-buy-bag="${bg.id}"`} style="padding:6px;border-radius:10px;border:2px solid #3B2A2E;background:${
                  ownedOrLower ? '#DCFCE7' : '#FFD147'
                };font:800 12px inherit;cursor:${ownedOrLower ? 'default' : 'pointer'};">
                  ${ownedOrLower ? '✓ Đã sở hữu' : `Nâng cấp · ${bg.priceXu.toLocaleString('vi-VN')} Xu`}
                </button>
              </div>
            `;
          }).join('')}
        </div>
      `;
    } else if (activeTab === 'repair') {
      bodyHtml = `
        <p style="margin:0 0 10px;font-size:13px;color:#57534E;">
          Sửa cần khôi phục <b>100% độ bền</b> với phí <b>40% giá mua</b> (cần Xu trả Xu · cần Ngọc trả bằng <b>Ngọc Khóa</b>).
        </p>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px;">
          ${st.rods
            .map((r) => {
              const def = FISHING_ROD_BY_ID.get(r.rodId);
              if (!def) return '';
              const repair = computeRodRepairCost(def);
              const isEquipped = r.uid === st.equippedRodUid;
              const needRepair = r.durability < r.maxDurability;
              const pct = Math.round((r.durability / r.maxDurability) * 100);
              return `
                <div style="background:#FFFFFF;border:2px solid ${isEquipped ? '#186E8C' : '#E5DAC8'};border-radius:14px;padding:10px;display:flex;flex-direction:column;gap:6px;">
                  <div style="display:flex;justify-content:space-between;align-items:center;">
                    <span style="font-weight:800;font-size:14px;">${escapeHtml(def.nameVi)} (P${def.power})</span>
                    ${isEquipped ? '<span style="font-size:11px;font-weight:800;color:#186E8C;">● Đang cầm</span>' : ''}
                  </div>
                  <div style="font-size:12px;color:${r.durability === 0 ? '#DC2626' : '#44403C'};font-weight:700;">
                    Độ bền: ${r.durability}/${r.maxDurability} (${pct}%)${r.durability === 0 ? ' · HỎNG' : ''}
                  </div>
                  <div style="height:8px;border-radius:99px;background:#EFE8DD;overflow:hidden;">
                    <div style="height:100%;width:${pct}%;background:${pct <= 15 ? '#EF4444' : pct <= 45 ? '#F59E0B' : '#15B89A'};"></div>
                  </div>
                  <div style="display:flex;gap:6px;">
                    ${
                      !isEquipped && r.durability > 0
                        ? `<button type="button" data-equip-rod="${r.uid}" style="flex:1;padding:6px;border-radius:10px;border:2px solid #3B2A2E;background:#E0F2FE;font:800 12px inherit;cursor:pointer;">Cầm cần này</button>`
                        : ''
                    }
                    <button type="button" ${needRepair ? `data-repair-rod="${r.uid}"` : 'disabled'} style="flex:1;padding:6px;border-radius:10px;border:2px solid #3B2A2E;background:${
                      needRepair ? (repair.currency === 'locked_jade' ? '#14B8A6' : '#FFD147') : '#E5E7EB'
                    };color:${needRepair && repair.currency === 'locked_jade' ? '#fff' : '#3B2A2E'};font:800 12px inherit;cursor:${needRepair ? 'pointer' : 'default'};">
                      ${
                        needRepair
                          ? `🔧 Sửa (${repair.amount.toLocaleString('vi-VN')} ${repair.currency === 'locked_jade' ? '🔒 Ngọc Khóa' : 'Xu'})`
                          : '✓ Đầy bền'
                      }
                    </button>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      `;
    } else {
      const broken = st.rods.filter((r) => r.durability <= 0);
      bodyHtml = broken.length === 0
        ? `
          <div style="text-align:center;padding:24px;background:#F6F1E7;border-radius:14px;border:2px dashed #C7B9A5;">
            <div style="font-weight:800;">Không có cần hỏng (0 bền) nào để bán phế liệu</div>
            <div style="font-size:12.5px;color:#57534E;margin-top:4px;">Khi cần câu hết độ bền về 0 mà không muốn sửa, bạn có thể bán lại ở đây lấy 10% giá mua.</div>
          </div>
        `
        : `
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px;">
            ${broken
              .map((r) => {
                const def = FISHING_ROD_BY_ID.get(r.rodId);
                if (!def) return '';
                const val = computeRodScrapValue(def);
                return `
                  <div style="background:#FFF5F5;border:2px solid #FCA5A5;border-radius:14px;padding:10px;display:flex;flex-direction:column;gap:6px;">
                    <div style="font-weight:800;">${escapeHtml(def.nameVi)} (Hỏng 0/${r.maxDurability})</div>
                    <button type="button" data-scrap-rod="${r.uid}" style="padding:6px;border-radius:10px;border:2px solid #3B2A2E;background:#FCA5A5;font:800 12px inherit;cursor:pointer;">
                      ♻️ Bán phế liệu (+${val.amount.toLocaleString('vi-VN')} ${val.currency === 'locked_jade' ? 'Xu quy đổi' : 'Xu'})
                    </button>
                  </div>
                `;
              })
              .join('')}
          </div>
        `;
    }

    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
        <div>
          <div style="font-size:19px;font-weight:900;color:#186E8C;">🐟 ${escapeHtml(zoneLabelVi)} · 渔具鱼市</div>
          <div style="font-size:12.5px;color:#57534E;">Ví của bạn: <b>${coins.toLocaleString('vi-VN')} Xu</b> · <b>💎 ${jadePaid} Ngọc nạp</b> · <b style="color:#0D826C;">🔒 ${jadeLocked} Ngọc Khóa</b></div>
        </div>
        <button type="button" data-close-fshop style="width:36px;height:36px;border-radius:99px;border:2px solid #3B2A2E;background:#FFF3E4;font:900 16px inherit;cursor:pointer;">✕</button>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
        ${tabBtn('sell', `💰 Bán cá (${st.bagFish.length}/${cap})`)}
        ${tabBtn('buy', '🛒 Mua Cần · Dây · Mồi · Túi')}
        ${tabBtn('repair', `🔧 Sửa & Đổi Cần (${st.rods.length})`)}
        ${tabBtn('scrap', '♻️ Phế liệu (10%)')}
      </div>
      ${
        notice
          ? `<div style="margin-bottom:10px;padding:8px 12px;border-radius:12px;background:#FEF3C7;border:2px solid #F59E0B;font-size:13px;font-weight:700;color:#92400E;">${escapeHtml(notice)}</div>`
          : ''
      }
      ${bodyHtml}
    `;

    // Vẽ hình cá 2D trên các canvas thumbnail ở tab Bán cá
    card.querySelectorAll<HTMLCanvasElement>('[data-fish-thumb]').forEach((cv) => {
      const fid = cv.dataset.fishThumb;
      const ctx = cv.getContext('2d');
      if (fid && ctx) drawFishIllustration(ctx, fid, cv.width / 2, cv.height / 2, 0.72, 0.3);
    });

    card.querySelector('[data-close-fshop]')?.addEventListener('click', close);
    card.querySelectorAll<HTMLElement>('[data-fshop-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.fshopTab as ShopTab;
        notice = '';
        void render();
      });
    });

    const performSell = async (uids: Set<string>) => {
      // Làn 1.4 (F-06): khóa bấm đúp TRƯỚC await + tính giá bán từ catalog (TUYỆT ĐỐI không tin f.xuPrice sửa tay ở localStorage!)
      if (shopBusy) return;
      const cur = cb.getState();
      const toSell = cur.bagFish.filter((f) => uids.has(f.uid));
      if (!toSell.length) return;
      shopBusy = true;
      try {
        const tokens = toSell
          .map((f) => f.catchToken)
          .filter((t): t is string => typeof t === 'string' && t.length > 0);
        let addedLocked = 0;
        if (tokens.length > 0) {
          const idToken = await getSignedInIdToken();
          const srv = await sellRareFishWithServer(idToken, tokens);
          if (!srv.ok) {
            audioService.playSfx('err');
            notice = 'Cá Siêu hiếm / Thần Thoại cần đăng nhập & kết nối máy chủ để cộng Ngọc Khóa an toàn!';
            void render();
            return;
          }
          addedLocked = srv.addedLockedJade ?? 0;
          if (srv.wallet) await syncWalletIntoProgress(srv.wallet);
        }
        // Tính lại giá bán từ bảng chuẩn `FISH_BY_ID` + `computeFishSellPrice` thay vì tin `f.xuPrice` trong localStorage
        const totalXu = toSell.reduce((s, f) => {
          const sp = FISH_BY_ID.get(f.fishId);
          if (!sp) return s;
          return s + computeFishSellPrice(sp, f.size).xu;
        }, 0);
        // Xóa cá khỏi túi TRƯỚC khi cộng Xu để không thể bán trùng 1 con cá 2 lần
        const next: FishingSaveState = { ...cb.getState(), bagFish: cb.getState().bagFish.filter((f) => !uids.has(f.uid)) };
        saveFishingState(next);
        cb.setState(next);
        if (totalXu > 0) await earnWorldCoins(totalXu);
        audioService.playSfx('coin');
        const msg = `Đã bán ${toSell.length} con cá: +${totalXu.toLocaleString('vi-VN')} Xu${
          addedLocked > 0 ? ` + 🔒 ${addedLocked} Ngọc Khóa` : ''
        }!`;
        notice = msg;
        cb.onToast(msg);
        void render();
      } finally {
        shopBusy = false;
      }
    };

    card.querySelector('[data-sell-all]')?.addEventListener('click', () => {
      void performSell(new Set(cb.getState().bagFish.map((f) => f.uid)));
    });
    card.querySelectorAll<HTMLElement>('[data-sell-one]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.sellOne) void performSell(new Set([btn.dataset.sellOne]));
      });
    });

    card.querySelectorAll<HTMLElement>('[data-buy-rod]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const rodId = btn.dataset.buyRod ?? '';
        const def = FISHING_ROD_BY_ID.get(rodId);
        if (!def) return;
        if (def.currency === 'xu') {
          const sp = await spendWorldCoins(def.price);
          if (!sp.ok) {
            audioService.playSfx('err');
            notice = sp.error ?? 'Chưa đủ Xu!';
            void render();
            return;
          }
        } else {
          const idToken = await getSignedInIdToken();
          const res = await buyFishingJadeGearWithServer(idToken, def.id as 'rod_6' | 'rod_7' | 'rod_8', 1);
          if (!res.ok) {
            audioService.playSfx('err');
            notice =
              res.error === 'paid-jade-required'
                ? `${def.nameVi} chỉ mua bằng Ngọc nạp (${def.price} Ngọc), không dùng Ngọc Khóa!`
                : res.error === 'insufficient-jade'
                  ? `Chưa đủ Ngọc (cần ${def.price} Ngọc)!`
                  : 'Cần đăng nhập tài khoản để mua cần Ngọc trên máy chủ!';
            void render();
            return;
          }
          if (res.wallet) await syncWalletIntoProgress(res.wallet);
        }
        const next = addBoughtRod(cb.getState(), def.id, true);
        saveFishingState(next);
        cb.setState(next);
        audioService.playSfx('ok');
        notice = `Đã mua & cầm ngay ${def.nameVi} (Power ${def.power} · Bền ${def.maxDurability})!`;
        cb.onToast(notice);
        void render();
      });
    });

    card.querySelectorAll<HTMLElement>('[data-buy-bait]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const baitId = btn.dataset.buyBait as BaitId;
        const qty = Math.max(1, Number(btn.dataset.qty || 1));
        const pay = btn.dataset.pay === 'jade' ? 'jade' : 'xu';
        const bait = FISHING_BAITS.find((b) => b.id === baitId);
        if (!bait) return;
        if (pay === 'jade') {
          const idToken = await getSignedInIdToken();
          const res = await buyFishingJadeGearWithServer(idToken, 'bait_gold', qty);
          if (!res.ok) {
            audioService.playSfx('err');
            notice = res.error === 'insufficient-jade' ? 'Chưa đủ Ngọc Khóa!' : 'Cần đăng nhập để mua Mồi Vàng bằng Ngọc Khóa!';
            void render();
            return;
          }
          if (res.wallet) await syncWalletIntoProgress(res.wallet);
        } else {
          const sp = await spendWorldCoins(bait.priceXu * qty);
          if (!sp.ok) {
            audioService.playSfx('err');
            notice = sp.error ?? 'Chưa đủ Xu!';
            void render();
            return;
          }
        }
        const cur = cb.getState();
        const next: FishingSaveState = {
          ...cur,
          selectedBait: baitId,
          baits: { ...cur.baits, [baitId]: (cur.baits[baitId] ?? 0) + qty },
        };
        saveFishingState(next);
        cb.setState(next);
        audioService.playSfx('ok');
        notice = `Đã mua +${qty} ${bait.nameVi}!`;
        void render();
      });
    });

    card.querySelectorAll<HTMLElement>('[data-buy-line]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const line = FISHING_LINE_BY_ID.get(btn.dataset.buyLine ?? '');
        if (!line) return;
        const sp = await spendWorldCoins(line.priceXu);
        if (!sp.ok) {
          audioService.playSfx('err');
          notice = sp.error ?? 'Chưa đủ Xu!';
          void render();
          return;
        }
        const next: FishingSaveState = {
          ...cb.getState(),
          lineId: line.id,
          lineDurability: line.maxDurability,
        };
        saveFishingState(next);
        cb.setState(next);
        audioService.playSfx('ok');
        notice = `Đã lắp ${line.nameVi} (${line.maxDurability} lần thả)!`;
        void render();
      });
    });

    card.querySelectorAll<HTMLElement>('[data-buy-bag]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const bg = FISHING_BAGS.find((b) => b.id === btn.dataset.buyBag);
        if (!bg) return;
        const sp = await spendWorldCoins(bg.priceXu);
        if (!sp.ok) {
          audioService.playSfx('err');
          notice = sp.error ?? 'Chưa đủ Xu!';
          void render();
          return;
        }
        const next: FishingSaveState = { ...cb.getState(), bagId: bg.id };
        saveFishingState(next);
        cb.setState(next);
        audioService.playSfx('ok');
        notice = `Đã nâng cấp lên ${bg.nameVi} (chứa tối đa ${bg.capacity} con cá)!`;
        cb.onToast(notice);
        void render();
      });
    });

    card.querySelectorAll<HTMLElement>('[data-equip-rod]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const uid = btn.dataset.equipRod ?? '';
        const next: FishingSaveState = { ...cb.getState(), equippedRodUid: uid };
        saveFishingState(next);
        cb.setState(next);
        audioService.playSfx('pop');
        notice = 'Đã đổi cần câu đang cầm!';
        void render();
      });
    });

    card.querySelectorAll<HTMLElement>('[data-repair-rod]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const uid = btn.dataset.repairRod ?? '';
        const cur = cb.getState();
        const rod = cur.rods.find((r) => r.uid === uid);
        const def = rod ? FISHING_ROD_BY_ID.get(rod.rodId) : null;
        if (!rod || !def) return;
        const rep = repairOwnedRod(cur, uid);
        if (!rep.cost) return;
        if (rep.cost.currency === 'xu') {
          const sp = await spendWorldCoins(rep.cost.amount);
          if (!sp.ok) {
            audioService.playSfx('err');
            notice = sp.error ?? 'Chưa đủ Xu để sửa cần!';
            void render();
            return;
          }
        } else {
          const idToken = await getSignedInIdToken();
          const res = await repairFishingJadeRodWithServer(idToken, def.id as 'rod_6' | 'rod_7' | 'rod_8');
          if (!res.ok) {
            audioService.playSfx('err');
            notice =
              res.error === 'insufficient-locked-jade'
                ? `Cần 🔒 ${rep.cost.amount} Ngọc Khóa để sửa ${def.nameVi}!`
                : 'Cần đăng nhập để sửa cần Ngọc bằng Ngọc Khóa trên máy chủ!';
            void render();
            return;
          }
          if (res.wallet) await syncWalletIntoProgress(res.wallet);
        }
        saveFishingState(rep.nextState);
        cb.setState(rep.nextState);
        audioService.playSfx('ok');
        notice = `Đã sửa ${def.nameVi} đầy 100% độ bền (${def.maxDurability}/${def.maxDurability})!`;
        void render();
      });
    });

    card.querySelectorAll<HTMLElement>('[data-scrap-rod]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const uid = btn.dataset.scrapRod ?? '';
        const res = scrapBrokenRod(cb.getState(), uid);
        if (!res.scrapValue) return;
        const xuBack = res.scrapValue.currency === 'xu' ? res.scrapValue.amount : res.scrapValue.amount * 100;
        await earnWorldCoins(xuBack);
        saveFishingState(res.nextState);
        cb.setState(res.nextState);
        audioService.playSfx('coin');
        notice = `Đã bán phế liệu cần hỏng (+${xuBack.toLocaleString('vi-VN')} Xu)!`;
        void render();
      });
    });
  };

  hostOverlayParent.appendChild(overlay);
  void render();
  return close;
}
