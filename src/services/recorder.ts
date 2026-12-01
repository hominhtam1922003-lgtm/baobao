export interface ShadowRecorder {
  supported: boolean;
  start: () => Promise<boolean>;
  stop: () => Promise<string | null>;
}

/**
 * Định dạng thu âm ưu tiên theo khả năng PHÁT LẠI của chính trình duyệt:
 * Safari/iPhone chỉ phát được audio/mp4. Bản cũ không chọn định dạng lúc
 * thu rồi dán nhãn mặc định 'audio/webm' cho dữ liệu MP4 → file thu xong
 * bấm "Nghe lại" không ra tiếng trên iPhone. Nay chọn tường minh định
 * dạng đầu tiên trình duyệt hỗ trợ và dán nhãn blob đúng định dạng đó.
 */
const MIME_CANDIDATES = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];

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

export function createShadowRecorder(): ShadowRecorder {
  const supported =
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined';

  let recorder: MediaRecorder | null = null;
  let stream: MediaStream | null = null;
  let chunks: BlobPart[] = [];
  let chosenMime: string | undefined;

  return {
    supported,
    async start() {
      if (!supported) return false;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        chunks = [];
        chosenMime = pickMimeType();
        try {
          recorder = chosenMime ? new MediaRecorder(stream, { mimeType: chosenMime }) : new MediaRecorder(stream);
        } catch {
          recorder = new MediaRecorder(stream);
        }
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunks.push(ev.data);
        };
        recorder.start();
        return true;
      } catch {
        return false;
      }
    },
    stop() {
      return new Promise((resolve) => {
        if (!recorder) {
          resolve(null);
          return;
        }
        const rec = recorder;
        rec.onstop = () => {
          const blob = new Blob(chunks, { type: rec.mimeType || chosenMime || 'audio/mp4' });
          stream?.getTracks().forEach((t) => t.stop());
          stream = null;
          recorder = null;
          resolve(URL.createObjectURL(blob));
        };
        rec.stop();
      });
    },
  };
}
