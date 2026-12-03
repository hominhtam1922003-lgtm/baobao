/**
 * Âm thanh Câu Cá Hán Tự — tổng hợp 100% bằng WebAudio API (KHÔNG dùng file ngoài).
 * Khớp đúng bảng mục 9 của SPEC-CAU-CA-YUBAO.md:
 * - 8 tiếng kéo dây theo cấp cần (1 Tre → 8 Kỳ Lân)
 * - 5 tiếng nền chung: quăng "tõm", phao nhấp, giật trúng "bốp" + văng nước,
 *   dây căng "rin rít" vùng đỏ, đứt dây "phựt" + âm lên bờ / Cá Khủng / Thần Thoại.
 */

export interface FishingAudioLike {
  playCastSplash(): void;
  playBobberNibble(): void;
  playHookSnap(): void;
  playReelByRodTier(rodTier: number): void;
  playLineTension(): void;
  playLineBreak(): void;
  playCatchFanfare(rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'super_rare' | 'mythic', isGiant?: boolean): void;
}

class FishingAudioSynth implements FishingAudioLike {
  private ctx: AudioContext | null = null;
  private enabled = true;

  setEnabled(on: boolean): void {
    this.enabled = on;
  }

  private getCtx(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!this.ctx) {
      try {
        this.ctx = new Ctor();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private makeNoiseBurst(
    ctx: AudioContext,
    startTime: number,
    durationSec: number,
    filterType: BiquadFilterType,
    freqHz: number,
    q: number,
    gainPeak: number,
  ): void {
    const sampleRate = ctx.sampleRate || 44100;
    const length = Math.max(1, Math.floor(sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freqHz, startTime);
    filter.Q.setValueAtTime(q, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(gainPeak, startTime + Math.min(0.015, durationSec * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
    src.stop(startTime + durationSec + 0.01);
  }

  private tone(
    ctx: AudioContext,
    type: OscillatorType,
    freqStart: number,
    freqEnd: number,
    startTime: number,
    durationSec: number,
    gainPeak: number,
  ): void {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freqStart), startTime);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), startTime + durationSec);
    }
    g.gain.setValueAtTime(0.001, startTime);
    g.gain.linearRampToValueAtTime(gainPeak, startTime + Math.min(0.012, durationSec * 0.2));
    g.gain.exponentialRampToValueAtTime(0.001, startTime + durationSec);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + durationSec + 0.02);
  }

  /** Tiếng nền chung 1: nước "tõm" khi quăng phao */
  playCastSplash(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.tone(ctx, 'sine', 380, 120, t, 0.14, 0.14);
    this.tone(ctx, 'sine', 160, 420, t + 0.06, 0.11, 0.08);
    this.makeNoiseBurst(ctx, t + 0.03, 0.16, 'bandpass', 950, 1.4, 0.09);
  }

  /** Tiếng nền chung 2: phao nhấp nhẹ khi cá rỉa */
  playBobberNibble(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.tone(ctx, 'sine', 520, 320, t, 0.06, 0.07);
    this.tone(ctx, 'sine', 460, 610, t + 0.04, 0.05, 0.05);
  }

  /** Tiếng nền chung 3: "bốp" + văng nước mạnh khi giật trúng */
  playHookSnap(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.tone(ctx, 'triangle', 220, 740, t, 0.09, 0.18);
    this.makeNoiseBurst(ctx, t + 0.01, 0.24, 'bandpass', 1400, 0.9, 0.16);
    this.tone(ctx, 'sine', 640, 960, t + 0.05, 0.12, 0.1);
  }

  /** Tiếng nền chung 4: dây căng "rin rít" khi trượt / vào vùng đỏ */
  playLineTension(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.tone(ctx, 'sawtooth', 780, 1140, t, 0.14, 0.075);
    this.tone(ctx, 'sawtooth', 1020, 860, t + 0.09, 0.12, 0.06);
  }

  /** Tiếng nền chung 5: vỡ dây "phựt" khi đứt dây */
  playLineBreak(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.makeNoiseBurst(ctx, t, 0.09, 'highpass', 2200, 1.2, 0.22);
    this.tone(ctx, 'sawtooth', 920, 110, t, 0.18, 0.15);
  }

