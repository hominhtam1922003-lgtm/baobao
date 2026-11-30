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

const DEFAULT_ALLOWED_ORIGINS = ['https://yubao.online'];
const DEFAULT_MAIL_FROM = 'Yubao <no-reply@yubao.online>';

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
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function jsonResponse(request, env, status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...corsHeaders(request, env) },
  });
}

async function readJson(request) {
  try {
    return await request.json();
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

// ---------- Entry ----------

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(request, env) });
    }
    if (url.pathname === '/health' && request.method === 'GET') {
      return jsonResponse(request, env, 200, { ok: true, service: 'yubao-otp' });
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
    return jsonResponse(request, env, 404, { ok: false, error: 'not-found' });
  },
};
