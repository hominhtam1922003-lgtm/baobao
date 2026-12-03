// ============================================================================
// Yubao OTP Worker — gửi + kiểm MÃ XÁC NHẬN 6 SỐ qua email cho đăng ký.
//
// Vì sao có Worker này: Firebase Auth chỉ gửi LINK xác nhận, không gửi
// mã số. Hệ thống mã chạy SONG SONG ở tầng app:
//   app → POST /send-code  {email}        → Worker sinh mã, gửi thư (Resend)
//   app → POST /verify-code {email, code} → Worker kiểm mã, trả token đã ký
//   app ghi cờ "đã xác minh bằng mã" vào Firestore của chính user đó.
//
// Bảo mật:
// - KHÔNG lưu mã thô — chỉ lưu HMAC-SHA256(HMAC_SECRET, email + ':' + code).
// - Mã sống 10 phút, dùng 1 lần, sai quá 5 lần tự huỷ.
// - Chống spam: mỗi email 1 mã / 60 giây, tối đa 5 mã / ngày; mỗi IP bị
//   giới hạn số yêu cầu theo giờ. Riêng nút "Gửi lại mã": tối đa 3 lần
//   gửi lại trong cửa sổ 30 phút kể từ mã đầu — hết lượt thì khoá gửi
//   tới khi cửa sổ qua (lỗi resend-limit kèm retryAfterSeconds).
// - Token sau khi đúng mã: payload {email, exp} ký HMAC, hạn 15 phút.
// - CORS: chỉ origin trong ALLOWED_ORIGINS (mặc định https://yubao.online).
//
// Secrets (đặt bằng `wrangler secret put`, TUYỆT ĐỐI không ghi vào repo):
// - RESEND_API_KEY  — key của Resend để gửi thư.
// - HMAC_SECRET     — chuỗi ngẫu nhiên dài để băm mã + ký token.
// - TURNSTILE_SECRET_KEY — secret key của Turnstile widget (endpoint
//   POST /verify-turnstile kiểm token chống bot cho form đăng ký).
// Bindings / vars: OTP_KV (KV namespace), MAIL_FROM, ALLOWED_ORIGINS.
// Xem README.md trong thư mục này để triển khai từng bước.
// ============================================================================

export const CODE_TTL_SECONDS = 600; // mã sống 10 phút
export const RESEND_COOLDOWN_SECONDS = 60; // 1 mã / 60 giây / email
export const MAX_CODES_PER_DAY = 5; // tối đa 5 mã / ngày / email
export const MAX_ATTEMPTS = 5; // sai 5 lần huỷ mã
export const MAX_SENDS_PER_IP_HOUR = 30; // giới hạn thô theo IP
export const MAX_RESENDS = 3; // tối đa 3 lần GỬI LẠI trong 1 cửa sổ
export const RESEND_WINDOW_SECONDS = 1800; // cửa sổ gửi lại: 30 phút từ mã đầu
export const TOKEN_TTL_SECONDS = 900; // token xác nhận sống 15 phút
export const MAX_JSON_BODY_BYTES = 32_768; // chặn payload quá lớn gây cạn bộ nhớ
export const MAX_ORDERS_PER_USER_HOUR = 10; // chống spam tạo đơn đốt quota KV/PayOS
export const MAX_GIFT_ATTEMPTS_PER_USER_HOUR = 15; // chống dò brute-force mã quà tặng theo uid
export const MAX_GIFT_ATTEMPTS_PER_IP_HOUR = 30; // chống dò brute-force mã quà tặng theo IP
export const MAX_SHOP_PURCHASES_PER_USER_HOUR = 60; // chống spam ghi KV trên /shop/validate-purchase

// Khóa tuần tự theo key trong phạm vi 1 isolate Worker để chặn race-condition / double-spend
// khi nhiều request đồng thời đánh vào cùng 1 ví/đơn hàng trên cùng PoP.
// (Lưu ý: để nguyên tử tuyệt đối đa-PoP khi scale lớn, nên nâng cấp sổ cái KV sang Durable Objects / D1.)
const inFlightLocks = new Map();
async function withKeyLock(key, fn) {
  const prev = inFlightLocks.get(key) || Promise.resolve();
  let release;
  const current = new Promise((resolve) => {
    release = resolve;
  });
  const tail = prev.then(() => current);
  inFlightLocks.set(key, tail);
  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (inFlightLocks.get(key) === tail) {
      inFlightLocks.delete(key);
    }
  }
}

function utcYmdh(nowMs) {
  const d = new Date(nowMs);
  return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}${String(d.getUTCHours()).padStart(2, '0')}`;
}

const hasOwn = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

function safeJsonParse(raw) {
  if (typeof raw !== 'string' || !raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

const DEFAULT_ALLOWED_ORIGINS = ['https://yubao.online'];
const DEFAULT_MAIL_FROM = 'Yubao <no-reply@yubao.online>';
const DEFAULT_FIREBASE_PROJECT_ID = 'baobao-b23ad';
const FIREBASE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

let cachedJwks = null; // { keys: JWK[], expiresAtMs: number, fetchedAtMs: number }

// ---------- Tiện ích thuần (có test) ----------

export function normalizeEmail(raw) {
  return String(raw ?? '').trim().toLowerCase();
}

export function isValidEmail(email) {
  return (
    typeof email === 'string' &&
    email.length >= 3 &&
    email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  );
}

/** Sinh mã 6 số bằng crypto, loại bỏ thiên lệch modulo bằng rejection sampling. */
export function generateCode() {
  const LIMIT = 4_294_000_000; // bội lớn nhất của 1_000_000 nhỏ hơn 2^32
  const buf = new Uint32Array(1);
  let v;
  do {
    crypto.getRandomValues(buf);
    v = buf[0];
  } while (v >= LIMIT);
  return String(v % 1_000_000).padStart(6, '0');
}

function toHex(bytes) {
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function hmacKey(secret) {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
}

export async function hmacHex(secret, message) {
  const key = await hmacKey(secret);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return toHex(sig);
}

/** Hash lưu xuống KV cho một mã — keyed hash, không có secret thì không dò ngược được. */
export function hashCode(secret, email, code) {
  return hmacHex(secret, `code:${email}:${code}`);
}

/** So sánh hằng-thời-gian cho 2 chuỗi hex cùng độ dài. */
export function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** So sánh secret độ dài bất kỳ bằng SHA-256 cố định 32 byte để không lộ độ dài qua timing. */
async function timingSafeEqualSecret(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  const enc = new TextEncoder();
  const [da, db] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  return timingSafeEqual(toHex(da), toHex(db));
}

function b64urlEncode(str) {
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Token xác nhận ngắn hạn sau khi nhập đúng mã: "<payloadB64url>.<sigHex>". */
export async function signVerifyToken(secret, email, nowMs) {
  const payload = b64urlEncode(
    JSON.stringify({ email, exp: Math.floor(nowMs / 1000) + TOKEN_TTL_SECONDS }),
  );
  const sigHex = await hmacHex(secret, `token:${payload}`);
  return `${payload}.${sigHex}`;
}

// ---------- KV keys ----------

const emailKeyPart = (email) => encodeURIComponent(email);
const codeKey = (email) => `code:${emailKeyPart(email)}`;
const cooldownKey = (email) => `cd:${emailKeyPart(email)}`;
const resendKey = (email) => `rsnd:${emailKeyPart(email)}`;
const dayKey = (email, nowMs) => {
  const d = new Date(nowMs);
  const ymd = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
  return `day:${emailKeyPart(email)}:${ymd}`;
};
const ipKey = (ip, nowMs) => {
  const d = new Date(nowMs);
  const ymdh = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}${String(d.getUTCHours()).padStart(2, '0')}`;
  return `ip:${ip}:${ymdh}`;
};

// ---------- HTTP helpers ----------

function allowedOrigins(env) {
  const raw = (env && env.ALLOWED_ORIGINS) || '';
  const list = raw.split(',').map((s) => s.trim()).filter(Boolean);
  return list.length ? list : DEFAULT_ALLOWED_ORIGINS;
}

function corsHeaders(request, env) {
  const origin = request.headers.get('Origin') || '';
  if (!allowedOrigins(env).includes(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function jsonResponse(request, env, status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Cache-Control': 'no-store',
      ...corsHeaders(request, env),
    },
  });
}

async function readJson(request) {
  try {
    const contentLen = Number(request.headers.get('Content-Length') || 0);
    if (Number.isFinite(contentLen) && contentLen > MAX_JSON_BODY_BYTES) {
      return null;
    }
    const text = await request.text();
    if (!text || text.length > MAX_JSON_BODY_BYTES) return null;
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

// ---------- Gửi thư qua Resend ----------

export function buildMail(email, code, from) {
  const subject = `Mã xác nhận Yubao của bạn: ${code}`;
  const text = [
    'Chào bạn,',
    '',
    `Mã xác nhận đăng ký Yubao của bạn là: ${code}`,
    '',
    'Mã có hiệu lực 10 phút. Nhập mã này vào trang đăng ký để kích hoạt tài khoản.',
    'Nếu bạn không đăng ký Yubao, cứ bỏ qua thư này.',
    '',
    '— Đội Yubao (yubao.online)',
  ].join('\n');
  const html = `<!doctype html><html><body style="margin:0;padding:24px;background:#FFFBF3;font-family:Arial,sans-serif;color:#333;">
  <div style="max-width:480px;margin:0 auto;background:#fff;border-radius:16px;padding:28px;border:1px solid #f0e2d0;">
    <div style="text-align:center;margin-bottom:12px;"><img src="https://yubao.online/bao/bao-chao.webp" alt="Yubao" width="96" style="width:96px;height:auto;display:inline-block;"></div>
    <div style="font-size:20px;font-weight:800;margin-bottom:8px;">Chào bạn! 🐼</div>
    <p style="font-size:15px;line-height:1.6;margin:0 0 16px;">Mã xác nhận đăng ký <strong>Yubao</strong> của bạn là:</p>
    <div style="font-size:40px;font-weight:800;letter-spacing:6px;white-space:nowrap;text-align:center;background:#FFF3E2;border-radius:12px;padding:18px 8px;color:#E8590C;">${code}</div>
    <p style="font-size:14px;line-height:1.6;margin:16px 0 0;">Mã có hiệu lực <strong>10 phút</strong>. Nhập mã này vào trang đăng ký để kích hoạt tài khoản.</p>
    <p style="font-size:13px;color:#888;line-height:1.6;margin:12px 0 0;">Nếu bạn không đăng ký Yubao, cứ bỏ qua thư này.</p>
  </div>
</body></html>`;
  return { from, to: [email], subject, text, html };
}

async function sendMailViaResend(env, email, code, fetchImpl) {
  const res = await fetchImpl('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(buildMail(email, code, env.MAIL_FROM || DEFAULT_MAIL_FROM)),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`resend/${res.status}:${detail.slice(0, 200)}`);
  }
  return res.json().catch(() => ({}));
}

// ---------- Handlers (export để test) ----------

export async function handleSendCode(request, env, nowMs = Date.now(), fetchImpl = fetch) {
  const body = await readJson(request);
  const email = normalizeEmail(body?.email);
  if (!isValidEmail(email)) {
    return jsonResponse(request, env, 400, { ok: false, error: 'invalid-email' });
  }
  if (!env.OTP_KV || !env.RESEND_API_KEY || !env.HMAC_SECRET) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const kv = env.OTP_KV;
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';

  return withKeyLock(`otp:${email}`, async () => {
    // Giới hạn theo IP (chống quét hàng loạt).
    const iKey = ipKey(ip, nowMs);
    const ipCount = Number((await kv.get(iKey)) || 0);
    if (ipCount >= MAX_SENDS_PER_IP_HOUR) {
      return jsonResponse(request, env, 429, { ok: false, error: 'ip-rate-limit' });
    }

    // Giới hạn GỬI LẠI: trong cửa sổ 30 phút từ mã đầu, chỉ thêm 3 lần
    // gửi lại. Hết lượt → khoá tới khi cửa sổ qua. Bản ghi sống độc lập
    // với mã (mã hết hạn không xoá bộ đếm); nhập đúng mã thì xoá bộ đếm.
    let resendRec = null;
    const rsndRaw = await kv.get(resendKey(email));
    if (rsndRaw) {
      try {
        resendRec = JSON.parse(rsndRaw);
      } catch {
        resendRec = null;
      }
    }
    if (resendRec && nowMs - Number(resendRec.firstAt) >= RESEND_WINDOW_SECONDS * 1000) {
      resendRec = null; // cửa sổ đã qua — tính như phiên gửi mới
    }
    if (resendRec && Number(resendRec.count) >= MAX_RESENDS) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((Number(resendRec.firstAt) + RESEND_WINDOW_SECONDS * 1000 - nowMs) / 1000),
      );
      return jsonResponse(request, env, 429, {
        ok: false,
        error: 'resend-limit',
        retryAfter: retryAfterSeconds,
        retryAfterSeconds,
      });
    }

    // Cooldown 60 giây / email.
    const cdRaw = await kv.get(cooldownKey(email));
    if (cdRaw) {
      const elapsed = Math.floor((nowMs - Number(cdRaw)) / 1000);
      const retryAfter = Math.max(1, RESEND_COOLDOWN_SECONDS - elapsed);
      if (elapsed < RESEND_COOLDOWN_SECONDS) {
        return jsonResponse(request, env, 429, {
          ok: false,
          error: 'cooldown',
          retryAfter,
          retryAfterSeconds: retryAfter,
        });
      }
    }

    // Tối đa 5 mã / ngày / email.
    const dKey = dayKey(email, nowMs);
    const dayCount = Number((await kv.get(dKey)) || 0);
    if (dayCount >= MAX_CODES_PER_DAY) {
      return jsonResponse(request, env, 429, { ok: false, error: 'daily-limit' });
    }

    const code = generateCode();
    const record = {
      h: await hashCode(env.HMAC_SECRET, email, code),
      exp: nowMs + CODE_TTL_SECONDS * 1000,
      att: 0,
    };
    await kv.put(codeKey(email), JSON.stringify(record), { expirationTtl: CODE_TTL_SECONDS });
    try {
      await sendMailViaResend(env, email, code, fetchImpl);
    } catch (e) {
      // Gửi thư hỏng thì huỷ mã vừa lưu — người dùng gửi lại sẽ có mã mới sạch.
      await kv.delete(codeKey(email));
      return jsonResponse(request, env, 502, { ok: false, error: 'mail-send-failed' });
    }
    await kv.put(cooldownKey(email), String(nowMs), { expirationTtl: RESEND_COOLDOWN_SECONDS });
    await kv.put(dKey, String(dayCount + 1), { expirationTtl: 90_000 });
    await kv.put(iKey, String(ipCount + 1), { expirationTtl: 3_700 });
    // Cập nhật bộ đếm gửi lại: phiên mới → count 0; gửi lại → count + 1.
    const newResendRec = resendRec
      ? { count: Number(resendRec.count) + 1, firstAt: Number(resendRec.firstAt), lastAt: nowMs }
      : { count: 0, firstAt: nowMs, lastAt: nowMs };
    await kv.put(resendKey(email), JSON.stringify(newResendRec), {
      expirationTtl: RESEND_WINDOW_SECONDS,
    });
    return jsonResponse(request, env, 200, {
      ok: true,
      ttlSeconds: CODE_TTL_SECONDS,
      resendsLeft: MAX_RESENDS - newResendRec.count,
    });
  });
}

