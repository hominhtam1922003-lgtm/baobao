import { describe, expect, it } from 'vitest';
import {
  charPinyins,
  extractHanzi,
  getSpeechRecognitionCtor,
  recognizeOnce,
  RecognizeError,
  scorePronunciation,
  segmentPinyin,
  type SpeechRecognitionCtor,
  type SpeechRecognitionLike,
} from './speechScore';

describe('extractHanzi', () => {
  it('chỉ giữ chữ Hán, bỏ dấu câu và latin', () => {
    expect(extractHanzi('你好，Bao！今天 2026。')).toEqual(['你', '好', '今', '天']);
  });
  it('chuỗi rỗng / không có chữ Hán', () => {
    expect(extractHanzi('')).toEqual([]);
    expect(extractHanzi('hello 123')).toEqual([]);
  });
});

describe('scorePronunciation', () => {
  it('đọc đúng 100%', () => {
    const s = scorePronunciation('我很高兴', '我很高兴');
    expect(s.scorePct).toBe(100);
    expect(s.correctCount).toBe(4);
    expect(s.chars.every((c) => c.status === 'correct')).toBe(true);
    expect(s.extra).toEqual([]);
  });

  it('bỏ qua dấu câu hai phía khi chấm', () => {
    const s = scorePronunciation('我是Bao，我很高兴！', '我是宝我很高兴');
    // Bao/宝 là latin/chữ khác nhau: câu mẫu rút còn 我是，我很高兴 (dấu phẩy bỏ)
    expect(s.targetChars).toEqual(['我', '是', '我', '很', '高', '兴']);
    expect(s.scorePct).toBe(100);
  });

  it('một chữ sai bị đánh wrong kèm chữ nghe được', () => {
    const s = scorePronunciation('你好吗', '你好嘛');
    expect(s.scorePct).toBe(67);
    expect(s.chars[2]).toEqual({ char: '吗', status: 'wrong', heard: '嘛' });
  });

  it('thiếu chữ ở cuối → missing', () => {
    const s = scorePronunciation('早上好', '早上');
    expect(s.scorePct).toBe(67);
    expect(s.chars[2]).toEqual({ char: '好', status: 'missing' });
  });

  it('thiếu chữ ở giữa vẫn căn chỉnh đúng phần sau', () => {
    const s = scorePronunciation('我今天去学校', '我天去学校');
    expect(s.chars.map((c) => c.status)).toEqual([
      'correct',
      'missing',
      'correct',
      'correct',
      'correct',
      'correct',
    ]);
    expect(s.scorePct).toBe(83);
  });

  it('chữ thừa bị gom vào extra, không trừ oan chữ đúng', () => {
    const s = scorePronunciation('谢谢', '谢谢你');
    expect(s.scorePct).toBe(100);
    expect(s.extra).toEqual(['你']);
  });

  it('không nghe được gì → 0 điểm, mọi chữ missing', () => {
    const s = scorePronunciation('你好', '');
    expect(s.scorePct).toBe(0);
    expect(s.chars.every((c) => c.status === 'missing')).toBe(true);
  });

  it('thay cả cụm giữa câu: ghép cặp wrong theo thứ tự', () => {
    const s = scorePronunciation('我想去北京', '我想去上海');
    expect(s.chars.map((c) => c.status)).toEqual(['correct', 'correct', 'correct', 'wrong', 'wrong']);
    expect(s.chars[3].heard).toBe('上');
    expect(s.chars[4].heard).toBe('海');
  });
});

describe('charPinyins', () => {
  it('số âm tiết bằng số chữ → tách từng chữ', () => {
    expect(charPinyins('你好吗', 'nǐ hǎo ma')).toEqual(['nǐ', 'hǎo', 'ma']);
  });
  it('lệch số âm tiết → không đoán, trả undefined từng chữ', () => {
    expect(charPinyins('谢谢你', 'xièxie nǐ')).toEqual([undefined, undefined, undefined]);
  });
});

describe('segmentPinyin', () => {
  const map = new Map([
    ['我', 'wǒ'],
    ['很高兴', 'hěn gāoxìng'],
    ['高兴', 'gāoxìng'],
    ['是', 'shì'],
  ]);
  it('ghép được cả câu theo từ dài nhất', () => {
    expect(segmentPinyin('我是很高兴', map)).toBe('wǒ shì hěn gāoxìng');
  });
  it('có chữ không tra được → undefined', () => {
    expect(segmentPinyin('我是猫', map)).toBeUndefined();
  });
});

// --- Mock SpeechRecognition -------------------------------------------------

class FakeRecognition implements SpeechRecognitionLike {
  lang = '';
  interimResults = false;
  continuous = false;
  maxAlternatives = 1;
  onresult: SpeechRecognitionLike['onresult'] = null;
  onerror: SpeechRecognitionLike['onerror'] = null;
  onend: SpeechRecognitionLike['onend'] = null;
  static behavior: 'ok' | 'error' | 'empty' = 'ok';
  static transcripts: string[] = ['我很高兴'];
  start() {
    queueMicrotask(() => {
      if (FakeRecognition.behavior === 'error') {
        this.onerror?.({ error: 'network' });
        return;
      }
      if (FakeRecognition.behavior === 'empty') {
        this.onend?.();
        return;
      }
      const alts = FakeRecognition.transcripts.map((t) => ({ transcript: t, confidence: 0.9 }));
      const result = Object.assign(alts, { isFinal: true }) as never;
      this.onresult?.({ resultIndex: 0, results: Object.assign([result], { length: 1 }) as never });
    });
  }
  stop() {}
  abort() {}
}

const fakeCtor = FakeRecognition as unknown as SpeechRecognitionCtor;

describe('recognizeOnce (mock)', () => {
  it('không có constructor → not-supported', async () => {
    await expect(recognizeOnce({ ctor: null })).rejects.toMatchObject({ kind: 'not-supported' });
    await expect(recognizeOnce({ ctor: null })).rejects.toBeInstanceOf(RecognizeError);
  });

  it('nhận dạng thành công, trả transcript', async () => {
    FakeRecognition.behavior = 'ok';
    FakeRecognition.transcripts = ['我很高兴'];
    const out = await recognizeOnce({ ctor: fakeCtor, target: '我很高兴' });
    expect(out.transcript).toBe('我很高兴');
  });

  it('chọn phương án thay thế khớp câu mẫu nhất', async () => {
    FakeRecognition.behavior = 'ok';
    FakeRecognition.transcripts = ['我很高心', '我很高兴', '我很开心'];
    const out = await recognizeOnce({ ctor: fakeCtor, target: '我很高兴' });
    expect(out.transcript).toBe('我很高兴');
    expect(out.alternatives).toHaveLength(3);
  });

  it('lỗi mạng → kind network', async () => {
    FakeRecognition.behavior = 'error';
    await expect(recognizeOnce({ ctor: fakeCtor })).rejects.toMatchObject({ kind: 'network' });
  });

  it('kết thúc không có kết quả → no-speech', async () => {
    FakeRecognition.behavior = 'empty';
    await expect(recognizeOnce({ ctor: fakeCtor })).rejects.toMatchObject({ kind: 'no-speech' });
  });
});

describe('getSpeechRecognitionCtor', () => {
  it('không có window API → null', () => {
    expect(getSpeechRecognitionCtor({})).toBeNull();
    expect(getSpeechRecognitionCtor(undefined)).toBeNull();
  });
  it('có webkitSpeechRecognition → lấy được', () => {
    const ctor = getSpeechRecognitionCtor({ webkitSpeechRecognition: FakeRecognition });
    expect(ctor).toBe(FakeRecognition);
  });
});
