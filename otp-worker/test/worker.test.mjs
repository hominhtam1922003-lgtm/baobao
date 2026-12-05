// Test cho OTP Worker — chạy bằng vitest của repo gốc (`npm test` ở thư mục
// gốc) hoặc riêng: `npx vitest run otp-worker/test/worker.test.mjs`.
// Dùng KV giả trong bộ nhớ + fetch giả cho Resend — không gọi mạng thật.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CODE_TTL_SECONDS,
  MAX_ATTEMPTS,
  TURNSTILE_SITEVERIFY_URL,
  buildMail,
  extractTransferCode,
  generateCode,
  handleAdminConfirmOrder,
  handleBillingCreateOrder,
  handleBillingGetWallet,
  handleBillingOrderStatus,
  handleBillingSpendJade,
  handleClaimDailyActivity,
  handleComplianceGetProfile,
  handleComplianceHeartbeat,
  handleComplianceSaveProfile,
  handleFishingBuyGear,
  handleFishingCast,
  handleFishingRepairRod,
  handleFishingResolve,
  handleFishingSell,
  handleFishingState,
  handleHousingBuyFurniture,
  handleHousingBuyHouse,
  handleHousingBuySurface,
  handleHousingSaveLayout,
  handleHousingSellFurniture,
  handleHousingState,
  handleLegalAccept,
  handleLegalStatus,
  handlePassCheckin,
  handlePassClaim,
  handlePassRecordActivity,
  handleSafetyAdminListReports,
  handleSafetyChatStatus,
  handleSafetyChatViolation,
  handleSafetySubmitReport,
  handleSalonGenderChange,
  handlePayOsWebhook,
  handleSePayWebhook,
  handleSendCode,
  handleShopGetReceipts,
  handleShopRedeemGift,
  handleShopValidatePurchase,
  handleSocialCheckinClaim,
  handleSocialCheckinState,
  handleSocialQuestsClaim,
  handleSocialQuestsProgress,
  handleSocialQuestsState,
  handleVerifyCode,
  handleVerifyTurnstile,
  handleVipClaim,
  hashCode,
  isValidEmail,
  normalizeEmail,
  resetFirebaseJwksCacheForTests,
  signPayOsData,
  signShopReceipt,
  signVerifyToken,
  timingSafeEqual,
  verifyFirebaseIdToken,
  verifyShopReceipt,
} from '../src/worker.js';

const SECRET = 'test-secret-dai-va-ngau-nhien-0123456789';

function makeKv() {
  const store = new Map();
  return {
    store,
    async get(k) {
      return store.has(k) ? store.get(k) : null;
    },
    async put(k, v) {
      store.set(k, String(v));
    },
    async delete(k) {
      store.delete(k);
    },
  };
}

function makeEnv(kv) {
  return {
    OTP_KV: kv,
    RESEND_API_KEY: 're_test_key',
    HMAC_SECRET: SECRET,
    MAIL_FROM: 'Yubao <no-reply@yubao.online>',
    ALLOWED_ORIGINS: 'https://yubao.online,http://localhost:5173',
  };
}

function makeReq(body, { ip = '1.2.3.4', origin = 'https://yubao.online' } = {}) {
  return new Request('https://otp.yubao.online/send-code', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip, Origin: origin },
    body: JSON.stringify(body),
  });
}

/** Fetch giả cho Resend: ghi lại thư đã "gửi" để test đọc mã từ nội dung thư. */
function makeResendOk(sent) {
  return vi.fn(async (url, opts) => {
    sent.push({ url, body: JSON.parse(opts.body) });
    return { ok: true, status: 200, json: async () => ({ id: 'mail-1' }), text: async () => '' };
  });
}

function extractCodeFromMail(mail) {
  const m = /(\d{6})/.exec(mail.body.text);
  return m ? m[1] : null;
}

describe('hàm thuần', () => {
  it('normalizeEmail: cắt khoảng trắng + hạ chữ thường', () => {
    expect(normalizeEmail('  AbC@Example.COM ')).toBe('abc@example.com');
  });
  it('isValidEmail bắt định dạng sai', () => {
    expect(isValidEmail('a@b.co')).toBe(true);
    expect(isValidEmail('khong-co-at')).toBe(false);
    expect(isValidEmail('a@b')).toBe(false);
    expect(isValidEmail('')).toBe(false);
  });
  it('generateCode luôn ra đúng 6 chữ số', () => {
    for (let i = 0; i < 50; i++) expect(generateCode()).toMatch(/^\d{6}$/);
  });
  it('hashCode ổn định + khác nhau theo mã/email', async () => {
    const h1 = await hashCode(SECRET, 'a@b.co', '123456');
    const h2 = await hashCode(SECRET, 'a@b.co', '123456');
    const h3 = await hashCode(SECRET, 'a@b.co', '654321');
    const h4 = await hashCode(SECRET, 'khac@b.co', '123456');
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
    expect(h1).not.toBe(h4);
    expect(h1).toMatch(/^[0-9a-f]{64}$/);
  });
  it('timingSafeEqual', () => {
    expect(timingSafeEqual('abc', 'abc')).toBe(true);
    expect(timingSafeEqual('abc', 'abd')).toBe(false);
    expect(timingSafeEqual('abc', 'abcd')).toBe(false);
  });
  it('buildMail: mã nằm trong cả text lẫn html, gửi từ @yubao.online', () => {
    const mail = buildMail('a@b.co', '042069', 'Yubao <no-reply@yubao.online>');
    expect(mail.text).toContain('042069');
    expect(mail.html).toContain('042069');
    expect(mail.from).toContain('@yubao.online');
    expect(mail.subject).toContain('042069');
  });
  it('signVerifyToken: payload chứa email + hạn dùng', async () => {
    const now = 1_700_000_000_000;
    const token = await signVerifyToken(SECRET, 'a@b.co', now);
    const [payload] = token.split('.');
    const decoded = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
    expect(decoded.email).toBe('a@b.co');
    expect(decoded.exp).toBe(Math.floor(now / 1000) + 900);
  });
});

describe('POST /send-code', () => {
  it('gửi thành công: lưu HASH (không lưu mã thô) + thư chứa mã', async () => {
    const kv = makeKv();
    const sent = [];
    const res = await handleSendCode(makeReq({ email: 'A@B.co ' }), makeEnv(kv), 1_000_000, makeResendOk(sent));
    expect(res.status).toBe(200);
    expect(sent).toHaveLength(1);
    const code = extractCodeFromMail(sent[0]);
    expect(code).toMatch(/^\d{6}$/);
    const storedRaw = [...kv.store.values()].join(' ');
    expect(storedRaw).not.toContain(`"${code}"`);
    const record = JSON.parse(await kv.get('code:a%40b.co'));
    expect(record.h).toBe(await hashCode(SECRET, 'a@b.co', code));
    expect(record.att).toBe(0);
    expect(record.exp).toBe(1_000_000 + CODE_TTL_SECONDS * 1000);
  });

  it('email sai định dạng → 400 invalid-email, không gửi thư', async () => {
    const kv = makeKv();
    const sent = [];
    const res = await handleSendCode(makeReq({ email: 'sai' }), makeEnv(kv), 1_000_000, makeResendOk(sent));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('invalid-email');
    expect(sent).toHaveLength(0);
  });

  it('cooldown: gửi lại trong 60 giây → 429 cooldown kèm retryAfter', async () => {
    const kv = makeKv();
    const sent = [];
    const env = makeEnv(kv);
    const fetchOk = makeResendOk(sent);
    await handleSendCode(makeReq({ email: 'a@b.co' }), env, 1_000_000, fetchOk);
    const res2 = await handleSendCode(makeReq({ email: 'a@b.co' }), env, 1_030_000, fetchOk);
    expect(res2.status).toBe(429);
    const body = await res2.json();
    expect(body.error).toBe('cooldown');
    expect(body.retryAfter).toBe(30);
    expect(sent).toHaveLength(1);
    // Sau 61 giây thì gửi lại được.
    const res3 = await handleSendCode(makeReq({ email: 'a@b.co' }), env, 1_061_000, fetchOk);
    expect(res3.status).toBe(200);
    expect(sent).toHaveLength(2);
  });

  it('tối đa 5 mã/ngày/email → lần 6 bị chặn daily-limit', async () => {
    const kv = makeKv();
    const sent = [];
    const env = makeEnv(kv);
    const fetchOk = makeResendOk(sent);
    let now = 1_000_000;
    // Cách nhau 31 phút: qua cửa sổ gửi lại 30 phút để không dính
    // resend-limit (giới hạn đó có test riêng bên dưới).
    for (let i = 0; i < 5; i++) {
      const r = await handleSendCode(makeReq({ email: 'a@b.co' }), env, now, fetchOk);
      expect(r.status).toBe(200);
      now += 31 * 60_000;
    }
    const r6 = await handleSendCode(makeReq({ email: 'a@b.co' }), env, now, fetchOk);
    expect(r6.status).toBe(429);
    expect((await r6.json()).error).toBe('daily-limit');
    expect(sent).toHaveLength(5);
  });

  it('Resend hỏng → 502 và huỷ mã vừa lưu (gửi lại không dính cooldown)', async () => {
    const kv = makeKv();
    const env = makeEnv(kv);
    const fetchFail = vi.fn(async () => ({ ok: false, status: 500, text: async () => 'boom', json: async () => ({}) }));
    const res = await handleSendCode(makeReq({ email: 'a@b.co' }), env, 1_000_000, fetchFail);
    expect(res.status).toBe(502);
    expect(await kv.get('code:a%40b.co')).toBeNull();
    expect(await kv.get('cd:a%40b.co')).toBeNull();
  });

  it('CORS: origin lạ không được cấp Access-Control-Allow-Origin', async () => {
    const kv = makeKv();
    const sent = [];
    const res = await handleSendCode(
      makeReq({ email: 'a@b.co' }, { origin: 'https://evil.example' }),
      makeEnv(kv),
      1_000_000,
      makeResendOk(sent),
    );
    expect(res.headers.get('Access-Control-Allow-Origin')).toBeNull();
    const res2 = await handleSendCode(
      makeReq({ email: 'c@d.co' }, { origin: 'https://yubao.online' }),
      makeEnv(kv),
      1_000_000,
      makeResendOk(sent),
    );
    expect(res2.headers.get('Access-Control-Allow-Origin')).toBe('https://yubao.online');
  });
});

describe('giới hạn GỬI LẠI (resend-limit)', () => {
  it('mã đầu + 3 lần gửi lại được; lần thứ 5 bị khoá resend-limit', async () => {
    const kv = makeKv();
    const sent = [];
    const env = makeEnv(kv);
    const fetchOk = makeResendOk(sent);
    let now = 1_000_000;
    const leftSeq = [];
    for (let i = 0; i < 4; i++) {
      const r = await handleSendCode(makeReq({ email: 'a@b.co' }), env, now, fetchOk);
      expect(r.status).toBe(200);
      leftSeq.push((await r.json()).resendsLeft);
      now += 61_000;
    }
    expect(leftSeq).toEqual([3, 2, 1, 0]);
    const r5 = await handleSendCode(makeReq({ email: 'a@b.co' }), env, now, fetchOk);
    expect(r5.status).toBe(429);
    const b5 = await r5.json();
    expect(b5.error).toBe('resend-limit');
    expect(b5.retryAfterSeconds).toBeGreaterThan(0);
    expect(b5.retryAfterSeconds).toBeLessThanOrEqual(1800);
    expect(sent).toHaveLength(4);
    // Qua cửa sổ 30 phút tính từ mã đầu → gửi lại được, tính là phiên mới.
    const r6 = await handleSendCode(
      makeReq({ email: 'a@b.co' }),
      env,
      1_000_000 + 1801_000,
      fetchOk,
    );
    expect(r6.status).toBe(200);
    expect((await r6.json()).resendsLeft).toBe(3);
  });

  it('gửi lại trong 60 giây vẫn dính cooldown trước', async () => {
    const kv = makeKv();
    const sent = [];
    const env = makeEnv(kv);
    const fetchOk = makeResendOk(sent);
    await handleSendCode(makeReq({ email: 'a@b.co' }), env, 1_000_000, fetchOk);
    const r = await handleSendCode(makeReq({ email: 'a@b.co' }), env, 1_030_000, fetchOk);
    expect(r.status).toBe(429);
    const b = await r.json();
    expect(b.error).toBe('cooldown');
    expect(b.retryAfterSeconds).toBe(30);
  });

  it('nhập đúng mã → bộ đếm gửi lại được xoá, gửi tiếp đủ lượt mới', async () => {
    const kv = makeKv();
    const sent = [];
    const env = makeEnv(kv);
    const fetchOk = makeResendOk(sent);
    let now = 1_000_000;
    for (let i = 0; i < 4; i++) {
      await handleSendCode(makeReq({ email: 'a@b.co' }), env, now, fetchOk);
      now += 61_000;
    }
    // Đang hết lượt gửi lại — nhưng nhập đúng mã mới nhất thì mở khoá.
    const code = extractCodeFromMail(sent[sent.length - 1]);
    const rv = await handleVerifyCode(makeReq({ email: 'a@b.co', code }), env, now);
    expect(rv.status).toBe(200);
    expect(await kv.get('rsnd:a%40b.co')).toBeNull();
    const r = await handleSendCode(makeReq({ email: 'a@b.co' }), env, now + 61_000, fetchOk);
    expect(r.status).toBe(200);
    expect((await r.json()).resendsLeft).toBe(3);
  });
});

