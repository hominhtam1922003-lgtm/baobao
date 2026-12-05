export interface ShadowRecorder {
  supported: boolean;
  start: () => Promise<boolean>;
  stop: () => Promise<string | null>;
}

const MIME_CANDIDATES = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
const MAX_RECORD_SECONDS = 30;

let sharedAudioCtx: AudioContext | null = null;
let activeBufferSource: AudioBufferSourceNode | null = null;
let activeHtmlAudio: HTMLAudioElement | null = null;
const recordedBufferCache = new Map<string, AudioBuffer>();

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new Ctor();
  }
  return sharedAudioCtx;
}

function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }
  return MIME_CANDIDATES.find((m) => {
    try {
      return MediaRecorder.isTypeSupported(m);
    } catch {
      return false;
    }
  });
}

/** Đóng gói mảng mẫu Float32 mono thành file chuẩn RIFF/WAVE 16-bit PCM — phát được trên 100% thiết bị (iOS/iPadOS/Android/PC). */
export function encodeMonoWavBlob(samples: Float32Array, sampleRate: number): Blob {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

function mergeFloat32Chunks(chunks: Float32Array[]): Float32Array {
  let total = 0;
  for (const c of chunks) total += c.length;
  const out = new Float32Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

export function revokeRecordedAudio(url: string | null | undefined): void {
  if (!url) return;
  recordedBufferCache.delete(url);
  try {
    URL.revokeObjectURL(url);
  } catch {
    // ignore
  }
}

export function stopRecordedPlayback(): void {
  if (activeBufferSource) {
    try {
      activeBufferSource.stop();
      activeBufferSource.disconnect();
    } catch {
      // ignore
    }
    activeBufferSource = null;
  }
  if (activeHtmlAudio) {
    try {
      activeHtmlAudio.pause();
    } catch {
      // ignore
    }
    activeHtmlAudio = null;
  }
}

/**
 * Phát lại bản thu an toàn tuyệt đối trên iPadOS/iOS Safari, Chrome iOS, Android & Desktop:
 * 1) Ưu tiên Web Audio API (AudioBuffer đã lưu sẵn hoặc decodeAudioData) — vượt qua mọi lỗi blob MP4 của WebKit.
 * 2) Dự phòng bằng phần tử <audio playsinline> sạch (KHÔNG gán currentTime = 0 trước khi nạp metadata).
 */
export async function playRecordedAudio(url: string): Promise<boolean> {
  if (!url) return false;
  stopRecordedPlayback();

  const ctx = getAudioContext();
  if (ctx) {
    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      let audioBuf = recordedBufferCache.get(url);
      if (!audioBuf) {
        const res = await fetch(url);
        const arr = await res.arrayBuffer();
        if (arr.byteLength > 0) {
          audioBuf = await ctx.decodeAudioData(arr.slice(0));
          recordedBufferCache.set(url, audioBuf);
        }
      }
      if (audioBuf && audioBuf.length > 0) {
        const src = ctx.createBufferSource();
        src.buffer = audioBuf;
        src.connect(ctx.destination);
        activeBufferSource = src;
        src.onended = () => {
          if (activeBufferSource === src) activeBufferSource = null;
        };
        src.start(0);
        return true;
      }
    } catch {
      // Rơi xuống HTMLAudioElement bên dưới
    }
  }

  try {
    const el = new Audio();
    el.setAttribute('playsinline', '');
    el.preload = 'auto';
    el.src = url;
    activeHtmlAudio = el;
    el.load();
    await el.play();
    return true;
  } catch {
    return false;
  }
}

export function createShadowRecorder(): ShadowRecorder {
  const hasGetUserMedia =
    typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);
  const supported =
    hasGetUserMedia &&
    (typeof window !== 'undefined' &&
      (Boolean(window.AudioContext) ||
        Boolean((window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext) ||
        typeof MediaRecorder !== 'undefined'));

  let stream: MediaStream | null = null;

  // Chế độ chính: Web Audio PCM WAV (100% tương thích iOS/iPadOS)
  let pcmSource: MediaStreamAudioSourceNode | null = null;
  let pcmProcessor: ScriptProcessorNode | null = null;
  let pcmMuteGain: GainNode | null = null;
  let pcmChunks: Float32Array[] = [];
  let pcmSampleRate = 44100;
  let pcmTotalSamples = 0;
  let usingPcm = false;

  // Dự phòng: MediaRecorder (có timeslice 250ms)
  let recorder: MediaRecorder | null = null;
  let mrChunks: BlobPart[] = [];
  let chosenMime: string | undefined;

  const cleanupStream = () => {
    if (pcmProcessor) {
      try {
        pcmProcessor.onaudioprocess = null;
        pcmProcessor.disconnect();
      } catch {
        // ignore
      }
      pcmProcessor = null;
    }
    if (pcmSource) {
      try {
        pcmSource.disconnect();
      } catch {
        // ignore
      }
      pcmSource = null;
    }
    if (pcmMuteGain) {
      try {
        pcmMuteGain.disconnect();
      } catch {
        // ignore
      }
      pcmMuteGain = null;
    }
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      stream = null;
    }
  };

  return {
    supported,
    async start() {
      if (!supported) return false;
      stopRecordedPlayback();
      cleanupStream();
      recorder = null;
      usingPcm = false;

      // Mở khóa AudioContext ngay trong cử chỉ chạm đầu tiên (bắt buộc trên iOS/iPadOS)
      const ctx = getAudioContext();
      if (ctx && ctx.state === 'suspended') {
        try {
          await ctx.resume();
        } catch {
          // ignore
        }
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      } catch {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch {
          return false;
        }
      }

      // Ưu tiên thu PCM WAV trực tiếp qua Web Audio API (khắc phục dứt điểm lỗi phát lại trên iPad/iPhone)
      if (ctx && typeof ctx.createScriptProcessor === 'function') {
        try {
          pcmChunks = [];
          pcmTotalSamples = 0;
          pcmSampleRate = ctx.sampleRate || 44100;
          const maxSamples = pcmSampleRate * MAX_RECORD_SECONDS;
          pcmSource = ctx.createMediaStreamSource(stream);
          pcmProcessor = ctx.createScriptProcessor(4096, 1, 1);
          pcmMuteGain = ctx.createGain();
          pcmMuteGain.gain.value = 0;
          pcmProcessor.onaudioprocess = (ev) => {
            if (pcmTotalSamples >= maxSamples) return;
            const input = ev.inputBuffer.getChannelData(0);
            if (!input || input.length === 0) return;
            const copy = new Float32Array(input.length);
            copy.set(input);
            pcmChunks.push(copy);
            pcmTotalSamples += copy.length;
          };
          pcmSource.connect(pcmProcessor);
          pcmProcessor.connect(pcmMuteGain);
          pcmMuteGain.connect(ctx.destination);
          usingPcm = true;
          return true;
        } catch {
          cleanupStream();
          // Rơi xuống MediaRecorder nếu tạo ScriptProcessor lỗi
          try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          } catch {
            return false;
          }
        }
      }

      // Dự phòng: MediaRecorder với timeslice 250ms chống rỗng chunk
      if (typeof MediaRecorder === 'undefined' || !stream) {
        cleanupStream();
        return false;
      }
      try {
        mrChunks = [];
        chosenMime = pickMimeType();
        try {
          recorder = chosenMime ? new MediaRecorder(stream, { mimeType: chosenMime }) : new MediaRecorder(stream);
        } catch {
          recorder = new MediaRecorder(stream);
        }
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) mrChunks.push(ev.data);
        };
        recorder.start(250);
        return true;
      } catch {
        cleanupStream();
        recorder = null;
        return false;
      }
    },
    stop() {
      return new Promise((resolve) => {
        if (usingPcm) {
          usingPcm = false;
          const merged = mergeFloat32Chunks(pcmChunks);
          const sr = pcmSampleRate;
          pcmChunks = [];
          cleanupStream();
          if (merged.length < 256) {
            resolve(null);
            return;
          }
          const wavBlob = encodeMonoWavBlob(merged, sr);
          const url = URL.createObjectURL(wavBlob);
          // Lưu sẵn AudioBuffer để phát lại tức thì không cần giải mã lại
          const ctx = getAudioContext();
          if (ctx) {
            try {
              const ab = ctx.createBuffer(1, merged.length, sr);
              ab.getChannelData(0).set(merged);
              recordedBufferCache.set(url, ab);
            } catch {
              // ignore
            }
          }
          resolve(url);
          return;
        }

        if (!recorder) {
          cleanupStream();
          resolve(null);
          return;
        }
        const rec = recorder;
        rec.onstop = () => {
          const blob = new Blob(mrChunks, { type: rec.mimeType || chosenMime || 'audio/mp4' });
          mrChunks = [];
          recorder = null;
          cleanupStream();
          if (blob.size <= 0) {
            resolve(null);
            return;
          }
          resolve(URL.createObjectURL(blob));
        };
        try {
          if (typeof rec.requestData === 'function' && rec.state === 'recording') {
            rec.requestData();
          }
        } catch {
          // ignore
        }
        try {
          rec.stop();
        } catch {
          recorder = null;
          cleanupStream();
          resolve(null);
        }
      });
    },
  };
}