  /**
   * 8 tiếng kéo dây riêng biệt cho 8 cấp cần (SPEC mục 9):
   * 1 Tre: Kẽo kẹt gỗ + "tách" thô
   * 2 Gỗ: Kẽo kẹt mượt hơn + click đều
   * 3 Carbon: Click giòn, quay đều
   * 4 Biển: Tiếng guồng lớn "vù vù"
   * 5 Thủy Tinh: Click trong + vang nhẹ
   * 6 Titan: Quay kim loại mượt, trầm chắc
   * 7 Vân Rồng: Trầm vang + điểm xuyết chuông gió
   * 8 Kỳ Lân: Guồng pha lê + chuông ngân
   */
  playReelByRodTier(rodTier: number): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const tier = Math.max(1, Math.min(8, Math.round(rodTier)));
    const t = ctx.currentTime;

    switch (tier) {
      case 1: // Cần Tre — kẽo kẹt gỗ + tách thô
        this.tone(ctx, 'sawtooth', 190, 145, t, 0.1, 0.06);
        this.makeNoiseBurst(ctx, t + 0.05, 0.04, 'bandpass', 1200, 3.0, 0.11);
        break;
      case 2: // Cần Gỗ — kẽo kẹt mượt hơn + click đều
        this.tone(ctx, 'triangle', 240, 210, t, 0.09, 0.08);
        for (let i = 0; i < 3; i++) {
          this.tone(ctx, 'square', 680, 520, t + i * 0.038, 0.018, 0.045);
        }
        break;
      case 3: // Cần Carbon — click giòn, quay đều
        for (let i = 0; i < 4; i++) {
          this.tone(ctx, 'triangle', 1280 + i * 60, 960, t + i * 0.03, 0.022, 0.065);
        }
        break;
      case 4: // Cần Biển — guồng lớn "vù vù"
        this.makeNoiseBurst(ctx, t, 0.2, 'bandpass', 520, 1.8, 0.12);
        this.tone(ctx, 'sawtooth', 140, 260, t, 0.18, 0.075);
        break;
      case 5: // Cần Sợi Thủy Tinh — click trong + vang nhẹ
        for (let i = 0; i < 3; i++) {
          this.tone(ctx, 'sine', 1560 + i * 180, 1420 + i * 180, t + i * 0.032, 0.09, 0.07);
        }
        break;
      case 6: // Cần Titan — quay kim loại mượt, trầm chắc
        this.tone(ctx, 'triangle', 180, 240, t, 0.16, 0.11);
        for (let i = 0; i < 4; i++) {
          this.tone(ctx, 'sine', 920 + i * 90, 780, t + i * 0.028, 0.05, 0.06);
        }
        break;
      case 7: // Cần Vân Rồng — trầm vang + chuông gió ngũ cung
        this.tone(ctx, 'triangle', 146.83, 196, t, 0.22, 0.12);
        for (const [idx, freq] of [1046.5, 1318.5, 1567.98].entries()) {
          this.tone(ctx, 'sine', freq, freq * 1.01, t + 0.03 + idx * 0.04, 0.22, 0.065);
        }
        break;
      case 8: // Cần Kỳ Lân — guồng pha lê + chuông ngân
      default:
        this.tone(ctx, 'sine', 261.63, 392, t, 0.24, 0.1);
        for (const [idx, freq] of [1318.5, 1760, 2093, 2637].entries()) {
          this.tone(ctx, 'sine', freq, freq, t + idx * 0.035, 0.28, 0.075);
        }
        break;
    }
  }

  /** Nhạc hiệu cá lên bờ (phân cấp Thường → Thần Thoại 鲲) */
  playCatchFanfare(
    rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'super_rare' | 'mythic',
    isGiant = false,
  ): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const notes =
      rarity === 'mythic'
        ? [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093]
        : rarity === 'super_rare'
          ? [523.25, 659.25, 783.99, 1046.5, 1318.51]
          : rarity === 'epic' || rarity === 'rare' || isGiant
            ? [523.25, 659.25, 783.99, 1046.5]
            : [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      this.tone(ctx, rarity === 'mythic' ? 'sine' : 'triangle', freq, freq, t + i * 0.065, 0.24, 0.11);
    });
  }
}

export const fishingAudio = new FishingAudioSynth();