describe('POST /verify-code', () => {
  async function setupSentCode() {
    const kv = makeKv();
    const sent = [];
    const env = makeEnv(kv);
    const now = 1_000_000;
    await handleSendCode(makeReq({ email: 'a@b.co' }), env, now, makeResendOk(sent));
    return { kv, env, now, code: extractCodeFromMail(sent[0]) };
  }

  it('đúng mã → 200 + token, mã bị huỷ (dùng lại lần 2 thất bại)', async () => {
    const { kv, env, now, code } = await setupSentCode();
    const res = await handleVerifyCode(makeReq({ email: 'a@b.co', code }), env, now + 5_000);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(typeof body.token).toBe('string');
    expect(body.token.split('.')).toHaveLength(2);
    expect(await kv.get('code:a%40b.co')).toBeNull();
    const res2 = await handleVerifyCode(makeReq({ email: 'a@b.co', code }), env, now + 6_000);
    expect(res2.status).toBe(400);
    expect((await res2.json()).error).toBe('code-expired');
  });

  it('sai mã: trừ số lần thử, sai tới lần 5 thì huỷ mã', async () => {
    const { kv, env, now, code } = await setupSentCode();
    const wrong = code === '000000' ? '111111' : '000000';
    for (let i = 1; i < MAX_ATTEMPTS; i++) {
      const r = await handleVerifyCode(makeReq({ email: 'a@b.co', code: wrong }), env, now + i * 1000);
      const b = await r.json();
      expect(b.error).toBe('wrong-code');
      expect(b.attemptsLeft).toBe(MAX_ATTEMPTS - i);
    }
    const r5 = await handleVerifyCode(makeReq({ email: 'a@b.co', code: wrong }), env, now + 9_000);
    expect((await r5.json()).error).toBe('too-many-attempts');
    expect(await kv.get('code:a%40b.co')).toBeNull();
    // Sau khi huỷ, nhập đúng mã cũ cũng không còn tác dụng.
    const r6 = await handleVerifyCode(makeReq({ email: 'a@b.co', code }), env, now + 10_000);
    expect((await r6.json()).error).toBe('code-expired');
  });

  it('mã hết hạn 10 phút → code-expired', async () => {
    const { env, now, code } = await setupSentCode();
    const res = await handleVerifyCode(
      makeReq({ email: 'a@b.co', code }),
      env,
      now + CODE_TTL_SECONDS * 1000 + 1,
    );
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('code-expired');
  });

  it('chưa từng gửi mã → code-expired; nhập liệu sai → invalid-input', async () => {
    const kv = makeKv();
    const env = makeEnv(kv);
    const r1 = await handleVerifyCode(makeReq({ email: 'a@b.co', code: '123456' }), env, 1_000_000);
    expect((await r1.json()).error).toBe('code-expired');
    const r2 = await handleVerifyCode(makeReq({ email: 'a@b.co', code: '12345' }), env, 1_000_000);
    expect((await r2.json()).error).toBe('invalid-input');
    const r3 = await handleVerifyCode(makeReq({ email: 'sai', code: '123456' }), env, 1_000_000);
    expect((await r3.json()).error).toBe('invalid-input');
  });
});

