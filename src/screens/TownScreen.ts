import confetti from 'canvas-confetti';
import { renderAppShell } from '../components/AppShell';
import { closeWordPopover, showWordPopover } from '../components/WordPopover';
import { audioService } from '../services/audioPlayer';
import type { BaoWardrobe, WardrobeSlot } from '../services/db';
import { itemArtFor, itemLayerFor, layerThumbPath } from '../services/itemArt';
import { resolveWardrobe, SHOP_CATALOG, type ShopItem } from '../services/shopCatalog';
import { ensureProgress, ensureSettings } from '../services/srsEngine';
import {
  TOWN_THEMES,
  TownEngine,
  type TownBuilding,
  type TownEmote,
  type TownNpc,
} from '../services/town2d/townEngine';
import { TOWN_VEHICLES, VEHICLE_BY_ID } from '../services/town2d/vehicles';
import { escapeHtml } from '../utils/html';

const QUICK_CHATS = [
  { zh: '你好！', py: 'Nǐ hǎo!', vi: 'Xin chào!' },
  { zh: '一起喝奶茶吗？', py: 'Yì qǐ hē nǎi chá ma?', vi: 'Cùng uống trà sữa nhé?' },
  { zh: '上车一起兜风吧！', py: 'Shàng chē yì qǐ dōu fēng ba!', vi: 'Lên xe đi hóng gió thôi!' },
  { zh: '你的汉服太酷了！', py: 'Nǐ de Hàn fú tài kù le!', vi: 'Hán phục của bạn ngầu quá!' },
  { zh: '加油学中文！', py: 'Jiā yóu xué Zhōng wén!', vi: 'Cố lên học tiếng Trung!' },
];

/** Các cụm từ tách sẵn trong bóng thoại NPC để bấm là mở WordPopover tra nghĩa + lưu SRS. */
const CLICKABLE_GLOSSARY: Record<string, { py: string; vi: string }> = {
  你好: { py: 'nǐ hǎo', vi: 'xin chào' },
  珍珠奶茶: { py: 'zhēn zhū nǎi chá', vi: 'trà sữa trân châu' },
  少糖: { py: 'shǎo táng', vi: 'ít đường' },
  少冰: { py: 'shǎo bīng', vi: 'ít đá' },
  汉服: { py: 'hàn fú', vi: 'Hán phục' },
  漂亮: { py: 'piào liang', vi: 'xinh đẹp' },
  西湖: { py: 'Xī Hú', vi: 'Tây Hồ (Hàng Châu)' },
  自行车: { py: 'zì xíng chē', vi: 'xe đạp' },
  汉字: { py: 'hàn zì', vi: 'chữ Hán' },
  复习: { py: 'fù xí', vi: 'ôn tập' },
  成功: { py: 'chéng gōng', vi: 'thành công' },
  作业: { py: 'zuò yè', vi: 'bài tập' },
  兜风: { py: 'dōu fēng', vi: 'đi hóng gió, dạo xe' },
  风景: { py: 'fēng jǐng', vi: 'phong cảnh' },
  北京: { py: 'Běi jīng', vi: 'Bắc Kinh' },
  加油: { py: 'jiā yóu', vi: 'cố lên' },
  奶茶: { py: 'nǎi chá', vi: 'trà sữa' },
};

const ARENA_PAIRS = [
  { zh: '自行车', py: 'zì xíng chē', vi: 'Xe đạp' },
  { zh: '珍珠奶茶', py: 'zhēn zhū nǎi chá', vi: 'Trà sữa trân châu' },
  { zh: '汉服', py: 'hàn fú', vi: 'Hán phục' },
  { zh: '热气球', py: 'rè qì qiú', vi: 'Khinh khí cầu' },
  { zh: '龙舟', py: 'lóng zhōu', vi: 'Thuyền rồng' },
  { zh: '红灯笼', py: 'hóng dēng long', vi: 'Đèn lồng đỏ' },
];

const WARDROBE_TABS: { slot: WardrobeSlot; label: string; emoji: string }[] = [
  { slot: 'outfit', label: 'Trang phục', emoji: '👘' },
  { slot: 'hat', label: 'Mũ & Đầu', emoji: '🎀' },
  { slot: 'glasses', label: 'Kính & Mặt', emoji: '🕶️' },
  { slot: 'prop', label: 'Phụ kiện', emoji: '🧋' },
  { slot: 'shoes', label: 'Giày dép', emoji: '👟' },
];

const TOWN_STYLES_ID = 'yubao-town-2d-styles';

