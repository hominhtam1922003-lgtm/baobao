/**
 * Trường Đua Tốc Độ Đường Dài 16.000px/vòng (Phase 5 — Giai đoạn 4 · Phần D):
 * - 3 chế độ: Đua NPC (6 tay đua) · Đua Bạn Bè (phòng 6 người) · Time Trial (kỷ lục cá nhân theo xe)
 * - Cơ chế kỹ năng: Drift tích thanh Turbo Boost (Shift) + Xả Boost (Space) + Núp Gió Slipstream phía sau xe trước
 * - Dùng trực tiếp sprite xe 2D thật từ `vehicles2d.ts` và kiểm tra đúng `raceEligible`
 */
import { scopedWorldKey } from '../services/accountSlots';
import { audioService } from '../services/audioPlayer';
import { escapeHtml } from '../utils/html';
import { drawChibiCharacter } from './characterRenderer';
import { DEFAULT_CHIBI_AVATAR, type ChibiAvatarConfig } from './types';
import {
  drawWorldVehicleBack,
  drawWorldVehicleFront,
  drawWorldVehicleWheels,
  hasSeparateVehicleWheels,
  WORLD_VEHICLE_BY_ID,
  WORLD_VEHICLES,
  type WorldVehicleSpec,
} from './vehicles2d';

export const RACETRACK_LENGTH_PX = 16_000; // 16.000px/vòng (trong chuẩn 15.000–20.000px)
export const RACETRACK_LANES = 3;
export const SLIPSTREAM_MIN_DIST = 70;
export const SLIPSTREAM_MAX_DIST = 270;
export const SLIPSTREAM_SPEED_BONUS = 0.18;
export const BOOST_SPEED_BONUS = 0.36;

export type RaceMode = 'npc' | 'friends' | 'time_trial';

export interface RacerState {
  id: string;
  name: string;
  isPlayer: boolean;
  vehicleId: string;
  paintColor: string;
  avatar: ChibiAvatarConfig;
  x: number;
  lane: number; // 0..2 (float cho mượt)
  targetLane: number;
  speedPx: number;
  baseMaxPx: number;
  driftCharge: number; // 0..100
  drifting: boolean;
  boostTimer: number;
  slipstreaming: boolean;
  finishedAtMs: number | null;
}

const TIME_TRIAL_KEY = 'yubao-world2d-racetrack-best-v1';

/** Kiểm tra xe có hợp lệ để thi đấu trên Trường Đua không (xe bay không đua). */
export function resolveRaceVehicle(ownedIds: string[], preferredId?: string | null): {
  spec: WorldVehicleSpec;
  isLoaner: boolean;
  warningVi?: string;
} {
  const pref = preferredId ? WORLD_VEHICLE_BY_ID.get(preferredId) : undefined;
  if (pref && ownedIds.includes(pref.id) && pref.raceEligible) {
    return { spec: pref, isLoaner: false };
  }
  const ownedEligible = ownedIds
    .map((id) => WORLD_VEHICLE_BY_ID.get(id))
    .filter((v): v is WorldVehicleSpec => Boolean(v && v.raceEligible))
    .sort((a, b) => b.speedKmh - a.speedKmh);
  if (ownedEligible.length > 0) {
    return {
      spec: ownedEligible[0],
      isLoaner: false,
      warningVi: pref && !pref.raceEligible ? `${pref.nameVi} là phương tiện bay nên không thuộc hạng đua đường nhựa — tự chọn ${ownedEligible[0].nameVi}.` : undefined,
    };
  }
  const fallback = WORLD_VEHICLE_BY_ID.get('xe-dap') ?? WORLD_VEHICLES[0];
  return {
    spec: fallback,
    isLoaner: true,
    warningVi: 'Bạn chưa sở hữu xe đua — Trường Đua cấp Xe Đạp tập lái miễn phí (mua xe nhanh hơn tại Showroom Gara!).',
  };
}

/** Tính lượng Turbo tích thêm khi Drift (0..100). */
export function computeDriftCharge(
  currentCharge: number,
  drifting: boolean,
  speedRatio: number,
  dt: number,
): number {
  if (!drifting || speedRatio < 0.35) return Math.max(0, Math.min(100, currentCharge));
  return Math.min(100, currentCharge + 34 * dt);
}

/** Phát hiện trạng thái Núp Gió (Slipstream) khi chạy sát sau một tay đua khác cùng làn. */
export function detectSlipstream(
  racer: Pick<RacerState, 'id' | 'x' | 'lane'>,
  others: readonly Pick<RacerState, 'id' | 'x' | 'lane'>[],
): boolean {
  for (const o of others) {
    if (o.id === racer.id) continue;
    const dx = o.x - racer.x;
    if (dx >= SLIPSTREAM_MIN_DIST && dx <= SLIPSTREAM_MAX_DIST && Math.abs(o.lane - racer.lane) <= 0.32) {
      return true;
    }
  }
  return false;
}

