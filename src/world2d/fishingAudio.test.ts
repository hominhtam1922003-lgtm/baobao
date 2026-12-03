import { afterEach, describe, expect, it, vi } from 'vitest';
import { fishingAudio } from './fishingAudio';

function makeMockAudioContext() {
  const oscCalls: number[] = [];
  const noiseCalls: number[] = [];
  class MockAudioContext {
    state = 'running';
    currentTime = 0;
    sampleRate = 44100;
    destination = {};
    resume = vi.fn(async () => {});
    createOscillator() {
      oscCalls.push(1);
      return {
        type: 'sine',
        frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
    }
    createGain() {
      return {
        gain: {
          setValueAtTime: vi.fn(),
          linearRampToValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
        connect: vi.fn(),
      };
    }
    createBuffer(_ch: number, len: number) {
      noiseCalls.push(len);
      return { getChannelData: () => new Float32Array(len) };
    }
    createBufferSource() {
      return { buffer: null, connect: vi.fn(), start: vi.fn(), stop: vi.fn() };
    }
    createBiquadFilter() {
      return {
        type: 'bandpass',
        frequency: { setValueAtTime: vi.fn() },
        Q: { setValueAtTime: vi.fn() },
        connect: vi.fn(),
      };
    }
  }
  return { MockAudioContext, oscCalls, noiseCalls };
}

describe('fishingAudio — tổng hợp WebAudio 0 file ngoài (SPEC mục 9)', () => {
  const origWindow = globalThis.window;
  afterEach(() => {
    fishingAudio.setEnabled(true);
    (globalThis as unknown as { window?: unknown }).window = origWindow;
  });

  it('phát đủ 5 tiếng nền chung + 8 profile cần câu (1 Tre → 8 Kỳ Lân) + fanfare không lỗi', () => {
    const { MockAudioContext, oscCalls, noiseCalls } = makeMockAudioContext();
    (globalThis as unknown as { window: unknown }).window = { AudioContext: MockAudioContext };

    fishingAudio.playCastSplash();
    fishingAudio.playBobberNibble();
    fishingAudio.playHookSnap();
    fishingAudio.playLineTension();
    fishingAudio.playLineBreak();
    for (let tier = 1; tier <= 8; tier++) {
      fishingAudio.playReelByRodTier(tier);
    }
    fishingAudio.playCatchFanfare('common');
    fishingAudio.playCatchFanfare('super_rare', true);
    fishingAudio.playCatchFanfare('mythic', true);

    expect(oscCalls.length).toBeGreaterThanOrEqual(25);
    expect(noiseCalls.length).toBeGreaterThanOrEqual(4);
  });

  it('an toàn im lặng khi tắt sfxEnabled hoặc chạy trên môi trường không có AudioContext', () => {
    fishingAudio.setEnabled(false);
    expect(() => fishingAudio.playCastSplash()).not.toThrow();
    expect(() => fishingAudio.playReelByRodTier(8)).not.toThrow();
    fishingAudio.setEnabled(true);
    (globalThis as unknown as { window: unknown }).window = {};
    expect(() => fishingAudio.playHookSnap()).not.toThrow();
  });
});