export async function handleVerifyCode(request, env, nowMs = Date.now()) {
  const body = await readJson(request);
  const email = normalizeEmail(body?.email);
  const code = String(body?.code ?? '').trim();
  if (!isValidEmail(email) || !/^\d{6}$/.test(code)) {
    return jsonResponse(request, env, 400, { ok: false, error: 'invalid-input' });
  }
  if (!env.OTP_KV || !env.HMAC_SECRET) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const kv = env.OTP_KV;
  return withKeyLock(`otp:${email}`, async () => {
    const raw = await kv.get(codeKey(email));
    if (!raw) {
      return jsonResponse(request, env, 400, { ok: false, error: 'code-expired' });
    }
    let record;
    try {
      record = JSON.parse(raw);
    } catch {
      await kv.delete(codeKey(email));
      return jsonResponse(request, env, 400, { ok: false, error: 'code-expired' });
    }
    if (nowMs > record.exp) {
      await kv.delete(codeKey(email));
      return jsonResponse(request, env, 400, { ok: false, error: 'code-expired' });
    }
    const candidate = await hashCode(env.HMAC_SECRET, email, code);
    if (!timingSafeEqual(candidate, record.h)) {
      const att = (record.att || 0) + 1;
      if (att >= MAX_ATTEMPTS) {
        await kv.delete(codeKey(email));
        return jsonResponse(request, env, 400, { ok: false, error: 'too-many-attempts' });
      }
      const remainTtl = Math.max(60, Math.ceil((record.exp - nowMs) / 1000));
      await kv.put(codeKey(email), JSON.stringify({ ...record, att }), { expirationTtl: remainTtl });
      return jsonResponse(request, env, 400, {
        ok: false,
        error: 'wrong-code',
        attemptsLeft: MAX_ATTEMPTS - att,
      });
    }
    // Đúng mã: huỷ ngay (dùng 1 lần), xoá bộ đếm gửi lại, rồi cấp token.
    await kv.delete(codeKey(email));
    await kv.delete(resendKey(email));
    const token = await signVerifyToken(env.HMAC_SECRET, email, nowMs);
    return jsonResponse(request, env, 200, {
      ok: true,
      token,
      expiresInSeconds: TOKEN_TTL_SECONDS,
    });
  });
}

// ---------- Cloudflare Turnstile (chống bot cho form đăng ký) ----------

// App nhúng widget Turnstile → người dùng thao tác xong widget cho 1 token →
// app gửi token sang đây TRƯỚC khi tạo tài khoản. Worker gọi siteverify
// bằng TURNSTILE_SECRET_KEY (secret, chỉ nằm ở Worker) rồi trả ok hay không.
// Token Turnstile dùng 1 lần và hết hạn sau ~5 phút — kiểm ở phía Cloudflare.
export const TURNSTILE_SITEVERIFY_URL =
  'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export async function handleVerifyTurnstile(request, env, fetchImpl = fetch) {
  const body = await readJson(request);
  const token = String(body?.token ?? '').trim();
  if (!token) {
    return jsonResponse(request, env, 400, { ok: false, error: 'missing-token' });
  }
  if (!env.TURNSTILE_SECRET_KEY) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const form = new URLSearchParams();
  form.set('secret', env.TURNSTILE_SECRET_KEY);
  form.set('response', token);
  const ip = request.headers.get('CF-Connecting-IP');
  if (ip) form.set('remoteip', ip);
  let result;
  try {
    const res = await fetchImpl(TURNSTILE_SITEVERIFY_URL, { method: 'POST', body: form });
    result = await res.json();
  } catch {
    return jsonResponse(request, env, 502, { ok: false, error: 'siteverify-failed' });
  }
  if (result && result.success === true) {
    return jsonResponse(request, env, 200, { ok: true });
  }
  return jsonResponse(request, env, 200, {
    ok: false,
    error: 'turnstile-rejected',
    errorCodes: (result && result['error-codes']) || [],
  });
}

// ---------- Shop API (Giai đoạn 4 — chống gian lận Xu / Giftcode phía Server) ----------

/**
 * Bảng giá gốc phía server đồng bộ 100% đủ 70/70 món với `src/services/shopCatalog.ts`
 * (không bao giờ tin giá client gửi lên).
 * currency: 'xu' (Xu Tre học miễn phí) hoặc 'ngoc' (Ngọc Tre / Study Pass).
 */
export const SHOP_ITEM_CATALOG = Object.freeze({
  'bamboo-hat': { price: 50, currency: 'xu' },
  'sakura-bow': { price: 100, currency: 'xu' },
  'tea-beret': { price: 220, currency: 'xu' },
  'bunny-ears': { price: 280, currency: 'xu' },
  'chef-hat': { price: 340, currency: 'xu' },
  'explorer-cap': { price: 450, currency: 'xu' },
  'grad-cap': { price: 550, currency: 'xu' },
  'crown': { price: 3000, currency: 'xu', jadePrice: 60 },
  'red-scarf': { price: 90, currency: 'xu' },
  'peach-hoodie': { price: 260, currency: 'xu' },
  'mint-sweater': { price: 320, currency: 'xu' },
  'school-uniform': { price: 450, currency: 'xu' },
  'tang-suit': { price: 750, currency: 'xu' },
  'panda-hoodie': { price: 390, currency: 'xu' },
  'raincoat': { price: 460, currency: 'xu' },
  'red-tang-top': { price: 340, currency: 'xu' },
  'bamboo-cape': { price: 1900, currency: 'xu' },
  'heart-blush': { price: 110, currency: 'xu' },
  'round-scholar': { price: 240, currency: 'xu' },
  'star-glasses': { price: 350, currency: 'xu' },
  'cool-shades': { price: 1500, currency: 'xu' },
  'bamboo-shoot': { price: 45, currency: 'xu' },
  'boba-tea': { price: 160, currency: 'xu' },
  'lantern-pin': { price: 300, currency: 'xu' },
  'orange-backpack': { price: 400, currency: 'xu' },
  'paper-fan': { price: 560, currency: 'xu' },
  'music-notes': { price: 1700, currency: 'xu' },
  'bamboo-grove': { price: 190, currency: 'xu' },
  'boba-cafe': { price: 320, currency: 'xu' },
  'lantern-street': { price: 550, currency: 'xu' },
  'starry-night': { price: 2200, currency: 'xu' },
  'xe-dap': { price: 1500, currency: 'xu' },
  'xe-may': { price: 120, currency: 'jade' },
  'xe-hoi': { price: 260, currency: 'jade' },
  'xe-lua': { price: 380, currency: 'jade' },
  'nha-tre': { price: 2500, currency: 'xu' },
  'nha-co': { price: 180, currency: 'jade' },
  'biet-thu': { price: 450, currency: 'jade' },
  'lau-dai': { price: 900, currency: 'jade' },
  'thuyen-rong': { price: 220, currency: 'jade' },
  'khinh-khi-cau': { price: 320, currency: 'jade' },
  'tu-hop-vien': { price: 650, currency: 'jade' },
  'leu-mong-co': { price: 150, currency: 'jade' },
  'panda-earmuffs': { price: 180, currency: 'xu' },
  'tiger-hat': { price: 240, currency: 'xu' },
  'jade-hairpin': { price: 300, currency: 'xu' },
  'winter-fur-hat': { price: 320, currency: 'xu' },
  'dragon-headband': { price: 380, currency: 'xu' },
  'zhuangyuan-hat': { price: 650, currency: 'xu' },
  'plum-sticker': { price: 60, currency: 'xu' },
  'sleep-mask': { price: 130, currency: 'xu' },
  'opera-mask': { price: 620, currency: 'xu' },
  'pyjama-set': { price: 300, currency: 'xu' },
  'sport-set': { price: 360, currency: 'xu' },
  'kungfu-set': { price: 480, currency: 'xu' },
  'qipao-set': { price: 700, currency: 'xu' },
  'hanfu-set': { price: 850, currency: 'xu', jadePrice: 55 },
  'dragon-dance-set': { price: 2600, currency: 'xu', jadePrice: 70 },
  'tanghulu': { price: 100, currency: 'xu' },
  'rattle-drum': { price: 140, currency: 'xu' },
  'calligraphy-brush': { price: 220, currency: 'xu' },
  'paper-kite': { price: 340, currency: 'xu' },
  'oil-paper-umbrella': { price: 480, currency: 'xu' },
  'jade-flute': { price: 650, currency: 'xu' },
  'rattan-slippers': { price: 50, currency: 'xu' },
  'rain-boots': { price: 170, currency: 'xu' },
  'tiger-shoes': { price: 210, currency: 'xu' },
  'red-sneakers': { price: 230, currency: 'xu' },
  'kungfu-cloth-shoes': { price: 250, currency: 'xu' },
  'embroidered-shoes': { price: 290, currency: 'xu' },
  'west-lake-bg': { price: 480, currency: 'xu' },
  'great-wall-bg': { price: 750, currency: 'xu', jadePrice: 50 },
  'forbidden-city-bg': { price: 900, currency: 'xu', jadePrice: 60 },
  // Set Nguyệt Thần — 5 món 3D độc quyền Sổ Mùa / Pass Tháng (không bán lẻ bằng Xu Tre)
  'moon-boots': { price: 0, currency: 'pass', exclusive: 'monthly-pass' },
  'moon-glasses': { price: 0, currency: 'pass', exclusive: 'monthly-pass' },
  'moon-staff': { price: 0, currency: 'pass', exclusive: 'monthly-pass' },
  'moon-robe': { price: 0, currency: 'pass', exclusive: 'monthly-pass' },
  'moon-crown': { price: 0, currency: 'pass', exclusive: 'monthly-pass' },
  // 7 tư thế tương tác 3D bán bằng Xu Tre (đồng bộ 82/82 món với shopCatalog.ts)
  'pose-walk': { price: 120, currency: 'xu' },
  'pose-sit': { price: 160, currency: 'xu' },
  'pose-use-prop': { price: 190, currency: 'xu' },
  'pose-sleep': { price: 220, currency: 'xu' },
  'pose-photo': { price: 260, currency: 'xu' },
  'pose-dance': { price: 320, currency: 'xu' },
  'pose-kungfu': { price: 380, currency: 'xu' },
  'nha-cay': { price: 620, currency: 'jade' },
  'nha-may': { price: 780, currency: 'jade' },
  'nha-bang': { price: 240, currency: 'jade' },
  'xe-buyt': { price: 340, currency: 'jade' },
  // Đợt Tết 02/12 — 8 món mới của Hades (đồng bộ 94/94 món với shopCatalog.ts)
  'lion-dance-hat': { price: 560, currency: 'xu' },
  'tangerine-hat': { price: 260, currency: 'xu' },
  'peach-blossom-crown': { price: 420, currency: 'xu' },
  'couplet-headband': { price: 160, currency: 'xu' },
  'red-envelope': { price: 120, currency: 'xu' },
  'peach-branch': { price: 340, currency: 'xu' },
  'mini-lantern': { price: 280, currency: 'xu' },
  'red-embroidered-shoes': { price: 270, currency: 'xu' },
});

