/**
 * Không gian Nội Thất Nhà Riêng 2.5D (PHẦN C mục 2, 3, 5, 6):
 * - Chọn Tầng (1–3 tầng) & Phòng theo loại (Khách · Ngủ · Bếp · Tắm · Thư phòng · Phòng nhạc · Sân vườn).
 * - Hiển thị sống 3 lớp bề mặt (Giấy dán tường · Gạch sàn · Trần + Đèn trần).
 * - Đặt đồ theo lưới ô + xoay 4 hướng (0°/90°/180°/270°), Kho Nội Thất không giới hạn, bán lại 50% Xu.
 * - Tương tác Phòng ngủ: Tủ quần áo (mở thẳng Tủ Đồ) · Gương soi (đổi ngoại hình) · Giường (hoạt cảnh ngủ nghỉ) · Bàn học.
 * - Bể cá lớn 2m gắn cá thật từ Sổ Cá Hán Tự · Đàn Piano phát âm thanh WebAudio · Thăm nhà bạn bè & Thả tim ❤️.
 */

import { audioService } from '../services/audioPlayer';
import { escapeHtml } from '../utils/html';
import { drawChibiCharacter, drawPetBao } from './characterRenderer';
import { cuddlePetCare, feedPetCare, loadPetCareState, pickPetVietnameseSpeech, savePetCareState } from './petSystem';
import { FISH_BY_ID } from './fishingCatalog';
import { drawFurnitureSprite } from './housingArt';
import {
  FURNITURE_BY_ID,
  getFurnitureSellRefundXu,
  SURFACE_PACK_BY_ID,
  SURFACE_PACKS,
  WORLD_HOUSE_BY_ID,
  type RoomDef,
  type SurfaceLayer,
  type WorldHouseSpec,
} from './housingCatalog';
import {
  applySurfaceToRoom,
  buildDefaultHouseLayout,
  canPlaceFurnitureInRoom,
  computeHomeScore,
  countPlacedAcInHouse,
  getActiveHouseSpec,
  getHouseLayout,
  getRotatedFootprint,
  placeInventoryItem,
  rotatePlacedItem,
  sellInventoryFurniture,
  storePlacedItemToInventory,
  type FriendHouseShowcase,
  type HousingSaveData,
  type PlacedFurnitureItem,
} from './housingState';
import type { ChibiAvatarConfig, FacingDir } from './types';

export interface HouseInteriorCallbacks {
  getAvatar: () => ChibiAvatarConfig;
  getHousingState: () => HousingSaveData;
  onSaveHousingState: (state: HousingSaveData) => void;
  getUnlockedFishIds: () => string[];
  onRefundXu: (amount: number, reason: string) => void;
  onOpenWardrobe: () => void;
  onOpenMirror: () => void;
  onOpenStudy: () => void;
  onOpenFurnitureShop: () => void;
  onOpenMyHomes: () => void;
  onShowToast: (msg: string) => void;
  onExit: () => void;
}

function playPianoArpeggio(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [261.63, 329.63, 392.0, 523.25, 659.25];
    const now = ctx.currentTime;
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.11);
      gain.gain.setValueAtTime(0.001, now + i * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.14, now + i * 0.11 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.11 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.11);
      osc.stop(now + i * 0.11 + 0.48);
    });
    setTimeout(() => {
      void ctx.close();
    }, 1200);
  } catch {
    // Bỏ qua nếu WebAudio bị chặn
  }
}

export class HouseInteriorView {
  private root: HTMLElement;
  private cb: HouseInteriorCallbacks;
  private visitingFriend: FriendHouseShowcase | null;
  private friendLayout: ReturnType<typeof buildDefaultHouseLayout> | null = null;

  private canvas!: HTMLCanvasElement;
  private ctx!: CanvasRenderingContext2D;
  private rafId = 0;
  private lastTs = 0;
  private time = 0;
  private disposed = false;

  private activeFloor = 1;
  private activeRoomId = '';
  private mode: 'walk' | 'edit' = 'walk';
  private editTab: 'inventory' | 'placed' | 'surfaces' = 'inventory';
  private activeSurfaceLayer: SurfaceLayer = 'wallpaper';
  private selectedInvUid: string | null = null;
  private placementRot: 0 | 1 | 2 | 3 = 0;
  private hoverCell: { col: number; row: number } | null = null;

  // Trạng thái nhân vật đi dạo / ngủ nghỉ trong phòng
  private playerX = 2.5;
  private playerY = 2.6;
  private targetX = 2.5;
  private targetY = 2.6;
  private playerDir: FacingDir = 'down';
  private sleepingOnUid: string | null = null;
  private sleepTimer = 0;
  private keys = new Set<string>();

  // Lưu vùng lưới gần nhất để quy đổi tọa độ chuột
  private gridBox = { x: 80, y: 150, cell: 56, cols: 8, rows: 5 };

  constructor(container: HTMLElement, cb: HouseInteriorCallbacks, visitingFriend: FriendHouseShowcase | null = null) {
    this.cb = cb;
    this.visitingFriend = visitingFriend;
    if (visitingFriend) {
      this.friendLayout = buildDefaultHouseLayout(visitingFriend.houseId);
      this.friendLayout.aquariumFishIds = [...visitingFriend.aquariumFishIds];
    }

    const house = this.getCurrentHouse();
    this.activeFloor = 1;
    this.activeRoomId = house.rooms[0]?.id ?? 'common';

    this.root = document.createElement('div');
    this.root.className = 'yw-house-view';
    this.root.style.cssText =
      'position:fixed;inset:0;z-index:48;background:#1C1626;display:flex;flex-direction:column;font-family:"Be Vietnam Pro",sans-serif;color:#1F1B2E;';
    container.appendChild(this.root);

    this.renderShell();
    this.bindGlobalKeys();
    this.lastTs = performance.now();
    this.loop(this.lastTs);
  }