function ensureTownStyles() {
  if (document.getElementById(TOWN_STYLES_ID)) return;
  const style = document.createElement('style');
  style.id = TOWN_STYLES_ID;
  style.textContent = `
    .town-stage-card {
      position: relative;
      border-radius: 24px;
      overflow: hidden;
      border: 2px solid var(--border);
      background: #1B1828;
      box-shadow: var(--shadow-clay);
      user-select: none;
    }
    .town-stage-card.is-fullscreen {
      position: fixed;
      inset: 10px;
      z-index: 80;
      border-radius: 22px;
      box-shadow: 0 24px 64px rgba(15, 10, 30, 0.45);
    }
    .town-canvas-wrap {
      position: relative;
      width: 100%;
      height: clamp(420px, 60vh, 560px);
      cursor: pointer;
      touch-action: none;
    }
    .town-stage-card.is-fullscreen .town-canvas-wrap {
      height: calc(100vh - 165px);
    }
    .town-hud-top {
      position: absolute;
      top: 12px;
      left: 12px;
      right: 12px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 10px;
      flex-wrap: wrap;
      pointer-events: none;
      z-index: 5;
    }
    .town-hud-group {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
      pointer-events: auto;
    }
    .town-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 12px;
      border-radius: 999px;
      background: rgba(255, 251, 243, 0.9);
      backdrop-filter: blur(8px);
      border: 1.5px solid rgba(31, 27, 46, 0.12);
      color: var(--ink);
      font-size: 12.5px;
      font-weight: 800;
      box-shadow: 0 4px 14px rgba(24, 18, 42, 0.12);
    }
    .town-pill-btn {
      cursor: pointer;
      font-family: inherit;
      transition: transform 140ms ease, background 140ms ease;
    }
    .town-pill-btn:hover { transform: translateY(-1px); background: #FFFFFF; }
    .town-pill-btn.is-active {
      background: var(--comm);
      color: #FFFFFF;
      border-color: var(--comm-lip);
    }
    .town-near-banner {
      position: absolute;
      bottom: 14px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 6;
      display: none;
      align-items: center;
      gap: 10px;
      padding: 8px 16px;
      border-radius: 999px;
      background: rgba(255, 251, 243, 0.96);
      border: 2px solid var(--review);
      box-shadow: 0 10px 26px rgba(24, 18, 42, 0.22);
      font-weight: 800;
      font-size: 13.5px;
      color: var(--ink);
    }
    .town-near-banner.is-visible { display: inline-flex; }
    .town-npc-menu {
      position: absolute;
      z-index: 12;
      width: 280px;
      padding: 14px;
      border-radius: 20px;
      background: rgba(255, 251, 243, 0.97);
      backdrop-filter: blur(10px);
      border: 2px solid var(--border);
      box-shadow: var(--shadow-pop);
      color: var(--ink);
    }
    .town-dock {
      padding: 12px 14px;
      background: var(--surface);
      border-top: 1.5px solid var(--border);
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .town-dock-row {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .town-veh-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 6px 11px;
      border-radius: 12px;
      border: 1.5px solid var(--border);
      background: var(--surface-2);
      color: var(--ink);
      font-family: inherit;
      font-size: 12.5px;
      font-weight: 800;
      cursor: pointer;
      transition: transform 120ms ease, border-color 120ms ease, background 120ms ease;
    }
    .town-veh-btn:hover { transform: translateY(-1px); border-color: var(--read); }
    .town-veh-btn.is-active {
      background: var(--read-soft);
      border-color: var(--read);
      color: var(--read-ink);
    }
    .town-wardrobe-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
      gap: 10px;
      margin-top: 12px;
    }
    .town-item-card {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      padding: 10px 8px;
      border-radius: 16px;
      border: 2px solid var(--border);
      background: var(--surface);
      cursor: pointer;
      font-family: inherit;
      text-align: center;
      transition: transform 130ms ease, border-color 130ms ease;
    }
    .town-item-card:hover { transform: translateY(-2px); border-color: var(--comm); }
    .town-item-card.is-equipped {
      border-color: var(--read);
      background: var(--read-soft);
    }
    .town-item-card img {
      width: 68px;
      height: 68px;
      object-fit: contain;
    }
    .town-badge-unlocked {
      position: absolute;
      top: 5px;
      right: 5px;
      font-size: 9.5px;
      font-weight: 800;
      padding: 2px 6px;
      border-radius: 999px;
      background: var(--comm);
      color: #FFFFFF;
    }
    .town-word-chip {
      display: inline-block;
      padding: 2px 7px;
      margin: 2px 2px;
      border-radius: 8px;
      background: var(--reading-hl);
      border: 1.5px solid var(--review);
      color: var(--ink);
      font-family: var(--font-hanzi);
      font-size: 16px;
      font-weight: 700;
      cursor: pointer;
    }
    .town-word-chip:hover { background: #FFE885; }
    .town-touch-pad {
      position: absolute;
      left: 12px;
      bottom: 14px;
      z-index: 6;
      display: none;
      gap: 6px;
    }
    @media (max-width: 820px) {
      .town-touch-pad { display: flex; }
      .town-canvas-wrap { height: 390px; }
    }
  `;
  document.head.appendChild(style);
}

function renderClickableChinese(text: string): string {
  const keys = Object.keys(CLICKABLE_GLOSSARY).sort((a, b) => b.length - a.length);
  let remaining = text;
  const parts: string[] = [];
  while (remaining.length > 0) {
    const match = keys.find((k) => remaining.startsWith(k));
    if (match) {
      const g = CLICKABLE_GLOSSARY[match];
      parts.push(
        `<button type="button" class="town-word-chip" data-town-word="${escapeHtml(match)}" data-py="${escapeHtml(g.py)}" data-vi="${escapeHtml(g.vi)}" title="Bấm tra nghĩa & lưu Ôn tập">${escapeHtml(match)}</button>`,
      );
      remaining = remaining.slice(match.length);
    } else {
      parts.push(`<span>${escapeHtml(remaining[0])}</span>`);
      remaining = remaining.slice(1);
    }
  }
  return parts.join('');
}