/** Gói nạp Ngọc Tre & Sổ Mùa (Pass Tháng) — bảng giá gốc phía server cho PayOS/VietQR. */
export const BILLING_PRODUCTS = Object.freeze({
  'pass-monthly': {
    id: 'pass-monthly',
    kind: 'pass',
    name: 'So Mua Yubao 30 ngay',
    labelVi: 'Sổ Mùa / Pass Tháng (30 ngày)',
    amountVnd: 59000,
    bonusJade: 60,
    bonusLevels: 0,
    durationDays: 30,
  },
  'pass-vvip': {
    id: 'pass-vvip',
    kind: 'pass',
    name: 'So VVIP Yubao (+20 cap)',
    labelVi: 'Sổ VVIP Siêu Tốc (+20 Cấp Sổ Mùa)',
    amountVnd: 149000,
    bonusJade: 150,
    bonusLevels: 20,
    durationDays: 30,
  },
  'jade-60': {
    id: 'jade-60',
    kind: 'jade',
    name: 'Yubao 60 Ngoc Tre',
    labelVi: 'Túi 60 Ngọc Tre',
    amountVnd: 29000,
    jadeAmount: 60,
  },
  'jade-150': {
    id: 'jade-150',
    kind: 'jade',
    name: 'Yubao 150 Ngoc Tre',
    labelVi: 'Rương 150 Ngọc Tre',
    amountVnd: 59000,
    jadeAmount: 150,
  },
  'jade-360': {
    id: 'jade-360',
    kind: 'jade',
    name: 'Yubao 360 Ngoc Tre',
    labelVi: 'Kho Báu 360 Ngọc Tre',
    amountVnd: 129000,
    jadeAmount: 360,
  },
  'jade-800': {
    id: 'jade-800',
    kind: 'jade',
    name: 'Yubao 800 Ngoc Tre',
    labelVi: 'Đại Tiệc 800 Ngọc Tre',
    amountVnd: 249000,
    jadeAmount: 800,
  },
});

export const PASS_XP_PER_LEVEL = 80;

/** 40 mốc Sổ Mùa (Hàng trên: Miễn phí | Hàng dưới: Pass Tháng / Sổ VVIP — 5 món 3D Set Nguyệt Thần + 4 món đồ 3D thường). */
export const SEASON_PASS_TIERS = Object.freeze([
  { level: 1, free: { xu: 30 }, paid: { xu: 60, jade: 10 } },
  { level: 2, free: { xu: 30 }, paid: { xu: 65, jade: 10 } },
  { level: 3, free: { xu: 35 }, paid: { xu: 70, jade: 15 } },
  { level: 4, free: { xu: 35 }, paid: { xu: 75, jade: 15 } },
  { level: 5, free: { jade: 10 }, paid: { jade: 20, itemId: 'moon-boots' } },
  { level: 6, free: { xu: 40 }, paid: { xu: 80, jade: 15 } },
  { level: 7, free: { xu: 40 }, paid: { xu: 85, jade: 15 } },
  { level: 8, free: { freezes: 1 }, paid: { xu: 90, freezes: 1 } },
  { level: 9, free: { xu: 45 }, paid: { xu: 95, jade: 15 } },
  { level: 10, free: { jade: 10 }, paid: { xu: 80, itemId: 'boba-tea' } },
  { level: 11, free: { xu: 45 }, paid: { xu: 100, jade: 15 } },
  { level: 12, free: { xu: 50 }, paid: { xu: 100, jade: 20 } },
  { level: 13, free: { xu: 50 }, paid: { xu: 110, jade: 15 } },
  { level: 14, free: { xu: 55 }, paid: { xu: 110, freezes: 1 } },
  { level: 15, free: { jade: 10 }, paid: { jade: 25, itemId: 'moon-glasses' } },
  { level: 16, free: { xu: 55 }, paid: { xu: 120, jade: 15 } },
  { level: 17, free: { xu: 60 }, paid: { xu: 120, jade: 20 } },
  { level: 18, free: { xu: 60 }, paid: { xu: 130, jade: 15 } },
  { level: 19, free: { xu: 65 }, paid: { xu: 130, jade: 20 } },
  { level: 20, free: { jade: 10 }, paid: { xu: 100, itemId: 'red-sneakers' } },
  { level: 21, free: { xu: 65 }, paid: { xu: 140, jade: 20 } },
  { level: 22, free: { freezes: 1 }, paid: { xu: 140, freezes: 1 } },
  { level: 23, free: { xu: 70 }, paid: { xu: 150, jade: 20 } },
  { level: 24, free: { xu: 70 }, paid: { xu: 150, jade: 20 } },
  { level: 25, free: { jade: 15 }, paid: { jade: 25, itemId: 'moon-staff' } },
  { level: 26, free: { xu: 75 }, paid: { xu: 160, jade: 20 } },
  { level: 27, free: { xu: 75 }, paid: { xu: 160, jade: 25 } },
  { level: 28, free: { xu: 80 }, paid: { xu: 170, jade: 20 } },
  { level: 29, free: { xu: 80 }, paid: { xu: 170, freezes: 1 } },
  { level: 30, free: { jade: 15 }, paid: { xu: 120, itemId: 'bamboo-hat' } },
  { level: 31, free: { xu: 85 }, paid: { xu: 180, jade: 25 } },
  { level: 32, free: { xu: 85 }, paid: { xu: 180, jade: 25 } },
  { level: 33, free: { xu: 90 }, paid: { xu: 190, jade: 25 } },
  { level: 34, free: { freezes: 1 }, paid: { xu: 190, freezes: 1 } },
  { level: 35, free: { jade: 15 }, paid: { jade: 30, itemId: 'moon-robe' } },
  { level: 36, free: { xu: 95 }, paid: { xu: 200, jade: 25 } },
  { level: 37, free: { xu: 95 }, paid: { xu: 210, jade: 25 } },
  { level: 38, free: { xu: 100 }, paid: { xu: 150, itemId: 'xe-may' } },
  { level: 39, free: { xu: 110 }, paid: { xu: 240, jade: 30 } },
  { level: 40, free: { xu: 150, jade: 20 }, paid: { xu: 300, jade: 40, itemId: 'moon-crown' } },
]);

/** 15 mốc VIP (tích từ nạp tiền 1.000đ = 1 EXP VIP — áp dụng cho cả mua Ngọc Tre, Pass Tháng & Sổ VVIP — hoặc đủ số Ngọc Tre tương ứng). */
export const VIP_TIERS = Object.freeze([
  { level: 1, minExp: 29, xuBonusPct: 5, reward: { xu: 120, jade: 10, freezes: 0 } },
  { level: 2, minExp: 59, xuBonusPct: 10, reward: { xu: 200, jade: 20, freezes: 1 } },
  { level: 3, minExp: 150, xuBonusPct: 15, reward: { xu: 300, jade: 35, freezes: 1 } },
  { level: 4, minExp: 300, xuBonusPct: 20, reward: { xu: 450, jade: 55, freezes: 2 } },
  { level: 5, minExp: 500, xuBonusPct: 25, reward: { xu: 650, jade: 80, freezes: 2 } },
  { level: 6, minExp: 800, xuBonusPct: 30, reward: { xu: 900, jade: 110, freezes: 3 } },
  { level: 7, minExp: 1200, xuBonusPct: 35, reward: { xu: 1200, jade: 150, freezes: 3 } },
  { level: 8, minExp: 1800, xuBonusPct: 40, reward: { xu: 1500, jade: 200, freezes: 4 } },
  { level: 9, minExp: 2500, xuBonusPct: 45, reward: { xu: 1900, jade: 260, freezes: 4 } },
  { level: 10, minExp: 3500, xuBonusPct: 50, reward: { xu: 2400, jade: 330, freezes: 5 } },
  { level: 11, minExp: 5000, xuBonusPct: 55, reward: { xu: 3000, jade: 420, freezes: 5 } },
  { level: 12, minExp: 7000, xuBonusPct: 60, reward: { xu: 3800, jade: 520, freezes: 6 } },
  { level: 13, minExp: 10000, xuBonusPct: 65, reward: { xu: 4800, jade: 650, freezes: 7 } },
  { level: 14, minExp: 15000, xuBonusPct: 72, reward: { xu: 6000, jade: 850, freezes: 8 } },
  { level: 15, minExp: 22000, xuBonusPct: 80, reward: { xu: 8000, jade: 1200, freezes: 10 } },
]);

export function computeEffectiveVipExp(wallet) {
  if (!wallet || typeof wallet !== 'object') return 0;
  const storedExp = Math.max(0, Math.floor(Number(wallet.vipExp) || 0));
  const jade = Math.max(0, Math.floor(Number(wallet.jadeCoins) || 0));
  const freeJade = Math.max(0, Math.floor(Number(wallet.freeJadeCoins) || 0));
  // Chỉ Ngọc nạp/mua thật mới tính EXP VIP; Ngọc thưởng miễn phí (hàng Free Sổ Mùa,
  // quà lên cấp VIP, mã quà tặng) không tự kích hoạt chuỗi leo VIP miễn phí.
  const vipEligibleJade = Math.max(0, jade - freeJade);
  const paidOrdersExp = Array.isArray(wallet.orders)
    ? wallet.orders.reduce((sum, o) => {
        if (o && o.status === 'paid') {
          return sum + Math.max(0, Math.floor(Number(o.amountVnd || 0) / 1000));
        }
        return sum;
      }, 0)
    : 0;
  return Math.max(storedExp, paidOrdersExp, vipEligibleJade);
}

export function computeVipLevelFromExp(effectiveExp) {
  const exp = Math.max(0, Math.floor(Number(effectiveExp) || 0));
  let level = 0;
  for (const tier of VIP_TIERS) {
    if (exp >= tier.minExp) level = tier.level;
  }
  return level;
}

/**
 * Bảng giá Ngọc Tre (trừ trực tiếp từ sổ cái KV trên server).
 * 14 món xe/nhà: giá Ngọc CHÍNH THỨC theo bảng giá 02/12/2026 (khớp 19/19 mục với shopCatalog.ts).
 * 5 món Xu cuối bảng: giá MỞ NHANH bằng Ngọc (mục 3 của bảng giá).
 * Phải khớp 100% với catalog phía app — lệch một số là mua lỗi.
 */
export const JADE_SHOP_PRICES = Object.freeze({
  'xe-may': 120,
  'leu-mong-co': 150,
  'nha-co': 180,
  'thuyen-rong': 220,
  'nha-bang': 240,
  'xe-hoi': 260,
  'khinh-khi-cau': 320,
  'xe-buyt': 340,
  'xe-lua': 380,
  'biet-thu': 450,
  'nha-cay': 620,
  'tu-hop-vien': 650,
  'nha-may': 780,
  'lau-dai': 900,
  'crown': 60,
  'hanfu-set': 55,
  'dragon-dance-set': 70,
  'great-wall-bg': 50,
  'forbidden-city-bg': 60,
});

/**
 * Món LIMITED — chỉ mở bán theo sự kiện. Cờ mở bán do Worker giữ trong
 * biến LIMITED_OPEN_JSON (vd {"lau-dai":true}); mặc định ĐÓNG hết,
 * cấu hình lỗi cũng đóng (fail-closed). Đồ đã sở hữu không bị ảnh hưởng.
 */
export const LIMITED_ITEMS = Object.freeze([
  'lau-dai',
  'thuyen-rong',
  'xe-lua',
  'dragon-dance-set',
  'starry-night',
  'forbidden-city-bg',
]);

export function limitedOpenMap(env) {
  const open = {};
  for (const id of LIMITED_ITEMS) open[id] = false;
  if (env && env.LIMITED_OPEN_JSON) {
    try {
      const parsed = JSON.parse(env.LIMITED_OPEN_JSON);
      if (parsed && typeof parsed === 'object') {
        for (const id of LIMITED_ITEMS) {
          if (parsed[id] === true) open[id] = true;
        }
      }
    } catch {
      // cấu hình lỗi → giữ đóng hết
    }
  }
  return open;
}

export function isLimitedClosed(env, itemId) {
  if (!LIMITED_ITEMS.includes(itemId)) return false;
  return limitedOpenMap(env)[itemId] !== true;
}

const DEFAULT_GIFT_CODES = Object.freeze({
  LEARNFOREVER: { rewardXu: 1000, rewardItems: [] },
  DAYBYDAY: { rewardXu: 500, rewardItems: [] },
  YUBAO2026: { rewardXu: 120, rewardItems: [] },
  NIHAOBAO: { rewardXu: 80, rewardItems: ['boba-tea'] },
});

function loadGiftCodes(env) {
  if (env && env.SHOP_GIFT_CODES_JSON) {
    try {
      const parsed = JSON.parse(env.SHOP_GIFT_CODES_JSON);
      if (parsed && typeof parsed === 'object') return parsed;
    } catch {
      // fallback về bảng mặc định nếu JSON cấu hình lỗi
    }
  }
  return DEFAULT_GIFT_CODES;
}

export async function signShopReceipt(secret, payloadObj) {
  const payload = b64urlEncode(JSON.stringify(payloadObj));
  const sigHex = await hmacHex(secret, `shop:${payload}`);
  return `${payload}.${sigHex}`;
}