describe('POST /verify-turnstile', () => {
  function turnstileEnv() {
    return { TURNSTILE_SECRET_KEY: '0x_test_secret_key' };
  }
  function makeSiteverify(result) {
    return vi.fn(async (url, opts) => {
      expect(url).toBe(TURNSTILE_SITEVERIFY_URL);
      const form = opts.body;
      expect(form.get('secret')).toBe('0x_test_secret_key');
      return { ok: true, status: 200, json: async () => result };
    });
  }

  it('token hợp lệ → {ok:true} và gửi đúng secret + remoteip sang siteverify', async () => {
    const fetchOk = makeSiteverify({ success: true });
    const res = await handleVerifyTurnstile(makeReq({ token: 'tok-abc' }), turnstileEnv(), fetchOk);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    const form = fetchOk.mock.calls[0][1].body;
    expect(form.get('response')).toBe('tok-abc');
    expect(form.get('remoteip')).toBe('1.2.3.4');
  });

  it('Cloudflare từ chối → {ok:false, errorCodes} (HTTP vẫn 200)', async () => {
    const fetchNo = makeSiteverify({ success: false, 'error-codes': ['invalid-input-response'] });
    const res = await handleVerifyTurnstile(makeReq({ token: 'tok-xau' }), turnstileEnv(), fetchNo);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(false);
    expect(body.errorCodes).toEqual(['invalid-input-response']);
  });

  it('thiếu token → 400 missing-token, không gọi siteverify', async () => {
    const fetchSpy = vi.fn();
    const res = await handleVerifyTurnstile(makeReq({}), turnstileEnv(), fetchSpy);
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('missing-token');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('chưa đặt TURNSTILE_SECRET_KEY → 500 server-not-configured', async () => {
    const res = await handleVerifyTurnstile(makeReq({ token: 'tok' }), {}, vi.fn());
    expect(res.status).toBe(500);
    expect((await res.json()).error).toBe('server-not-configured');
  });

  it('siteverify sập mạng → 502 siteverify-failed', async () => {
    const fetchDown = vi.fn(async () => {
      throw new Error('network down');
    });
    const res = await handleVerifyTurnstile(makeReq({ token: 'tok' }), turnstileEnv(), fetchDown);
    expect(res.status).toBe(502);
    expect((await res.json()).error).toBe('siteverify-failed');
  });
});

describe('Shop API (/shop/validate-purchase, /shop/redeem-gift, /shop/receipts)', () => {
  const PROJECT_ID = 'baobao-b23ad';
  const KID = 'test-firebase-kid-1';
  let rsaPair;
  let publicJwk;

  function toB64url(bytes) {
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  async function signTestFirebaseJwt(claims, headerOverride = {}) {
    const header = { alg: 'RS256', typ: 'JWT', kid: KID, ...headerOverride };
    const payload = {
      aud: PROJECT_ID,
      iss: `https://securetoken.google.com/${PROJECT_ID}`,
      sub: 'user_123',
      iat: 1_900,
      exp: 5_000,
      auth_time: 1_900,
      ...claims,
    };
    const enc = new TextEncoder();
    const headB64 = toB64url(enc.encode(JSON.stringify(header)));
    const payB64 = toB64url(enc.encode(JSON.stringify(payload)));
    const sigBuf = await crypto.subtle.sign(
      'RSASSA-PKCS1-v1_5',
      rsaPair.privateKey,
      enc.encode(`${headB64}.${payB64}`),
    );
    return `${headB64}.${payB64}.${toB64url(new Uint8Array(sigBuf))}`;
  }

  function makeJwksFetch() {
    return vi.fn(async () => ({
      ok: true,
      status: 200,
      headers: { get: () => 'public, max-age=3600' },
      json: async () => ({ keys: [publicJwk] }),
    }));
  }

  function makeAuthReq(body, token, method = 'POST') {
    const headers = {
      Origin: 'https://yubao.online',
      'CF-Connecting-IP': '1.2.3.4',
    };
    if (method === 'POST') headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;
    return new Request('https://otp.yubao.online/shop', {
      method,
      headers,
      body: method === 'POST' ? JSON.stringify(body) : undefined,
    });
  }

  beforeAll(async () => {
    rsaPair = await crypto.subtle.generateKey(
      {
        name: 'RSASSA-PKCS1-v1_5',
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: 'SHA-256',
      },
      true,
      ['sign', 'verify'],
    );
    publicJwk = { ...(await crypto.subtle.exportKey('jwk', rsaPair.publicKey)), kid: KID, alg: 'RS256', use: 'sig' };
  });

  beforeEach(() => {
    resetFirebaseJwksCacheForTests();
  });

  it('từ chối 401 khi thiếu token, token hết hạn, sai aud hoặc bị sửa payload', async () => {
    const env = makeEnv(makeKv());
    const jwksFetch = makeJwksFetch();

    const noTok = await handleShopValidatePurchase(
      makeAuthReq({ itemId: 'boba-tea', balance: 250 }, null),
      env,
      2_000_000,
      jwksFetch,
    );
    expect(noTok.status).toBe(401);

    const expiredTok = await signTestFirebaseJwt({ sub: 'u1', exp: 1_500 });
    expect(await verifyFirebaseIdToken(expiredTok, env, 2_000_000, jwksFetch)).toBeNull();

    const wrongAudTok = await signTestFirebaseJwt({ sub: 'u1', aud: 'other-project' });
    expect(await verifyFirebaseIdToken(wrongAudTok, env, 2_000_000, jwksFetch)).toBeNull();

    const validTok = await signTestFirebaseJwt({ sub: 'u1' });
    const [h, p, s] = validTok.split('.');
    const tampered = `${h}.${p.slice(0, -2)}AA.${s}`;
    const rTampered = await handleShopRedeemGift(
      makeAuthReq({ code: 'NIHAOBAO' }, tampered),
      env,
      2_000_000,
      jwksFetch,
    );
    expect(rTampered.status).toBe(401);
  });

  it('mua món hợp lệ -> bỏ qua uid & balance tự khai, trừ từ sổ cái Xu KV theo JWT RS256, lưu biên lai KV và chặn mua trùng', async () => {
    const kv = makeKv();
    const env = makeEnv(kv);
    const jwksFetch = makeJwksFetch();
    const tok = await signTestFirebaseJwt({ sub: 'real_uid_123' });

    // Seed số dư Xu thật trong sổ cái server KV (950 Xu)
    await kv.put('w2:billing:wallet:real_uid_123', JSON.stringify({ xuCoins: 950, jadePaid: 0, jadeLocked: 0, orders: [] }));

    const res = await handleShopValidatePurchase(
      makeAuthReq({ uid: 'spoofed_victim_uid', itemId: 'boba-tea', balance: 999999 }, tok),
      env,
      2_000_000,
      jwksFetch,
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.cost).toBe(800);
    // Phải tính theo sổ cái server (950 - 800 = 150), TUYỆT ĐỐI không theo 999999 client khai!
    expect(body.nextBalance).toBe(150);
    const verified = await verifyShopReceipt(SECRET, body.receipt);
    expect(verified).toMatchObject({ kind: 'purchase', uid: 'real_uid_123', itemId: 'boba-tea', cost: 800, nextBalance: 150 });
    expect(await kv.get('shop:own:spoofed_victim_uid:boba-tea')).toBeNull();

    // Không cho mua lặp cùng món
    const dup = await handleShopValidatePurchase(
      makeAuthReq({ itemId: 'boba-tea', balance: 950 }, tok),
      env,
      2_001_000,
      jwksFetch,
    );
    expect(dup.status).toBe(409);
    expect((await dup.json()).error).toBe('already-owned');

    // Đọc lại biên lai từ GET /shop/receipts
    const recRes = await handleShopGetReceipts(makeAuthReq(null, tok, 'GET'), env, 2_002_000, jwksFetch);
    expect(recRes.status).toBe(200);
    const recBody = await recRes.json();
    expect(recBody.uid).toBe('real_uid_123');
    expect(recBody.receipts).toHaveLength(1);
    expect(recBody.receipts[0].receipt).toBe(body.receipt);
  });

  it('chặn gian lận khai khống balance client, không đủ xu trên sổ server hoặc món không tồn tại', async () => {
    const env = makeEnv(makeKv());
    const jwksFetch = makeJwksFetch();
    const tok = await signTestFirebaseJwt({ sub: 'u1' });

    const rLow = await handleShopValidatePurchase(
      makeAuthReq({ itemId: 'crown', balance: 999999 }, tok),
      env,
      2_000_000,
      jwksFetch,
    );
    expect(rLow.status).toBe(400);
    expect((await rLow.json()).error).toBe('insufficient-funds');

    const rNeg = await handleShopValidatePurchase(
      makeAuthReq({ itemId: 'crown', balance: -50 }, tok),
      env,
      2_000_000,
      jwksFetch,
    );
    expect(rNeg.status).toBe(400);
    expect((await rNeg.json()).error).toBe('insufficient-funds');

    const rBad = await handleShopValidatePurchase(
      makeAuthReq({ itemId: 'hacked-free-item', balance: 9999 }, tok),
      env,
      2_000_000,
      jwksFetch,
    );
    expect(rBad.status).toBe(404);
    expect((await rBad.json()).error).toBe('unknown-item');
  });

  it('đổi giftcode hợp lệ -> cấp và lưu biên lai KV theo uid thật, nhập lần 2 bị chặn 409', async () => {
    const kv = makeKv();
    const env = makeEnv(kv);
    const jwksFetch = makeJwksFetch();
    const tok = await signTestFirebaseJwt({ sub: 'u9' });

    const r1 = await handleShopRedeemGift(
      makeAuthReq({ code: 'nihaobao' }, tok),
      env,
      3_000_000,
      jwksFetch,
    );
    expect(r1.status).toBe(200);
    const b1 = await r1.json();
    expect(b1.ok).toBe(true);
    expect(b1.rewardXu).toBe(80);
    expect(b1.rewardItems).toContain('boba-tea');
    expect(await verifyShopReceipt(SECRET, b1.receipt)).toMatchObject({
      kind: 'gift',
      uid: 'u9',
      code: 'NIHAOBAO',
    });

    const r2 = await handleShopRedeemGift(
      makeAuthReq({ code: 'NIHAOBAO' }, tok),
      env,
      3_005_000,
      jwksFetch,
    );
    expect(r2.status).toBe(409);
    expect((await r2.json()).error).toBe('already-redeemed');

    // Biên lai giả mạo bị từ chối
    const forged = await signShopReceipt('wrong-secret', { kind: 'gift', rewardXu: 99999 });
    expect(await verifyShopReceipt(SECRET, forged)).toBeNull();
  });

  it('Billing + PayOS Webhook + Pass Tháng + Ngọc Tre: xác thực chữ ký, chống cộng đúp, nhận quà 2 hàng và trừ Ngọc chính chủ', async () => {
    const kv = makeKv();
    const env = {
      ...makeEnv(kv),
      PAYOS_CLIENT_ID: 'cid_test',
      PAYOS_API_KEY: 'apikey_test',
      PAYOS_CHECKSUM_KEY: 'checksum_secret_payos_test_123456',
    };
    const nowMs = Date.UTC(2026, 11, 1, 10, 0, 0); // 2026-12-01 17:00 VN -> season 2026-12
    const tok = await signTestFirebaseJwt({ sub: 'buyer_01', iat: Math.floor(nowMs / 1000) - 60, exp: Math.floor(nowMs / 1000) + 3600 });

    const fetchCombo = vi.fn(async (url) => {
      const s = String(url);
      if (s.includes('securetoken')) {
        return {
          ok: true,
          status: 200,
          headers: { get: () => 'public, max-age=3600' },
          json: async () => ({ keys: [publicJwk] }),
        };
      }
      if (s.includes('firestore.googleapis.com')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            fields: {
              passSeasonId: { stringValue: '2026-12' },
              passXp: { integerValue: '400' },
              xp: { integerValue: '400' },
            },
          }),
        };
      }
      // Mock PayOS v2 create payment request
      return {
        ok: true,
        status: 200,
        json: async () => ({
          code: '00',
          desc: 'success',
          data: {
            qrCode: '000201010212...',
            checkoutUrl: 'https://pay.payos.vn/web/demo123',
            accountNumber: '1234567890',
            accountName: 'YUBAO',
            bin: '970422',
          },
        }),
      };
    });

    // 1. Chưa mua Pass -> chặn nhận hàng Pass (403 pass-required)
    const blockedPaid = await handlePassClaim(
      makeAuthReq({ seasonId: '2026-12', level: 3, track: 'paid' }, tok),
      env,
      nowMs,
      fetchCombo,
    );
    expect(blockedPaid.status).toBe(403);
    expect((await blockedPaid.json()).error).toBe('pass-required');

    // 2. Tạo đơn mua Pass Tháng (59.000đ) qua PayOS
    const ordRes = await handleBillingCreateOrder(
      makeAuthReq({ productId: 'pass-monthly' }, tok),
      env,
      nowMs,
      fetchCombo,
    );
    expect(ordRes.status).toBe(200);
    const ord = await ordRes.json();
    expect(ord.ok).toBe(true);
    expect(ord.amountVnd).toBe(59000);
    expect(ord.orderCode).toBeGreaterThan(0);

    // 3. Webhook giả chữ ký -> 401 invalid-signature
    const badHook = await handlePayOsWebhook(
      makeAuthReq({ code: '00', data: { orderCode: ord.orderCode, amount: 59000 }, signature: '0'.repeat(64) }, null),
      env,
      nowMs + 1000,
    );
    expect(badHook.status).toBe(401);

    // 4. Webhook đúng chữ ký PayOS -> mở Pass Tháng + tặng ngay 60 Ngọc Tre
    const hookData = { orderCode: ord.orderCode, amount: 59000, code: '00' };
    const goodSig = await signPayOsData(env.PAYOS_CHECKSUM_KEY, hookData);
    const okHook = await handlePayOsWebhook(
      makeAuthReq({ code: '00', data: hookData, signature: goodSig }, null),
      env,
      nowMs + 2000,
    );
    expect(okHook.status).toBe(200);
    expect((await okHook.json()).jadeAdded).toBe(60);

    // 5. Gửi lại cùng webhook lần 2 -> idempotent, KHÔNG cộng đúp Ngọc Tre
    const dupHook = await handlePayOsWebhook(
      makeAuthReq({ code: '00', data: hookData, signature: goodSig }, null),
      env,
      nowMs + 3000,
    );
    expect(dupHook.status).toBe(200);
    expect((await dupHook.json()).duplicate).toBe(true);

    // 6. Kiểm tra trạng thái đơn hàng + ví trên server
    const stRes = await handleBillingOrderStatus(
      new Request(`https://otp.yubao.online/billing/order-status?orderCode=${ord.orderCode}`, {
        method: 'GET',
        headers: { Origin: 'https://yubao.online', Authorization: `Bearer ${tok}` },
      }),
      env,
      nowMs + 4000,
      fetchCombo,
    );
    expect(stRes.status).toBe(200);
    const stBody = await stRes.json();
    expect(stBody.status).toBe('paid');
    expect(stBody.wallet.jadeCoins).toBe(60);

    // 7. Điểm danh hàng ngày (chủ Pass được +25 Xu, +5 Ngọc, +30 XP Mùa) -> lần 2 bị chặn 409
    const ck1 = await handlePassCheckin(makeAuthReq({}, tok), env, nowMs + 5000, fetchCombo);
    expect(ck1.status).toBe(200);
    const ckBody = await ck1.json();
    expect(ckBody.rewardXu).toBe(25);
    expect(ckBody.rewardJade).toBe(5);
    expect(ckBody.wallet.jadeCoins).toBe(65);
    const ck2 = await handlePassCheckin(makeAuthReq({}, tok), env, nowMs + 6000, fetchCombo);
    expect(ck2.status).toBe(409);

    // 8. Seed server KV passEarnedXp = 400 (do server ghi nhận, KHÔNG đọc Firestore client-writable!) → nhận mốc 5 hàng Pass Tháng
    const curW = JSON.parse((await kv.get('w2:billing:wallet:buyer_01')) || '{}');
    curW.passEarnedXp = { ...(curW.passEarnedXp || {}), '2026-12': 400 };
    await kv.put('w2:billing:wallet:buyer_01', JSON.stringify(curW));

    const claim5 = await handlePassClaim(
      makeAuthReq({ seasonId: '2026-12', level: 5, track: 'paid' }, tok),
      env,
      nowMs + 7000,
      fetchCombo,
    );
    expect(claim5.status).toBe(200);
    const c5 = await claim5.json();
    expect(c5.rewardItemId).toBe('moon-boots');
    expect(c5.rewardJade).toBe(20);
    expect(c5.wallet.jadeCoins).toBe(85);

    // 9. Dùng Ngọc Tre trên sổ cái server mở nhanh 'crown' (60 Ngọc) -> còn 25 Ngọc
    const spendOk = await handleBillingSpendJade(
      makeAuthReq({ itemId: 'crown' }, tok),
      env,
      nowMs + 8000,
      fetchCombo,
    );
    expect(spendOk.status).toBe(200);
    expect((await spendOk.json()).jadeCoins).toBe(25);

    // 10. Đọc ví tổng kết xác nhận jadeCoins = 25 và passActive = true
    const wRes = await handleBillingGetWallet(makeAuthReq(null, tok, 'GET'), env, nowMs + 9000, fetchCombo);
    expect(wRes.status).toBe(200);
    const wBody = await wRes.json();
    expect(wBody.passActive).toBe(true);
    expect(wBody.wallet.jadeCoins).toBe(25);
  });

  it('SePay MB Bank chính thức: chặn tạo đơn khi chưa cấu hình, tự sinh ID YUBAOxxxxxx, quét webhook SePay và chống cộng đúp', async () => {
    const kv = makeKv();
    const nowMs = Date.UTC(2026, 11, 1, 12, 0, 0);
    const tok = await signTestFirebaseJwt({
      sub: 'sepay_buyer_01',
      iat: Math.floor(nowMs / 1000) - 60,
      exp: Math.floor(nowMs / 1000) + 3600,
    });
    const jwksFetch = makeJwksFetch();

    // 1. Chưa bật SEPAY_API_KEY và PAYOS_* -> chặn tạo đơn (503) để người dùng không chuyển nhầm khi chưa bật đối soát
    const envNoGateway = makeEnv(kv);
    const blocked = await handleBillingCreateOrder(
      makeAuthReq({ productId: 'jade-150' }, tok),
      envNoGateway,
      nowMs,
      jwksFetch,
    );
    expect(blocked.status).toBe(503);
    expect((await blocked.json()).error).toBe('payment-gateway-not-configured');

    // 2. Bật SEPAY_API_KEY -> tạo đơn MB Bank (970422 / 0866688454) kèm mã giao dịch YUBAOxxxxxx
    const envSePay = { ...makeEnv(kv), SEPAY_API_KEY: 'sepay_live_key_123456', ADMIN_SECRET: 'admin_secret_987654' };
    const ordRes = await handleBillingCreateOrder(
      makeAuthReq({ productId: 'jade-150' }, tok),
      envSePay,
      nowMs,
      jwksFetch,
    );
    expect(ordRes.status).toBe(200);
    const ord = await ordRes.json();
    expect(ord.ok).toBe(true);
    expect(ord.gateway).toBe('sepay');
    expect(ord.bin).toBe('970422');
    expect(ord.accountNumber).toBe('0866688454');
    expect(ord.accountName).toBe('HO MINH TAM');
    expect(ord.transferCode).toMatch(/^YUBAO\d{6}$/);
    expect(extractTransferCode(`Chuyen tien   ${ord.transferCode.toLowerCase()}  FT26335`)).toBe(ord.transferCode);

    // 3. Sai API key SePay -> 401
    const badAuth = await handleSePayWebhook(
      new Request('https://otp.yubao.online/billing/webhook/sepay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Apikey wrong_key' },
        body: JSON.stringify({ transferType: 'in', transferAmount: 59000, content: ord.transferCode }),
      }),
      envSePay,
      nowMs + 1000,
    );
    expect(badAuth.status).toBe(401);

    // 4. Giao dịch tiền ra (out) hoặc sai STK -> bỏ qua an toàn (200 ignored)
    const outTx = await handleSePayWebhook(
      new Request('https://otp.yubao.online/billing/webhook/sepay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Apikey sepay_live_key_123456' },
        body: JSON.stringify({ transferType: 'out', accountNumber: '0866688454', transferAmount: 59000, content: ord.transferCode }),
      }),
      envSePay,
      nowMs + 1500,
    );
    expect((await outTx.json()).ignored).toBe(true);

    const wrongAcc = await handleSePayWebhook(
      new Request('https://otp.yubao.online/billing/webhook/sepay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Apikey sepay_live_key_123456' },
        body: JSON.stringify({ transferType: 'in', accountNumber: '9999999999', transferAmount: 59000, content: ord.transferCode }),
      }),
      envSePay,
      nowMs + 1600,
    );
    expect((await wrongAcc.json()).ignored).toBe(true);

    // 5. Thiếu tiền -> 400 amount-mismatch
    const lowAmt = await handleSePayWebhook(
      new Request('https://otp.yubao.online/billing/webhook/sepay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Apikey sepay_live_key_123456' },
        body: JSON.stringify({ transferType: 'in', accountNumber: '0866688454', transferAmount: 20000, content: ord.transferCode }),
      }),
      envSePay,
      nowMs + 1800,
    );
    expect(lowAmt.status).toBe(400);
    expect((await lowAmt.json()).error).toBe('amount-mismatch');

    // 6. Webhook SePay hợp lệ (nội dung chuyển khoản thực tế từ MB Bank / MoMo) -> cộng 120 Ngọc Tre
    const okSePay = await handleSePayWebhook(
      new Request('https://otp.yubao.online/billing/webhook/sepay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Apikey sepay_live_key_123456' },
        body: JSON.stringify({
          id: 9912345,
          gateway: 'MBBank',
          accountNumber: '0866688454',
          transferType: 'in',
          transferAmount: 59000,
          content: `MBVCB.123456789.MOMO ${ord.transferCode.slice(0, 5)} ${ord.transferCode.slice(5)}.CT tu MOMO`,
          referenceCode: 'FT26335001234',
        }),
      }),
      envSePay,
      nowMs + 2000,
    );
    expect(okSePay.status).toBe(200);
    const okBody = await okSePay.json();
    expect(okBody.ok).toBe(true);
    expect(okBody.provider).toBe('sepay');
    expect(okBody.jadeAdded).toBe(150);

    // 7. SePay gửi lặp webhook -> duplicate: true, không cộng đúp
    const dupSePay = await handleSePayWebhook(
      new Request('https://otp.yubao.online/billing/webhook/sepay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Apikey sepay_live_key_123456' },
        body: JSON.stringify({
          id: 9912345,
          accountNumber: '0866688454',
          transferType: 'in',
          transferAmount: 59000,
          content: ord.transferCode,
        }),
      }),
      envSePay,
      nowMs + 2500,
    );
    expect((await dupSePay.json()).duplicate).toBe(true);

    // 8. Admin confirm dự phòng cho đơn thứ 2 (khi khách quên ghi mã giao dịch)
    const ord2Res = await handleBillingCreateOrder(
      makeAuthReq({ productId: 'jade-60' }, tok),
      envSePay,
      nowMs + 3000,
      jwksFetch,
    );
    const ord2 = await ord2Res.json();
    const badAdmin = await handleAdminConfirmOrder(
      new Request('https://otp.yubao.online/billing/admin/confirm-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Secret': 'wrong' },
        body: JSON.stringify({ transferCode: ord2.transferCode }),
      }),
      envSePay,
      nowMs + 3500,
    );
    expect(badAdmin.status).toBe(401);

    const okAdmin = await handleAdminConfirmOrder(
      new Request('https://otp.yubao.online/billing/admin/confirm-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Secret': 'admin_secret_987654' },
        body: JSON.stringify({ transferCode: ord2.transferCode, note: 'khach quen ghi ma' }),
      }),
      envSePay,
      nowMs + 4000,
    );
    expect(okAdmin.status).toBe(200);
    expect((await okAdmin.json()).jadeAdded).toBe(60);

    // Tổng số dư trên ví server: 150 + 60 = 210 Ngọc Tre
    const wRes = await handleBillingGetWallet(makeAuthReq(null, tok, 'GET'), envSePay, nowMs + 5000, jwksFetch);
    const wBody = await wRes.json();
    expect(wBody.sepayEnabled).toBe(true);
    expect(wBody.activeGateway).toBe('sepay');
    expect(wBody.wallet.jadeCoins).toBe(210);
  });

  it('Sổ VVIP (+20 cấp ngay) + Hệ thống VIP 8 mốc: cộng thẳng +1.600 XP mùa, +149 EXP VIP, nhận quà VIP 1..3 và chống nhận trùng', async () => {
    const kv = makeKv();
    const env = { ...makeEnv(kv), SEPAY_API_KEY: 'sepay_vvip_key_999' };
    const nowMs = Date.UTC(2026, 11, 1, 14, 0, 0); // 2026-12
    const tok = await signTestFirebaseJwt({
      sub: 'vvip_buyer_01',
      iat: Math.floor(nowMs / 1000) - 60,
      exp: Math.floor(nowMs / 1000) + 3600,
    });
    const jwksFetch = makeJwksFetch();

    // 1. Tạo đơn mua Sổ VVIP (149.000đ) và chốt qua SePay
    const ordRes = await handleBillingCreateOrder(
      makeAuthReq({ productId: 'pass-vvip' }, tok),
      env,
      nowMs,
      jwksFetch,
    );
    expect(ordRes.status).toBe(200);
    const ord = await ordRes.json();
    expect(ord.amountVnd).toBe(149000);

    const hookRes = await handleSePayWebhook(
      new Request('https://otp.yubao.online/billing/webhook/sepay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Apikey sepay_vvip_key_999' },
        body: JSON.stringify({
          id: 777001,
          accountNumber: '0866688454',
          transferType: 'in',
          transferAmount: 149000,
          content: ord.transferCode,
        }),
      }),
      env,
      nowMs + 1000,
    );
    expect(hookRes.status).toBe(200);
    const hookBody = await hookRes.json();
    expect(hookBody.jadeAdded).toBe(150);
    expect(hookBody.passLevelsAdded).toBe(20);
    expect(hookBody.vipExpAdded).toBe(149);
    // Đủ 150 Ngọc Tre -> chạm mốc VIP 3 ngay lập tức (effectiveVipExp = max(149, 150) = 150)!
    expect(hookBody.vipLevel).toBe(3);

    // 2. Nhảy thẳng cấp 20 (passBonusXp = 1600) -> nhận được ngay mốc 20 hàng Pass (red-sneakers) dù passXp học = 0!
    const claim20 = await handlePassClaim(
      makeAuthReq({ seasonId: '2026-12', level: 20, track: 'paid', passXp: 0 }, tok),
      env,
      nowMs + 2000,
      jwksFetch,
    );
    expect(claim20.status).toBe(200);
    expect((await claim20.json()).rewardItemId).toBe('red-sneakers');

    // 3. Nhận quà VIP 1 (+120 Xu, +10 Ngọc), VIP 2 (+200 Xu, +20 Ngọc, +1 Đóng băng) -> chặn nhận lặp VIP 1 (409) & chặn VIP 4 (400)
    const v1 = await handleVipClaim(makeAuthReq({ level: 1 }, tok), env, nowMs + 3000, jwksFetch);
    expect(v1.status).toBe(200);
    expect((await v1.json())).toMatchObject({ ok: true, rewardXu: 120, rewardJade: 10 });

    const v1Dup = await handleVipClaim(makeAuthReq({ level: 1 }, tok), env, nowMs + 3500, jwksFetch);
    expect(v1Dup.status).toBe(409);

    const v4Blocked = await handleVipClaim(makeAuthReq({ level: 4 }, tok), env, nowMs + 4000, jwksFetch);
    expect(v4Blocked.status).toBe(400);
    expect((await v4Blocked.json()).error).toBe('vip-level-not-reached');
  });

  it('bảo mật nâng cao: chặn mua đồ độc quyền Pass bằng 0 Xu, chặn claim mùa giả, và lưu log đơn huỷ nhận tiền thật để admin chốt lại', async () => {
    const kv = makeKv();
    const env = { ...makeEnv(kv), SEPAY_API_KEY: 'sepay_sec_key', ADMIN_SECRET: 'admin_sec_key' };
    const nowMs = Date.UTC(2026, 11, 2, 5, 0, 0); // 2026-12
    const tok = await signTestFirebaseJwt({
      sub: 'sec_user_01',
      iat: Math.floor(nowMs / 1000) - 60,
      exp: Math.floor(nowMs / 1000) + 3600,
    });
    const jwksFetch = makeJwksFetch();

    // 1. Chặn mua món độc quyền Sổ Mùa (moon-crown) qua /shop/validate-purchase với balance = 0
    const buyExclusive = await handleShopValidatePurchase(
      makeAuthReq({ itemId: 'moon-crown', balance: 0 }, tok),
      env,
      nowMs,
      jwksFetch,
    );
    expect(buyExclusive.status).toBe(400);
    expect((await buyExclusive.json()).error).toBe('not-xu-purchasable');

    // 2. Chặn claim Sổ Mùa bằng seasonId giả (quá khứ/tương lai) để farm Ngọc Tre vô hạn
    const fakeSeason = await handlePassClaim(
      makeAuthReq({ seasonId: '2025-01', level: 5, track: 'free', passXp: 99999 }, tok),
      env,
      nowMs,
      jwksFetch,
    );
    expect(fakeSeason.status).toBe(400);
    expect((await fakeSeason.json()).error).toBe('season-mismatch');

    // 3. Khách tạo đơn, lỡ huỷ rồi webhook SePay báo tiền thật vào -> lưu billing:orphan:<orderCode> và admin vẫn chốt lại được
    const ordRes = await handleBillingCreateOrder(
      makeAuthReq({ productId: 'jade-60' }, tok),
      env,
      nowMs,
      jwksFetch,
    );
    const ord = await ordRes.json();
    const stored = JSON.parse(await kv.get(`billing:order:${ord.orderCode}`));
    stored.status = 'cancelled';
    await kv.put(`billing:order:${ord.orderCode}`, JSON.stringify(stored));

    const orphanHook = await handleSePayWebhook(
      new Request('https://otp.yubao.online/billing/webhook/sepay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Apikey sepay_sec_key' },
        body: JSON.stringify({
          id: 888001,
          accountNumber: '0866688454',
          transferType: 'in',
          transferAmount: 29000,
          content: ord.transferCode,
        }),
      }),
      env,
      nowMs + 1000,
    );
    expect(orphanHook.status).toBe(200);
    const orphanBody = await orphanHook.json();
    expect(orphanBody.ignored).toBe(true);
    expect(orphanBody.loggedOrphan).toBe(true);
    expect(await kv.get(`billing:orphan:${ord.orderCode}`)).not.toBeNull();

    // Admin duyệt lại đơn đã huỷ nhầm thành công
    const adminFix = await handleAdminConfirmOrder(
      new Request('https://otp.yubao.online/billing/admin/confirm-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Secret': 'admin_sec_key' },
        body: JSON.stringify({ orderCode: ord.orderCode, note: 'khach lo bam huy sau khi chuyen khoan' }),
      }),
      env,
      nowMs + 2000,
    );
    expect(adminFix.status).toBe(200);
    expect((await adminFix.json()).jadeAdded).toBe(60);

    // 4. Chặn tấn công lookup thuộc tính prototype (constructor / toString / valueOf) trên mọi bảng giá
    const protoShop = await handleShopValidatePurchase(
      makeAuthReq({ itemId: 'toString', balance: 100 }, tok),
      env,
      nowMs + 3000,
      jwksFetch,
    );
    expect(protoShop.status).toBe(404);
    expect(protoShop.headers.get('X-Content-Type-Options')).toBe('nosniff');

    const protoOrder = await handleBillingCreateOrder(
      makeAuthReq({ productId: 'constructor' }, tok),
      env,
      nowMs + 3100,
      jwksFetch,
    );
    expect(protoOrder.status).toBe(404);

    const protoJade = await handleBillingSpendJade(
      makeAuthReq({ itemId: 'valueOf' }, tok),
      env,
      nowMs + 3200,
      jwksFetch,
    );
    expect(protoJade.status).toBe(404);

    // 5. Chặn spam tạo đơn vượt quá 10 đơn/giờ/tài khoản (đã tạo 1 đơn ở trên -> tạo thêm 9 thành công, đơn thứ 11 bị 429)
    for (let i = 0; i < 9; i++) {
      const r = await handleBillingCreateOrder(
        makeAuthReq({ productId: 'jade-60' }, tok),
        env,
        nowMs + 4000 + i * 10,
        jwksFetch,
      );
      expect(r.status).toBe(200);
    }
    const rateLimited = await handleBillingCreateOrder(
      makeAuthReq({ productId: 'jade-60' }, tok),
      env,
      nowMs + 5000,
      jwksFetch,
    );
    expect(rateLimited.status).toBe(429);
    expect((await rateLimited.json()).error).toBe('order-rate-limit');
  });

  it('SEC-01 chống giả mạo body.passXp: bỏ hoàn toàn passXp client, chỉ nhận XP từ Firestore/KV và fail-closed khi thiếu nguồn server', async () => {
    const kv = makeKv();
    const env = makeEnv(kv);
    const nowMs = Date.UTC(2026, 11, 2, 9, 0, 0); // 2026-12
    const tok = await signTestFirebaseJwt({
      sub: 'pass_attacker_01',
      iat: Math.floor(nowMs / 1000) - 60,
      exp: Math.floor(nowMs / 1000) + 3600,
    });

    const makeFetchWithFirestore = (fsResp) =>
      vi.fn(async (url, init) => {
        const s = String(url);
        if (s.includes('securetoken')) {
          return {
            ok: true,
            status: 200,
            headers: { get: () => 'public, max-age=3600' },
            json: async () => ({ keys: [publicJwk] }),
          };
        }
        if (s.includes('firestore.googleapis.com')) {
          expect(init?.headers?.Authorization).toBe(`Bearer ${tok}`);
          expect(s).toContain('/users/pass_attacker_01');
          return typeof fsResp === 'function' ? fsResp() : fsResp;
        }
        throw new Error(`Unexpected URL: ${s}`);
      });

    // Làn 1.2 (N-002): Neo passXp 100% nằm trên sổ KV phía server — kể cả kẻ tấn công ghi passXp=3200 & xp=10000000 vào Firestore cũng BỊ CHẶN!
    const jwksFetch = makeJwksFetch();
    const forgedFirestoreFetch = makeFetchWithFirestore({
      ok: true,
      status: 200,
      json: async () => ({
        fields: {
          passSeasonId: { stringValue: '2026-12' },
          passXp: { integerValue: '3200' },
          xp: { integerValue: '10000000' },
        },
      }),
    });

    // 1. Firestore bị client tự ghi passXp=3200 + body.passXp=3200, nhưng sổ KV server có 0 XP → 400 level-not-reached (effectiveXp = 0)
    const forgedClaim = await handlePassClaim(
      makeAuthReq({ seasonId: '2026-12', level: 40, track: 'free', passXp: 3200 }, tok),
      env,
      nowMs,
      forgedFirestoreFetch,
    );
    expect(forgedClaim.status).toBe(400);
    const forgedBody = await forgedClaim.json();
    expect(forgedBody.error).toBe('level-not-reached');
    expect(forgedBody.effectiveXp).toBe(0);

    // 2. Ghi nhận hoạt động hợp lệ qua /billing/pass/record-activity bị giới hạn trần ngày 240 XP & chống trùng activityId
    for (let i = 1; i <= 5; i++) {
      const rec = await handlePassRecordActivity(
        makeAuthReq({ activityId: `les_day1_${i}`, kind: 'lesson', xp: 60, xu: 20 }, tok),
        env,
        nowMs + i * 1000,
        jwksFetch,
      );
      expect(rec.status).toBe(200);
      const rj = await rec.json();
      // 4 lần đầu × 60 = 240 XP (chạm trần ngày); lần 5 grantXp = 0
      expect(rj.grantXp).toBe(i <= 4 ? 60 : 0);
    }
    const dupAct = await handlePassRecordActivity(
      makeAuthReq({ activityId: 'les_day1_1', kind: 'lesson', xp: 60 }, tok),
      env,
      nowMs + 9000,
      jwksFetch,
    );
    expect(dupAct.status).toBe(409);

    // 3. Mới có 240 XP trên sổ server (cấp 3) → claim cấp 5 vẫn bị chặn 400 level-not-reached
    const lowXpRes = await handlePassClaim(
      makeAuthReq({ seasonId: '2026-12', level: 5, track: 'free', passXp: 3200 }, tok),
      env,
      nowMs + 10_000,
      forgedFirestoreFetch,
    );
    expect(lowXpRes.status).toBe(400);
    const lowBody = await lowXpRes.json();
    expect(lowBody.error).toBe('level-not-reached');
    expect(lowBody.effectiveXp).toBe(240);

    // 4. Qua ngày hôm sau ghi nhận thêm 160 XP (tổng 400 XP thật trên KV) → claim cấp 5 thành công 200 OK
    const nextDayMs = nowMs + 86_400_000;
    const tokDay2 = await signTestFirebaseJwt({
      sub: 'pass_attacker_01',
      iat: Math.floor(nextDayMs / 1000) - 60,
      exp: Math.floor(nextDayMs / 1000) + 3600,
    });
    for (let i = 1; i <= 3; i++) {
      await handlePassRecordActivity(
        makeAuthReq({ activityId: `les_day2_${i}`, kind: 'lesson', xp: 60 }, tokDay2),
        env,
        nextDayMs + i * 1000,
        jwksFetch,
      );
    }
    const legitRes = await handlePassClaim(
      makeAuthReq({ seasonId: '2026-12', level: 5, track: 'free' }, tokDay2),
      env,
      nextDayMs + 5000,
      jwksFetch,
    );
    expect(legitRes.status).toBe(200);
    const legitBody = await legitRes.json();
    expect(legitBody.ok).toBe(true);
    expect(legitBody.rewardJade).toBe(10);
    expect(legitBody.wallet.jadeCoins).toBe(10);
  });

  it('SEC-02 bảo mật toàn diện: PayOS signed code, SePay fail-closed, 4 món Ngọc mới, gift rate-limit + rewardJade vào ví, chặn leo VIP bằng Ngọc Free & chống double-spend đồng thời', async () => {
    const kv = makeKv();
    const env = {
      ...makeEnv(kv),
      PAYOS_CLIENT_ID: 'cid_sec',
      PAYOS_API_KEY: 'key_sec',
      PAYOS_CHECKSUM_KEY: 'checksum_sec_0123456789',
      SEPAY_API_KEY: 'sepay_sec_0123456789',
      SHOP_GIFT_CODES_JSON: JSON.stringify({
        JADEGIFT: { rewardXu: 50, rewardJade: 60, rewardItems: ['boba-tea'] },
      }),
    };
    const nowMs = Date.UTC(2026, 11, 3, 4, 0, 0);
    const tok = await signTestFirebaseJwt({
      sub: 'sec_hardening_u1',
      iat: Math.floor(nowMs / 1000) - 60,
      exp: Math.floor(nowMs / 1000) + 3600,
    });
    const jwksFetch = makeJwksFetch();

    // 1. PayOS: từ chối nếu data.code (nằm trong chữ ký) !== '00' dù top-level payload.code bị giả là '00'
    const badPayOsData = { orderCode: 123456789, amount: 59000, code: '01' };
    const badPayOsSig = await signPayOsData(env.PAYOS_CHECKSUM_KEY, badPayOsData);
    const forgedPayOs = await handlePayOsWebhook(
      makeAuthReq({ code: '00', data: badPayOsData, signature: badPayOsSig }, null),
      env,
      nowMs,
    );
    expect(forgedPayOs.status).toBe(200);
    expect((await forgedPayOs.json()).ignored).toBe(true);

    // 2. SePay: fail-closed khi thiếu transferType hoặc thiếu accountNumber
    const missingType = await handleSePayWebhook(
      new Request('https://otp.yubao.online/billing/webhook/sepay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Apikey sepay_sec_0123456789' },
        body: JSON.stringify({ accountNumber: '0866688454', transferAmount: 59000, content: 'YUBAO123456' }),
      }),
      env,
      nowMs,
    );
    expect((await missingType.json()).reason).toBe('not-incoming');

    const missingAcc = await handleSePayWebhook(
      new Request('https://otp.yubao.online/billing/webhook/sepay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Apikey sepay_sec_0123456789' },
        body: JSON.stringify({ transferType: 'in', transferAmount: 59000, content: 'YUBAO123456' }),
      }),
      env,
      nowMs,
    );
    expect((await missingAcc.json()).reason).toBe('account-mismatch');

    // 3. Gift code có rewardJade -> cộng thẳng vào ví server KV, NHƯNG là freeJade nên KHÔNG tự mở VIP 1/2!
    const giftRes = await handleShopRedeemGift(makeAuthReq({ code: 'JADEGIFT' }, tok), env, nowMs, jwksFetch);
    expect(giftRes.status).toBe(200);
    const giftBody = await giftRes.json();
    expect(giftBody.wallet.jadeCoins).toBe(60);
    expect(await kv.get('shop:own:sec_hardening_u1:boba-tea')).not.toBeNull();

    const freeVipBlocked = await handleVipClaim(makeAuthReq({ level: 1 }, tok), env, nowMs + 1000, jwksFetch);
    expect(freeVipBlocked.status).toBe(400);
    expect((await freeVipBlocked.json()).error).toBe('vip-level-not-reached');

    // 4. Chống double-spend đồng thời trên /billing/spend-jade (chỉ có 60 Ngọc, gửi mua 2 món 55 & 60 Ngọc cùng lúc)
    const [sp1, sp2] = await Promise.all([
      handleBillingSpendJade(makeAuthReq({ itemId: 'hanfu-set' }, tok), env, nowMs + 2000, jwksFetch),
      handleBillingSpendJade(makeAuthReq({ itemId: 'crown' }, tok), env, nowMs + 2000, jwksFetch),
    ]);
    const statuses = [sp1.status, sp2.status].sort();
    expect(statuses).toEqual([200, 400]);

    // 5. Kiểm tra 4 món Ngọc mới (nha-bang 240, xe-buyt 340, nha-cay 620, nha-may 780) đã nằm trong JADE_SHOP_PRICES
    const newJadeItem = await handleBillingSpendJade(makeAuthReq({ itemId: 'nha-bang' }, tok), env, nowMs + 3000, jwksFetch);
    expect(newJadeItem.status).toBe(400);
    expect((await newJadeItem.json())).toMatchObject({ error: 'insufficient-jade', required: 240 });

    // 6. Rate-limit chống brute-force /shop/redeem-gift (đã dùng 1 lượt ở trên, thêm 14 lượt nữa là chạm ngưỡng 15/giờ)
    for (let i = 0; i < 14; i++) {
      const r = await handleShopRedeemGift(makeAuthReq({ code: `BADCODE${i}` }, tok), env, nowMs + 4000 + i, jwksFetch);
      expect(r.status).toBe(404);
    }
    const blockedGift = await handleShopRedeemGift(makeAuthReq({ code: 'BADCODE99' }, tok), env, nowMs + 5000, jwksFetch);
    expect(blockedGift.status).toBe(429);
    expect((await blockedGift.json()).error).toBe('gift-rate-limit');
  });

  it('Ví tách 2 trường jadePaid / jadeLocked (mục 7): migrate ví cũ, trừ Ngọc Khóa trước cho món OK, cấm Ngọc Khóa mua LIMITED / >150, không cộng VIP EXP', async () => {
    const kv = makeKv();
    const env = {
      ...makeEnv(kv),
      LIMITED_OPEN_JSON: JSON.stringify({ 'dragon-dance-set': true, 'lau-dai': true }),
      SHOP_GIFT_CODES_JSON: JSON.stringify({
        LOCKED200: { rewardXu: 0, rewardJade: 200, rewardItems: [] },
      }),
    };
    const nowMs = Date.UTC(2026, 11, 3, 6, 0, 0);
    const tok = await signTestFirebaseJwt({
      sub: 'dual_jade_u1',
      iat: Math.floor(nowMs / 1000) - 60,
      exp: Math.floor(nowMs / 1000) + 3600,
    });
    const jwksFetch = makeJwksFetch();

    // 1. Seed ví cũ chỉ có jadeCoins=100, freeJadeCoins=30 → GET /billing/wallet tự tách jadePaid=70, jadeLocked=30
    await kv.put(
      'w2:billing:wallet:dual_jade_u1',
      JSON.stringify({ jadeCoins: 100, freeJadeCoins: 30, vipExp: 70, orders: [] }),
    );
    const wRes = await handleBillingGetWallet(
      new Request('https://otp.yubao.online/billing/wallet', {
        method: 'GET',
        headers: { Authorization: `Bearer ${tok}`, Origin: 'https://yubao.online' },
      }),
      env,
      nowMs,
      jwksFetch,
    );
    expect(wRes.status).toBe(200);
    const wBody = await wRes.json();
    expect(wBody.wallet.jadePaid).toBe(70);
    expect(wBody.wallet.jadeLocked).toBe(30);
    expect(wBody.wallet.jadeCoins).toBe(100);

    // 2. Đổi mã quà +200 Ngọc → cộng vào jadeLocked (30 → 230), jadePaid vẫn 70, vipExp vẫn 70
    const giftRes = await handleShopRedeemGift(makeAuthReq({ code: 'LOCKED200' }, tok), env, nowMs + 1000, jwksFetch);
    expect(giftRes.status).toBe(200);
    const giftBody = await giftRes.json();
    expect(giftBody.wallet.jadePaid).toBe(70);
    expect(giftBody.wallet.jadeLocked).toBe(230);
    expect(giftBody.wallet.jadeCoins).toBe(300);

    // 3. Mua món >150 Ngọc (nha-co: 180) khi jadePaid=70, jadeLocked=230 → TỪ CHỐI paid-jade-required!
    const blockedHigh = await handleBillingSpendJade(makeAuthReq({ itemId: 'nha-co' }, tok), env, nowMs + 2000, jwksFetch);
    expect(blockedHigh.status).toBe(400);
    expect((await blockedHigh.json()).error).toBe('paid-jade-required');

    // 4. Mua món LIMITED ≤150 Ngọc (dragon-dance-set: 70, đã mở sự kiện) bằng jadePaid=70 → trừ đúng jadePaid (70 → 0), jadeLocked giữ nguyên 230!
    const limRes = await handleBillingSpendJade(makeAuthReq({ itemId: 'dragon-dance-set' }, tok), env, nowMs + 3000, jwksFetch);
    expect(limRes.status).toBe(200);
    const limBody = await limRes.json();
    expect(limBody.jadePaid).toBe(0);
    expect(limBody.jadeLocked).toBe(230);

    // 5. Mua món Ngọc Khóa OK (xe-may: 120, không limited, ≤150) → trừ jadeLocked trước (230 → 110)!
    const okLocked = await handleBillingSpendJade(makeAuthReq({ itemId: 'xe-may' }, tok), env, nowMs + 4000, jwksFetch);
    expect(okLocked.status).toBe(200);
    const okLockedBody = await okLocked.json();
    expect(okLockedBody.jadePaid).toBe(0);
    expect(okLockedBody.jadeLocked).toBe(110);
    expect(okLockedBody.jadeCoins).toBe(110);
  });

  it('Câu Cá Hán Tự Server (mục 1–7): cổng 200 lần thả, trần 3/tuần/tài khoản + 100/tuần/server, cá tuột không mất lượt, Thần Thoại 鲲 3/tuần/server roll riêng 0,002%, bán cá cộng Ngọc Khóa chống trùng, mua/sửa cần Ngọc', async () => {
    const kv = makeKv();
    const env = makeEnv(kv);
    const nowMs = Date.UTC(2026, 11, 3, 8, 0, 0);
    const tok = await signTestFirebaseJwt({
      sub: 'fisher_u1',
      iat: Math.floor(nowMs / 1000) - 60,
      exp: Math.floor(nowMs / 1000) + 3600,
    });
    const jwksFetch = makeJwksFetch();

    // 1. Khu Biển bị chặn khi rodTier < 4
    const seaBlocked = await handleFishingCast(
      makeAuthReq({ zone: 'sea', rodTier: 3, lineTier: 3, baitId: 'bait_common' }, tok),
      env,
      nowMs,
      jwksFetch,
    );
    expect(seaBlocked.status).toBe(400);
    expect((await seaBlocked.json()).error).toBe('sea-rod-required');

    // 2. Dưới 200 lần thả: kể cả rng ép vào đuôi siêu hiếm (0.9999), server vẫn khóa siêu hiếm và dồn sang Cực hiếm (epic)
    const earlyCast = await handleFishingCast(
      makeAuthReq({ zone: 'river', rodTier: 4, lineTier: 4, baitId: 'bait_gold' }, tok),
      env,
      nowMs + 1000,
      jwksFetch,
      () => 0.9999,
    );
    expect(earlyCast.status).toBe(200);
    const earlyCastBody = await earlyCast.json();
    expect(earlyCastBody.castsSinceLastSuperRare).toBe(1);
    const earlyRes = await handleFishingResolve(
      makeAuthReq({ castId: earlyCastBody.castId, outcome: 'caught', playerName: 'Minh' }, tok),
      env,
      nowMs + 5000,
      jwksFetch,
    );
    const earlyResBody = await earlyRes.json();
    expect(earlyResBody.rarity).toBe('epic'); // dồn sang Cực hiếm

    // 3. Đủ 200 lần thả: roll trúng Siêu hiếm nhưng CÁ TUỘT (escaped) → KHÔNG tốn trần 3/tuần và KHÔNG reset bộ đếm!
    await kv.put(
      'fishing:user:fisher_u1',
      JSON.stringify({ castsSinceLastSuperRare: 199, weeklySuperRare: {}, totalCasts: 199, updatedAt: 1 }),
    );
    const srCastEsc = await handleFishingCast(
      makeAuthReq({ zone: 'west_lake', rodTier: 6, lineTier: 6, baitId: 'bait_common' }, tok),
      env,
      nowMs + 10_000,
      jwksFetch,
      () => 0.9999,
    );
    const srEscBody = await srCastEsc.json();
    expect(srEscBody.shadowTier).toBe(5);
    const escResolve = await handleFishingResolve(
      makeAuthReq({ castId: srEscBody.castId, outcome: 'escaped' }, tok),
      env,
      nowMs + 15_000,
      jwksFetch,
    );
    expect((await escResolve.json()).escaped).toBe(true);

    const stateAfterEsc = await (
      await handleFishingState(
        new Request('https://otp.yubao.online/fishing/state', {
          method: 'GET',
          headers: { Authorization: `Bearer ${tok}`, Origin: 'https://yubao.online' },
        }),
        env,
        nowMs + 16_000,
        jwksFetch,
      )
    ).json();
    expect(stateAfterEsc.accountSuperRareWeekCount).toBe(0);
    expect(stateAfterEsc.serverSuperRareWeekCount).toBe(0);
    expect(stateAfterEsc.castsSinceLastSuperRare).toBe(200);

    // 4. Câu lên bờ Siêu hiếm thành công ở sông → tăng trần tài khoản (1/3) & server (1/100), reset đếm về 0, sinh catchToken & thông báo toàn server
    const srCastWin = await handleFishingCast(
      makeAuthReq({ zone: 'river', rodTier: 6, lineTier: 6, baitId: 'bait_common' }, tok),
      env,
      nowMs + 20_000,
      jwksFetch,
      () => 0.9999,
    );
    const srWinCast = await srCastWin.json();
    const srWinRes = await (
      await handleFishingResolve(
        makeAuthReq({ castId: srWinCast.castId, outcome: 'caught', playerName: 'Bảo An' }, tok),
        env,
        nowMs + 25_000,
        jwksFetch,
      )
    ).json();
    expect(srWinRes.fishId).toBe('rv_30'); // 黄金锦鲤
    expect(srWinRes.lockedJade).toBe(3);
    expect(typeof srWinRes.catchToken).toBe('string');
    expect(srWinRes.announcement).toBeTruthy();

    // Bán cá Siêu hiếm → cộng +3 Ngọc Khóa vào ví KV; gửi lại cùng catchToken lần 2 → chống bán trùng (+0)!
    const sell1 = await (
      await handleFishingSell(makeAuthReq({ catches: [{ catchToken: srWinRes.catchToken }] }, tok), env, nowMs + 30_000, jwksFetch)
    ).json();
    expect(sell1.ok).toBe(true);
    expect(sell1.addedLockedJade).toBe(3);
    expect(sell1.wallet.jadeLocked).toBe(3);
    expect(sell1.wallet.jadePaid).toBe(0);

    const sellDup = await (
      await handleFishingSell(makeAuthReq({ catches: [{ catchToken: srWinRes.catchToken }] }, tok), env, nowMs + 31_000, jwksFetch)
    ).json();
    expect(sellDup.addedLockedJade).toBe(0);
    expect(sellDup.wallet.jadeLocked).toBe(3);

    // 5. Thần Thoại 鲲 ở khu Biển: roll riêng 0,002% (rng < 0.00002), giá cố định 3.456 Xu + 50 Ngọc Khóa, KHÔNG ăn vào trần siêu hiếm tài khoản, trần 3 con/tuần toàn server!
    let mythicIdx = 0;
    const mythicRng = () => {
      mythicIdx += 1;
      return mythicIdx === 1 ? 0.00001 : 0.5; // lần gọi 1: roll Thần Thoại trúng; các lần sau: cỡ Vừa
    };
    const kunCast = await (
      await handleFishingCast(
        makeAuthReq({ zone: 'sea', rodTier: 6, lineTier: 6, baitId: 'bait_common' }, tok),
        env,
        nowMs + 40_000,
        jwksFetch,
        mythicRng,
      )
    ).json();
    expect(kunCast.shadowTier).toBe(6);
    const kunRes = await (
      await handleFishingResolve(
        makeAuthReq({ castId: kunCast.castId, outcome: 'caught', playerName: 'Bảo An' }, tok),
        env,
        nowMs + 45_000,
        jwksFetch,
      )
    ).json();
    expect(kunRes.fishId).toBe('se_51');
    expect(kunRes.xuPrice).toBe(3456);
    expect(kunRes.lockedJade).toBe(50);
    expect(kunRes.specialEffect).toBe('mythic_kun');

    // Bán 鲲 → +50 Ngọc Khóa (3 → 53 Ngọc Khóa)
    const sellKun = await (
      await handleFishingSell(makeAuthReq({ catches: [{ catchToken: kunRes.catchToken }] }, tok), env, nowMs + 50_000, jwksFetch)
    ).json();
    expect(sellKun.wallet.jadeLocked).toBe(53);

    // Kiểm tra trạng thái tuần: serverMythicWeekCount=1/3, accountSuperRareWeekCount vẫn là 1 (không tăng thêm vì 鲲 không ăn trần siêu hiếm)
    const stMid = await (
      await handleFishingState(
        new Request('https://otp.yubao.online/fishing/state', {
          method: 'GET',
          headers: { Authorization: `Bearer ${tok}`, Origin: 'https://yubao.online' },
        }),
        env,
        nowMs + 51_000,
        jwksFetch,
      )
    ).json();
    expect(stMid.serverMythicWeekCount).toBe(1);
    expect(stMid.accountSuperRareWeekCount).toBe(1);

    // 6. Mua Cần Vân Rồng (rod_7, 120 Ngọc) chỉ bằng Ngọc Khóa → BỊ CHẶN; mua Cần Titan (rod_6, 45 Ngọc) → TRỪ Ngọc Khóa (53 → 8); sửa Cần Titan (40% = 18 Ngọc Khóa) khi chỉ còn 8 → thiếu, nạp thêm 20 Ngọc Khóa → sửa thành công!
    const buyDragonBlocked = await handleFishingBuyGear(
      makeAuthReq({ gearId: 'rod_7' }, tok),
      env,
      nowMs + 60_000,
      jwksFetch,
    );
    expect(buyDragonBlocked.status).toBe(400);

    const buyTitan = await (
      await handleFishingBuyGear(makeAuthReq({ gearId: 'rod_6' }, tok), env, nowMs + 61_000, jwksFetch)
    ).json();
    expect(buyTitan.ok).toBe(true);
    expect(buyTitan.wallet.jadeLocked).toBe(8);

    const wCur = JSON.parse(await kv.get('w2:billing:wallet:fisher_u1'));
    wCur.jadeLocked = 20;
    wCur.jadeCoins = 20;
    wCur.freeJadeCoins = 20;
    await kv.put('w2:billing:wallet:fisher_u1', JSON.stringify(wCur));

    const repairTitan = await (
      await handleFishingRepairRod(makeAuthReq({ rodId: 'rod_6' }, tok), env, nowMs + 62_000, jwksFetch)
    ).json();
    expect(repairTitan.ok).toBe(true);
    expect(repairTitan.costLockedJade).toBe(18);
    expect(repairTitan.wallet.jadeLocked).toBe(2);
  });

  it('Phần C Nhà & Nội thất: 10 nhà mới · LIMITED fail-closed · Ngọc nạp nhà cao cấp · kiểm tra hạ tầng trên server · bán lại 50% Xu', async () => {
    const kv = makeKv();
    const env = makeEnv(kv);
    const nowMs = Date.UTC(2026, 11, 3, 15, 0, 0);
    const tok = await signTestFirebaseJwt({
      sub: 'house_u1',
      iat: Math.floor(nowMs / 1000) - 60,
      exp: Math.floor(nowMs / 1000) + 3600,
    });
    const jwksFetch = makeJwksFetch();

    // 1. Trạng thái mặc định: sở hữu Lều Tranh Nhỏ, 2 nhà LIMITED mặc định ĐÓNG (fail-closed)
    const st0 = await (
      await handleHousingState(
        new Request('https://otp.yubao.online/housing/state', {
          method: 'GET',
          headers: { Authorization: `Bearer ${tok}`, Origin: 'https://yubao.online' },
        }),
        env,
        nowMs,
        jwksFetch,
      )
    ).json();
    expect(st0.ok).toBe(true);
    expect(st0.housing.activeHouseId).toBe('leu_tranh_nho');
    expect(st0.limitedOpen).toEqual({ nha_banh_gung: false, lau_den_long: false });

    // 2. Mua Máy Giặt khi đang ở Lều Tranh Nhỏ → server chặn (house-missing-water-hookup)
    const washerBlocked = await handleHousingBuyFurniture(
      makeAuthReq({ itemId: 'washer_front_load', xuBalance: 50000, currentAcCount: 0 }, tok),
      env,
      nowMs + 1000,
      jwksFetch,
    );
    expect(washerBlocked.status).toBe(400);
    expect((await washerBlocked.json()).error).toBe('house-missing-water-hookup');

    // 3. Mua Nhà Bánh Gừng LIMITED khi chưa mở sự kiện → 403 limited-closed
    const limClosed = await handleHousingBuyHouse(
      makeAuthReq({ houseId: 'nha_banh_gung', xuBalance: 0 }, tok),
      env,
      nowMs + 2000,
      jwksFetch,
    );
    expect(limClosed.status).toBe(403);
    expect((await limClosed.json()).error).toBe('limited-closed');

    // 4. Nạp 400 Ngọc Khóa (0 Ngọc nạp) → mua Căn Hộ Cao Cấp (240 Ngọc) bị chặn (paid-jade-required)
    await kv.put(
      'w2:billing:wallet:house_u1',
      JSON.stringify({ jadePaid: 0, jadeLocked: 400, jadeCoins: 400, freeJadeCoins: 400, orders: [] }),
    );
    const lockedBlocked = await handleHousingBuyHouse(
      makeAuthReq({ houseId: 'can_ho_cao_cap', xuBalance: 0 }, tok),
      env,
      nowMs + 3000,
      jwksFetch,
    );
    expect(lockedBlocked.status).toBe(400);
    expect((await lockedBlocked.json()).error).toBe('paid-jade-required');

    // 5. Làn 1.3: Mua Nhà Phố 2 Tầng khi KV có 0 Xu (dù client khai khống xuBalance = 999999) → BỊ CHẶN 400 insufficient-xu!
    const fakeXuHouse = await handleHousingBuyHouse(
      makeAuthReq({ houseId: 'nha_pho_2_tang', xuBalance: 999999 }, tok),
      env,
      nowMs + 3500,
      jwksFetch,
    );
    expect(fakeXuHouse.status).toBe(400);
    expect((await fakeXuHouse.json()).error).toBe('insufficient-xu');

    // Seed 60.000 Xu thật vào sổ cái server KV rồi mua Nhà Phố (45.000 Xu) → còn đúng 15.000 Xu
    const curHouseW = JSON.parse((await kv.get('w2:billing:wallet:house_u1')) || '{}');
    curHouseW.xuCoins = 60000;
    await kv.put('w2:billing:wallet:house_u1', JSON.stringify(curHouseW));

    const buyPho = await (
      await handleHousingBuyHouse(
        makeAuthReq({ houseId: 'nha_pho_2_tang', xuBalance: 0 }, tok),
        env,
        nowMs + 4000,
        jwksFetch,
      )
    ).json();
    expect(buyPho.ok).toBe(true);
    expect(buyPho.nextXuBalance).toBe(15000);
    expect(buyPho.housing.activeHouseId).toBe('nha_pho_2_tang');

    const buyWasher = await (
      await handleHousingBuyFurniture(
        makeAuthReq({ itemId: 'washer_front_load', xuBalance: 0, currentAcCount: 0 }, tok),
        env,
        nowMs + 5000,
        jwksFetch,
      )
    ).json();
    expect(buyWasher.ok).toBe(true);
    expect(buyWasher.nextXuBalance).toBe(10200);

    const sellWasher = await (
      await handleHousingSellFurniture(
        makeAuthReq({ entryUid: buyWasher.entryUid }, tok),
        env,
        nowMs + 6000,
        jwksFetch,
      )
    ).json();
    expect(sellWasher.ok).toBe(true);
    expect(sellWasher.refundXu).toBe(2400);
    expect(sellWasher.nextXuBalance).toBe(12600);

    // 6. Mua Biệt Thự Biển (650 Ngọc nạp) → mở không gian Piano → mua Piano Cơ (85 Ngọc, dùng Ngọc Khóa OK!) → chặn bán lại Piano Ngọc!
    await kv.put(
      'w2:billing:wallet:house_u1',
      JSON.stringify({ xuCoins: 10000, jadePaid: 700, jadeLocked: 100, jadeCoins: 800, freeJadeCoins: 100, orders: [] }),
    );
    const buyVilla = await (
      await handleHousingBuyHouse(makeAuthReq({ houseId: 'biet_thu_bien', xuBalance: 0 }, tok), env, nowMs + 7000, jwksFetch)
    ).json();
    expect(buyVilla.ok).toBe(true);
    expect(buyVilla.wallet.jadePaid).toBe(50);

    const buyPiano = await (
      await handleHousingBuyFurniture(
        makeAuthReq({ itemId: 'piano_grand_concert', xuBalance: 0, currentAcCount: 0 }, tok),
        env,
        nowMs + 8000,
        jwksFetch,
      )
    ).json();
    expect(buyPiano.ok).toBe(true);
    expect(buyPiano.lockedUsed).toBe(85);
    expect(buyPiano.paidUsed).toBe(0);
    expect(buyPiano.wallet.jadeLocked).toBe(15);

    const sellPianoBlocked = await handleHousingSellFurniture(
      makeAuthReq({ entryUid: buyPiano.entryUid }, tok),
      env,
      nowMs + 9000,
      jwksFetch,
    );
    expect(sellPianoBlocked.status).toBe(400);
    expect((await sellPianoBlocked.json()).error).toBe('jade-item-unsellable');

    // 7. Mua gói bề mặt 3 lớp & lưu layout
    const buySurf = await (
      await handleHousingBuySurface(makeAuthReq({ packId: 'surf_bien_xanh', xuBalance: 10000 }, tok), env, nowMs + 10000, jwksFetch)
    ).json();
    expect(buySurf.ok).toBe(true);
    expect(buySurf.nextXuBalance).toBe(5800);

    const saveLay = await (
      await handleHousingSaveLayout(
        makeAuthReq({ activeHouseId: 'nha_pho_2_tang', layouts: {} }, tok),
        env,
        nowMs + 11000,
        jwksFetch,
      )
    ).json();
    expect(saveLay.ok).toBe(true);
    expect(saveLay.housing.activeHouseId).toBe('nha_pho_2_tang');

    // 8. Lưu & kiểm tra bằng chứng chấp nhận Điều khoản & Quy định v1.1 trên server Worker/KV
    const stBefore = await (
      await handleLegalStatus(
        new Request('https://otp.yubao.online/legal/status', {
          method: 'GET',
          headers: { Authorization: `Bearer ${tok}`, Origin: 'https://yubao.online' },
        }),
        env,
        nowMs + 12000,
        jwksFetch,
      )
    ).json();
    expect(stBefore.accepted).toBe(false);

    const accRes = await (
      await handleLegalAccept(makeAuthReq({ version: '1.1' }, tok), env, nowMs + 13000, jwksFetch)
    ).json();
    expect(accRes.ok).toBe(true);
    expect(accRes.uid).toBe('house_u1');
    expect(accRes.version).toBe('1.1');

    const stAfter = await (
      await handleLegalStatus(
        new Request('https://otp.yubao.online/legal/status', {
          method: 'GET',
          headers: { Authorization: `Bearer ${tok}`, Origin: 'https://yubao.online' },
        }),
        env,
        nowMs + 14000,
        jwksFetch,
      )
    ).json();
    expect(stAfter.accepted).toBe(true);
    expect(stAfter.version).toBe('1.1');
  });

  it('F2: /safety/report lưu báo cáo kèm đoạn chat vào KV và /safety/admin/reports đọc được khi có ADMIN_SECRET', async () => {
    const kv = makeKv();
    const env = {
      OTP_KV: kv,
      ADMIN_SECRET: 'super-admin-test-secret',
      ALLOWED_ORIGINS: 'https://yubao.online',
    };
    const nowMs = Date.UTC(2026, 11, 4, 8, 0, 0);

    const postRes = await handleSafetySubmitReport(
      new Request('https://otp.yubao.online/safety/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://yubao.online', 'CF-Connecting-IP': '1.2.3.4' },
        body: JSON.stringify({
          ticketId: 'AUTO-RPT-TEST1',
          kind: 'auto_chat_mod',
          reporterName: 'Người chơi A',
          targetOrCategory: 'Người chơi A',
          reason: 'grooming_lure',
          details: 'Vi phạm lần 3 tự động khóa chat 24 giờ',
          sceneName: 'Quảng Trường Ngọc Bảo',
          channel: 'near',
          chatContext: ['cho anh zalo đi em', 'gặp riêng nha em'],
          muteDurationMs: 86_400_000,
        }),
      }),
      env,
      nowMs,
    );
    expect(postRes.status).toBe(200);
    const postJson = await postRes.json();
    expect(postJson.ok).toBe(true);
    expect(postJson.id).toBe('AUTO-RPT-TEST1');

    // Không có Admin Secret → bị từ chối 401
    const unauth = await handleSafetyAdminListReports(
      new Request('https://otp.yubao.online/safety/admin/reports', { method: 'GET' }),
      env,
    );
    expect(unauth.status).toBe(401);

    // Có Admin Secret đúng → quản trị đọc được đủ báo cáo + đoạn chat
    const authRes = await handleSafetyAdminListReports(
      new Request('https://otp.yubao.online/safety/admin/reports?kind=auto_chat_mod', {
        method: 'GET',
        headers: { 'X-Admin-Secret': 'super-admin-test-secret' },
      }),
      env,
    );
    expect(authRes.status).toBe(200);
    const authJson = await authRes.json();
    expect(authJson.ok).toBe(true);
    expect(authJson.count).toBe(1);
    expect(authJson.reports[0].id).toBe('AUTO-RPT-TEST1');
    expect(authJson.reports[0].chatContext).toEqual(['cho anh zalo đi em', 'gặp riêng nha em']);
  });

  it('Làn 1.1 PoC (N-001): Salon đổi giới tính trừ 99 Ngọc NẠP trực tiếp trên KV (3 vòng từ 200 Ngọc nạp + 150 Ngọc Khóa → vòng 3 bị chặn, Ngọc Khóa giữ nguyên 150)', async () => {
    const kv = makeKv();
    const env = makeEnv(kv);
    const jwksFetch = makeJwksFetch();
    const nowMs = Date.UTC(2026, 11, 4, 8, 30, 0);
    const tok = await signTestFirebaseJwt({
      sub: 'salon_u1',
      iat: Math.floor(nowMs / 1000) - 60,
      exp: Math.floor(nowMs / 1000) + 3600,
    });

    await kv.put(
      'w2:billing:wallet:salon_u1',
      JSON.stringify({ xuCoins: 0, jadePaid: 200, jadeLocked: 150, jadeCoins: 350, freeJadeCoins: 150, orders: [] }),
    );

    // Vòng 1: 200 -> 101 Ngọc nạp, Ngọc Khóa nguyên 150
    const r1 = await handleSalonGenderChange(makeAuthReq({ targetGender: 'male' }, tok), env, nowMs, jwksFetch);
    expect(r1.status).toBe(200);
    const b1 = await r1.json();
    expect(b1.paidUsed).toBe(99);
    expect(b1.lockedUsed).toBe(0);
    expect(b1.jadePaid).toBe(101);
    expect(b1.jadeLocked).toBe(150);

    // Vòng 2: 101 -> 2 Ngọc nạp, Ngọc Khóa nguyên 150
    const r2 = await handleSalonGenderChange(makeAuthReq({ targetGender: 'female' }, tok), env, nowMs + 1000, jwksFetch);
    expect(r2.status).toBe(200);
    const b2 = await r2.json();
    expect(b2.jadePaid).toBe(2);
    expect(b2.jadeLocked).toBe(150);

    // Vòng 3: chỉ còn 2 Ngọc nạp (dù có 150 Ngọc Khóa) → BỊ CHẶN 400 paid-jade-required!
    const r3 = await handleSalonGenderChange(makeAuthReq({ targetGender: 'male' }, tok), env, nowMs + 2000, jwksFetch);
    expect(r3.status).toBe(400);
    const b3 = await r3.json();
    expect(b3.error).toBe('paid-jade-required');
    expect(b3.jadePaid).toBe(2);
    expect(b3.jadeLocked).toBe(150);

    // Mở Sổ Mùa đọc lại ví server GET /billing/wallet → số dư vẫn là 2 Ngọc nạp (KHÔNG BAO GIỜ hoàn về 200!)
    const wRes = await handleBillingGetWallet(makeAuthReq(null, tok, 'GET'), env, nowMs + 3000, jwksFetch);
    const wJson = await wRes.json();
    expect(wJson.wallet.jadePaid).toBe(2);
    expect(wJson.wallet.jadeLocked).toBe(150);
  });

  it('Làn 2 PoC (N-006): /economy/claim-daily-activity khóa theo uid + giờ VN xuyên trình duyệt (Bệnh viện 1/ngày → lần 2 trả 409)', async () => {
    const kv = makeKv();
    const env = makeEnv(kv);
    const jwksFetch = makeJwksFetch();
    const nowMs = Date.UTC(2026, 11, 4, 9, 0, 0);
    const tok = await signTestFirebaseJwt({
      sub: 'daily_u1',
      iat: Math.floor(nowMs / 1000) - 60,
      exp: Math.floor(nowMs / 1000) + 3600,
    });

    const first = await handleClaimDailyActivity(
      makeAuthReq({ activityKey: 'hospital_pill' }, tok),
      env,
      nowMs,
      jwksFetch,
    );
    expect(first.status).toBe(200);
    const fJson = await first.json();
    expect(fJson.rewardXu).toBe(20);
    expect(fJson.xuCoins).toBe(20);

    // Đăng nhập cùng uid trên trình duyệt khác trong cùng ngày → bị chặn 409 daily-limit-reached
    const second = await handleClaimDailyActivity(
      makeAuthReq({ activityKey: 'hospital_pill' }, tok),
      env,
      nowMs + 5000,
      jwksFetch,
    );
    expect(second.status).toBe(409);
    expect((await second.json()).error).toBe('daily-limit-reached');
  });

  it('Làn 3.2 PoC (N-010): vi phạm PII/gạ gẫm tích lũy trên server KV → lần 3 khóa chat 24h + tự gửi báo cáo quản trị + đọc lại còn nguyên án', async () => {
    const kv = makeKv();
    const env = { ...makeEnv(kv), ADMIN_SECRET: 'admin-sec-lane3' };
    const jwksFetch = makeJwksFetch();
    const nowMs = Date.UTC(2026, 11, 4, 10, 0, 0);
    const tok = await signTestFirebaseJwt({
      sub: 'chat_violator_1',
      iat: Math.floor(nowMs / 1000) - 60,
      exp: Math.floor(nowMs / 1000) + 3600,
    });

    for (let i = 1; i <= 3; i++) {
      const r = await handleSafetyChatViolation(
        makeAuthReq({ reason: 'grooming_lure', channel: 'dm', sample: `mau ga gam ${i}`, sceneName: 'Quảng Trường' }, tok),
        env,
        nowMs + i * 2000,
        jwksFetch,
      );
      expect(r.status).toBe(200);
      const j = await r.json();
      if (i < 3) {
        expect(j.muted).toBe(false);
        expect(j.severeViolations).toBe(i);
      } else {
        expect(j.muted).toBe(true);
        expect(j.autoReportId).toMatch(/^AUTO-SRV-/);
      }
    }

    // Tải lại trang / thiết bị mới gọi /safety/chat-status → án khóa 24h vẫn còn nguyên!
    const stRes = await handleSafetyChatStatus(
      makeAuthReq(null, tok, 'GET'),
      env,
      nowMs + 10_000,
      jwksFetch,
    );
    const stJson = await stRes.json();
    expect(stJson.mutedRemainingMs).toBeGreaterThan(23 * 3600_000);

    // Quản trị đọc /safety/admin/reports thấy ngay báo cáo tự động kèm đoạn chat!
    const adminRes = await handleSafetyAdminListReports(
      new Request('https://otp.yubao.online/safety/admin/reports', {
        method: 'GET',
        headers: { 'X-Admin-Secret': 'admin-sec-lane3' },
      }),
      env,
    );
    const adminJson = await adminRes.json();
    expect(adminJson.count).toBe(1);
    expect(adminJson.reports[0].chatContext.length).toBe(3);
  });

  it('Làn 4 PoC (N-007 — NĐ 147/2024): khai ngày sinh <18t trên Worker KV → đếm giờ chơi dừng đúng 60 phút/ngày giờ VN, qua ngày mới mở lại', async () => {
    const kv = makeKv();
    const env = makeEnv(kv);
    const jwksFetch = makeJwksFetch();
    const nowMs = Date.UTC(2026, 11, 4, 10, 0, 0);
    const tok = await signTestFirebaseJwt({
      sub: 'teen_nd147',
      iat: Math.floor(nowMs / 1000) - 60,
      exp: Math.floor(nowMs / 1000) + 3600,
    });

    // Lưu hồ sơ tuổi 16 (sinh 2010-01-15) + SĐT VN
    const saveRes = await handleComplianceSaveProfile(
      makeAuthReq({ fullName: 'Trần Minh Khôi', dobYmd: '2010-01-15', phoneVn: '0912345678' }, tok),
      env,
      nowMs,
      jwksFetch,
    );
    expect(saveRes.status).toBe(200);
    expect((await saveRes.json()).profile.ageTier).toBe('age16to17');

    // Gửi 30 heartbeat × 120s = 3600s (60 phút) → đúng phút 60 trả blocked = true!
    let lastHb;
    for (let i = 0; i < 30; i++) {
      const r = await handleComplianceHeartbeat(
        makeAuthReq({ deltaSeconds: 120 }, tok),
        env,
        nowMs + i * 1000,
        jwksFetch,
      );
      lastHb = await r.json();
    }
    expect(lastHb.usedSeconds).toBe(3600);
    expect(lastHb.blocked).toBe(true);
    expect(lastHb.remainingSeconds).toBe(0);

    // Kiểm GET /compliance/profile trả về blocked = true
    const getRes = await handleComplianceGetProfile(makeAuthReq(null, tok, 'GET'), env, nowMs + 40_000, jwksFetch);
    expect((await getRes.json()).blocked).toBe(true);

    // Qua ngày VN mới → blocked = false
    const nextDayMs = nowMs + 86_400_000;
    const tokNext = await signTestFirebaseJwt({
      sub: 'teen_nd147',
      iat: Math.floor(nextDayMs / 1000) - 60,
      exp: Math.floor(nextDayMs / 1000) + 3600,
    });
    const nextRes = await handleComplianceGetProfile(makeAuthReq(null, tokNext, 'GET'), env, nextDayMs, jwksFetch);
    expect((await nextRes.json()).blocked).toBe(false);
  });

  it('Phase 4 — Điểm danh tháng (chống nhận trùng ngày VN) & Nhiệm vụ Hằng ngày/Tuần hợp nhất phía server', async () => {
    const kv = makeKv();
    const env = makeEnv(kv);
    const jwksFetch = makeJwksFetch();
    const nowMs = Date.UTC(2026, 11, 5, 10, 0, 0);
    const tok = await signTestFirebaseJwt({
      sub: 'social_quest_user',
      iat: Math.floor(nowMs / 1000) - 60,
      exp: Math.floor(nowMs / 1000) + 3600,
    });

    // 1. Điểm danh ngày 1 thành công, gọi lại cùng ngày bị chặn 409
    const st0 = await handleSocialCheckinState(makeAuthReq(null, tok, 'GET'), env, nowMs, jwksFetch);
    expect((await st0.json()).checkedToday).toBe(false);

    const cl1 = await handleSocialCheckinClaim(makeAuthReq({}, tok), env, nowMs + 1000, jwksFetch);
    expect(cl1.status).toBe(200);
    const cl1Json = await cl1.json();
    expect(cl1Json.dayNumber).toBe(1);
    expect(cl1Json.rewardXu).toBeGreaterThan(0);

    const dup = await handleSocialCheckinClaim(makeAuthReq({}, tok), env, nowMs + 2000, jwksFetch);
    expect(dup.status).toBe(409);

    // 2. Nhiệm vụ chưa đủ tiến độ không được claim (400)
    const earlyClaim = await handleSocialQuestsClaim(makeAuthReq({ questId: 'dq_explore' }, tok), env, nowMs + 3000, jwksFetch);
    expect(earlyClaim.status).toBe(400);

    // 3. Ghi tiến độ 2/2 -> claim thành công -> claim lại bị chặn 409
    const p1 = await handleSocialQuestsProgress(makeAuthReq({ questId: 'dq_explore', delta: 2 }, tok), env, nowMs + 4000, jwksFetch);
    expect(p1.status).toBe(200);
    expect((await p1.json()).progress).toBe(2);

    const qClaim = await handleSocialQuestsClaim(makeAuthReq({ questId: 'dq_explore' }, tok), env, nowMs + 5000, jwksFetch);
    expect(qClaim.status).toBe(200);
    const qClaimJson = await qClaim.json();
    expect(qClaimJson.rewardXu).toBe(25);
    expect(qClaimJson.wallet.xuCoins).toBeGreaterThanOrEqual(cl1Json.rewardXu + 25);

    const qDup = await handleSocialQuestsClaim(makeAuthReq({ questId: 'dq_explore' }, tok), env, nowMs + 6000, jwksFetch);
    expect(qDup.status).toBe(409);

    const qState = await handleSocialQuestsState(makeAuthReq(null, tok, 'GET'), env, nowMs + 7000, jwksFetch);
    const qStateJson = await qState.json();
    expect(qStateJson.quests.find((q) => q.id === 'dq_explore')?.claimed).toBe(true);
  });
});
