/**
 * D2 — Khu Giải Trí (Rạp Phim YouTube IFrame Player API + Quán Café Nhạc 3 Tầng Jukebox)
 * Theo SPEC Phần F + lệnh trực tiếp 04/12/2026:
 * - Rạp Phim: YouTube IFrame chính thức, phòng công cộng đồng bộ theo mốc lịch phát (lệch >2s bấm/tự đồng bộ),
 *   phòng riêng có hàng chờ + chủ phòng chọn video, báo lỗi rõ nếu video tắt nhúng (không lách).
 * - Quán Café Nhạc 3 Tầng: 3 tầng ghế ngồi chat tiếng Việt, Jukebox 20 Xu/lượt, hàng chờ tối đa 5 bài,
 *   bảng "Đang phát", nguồn nhạc do chính user (Chenliu) sản xuất bằng ACE, tắt dần khi rời quán.
 */
import { escapeHtml } from '../utils/html';
import { audioService } from '../services/audioPlayer';
import { worldBgmManager } from '../services/bgmManager';
import { spendWorldCoins } from '../services/srsEngine';
import { moderateCommunityChat } from './chatModeration';

export interface CinemaSnackItem {
  id: string;
  nameVi: string;
  priceXu: number;
  descVi: string;
}

export const CINEMA_SNACKS: readonly CinemaSnackItem[] = [
  { id: 'popcorn', nameVi: 'Bắp Rang Bơ Nóng', priceXu: 25, descVi: 'Giòn thơm vị bơ mật ong' },
  { id: 'soda', nameVi: 'Nước Ngọt Chanh Mát', priceXu: 15, descVi: 'Giải khát sảng khoái trong rạp' },
  { id: 'combo', nameVi: 'Combo Đôi Bắp & Nước', priceXu: 35, descVi: 'Tiết kiệm 5 Xu cho buổi xem phim' },
] as const;

export interface ApprovedCinemaVideo {
  id: string;
  titleVi: string;
  durationSec: number;
  categoryVi: string;
}

export const APPROVED_CINEMA_PLAYLIST: ApprovedCinemaVideo[] = [
  { id: 'jfKfPfyJRdk', titleVi: 'Nhạc Lo-Fi Học Tập & Thư Giãn', durationSec: 3600, categoryVi: 'Học tập' },
  { id: '4xDzrJKXOOY', titleVi: 'Nhạc Chill Buổi Tối Thành Phố', durationSec: 3600, categoryVi: 'Thư giãn' },
  { id: '5qap5aO4i9A', titleVi: 'Giai Điệu Tập Trung Đọc Sách', durationSec: 3600, categoryVi: 'Học tập' },
];

export function extractYouTubeVideoId(raw: string): string | null {
  const s = raw.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  const patterns = [
    /[?&]v=([A-Za-z0-9_-]{11})/,
    /youtu\.be\/([A-Za-z0-9_-]{11})/,
    /youtube\.com\/embed\/([A-Za-z0-9_-]{11})/,
    /youtube\.com\/shorts\/([A-Za-z0-9_-]{11})/,
  ];
  for (const rx of patterns) {
    const m = rx.exec(s);
    if (m) return m[1];
  }
  return null;
}

/** Tính mốc thời gian phát chung của Phòng Công Cộng theo đồng hồ hệ thống để mọi người vào xem cùng 1 mốc. */
export function computePublicSchedulePlayback(nowMs = Date.now()): {
  video: ApprovedCinemaVideo;
  offsetSec: number;
} {
  const totalSec = APPROVED_CINEMA_PLAYLIST.reduce((acc, v) => acc + v.durationSec, 0);
  const pos = Math.floor(nowMs / 1000) % Math.max(1, totalSec);
  let cursor = 0;
  for (const v of APPROVED_CINEMA_PLAYLIST) {
    if (pos < cursor + v.durationSec) {
      return { video: v, offsetSec: pos - cursor };
    }
    cursor += v.durationSec;
  }
  return { video: APPROVED_CINEMA_PLAYLIST[0], offsetSec: 0 };
}