export async function verifyShopReceipt(secret, receipt) {
  if (typeof receipt !== 'string' || !receipt.includes('.')) return null;
  const [payload, sigHex] = receipt.split('.');
  if (!payload || !sigHex) return null;
  const expected = await hmacHex(secret, `shop:${payload}`);
  if (!timingSafeEqual(sigHex, expected)) return null;
  try {
    const padded = payload.replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(padded));
  } catch {
    return null;
  }
}

function b64urlToBytes(segment) {
  const norm = segment.replace(/-/g, '+').replace(/_/g, '/');
  const pad = (4 - (norm.length % 4)) % 4;
  const bin = atob(norm + '='.repeat(pad));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function b64urlToJson(segment) {
  try {
    const text = new TextDecoder().decode(b64urlToBytes(segment));
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export function resetFirebaseJwksCacheForTests() {
  cachedJwks = null;
}

async function fetchFirebaseJwks(nowMs, fetchImpl, forceRefresh = false) {
  if (!forceRefresh && cachedJwks && nowMs < cachedJwks.expiresAtMs) {
    return cachedJwks.keys;
  }
  const res = await fetchImpl(FIREBASE_JWKS_URL);
  if (!res || !res.ok) return null;
  const data = await res.json();
  if (!data || !Array.isArray(data.keys)) return null;
  const cc = typeof res.headers?.get === 'function' ? res.headers.get('Cache-Control') || '' : '';
  const m = /max-age=(\d+)/i.exec(cc);
  const maxAgeSec = m ? Math.max(60, Math.min(86400, Number(m[1]))) : 3600;
  cachedJwks = { keys: data.keys, fetchedAtMs: nowMs, expiresAtMs: nowMs + maxAgeSec * 1000 };
  return data.keys;
}

/**
 * Xác thực Firebase ID Token (RS256) bằng public JWK của Google qua Web Crypto.
 * Trả `{ uid, email }` nếu chữ ký, `aud`, `iss`, `exp`, `iat`, `sub` đều hợp lệ; ngược lại trả `null`.
 */
export async function verifyFirebaseIdToken(
  token,
  env,
  nowMs = Date.now(),
  fetchImpl = fetch,
) {
  if (typeof token !== 'string') return null;
  const parts = token.trim().split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  const header = b64urlToJson(headerB64);
  const payload = b64urlToJson(payloadB64);
  if (!header || !payload) return null;
  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) return null;

  const projectId = String((env && env.FIREBASE_PROJECT_ID) || DEFAULT_FIREBASE_PROJECT_ID).trim();
  const nowSec = Math.floor(nowMs / 1000);
  if (payload.aud !== projectId) return null;
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) return null;
  if (typeof payload.sub !== 'string' || !payload.sub || payload.sub.length > 128) return null;
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) return null;
  if (typeof payload.auth_time === 'number' && payload.auth_time > nowSec + 300) return null;

  let keys = await fetchFirebaseJwks(nowMs, fetchImpl, false);
  let jwk = keys ? keys.find((k) => k && k.kid === header.kid) : null;
  if (!jwk && (!cachedJwks || nowMs - cachedJwks.fetchedAtMs >= 60_000)) {
    keys = await fetchFirebaseJwks(nowMs, fetchImpl, true);
    jwk = keys ? keys.find((k) => k && k.kid === header.kid) : null;
  }
  if (!jwk) return null;

  try {
    const pubKey = await crypto.subtle.importKey(
      'jwk',
      jwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify'],
    );
    const signingInput = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
    const sigBytes = b64urlToBytes(sigB64);
    const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', pubKey, sigBytes, signingInput);
    if (!valid) return null;
    return {
      uid: payload.sub,
      email: typeof payload.email === 'string' ? payload.email : null,
    };
  } catch {
    return null;
  }
}

async function authenticateShopCaller(request, env, nowMs, fetchImpl) {
  const authHeader = request.headers.get('Authorization') || '';
  const m = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  if (!m) return null;
  const idToken = m[1].trim();
  const verified = await verifyFirebaseIdToken(idToken, env, nowMs, fetchImpl);
  if (!verified) return null;
  return { ...verified, idToken };
}

async function appendShopReceiptKv(kv, uid, entry) {
  const key = `shop:receipts:${uid}`;
  let list = [];
  try {
    const raw = await kv.get(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) list = parsed;
    }
  } catch {
    list = [];
  }
  list.push(entry);
  if (list.length > 100) list = list.slice(-100);
  await kv.put(key, JSON.stringify(list));
}

/**
 * Xác thực giao dịch mua vật phẩm bằng Xu Tre:
 * - Bắt buộc Firebase ID Token (RS256) qua `Authorization: Bearer <token>`; uid lấy từ `payload.sub`.
 * - Chặn giả danh uid, đối chiếu đủ 70/70 giá gốc, khóa chống mua lặp và lưu biên lai HMAC trong `OTP_KV`.
 * - Lưu ý kiến trúc: Xu Tre học miễn phí vẫn tính offline-first tại trình duyệt; với tiền nạp thật
 *   (Ngọc Tre / Study Pass) về sau, số dư sẽ chỉ cộng từ webhook thanh toán trên server chứ không nhận từ client.
 */
export async function handleShopValidatePurchase(
  request,
  env,
  nowMs = Date.now(),
  fetchImpl = fetch,
) {
  if (!env || !env.HMAC_SECRET || !env.OTP_KV) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const uid = caller.uid;
  const body = await readJson(request);
  const itemId = String(body?.itemId ?? '').trim();
  const balance = Number(body?.balance);

  const spec = hasOwn(SHOP_ITEM_CATALOG, itemId) ? SHOP_ITEM_CATALOG[itemId] : null;
  if (!spec) {
    return jsonResponse(request, env, 404, { ok: false, error: 'unknown-item' });
  }
  if (spec.currency !== 'xu') {
    return jsonResponse(request, env, 400, { ok: false, error: 'not-xu-purchasable', currency: spec.currency });
  }
  if (isLimitedClosed(env, itemId)) {
    return jsonResponse(request, env, 403, { ok: false, error: 'limited-closed', itemId });
  }
  if (!Number.isFinite(balance) || balance < 0 || !Number.isInteger(balance)) {
    return jsonResponse(request, env, 400, { ok: false, error: 'invalid-balance' });
  }
  if (balance < spec.price) {
    return jsonResponse(request, env, 400, {
      ok: false,
      error: 'insufficient-funds',
      required: spec.price,
      currency: spec.currency,
    });
  }

  const lockKey = `shop:own:${uid}:${itemId}`;
  return withKeyLock(`shop:${uid}`, async () => {
    const ymdh = utcYmdh(nowMs);
    const rateKey = `shop:buyrate:${uid}:${ymdh}`;
    const buyCount = Number((await env.OTP_KV.get(rateKey)) || 0);
    if (buyCount >= MAX_SHOP_PURCHASES_PER_USER_HOUR) {
      return jsonResponse(request, env, 429, { ok: false, error: 'purchase-rate-limit' });
    }
    if (await env.OTP_KV.get(lockKey)) {
      return jsonResponse(request, env, 409, { ok: false, error: 'already-owned' });
    }

    const nextBalance = balance - spec.price;
    const issuedAt = Math.floor(nowMs / 1000);
    const receipt = await signShopReceipt(env.HMAC_SECRET, {
      kind: 'purchase',
      uid,
      itemId,
      cost: spec.price,
      currency: spec.currency,
      nextBalance,
      iat: issuedAt,
    });

    await env.OTP_KV.put(lockKey, JSON.stringify({ itemId, cost: spec.price, iat: issuedAt, receipt }));
    await env.OTP_KV.put(rateKey, String(buyCount + 1), { expirationTtl: 3700 });
    await appendShopReceiptKv(env.OTP_KV, uid, {
      kind: 'purchase',
      itemId,
      cost: spec.price,
      currency: spec.currency,
      iat: issuedAt,
      receipt,
    });
    return jsonResponse(request, env, 200, {
      ok: true,
      itemId,
      cost: spec.price,
      currency: spec.currency,
      nextBalance,
      receipt,
    });
  });
}

/**
 * Đổi mã quà tặng chính chủ: bắt buộc Firebase ID Token (RS256), giới hạn tốc độ chống dò mã,
 * khóa chống nhập trùng theo uid thật trên `OTP_KV`, cộng Ngọc Tre thật vào ví KV (nếu có)
 * và lưu biên lai HMAC trực tiếp trong `OTP_KV`.
 */
export async function handleShopRedeemGift(
  request,
  env,
  nowMs = Date.now(),
  fetchImpl = fetch,
) {
  if (!env || !env.HMAC_SECRET || !env.OTP_KV) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const uid = caller.uid;
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const ymdh = utcYmdh(nowMs);
  const uidRateKey = `shop:giftrate:u:${uid}:${ymdh}`;
  const ipRateKey = `shop:giftrate:ip:${ip}:${ymdh}`;
  const [uidAttempts, ipAttempts] = await Promise.all([
    env.OTP_KV.get(uidRateKey),
    env.OTP_KV.get(ipRateKey),
  ]);
  const uidCount = Number(uidAttempts || 0);
  const ipCount = Number(ipAttempts || 0);
  if (uidCount >= MAX_GIFT_ATTEMPTS_PER_USER_HOUR || ipCount >= MAX_GIFT_ATTEMPTS_PER_IP_HOUR) {
    return jsonResponse(request, env, 429, { ok: false, error: 'gift-rate-limit' });
  }

  const body = await readJson(request);
  const code = String(body?.code ?? '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');

  if (!code || code.length < 3 || code.length > 32) {
    return jsonResponse(request, env, 400, { ok: false, error: 'invalid-code' });
  }

  // Ghi nhận lượt thử TRƯỚC khi kiểm tra mã để chặn dò brute-force mã bí mật.
  await Promise.all([
    env.OTP_KV.put(uidRateKey, String(uidCount + 1), { expirationTtl: 3700 }),
    env.OTP_KV.put(ipRateKey, String(ipCount + 1), { expirationTtl: 3700 }),
  ]);

  const catalog = loadGiftCodes(env);
  const gift = hasOwn(catalog, code) ? catalog[code] : null;
  if (!gift) {
    return jsonResponse(request, env, 404, { ok: false, error: 'unknown-code' });
  }

  const redeemKey = `shop:gift:${uid}:${code}`;
  const lockScope = gift.once === true ? `gift-once:${code}` : `wallet:${uid}`;

  return withKeyLock(lockScope, async () => {
    if (await env.OTP_KV.get(redeemKey)) {
      return jsonResponse(request, env, 409, { ok: false, error: 'already-redeemed' });
    }

    // Mã dùng-một-lần-toàn-cục (gift.once): claim key riêng trên KV trước khi
    // phát biên lai — tài khoản đầu tiên đổi thành công là khoá mã vĩnh viễn.
    let onceKey = null;
    if (gift.once === true) {
      onceKey = `shop:gift-once:${code}`;
      if (await env.OTP_KV.get(onceKey)) {
        return jsonResponse(request, env, 409, { ok: false, error: 'already-redeemed' });
      }
    }

    const rewardXu = Math.max(0, Math.floor(Number(gift.rewardXu || 0)));
    const rewardJade = Math.max(0, Math.floor(Number(gift.rewardJade || 0)));
    const rewardItems = Array.isArray(gift.rewardItems) ? gift.rewardItems : [];
    const issuedAt = Math.floor(nowMs / 1000);
    const receipt = await signShopReceipt(env.HMAC_SECRET, {
      kind: 'gift',
      uid,
      code,
      rewardXu,
      rewardJade,
      rewardItems,
      iat: issuedAt,
    });

    if (onceKey) {
      await env.OTP_KV.put(onceKey, JSON.stringify({ code, uid, iat: issuedAt }));
    }

    await env.OTP_KV.put(redeemKey, JSON.stringify({ code, rewardXu, rewardJade, iat: issuedAt, receipt }));

    // Nếu mã có Ngọc Tre -> cộng thẳng vào ví server trên KV (đánh dấu là Ngọc tặng miễn phí
    // để không tự kích hoạt leo VIP không nạp tiền).
    let wallet = undefined;
    if (rewardJade > 0) {
      const creditWallet = async () => {
        const w = await loadBillingWallet(env.OTP_KV, uid, nowMs);
        w.jadeCoins += rewardJade;
        w.freeJadeCoins = Math.max(0, Math.floor(Number(w.freeJadeCoins) || 0)) + rewardJade;
        return saveBillingWallet(env.OTP_KV, uid, w, nowMs);
      };
      wallet = lockScope === `wallet:${uid}` ? await creditWallet() : await withKeyLock(`wallet:${uid}`, creditWallet);
    }

    // Ghi nhận sở hữu phía server cho các món đồ tặng kèm để tránh mua trùng sau này.
    for (const itemId of rewardItems) {
      if (typeof itemId === 'string' && hasOwn(SHOP_ITEM_CATALOG, itemId)) {
        const ownKey = `shop:own:${uid}:${itemId}`;
        if (!(await env.OTP_KV.get(ownKey))) {
          await env.OTP_KV.put(ownKey, JSON.stringify({ itemId, source: 'gift', code, iat: issuedAt, receipt }));
        }
      }
    }

    await appendShopReceiptKv(env.OTP_KV, uid, {
      kind: 'gift',
      code,
      rewardXu,
      rewardJade,
      rewardItems,
      iat: issuedAt,
      receipt,
    });
    return jsonResponse(request, env, 200, {
      ok: true,
      code,
      rewardXu,
      rewardJade,
      rewardItems,
      ...(wallet ? { wallet } : {}),
      receipt,
    });
  });
}

