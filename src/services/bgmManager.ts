/**
 * Mục E — Hệ thống Nhạc Nền Game (BGM Manager):
 * - User tự sản xuất 5 bản nhạc nền bằng ACE và đặt vào `public/audio/bgm/`:
 *   - `bgm_pho_ngay.mp3` (Phố ban ngày)
 *   - `bgm_pho_dem.mp3`  (Phố ban đêm / hoàng hôn)
 *   - `bgm_cafe.mp3`     (Quán Café Nhạc 3 tầng)
 *   - `bgm_ho_cau.mp3`   (3 Khu Câu Cá)
 *   - `bgm_giai_tri.mp3` (Khu Giải Trí · Rạp Phim)
 * - Hỗ trợ crossfade ngắn khi chuyển khu, bật/tắt + âm lượng lưu trong Cài đặt.
 * - Thiếu file nào khu đó tạm im lặng sạch sẽ — TUYỆT ĐỐI không tự lấy nhạc ngoài lấp vào.
 */
const BGM_SETTINGS_KEY = 'yubao-world2d-bgm-settings-v1';

export type BgmTrackId =
  | 'bgm_pho_ngay'
  | 'bgm_pho_dem'
  | 'bgm_cafe'
  | 'bgm_ho_cau'
  | 'bgm_giai_tri';

export interface BgmSettings {
  enabled: boolean;
  volume: number; // 0..1
}

export function loadBgmSettings(): BgmSettings {
  try {
    const raw = localStorage.getItem(BGM_SETTINGS_KEY);
    if (!raw) return { enabled: true, volume: 0.45 };
    const parsed = JSON.parse(raw) as Partial<BgmSettings>;
    return {
      enabled: parsed.enabled !== false,
      volume: Math.max(0, Math.min(1, Number(parsed.volume ?? 0.45))),
    };
  } catch {
    return { enabled: true, volume: 0.45 };
  }
}

export function saveBgmSettings(next: BgmSettings): void {
  try {
    localStorage.setItem(BGM_SETTINGS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export function resolveBgmTrackForScene(sceneId: string, night: boolean, fishingOpen = false): BgmTrackId {
  if (fishingOpen) return 'bgm_ho_cau';
  if (sceneId === 'int_music_cafe' || sceneId === 'int_boba') return 'bgm_cafe';
  if (sceneId === 'street_entertainment' || sceneId === 'int_cinema') return 'bgm_giai_tri';
  return night ? 'bgm_pho_dem' : 'bgm_pho_ngay';
}

class WorldBgmManager {
  private settings: BgmSettings = loadBgmSettings();
  private currentTrack: BgmTrackId | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private missingTracks = new Set<BgmTrackId>();
  private fadeTimer: number | null = null;

  public getSettings(): BgmSettings {
    return { ...this.settings };
  }

  public setEnabled(enabled: boolean): void {
    this.settings.enabled = enabled;
    saveBgmSettings(this.settings);
    if (!enabled) {
      this.fadeOutAndStop();
    } else if (this.currentTrack) {
      const t = this.currentTrack;
      this.currentTrack = null;
      this.playTrack(t);
    }
  }

  public setVolume(vol: number): void {
    this.settings.volume = Math.max(0, Math.min(1, vol));
    saveBgmSettings(this.settings);
    if (this.audioEl) {
      this.audioEl.volume = this.settings.enabled ? this.settings.volume : 0;
    }
  }

  public playTrack(track: BgmTrackId): void {
    if (typeof Audio === 'undefined') return;
    if (this.currentTrack === track && this.audioEl && !this.audioEl.paused) return;
    this.currentTrack = track;
    if (!this.settings.enabled || this.missingTracks.has(track)) {
      this.fadeOutAndStop();
      return;
    }

    const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';
    const src = `${base}audio/bgm/${track}.mp3`;
    const prev = this.audioEl;
    const nextEl = new Audio(src);
    nextEl.loop = true;
    nextEl.volume = 0;

    nextEl.addEventListener('error', () => {
      // File chưa được user nạp vào public/audio/bgm/ → đánh dấu tạm im lặng, không spam 404
      this.missingTracks.add(track);
      if (this.audioEl === nextEl) this.audioEl = null;
    });

    this.audioEl = nextEl;
    nextEl
      .play()
      .then(() => {
        this.crossfade(prev, nextEl);
      })
      .catch(() => {
        // Trình duyệt chờ tương tác đầu tiên của user — giữ im lặng sạch
      });
  }

  private crossfade(prev: HTMLAudioElement | null, next: HTMLAudioElement): void {
    if (this.fadeTimer !== null) window.clearInterval(this.fadeTimer);
    const targetVol = this.settings.enabled ? this.settings.volume : 0;
    let step = 0;
    const steps = 12;
    const prevStart = prev?.volume ?? 0;
    this.fadeTimer = window.setInterval(() => {
      step++;
      const t = step / steps;
      next.volume = Math.min(1, targetVol * t);
      if (prev) prev.volume = Math.max(0, prevStart * (1 - t));
      if (step >= steps) {
        if (this.fadeTimer !== null) window.clearInterval(this.fadeTimer);
        this.fadeTimer = null;
        if (prev) {
          prev.pause();
          prev.src = '';
        }
      }
    }, 45);
  }

  public fadeOutAndStop(): void {
    const el = this.audioEl;
    if (!el) return;
    this.audioEl = null;
    if (this.fadeTimer !== null) window.clearInterval(this.fadeTimer);
    const startVol = el.volume;
    let step = 0;
    this.fadeTimer = window.setInterval(() => {
      step++;
      el.volume = Math.max(0, startVol * (1 - step / 8));
      if (step >= 8) {
        if (this.fadeTimer !== null) window.clearInterval(this.fadeTimer);
        this.fadeTimer = null;
        el.pause();
        el.src = '';
      }
    }, 35);
  }
}

export const worldBgmManager = new WorldBgmManager();