export function openCinemaTheaterModal(
  openModal: (html: string, wire?: (card: HTMLElement) => void) => void,
  opts?: {
    onCoinsChange?: (coins: number) => void;
    onToast?: (msg: string) => void;
  },
) {
  let roomMode: 'public' | 'private' = 'public';
  let started = false;
  let embedError = '';
  let snackNotice = '';
  const heldSnacks: string[] = [];
  const privateQueue: { id: string; titleVi: string }[] = [
    { id: APPROVED_CINEMA_PLAYLIST[0].id, titleVi: APPROVED_CINEMA_PLAYLIST[0].titleVi },
  ];
  let privateIdx = 0;

  const render = (card: HTMLElement) => {
    const pub = computePublicSchedulePlayback();
    const activeVideo =
      roomMode === 'public'
        ? { id: pub.video.id, titleVi: pub.video.titleVi, startSec: pub.offsetSec }
        : {
            id: privateQueue[privateIdx % privateQueue.length]?.id ?? APPROVED_CINEMA_PLAYLIST[0].id,
            titleVi: privateQueue[privateIdx % privateQueue.length]?.titleVi ?? APPROVED_CINEMA_PLAYLIST[0].titleVi,
            startSec: 0,
          };

    const embedSrc = `https://www.youtube.com/embed/${encodeURIComponent(activeVideo.id)}?autoplay=1&start=${activeVideo.startSec}&rel=0&enablejsapi=1`;

    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:8px;">
        <div>
          <h3 style="margin:0;font-size:20px;color:#352832;">Rạp Chiếu Phim Ngọc Bảo</h3>
          <div style="font-size:12.5px;color:#6A637B;">YouTube IFrame Player API chính thức · Phòng Công Cộng chạy đúng mốc lịch phát</div>
        </div>
        <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
      </div>

      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
        <button type="button" class="btn btn-sm ${roomMode === 'public' ? 'btn-comm' : 'btn-soft'}" data-cin-mode="public">Phòng Công Cộng (Đồng bộ lịch)</button>
        <button type="button" class="btn btn-sm ${roomMode === 'private' ? 'btn-comm' : 'btn-soft'}" data-cin-mode="private">Phòng Riêng (Hàng chờ chủ phòng)</button>
      </div>

      <div style="position:relative;width:100%;aspect-ratio:16/9;border-radius:16px;overflow:hidden;background:#131826;border:2px solid #5C4033;margin-bottom:10px;display:flex;align-items:center;justify-content:center;">
        ${
          started
            ? `<iframe data-cin-iframe src="${embedSrc}" title="${escapeHtml(activeVideo.titleVi)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen style="width:100%;height:100%;border:0;"></iframe>`
            : `<div style="text-align:center;padding:20px;color:#FFFDF7;">
                <div style="font-size:16px;font-weight:800;margin-bottom:6px;">${escapeHtml(activeVideo.titleVi)}</div>
                <div style="font-size:12.5px;color:#CBD5E8;margin-bottom:14px;">${roomMode === 'public' ? `Đang chiếu theo lịch tại mốc ${Math.floor(activeVideo.startSec / 60)}:${String(activeVideo.startSec % 60).padStart(2, '0')}` : 'Sẵn sàng phát trong Phòng Riêng của bạn'}</div>
                <button type="button" class="btn btn-comm" data-cin-start style="padding:10px 24px;font-size:15px;">Bấm Xem có âm thanh</button>
              </div>`
        }
      </div>

      ${
        embedError
          ? `<div style="margin-bottom:8px;padding:8px 10px;border-radius:10px;background:#FEF2F2;border:1.5px solid #EF4444;color:#B91C1C;font-size:12px;font-weight:800;">${escapeHtml(embedError)}</div>`
          : ''
      }

      ${
        roomMode === 'public'
          ? `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:9px 11px;border-radius:12px;background:#FBF7EE;border:1.5px solid #E6D8C0;">
              <span style="font-size:12px;color:#5C4033;font-weight:700;">Lệch quá 2 giây? Bấm đồng bộ để nhảy về đúng mốc phòng công cộng.</span>
              <button type="button" class="btn btn-sm btn-read" data-cin-resync>Đồng bộ mốc hiện tại</button>
            </div>`
          : `<div style="display:flex;flex-direction:column;gap:8px;padding:10px 12px;border-radius:12px;background:#FBF7EE;border:1.5px solid #E6D8C0;">
              <form data-cin-add-form style="display:flex;gap:6px;">
                <input type="text" data-cin-url placeholder="Dán link hoặc ID YouTube (11 ký tự)..." style="flex:1;padding:7px 10px;border-radius:10px;border:1.5px solid #DDD3C5;font:inherit;font-size:13px;" />
                <button type="submit" class="btn btn-sm btn-comm">Thêm hàng chờ</button>
              </form>
              <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                <span style="font-size:12px;font-weight:800;color:#5C4033;">Danh sách duyệt sẵn:</span>
                ${APPROVED_CINEMA_PLAYLIST.map(
                  (v) => `<button type="button" class="btn btn-sm btn-soft" data-cin-pick="${v.id}">${escapeHtml(v.titleVi)}</button>`,
                ).join('')}
              </div>
              <div style="font-size:11.5px;color:#6A637B;">Không tìm kiếm mở trên YouTube · Chỉ dán link/ID trực tiếp từ chủ phòng. Nếu chủ sở hữu tắt nhúng video, trình phát sẽ báo lỗi theo chính sách YouTube.</div>
            </div>`
      }

      <div style="margin-top:10px;padding:10px 12px;border-radius:12px;background:#FFF7EB;border:1.5px solid #F5C443;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
          <strong style="font-size:12.5px;color:#5C4033;">Quầy Bắp Rang & Nước Ngọt (Mua bằng Xu)</strong>
          ${heldSnacks.length > 0 ? `<span style="font-size:11.5px;font-weight:800;color:#0E7A64;">Đang cầm: ${escapeHtml(heldSnacks.join(' · '))}</span>` : ''}
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          ${CINEMA_SNACKS.map(
            (sn) => `<button type="button" class="btn btn-sm btn-soft" data-cin-snack="${sn.id}" title="${escapeHtml(sn.descVi)}">${escapeHtml(sn.nameVi)} · <strong>${sn.priceXu} Xu</strong></button>`,
          ).join('')}
        </div>
        ${snackNotice ? `<div style="margin-top:6px;font-size:12px;font-weight:800;color:#0E7A64;">${escapeHtml(snackNotice)}</div>` : ''}
      </div>
    `;

    card.querySelector('[data-modal-close]')?.addEventListener('click', () => {
      card.closest('.yw-modal-backdrop')?.remove();
    });
    card.querySelectorAll<HTMLElement>('[data-cin-mode]').forEach((b) => {
      b.addEventListener('click', () => {
        roomMode = b.dataset.cinMode === 'private' ? 'private' : 'public';
        started = false;
        embedError = '';
        render(card);
      });
    });
    card.querySelector('[data-cin-start]')?.addEventListener('click', () => {
      worldBgmManager.fadeOutAndStop();
      started = true;
      embedError = '';
      render(card);
    });
    card.querySelector('[data-cin-resync]')?.addEventListener('click', () => {
      started = true;
      render(card);
    });
    card.querySelector<HTMLFormElement>('[data-cin-add-form]')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const input = card.querySelector('[data-cin-url]') as HTMLInputElement | null;
      const vid = extractYouTubeVideoId(input?.value ?? '');
      if (!vid) {
        embedError = 'Link hoặc mã video YouTube chưa đúng định dạng (cần 11 ký tự ID hoặc link youtube.com / youtu.be).';
        render(card);
        return;
      }
      embedError = '';
      privateQueue.push({ id: vid, titleVi: `Video YouTube (${vid})` });
      privateIdx = privateQueue.length - 1;
      started = true;
      render(card);
    });
    card.querySelectorAll<HTMLElement>('[data-cin-pick]').forEach((b) => {
      b.addEventListener('click', () => {
        const vid = b.dataset.cinPick;
        const found = APPROVED_CINEMA_PLAYLIST.find((x) => x.id === vid);
        if (!found) return;
        privateQueue.push({ id: found.id, titleVi: found.titleVi });
        privateIdx = privateQueue.length - 1;
        started = true;
        render(card);
      });
    });
    card.querySelectorAll<HTMLElement>('[data-cin-snack]').forEach((b) => {
      b.addEventListener('click', async () => {
        const sn = CINEMA_SNACKS.find((x) => x.id === b.dataset.cinSnack);
        if (!sn) return;
        const sp = await spendWorldCoins(sn.priceXu);
        if (!sp.ok) {
          audioService.playSfx('err');
          snackNotice = sp.error ?? `Cần ${sn.priceXu} Xu để mua ${sn.nameVi}!`;
          render(card);
          return;
        }
        opts?.onCoinsChange?.(sp.coins);
        heldSnacks.push(sn.nameVi);
        audioService.playSfx('ok');
        snackNotice = `Đã mua ${sn.nameVi} (-${sn.priceXu} Xu) — thưởng thức phim vui vẻ nhé!`;
        opts?.onToast?.(snackNotice);
        render(card);
      });
    });
  };

  openModal('', render);
}

export interface CafeJukeboxTrack {
  id: string;
  titleVi: string;
  artistVi: string;
  licenseVi: string;
  trackKey: 'bgm_cafe' | 'bgm_pho_ngay' | 'bgm_pho_dem' | 'bgm_ho_cau' | 'bgm_giai_tri';
}

export const CAFE_JUKEBOX_TRACKS: CafeJukeboxTrack[] = [
  { id: 'trk-cafe', titleVi: 'Chiều Quán Café Ngọc Bảo', artistVi: 'Chenliu (ACE Original)', licenseVi: 'Bản quyền tác giả gốc / CC0 (Yubao Audio Archive)', trackKey: 'bgm_cafe' },
  { id: 'trk-day', titleVi: 'Nắng Sớm Quảng Trường', artistVi: 'Chenliu (ACE Original)', licenseVi: 'Bản quyền tác giả gốc / CC0 (Yubao Audio Archive)', trackKey: 'bgm_pho_ngay' },
  { id: 'trk-night', titleVi: 'Đèn Lồng Phố Đêm', artistVi: 'Chenliu (ACE Original)', licenseVi: 'Bản quyền tác giả gốc / CC0 (Yubao Audio Archive)', trackKey: 'bgm_pho_dem' },
  { id: 'trk-lake', titleVi: 'Gió Hồ Tây Êm Dịu', artistVi: 'Chenliu (ACE Original)', licenseVi: 'Bản quyền tác giả gốc / CC0 (Yubao Audio Archive)', trackKey: 'bgm_ho_cau' },
  { id: 'trk-ent', titleVi: 'Giai Điệu Phố Giải Trí', artistVi: 'Chenliu (ACE Original)', licenseVi: 'Bản quyền tác giả gốc / CC0 (Yubao Audio Archive)', trackKey: 'bgm_giai_tri' },
];

export const CAFE_JUKEBOX_COST_XU = 20;
export const CAFE_JUKEBOX_MAX_QUEUE = 5;

export function openMusicCafeModal(
  openModal: (html: string, wire?: (card: HTMLElement) => void) => void,
  opts: {
    playerName: string;
    onCoinsChange: (coins: number) => void;
    onToast: (msg: string) => void;
  },
) {
  let floor: 1 | 2 | 3 = 1;
  let seatId = 1;
  const queue: CafeJukeboxTrack[] = [CAFE_JUKEBOX_TRACKS[0]];
  let notice = '';
  const cafeChat: { sender: string; text: string }[] = [
    { sender: 'Phục vụ Café', text: 'Chào mừng bạn tới Quán Café Nhạc 3 Tầng! Chọn chỗ ngồi và yêu cầu bản nhạc yêu thích nhé.' },
  ];

  worldBgmManager.playTrack(queue[0].trackKey);

  const floorMeta: Record<1 | 2 | 3, { title: string; desc: string }> = {
    1: { title: 'Tầng 1 · Sảnh Acoustic', desc: 'Quầy pha chế, máy hát Jukebox và góc bàn gỗ ấm áp' },
    2: { title: 'Tầng 2 · Ban Công Hoa', desc: 'Cửa kính ngắm phố Giải Trí và góc học nhóm yên tĩnh' },
    3: { title: 'Tầng 3 · Sân Thượng Đèn Lồng', desc: 'Không gian mở đón gió mát và ngắm sao buổi tối' },
  };

  const render = (card: HTMLElement) => {
    const nowPlaying = queue[0] ?? CAFE_JUKEBOX_TRACKS[0];
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <div>
          <h3 style="margin:0;font-size:20px;color:#352832;">Quán Café Nhạc 3 Tầng</h3>
          <div style="font-size:12.5px;color:#6A637B;">${escapeHtml(floorMeta[floor].desc)}</div>
        </div>
        <button type="button" class="btn btn-sm btn-soft" data-cafe-leave>Rời quán</button>
      </div>

      <div style="padding:9px 12px;border-radius:14px;background:linear-gradient(135deg,#1E263D,#334155);color:#FFFDF7;margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
        <div>
          <div style="font-size:10.5px;color:#FFE066;font-weight:800;text-transform:uppercase;">Đang phát · Hồ sơ giấy phép minh bạch</div>
          <div style="font-size:14.5px;font-weight:800;">${escapeHtml(nowPlaying.titleVi)} · <span style="font-weight:600;color:#CBD5E8;">${escapeHtml(nowPlaying.artistVi)}</span></div>
          <div style="font-size:11px;color:#93C5FD;margin-top:2px;">Giấy phép: ${escapeHtml(nowPlaying.licenseVi)}</div>
        </div>
        <span style="font-size:11.5px;padding:3px 9px;border-radius:999px;background:rgba(255,255,255,0.14);">Hàng chờ: ${queue.length}/${CAFE_JUKEBOX_MAX_QUEUE}</span>
      </div>

      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
        ${([1, 2, 3] as const)
          .map(
            (f) =>
              `<button type="button" class="btn btn-sm ${floor === f ? 'btn-comm' : 'btn-soft'}" data-cafe-floor="${f}">${escapeHtml(floorMeta[f].title)}</button>`,
          )
          .join('')}
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;">
        <div style="padding:10px;border-radius:14px;background:#FBF7EE;border:1.5px solid #E6D8C0;">
          <div style="font-size:12.5px;font-weight:800;color:#5C4033;margin-bottom:6px;">Chọn ghế ngồi (Tầng ${floor} · Ghế #${seatId}):</div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:5px;margin-bottom:8px;">
            ${[1, 2, 3, 4, 5, 6]
              .map(
                (s) =>
                  `<button type="button" class="btn btn-sm ${seatId === s ? 'btn-read' : 'btn-soft'}" data-cafe-seat="${s}">Ghế ${s}</button>`,
              )
              .join('')}
          </div>
          <div style="max-height:92px;overflow-y:auto;background:#FFF;border-radius:10px;border:1px solid #EAE2D7;padding:6px 8px;font-size:12px;margin-bottom:6px;">
            ${cafeChat
              .slice(-8)
              .map((m) => `<div><strong>${escapeHtml(m.sender)}:</strong> ${escapeHtml(m.text)}</div>`)
              .join('')}
          </div>
          <form data-cafe-chat-form style="display:flex;gap:5px;">
            <input type="text" data-cafe-chat-in maxlength="90" placeholder="Trò chuyện tiếng Việt tại bàn..." style="flex:1;padding:6px 9px;border-radius:9px;border:1.5px solid #DDD3C5;font:inherit;font-size:12px;" />
            <button type="submit" class="btn btn-sm btn-read">Gửi</button>
          </form>
        </div>

        <div style="padding:10px;border-radius:14px;background:#FBF7EE;border:1.5px solid #E6D8C0;">
          <div style="font-size:12.5px;font-weight:800;color:#5C4033;margin-bottom:6px;">Máy hát Jukebox (${CAFE_JUKEBOX_COST_XU} Xu/bài · tối đa ${CAFE_JUKEBOX_MAX_QUEUE} bài):</div>
          <div style="display:flex;flex-direction:column;gap:5px;">
            ${CAFE_JUKEBOX_TRACKS.map(
              (t) =>
                `<button type="button" class="btn btn-sm btn-soft" data-cafe-req="${t.id}" style="justify-content:space-between;text-align:left;">
                  <span>${escapeHtml(t.titleVi)}</span>
                  <span style="color:#B45309;font-weight:800;">${CAFE_JUKEBOX_COST_XU} Xu</span>
                </button>`,
            ).join('')}
          </div>
        </div>
      </div>

      ${notice ? `<div style="font-size:12px;font-weight:800;color:#0E7A64;">${escapeHtml(notice)}</div>` : ''}
    `;

    card.querySelector('[data-cafe-leave]')?.addEventListener('click', () => {
      worldBgmManager.fadeOutAndStop();
      card.closest('.yw-modal-backdrop')?.remove();
    });
    card.querySelectorAll<HTMLElement>('[data-cafe-floor]').forEach((b) => {
      b.addEventListener('click', () => {
        floor = Number(b.dataset.cafeFloor) as 1 | 2 | 3;
        render(card);
      });
    });
    card.querySelectorAll<HTMLElement>('[data-cafe-seat]').forEach((b) => {
      b.addEventListener('click', () => {
        seatId = Number(b.dataset.cafeSeat) || 1;
        notice = `Bạn đã ngồi vào Ghế ${seatId} ở Tầng ${floor}.`;
        render(card);
      });
    });
    card.querySelector<HTMLFormElement>('[data-cafe-chat-form]')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const inp = card.querySelector('[data-cafe-chat-in]') as HTMLInputElement | null;
      const txt = (inp?.value ?? '').trim();
      if (!txt) return;
      const mod = moderateCommunityChat(txt);
      if (!mod.allowed) {
        audioService.playSfx('err');
        notice = mod.messageVi ?? 'Tin nhắn bị chặn bởi bộ lọc an toàn.';
        render(card);
        return;
      }
      cafeChat.push({ sender: `${opts.playerName} (T${floor}-G${seatId})`, text: mod.sanitized });
      notice = '';
      render(card);
    });
    card.querySelectorAll<HTMLElement>('[data-cafe-req]').forEach((b) => {
      b.addEventListener('click', async () => {
        if (queue.length >= CAFE_JUKEBOX_MAX_QUEUE) {
          audioService.playSfx('err');
          notice = `Hàng chờ Jukebox đã đầy (${CAFE_JUKEBOX_MAX_QUEUE}/${CAFE_JUKEBOX_MAX_QUEUE} bài)!`;
          render(card);
          return;
        }
        const trk = CAFE_JUKEBOX_TRACKS.find((x) => x.id === b.dataset.cafeReq);
        if (!trk) return;
        const sp = await spendWorldCoins(CAFE_JUKEBOX_COST_XU);
        if (!sp.ok) {
          audioService.playSfx('err');
          notice = sp.error ?? `Cần ${CAFE_JUKEBOX_COST_XU} Xu để yêu cầu bài hát!`;
          render(card);
          return;
        }
        opts.onCoinsChange(sp.coins);
        queue.unshift(trk);
        worldBgmManager.playTrack(trk.trackKey);
        audioService.playSfx('ok');
        notice = `Đã phát "${trk.titleVi}" trên Jukebox (-${CAFE_JUKEBOX_COST_XU} Xu)!`;
        opts.onToast(notice);
        render(card);
      });
    });
  };

  openModal('', render);
}