/** Đọc lại danh sách biên lai đã ký HMAC của chính người gọi từ `OTP_KV`. */
export async function handleShopGetReceipts(
  request,
  env,
  nowMs = Date.now(),
  fetchImpl = fetch,
) {
  if (!env || !env.OTP_KV) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  let receipts = [];
  try {
    const raw = await env.OTP_KV.get(`shop:receipts:${caller.uid}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) receipts = parsed;
    }
  } catch {
    receipts = [];
  }
  return jsonResponse(request, env, 200, {
    ok: true,
    uid: caller.uid,
    receipts,
  });
}

// ---------- Billing, Ngọc Tre, Sổ Mùa (Pass Tháng) & PayOS/VietQR ----------

const VN_OFFSET_MS = 7 * 3600 * 1000;

export function getSeasonIdVn(nowMs = Date.now()) {
  const d = new Date(nowMs + VN_OFFSET_MS);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getYmdVn(nowMs = Date.now()) {
  const d = new Date(nowMs + VN_OFFSET_MS);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function defaultWallet(nowMs = Date.now()) {
  return {
    jadeCoins: 0,
    freeJadeCoins: 0,
    vipExp: 0,
    claimedVipLevels: [],
    studyPassUntil: null,
    passSeasons: {},
    claimedFree: {},
    claimedPaid: {},
    checkinDates: [],
    passBonusXp: {},
    orders: [],
    updatedAt: Math.floor(nowMs / 1000),
  };
}

async function loadBillingWallet(kv, uid, nowMs = Date.now()) {
  try {
    const raw = await kv.get(`billing:wallet:${uid}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          ...defaultWallet(nowMs),
          ...parsed,
          jadeCoins: Math.max(0, Math.floor(Number(parsed.jadeCoins) || 0)),
          freeJadeCoins: Math.max(0, Math.floor(Number(parsed.freeJadeCoins) || 0)),
          vipExp: Math.max(0, Math.floor(Number(parsed.vipExp) || 0)),
          claimedVipLevels: Array.isArray(parsed.claimedVipLevels)
            ? parsed.claimedVipLevels.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n >= 1)
            : [],
          passSeasons: parsed.passSeasons && typeof parsed.passSeasons === 'object' ? parsed.passSeasons : {},
          claimedFree: parsed.claimedFree && typeof parsed.claimedFree === 'object' ? parsed.claimedFree : {},
          claimedPaid: parsed.claimedPaid && typeof parsed.claimedPaid === 'object' ? parsed.claimedPaid : {},
          checkinDates: Array.isArray(parsed.checkinDates) ? parsed.checkinDates : [],
          passBonusXp: parsed.passBonusXp && typeof parsed.passBonusXp === 'object' ? parsed.passBonusXp : {},
          orders: Array.isArray(parsed.orders) ? parsed.orders : [],
        };
      }
    }
  } catch {
    // ignore corrupt wallet json
  }
  return defaultWallet(nowMs);
}

async function saveBillingWallet(kv, uid, wallet, nowMs = Date.now()) {
  const allOrders = Array.isArray(wallet.orders) ? wallet.orders : [];
  // Ưu tiên giữ lịch sử đơn đã thanh toán (tối đa 25 đơn), phần còn lại là đơn chờ gần nhất (tổng <= 30)
  // để spam tạo đơn chờ không bao giờ đẩy mất biên lai đã nạp tiền thật.
  const paidOrders = allOrders.filter((o) => o && o.status === 'paid').slice(-25);
  const otherOrders = allOrders.filter((o) => o && o.status !== 'paid').slice(-(30 - paidOrders.length));
  const keptOrders = [...paidOrders, ...otherOrders].sort(
    (a, b) => Number(a.createdAt || 0) - Number(b.createdAt || 0),
  );
  const jadeCoins = Math.max(0, Math.floor(Number(wallet.jadeCoins) || 0));
  const freeJadeCoins = Math.min(jadeCoins, Math.max(0, Math.floor(Number(wallet.freeJadeCoins) || 0)));
  const next = {
    ...wallet,
    jadeCoins,
    freeJadeCoins,
    vipExp: Math.max(0, Math.floor(Number(wallet.vipExp) || 0)),
    claimedVipLevels: Array.from(new Set((wallet.claimedVipLevels || []).map((n) => Number(n))))
      .filter((n) => Number.isInteger(n) && n >= 1)
      .sort((a, b) => a - b),
    checkinDates: (wallet.checkinDates || []).slice(-60),
    orders: keptOrders,
    updatedAt: Math.floor(nowMs / 1000),
  };
  await kv.put(`billing:wallet:${uid}`, JSON.stringify(next));
  return next;
}

function isPassActiveForSeason(wallet, seasonId, nowMs) {
  if (wallet.passSeasons && wallet.passSeasons[seasonId]) return true;
  if (wallet.studyPassUntil) {
    const exp = Date.parse(wallet.studyPassUntil);
    if (Number.isFinite(exp) && exp > nowMs) return true;
  }
  return false;
}

function normalizePayOsValue(val) {
  if (val === null || val === undefined || val === 'null' || val === 'undefined') return '';
  if (Array.isArray(val)) return JSON.stringify(val);
  if (typeof val === 'object') {
    const sorted = {};
    for (const k of Object.keys(val).sort()) sorted[k] = val[k];
    return JSON.stringify(sorted);
  }
  return String(val);
}

/** Ký dữ liệu theo chuẩn PayOS v2 (sắp xếp key tăng dần, ghép `k=v&...`, HMAC-SHA256 hex). */
export async function signPayOsData(checksumKey, dataObj) {
  const keys = Object.keys(dataObj || {}).sort();
  const canonical = keys.map((k) => `${k}=${normalizePayOsValue(dataObj[k])}`).join('&');
  return hmacHex(checksumKey, canonical);
}

export async function verifyPayOsWebhookSignature(checksumKey, payload) {
  if (!checksumKey || !payload || typeof payload !== 'object') return false;
  const sig = String(payload.signature ?? '').trim().toLowerCase();
  if (!sig || !payload.data || typeof payload.data !== 'object') return false;
  const expected = await signPayOsData(checksumKey, payload.data);
  return timingSafeEqual(sig, expected);
}

const DEFAULT_BANK_RECEIVER = Object.freeze({
  bin: '970422',
  bankName: 'MB Bank',
  accountNumber: '0866688454',
  accountName: 'HO MINH TAM',
});

function getBankReceiver(env) {
  return {
    bin: String(env?.BANK_BIN || DEFAULT_BANK_RECEIVER.bin).trim(),
    bankName: String(env?.BANK_NAME || DEFAULT_BANK_RECEIVER.bankName).trim(),
    accountNumber: String(env?.BANK_ACCOUNT_NO || DEFAULT_BANK_RECEIVER.accountNumber).trim(),
    accountName: String(env?.BANK_ACCOUNT_NAME || DEFAULT_BANK_RECEIVER.accountName).trim(),
  };
}

function generateOrderCode(nowMs) {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  const rand = (buf[0] % 900) + 100;
  // PayOS orderCode là số nguyên dương <= 9007199254740991
  return Math.floor(nowMs / 1000) * 1000 + rand;
}

/** Sinh mã nội dung chuyển khoản duy nhất (vd: YUBAO847291) an toàn với mọi ngân hàng & app MoMo quét VietQR. */
export function generateTransferCode() {
  return `YUBAO${generateCode()}`;
}

/** Tách mã giao dịch YUBAOxxxxxx từ nội dung chuyển khoản trả về bởi webhook chính thức. */
export function extractTransferCode(rawText) {
  if (typeof rawText !== 'string' || !rawText) return null;
  const m = /\bYUBAO[\s_-]*(\d{6})\b/i.exec(rawText);
  return m ? `YUBAO${m[1]}` : null;
}

function extractAuthTokenFromHeaders(request, headerNames) {
  for (const name of headerNames) {
    const raw = request.headers.get(name);
    if (!raw) continue;
    const trimmed = raw.trim();
    const m = /^(?:Bearer|Apikey|ApiKey|Token)\s+(.+)$/i.exec(trimmed);
    return (m ? m[1] : trimmed).trim();
  }
  return '';
}

/**
 * Chốt đơn thanh toán hợp lệ trên sổ cái `OTP_KV` (dùng chung cho PayOS, SePay & Admin confirm).
 * Đảm bảo khóa chống cộng trùng (`billing:paid:<orderCode>`), cộng Ngọc Tre / bật Sổ Mùa và ký biên lai HMAC.
 */
async function fulfillBillingOrder({
  env,
  order,
  paidAmount,
  provider,
  externalRef = null,
  nowMs = Date.now(),
  allowCancelled = false,
}) {
  const orderCode = String(order.orderCode);
  return withKeyLock(`order:${orderCode}`, () =>
    withKeyLock(`wallet:${order.uid}`, async () => {
      const paidLockKey = `billing:paid:${orderCode}`;
      if (await env.OTP_KV.get(paidLockKey)) {
        return { status: 200, body: { ok: true, duplicate: true, orderCode: Number(orderCode) } };
      }
      if (order.status === 'cancelled' && !allowCancelled) {
        // Lưu vết kiểm toán khi tiền thật đã vào tài khoản nhưng khách lỡ bấm huỷ đơn trước đó
        // để admin tra cứu và chốt lại thủ công qua /billing/admin/confirm-order.
        await env.OTP_KV.put(
          `billing:orphan:${orderCode}`,
          JSON.stringify({
            orderCode: Number(orderCode),
            transferCode: order.transferCode || null,
            uid: order.uid,
            productId: order.productId,
            paidAmount,
            provider,
            externalRef,
            receivedAt: Math.floor(nowMs / 1000),
          }),
          { expirationTtl: 86400 * 90 },
        );
        return {
          status: 200,
          body: {
            ok: true,
            ignored: true,
            reason: 'order-cancelled',
            loggedOrphan: true,
            orderCode: Number(orderCode),
          },
        };
      }

      const product = hasOwn(BILLING_PRODUCTS, order.productId) ? BILLING_PRODUCTS[order.productId] : null;
      if (!product) {
        return { status: 400, body: { ok: false, error: 'unknown-product' } };
      }
      if (paidAmount < product.amountVnd) {
        return {
          status: 400,
          body: { ok: false, error: 'amount-mismatch', required: product.amountVnd, received: paidAmount },
        };
      }

      const wallet = await loadBillingWallet(env.OTP_KV, order.uid, nowMs);
      const issuedAt = Math.floor(nowMs / 1000);
      let jadeAdded = 0;
      let passLevelsAdded = 0;
      const vipExpAdded = Math.max(1, Math.floor(paidAmount / 1000));

      if (product.kind === 'jade') {
        jadeAdded = product.jadeAmount;
        wallet.jadeCoins += jadeAdded;
      } else if (product.kind === 'pass') {
        jadeAdded = product.bonusJade || 0;
        wallet.jadeCoins += jadeAdded;
        const baseExp = wallet.studyPassUntil ? Math.max(nowMs, Date.parse(wallet.studyPassUntil) || nowMs) : nowMs;
        wallet.studyPassUntil = new Date(baseExp + product.durationDays * 86400 * 1000).toISOString();
        const targetSeason = order.seasonId || getSeasonIdVn(nowMs);
        wallet.passSeasons[targetSeason] = true;
        passLevelsAdded = Math.max(0, Math.floor(Number(product.bonusLevels) || 0));
        if (passLevelsAdded > 0) {
          wallet.passBonusXp[targetSeason] =
            Number(wallet.passBonusXp[targetSeason] || 0) + passLevelsAdded * PASS_XP_PER_LEVEL;
        }
      }
      wallet.vipExp = Math.max(0, Math.floor(Number(wallet.vipExp) || 0)) + vipExpAdded;

      const receipt = await signShopReceipt(env.HMAC_SECRET, {
        kind: 'billing',
        uid: order.uid,
        orderCode: Number(orderCode),
        transferCode: order.transferCode || null,
        productId: product.id,
        amountVnd: paidAmount,
        jadeAdded,
        passLevelsAdded,
        vipExpAdded,
        provider,
        externalRef,
        iat: issuedAt,
      });

      order.status = 'paid';
      order.paidAt = issuedAt;
      order.provider = provider;
      order.externalRef = externalRef;
      order.receipt = receipt;
      await env.OTP_KV.put(
        paidLockKey,
        JSON.stringify({ orderCode, transferCode: order.transferCode || null, uid: order.uid, provider, iat: issuedAt, receipt }),
      );
      await env.OTP_KV.put(`billing:order:${orderCode}`, JSON.stringify(order));

      const idx = wallet.orders.findIndex((o) => String(o.orderCode) === orderCode);
      if (idx >= 0) {
        wallet.orders[idx] = { ...wallet.orders[idx], status: 'paid', paidAt: issuedAt, provider, receipt };
      } else {
        wallet.orders.push({
          orderCode: Number(orderCode),
          transferCode: order.transferCode || undefined,
          productId: product.id,
          labelVi: product.labelVi,
          amountVnd: paidAmount,
          status: 'paid',
          provider,
          createdAt: order.createdAt,
          paidAt: issuedAt,
          receipt,
        });
      }
      await saveBillingWallet(env.OTP_KV, order.uid, wallet, nowMs);
      await appendShopReceiptKv(env.OTP_KV, order.uid, {
        kind: 'billing',
        orderCode: Number(orderCode),
        transferCode: order.transferCode || null,
        productId: product.id,
        amountVnd: paidAmount,
        jadeAdded,
        provider,
        iat: issuedAt,
        receipt,
      });

      return {
        status: 200,
        body: {
          ok: true,
          orderCode: Number(orderCode),
          transferCode: order.transferCode || null,
          provider,
          jadeAdded,
          passLevelsAdded,
          vipExpAdded,
          vipExp: computeEffectiveVipExp(wallet),
          vipLevel: computeVipLevelFromExp(computeEffectiveVipExp(wallet)),
          receipt,
        },
      };
    }),
  );
}