  private getCurrentHouse(): WorldHouseSpec {
    if (this.visitingFriend) {
      return WORLD_HOUSE_BY_ID.get(this.visitingFriend.houseId) ?? WORLD_HOUSE_BY_ID.get('leu_tranh_nho')!;
    }
    return getActiveHouseSpec(this.cb.getHousingState());
  }

  private getCurrentLayout() {
    if (this.visitingFriend && this.friendLayout) return this.friendLayout;
    return getHouseLayout(this.cb.getHousingState());
  }

  private getCurrentRoom(): RoomDef {
    const house = this.getCurrentHouse();
    return house.rooms.find((r) => r.id === this.activeRoomId) ?? house.rooms[0];
  }

  private renderShell(): void {
    const house = this.getCurrentHouse();
    const state = this.cb.getHousingState();
    const score = this.visitingFriend
      ? { totalScore: this.visitingFriend.homeScore, rankBadgeVi: this.visitingFriend.themeBadge ?? '🏡 Nhà bạn bè', completedThemes: [] }
      : computeHomeScore(state);
    const floors = Array.from({ length: house.infra.floors }, (_, i) => i + 1);
    const roomsOnFloor = house.rooms.filter((r) => r.floor === this.activeFloor);
    if (!roomsOnFloor.some((r) => r.id === this.activeRoomId)) {
      this.activeRoomId = roomsOnFloor[0]?.id ?? house.rooms[0].id;
    }

    const alreadyHearted = this.visitingFriend
      ? state.heartedFriendIds.includes(this.visitingFriend.friendId)
      : false;
    const friendHearts = this.visitingFriend
      ? this.visitingFriend.hearts + (alreadyHearted ? 1 : 0)
      : state.heartsReceived;

    this.root.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:10px 14px;background:linear-gradient(90deg,#FFFBF2,#F6EFE2);border-bottom:2px solid #E5D7C3;box-shadow:0 4px 12px rgba(24,16,36,0.12);">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <button type="button" class="btn btn-sm btn-soft" data-house-exit>◀ Ra Hồ Tây</button>
          <div>
            <div style="font-weight:800;font-size:15.5px;color:#1F1B2E;">
              ${house.emoji} ${this.visitingFriend ? `Nhà của ${escapeHtml(this.visitingFriend.name)} · ` : ''}${escapeHtml(house.nameVi)}
              <span style="font-size:12px;font-weight:700;color:#0E7A64;margin-left:6px;">${house.infra.floors} tầng · ${house.rooms.length} phòng</span>
            </div>
            <div style="font-size:11.5px;color:#6A637B;">
              🏆 Điểm Nhà: <strong>${score.totalScore.toLocaleString('vi-VN')}</strong> (${escapeHtml(score.rankBadgeVi)}) · ❤️ <strong>${friendHearts}</strong> tim
            </div>
          </div>
        </div>

        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          ${floors
            .map(
              (f) => `<button type="button" class="yw-pill yw-btn ${this.activeFloor === f ? 'yw-btn-primary' : ''}" data-pick-floor="${f}">Tầng ${f}</button>`,
            )
            .join('')}
          <span style="color:#CBD5E1;">|</span>
          ${roomsOnFloor
            .map(
              (r) => `<button type="button" class="yw-pill yw-btn ${this.activeRoomId === r.id ? 'yw-btn-primary' : ''}" data-pick-room="${r.id}">${escapeHtml(r.nameVi.replace(/ \(T\d\)/, ''))}</button>`,
            )
            .join('')}
        </div>

        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          ${
            this.visitingFriend
              ? `<button type="button" class="btn btn-sm ${alreadyHearted ? 'btn-soft' : 'btn-comm'}" data-friend-heart ${alreadyHearted ? 'disabled' : ''}>${alreadyHearted ? '❤️ Đã thả tim' : '❤️ Thả tim nhà bạn'}</button>`
              : `
                <button type="button" class="btn btn-sm ${this.mode === 'edit' ? 'btn-comm' : 'btn-read'}" data-toggle-edit>
                  ${this.mode === 'edit' ? '✓ Xong trang trí' : '🛠️ Trang trí lưới'}
                </button>
                <button type="button" class="btn btn-sm btn-vocab" data-open-furn-shop>🛋️ Tiệm Nội Thất</button>
                <button type="button" class="btn btn-sm btn-soft" data-open-my-homes>🔑 Nhà Của Tôi</button>
              `
          }
        </div>
      </div>

      <div style="flex:1;display:flex;min-height:0;overflow:hidden;">
        <div style="flex:1;position:relative;display:flex;flex-direction:column;min-width:0;background:#241D33;">
          <canvas data-house-canvas style="width:100%;height:100%;display:block;cursor:${this.mode === 'edit' ? 'crosshair' : 'pointer'};"></canvas>
          <div style="position:absolute;left:14px;bottom:14px;padding:7px 12px;border-radius:12px;background:rgba(28,22,38,0.82);color:#FFF8EB;font-size:12px;font-weight:600;pointer-events:none;border:1px solid rgba(255,255,255,0.16);">
            ${
              this.mode === 'edit'
                ? 'Chế độ Trang trí: Chọn món bên phải → bấm ô lưới để đặt · Phím R xoay 4 hướng · Bấm đồ đã đặt để xoay/cất kho'
                : 'Chạm sàn để đi lại (WASD) · Chạm Tủ quần áo mở Tủ Đồ · Chạm Gương đổi mặt · Chạm Giường ngủ nghỉ · Chạm Bể cá thả cá Sổ Cá!'
            }
          </div>
        </div>

        ${this.mode === 'edit' && !this.visitingFriend ? this.renderEditSidebarHtml() : ''}
      </div>
    `;

    this.canvas = this.root.querySelector('[data-house-canvas]') as HTMLCanvasElement;
    this.ctx = this.canvas.getContext('2d')!;
    this.resizeCanvas();
    this.wireEvents();
  }

  private renderEditSidebarHtml(): string {
    const state = this.cb.getHousingState();
    const house = this.getCurrentHouse();
    const room = this.getCurrentRoom();
    const layout = this.getCurrentLayout();
    const placed = layout.rooms[room.id] ?? [];
    const acCount = countPlacedAcInHouse(state);

    let body = '';
    if (this.editTab === 'inventory') {
      if (state.inventory.length === 0) {
        body = `
          <div style="padding:14px;border-radius:12px;background:#FFF7EB;border:1.5px solid #F5C443;font-size:12.5px;color:#574E66;">
            Kho Nội Thất đang trống. Bạn có thể cất đồ đang đặt vào kho hoặc ghé <strong>Tiệm Nội Thất</strong> mua thêm nhé!
            <div style="margin-top:8px;"><button type="button" class="btn btn-sm btn-comm" data-open-furn-shop>🛋️ Mở Tiệm Nội Thất</button></div>
          </div>`;
      } else {
        body = `
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <span style="font-size:12px;font-weight:700;color:#475569;">Hướng xoay: <strong>${this.placementRot * 90}°</strong></span>
            <button type="button" class="btn btn-sm btn-soft" data-rotate-brush>🔄 Xoay 90° (R)</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:7px;">
            ${state.inventory
              .map((entry) => {
                const spec = FURNITURE_BY_ID.get(entry.itemId);
                if (!spec) return '';
                const isSel = this.selectedInvUid === entry.uid;
                const sellRule = getFurnitureSellRefundXu(spec, Boolean(entry.isDefault));
                const fp = getRotatedFootprint(spec, this.placementRot);
                return `
                  <div style="padding:9px 10px;border-radius:12px;border:1.5px solid ${isSel ? '#0D9488' : '#E5D7C3'};background:${isSel ? '#E6FAF7' : '#FFFFFF'};">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                      <div>
                        <div style="font-weight:800;font-size:12.5px;color:#1F1B2E;">${escapeHtml(spec.nameVi)}</div>
                        <div style="font-size:11px;color:#6A637B;">${escapeHtml(spec.nameZh)} (${escapeHtml(spec.pinyin)}) · ${fp.w}×${fp.h} ô · +${spec.score}đ</div>
                      </div>
                      <button type="button" class="btn btn-sm ${isSel ? 'btn-read' : 'btn-comm'}" data-pick-inv="${entry.uid}">${isSel ? 'Đang chọn' : 'Đặt'}</button>
                    </div>
                    <div style="margin-top:6px;display:flex;justify-content:space-between;align-items:center;font-size:11px;">
                      ${
                        sellRule.canSell
                          ? `<span style="color:#0E7A64;">Bán lại 50%: +${sellRule.refundXu.toLocaleString('vi-VN')} Xu</span>
                             <button type="button" class="btn btn-sm btn-soft" style="padding:2px 8px;font-size:11px;" data-sell-inv="${entry.uid}">Bán lại</button>`
                          : `<span style="color:#94A3B8;">${escapeHtml(sellRule.reasonVi ?? 'Không bán lại')}</span>`
                      }
                    </div>
                  </div>`;
              })
              .join('')}
          </div>`;
      }
    } else if (this.editTab === 'placed') {
      body = `
        <div style="font-size:11.5px;color:#6A637B;margin-bottom:8px;">
          Phòng <strong>${escapeHtml(room.nameVi)}</strong> (${room.cols}×${room.rows} ô) · Máy lạnh cả nhà: <strong>${acCount}/${house.infra.maxAc}</strong>
        </div>
        <div style="display:flex;flex-direction:column;gap:7px;">
          ${placed
            .map((p) => {
              const spec = FURNITURE_BY_ID.get(p.itemId);
              if (!spec) return '';
              return `
                <div style="padding:8px 10px;border-radius:12px;border:1.5px solid #E5D7C3;background:#FFFFFF;display:flex;justify-content:space-between;align-items:center;gap:6px;">
                  <div>
                    <div style="font-weight:800;font-size:12.5px;">${escapeHtml(spec.nameVi)} ${p.isDefault ? '<span style="font-size:10px;color:#0E7A64;">(Mặc định)</span>' : ''}</div>
                    <div style="font-size:11px;color:#6A637B;">Ô (${p.col},${p.row}) · Góc ${p.rot * 90}°</div>
                  </div>
                  <div style="display:flex;gap:4px;">
                    <button type="button" class="btn btn-sm btn-soft" style="padding:4px 7px;" data-rot-placed="${p.uid}" title="Xoay 90°">🔄</button>
                    <button type="button" class="btn btn-sm btn-soft" style="padding:4px 7px;" data-store-placed="${p.uid}" title="Cất vào Kho">📦</button>
                  </div>
                </div>`;
            })
            .join('')}
        </div>`;
    } else {
      const curSurf = layout.surfaces[room.id] ?? {};
      body = `
        <div style="display:flex;gap:4px;margin-bottom:10px;">
          ${(
            [
              ['wallpaper', 'Giấy tường'],
              ['floor', 'Gạch sàn'],
              ['ceiling', 'Trần & Đèn'],
            ] as const
          )
            .map(
              ([k, lbl]) =>
                `<button type="button" class="yw-pill yw-btn ${this.activeSurfaceLayer === k ? 'yw-btn-primary' : ''}" style="flex:1;font-size:11px;padding:5px;" data-surf-layer="${k}">${lbl}</button>`,
            )
            .join('')}
        </div>
        <div style="display:flex;flex-direction:column;gap:7px;">
          ${SURFACE_PACKS.map((sp) => {
            const ownedCount = state.ownedSurfacePacks[sp.id] ?? 0;
            const isDefault = sp.id === `surf_${house.themeId}`;
            const isApplied = curSurf[this.activeSurfaceLayer] === sp.id;
            return `
              <div style="padding:9px 10px;border-radius:12px;border:1.5px solid ${isApplied ? '#0D9488' : '#E5D7C3'};background:${isApplied ? '#E6FAF7' : '#FFFFFF'};display:flex;justify-content:space-between;align-items:center;gap:6px;">
                <div style="display:flex;align-items:center;gap:8px;">
                  <div style="width:28px;height:28px;border-radius:8px;border:1.5px solid #3B2A2E;background:linear-gradient(135deg,${sp.wallpaperTop} 0%,${sp.floorMain} 55%,${sp.ceilingTrim} 100%);"></div>
                  <div>
                    <div style="font-weight:800;font-size:12px;">${escapeHtml(sp.nameVi)}</div>
                    <div style="font-size:10.5px;color:#6A637B;">${isDefault ? 'Mặc định theo nhà' : `Đang có: ${ownedCount} bộ`}</div>
                  </div>
                </div>
                <button type="button" class="btn btn-sm ${isApplied ? 'btn-read' : ownedCount > 0 || isDefault ? 'btn-comm' : 'btn-soft'}" data-apply-surf="${sp.id}" ${isApplied ? 'disabled' : ''}>
                  ${isApplied ? 'Đang dùng' : ownedCount > 0 || isDefault ? 'Ốp ngay' : 'Mua ở Tiệm'}
                </button>
              </div>`;
          }).join('')}
        </div>`;
    }

    return `
      <aside style="width:320px;max-width:40vw;background:#FAF5EC;border-left:2px solid #E5D7C3;display:flex;flex-direction:column;min-height:0;">
        <div style="display:flex;gap:4px;padding:10px;border-bottom:1.5px solid #E5D7C3;">
          <button type="button" class="yw-pill yw-btn ${this.editTab === 'inventory' ? 'yw-btn-primary' : ''}" style="flex:1;font-size:11.5px;" data-edit-tab="inventory">📦 Kho (${state.inventory.length})</button>
          <button type="button" class="yw-pill yw-btn ${this.editTab === 'placed' ? 'yw-btn-primary' : ''}" style="flex:1;font-size:11.5px;" data-edit-tab="placed">🪑 Phòng (${placed.length})</button>
          <button type="button" class="yw-pill yw-btn ${this.editTab === 'surfaces' ? 'yw-btn-primary' : ''}" style="flex:1;font-size:11.5px;" data-edit-tab="surfaces">🎨 3 Lớp</button>
        </div>
        <div style="flex:1;overflow-y:auto;padding:10px;">
          ${body}
        </div>
      </aside>
    `;
  }

  private wireEvents(): void {
    this.root.querySelector('[data-house-exit]')?.addEventListener('click', () => {
      this.destroy();
      this.cb.onExit();
    });

    this.root.querySelectorAll<HTMLElement>('[data-pick-floor]').forEach((b) => {
      b.addEventListener('click', () => {
        this.activeFloor = Number(b.dataset.pickFloor) || 1;
        this.sleepingOnUid = null;
        this.renderShell();
      });
    });

    this.root.querySelectorAll<HTMLElement>('[data-pick-room]').forEach((b) => {
      b.addEventListener('click', () => {
        this.activeRoomId = b.dataset.pickRoom ?? this.activeRoomId;
        this.sleepingOnUid = null;
        this.playerX = 2;
        this.playerY = 2.6;
        this.targetX = 2;
        this.targetY = 2.6;
        this.renderShell();
      });
    });

    this.root.querySelector('[data-toggle-edit]')?.addEventListener('click', () => {
      this.mode = this.mode === 'edit' ? 'walk' : 'edit';
      this.selectedInvUid = null;
      this.sleepingOnUid = null;
      this.renderShell();
    });

    this.root.querySelectorAll<HTMLElement>('[data-open-furn-shop]').forEach((b) => {
      b.addEventListener('click', () => this.cb.onOpenFurnitureShop());
    });

    this.root.querySelector('[data-open-my-homes]')?.addEventListener('click', () => {
      this.cb.onOpenMyHomes();
    });

    this.root.querySelector('[data-friend-heart]')?.addEventListener('click', () => {
      if (!this.visitingFriend) return;
      const st = this.cb.getHousingState();
      if (!st.heartedFriendIds.includes(this.visitingFriend.friendId)) {
        st.heartedFriendIds.push(this.visitingFriend.friendId);
        this.cb.onSaveHousingState(st);
        audioService.playSfx('ok');
        this.cb.onShowToast(`❤️ Đã thả tim cho nhà của ${this.visitingFriend.name}!`);
        this.renderShell();
      }
    });

    this.root.querySelectorAll<HTMLElement>('[data-edit-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        this.editTab = (b.dataset.editTab as typeof this.editTab) ?? 'inventory';
        this.renderShell();
      });
    });

    this.root.querySelector('[data-rotate-brush]')?.addEventListener('click', () => {
      this.placementRot = ((this.placementRot + 1) % 4) as 0 | 1 | 2 | 3;
      this.renderShell();
    });

    this.root.querySelectorAll<HTMLElement>('[data-pick-inv]').forEach((b) => {
      b.addEventListener('click', () => {
        const uid = b.dataset.pickInv ?? null;
        this.selectedInvUid = this.selectedInvUid === uid ? null : uid;
        this.renderShell();
      });
    });

    this.root.querySelectorAll<HTMLElement>('[data-sell-inv]').forEach((b) => {
      b.addEventListener('click', () => {
        const uid = b.dataset.sellInv;
        if (!uid) return;
        const st = this.cb.getHousingState();
        const res = sellInventoryFurniture(st, uid);
        if (!res.ok) {
          audioService.playSfx('err');
          this.cb.onShowToast(res.errorVi ?? 'Không thể bán món này.');
          return;
        }
        this.cb.onSaveHousingState(st);
        this.cb.onRefundXu(res.refundXu, 'Bán lại nội thất 50%');
        audioService.playSfx('ok');
        this.cb.onShowToast(`💰 Đã bán lại nội thất nhận +${res.refundXu.toLocaleString('vi-VN')} Xu!`);
        this.renderShell();
      });
    });

    this.root.querySelectorAll<HTMLElement>('[data-rot-placed]').forEach((b) => {
      b.addEventListener('click', () => {
        const uid = b.dataset.rotPlaced;
        if (!uid) return;
        const st = this.cb.getHousingState();
        const res = rotatePlacedItem(st, this.activeRoomId, uid);
        if (!res.ok) {
          audioService.playSfx('err');
          this.cb.onShowToast(res.errorVi ?? 'Không đủ chỗ để xoay món này.');
          return;
        }
        this.cb.onSaveHousingState(st);
        audioService.playSfx('ok');
        this.renderShell();
      });
    });

    this.root.querySelectorAll<HTMLElement>('[data-store-placed]').forEach((b) => {
      b.addEventListener('click', () => {
        const uid = b.dataset.storePlaced;
        if (!uid) return;
        const st = this.cb.getHousingState();
        const res = storePlacedItemToInventory(st, this.activeRoomId, uid);
        if (res.ok) {
          this.cb.onSaveHousingState(st);
          audioService.playSfx('ok');
          this.cb.onShowToast('📦 Đã cất đồ vào Kho Nội Thất.');
          this.renderShell();
        }
      });
    });

    this.root.querySelectorAll<HTMLElement>('[data-surf-layer]').forEach((b) => {
      b.addEventListener('click', () => {
        this.activeSurfaceLayer = (b.dataset.surfLayer as SurfaceLayer) ?? 'wallpaper';
        this.renderShell();
      });
    });

    this.root.querySelectorAll<HTMLElement>('[data-apply-surf]').forEach((b) => {
      b.addEventListener('click', () => {
        const packId = b.dataset.applySurf;
        if (!packId) return;
        const st = this.cb.getHousingState();
        const res = applySurfaceToRoom(st, this.activeRoomId, this.activeSurfaceLayer, packId);
        if (!res.ok) {
          audioService.playSfx('err');
          this.cb.onShowToast(res.errorVi ?? 'Cần mua thêm gói bề mặt ở Tiệm Nội Thất.');
          this.cb.onOpenFurnitureShop();
          return;
        }
        this.cb.onSaveHousingState(st);
        audioService.playSfx('ok');
        this.cb.onShowToast('🎨 Đã ốp bề mặt mới cho phòng!');
        this.renderShell();
      });
    });

    this.canvas.addEventListener('mousemove', (ev) => {
      const cell = this.pointToCell(ev.clientX, ev.clientY);
      this.hoverCell = cell;
    });

    this.canvas.addEventListener('click', (ev) => {
      const cell = this.pointToCell(ev.clientX, ev.clientY);
      if (!cell) return;
      this.handleGridClick(cell.col, cell.row);
    });
  }

  private pointToCell(clientX: number, clientY: number): { col: number; row: number } | null {
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const col = Math.floor((x - this.gridBox.x) / this.gridBox.cell);
    const row = Math.floor((y - this.gridBox.y) / this.gridBox.cell);
    if (col < 0 || row < 0 || col >= this.gridBox.cols || row >= this.gridBox.rows) return null;
    return { col, row };
  }

  private findPlacedAt(col: number, row: number): PlacedFurnitureItem | null {
    const list = this.getCurrentLayout().rooms[this.activeRoomId] ?? [];
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      const spec = FURNITURE_BY_ID.get(p.itemId);
      if (!spec) continue;
      const fp = getRotatedFootprint(spec, p.rot);
      if (col >= p.col && col < p.col + fp.w && row >= p.row && row < p.row + fp.h) {
        return p;
      }
    }
    return null;
  }

  private handleGridClick(col: number, row: number): void {
    const st = this.cb.getHousingState();
    if (this.mode === 'edit' && !this.visitingFriend) {
      if (this.selectedInvUid) {
        const res = placeInventoryItem(st, this.activeRoomId, this.selectedInvUid, col, row, this.placementRot);
        if (!res.ok) {
          audioService.playSfx('err');
          this.cb.onShowToast(res.errorVi ?? 'Không đặt được tại vị trí này.');
          return;
        }
        this.selectedInvUid = null;
        this.cb.onSaveHousingState(st);
        audioService.playSfx('ok');
        this.cb.onShowToast('✅ Đã đặt nội thất lên lưới phòng!');
        this.renderShell();
        return;
      }
      const hit = this.findPlacedAt(col, row);
      if (hit) {
        const rotRes = rotatePlacedItem(st, this.activeRoomId, hit.uid);
        if (rotRes.ok) {
          this.cb.onSaveHousingState(st);
          audioService.playSfx('ok');
          this.cb.onShowToast(`🔄 Đã xoay góc ${(rotRes.rot ?? 0) * 90}°!`);
          this.renderShell();
        } else {
          this.cb.onShowToast(rotRes.errorVi ?? 'Không đủ chỗ xoay, hãy cất kho ở bảng bên phải.');
        }
      }
      return;
    }

    // Chế độ Đi dạo: kiểm tra tương tác đồ vật trước, nếu ô trống thì bước tới
    const hit = this.findPlacedAt(col, row);
    if (hit) {
      const spec = FURNITURE_BY_ID.get(hit.itemId);
      if (spec?.interaction === 'wardrobe' && !this.visitingFriend) {
        this.cb.onShowToast('👗 Đang mở Tủ Đồ trang phục nhân vật...');
        this.cb.onOpenWardrobe();
        return;
      }
      if (spec?.interaction === 'mirror' && !this.visitingFriend) {
        this.cb.onShowToast('🪞 Đang mở gương đổi tóc & gương mặt...');
        this.cb.onOpenMirror();
        return;
      }
      if (spec?.interaction === 'sleep') {
        const fp = getRotatedFootprint(spec, hit.rot);
        this.playerX = hit.col + fp.w / 2;
        this.playerY = hit.row + fp.h / 2;
        this.targetX = this.playerX;
        this.targetY = this.playerY;
        this.sleepingOnUid = hit.uid;
        this.sleepTimer = 6;
        audioService.playSfx('ok');
        this.cb.onShowToast('😴 Đang nằm nghỉ ngơi hồi phục tinh thần... (Không cộng tài nguyên)');
        return;
      }
      if (spec?.interaction === 'piano') {
        playPianoArpeggio();
        this.cb.onShowToast('🎹 Đang tấu một khúc nhạc Piano thật du dương!');
        return;
      }
      if (spec?.interaction === 'study' && !this.visitingFriend) {
        this.cb.onOpenStudy();
        return;
      }
      if (spec?.interaction === 'aquarium' && !this.visitingFriend) {
        this.openAquariumFishPicker();
        return;
      }
      if (spec?.interaction === 'pet_bed') {
        const curPet = loadPetCareState();
        const nextPet = curPet.hunger < 75 ? feedPetCare(curPet, { hungerGain: 22, affectionGain: 15, expGain: 15 }).next : cuddlePetCare(curPet);
        savePetCareState(nextPet);
        const line = pickPetVietnameseSpeech(this.cb.getAvatar().petSpecies, nextPet);
        audioService.playSfx('ok');
        this.cb.onShowToast(`Pet tại Ổ Nhà: "${line}" (Độ no ${nextPet.hunger}% · Thân thiết ${nextPet.affection})`);
        return;
      }
    }

    this.sleepingOnUid = null;
    this.targetX = col + 0.5;
    this.targetY = row + 0.5;
  }

  private openAquariumFishPicker(): void {
    const unlocked = this.cb.getUnlockedFishIds();
    const st = this.cb.getHousingState();
    const layout = getHouseLayout(st);

    const overlay = document.createElement('div');
    overlay.style.cssText =
      'position:fixed;inset:0;z-index:1200;background:rgba(16,12,28,0.65);display:flex;align-items:center;justify-content:center;padding:16px;';

    const drawOverlay = () => {
      const selectedSet = new Set(layout.aquariumFishIds);
      const listHtml =
        unlocked.length === 0
          ? `<div style="padding:14px;border-radius:12px;background:#FFF7EB;font-size:13px;">Bạn chưa mở khóa loài cá nào trong Sổ Cá! Ra Hồ Tây hoặc Vịnh Biển câu cá trước nhé.</div>`
          : `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;max-height:280px;overflow-y:auto;">
              ${unlocked
                .map((fid) => {
                  const fish = FISH_BY_ID.get(fid);
                  if (!fish) return '';
                  const picked = selectedSet.has(fid);
                  return `<button type="button" data-pick-tank-fish="${fid}" style="padding:8px;border-radius:12px;border:1.5px solid ${picked ? '#0284C7' : '#CBD5E1'};background:${picked ? '#E0F2FE' : '#FFFFFF'};text-align:left;cursor:pointer;font:inherit;">
                    <div style="font-weight:800;font-size:12.5px;color:#0F172A;">${escapeHtml(fish.nameVi)}</div>
                    <div style="font-size:11px;color:#0284C7;">${escapeHtml(fish.hanzi)} (${escapeHtml(fish.pinyin)})</div>
                    <div style="font-size:10.5px;font-weight:700;color:${picked ? '#0369A1' : '#64748B'};margin-top:3px;">${picked ? '✓ Đang bơi trong bể' : '+ Thả vào bể'}</div>
                  </button>`;
                })
                .join('')}
            </div>`;

      overlay.innerHTML = `
        <div style="width:520px;max-width:95vw;background:#FFFDF8;border-radius:20px;padding:18px;border:2px solid #0EA5E9;box-shadow:0 16px 40px rgba(0,0,0,0.35);">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
            <div>
              <h3 style="margin:0;font-size:17px;">🐠 Chọn Cá Sổ Cá Thả Vào Bể 2m (${layout.aquariumFishIds.length}/4)</h3>
              <div style="font-size:12px;color:#64748B;">Cá sẽ bơi sống trực tiếp trong bể thủy sinh của nhà bạn!</div>
            </div>
            <button type="button" class="btn btn-sm btn-soft" data-close-tank>✕</button>
          </div>
          ${listHtml}
        </div>
      `;
      overlay.querySelector('[data-close-tank]')?.addEventListener('click', () => overlay.remove());
      overlay.querySelectorAll<HTMLElement>('[data-pick-tank-fish]').forEach((b) => {
        b.addEventListener('click', () => {
          const fid = b.dataset.pickTankFish!;
          const idx = layout.aquariumFishIds.indexOf(fid);
          if (idx >= 0) {
            layout.aquariumFishIds.splice(idx, 1);
          } else {
            if (layout.aquariumFishIds.length >= 4) layout.aquariumFishIds.shift();
            layout.aquariumFishIds.push(fid);
          }
          this.cb.onSaveHousingState(st);
          audioService.playSfx('ok');
          drawOverlay();
        });
      });
    };

    drawOverlay();
    this.root.appendChild(overlay);
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      this.destroy();
      this.cb.onExit();
      return;
    }
    if ((e.key === 'r' || e.key === 'R') && this.mode === 'edit') {
      this.placementRot = ((this.placementRot + 1) % 4) as 0 | 1 | 2 | 3;
      this.renderShell();
      return;
    }
    this.keys.add(e.key.toLowerCase());
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.key.toLowerCase());
  };

  private onResize = () => this.resizeCanvas();

  private bindGlobalKeys(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onResize);
  }

  private resizeCanvas(): void {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(320, Math.floor(rect.width * dpr));
    this.canvas.height = Math.max(240, Math.floor(rect.height * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private loop = (ts: number) => {
    if (this.disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;
    this.time += dt;
    this.update(dt);
    this.draw();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    const room = this.getCurrentRoom();
    if (this.sleepingOnUid) {
      this.sleepTimer -= dt;
      if (this.sleepTimer <= 0) this.sleepingOnUid = null;
    }

    let dx = 0;
    let dy = 0;
    if (this.keys.has('arrowleft') || this.keys.has('a')) dx -= 1;
    if (this.keys.has('arrowright') || this.keys.has('d')) dx += 1;
    if (this.keys.has('arrowup') || this.keys.has('w')) dy -= 1;
    if (this.keys.has('arrowdown') || this.keys.has('s')) dy += 1;

    if (dx !== 0 || dy !== 0) {
      this.sleepingOnUid = null;
      const len = Math.hypot(dx, dy);
      this.playerX = Math.max(0.5, Math.min(room.cols - 0.5, this.playerX + (dx / len) * 3.8 * dt));
      this.playerY = Math.max(0.5, Math.min(room.rows - 0.5, this.playerY + (dy / len) * 3.8 * dt));
      this.targetX = this.playerX;
      this.targetY = this.playerY;
      this.playerDir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
    } else {
      const tdx = this.targetX - this.playerX;
      const tdy = this.targetY - this.playerY;
      const dist = Math.hypot(tdx, tdy);
      if (dist > 0.08) {
        const step = Math.min(dist, 4.2 * dt);
        this.playerX += (tdx / dist) * step;
        this.playerY += (tdy / dist) * step;
        this.playerDir = Math.abs(tdx) > Math.abs(tdy) ? (tdx < 0 ? 'left' : 'right') : tdy < 0 ? 'up' : 'down';
      }
    }
  }

  private draw(): void {
    const ctx = this.ctx;
    const rect = this.canvas.getBoundingClientRect();
    const vw = rect.width;
    const vh = rect.height;
    const house = this.getCurrentHouse();
    const room = this.getCurrentRoom();
    const layout = this.getCurrentLayout();
    const surf = layout.surfaces[room.id] ?? {};
    const defaultPack = SURFACE_PACK_BY_ID.get(`surf_${house.themeId}`) ?? SURFACE_PACKS[0];
    const wallPack = (surf.wallpaper && SURFACE_PACK_BY_ID.get(surf.wallpaper)) || defaultPack;
    const floorPack = (surf.floor && SURFACE_PACK_BY_ID.get(surf.floor)) || defaultPack;
    const ceilPack = (surf.ceiling && SURFACE_PACK_BY_ID.get(surf.ceiling)) || defaultPack;

    ctx.clearRect(0, 0, vw, vh);
    ctx.fillStyle = '#1E182B';
    ctx.fillRect(0, 0, vw, vh);

    // Tính kích thước lưới cân giữa màn hình
    const wallH = Math.min(116, Math.max(78, vh * 0.2));
    const ceilH = 26;
    const maxW = vw - 56;
    const maxH = vh - wallH - ceilH - 76;
    const cell = Math.max(42, Math.min(72, Math.floor(Math.min(maxW / room.cols, maxH / room.rows))));
    const roomW = cell * room.cols;
    const roomH = cell * room.rows;
    const gx = Math.floor((vw - roomW) / 2);
    const gy = Math.floor((vh - (roomH + wallH + ceilH)) / 2) + wallH + ceilH;
    this.gridBox = { x: gx, y: gy, cell, cols: room.cols, rows: room.rows };

    // === LỚP 1: TRẦN + ĐÈN TRẦN ===
    ctx.fillStyle = ceilPack.ceilingMain;
    ctx.strokeStyle = '#3B2A2E';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(gx - 6, gy - wallH - ceilH, roomW + 12, ceilH + 4, [14, 14, 0, 0]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = ceilPack.ceilingTrim;
    ctx.fillRect(gx - 4, gy - wallH - 7, roomW + 8, 7);

    // === LỚP 2: GIẤY DÁN TƯỜNG ===
    const wg = ctx.createLinearGradient(0, gy - wallH, 0, gy);
    wg.addColorStop(0, wallPack.wallpaperTop);
    wg.addColorStop(1, wallPack.wallpaperBot);
    ctx.fillStyle = wg;
    ctx.fillRect(gx, gy - wallH, roomW, wallH);
    ctx.strokeRect(gx, gy - wallH, roomW, wallH);

    // Họa tiết giấy dán tường
    ctx.fillStyle = 'rgba(59, 42, 46, 0.06)';
    for (let x = gx + 14; x < gx + roomW - 10; x += 42) {
      ctx.fillRect(x, gy - wallH + 4, 18, wallH - 12);
    }

    // 2 khung cửa sổ nhìn ra cảnh thành phố/Hồ Tây
    for (const frac of [0.24, 0.76]) {
      const wx = gx + roomW * frac - 38;
      const wy = gy - wallH + 18;
      ctx.fillStyle = '#BBE7FF';
      ctx.beginPath();
      ctx.roundRect(wx, wy, 76, Math.min(62, wallH - 30), 8);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = wallPack.ceilingTrim;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(wx + 38, wy);
      ctx.lineTo(wx + 38, wy + Math.min(62, wallH - 30));
      ctx.moveTo(wx, wy + Math.min(62, wallH - 30) / 2);
      ctx.lineTo(wx + 76, wy + Math.min(62, wallH - 30) / 2);
      ctx.stroke();
      ctx.strokeStyle = '#3B2A2E';
      ctx.lineWidth = 2;
    }

    // Đèn trần thả phát sáng
    for (const frac of [0.33, 0.67]) {
      const lx = gx + roomW * frac;
      ctx.strokeStyle = '#3B2A2E';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(lx, gy - wallH);
      ctx.lineTo(lx, gy - wallH + 22);
      ctx.stroke();
      ctx.fillStyle = ceilPack.lampColor;
      ctx.beginPath();
      ctx.arc(lx, gy - wallH + 26, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // === LỚP 3: GẠCH SÀN ===
    for (let r = 0; r < room.rows; r++) {
      for (let c = 0; c < room.cols; c++) {
        const cx = gx + c * cell;
        const cy = gy + r * cell;
        const alt = floorPack.floorPattern === 'planks' ? r % 2 === 0 : (r + c) % 2 === 0;
        ctx.fillStyle = alt ? floorPack.floorMain : floorPack.floorAlt;
        ctx.fillRect(cx, cy, cell, cell);
        if (this.mode === 'edit') {
          ctx.strokeStyle = 'rgba(59, 42, 46, 0.22)';
          ctx.lineWidth = 1;
          ctx.strokeRect(cx, cy, cell, cell);
        }
      }
    }
    ctx.strokeStyle = '#3B2A2E';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(gx, gy, roomW, roomH);

    // Vẽ hồ bơi mini ngoài sân nếu là Biệt Thự Biển / Lâu Đài Ngọc và đang ở Sân vườn
    if (room.kind === 'yard' && house.infra.hasMiniPool) {
      ctx.fillStyle = '#38BDF8';
      ctx.strokeStyle = '#0369A1';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(gx + roomW - cell * 3.4, gy + cell * 0.5, cell * 3, cell * 2.1, 14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(gx + roomW - cell * 3.1, gy + cell * 0.9 + Math.sin(this.time * 3) * 3, cell * 1.4, 5);
    }

    // === NỘI THẤT ĐÃ ĐẶT TRONG PHÒNG (Thảm vẽ trước, đồ nổi vẽ sau) ===
    const placed = layout.rooms[room.id] ?? [];
    const rugs = placed.filter((p) => FURNITURE_BY_ID.get(p.itemId)?.spriteKind === 'rug');
    const solids = placed.filter((p) => FURNITURE_BY_ID.get(p.itemId)?.spriteKind !== 'rug');

    for (const list of [rugs, solids]) {
      for (const p of list) {
        const spec = FURNITURE_BY_ID.get(p.itemId);
        if (!spec) continue;
        const fp = getRotatedFootprint(spec, p.rot);
        const px = gx + p.col * cell;
        const py = gy + p.row * cell;
        drawFurnitureSprite(ctx, spec, px, py, fp.w * cell, fp.h * cell, p.rot, this.time, layout.aquariumFishIds);

        // Nhãn tương tác tinh tế trong chế độ Đi dạo
        if (this.mode === 'walk' && spec.interaction) {
          const badgeMap: Record<string, string> = {
            wardrobe: '👗 Tủ Đồ',
            mirror: '🪞 Gương',
            sleep: '😴 Ngủ',
            aquarium: '🐠 Bể Cá',
            piano: '🎹 Piano',
            study: '📚 Ôn tập',
          };
          const lbl = badgeMap[spec.interaction];
          if (lbl) {
            ctx.save();
            ctx.font = '800 10.5px "Be Vietnam Pro", sans-serif';
            const tw = ctx.measureText(lbl).width + 12;
            const bx = px + (fp.w * cell) / 2 - tw / 2;
            const by = py - 14 + Math.sin(this.time * 3.4 + p.col) * 2;
            ctx.fillStyle = 'rgba(255,253,245,0.92)';
            ctx.strokeStyle = '#3B2A2E';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.roundRect(bx, by, tw, 17, 7);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#1F1B2E';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(lbl, bx + tw / 2, by + 8.5);
            ctx.restore();
          }
        }
      }
    }

    // Xem trước ô đặt đồ khi ở chế độ Trang trí
    if (this.mode === 'edit' && this.selectedInvUid && this.hoverCell) {
      const st = this.cb.getHousingState();
      const entry = st.inventory.find((i) => i.uid === this.selectedInvUid);
      const spec = entry ? FURNITURE_BY_ID.get(entry.itemId) : undefined;
      if (spec) {
        const fp = getRotatedFootprint(spec, this.placementRot);
        const check = canPlaceFurnitureInRoom(
          house,
          room,
          placed,
          spec,
          this.hoverCell.col,
          this.hoverCell.row,
          this.placementRot,
          countPlacedAcInHouse(st),
        );
        ctx.save();
        ctx.fillStyle = check.ok ? 'rgba(16, 185, 129, 0.34)' : 'rgba(239, 68, 68, 0.38)';
        ctx.strokeStyle = check.ok ? '#059669' : '#DC2626';
        ctx.lineWidth = 2.4;
        ctx.fillRect(
          gx + this.hoverCell.col * cell,
          gy + this.hoverCell.row * cell,
          fp.w * cell,
          fp.h * cell,
        );
        ctx.strokeRect(
          gx + this.hoverCell.col * cell,
          gy + this.hoverCell.row * cell,
          fp.w * cell,
          fp.h * cell,
        );
        ctx.restore();
      }
    }

    // === NHÂN VẬT CHIBI & PET BAO ===
    const avatar = this.cb.getAvatar();
    const charScreenX = gx + this.playerX * cell;
    const charScreenY = gy + this.playerY * cell + 8;
    const isMoving = Math.hypot(this.targetX - this.playerX, this.targetY - this.playerY) > 0.1;

    // Nếu trong phòng có Ổ Pet thì Pet chạy ra nằm ngay ổ!
    const petBed = placed.find((p) => FURNITURE_BY_ID.get(p.itemId)?.interaction === 'pet_bed');
    const petScreenX = petBed ? gx + (petBed.col + 0.5) * cell : charScreenX - 38;
    const petScreenY = petBed ? gy + (petBed.row + 0.6) * cell : charScreenY + 4;
    drawPetBao(ctx, petScreenX, petScreenY, {
      dir: this.playerDir,
      species: avatar.petSpecies,
      skin: avatar.petSkin,
      walking: !petBed && isMoving,
      time: this.time,
      scale: 0.72,
    });

    drawChibiCharacter(ctx, avatar, charScreenX, charScreenY, {
      dir: this.playerDir,
      pose: 'walk',
      walking: !this.sleepingOnUid && isMoving,
      time: this.time,
      scale: 0.78,
    });

    if (this.sleepingOnUid) {
      ctx.save();
      ctx.fillStyle = '#FFFDF5';
      ctx.strokeStyle = '#3B2A2E';
      ctx.lineWidth = 1.6;
      ctx.font = '800 15px "Be Vietnam Pro", sans-serif';
      const floatY = Math.sin(this.time * 3) * 5;
      ctx.fillText('Zzz 💤', charScreenX + 14, charScreenY - 58 + floatY);
      ctx.restore();
    }
  }

  public refresh(): void {
    if (!this.disposed) this.renderShell();
  }

  public destroy(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.onResize);
    this.root.remove();
  }
}