export async function renderTownScreen(root: HTMLElement): Promise<() => void> {
  ensureTownStyles();
  const [progress, settings] = await Promise.all([ensureProgress(), ensureSettings()]);

  const body = renderAppShell({
    root,
    activeTab: 'town',
    title: 'Phố Yubao 2D (Bản dựng thử)',
    progress,
    settings,
  });

  // Khởi tạo tủ đồ thử: kế thừa tủ đồ thật của user, nếu đang trống thì mặc sẵn Hán phục để demo đẹp ngay!
  const userWardrobe = resolveWardrobe(progress);
  const liveWardrobe: BaoWardrobe = {
    ...userWardrobe,
    outfit: userWardrobe.outfit !== 'none' ? userWardrobe.outfit : 'hanfu-set',
    hat: userWardrobe.hat !== 'none' ? userWardrobe.hat : 'bamboo-hat',
  };

  let activeWardrobeTab: WardrobeSlot = 'outfit';
  let activeThemeId = TOWN_THEMES[0].id;
  let activeModalEl: HTMLElement | null = null;
  let npcMenuEl: HTMLElement | null = null;
  let isFullscreen = false;

  body.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:16px;">
      <div class="clay-card" style="padding:14px 18px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;background:var(--card-warm-grad);">
        <div>
          <div style="font-weight:800;font-size:16px;color:var(--ink);">🏮 Bản dựng thử Phố Yubao 2D — Thay thế 3D + Cơ chế "Lên phụ kiện lái"</div>
          <div style="font-size:13px;color:var(--ink-muted);margin-top:2px;">
            Dùng phím <strong>W A S D / Mũi tên</strong> hoặc <strong>chạm lên phố</strong> để di chuyển · <strong>F</strong> Lên/Xuống xe · <strong>Space</strong> Nhảy / Bấm còi / Tăng tốc · <strong>Click vào NPC</strong> để mời lên xe 2 chỗ & tra chữ Hán!
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <span class="chip" style="background:var(--read-soft);border-color:var(--read);font-size:12px;">✅ 100% lớp 2D WebP thật</span>
          <span class="chip" style="background:var(--comm-soft);border-color:var(--comm);font-size:12px;">✨ Mở lại 10 bộ ẩn 3D</span>
        </div>
      </div>

      <section class="town-stage-card" data-town-card>
        <div class="town-canvas-wrap" data-town-wrap>
          <canvas data-town-canvas></canvas>

          <div class="town-hud-top">
            <div class="town-hud-group">
              <span class="town-pill">🏮 KHU 0 · 6 Bao online</span>
              ${TOWN_THEMES.map(
                (t, idx) => `
                <button type="button" class="town-pill town-pill-btn ${idx === 0 ? 'is-active' : ''}" data-theme-btn="${t.id}">
                  ${escapeHtml(t.nameVi)}
                </button>`,
              ).join('')}
            </div>

            <div class="town-hud-group">
              <span class="town-pill" data-telemetry-pill>🚶 Đi bộ · 0 km/h</span>
              <span class="town-pill" data-passenger-pill style="display:none;background:var(--comm-soft);border-color:var(--comm);color:var(--comm-ink);"></span>
              <button type="button" class="town-pill town-pill-btn" data-fullscreen-btn title="Phóng to toàn màn hình">⛶ Toàn màn hình</button>
            </div>
          </div>

          <div class="town-near-banner" data-near-banner>
            <span data-near-text></span>
            <button type="button" class="btn btn-sm btn-comm" data-near-enter>Vào ngay (E)</button>
          </div>

          <div class="town-touch-pad" aria-label="Điều khiển chạm">
            <button type="button" class="town-pill town-pill-btn" data-pad-x="-1">⬅️</button>
            <button type="button" class="town-pill town-pill-btn" data-pad-y="-1">⬆️</button>
            <button type="button" class="town-pill town-pill-btn" data-pad-y="1">⬇️</button>
            <button type="button" class="town-pill town-pill-btn" data-pad-x="1">➡️</button>
          </div>
        </div>

        <div class="town-dock">
          <!-- Hàng 1: Lên phụ kiện lái + 6 phương tiện -->
          <div class="town-dock-row">
            <button type="button" class="btn btn-sm btn-read" data-mount-btn style="min-width:142px;">🚗 Lên xe (F)</button>
            <button type="button" class="btn btn-sm btn-review" data-action-btn>⬆️ Nhảy (Space)</button>
            <div style="width:1px;height:24px;background:var(--border);margin:0 2px;"></div>
            ${TOWN_VEHICLES.map(
              (v) => `
              <button type="button" class="town-veh-btn ${v.id === 'xe-hoi' ? 'is-active' : ''}" data-veh-btn="${v.id}" title="${escapeHtml(v.nameZh)} (${escapeHtml(v.pinyin)})">
                <span>${v.emoji}</span>
                <span>${escapeHtml(v.nameVi)}</span>
              </button>`,
            ).join('')}
          </div>

          <!-- Hàng 2: Chat tiếng Trung + Emote -->
          <div class="town-dock-row" style="justify-content:space-between;">
            <div class="town-dock-row" style="flex:1;">
              ${QUICK_CHATS.map(
                (q, idx) => `
                <button type="button" class="town-veh-btn" data-quick-chat="${idx}" title="${escapeHtml(q.vi)}">
                  💬 <span class="hanzi" style="font-size:13px;">${escapeHtml(q.zh)}</span>
                </button>`,
              ).join('')}
              <form data-chat-form style="display:inline-flex;gap:6px;flex:1;min-width:190px;max-width:290px;">
                <input type="text" data-chat-input placeholder="Gõ lời chào tiếng Trung/Việt..." style="flex:1;padding:6px 10px;border-radius:10px;border:1.5px solid var(--border);font:inherit;font-size:13px;background:var(--surface-2);color:var(--ink);" />
                <button type="submit" class="btn btn-sm btn-vocab">Gửi</button>
              </form>
            </div>
            <div class="town-dock-row">
              <button type="button" class="town-veh-btn" data-emote="wave" title="Vẫy tay">👋</button>
              <button type="button" class="town-veh-btn" data-emote="dance" title="Nhảy múa">💃</button>
              <button type="button" class="town-veh-btn" data-emote="kungfu" title="Múa Kung Fu">🥋</button>
              <button type="button" class="town-veh-btn" data-emote="heart" title="Thả tim">❤️</button>
            </div>
          </div>
        </div>
      </section>

      <!-- Tủ đồ thay trực tiếp 2D (tận dụng toàn bộ public/layers/*.webp thật) -->
      <section class="clay-card" style="padding:18px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <div>
            <h2 style="margin:0;font-size:18px;">👗 Thử đồ 2D trực tiếp khi đang chạy & lái xe</h2>
            <p style="margin:2px 0 0;font-size:13px;color:var(--ink-muted);">
              Bấm bất kỳ món nào để mặc ngay cho Bao trên phố — toàn bộ <strong>10 bộ outfit từng bị ẩn ở 3D</strong> (Hán phục, Sườn xám, Kung Fu, Múa rồng...) chạy mượt ở đây mà không hở vai/cổ!
            </p>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;" data-wardrobe-tabs>
            ${WARDROBE_TABS.map(
              (t) => `
              <button type="button" class="town-veh-btn ${t.slot === activeWardrobeTab ? 'is-active' : ''}" data-wtab="${t.slot}">
                ${t.emoji} ${escapeHtml(t.label)}
              </button>`,
            ).join('')}
          </div>
        </div>
        <div class="town-wardrobe-grid" data-wardrobe-grid></div>
      </section>
    </div>
  `;

  const stageCard = body.querySelector('[data-town-card]') as HTMLElement;
  const canvasWrap = body.querySelector('[data-town-wrap]') as HTMLElement;
  const canvas = body.querySelector('[data-town-canvas]') as HTMLCanvasElement;
  const telemetryPill = body.querySelector('[data-telemetry-pill]') as HTMLElement;
  const passengerPill = body.querySelector('[data-passenger-pill]') as HTMLElement;
  const mountBtn = body.querySelector('[data-mount-btn]') as HTMLButtonElement;
  const actionBtn = body.querySelector('[data-action-btn]') as HTMLButtonElement;
  const nearBanner = body.querySelector('[data-near-banner]') as HTMLElement;
  const nearText = body.querySelector('[data-near-text]') as HTMLElement;
  const nearEnterBtn = body.querySelector('[data-near-enter]') as HTMLButtonElement;
  const wardrobeGrid = body.querySelector('[data-wardrobe-grid]') as HTMLElement;

  const closeNpcMenu = () => {
    closeWordPopover();
    if (npcMenuEl) {
      npcMenuEl.remove();
      npcMenuEl = null;
    }
  };

  const closeModal = () => {
    closeWordPopover();
    if (activeModalEl) {
      activeModalEl.remove();
      activeModalEl = null;
    }
  };

  const openModal = (innerHtml: string, wire?: (modal: HTMLElement) => void) => {
    closeModal();
    closeNpcMenu();
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.style.zIndex = '95';
    backdrop.innerHTML = `<div class="modal-card" role="dialog" aria-modal="true" style="max-width:540px;width:92vw;">${innerHtml}</div>`;
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal();
    });
    backdrop.querySelector('[data-modal-close]')?.addEventListener('click', closeModal);
    document.body.appendChild(backdrop);
    activeModalEl = backdrop;
    wire?.(backdrop);
  };

  const openBuildingModal = (b: TownBuilding) => {
    if (b.id === 'journey-bus') {
      openModal(`
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <h3 style="margin:0;">🚌 Trạm Hành Trình 34 Ngày (出发站)</h3>
          <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
        </div>
        <p style="margin:0 0 14px;color:var(--ink-muted);font-size:14px;">
          Học xong bài mới trên Bản đồ để kiếm <strong>Xu Tre</strong> mua thêm xe, nhà và mở khóa cảnh phố các thành phố tiếp theo!
        </p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <a href="#/" class="btn btn-comm" style="flex:1;text-align:center;">🗺️ Về Bản đồ học bài</a>
          <a href="#/shop" class="btn btn-read" style="flex:1;text-align:center;">🛍️ Vào Tiệm của Bao</a>
        </div>
      `);
      return;
    }

    if (b.id === 'boba-shop') {
      openModal(
        `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <h3 style="margin:0;">🧋 Quán Trà Sữa của Bao (奶茶小店)</h3>
          <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
        </div>
        <div style="padding:12px 14px;border-radius:14px;background:var(--comm-chat-bg);border:1.5px solid var(--comm-soft);margin-bottom:12px;">
          <div style="font-size:12px;font-weight:800;color:var(--comm-ink);margin-bottom:4px;">Tiểu Linh nói (bấm từ màu vàng để tra & lưu Ôn tập):</div>
          <div style="line-height:1.8;">${renderClickableChinese('你好！你想喝珍珠奶茶吗？少糖少冰最好喝！')}</div>
          <div style="font-size:12.5px;color:var(--ink-muted);margin-top:4px;">Chào bạn! Bạn muốn uống trà sữa trân châu không? Ít đường ít đá là ngon nhất!</div>
        </div>
        <div style="font-weight:800;font-size:13.5px;margin-bottom:8px;">Chọn câu trả lời bằng tiếng Trung:</div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <button type="button" class="btn btn-soft" data-boba-reply="0" style="text-align:left;justify-content:flex-start;">
            <span>🧋</span> <strong>我要一杯珍珠奶茶，少糖少冰！</strong> <span style="color:var(--ink-muted);font-size:12px;">(Cho tớ 1 ly trà sữa trân châu, ít đường ít đá!)</span>
          </button>
          <button type="button" class="btn btn-soft" data-boba-reply="1" style="text-align:left;justify-content:flex-start;">
            <span>🍵</span> <strong>请问，多少钱一杯？</strong> <span style="color:var(--ink-muted);font-size:12px;">(Xin hỏi, bao nhiêu tiền một ly?)</span>
          </button>
        </div>
      `,
        (modal) => {
          modal.querySelectorAll<HTMLElement>('[data-town-word]').forEach((chip) => {
            chip.addEventListener('click', (ev) => {
              ev.stopPropagation();
              showWordPopover({
                anchorEl: chip,
                hanzi: chip.dataset.townWord ?? '',
                pinyinFallback: chip.dataset.py,
                meaningFallback: chip.dataset.vi,
                sourceTag: 'town-2d',
              });
            });
          });
          modal.querySelectorAll<HTMLElement>('[data-boba-reply]').forEach((btn) => {
            btn.addEventListener('click', () => {
              audioService.playSfx('ok');
              const isOrder = btn.dataset.bobaReply === '0';
              if (isOrder) {
                liveWardrobe.prop = 'boba-tea';
                engine.setWardrobe(liveWardrobe);
                renderWardrobeItems();
              }
              engine.sayPlayer(
                isOrder
                  ? { zh: '我要一杯珍珠奶茶，少糖少冰！', py: 'Wǒ yào yì bēi zhēn zhū nǎi chá, shǎo táng shǎo bīng!', vi: 'Cho 1 ly trà sữa ít đường ít đá nha!' }
                  : { zh: '请问，多少钱一杯？', py: 'Qǐng wèn, duō shǎo qián yì bēi?', vi: 'Xin hỏi bao nhiêu tiền 1 ly ạ?' },
              );
              closeModal();
            });
          });
        },
      );
      return;
    }

    if (b.id === 'my-home') {
      const houses = SHOP_CATALOG.filter((i) => i.slot === 'nha' && itemArtFor(i.id));
      let currentHouseId = liveWardrobe.nha !== 'none' && itemArtFor(liveWardrobe.nha) ? liveWardrobe.nha : houses[0]?.id ?? 'nha-tre';
      const base = import.meta.env.BASE_URL ?? '/';
      const renderHomeBody = (modal: HTMLElement) => {
        const cur = houses.find((h) => h.id === currentHouseId) ?? houses[0];
        const art = itemArtFor(cur.id) ?? '';
        const box = modal.querySelector('[data-home-preview]') as HTMLElement;
        box.innerHTML = `
          <div style="text-align:center;background:linear-gradient(160deg,#FFF3D6,#D9F6EF);border-radius:18px;padding:12px;border:1.5px solid var(--border);">
            <img src="${base}${art}" alt="${escapeHtml(cur.nameVi)}" style="height:210px;max-width:100%;object-fit:contain;border-radius:12px;" />
            <div style="font-weight:800;font-size:17px;margin-top:6px;">${escapeHtml(cur.nameVi)} · <span class="hanzi">${escapeHtml(cur.nameZh)}</span> (${escapeHtml(cur.pinyin)})</div>
            <div style="font-size:13px;color:var(--ink-muted);">${escapeHtml(cur.descVi)}</div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:12px;justify-content:center;">
            ${houses
              .map(
                (h) => `
              <button type="button" class="town-veh-btn ${h.id === currentHouseId ? 'is-active' : ''}" data-pick-house="${h.id}">
                🏠 ${escapeHtml(h.nameVi)}
              </button>`,
              )
              .join('')}
          </div>
        `;
        box.querySelectorAll<HTMLElement>('[data-pick-house]').forEach((btn) => {
          btn.addEventListener('click', () => {
            currentHouseId = btn.dataset.pickHouse ?? currentHouseId;
            liveWardrobe.nha = currentHouseId;
            renderHomeBody(modal);
          });
        });
      };

      openModal(
        `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <h3 style="margin:0;">🏠 Nhà Của Bao (我的家)</h3>
          <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
        </div>
        <p style="margin:0 0 10px;font-size:13px;color:var(--ink-muted);">
          Mỗi món <strong>Nhà cửa</strong> mua ở Tiệm sẽ là không gian riêng để bạn mời bạn bè trong danh sách <code>friends</code> sang chơi & check-in!
        </p>
        <div data-home-preview></div>
      `,
        renderHomeBody,
      );
      return;
    }

    if (b.id === 'hanzi-arena') {
      // Mini-game ghép cặp Hán tự ↔ Nghĩa Việt (kiểu Trúc Xanh 30 giây)
      const left = [...ARENA_PAIRS].sort(() => Math.random() - 0.5);
      const right = [...ARENA_PAIRS].sort(() => Math.random() - 0.5);
      let selZh: string | null = null;
      const matched = new Set<string>();

      openModal(
        `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <h3 style="margin:0;">⚔️ Lôi Đài Hán Tự (汉字擂台)</h3>
          <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
        </div>
        <p style="margin:0 0 12px;font-size:13.5px;color:var(--ink-muted);">Ghép nhanh 6 cặp <strong>Hán tự ↔ Nghĩa Việt</strong> các món trên Phố Yubao!</p>
        <div data-arena-board style="display:grid;grid-template-columns:1fr 1fr;gap:10px;"></div>
        <div data-arena-msg style="margin-top:12px;font-weight:800;text-align:center;min-height:22px;color:var(--read-ink);"></div>
      `,
        (modal) => {
          const board = modal.querySelector('[data-arena-board]') as HTMLElement;
          const msg = modal.querySelector('[data-arena-msg]') as HTMLElement;

          const drawBoard = () => {
            board.innerHTML = `
              <div style="display:flex;flex-direction:column;gap:8px;">
                ${left
                  .map(
                    (p) => `
                  <button type="button" class="btn btn-sm ${matched.has(p.zh) ? 'btn-read' : selZh === p.zh ? 'btn-comm' : 'btn-soft'}" data-zh="${p.zh}" ${matched.has(p.zh) ? 'disabled' : ''}>
                    <span class="hanzi" style="font-size:18px;">${escapeHtml(p.zh)}</span>
                    <span style="font-size:11px;opacity:.78;">${escapeHtml(p.py)}</span>
                  </button>`,
                  )
                  .join('')}
              </div>
              <div style="display:flex;flex-direction:column;gap:8px;">
                ${right
                  .map(
                    (p) => `
                  <button type="button" class="btn btn-sm ${matched.has(p.zh) ? 'btn-read' : 'btn-soft'}" data-vi-for="${p.zh}" ${matched.has(p.zh) ? 'disabled' : ''}>
                    ${escapeHtml(p.vi)}
                  </button>`,
                  )
                  .join('')}
              </div>
            `;

            board.querySelectorAll<HTMLButtonElement>('[data-zh]').forEach((btn) => {
              btn.addEventListener('click', () => {
                selZh = btn.dataset.zh ?? null;
                drawBoard();
              });
            });
            board.querySelectorAll<HTMLButtonElement>('[data-vi-for]').forEach((btn) => {
              btn.addEventListener('click', () => {
                if (!selZh) {
                  msg.textContent = 'Hãy chọn 1 chữ Hán ở cột trái trước nha!';
                  return;
                }
                const targetZh = btn.dataset.viFor;
                if (targetZh === selZh) {
                  matched.add(selZh);
                  selZh = null;
                  audioService.playSfx('ok');
                  msg.textContent = `Chuẩn rồi! (${matched.size}/${ARENA_PAIRS.length})`;
                  drawBoard();
                  if (matched.size === ARENA_PAIRS.length) {
                    confetti({ particleCount: 70, spread: 65, origin: { y: 0.6 } });
                    msg.textContent = '🏆 Chiến thắng Lôi Đài! (+15 Xu Tre bản chính thức)';
                    engine.sayPlayer({ zh: '我赢啦！太棒了！', py: 'Wǒ yíng la! Tài bàng le!', vi: 'Tớ thắng Lôi Đài rồi! Đỉnh quá!' });
                  }
                } else {
                  audioService.playSfx('err');
                  msg.textContent = 'Chưa khớp rồi, thử lại nhé!';
                  selZh = null;
                  drawBoard();
                }
              });
            });
          };
          drawBoard();
        },
      );
    }
  };

  const openNpcRadialMenu = (npc: TownNpc, sx: number, sy: number) => {
    closeNpcMenu();
    const menu = document.createElement('div');
    menu.className = 'town-npc-menu';
    const wrapW = canvasWrap.clientWidth;
    const wrapH = canvasWrap.clientHeight;
    const left = Math.max(10, Math.min(wrapW - 292, sx - 140));
    const top = Math.max(54, Math.min(wrapH - 220, sy - 110));
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;

    const currentPhrase = npc.bubble ?? npc.phrases[0];
    menu.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <div>
          <div style="font-weight:800;font-size:15px;">🐼 ${escapeHtml(npc.name)} <span style="font-size:12px;color:var(--write);">🔥${npc.streak}</span></div>
          <div style="font-size:11.5px;color:var(--ink-muted);">${escapeHtml(npc.titleVi)}</div>
        </div>
        <button type="button" class="btn btn-sm btn-soft" data-npc-close style="padding:3px 8px;">✕</button>
      </div>
      <div style="padding:8px 10px;border-radius:12px;background:var(--surface-2);margin-bottom:10px;font-size:13px;">
        <div style="font-size:11px;color:var(--ink-muted);margin-bottom:2px;">Bấm từ vàng để tra & lưu Ôn tập:</div>
        <div style="line-height:1.7;">${renderClickableChinese(currentPhrase.zh)}</div>
        <div style="font-size:11.5px;color:var(--ink-muted);margin-top:2px;">${escapeHtml(currentPhrase.vi)}</div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
        <button type="button" class="btn btn-sm btn-read" data-npc-invite>🚗 Mời lên xe</button>
        <button type="button" class="btn btn-sm btn-comm" data-npc-dance>💃 Nhảy cùng</button>
        <button type="button" class="btn btn-sm btn-vocab" data-npc-wave style="grid-column:span 2;">👋 Vẫy tay chào (你好!)</button>
      </div>
    `;

    menu.querySelector('[data-npc-close]')?.addEventListener('click', closeNpcMenu);
    menu.querySelectorAll<HTMLElement>('[data-town-word]').forEach((chip) => {
      chip.addEventListener('click', (ev) => {
        ev.stopPropagation();
        showWordPopover({
          anchorEl: chip,
          hanzi: chip.dataset.townWord ?? '',
          pinyinFallback: chip.dataset.py,
          meaningFallback: chip.dataset.vi,
          sourceTag: 'town-2d',
        });
      });
    });
    menu.querySelector('[data-npc-invite]')?.addEventListener('click', () => {
      engine.inviteNpcToVehicle(npc.id);
      closeNpcMenu();
    });
    menu.querySelector('[data-npc-dance]')?.addEventListener('click', () => {
      engine.interactWithNpc(npc.id, 'dance');
      closeNpcMenu();
    });
    menu.querySelector('[data-npc-wave]')?.addEventListener('click', () => {
      engine.interactWithNpc(npc.id, 'wave');
      closeNpcMenu();
    });

    canvasWrap.appendChild(menu);
    npcMenuEl = menu;
  };

  // Khởi chạy TownEngine 2D
  const engine = new TownEngine(canvas, {
    playerName: settings.learnerName?.trim() || 'Bao của bạn',
    wardrobe: liveWardrobe,
    initialVehicleId: 'xe-hoi',
    callbacks: {
      onSelectNpc: openNpcRadialMenu,
      onEnterBuilding: openBuildingModal,
      onNearBuildingChange: (b) => {
        if (b) {
          nearText.textContent = `${b.emoji} ${b.nameVi} (${b.nameZh})`;
          nearEnterBtn.textContent = b.ctaLabel;
          nearBanner.classList.add('is-visible');
        } else {
          nearBanner.classList.remove('is-visible');
        }
      },
      onPlayerStateChange: (st) => {
        const veh = VEHICLE_BY_ID.get(st.vehicleId) ?? TOWN_VEHICLES[0];
        if (st.mounted) {
          mountBtn.textContent = `⬇️ Xuống ${veh.emoji} (F)`;
          mountBtn.className = 'btn btn-sm btn-comm';
          actionBtn.textContent = `⚡ ${veh.actionLabel} (Space)`;
          telemetryPill.textContent =
            veh.mode === 'fly'
              ? `${veh.emoji} Đang bay · ${st.speedKmh} km/h · Cao ${st.altitudeM}m`
              : `${veh.emoji} Đang lái · ${st.speedKmh} km/h`;
        } else {
          mountBtn.textContent = `🚗 Lên ${veh.emoji} (F)`;
          mountBtn.className = 'btn btn-sm btn-read';
          actionBtn.textContent = '⬆️ Nhảy (Space)';
          telemetryPill.textContent = `🚶 Đi bộ · ${st.speedKmh} km/h`;
        }

        if (st.passengerName) {
          passengerPill.style.display = 'inline-flex';
          passengerPill.textContent = `👥 Đang chở: ${st.passengerName}`;
        } else {
          passengerPill.style.display = 'none';
        }

        body.querySelectorAll<HTMLElement>('[data-veh-btn]').forEach((btn) => {
          btn.classList.toggle('is-active', btn.dataset.vehBtn === st.vehicleId);
        });
      },
    },
  });

  // Gắn sự kiện HUD
  nearEnterBtn.addEventListener('click', () => {
    const near = engine.getNearBuilding();
    if (near) openBuildingModal(near);
  });

  mountBtn.addEventListener('click', () => {
    closeNpcMenu();
    engine.toggleMount();
  });

  actionBtn.addEventListener('click', () => {
    engine.triggerPrimaryAction();
  });

  body.querySelectorAll<HTMLElement>('[data-veh-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeNpcMenu();
      const id = btn.dataset.vehBtn;
      if (id) engine.setVehicle(id, true);
    });
  });

  body.querySelectorAll<HTMLElement>('[data-theme-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.themeBtn ?? TOWN_THEMES[0].id;
      activeThemeId = id;
      engine.setTheme(id);
      body.querySelectorAll<HTMLElement>('[data-theme-btn]').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.themeBtn === activeThemeId);
      });
    });
  });

  body.querySelector('[data-fullscreen-btn]')?.addEventListener('click', (e) => {
    isFullscreen = !isFullscreen;
    stageCard.classList.toggle('is-fullscreen', isFullscreen);
    (e.currentTarget as HTMLElement).textContent = isFullscreen ? '✕ Thu nhỏ' : '⛶ Toàn màn hình';
    requestAnimationFrame(() => engine.resize());
  });

  body.querySelectorAll<HTMLElement>('[data-quick-chat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.quickChat);
      const q = QUICK_CHATS[idx];
      if (q) engine.sayPlayer(q);
    });
  });

  const chatForm = body.querySelector('[data-chat-form]') as HTMLFormElement;
  const chatInput = body.querySelector('[data-chat-input]') as HTMLInputElement;
  chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const txt = chatInput.value.trim();
    if (!txt) return;
    engine.sayPlayer({ zh: txt, py: 'Bạn vừa nói', vi: txt });
    chatInput.value = '';
  });

  body.querySelectorAll<HTMLElement>('[data-emote]').forEach((btn) => {
    btn.addEventListener('click', () => {
      engine.triggerEmote((btn.dataset.emote as TownEmote) ?? 'wave');
    });
  });

  // Điều khiển nút chạm trên mobile
  const bindTouchDir = (selector: string, dx: number, dy: number) => {
    const el = body.querySelector<HTMLElement>(selector);
    if (!el) return;
    const start = (ev: Event) => {
      ev.preventDefault();
      engine.setTouchMove(dx, dy);
    };
    const stop = () => engine.setTouchMove(0, 0);
    el.addEventListener('pointerdown', start);
    el.addEventListener('pointerup', stop);
    el.addEventListener('pointerleave', stop);
    el.addEventListener('pointercancel', stop);
  };
  bindTouchDir('[data-pad-x="-1"]', -1, 0);
  bindTouchDir('[data-pad-x="1"]', 1, 0);
  bindTouchDir('[data-pad-y="-1"]', 0, -1);
  bindTouchDir('[data-pad-y="1"]', 0, 1);

  // Vẽ lưới tủ đồ 2D (tận dụng 100% ảnh `public/layers/*.webp` thật)
  const base = import.meta.env.BASE_URL ?? '/';
  const renderWardrobeItems = () => {
    const items: ShopItem[] = SHOP_CATALOG.filter(
      (i) => i.slot === activeWardrobeTab && Boolean(itemLayerFor(i.id)),
    );
    const equippedId = liveWardrobe[activeWardrobeTab];

    wardrobeGrid.innerHTML = `
      <button type="button" class="town-item-card ${equippedId === 'none' ? 'is-equipped' : ''}" data-pick-item="none">
        <div style="width:68px;height:68px;display:flex;align-items:center;justify-content:center;font-size:28px;border-radius:12px;background:var(--surface-2);">🚫</div>
        <div style="font-size:12px;font-weight:800;line-height:1.2;">Tháo ra</div>
        <div style="font-size:11px;color:var(--ink-muted);">Mặc định</div>
      </button>
      ${items
        .map((it) => {
          const layer = itemLayerFor(it.id)!;
          const thumb = layerThumbPath(layer);
          const isEq = equippedId === it.id;
          return `
            <button type="button" class="town-item-card ${isEq ? 'is-equipped' : ''}" data-pick-item="${it.id}">
              ${it.hidden ? '<span class="town-badge-unlocked">Mở lại từ 3D</span>' : ''}
              <img src="${base}${thumb}" alt="${escapeHtml(it.nameVi)}" loading="lazy" />
              <div style="font-size:12px;font-weight:800;line-height:1.2;color:var(--ink);">${escapeHtml(it.nameVi)}</div>
              <div class="hanzi" style="font-size:11px;color:var(--ink-muted);">${escapeHtml(it.nameZh)}</div>
            </button>
          `;
        })
        .join('')}
    `;

    wardrobeGrid.querySelectorAll<HTMLElement>('[data-pick-item]').forEach((card) => {
      card.addEventListener('click', () => {
        const id = card.dataset.pickItem ?? 'none';
        liveWardrobe[activeWardrobeTab] = id;
        engine.setWardrobe(liveWardrobe);
        renderWardrobeItems();
      });
    });
  };

  body.querySelectorAll<HTMLElement>('[data-wtab]').forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      activeWardrobeTab = (tabBtn.dataset.wtab as WardrobeSlot) ?? 'outfit';
      body.querySelectorAll<HTMLElement>('[data-wtab]').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.wtab === activeWardrobeTab);
      });
      renderWardrobeItems();
    });
  });

  renderWardrobeItems();

  return () => {
    closeModal();
    closeNpcMenu();
    engine.dispose();
  };
}