/** Trả sổ cái Ngọc Tre, trạng thái Pass Tháng, cấp VIP và lịch sử đơn hàng chính chủ từ KV. */
export async function handleBillingGetWallet(
  request,
  env,
  nowMs = Date.now(),
  fetchImpl = fetch,
) {
  if (!env || !env.OTP_KV) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const seasonId = getSeasonIdVn(nowMs);
  const wallet = await loadBillingWallet(env.OTP_KV, caller.uid, nowMs);
  const effectiveVipExp = computeEffectiveVipExp(wallet);
  wallet.vipExp = Math.max(wallet.vipExp, effectiveVipExp);
  const payosEnabled = Boolean(env.PAYOS_CLIENT_ID && env.PAYOS_API_KEY && env.PAYOS_CHECKSUM_KEY);
  const sepayEnabled = Boolean(env.SEPAY_API_KEY);
  const activeGateway = payosEnabled ? 'payos' : sepayEnabled ? 'sepay' : null;
  return jsonResponse(request, env, 200, {
    ok: true,
    uid: caller.uid,
    seasonId,
    todayVn: getYmdVn(nowMs),
    payosEnabled,
    sepayEnabled,
    activeGateway,
    passActive: isPassActiveForSeason(wallet, seasonId, nowMs),
    vipExp: effectiveVipExp,
    vipLevel: computeVipLevelFromExp(effectiveVipExp),
    wallet,
  });
}

/**
 * Tạo đơn hàng VietQR chính thức cho MB Bank (qua PayOS hoặc SePay) kèm ID giao dịch duy nhất (`YUBAOxxxxxx`).
 * Chặn tạo đơn (503) nếu Worker chưa cấu hình nguồn đối soát chính thức (PayOS hoặc SePay)
 * để tránh người dùng chuyển khoản khi hệ thống chưa bật webhook tự động.
 */
export async function handleBillingCreateOrder(
  request,
  env,
  nowMs = Date.now(),
  fetchImpl = fetch,
) {
  if (!env || !env.OTP_KV) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const body = await readJson(request);
  const productId = String(body?.productId ?? '').trim();
  const product = hasOwn(BILLING_PRODUCTS, productId) ? BILLING_PRODUCTS[productId] : null;
  if (!product) {
    return jsonResponse(request, env, 404, { ok: false, error: 'unknown-product' });
  }

  // Chống spam tạo đơn làm cạn quota KV (1.000 ghi/ngày ở Free Tier) hoặc xả PayOS API.
  const dNow = new Date(nowMs);
  const ymdh = `${dNow.getUTCFullYear()}${String(dNow.getUTCMonth() + 1).padStart(2, '0')}${String(dNow.getUTCDate()).padStart(2, '0')}${String(dNow.getUTCHours()).padStart(2, '0')}`;
  const ordRateKey = `billing:ordrate:${caller.uid}:${ymdh}`;
  const ordCountHour = Number((await env.OTP_KV.get(ordRateKey)) || 0);
  if (ordCountHour >= MAX_ORDERS_PER_USER_HOUR) {
    return jsonResponse(request, env, 429, { ok: false, error: 'order-rate-limit' });
  }

  const payosEnabled = Boolean(env.PAYOS_CLIENT_ID && env.PAYOS_API_KEY && env.PAYOS_CHECKSUM_KEY);
  const sepayEnabled = Boolean(env.SEPAY_API_KEY);
  if (!payosEnabled && !sepayEnabled) {
    return jsonResponse(request, env, 503, {
      ok: false,
      error: 'payment-gateway-not-configured',
      product: { id: product.id, labelVi: product.labelVi, amountVnd: product.amountVnd },
    });
  }

  // Kiểm tra chống trùng orderCode & transferCode để 2 đơn tạo cùng lúc không bao giờ ghi đè nhau.
  let orderCode = 0;
  for (let attempt = 0; attempt < 6; attempt++) {
    const candidate = generateOrderCode(nowMs);
    if (!(await env.OTP_KV.get(`billing:order:${candidate}`))) {
      orderCode = candidate;
      break;
    }
  }
  if (!orderCode) {
    return jsonResponse(request, env, 503, { ok: false, error: 'order-code-collision' });
  }

  let transferCode = '';
  for (let attempt = 0; attempt < 6; attempt++) {
    const candidate = generateTransferCode();
    if (!(await env.OTP_KV.get(`billing:code:${candidate}`))) {
      transferCode = candidate;
      break;
    }
  }
  if (!transferCode) {
    return jsonResponse(request, env, 503, { ok: false, error: 'transfer-code-collision' });
  }
  const seasonId = getSeasonIdVn(nowMs);
  const createdAt = Math.floor(nowMs / 1000);
  const expiresAt = createdAt + 15 * 60;
  const bank = getBankReceiver(env);

  let gateway = 'sepay';
  let qrCode = '';
  let checkoutUrl = '';
  let accountNumber = bank.accountNumber;
  let accountName = bank.accountName;
  let bin = bank.bin;
  const description = transferCode;

  if (payosEnabled) {
    const reqOrigin = request.headers.get('Origin') || '';
    const allowed = allowedOrigins(env);
    const origin = allowed.includes(reqOrigin) ? reqOrigin : (allowed[0] || 'https://yubao.online');
    const returnUrl = `${origin}/#/pass?paid=${orderCode}`;
    const cancelUrl = `${origin}/#/pass?cancel=${orderCode}`;

    const signature = await signPayOsData(env.PAYOS_CHECKSUM_KEY, {
      amount: product.amountVnd,
      cancelUrl,
      description,
      orderCode,
      returnUrl,
    });

    const payosPayload = {
      orderCode,
      amount: product.amountVnd,
      description,
      items: [{ name: product.name, quantity: 1, price: product.amountVnd }],
      returnUrl,
      cancelUrl,
      expiredAt: expiresAt,
      signature,
    };

    let payosRes;
    try {
      const res = await fetchImpl('https://api-merchant.payos.vn/v2/payment-requests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-client-id': env.PAYOS_CLIENT_ID,
          'x-api-key': env.PAYOS_API_KEY,
        },
        body: JSON.stringify(payosPayload),
      });
      payosRes = await res.json();
    } catch {
      return jsonResponse(request, env, 502, { ok: false, error: 'payos-unreachable' });
    }

    if (!payosRes || payosRes.code !== '00' || !payosRes.data) {
      return jsonResponse(request, env, 502, {
        ok: false,
        error: 'payos-rejected',
        detail: payosRes?.desc || 'unknown',
      });
    }

    gateway = 'payos';
    qrCode = payosRes.data.qrCode || '';
    checkoutUrl = payosRes.data.checkoutUrl || '';
    accountNumber = payosRes.data.accountNumber || bank.accountNumber;
    accountName = payosRes.data.accountName || bank.accountName;
    bin = payosRes.data.bin || bank.bin;
  }

  const orderRecord = {
    orderCode,
    transferCode,
    uid: caller.uid,
    productId: product.id,
    labelVi: product.labelVi,
    amountVnd: product.amountVnd,
    seasonId,
    gateway,
    status: 'pending',
    createdAt,
    expiresAt,
    paidAt: null,
  };
  await env.OTP_KV.put(`billing:order:${orderCode}`, JSON.stringify(orderRecord), {
    expirationTtl: 86400 * 7,
  });
  await env.OTP_KV.put(`billing:code:${transferCode}`, String(orderCode), {
    expirationTtl: 86400 * 7,
  });
  await env.OTP_KV.put(ordRateKey, String(ordCountHour + 1), {
    expirationTtl: 3700,
  });

  const wallet = await loadBillingWallet(env.OTP_KV, caller.uid, nowMs);
  wallet.orders.push({
    orderCode,
    transferCode,
    productId: product.id,
    labelVi: product.labelVi,
    amountVnd: product.amountVnd,
    status: 'pending',
    createdAt,
    expiresAt,
  });
  await saveBillingWallet(env.OTP_KV, caller.uid, wallet, nowMs);

  return jsonResponse(request, env, 200, {
    ok: true,
    gateway,
    orderCode,
    transferCode,
    amountVnd: product.amountVnd,
    description,
    expiresAt,
    qrCode,
    checkoutUrl,
    bankName: bank.bankName,
    accountNumber,
    accountName,
    bin,
  });
}

/** Kiểm tra trạng thái thanh toán của đơn hàng (chính chủ) để modal QR tự cập nhật sau khi chuyển khoản. */
export async function handleBillingOrderStatus(
  request,
  env,
  nowMs = Date.now(),
  fetchImpl = fetch,
) {
  if (!env || !env.OTP_KV) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const url = new URL(request.url);
  const orderCode = String(url.searchParams.get('orderCode') ?? '').trim();
  if (!orderCode || !/^\d+$/.test(orderCode)) {
    return jsonResponse(request, env, 400, { ok: false, error: 'invalid-order-code' });
  }
  const raw = await env.OTP_KV.get(`billing:order:${orderCode}`);
  if (!raw) {
    return jsonResponse(request, env, 404, { ok: false, error: 'order-not-found' });
  }
  const order = safeJsonParse(raw);
  if (!order) {
    return jsonResponse(request, env, 404, { ok: false, error: 'order-not-found' });
  }
  if (order.uid !== caller.uid) {
    return jsonResponse(request, env, 403, { ok: false, error: 'forbidden' });
  }
  const wallet = await loadBillingWallet(env.OTP_KV, caller.uid, nowMs);
  return jsonResponse(request, env, 200, {
    ok: true,
    orderCode: Number(orderCode),
    transferCode: order.transferCode || null,
    status: order.status,
    productId: order.productId,
    paidAt: order.paidAt,
    provider: order.provider || null,
    wallet,
  });
}

/**
 * Huỷ đơn chờ thanh toán (chính chủ): gỡ đơn khỏi lịch sử trong ví và đánh dấu
 * bản ghi đơn là 'cancelled' để webhook về trễ bị bỏ qua êm (order-cancelled).
 * Bản ghi đơn đã tự hết hạn KV vẫn dọn được mục tương ứng trong ví.
 */
export async function handleBillingCancelOrder(
  request,
  env,
  nowMs = Date.now(),
  fetchImpl = fetch,
) {
  if (!env || !env.OTP_KV) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const body = await readJson(request);
  const orderCode = String(body?.orderCode ?? '').trim();
  if (!orderCode || !/^\d+$/.test(orderCode)) {
    return jsonResponse(request, env, 400, { ok: false, error: 'invalid-order-code' });
  }
  const raw = await env.OTP_KV.get(`billing:order:${orderCode}`);
  let recordExpired = false;
  if (!raw) {
    recordExpired = true;
  } else {
    const order = safeJsonParse(raw);
    if (!order) {
      recordExpired = true;
    } else {
      if (order.uid !== caller.uid) {
        return jsonResponse(request, env, 403, { ok: false, error: 'forbidden' });
      }
      if (order.status === 'paid') {
        return jsonResponse(request, env, 409, { ok: false, error: 'order-already-paid' });
      }
      if (order.status !== 'cancelled') {
        order.status = 'cancelled';
        order.cancelledAt = Math.floor(nowMs / 1000);
        await env.OTP_KV.put(`billing:order:${orderCode}`, JSON.stringify(order), {
          expirationTtl: 86400 * 7,
        });
      }
    }
  }
  const wallet = await loadBillingWallet(env.OTP_KV, caller.uid, nowMs);
  const before = wallet.orders.length;
  wallet.orders = wallet.orders.filter((o) => String(o.orderCode) !== orderCode);
  if (wallet.orders.length !== before) {
    await saveBillingWallet(env.OTP_KV, caller.uid, wallet, nowMs);
  }
  return jsonResponse(request, env, 200, {
    ok: true,
    orderCode: Number(orderCode),
    status: 'cancelled',
    recordExpired,
    wallet,
  });
}

/**
 * Webhook chính thức từ PayOS: kiểm tra chữ ký HMAC-SHA256, chống xử lý trùng (`billing:paid:<orderCode>`),
 * cộng Ngọc Tre hoặc kích hoạt Sổ Mùa 30 ngày trực tiếp vào sổ cái KV.
 */