/** Sắp xếp thứ hạng tay đua (ai về đích trước xếp trên, chưa về đích xếp theo quãng đường `x`). */
export function rankRacers(racers: readonly RacerState[]): RacerState[] {
  return racers.slice().sort((a, b) => {
    if (a.finishedAtMs !== null && b.finishedAtMs !== null) return a.finishedAtMs - b.finishedAtMs;
    if (a.finishedAtMs !== null) return -1;
    if (b.finishedAtMs !== null) return 1;
    return b.x - a.x;
  });
}

export function loadTimeTrialRecords(accountId?: string | null): Record<string, number> {
  try {
    const raw = localStorage.getItem(scopedWorldKey(TIME_TRIAL_KEY, accountId));
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export function saveTimeTrialBest(
  vehicleId: string,
  elapsedMs: number,
  accountId?: string | null,
): { isNewRecord: boolean; bestMs: number } {
  const recs = loadTimeTrialRecords(accountId);
  const prev = recs[vehicleId];
  if (!prev || elapsedMs < prev) {
    recs[vehicleId] = Math.round(elapsedMs);
    try {
      localStorage.setItem(scopedWorldKey(TIME_TRIAL_KEY, accountId), JSON.stringify(recs));
    } catch {
      // ignore
    }
    return { isNewRecord: true, bestMs: Math.round(elapsedMs) };
  }
  return { isNewRecord: false, bestMs: prev };
}

export function computeRaceRewardXu(mode: RaceMode, rank: number): number {
  if (mode === 'time_trial') return 20;
  if (rank === 1) return 30;
  if (rank === 2) return 20;
  if (rank === 3) return 15;
  return 10;
}

export interface RacetrackViewOptions {
  playerName: string;
  avatar: ChibiAvatarConfig;
  ownedVehicleIds: string[];
  activeVehicleId?: string | null;
  vehicleColors: Record<string, string>;
  friendNames: string[];
  accountId: string | null;
  onFinishReward: (info: { mode: RaceMode; rank: number; elapsedMs: number; rewardXu: number; vehicleName: string }) => void;
  onClose: () => void;
}

const NPC_RACER_POOL: { name: string; vehicleId: string; color: string }[] = [
  { name: 'Tiểu Long', vehicleId: 'xe-may', color: '#DC2F4A' },
  { name: 'Minh Anh', vehicleId: 'xe-hoi', color: '#3AB4F2' },
  { name: 'Gia Huy', vehicleId: 'o-to-mui-tran', color: '#FFD046' },
  { name: 'Bảo Trân', vehicleId: 'xe-the-thao', color: '#1AA3E8' },
  { name: 'Khánh Duy', vehicleId: 'xe-co-vintage', color: '#C93048' },
];

export function mountRacetrackView(opts: RacetrackViewOptions): () => void {
  const host = document.createElement('div');
  host.className = 'yw-race-overlay';
  host.style.cssText =
    'position:fixed;inset:0;z-index:62;background:#10182B;display:flex;flex-direction:column;font-family:"Baloo 2","Segoe UI",sans-serif;color:#FFFDF7;';

  let mode: RaceMode = 'npc';
  const eligibleOwned = opts.ownedVehicleIds
    .map((id) => WORLD_VEHICLE_BY_ID.get(id))
    .filter((v): v is WorldVehicleSpec => Boolean(v && v.raceEligible));
  const resolvedInit = resolveRaceVehicle(opts.ownedVehicleIds, opts.activeVehicleId);
  let selectedVehicleId = resolvedInit.spec.id;
  let phase: 'lobby' | 'countdown' | 'racing' | 'finished' = 'lobby';
  let countdown = 3;
  let raceElapsedMs = 0;
  let racers: RacerState[] = [];
  let rafId = 0;
  let lastFrameMs = performance.now();
  let finishHandled = false;
  const boostPads = [1800, 4200, 6800, 9400, 11800, 14100];

  const keys = new Set<string>();
  let touchDrift = false;
  let touchGas = true; // Auto-accelerate in race for smooth mobile + desktop feel

  const buildRacers = (): RacerState[] => {
    const pSpec = WORLD_VEHICLE_BY_ID.get(selectedVehicleId) ?? resolvedInit.spec;
    const pBasePx = Math.max(420, pSpec.speedKmh * 9.6);
    const list: RacerState[] = [
      {
        id: 'player',
        name: opts.playerName,
        isPlayer: true,
        vehicleId: pSpec.id,
        paintColor: opts.vehicleColors[pSpec.id] ?? pSpec.defaultColor,
        avatar: opts.avatar,
        x: 280,
        lane: 1,
        targetLane: 1,
        speedPx: 0,
        baseMaxPx: pBasePx,
        driftCharge: 0,
        drifting: false,
        boostTimer: 0,
        slipstreaming: false,
        finishedAtMs: null,
      },
    ];
    if (mode === 'time_trial') return list;

    const friendRoster = opts.friendNames.slice(0, 5);
    for (let i = 0; i < 5; i++) {
      const tpl = NPC_RACER_POOL[i % NPC_RACER_POOL.length];
      const aiName = mode === 'friends' && friendRoster[i] ? `${friendRoster[i]} (Bạn)` : `${tpl.name} (${mode === 'friends' ? 'Khách mời' : 'NPC'})`;
      const factor = 0.88 + i * 0.045;
      list.push({
        id: `ai-${i}`,
        name: aiName,
        isPlayer: false,
        vehicleId: tpl.vehicleId,
        paintColor: tpl.color,
        avatar: { ...DEFAULT_CHIBI_AVATAR },
        x: 260 - i * 44,
        lane: i % RACETRACK_LANES,
        targetLane: i % RACETRACK_LANES,
        speedPx: 0,
        baseMaxPx: pBasePx * factor,
        driftCharge: 0,
        drifting: false,
        boostTimer: 0,
        slipstreaming: false,
        finishedAtMs: null,
      });
    }
    return list;
  };

  const formatTime = (ms: number) => {
    const totalSec = ms / 1000;
    const mins = Math.floor(totalSec / 60);
    const secs = (totalSec % 60).toFixed(2).padStart(5, '0');
    return `${mins}:${secs}`;
  };

  const renderLobbyOrFinish = () => {
    const records = loadTimeTrialRecords(opts.accountId);
    const curSpec = WORLD_VEHICLE_BY_ID.get(selectedVehicleId) ?? resolvedInit.spec;
    const bestMs = records[curSpec.id];

    if (phase === 'finished') {
      const standings = rankRacers(racers);
      const playerRank = standings.findIndex((r) => r.isPlayer) + 1;
      const rewardXu = computeRaceRewardXu(mode, playerRank);
      const ttSave = mode === 'time_trial' ? saveTimeTrialBest(curSpec.id, raceElapsedMs, opts.accountId) : null;

      host.innerHTML = `
        <div style="margin:auto;width:min(680px,94vw);background:#FFFDF7;color:#352832;border-radius:24px;padding:22px 24px;border:2.5px solid #5C4033;box-shadow:0 24px 60px rgba(0,0,0,0.45);">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
            <div>
              <h2 style="margin:0;font-size:24px;">Về Đích Trường Đua 16.000m!</h2>
              <div style="font-size:13px;color:#6A637B;">Xe thi đấu: <strong>${escapeHtml(curSpec.nameVi)} (${curSpec.speedKmh} km/h)</strong> · Thời gian: <strong>${formatTime(raceElapsedMs)}</strong></div>
            </div>
            <button type="button" class="btn btn-sm btn-soft" data-race-exit>Thoát</button>
          </div>

          <div style="padding:12px 14px;border-radius:16px;background:#E3F8F3;border:1.5px solid #15B89A;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <div style="font-size:15px;font-weight:800;color:#0E7A64;">
              ${mode === 'time_trial' ? (ttSave?.isNewRecord ? 'KỶ LỤC CÁ NHÂN MỚI!' : `Hoàn thành Time Trial · Kỷ lục: ${formatTime(ttSave?.bestMs ?? raceElapsedMs)}`) : `Hạng #${playerRank} / ${standings.length} tay đua!`}
            </div>
            <span style="padding:4px 12px;border-radius:999px;background:#0D9488;color:#FFF;font-weight:800;font-size:13.5px;">+${rewardXu} Xu thưởng đua</span>
          </div>

          <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:16px;">
            ${standings
              .map(
                (r, idx) => `
                <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 12px;border-radius:12px;background:${r.isPlayer ? '#FFF7EB' : '#F8FAFC'};border:1.5px solid ${r.isPlayer ? '#F59E0B' : '#E2E8F0'};">
                  <div><strong>#${idx + 1} ${escapeHtml(r.name)}</strong> <span style="font-size:12px;color:#6A637B;">· ${escapeHtml(WORLD_VEHICLE_BY_ID.get(r.vehicleId)?.nameVi ?? r.vehicleId)}</span></div>
                  <div style="font-weight:800;font-size:13px;color:#352832;">${r.finishedAtMs !== null ? formatTime(r.finishedAtMs) : `${Math.round(r.x)} / ${RACETRACK_LENGTH_PX}m`}</div>
                </div>`,
              )
              .join('')}
          </div>

          <div style="display:flex;gap:8px;justify-content:flex-end;">
            <button type="button" class="btn btn-sm btn-soft" data-race-lobby>Đổi chế độ / Xe</button>
            <button type="button" class="btn btn-sm btn-comm" data-race-start>Đua lại ngay</button>
          </div>
        </div>
      `;
      host.querySelector('[data-race-exit]')?.addEventListener('click', cleanup);
      host.querySelector('[data-race-lobby]')?.addEventListener('click', () => {
        phase = 'lobby';
        renderLobbyOrFinish();
      });
      host.querySelector('[data-race-start]')?.addEventListener('click', startRace);
      return;
    }

    host.innerHTML = `
      <div style="margin:auto;width:min(760px,95vw);background:#FFFDF7;color:#352832;border-radius:24px;padding:22px 24px;border:2.5px solid #5C4033;box-shadow:0 24px 60px rgba(0,0,0,0.45);max-height:92vh;overflow-y:auto;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;gap:8px;">
          <div>
            <h2 style="margin:0;font-size:23px;">Trường Đua Đường Dài Ngọc Bảo · 16.000m / Vòng</h2>
            <div style="font-size:13px;color:#6A637B;">3 chế độ thi đấu · Giữ <strong>Shift</strong> để Drift tích Boost · Chạy sát đuôi xe trước để <strong>Núp Gió</strong>!</div>
          </div>
          <button type="button" class="btn btn-sm btn-soft" data-race-exit>Đóng ✕</button>
        </div>

        ${
          resolvedInit.warningVi
            ? `<div style="margin-bottom:10px;padding:8px 12px;border-radius:12px;background:#FFF7EB;border:1.5px solid #F59E0B;color:#92400E;font-size:12.5px;font-weight:700;">${escapeHtml(resolvedInit.warningVi)}</div>`
            : ''
        }

        <div style="font-size:13px;font-weight:800;margin-bottom:6px;">1. Chọn chế độ thi đấu:</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px;margin-bottom:14px;">
          ${([
            { id: 'npc', title: 'Đua NPC (6 tay đua)', desc: 'Tranh cúp tốc độ 16.000m cùng 5 tay đua Gara.' },
            { id: 'friends', title: 'Đua Bạn Bè (6 người)', desc: `Phòng 6 chỗ (${opts.friendNames.length} bạn sẵn sàng + khách mời).` },
            { id: 'time_trial', title: 'Time Trial (Kỷ lục)', desc: bestMs ? `Phá kỷ lục hiện tại: ${formatTime(bestMs)}` : 'Chạy đơn 16.000m lập kỷ lục đầu tiên!' },
          ] as const)
            .map(
              (m) => `
              <button type="button" class="yw-item-btn ${mode === m.id ? 'is-active' : ''}" data-race-mode="${m.id}" style="align-items:flex-start;text-align:left;padding:11px 13px;">
                <div style="font-weight:800;font-size:14px;color:#1F1B2E;">${escapeHtml(m.title)}</div>
                <div style="font-size:12px;color:#6A637B;">${escapeHtml(m.desc)}</div>
              </button>`,
            )
            .join('')}
        </div>

        <div style="font-size:13px;font-weight:800;margin-bottom:6px;">2. Chọn xe đua (dùng đúng tốc độ km/h của xe đã sở hữu):</div>
        <div style="display:flex;gap:7px;flex-wrap:wrap;margin-bottom:14px;">
          ${(eligibleOwned.length > 0 ? eligibleOwned : [resolvedInit.spec])
            .map(
              (v) => `
              <button type="button" class="yw-pill yw-btn ${selectedVehicleId === v.id ? 'yw-btn-primary' : ''}" data-race-veh="${v.id}">
                ${escapeHtml(v.nameVi)} · ${v.speedKmh} km/h
              </button>`,
            )
            .join('')}
        </div>

        <div style="padding:10px 13px;border-radius:14px;background:#F1F5F9;border:1.5px solid #CBD5E1;font-size:12.5px;color:#334155;margin-bottom:14px;">
          <strong>Điều khiển:</strong> <code>W / S</code> hoặc <code>↑ / ↓</code> đổi 3 làn · Giữ <code>Shift</code> để <strong>Drift</strong> nạp Turbo · Bấm <code>Space</code> để bung <strong>Boost</strong> · Bám sát sau xe trước cùng làn để kích hoạt <strong>Núp Gió (+18% tốc độ)</strong>!
        </div>

        <div style="display:flex;justify-content:flex-end;gap:8px;">
          <button type="button" class="btn btn-sm btn-soft" data-race-exit>Quay lại Gara</button>
          <button type="button" class="btn btn-comm" data-race-start style="padding:10px 26px;font-size:15px;">Xuất Phát 16.000m!</button>
        </div>
      </div>
    `;

    host.querySelectorAll('[data-race-exit]').forEach((b) => b.addEventListener('click', cleanup));
    host.querySelectorAll<HTMLElement>('[data-race-mode]').forEach((b) => {
      b.addEventListener('click', () => {
        mode = (b.dataset.raceMode as RaceMode) ?? 'npc';
        renderLobbyOrFinish();
      });
    });
    host.querySelectorAll<HTMLElement>('[data-race-veh]').forEach((b) => {
      b.addEventListener('click', () => {
        if (b.dataset.raceVeh) {
          selectedVehicleId = b.dataset.raceVeh;
          renderLobbyOrFinish();
        }
      });
    });
    host.querySelector('[data-race-start]')?.addEventListener('click', startRace);
  };

  let canvas: HTMLCanvasElement | null = null;
  let hudSpeed: HTMLElement | null = null;
  let hudDist: HTMLElement | null = null;
  let hudRank: HTMLElement | null = null;
  let hudTurboBar: HTMLElement | null = null;
  let hudSlip: HTMLElement | null = null;

  const triggerPlayerBoost = () => {
    const p = racers.find((r) => r.isPlayer);
    if (!p || phase !== 'racing') return;
    if (p.driftCharge >= 30 && p.boostTimer <= 0) {
      p.boostTimer = 1.6 + (p.driftCharge / 100) * 1.4;
      p.driftCharge = 0;
      audioService.playSfx('ok');
    }
  };

  const shiftPlayerLane = (dir: -1 | 1) => {
    const p = racers.find((r) => r.isPlayer);
    if (!p || phase !== 'racing') return;
    p.targetLane = Math.max(0, Math.min(RACETRACK_LANES - 1, p.targetLane + dir));
  };

  const startRace = () => {
    racers = buildRacers();
    phase = 'countdown';
    countdown = 3;
    raceElapsedMs = 0;
    finishHandled = false;

    host.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 16px;background:rgba(15,23,42,0.92);border-bottom:2px solid rgba(255,255,255,0.12);gap:10px;flex-wrap:wrap;">
        <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;">
          <strong style="font-size:16px;color:#FFE066;">TRƯỜNG ĐUA 16.000m</strong>
          <span data-r-rank style="padding:3px 10px;border-radius:999px;background:#0D9488;font-weight:800;font-size:13px;">Hạng #1</span>
          <span data-r-dist style="font-size:13.5px;font-weight:800;">0 / 16.000m</span>
          <span data-r-speed style="font-size:13.5px;font-weight:800;color:#38BDF8;">0 km/h</span>
          <span data-r-slip style="display:none;padding:3px 10px;border-radius:999px;background:#F59E0B;color:#1E293B;font-weight:800;font-size:12px;">NÚP GIÓ +18%</span>
        </div>
        <div style="display:flex;align-items:center;gap:10px;">
          <div style="display:flex;align-items:center;gap:6px;">
            <span style="font-size:12px;font-weight:800;">TURBO:</span>
            <div style="width:120px;height:12px;border-radius:99px;background:#334155;overflow:hidden;border:1.5px solid #94A3B8;">
              <div data-r-turbo style="height:100%;width:0%;background:linear-gradient(90deg,#F59E0B,#EF4444);"></div>
            </div>
          </div>
          <button type="button" class="btn btn-sm btn-soft" data-race-abort>Thoát đua</button>
        </div>
      </div>
      <div style="position:relative;flex:1;min-height:0;">
        <canvas data-r-canvas style="width:100%;height:100%;display:block;"></canvas>
        <div style="position:absolute;bottom:16px;left:16px;display:flex;gap:8px;">
          <button type="button" class="btn btn-sm btn-soft" data-r-up>Làn Trên (W)</button>
          <button type="button" class="btn btn-sm btn-soft" data-r-down>Làn Dưới (S)</button>
        </div>
        <div style="position:absolute;bottom:16px;right:16px;display:flex;gap:8px;">
          <button type="button" class="btn btn-sm btn-vocab" data-r-drift>Giữ Drift (Shift)</button>
          <button type="button" class="btn btn-sm btn-comm" data-r-boost>Xả Boost (Space)</button>
        </div>
      </div>
    `;

    canvas = host.querySelector('[data-r-canvas]');
    hudSpeed = host.querySelector('[data-r-speed]');
    hudDist = host.querySelector('[data-r-dist]');
    hudRank = host.querySelector('[data-r-rank]');
    hudTurboBar = host.querySelector('[data-r-turbo]');
    hudSlip = host.querySelector('[data-r-slip]');

    host.querySelector('[data-race-abort]')?.addEventListener('click', () => {
      phase = 'lobby';
      renderLobbyOrFinish();
    });
    host.querySelector('[data-r-up]')?.addEventListener('click', () => shiftPlayerLane(-1));
    host.querySelector('[data-r-down]')?.addEventListener('click', () => shiftPlayerLane(1));
    host.querySelector('[data-r-boost]')?.addEventListener('click', triggerPlayerBoost);
    const driftBtn = host.querySelector('[data-r-drift]');
    driftBtn?.addEventListener('pointerdown', () => {
      touchDrift = true;
    });
    driftBtn?.addEventListener('pointerup', () => {
      touchDrift = false;
    });
    driftBtn?.addEventListener('pointerleave', () => {
      touchDrift = false;
    });

    lastFrameMs = performance.now();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    keys.add(e.code);
    if (phase !== 'racing') return;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      shiftPlayerLane(-1);
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      e.preventDefault();
      shiftPlayerLane(1);
    } else if (e.code === 'Space') {
      e.preventDefault();
      triggerPlayerBoost();
    }
  };
  const onKeyUp = (e: KeyboardEvent) => {
    keys.delete(e.code);
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  const stepAndRender = (nowMs: number) => {
    const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
    lastFrameMs = nowMs;

    if ((phase === 'countdown' || phase === 'racing') && canvas) {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(320, Math.round(rect.width));
      const h = Math.max(240, Math.round(rect.height));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }

      if (phase === 'countdown') {
        countdown -= dt;
        if (countdown <= 0) {
          phase = 'racing';
          audioService.playSfx('ok');
        }
      } else if (phase === 'racing') {
        raceElapsedMs += dt * 1000;
        const player = racers.find((r) => r.isPlayer)!;

        for (const r of racers) {
          if (r.finishedAtMs !== null) continue;
          r.slipstreaming = detectSlipstream(r, racers);

          if (r.isPlayer) {
            r.drifting = (keys.has('ShiftLeft') || keys.has('ShiftRight') || touchDrift) && r.speedPx > r.baseMaxPx * 0.35;
            const gas = touchGas || keys.has('ArrowRight') || keys.has('KeyD');
            const brake = keys.has('ArrowLeft') || keys.has('KeyA');
            const mul =
              1 +
              (r.boostTimer > 0 ? BOOST_SPEED_BONUS : 0) +
              (r.slipstreaming ? SLIPSTREAM_SPEED_BONUS : 0) -
              (r.drifting ? 0.08 : 0);
            const targetSpd = brake ? r.baseMaxPx * 0.45 : gas ? r.baseMaxPx * mul : r.baseMaxPx * 0.65;
            r.speedPx += (targetSpd - r.speedPx) * Math.min(1, dt * 3.4);
            r.driftCharge = computeDriftCharge(r.driftCharge, r.drifting, r.speedPx / Math.max(1, r.baseMaxPx), dt);
            if (r.slipstreaming) r.driftCharge = Math.min(100, r.driftCharge + 12 * dt);
          } else {
            // AI tay đua thông minh: thỉnh thoảng đổi làn tránh xe & kích boost
            if (Math.random() < dt * 0.35) {
              r.targetLane = Math.floor(Math.random() * RACETRACK_LANES);
            }
            const mul = 1 + (r.slipstreaming ? 0.14 : 0) + (r.boostTimer > 0 ? 0.28 : 0);
            const targetSpd = r.baseMaxPx * mul;
            r.speedPx += (targetSpd - r.speedPx) * Math.min(1, dt * 2.5);
          }

          // Vạch tăng tốc trên đường đua
          for (const padX of boostPads) {
            if (r.x < padX && r.x + r.speedPx * dt >= padX && Math.abs(r.lane - 1) < 0.45) {
              r.boostTimer = Math.max(r.boostTimer, 1.35);
            }
          }

          if (r.boostTimer > 0) r.boostTimer = Math.max(0, r.boostTimer - dt);
          r.lane += (r.targetLane - r.lane) * Math.min(1, dt * 10);
          r.x += r.speedPx * dt;

          if (r.x >= RACETRACK_LENGTH_PX) {
            r.x = RACETRACK_LENGTH_PX;
            r.finishedAtMs = raceElapsedMs;
          }
        }

        if (player.finishedAtMs !== null && !finishHandled) {
          finishHandled = true;
          phase = 'finished';
          const standings = rankRacers(racers);
          const rank = standings.findIndex((r) => r.isPlayer) + 1;
          const rewardXu = computeRaceRewardXu(mode, rank);
          const vSpec = WORLD_VEHICLE_BY_ID.get(player.vehicleId) ?? resolvedInit.spec;
          opts.onFinishReward({ mode, rank, elapsedMs: raceElapsedMs, rewardXu, vehicleName: vSpec.nameVi });
          audioService.playSfx('ok');
          renderLobbyOrFinish();
          return;
        }

        // Cập nhật HUD trên cùng
        const standings = rankRacers(racers);
        const rank = standings.findIndex((r) => r.isPlayer) + 1;
        const pSpec = WORLD_VEHICLE_BY_ID.get(player.vehicleId) ?? resolvedInit.spec;
        const shownKmh = Math.round((player.speedPx / Math.max(1, player.baseMaxPx)) * pSpec.speedKmh);
        if (hudRank) hudRank.textContent = mode === 'time_trial' ? `Time Trial · ${formatTime(raceElapsedMs)}` : `Hạng #${rank}/${racers.length}`;
        if (hudDist) hudDist.textContent = `${Math.round(player.x).toLocaleString('vi-VN')} / 16.000m`;
        if (hudSpeed) hudSpeed.textContent = `${shownKmh} km/h`;
        if (hudTurboBar) hudTurboBar.style.width = `${Math.round(player.driftCharge)}%`;
        if (hudSlip) hudSlip.style.display = player.slipstreaming ? 'inline-flex' : 'none';
      }

      // Vẽ Trường Đua 2D
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.scale(dpr, dpr);

        const player = racers.find((r) => r.isPlayer) ?? racers[0];
        const camX = Math.max(0, player.x - w * 0.34);

        // Bầu trời & khán đài
        const sky = ctx.createLinearGradient(0, 0, 0, h * 0.42);
        sky.addColorStop(0, '#72C5FF');
        sky.addColorStop(1, '#E9F6FF');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h * 0.42);

        // Khán đài & cờ đua lặp theo parallax
        const standTop = h * 0.24;
        const roadTop = h * 0.42;
        const roadH = h * 0.44;
        ctx.fillStyle = '#334155';
        ctx.fillRect(0, standTop, w, roadTop - standTop);
        ctx.fillStyle = '#62B26B';
        ctx.fillRect(0, roadTop + roadH, w, h - (roadTop + roadH));

        // Dải phân cách đỏ trắng (kerb)
        const kerbOffset = -(camX % 48);
        for (let kx = kerbOffset - 48; kx < w + 48; kx += 48) {
          ctx.fillStyle = Math.floor((kx - kerbOffset) / 48) % 2 === 0 ? '#EF4444' : '#FFFFFF';
          ctx.fillRect(kx, roadTop - 10, 48, 10);
          ctx.fillRect(kx, roadTop + roadH, 48, 10);
        }

        // Mặt đường nhựa 3 làn
        ctx.fillStyle = '#3E4658';
        ctx.fillRect(0, roadTop, w, roadH);
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = 3;
        ctx.setLineDash([28, 22]);
        for (let l = 1; l < RACETRACK_LANES; l++) {
          const ly = roadTop + (roadH / RACETRACK_LANES) * l;
          ctx.beginPath();
          ctx.moveTo(-(camX % 50), ly);
          ctx.lineTo(w + 50, ly);
          ctx.stroke();
        }
        ctx.setLineDash([]);

        // Cột mốc mỗi 1.000m & vạch đích caro 16.000m
        for (let m = 1000; m <= RACETRACK_LENGTH_PX; m += 1000) {
          const mx = m - camX;
          if (mx < -80 || mx > w + 80) continue;
          ctx.fillStyle = m === RACETRACK_LENGTH_PX ? '#EF4444' : '#1E293B';
          ctx.fillRect(mx - 3, standTop - 14, 6, roadTop - standTop + 14);
          ctx.fillStyle = '#FFFDF7';
          ctx.strokeStyle = '#352832';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(mx - 42, standTop - 36, 84, 24, 8);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#352832';
          ctx.font = '800 12px "Baloo 2", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(m === RACETRACK_LENGTH_PX ? 'VẠCH ĐÍCH' : `${m.toLocaleString('vi-VN')}m`, mx, standTop - 20);

          if (m === RACETRACK_LENGTH_PX) {
            for (let row = 0; row < 12; row++) {
              for (let col = 0; col < 2; col++) {
                ctx.fillStyle = (row + col) % 2 === 0 ? '#FFFFFF' : '#111827';
                ctx.fillRect(mx + col * 14, roadTop + (row * roadH) / 12, 14, roadH / 12 + 1);
              }
            }
          }
        }

        // Vạch tăng tốc (Boost Pads) ở làn giữa
        for (const padX of boostPads) {
          const px = padX - camX;
          if (px < -100 || px > w + 100) continue;
          const py = roadTop + roadH / 2;
          ctx.fillStyle = 'rgba(250, 204, 21, 0.85)';
          ctx.beginPath();
          ctx.roundRect(px - 36, py - 18, 72, 36, 10);
          ctx.fill();
          ctx.fillStyle = '#0F172A';
          ctx.font = '900 12px "Baloo 2", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('BOOST >>', px, py + 4);
        }

        // Vẽ các xe theo thứ tự làn trên -> dưới
        const sortedDraw = racers.slice().sort((a, b) => a.lane - b.lane);
        for (const r of sortedDraw) {
          const rx = r.x - camX;
          if (rx < -140 || rx > w + 140) continue;
          const ry = roadTop + (r.lane + 0.62) * (roadH / RACETRACK_LANES);
          const vSpec = WORLD_VEHICLE_BY_ID.get(r.vehicleId) ?? resolvedInit.spec;

          // Bóng gầm + luồng Núp Gió / lửa Boost
          ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
          ctx.beginPath();
          ctx.ellipse(rx, ry + 3, 48, 9, 0, 0, Math.PI * 2);
          ctx.fill();

          if (r.slipstreaming) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
            ctx.lineWidth = 2.5;
            for (const oy of [-18, -8, 2]) {
              ctx.beginPath();
              ctx.moveTo(rx + 46, ry + oy);
              ctx.lineTo(rx + 96, ry + oy);
              ctx.stroke();
            }
          }
          if (r.boostTimer > 0) {
            ctx.fillStyle = 'rgba(251, 146, 60, 0.82)';
            ctx.beginPath();
            ctx.ellipse(rx - 52, ry - 12, 22, 8, 0, 0, Math.PI * 2);
            ctx.fill();
          }

          const vst = {
            time: nowMs / 1000,
            wheelAngle: r.x * 0.08,
            speedRatio: r.speedPx / Math.max(1, r.baseMaxPx),
            boostTimer: r.boostTimer,
            paintColor: r.paintColor,
            night: false,
          };
          ctx.save();
          ctx.translate(rx, ry);
          if (r.drifting) ctx.rotate(-0.08);
          if (hasSeparateVehicleWheels(vSpec.id)) drawWorldVehicleWheels(ctx, vSpec.id, vst);
          drawWorldVehicleBack(ctx, vSpec.id, vst);
          drawChibiCharacter(ctx, r.avatar, vSpec.driverSeat.x, vSpec.driverSeat.y, {
            dir: 'right',
            pose: vSpec.riderPose,
            walking: vSpec.riderPose === 'ride_bike',
            pedalAngle: r.x * 0.09,
            time: nowMs / 1000,
            scale: vSpec.driverSeat.scale,
            hideShadow: true,
            hideShoes: vSpec.hideShoes,
            hideProp: true,
          });
          drawWorldVehicleFront(ctx, vSpec.id, vst);
          ctx.restore();

          // Nhãn tên tay đua
          ctx.fillStyle = r.isPlayer ? '#FFE066' : '#FFFFFF';
          ctx.font = '800 11.5px "Baloo 2", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(r.name, rx, ry - 54);
        }

        // Thanh tiến trình 16.000m góc trên
        const barW = Math.min(460, w - 40);
        const barX = (w - barW) / 2;
        const barY = 14;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.beginPath();
        ctx.roundRect(barX, barY, barW, 18, 9);
        ctx.fill();
        for (const r of racers) {
          const dotX = barX + 10 + (r.x / RACETRACK_LENGTH_PX) * (barW - 20);
          ctx.fillStyle = r.isPlayer ? '#FF3B6B' : '#38BDF8';
          ctx.beginPath();
          ctx.arc(dotX, barY + 9, r.isPlayer ? 5.5 : 3.8, 0, Math.PI * 2);
          ctx.fill();
        }

        // Đếm ngược 3 - 2 - 1
        if (phase === 'countdown') {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = '#FFE066';
          ctx.font = '900 72px "Baloo 2", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(String(Math.ceil(countdown)), w / 2, h / 2 + 20);
        }

        ctx.restore();
      }
    }

    rafId = requestAnimationFrame(stepAndRender);
  };

  const cleanup = () => {
    cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    host.remove();
    opts.onClose();
  };

  document.body.appendChild(host);
  renderLobbyOrFinish();
  rafId = requestAnimationFrame(stepAndRender);

  return cleanup;
}