export async function handlePayOsWebhook(request, env, nowMs = Date.now()) {
  if (!env || !env.OTP_KV || !env.PAYOS_CHECKSUM_KEY || !env.HMAC_SECRET) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const payload = await readJson(request);
  const validSig = await verifyPayOsWebhookSignature(env.PAYOS_CHECKSUM_KEY, payload);
  if (!validSig) {
    return jsonResponse(request, env, 401, { ok: false, error: 'invalid-signature' });
  }

  const data = payload.data || {};
  const orderCode = String(data.orderCode ?? '').trim();
  const paidAmount = Number(data.amount ?? 0);
  // Chỉ tin `data.code` nằm BÊN TRONG payload.data đã ký HMAC (không tin top-level payload.code chưa ký).
  const signedCode = String(data.code ?? '').trim();

  if (payload.success === false || signedCode !== '00' || !orderCode) {
    return jsonResponse(request, env, 200, { ok: true, ignored: true });
  }

  const rawOrder = await env.OTP_KV.get(`billing:order:${orderCode}`);
  if (!rawOrder) {
    return jsonResponse(request, env, 404, { ok: false, error: 'order-not-found' });
  }
  const order = safeJsonParse(rawOrder);
  if (!order) {
    return jsonResponse(request, env, 404, { ok: false, error: 'order-not-found' });
  }
  const result = await fulfillBillingOrder({
    env,
    order,
    paidAmount,
    provider: 'payos',
    externalRef: String(data.reference || data.paymentLinkId || orderCode),
    nowMs,
  });
  return jsonResponse(request, env, result.status, result.body);
}

/**
 * Webhook chính thức từ SePay.vn (đối tác kết nối API biến động số dư chính thức với MB Bank):
 * - Xác thực `Authorization: Apikey <SEPAY_API_KEY>`.
 * - Chỉ xử lý giao dịch tiền vào (`transferType === 'in'`) vào đúng số tài khoản MB Bank đã cấu hình.
 * - Tự quét mã `YUBAOxxxxxx` trong `code` / `content` / `description`, đối chiếu số tiền và chốt đơn.
 */
export async function handleSePayWebhook(request, env, nowMs = Date.now()) {
  if (!env || !env.OTP_KV || !env.SEPAY_API_KEY || !env.HMAC_SECRET) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const token = extractAuthTokenFromHeaders(request, ['Authorization', 'X-Api-Key']);
  if (!token || !(await timingSafeEqualSecret(token, String(env.SEPAY_API_KEY).trim()))) {
    return jsonResponse(request, env, 401, { ok: false, error: 'invalid-api-key' });
  }

  const payload = await readJson(request);
  if (!payload || typeof payload !== 'object') {
    return jsonResponse(request, env, 400, { ok: false, error: 'invalid-payload' });
  }
  // Fail-closed: bắt buộc giao dịch tiền vào ('in') và khớp đúng STK MB Bank đã cấu hình.
  const transferType = String(payload.transferType ?? '').trim().toLowerCase();
  if (transferType !== 'in') {
    return jsonResponse(request, env, 200, { ok: true, ignored: true, reason: 'not-incoming' });
  }

  const bank = getBankReceiver(env);
  const incomingAcc = String(payload.accountNumber ?? '').replace(/\s+/g, '');
  if (!incomingAcc || incomingAcc !== bank.accountNumber) {
    return jsonResponse(request, env, 200, { ok: true, ignored: true, reason: 'account-mismatch' });
  }

  const rawText = [payload.code, payload.content, payload.description].filter(Boolean).join(' ');
  const transferCode = extractTransferCode(rawText);
  if (!transferCode) {
    return jsonResponse(request, env, 200, { ok: true, ignored: true, reason: 'no-transfer-code' });
  }

  const orderCode = await env.OTP_KV.get(`billing:code:${transferCode}`);
  if (!orderCode) {
    return jsonResponse(request, env, 404, { ok: false, error: 'order-not-found', transferCode });
  }
  const rawOrder = await env.OTP_KV.get(`billing:order:${orderCode}`);
  if (!rawOrder) {
    return jsonResponse(request, env, 404, { ok: false, error: 'order-not-found', transferCode });
  }
  const order = safeJsonParse(rawOrder);
  if (!order) {
    return jsonResponse(request, env, 404, { ok: false, error: 'order-not-found' });
  }
  const paidAmount = Math.floor(Number(payload.transferAmount ?? payload.amount ?? 0));
  const result = await fulfillBillingOrder({
    env,
    order,
    paidAmount,
    provider: 'sepay',
    externalRef: String(payload.referenceCode || payload.id || transferCode),
    nowMs,
  });
  return jsonResponse(request, env, result.status, result.body);
}

/** Endpoint chủ shop duyệt đơn thủ công (khi khách chuyển khoản quên ghi mã ID giao dịch). */
export async function handleAdminConfirmOrder(request, env, nowMs = Date.now()) {
  if (!env || !env.OTP_KV || !env.ADMIN_SECRET || !env.HMAC_SECRET) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const providedSecret = extractAuthTokenFromHeaders(request, ['X-Admin-Secret', 'Authorization']);
  if (!providedSecret || !(await timingSafeEqualSecret(providedSecret, String(env.ADMIN_SECRET).trim()))) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const body = await readJson(request);
  let orderCode = String(body?.orderCode ?? '').trim();
  const transferCode = extractTransferCode(String(body?.transferCode ?? ''));
  if (!orderCode && transferCode) {
    orderCode = String((await env.OTP_KV.get(`billing:code:${transferCode}`)) || '');
  }
  if (!orderCode) {
    return jsonResponse(request, env, 400, { ok: false, error: 'missing-order-identifier' });
  }
  const rawOrder = await env.OTP_KV.get(`billing:order:${orderCode}`);
  if (!rawOrder) {
    return jsonResponse(request, env, 404, { ok: false, error: 'order-not-found' });
  }
  const order = safeJsonParse(rawOrder);
  if (!order) {
    return jsonResponse(request, env, 404, { ok: false, error: 'order-not-found' });
  }
  const paidAmount = Math.floor(Number(body?.amountVnd || order.amountVnd));
  const result = await fulfillBillingOrder({
    env,
    order,
    paidAmount,
    provider: 'admin-confirm',
    externalRef: String(body?.note || `admin:${orderCode}`),
    nowMs,
    allowCancelled: true,
  });
  return jsonResponse(request, env, result.status, result.body);
}

/**
 * Chi tiêu Ngọc Tre trực tiếp trên sổ cái server (chống gian lận 100% — KHÔNG nhận số dư từ client).
 */
export async function handleBillingSpendJade(
  request,
  env,
  nowMs = Date.now(),
  fetchImpl = fetch,
) {
  if (!env || !env.OTP_KV || !env.HMAC_SECRET) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const body = await readJson(request);
  const itemId = String(body?.itemId ?? '').trim();
  const jadeCost = hasOwn(JADE_SHOP_PRICES, itemId) ? JADE_SHOP_PRICES[itemId] : undefined;
  if (typeof jadeCost !== 'number') {
    return jsonResponse(request, env, 404, { ok: false, error: 'item-not-jade-purchasable' });
  }

  if (isLimitedClosed(env, itemId)) {
    return jsonResponse(request, env, 403, { ok: false, error: 'limited-closed', itemId });
  }

  const lockKey = `shop:own:${caller.uid}:${itemId}`;
  return withKeyLock(`wallet:${caller.uid}`, async () => {
    if (await env.OTP_KV.get(lockKey)) {
      return jsonResponse(request, env, 409, { ok: false, error: 'already-owned' });
    }

    const wallet = await loadBillingWallet(env.OTP_KV, caller.uid, nowMs);
    if (wallet.jadeCoins < jadeCost) {
      return jsonResponse(request, env, 400, {
        ok: false,
        error: 'insufficient-jade',
        required: jadeCost,
        jadeCoins: wallet.jadeCoins,
      });
    }

    // Ưu tiên trừ vào phần Ngọc miễn phí trước để không làm lệch phần Ngọc nạp tính VIP.
    const freeUsed = Math.min(Math.max(0, Math.floor(Number(wallet.freeJadeCoins) || 0)), jadeCost);
    wallet.jadeCoins -= jadeCost;
    wallet.freeJadeCoins = Math.max(0, Math.floor(Number(wallet.freeJadeCoins) || 0) - freeUsed);
    const issuedAt = Math.floor(nowMs / 1000);
    const receipt = await signShopReceipt(env.HMAC_SECRET, {
      kind: 'jade-purchase',
      uid: caller.uid,
      itemId,
      costJade: jadeCost,
      remainingJade: wallet.jadeCoins,
      iat: issuedAt,
    });

    await saveBillingWallet(env.OTP_KV, caller.uid, wallet, nowMs);
    await env.OTP_KV.put(lockKey, JSON.stringify({ itemId, costJade: jadeCost, iat: issuedAt, receipt }));
    await appendShopReceiptKv(env.OTP_KV, caller.uid, {
      kind: 'jade-purchase',
      itemId,
      costJade: jadeCost,
      iat: issuedAt,
      receipt,
    });

    return jsonResponse(request, env, 200, {
      ok: true,
      itemId,
      costJade: jadeCost,
      jadeCoins: wallet.jadeCoins,
      receipt,
    });
  });
}

function readFirestoreNumericField(field) {
  if (!field || typeof field !== 'object') return NaN;
  if (field.integerValue !== undefined) return Number(field.integerValue);
  if (field.doubleValue !== undefined) return Number(field.doubleValue);
  return NaN;
}

/**
 * Đọc XP Sổ Mùa phía server trực tiếp từ hồ sơ Firestore `users/{uid}` của chính tài khoản đã xác thực
 * (dùng Firebase ID Token đã kiểm chữ ký RS256). Fail-closed: nếu không đọc được nguồn server thì trả lỗi
 * để từ chối claim — TUYỆT ĐỐI không tin `body.passXp` từ client.
 */
export async function fetchServerPassXpFromFirestore(
  uid,
  idToken,
  seasonId,
  env,
  fetchImpl = fetch,
) {
  if (!uid || !idToken || typeof fetchImpl !== 'function') {
    return { ok: false, error: 'server-xp-unavailable' };
  }
  const projectId = String((env && env.FIREBASE_PROJECT_ID) || DEFAULT_FIREBASE_PROJECT_ID).trim();
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/users/${encodeURIComponent(uid)}`;
  let res;
  try {
    res = await fetchImpl(url, {
      method: 'GET',
      headers: { Authorization: `Bearer ${idToken}` },
    });
  } catch {
    return { ok: false, error: 'server-xp-unavailable' };
  }
  if (!res) {
    return { ok: false, error: 'server-xp-unavailable' };
  }
  if (res.status === 404) {
    return { ok: true, found: false, passXp: 0 };
  }
  if (!res.ok) {
    return { ok: false, error: 'server-xp-unavailable', status: res.status };
  }
  let doc;
  try {
    doc = await res.json();
  } catch {
    return { ok: false, error: 'server-xp-unavailable' };
  }
  const fields =
    doc && typeof doc === 'object' && doc.fields && typeof doc.fields === 'object'
      ? doc.fields
      : null;
  if (!fields) {
    return { ok: false, error: 'server-xp-missing' };
  }

  const maxSeasonXp = SEASON_PASS_TIERS.length * PASS_XP_PER_LEVEL;
  const docSeasonId =
    typeof fields.passSeasonId?.stringValue === 'string'
      ? fields.passSeasonId.stringValue.trim()
      : '';
  if (docSeasonId) {
    if (docSeasonId !== seasonId) {
      return { ok: true, found: true, passXp: 0 };
    }
    const rawPassXp = readFirestoreNumericField(fields.passXp);
    if (!Number.isFinite(rawPassXp) || rawPassXp < 0) {
      return { ok: false, error: 'server-xp-missing' };
    }
    // Nếu có trường tổng `xp`, passXp trong 1 mùa không bao giờ được vượt tổng XP tích lũy.
    const rawTotalXp = readFirestoreNumericField(fields.xp);
    const boundedPassXp =
      Number.isFinite(rawTotalXp) && rawTotalXp >= 0 ? Math.min(rawPassXp, rawTotalXp) : rawPassXp;
    return { ok: true, found: true, passXp: Math.min(maxSeasonXp, Math.floor(boundedPassXp)) };
  }

  // Tài khoản đã đồng bộ trên bản cũ chưa có field passSeasonId/passXp: dùng `xp` thật từ hồ sơ Firestore.
  const rawXp = readFirestoreNumericField(fields.xp);
  if (!Number.isFinite(rawXp) || rawXp < 0) {
    return { ok: false, error: 'server-xp-missing' };
  }
  return { ok: true, found: true, passXp: Math.min(maxSeasonXp, Math.floor(rawXp)) };
}

/**
 * Nhận quà 1 mốc trong Sổ Mùa (hàng Free hoặc hàng Pass Tháng).
 * - Hàng Pass Tháng kiểm tra quyền sở hữu trực tiếp từ sổ cái `OTP_KV`.
 * - XP Sổ Mùa CHỈ lấy từ nguồn server (`wallet.passBonusXp[seasonId]` trong KV + hồ sơ Firestore `users/{uid}`),
 *   bỏ hoàn toàn việc tin `body.passXp` từ client; không đọc được nguồn server thì từ chối claim.
 */
export async function handlePassClaim(
  request,
  env,
  nowMs = Date.now(),
  fetchImpl = fetch,
) {
  if (!env || !env.OTP_KV || !env.HMAC_SECRET) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const body = await readJson(request);
  const currentSeasonId = getSeasonIdVn(nowMs);
  const seasonId = String(body?.seasonId ?? currentSeasonId).trim();
  const level = Number(body?.level);
  const track = body?.track === 'paid' ? 'paid' : 'free';
  const maxSeasonXp = SEASON_PASS_TIERS.length * PASS_XP_PER_LEVEL;

  if (!/^\d{4}-\d{2}$/.test(seasonId)) {
    return jsonResponse(request, env, 400, { ok: false, error: 'invalid-season' });
  }
  if (seasonId !== currentSeasonId) {
    return jsonResponse(request, env, 400, {
      ok: false,
      error: 'season-mismatch',
      currentSeasonId,
    });
  }
  const tier = Number.isInteger(level) ? SEASON_PASS_TIERS.find((t) => t.level === level) : null;
  if (!tier) {
    return jsonResponse(request, env, 404, { ok: false, error: 'unknown-tier' });
  }

  return withKeyLock(`wallet:${caller.uid}`, async () => {
    const wallet = await loadBillingWallet(env.OTP_KV, caller.uid, nowMs);
    if (track === 'paid' && !isPassActiveForSeason(wallet, seasonId, nowMs)) {
      return jsonResponse(request, env, 403, { ok: false, error: 'pass-required' });
    }

    const bonusXp = Math.max(0, Math.floor(Number(wallet.passBonusXp[seasonId]) || 0));
    const requiredXp = level * PASS_XP_PER_LEVEL;
    let effectiveXp = bonusXp;

    if (effectiveXp < requiredXp) {
      const xpLookup = await fetchServerPassXpFromFirestore(
        caller.uid,
        caller.idToken,
        seasonId,
        env,
        fetchImpl,
      );
      if (!xpLookup.ok) {
        return jsonResponse(request, env, 503, {
          ok: false,
          error: xpLookup.error || 'server-xp-unavailable',
        });
      }
      if (!xpLookup.found && bonusXp === 0) {
        return jsonResponse(request, env, 400, {
          ok: false,
          error: 'server-xp-not-found',
          requiredXp,
          effectiveXp: 0,
        });
      }
      effectiveXp = Math.min(maxSeasonXp, xpLookup.passXp + bonusXp);
    }

    if (effectiveXp < requiredXp) {
      return jsonResponse(request, env, 400, {
        ok: false,
        error: 'level-not-reached',
        requiredXp,
        effectiveXp,
      });
    }

    const claimKey = `billing:pass:${caller.uid}:${seasonId}:${track}:${level}`;
    if (await env.OTP_KV.get(claimKey)) {
      return jsonResponse(request, env, 409, { ok: false, error: 'already-claimed' });
    }

    const reward = track === 'paid' ? tier.paid : tier.free;
    const rewardXu = Number(reward.xu || 0);
    const rewardJade = Number(reward.jade || 0);
    const rewardFreezes = Number(reward.freezes || 0);
    const rewardItemId = reward.itemId || null;

    if (rewardJade > 0) {
      wallet.jadeCoins += rewardJade;
      // Ngọc thưởng từ hàng Miễn phí không tính EXP VIP (chống cày/giả XP để tự mở VIP miễn phí).
      if (track === 'free') {
        wallet.freeJadeCoins = Math.max(0, Math.floor(Number(wallet.freeJadeCoins) || 0)) + rewardJade;
      }
    }
    const bucket = track === 'paid' ? wallet.claimedPaid : wallet.claimedFree;
    const list = Array.isArray(bucket[seasonId]) ? bucket[seasonId].slice() : [];
    if (!list.includes(level)) list.push(level);
    bucket[seasonId] = list.sort((a, b) => a - b);

    const issuedAt = Math.floor(nowMs / 1000);
    const receipt = await signShopReceipt(env.HMAC_SECRET, {
      kind: 'pass-claim',
      uid: caller.uid,
      seasonId,
      track,
      level,
      rewardXu,
      rewardJade,
      rewardItemId,
      iat: issuedAt,
    });

    await env.OTP_KV.put(claimKey, JSON.stringify({ level, track, iat: issuedAt, receipt }));
    await saveBillingWallet(env.OTP_KV, caller.uid, wallet, nowMs);
    await appendShopReceiptKv(env.OTP_KV, caller.uid, {
      kind: 'pass-claim',
      seasonId,
      track,
      level,
      rewardXu,
      rewardJade,
      rewardItemId,
      iat: issuedAt,
      receipt,
    });

    return jsonResponse(request, env, 200, {
      ok: true,
      seasonId,
      track,
      level,
      rewardXu,
      rewardJade,
      rewardFreezes,
      rewardItemId,
      wallet,
      receipt,
    });
  });
}

/** Điểm danh Sổ Mùa hàng ngày (1 lần/ngày theo giờ VN): tặng Xu Tre + 30 XP Mùa (+ bonus Ngọc Tre cho chủ Pass). */
export async function handlePassCheckin(
  request,
  env,
  nowMs = Date.now(),
  fetchImpl = fetch,
) {
  if (!env || !env.OTP_KV || !env.HMAC_SECRET) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const ymd = getYmdVn(nowMs);
  const seasonId = getSeasonIdVn(nowMs);
  const lockKey = `billing:checkin:${caller.uid}:${ymd}`;
  return withKeyLock(`wallet:${caller.uid}`, async () => {
    if (await env.OTP_KV.get(lockKey)) {
      return jsonResponse(request, env, 409, { ok: false, error: 'already-checked-in', ymd });
    }

    const wallet = await loadBillingWallet(env.OTP_KV, caller.uid, nowMs);
    const passActive = isPassActiveForSeason(wallet, seasonId, nowMs);
    const rewardXu = passActive ? 25 : 15;
    const rewardJade = passActive ? 5 : 0;
    const rewardPassXp = 30;

    wallet.jadeCoins += rewardJade;
    if (rewardJade > 0) {
      wallet.freeJadeCoins = Math.max(0, Math.floor(Number(wallet.freeJadeCoins) || 0)) + rewardJade;
    }
    if (!wallet.checkinDates.includes(ymd)) wallet.checkinDates.push(ymd);
    wallet.passBonusXp[seasonId] = Number(wallet.passBonusXp[seasonId] || 0) + rewardPassXp;

    const issuedAt = Math.floor(nowMs / 1000);
    const receipt = await signShopReceipt(env.HMAC_SECRET, {
      kind: 'pass-checkin',
      uid: caller.uid,
      ymd,
      rewardXu,
      rewardJade,
      rewardPassXp,
      iat: issuedAt,
    });

    await env.OTP_KV.put(lockKey, JSON.stringify({ ymd, rewardXu, rewardJade, iat: issuedAt }), {
      expirationTtl: 86400 * 45,
    });
    await saveBillingWallet(env.OTP_KV, caller.uid, wallet, nowMs);

    return jsonResponse(request, env, 200, {
      ok: true,
      ymd,
      seasonId,
      passActive,
      rewardXu,
      rewardJade,
      rewardPassXp,
      wallet,
      receipt,
    });
  });
}

/**
 * Nhận quà lên mốc VIP (1 lần duy nhất cho mỗi cấp VIP 1..15).
 * Xác thực điểm VIP trực tiếp từ sổ cái server (chỉ tính tiền nạp & Ngọc nạp thật, không tính Ngọc thưởng miễn phí).
 */
export async function handleVipClaim(
  request,
  env,
  nowMs = Date.now(),
  fetchImpl = fetch,
) {
  if (!env || !env.OTP_KV || !env.HMAC_SECRET) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const body = await readJson(request);
  const level = Number(body?.level);
  const tier = Number.isInteger(level) ? VIP_TIERS.find((t) => t.level === level) : null;
  if (!tier) {
    return jsonResponse(request, env, 404, { ok: false, error: 'unknown-vip-tier' });
  }

  return withKeyLock(`wallet:${caller.uid}`, async () => {
    const wallet = await loadBillingWallet(env.OTP_KV, caller.uid, nowMs);
    const effectiveExp = computeEffectiveVipExp(wallet);
    if (effectiveExp < tier.minExp) {
      return jsonResponse(request, env, 400, {
        ok: false,
        error: 'vip-level-not-reached',
        requiredExp: tier.minExp,
        currentExp: effectiveExp,
      });
    }

    const claimKey = `billing:vip:${caller.uid}:${level}`;
    if (await env.OTP_KV.get(claimKey)) {
      return jsonResponse(request, env, 409, { ok: false, error: 'already-claimed' });
    }

    const rewardXu = Number(tier.reward.xu || 0);
    const rewardJade = Number(tier.reward.jade || 0);
    const rewardFreezes = Number(tier.reward.freezes || 0);

    wallet.vipExp = Math.max(wallet.vipExp, effectiveExp);
    if (rewardJade > 0) {
      wallet.jadeCoins += rewardJade;
      // Ngọc thưởng lên cấp VIP không tự cộng dồn vào EXP VIP để leo cấp kế tiếp.
      wallet.freeJadeCoins = Math.max(0, Math.floor(Number(wallet.freeJadeCoins) || 0)) + rewardJade;
    }
    const claimed = Array.isArray(wallet.claimedVipLevels) ? wallet.claimedVipLevels.slice() : [];
    if (!claimed.includes(level)) claimed.push(level);
    wallet.claimedVipLevels = claimed.sort((a, b) => a - b);

    const issuedAt = Math.floor(nowMs / 1000);
    const receipt = await signShopReceipt(env.HMAC_SECRET, {
      kind: 'vip-claim',
      uid: caller.uid,
      level,
      rewardXu,
      rewardJade,
      rewardFreezes,
      iat: issuedAt,
    });

    await env.OTP_KV.put(claimKey, JSON.stringify({ level, iat: issuedAt, receipt }));
    await saveBillingWallet(env.OTP_KV, caller.uid, wallet, nowMs);
    await appendShopReceiptKv(env.OTP_KV, caller.uid, {
      kind: 'vip-claim',
      level,
      rewardXu,
      rewardJade,
      rewardFreezes,
      iat: issuedAt,
      receipt,
    });

    const nextExp = computeEffectiveVipExp(wallet);
    return jsonResponse(request, env, 200, {
      ok: true,
      level,
      rewardXu,
      rewardJade,
      rewardFreezes,
      vipExp: nextExp,
      vipLevel: computeVipLevelFromExp(nextExp),
      wallet,
      receipt,
    });
  });
}

// ---------- Entry ----------

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(request, env) });
    }
    if (url.pathname === '/health' && request.method === 'GET') {
      return jsonResponse(request, env, 200, { ok: true, service: 'yubao-api' });
    }
    if (url.pathname === '/send-code' && request.method === 'POST') {
      return handleSendCode(request, env);
    }
    if (url.pathname === '/verify-code' && request.method === 'POST') {
      return handleVerifyCode(request, env);
    }
    if (url.pathname === '/verify-turnstile' && request.method === 'POST') {
      return handleVerifyTurnstile(request, env);
    }
    if (url.pathname === '/shop/validate-purchase' && request.method === 'POST') {
      return handleShopValidatePurchase(request, env);
    }
    if (url.pathname === '/shop/redeem-gift' && request.method === 'POST') {
      return handleShopRedeemGift(request, env);
    }
    if (url.pathname === '/shop/receipts' && request.method === 'GET') {
      return handleShopGetReceipts(request, env);
    }
    if (url.pathname === '/shop/limited' && request.method === 'GET') {
      return jsonResponse(request, env, 200, { ok: true, open: limitedOpenMap(env) });
    }
    if (url.pathname === '/billing/wallet' && request.method === 'GET') {
      return handleBillingGetWallet(request, env);
    }
    if (url.pathname === '/billing/create-order' && request.method === 'POST') {
      return handleBillingCreateOrder(request, env);
    }
    if (url.pathname === '/billing/order-status' && request.method === 'GET') {
      return handleBillingOrderStatus(request, env);
    }
    if (url.pathname === '/billing/cancel-order' && request.method === 'POST') {
      return handleBillingCancelOrder(request, env);
    }
    if (url.pathname === '/billing/webhook/payos' && request.method === 'POST') {
      return handlePayOsWebhook(request, env);
    }
    if (url.pathname === '/billing/webhook/sepay' && request.method === 'POST') {
      return handleSePayWebhook(request, env);
    }
    if (url.pathname === '/billing/admin/confirm-order' && request.method === 'POST') {
      return handleAdminConfirmOrder(request, env);
    }
    if (url.pathname === '/billing/spend-jade' && request.method === 'POST') {
      return handleBillingSpendJade(request, env);
    }
    if (url.pathname === '/billing/pass/claim' && request.method === 'POST') {
      return handlePassClaim(request, env);
    }
    if (url.pathname === '/billing/pass/checkin' && request.method === 'POST') {
      return handlePassCheckin(request, env);
    }
    if (url.pathname === '/billing/vip/claim' && request.method === 'POST') {
      return handleVipClaim(request, env);
    }
    return jsonResponse(request, env, 404, { ok: false, error: 'not-found' });
  },
};
