import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const encoder = new TextEncoder();

const DEFAULT_ALLOWED_ORIGINS = [
  'https://dcdm.vercel.app',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

const MAX_ENQUIRY_BYTES = 32 * 1024;
const MAX_REVIEW_BYTES = 3 * 1024 * 1024;
const RATE_LIMIT_ENQUIRY_IP_MAX = 10;
const RATE_LIMIT_REVIEW_IP_MAX = 5;
const RATE_LIMIT_GLOBAL_MAX = 100;
const DUPLICATE_TTL_SECONDS = 300;

function getCorsHeaders(req: Request): Record<string, string> {
  const configured = (Deno.env.get('ALLOWED_ORIGINS') || '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  const allowlist = configured.length > 0 ? configured : DEFAULT_ALLOWED_ORIGINS;
  const origin = (req.headers.get('origin') || '').trim().replace(/\/+$/, '');
  const headers: Record<string, string> = {
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
  if (origin && allowlist.includes(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

function extractTrustedClientIp(req: Request): string {
  const cfIp = req.headers.get('cf-connecting-ip')?.trim();
  if (cfIp && /^[0-9a-fA-F:.]{3,45}$/.test(cfIp)) return cfIp;
  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp && /^[0-9a-fA-F:.]{3,45}$/.test(realIp)) return realIp;
  const xff = req.headers.get('x-forwarded-for');
  if (xff) {
    const parts = xff.split(',').map((s) => s.trim()).filter(Boolean);
    const rightmost = parts[parts.length - 1];
    if (rightmost && /^[0-9a-fA-F:.]{3,45}$/.test(rightmost)) return rightmost;
  }
  return 'unknown';
}

async function readBodyLimited(req: Request, maxBytes: number): Promise<string | null> {
  const reader = req.body?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const combined = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    combined.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(combined);
}

type RateResult = 'allowed' | 'limited' | 'unavailable';

async function checkRateLimit(key: string, max: number): Promise<RateResult> {
  const redisUrl = Deno.env.get('UPSTASH_REDIS_REST_URL') || '';
  const redisToken = Deno.env.get('UPSTASH_REDIS_REST_TOKEN') || '';
  if (!redisUrl || !redisToken) return 'unavailable';
  try {
    const lua = 'local c = redis.call("INCR", KEYS[1]); if c == 1 then redis.call("EXPIRE", KEYS[1], 60); end; return c;';
    const res = await fetch(redisUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${redisToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(['EVAL', lua, '1', key]),
    });
    if (!res.ok) return 'unavailable';
    const data = await res.json();
    const count = Number(data?.result);
    if (!Number.isFinite(count)) return 'unavailable';
    return count > max ? 'limited' : 'allowed';
  } catch {
    return 'unavailable';
  }
}

async function claimDuplicateKey(fingerprint: string): Promise<'ok' | 'duplicate' | 'unavailable'> {
  const redisUrl = Deno.env.get('UPSTASH_REDIS_REST_URL') || '';
  const redisToken = Deno.env.get('UPSTASH_REDIS_REST_TOKEN') || '';
  if (!redisUrl || !redisToken) return 'unavailable';
  try {
    const res = await fetch(redisUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${redisToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(['SET', `rl:form:dup:${fingerprint}`, '1', 'EX', String(DUPLICATE_TTL_SECONDS), 'NX']),
    });
    if (!res.ok) return 'unavailable';
    const data = await res.json();
    return data?.result === 'OK' ? 'ok' : 'duplicate';
  } catch {
    return 'unavailable';
  }
}

async function releaseDuplicateKey(fingerprint: string): Promise<void> {
  const redisUrl = Deno.env.get('UPSTASH_REDIS_REST_URL') || '';
  const redisToken = Deno.env.get('UPSTASH_REDIS_REST_TOKEN') || '';
  if (!redisUrl || !redisToken) return;
  try {
    await fetch(redisUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${redisToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(['DEL', `rl:form:dup:${fingerprint}`]),
    });
  } catch {
    // Best-effort cleanup
  }
}

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(input));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function verifyTurnstile(token: string, ip: string): Promise<'ok' | 'failed' | 'unconfigured'> {
  const secret = Deno.env.get('TURNSTILE_SECRET_KEY') || '';
  if (!secret) {
    if (Deno.env.get('CAPTCHA_BYPASS_NONPROD') === 'true') {
      return 'ok';
    }
    return 'unconfigured';
  }
  if (!token || token.length > 4096) return 'failed';
  try {
    const form = new URLSearchParams();
    form.set('secret', secret);
    form.set('response', token);
    if (ip && ip !== 'unknown') form.set('remoteip', ip);
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    });
    if (!res.ok) return 'failed';
    const data = await res.json();
    return data?.success === true ? 'ok' : 'failed';
  } catch {
    return 'failed';
  }
}

function stripControls(val: unknown, maxLen: number): string {
  return String(val ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

function neutralizeCsv(val: string): string {
  return /^[\s]*[=+\-@\t\r\n]/.test(val) ? `'${val}` : val;
}

function sanitizeField(val: unknown, maxLen: number): string {
  return neutralizeCsv(stripControls(val, maxLen));
}

function normalizePhone(raw: unknown): string {
  const str = stripControls(raw, 30);
  if (!/^[+\d\s().-]+$/.test(str)) return '';
  const digits = str.replace(/\D/g, '');
  if (/^[6-9]\d{9}$/.test(digits)) return digits;
  if (/^0[6-9]\d{9}$/.test(digits)) return digits.slice(1);
  if (/^91[6-9]\d{9}$/.test(digits)) return digits.slice(2);
  return '';
}

function isSafeEmail(email: string): boolean {
  if (!email) return true; // optional on some forms
  return email.length <= 160 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidIdDoc(dataUrl: string): boolean {
  if (!dataUrl) return true;
  if (dataUrl.length > 2.5 * 1024 * 1024) return false;
  return /^data:(image\/(jpeg|png|webp)|application\/pdf);base64,[A-Za-z0-9+/=]+$/.test(dataUrl);
}

Deno.serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);
  const jsonResponse = (body: Record<string, unknown>, status: number) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: 'Service unavailable' }, 500);
  }

  const contentLength = req.headers.get('content-length');
  if (contentLength && (!/^\d+$/.test(contentLength) || Number(contentLength) > MAX_REVIEW_BYTES)) {
    return jsonResponse({ error: 'Request payload too large' }, 413);
  }

  let rawBody: string | null;
  try {
    rawBody = await readBodyLimited(req, MAX_REVIEW_BYTES);
  } catch {
    return jsonResponse({ error: 'Invalid request body' }, 400);
  }
  if (rawBody === null) {
    return jsonResponse({ error: 'Request payload too large' }, 413);
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }

  const formType = String(payload.formType || '').trim();
  if (formType !== 'enquiry' && formType !== 'review') {
    return jsonResponse({ error: 'Invalid form type' }, 400);
  }

  if (formType === 'enquiry' && rawBody.length > MAX_ENQUIRY_BYTES) {
    return jsonResponse({ error: 'Request payload too large' }, 413);
  }

  // Honeypot field: reject silently as invalid submission
  if (stripControls(payload.website, 200) !== '') {
    return jsonResponse({ error: 'Submission rejected' }, 400);
  }

  const clientIp = extractTrustedClientIp(req);
  const ipMax = formType === 'enquiry' ? RATE_LIMIT_ENQUIRY_IP_MAX : RATE_LIMIT_REVIEW_IP_MAX;
  const rlIp = await checkRateLimit(`rl:form:${formType}:ip:${clientIp}`, ipMax);
  if (rlIp === 'unavailable') return jsonResponse({ error: 'Temporarily unavailable' }, 503);
  if (rlIp === 'limited') return jsonResponse({ error: 'Too many submissions. Please try again shortly.' }, 429);

  const rlGlobal = await checkRateLimit('rl:form:global', RATE_LIMIT_GLOBAL_MAX);
  if (rlGlobal === 'unavailable') return jsonResponse({ error: 'Temporarily unavailable' }, 503);
  if (rlGlobal === 'limited') return jsonResponse({ error: 'Too many submissions. Please try again shortly.' }, 429);

  const captcha = await verifyTurnstile(stripControls(payload.captchaToken, 4096), clientIp);
  if (captcha === 'unconfigured') {
    return jsonResponse({ error: 'Bot verification is not configured' }, 503);
  }
  if (captcha === 'failed') {
    return jsonResponse({ error: 'Bot verification failed. Please retry.' }, 403);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey);

  if (formType === 'enquiry') {
    const studentName = sanitizeField(payload.student_name || payload.student || payload.name, 120);
    const phone = normalizePhone(payload.phone);
    const email = stripControls(payload.email, 160).toLowerCase();
    const universityName = sanitizeField(payload.university_name || payload.university || 'Shortlist Pending', 160);
    const courseName = sanitizeField(payload.course_name || payload.course || 'Online Degree', 160);
    const triggerField = sanitizeField(payload.trigger_field || payload.triggerField || 'Counselling Request', 120);
    const pageUrl = stripControls(payload.page_url || payload.pageUrl || '/', 200);
    const source = sanitizeField(payload.source || 'Website Form', 80);
    const question = sanitizeField(payload.question || '', 2000);

    if (!studentName || !phone) {
      return jsonResponse({ error: 'Please provide your name and a valid 10-digit Indian mobile number.' }, 400);
    }
    if (!isSafeEmail(email)) {
      return jsonResponse({ error: 'Please provide a valid email address.' }, 400);
    }
    if (!pageUrl.startsWith('/')) {
      return jsonResponse({ error: 'Invalid page URL.' }, 400);
    }

    const fingerprint = await sha256Hex(`enquiry|${phone}|${email}|${courseName}|${universityName}`);
    const dup = await claimDuplicateKey(fingerprint);
    if (dup === 'unavailable') return jsonResponse({ error: 'Temporarily unavailable' }, 503);
    if (dup === 'duplicate') {
      return jsonResponse({ error: 'Your enquiry was already received recently. A counsellor will contact you soon.' }, 409);
    }

    const { error } = await supabase.from('student_enquiries').insert({
      student_name: studentName,
      phone,
      email,
      university_name: universityName,
      course_name: courseName,
      trigger_field: triggerField,
      page_url: pageUrl,
      source,
      status: 'New',
      question,
    });
    if (error) {
      await releaseDuplicateKey(fingerprint);
      console.error('submit-public-form enquiry insert failed:', error.code);
      return jsonResponse({ error: 'Unable to submit enquiry right now.' }, 500);
    }
    return jsonResponse({ ok: true }, 201);
  }

  // formType === 'review'
  const studentName = sanitizeField(payload.student_name || payload.name, 120);
  const phone = normalizePhone(payload.phone);
  const email = stripControls(payload.email, 160).toLowerCase();
  const universityName = sanitizeField(payload.university_name || payload.university, 160);
  const programmeName = sanitizeField(payload.programme_name || payload.programme, 160);
  const relation = sanitizeField(payload.relation, 80);
  const rating = Number(payload.rating);
  const reviewBody = sanitizeField(payload.review_body || payload.body, 2000);
  const idDocUrl = stripControls(payload.id_doc_url || payload.idDoc, Math.floor(2.6 * 1024 * 1024));

  if (!studentName || !universityName || !reviewBody) {
    return jsonResponse({ error: 'Please fill in your name, university, and review.' }, 400);
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return jsonResponse({ error: 'Rating must be between 1 and 5.' }, 400);
  }
  if (payload.phone && !phone) {
    return jsonResponse({ error: 'Please enter a valid 10-digit Indian mobile number.' }, 400);
  }
  if (!isSafeEmail(email)) {
    return jsonResponse({ error: 'Please enter a valid email address.' }, 400);
  }
  if (!isValidIdDoc(idDocUrl)) {
    return jsonResponse({ error: 'ID attachment must be a valid JPEG, PNG, WebP, or PDF file under 2 MB.' }, 400);
  }

  const fingerprint = await sha256Hex(`review|${phone || email || studentName}|${universityName}|${reviewBody.slice(0, 120)}`);
  const dup = await claimDuplicateKey(fingerprint);
  if (dup === 'unavailable') return jsonResponse({ error: 'Temporarily unavailable' }, 503);
  if (dup === 'duplicate') {
    return jsonResponse({ error: 'This review was already submitted recently.' }, 409);
  }

  const looksSuspicious = !idDocUrl && (rating <= 2 || /(scam|fraud|http:\/\/|https:\/\/|fake degree)/i.test(reviewBody));
  const { error } = await supabase.from('student_reviews').insert({
    student_name: studentName,
    phone,
    email,
    university_name: universityName,
    programme_name: programmeName,
    relation,
    rating,
    review_body: reviewBody,
    id_doc_url: idDocUrl || null,
    verified_student: false,
    status: looksSuspicious ? 'Flagged' : 'Pending',
    flagged_reason: looksSuspicious
      ? 'Auto-flagged for admin verification (low rating or suspicious keywords without ID card)'
      : null,
  });
  if (error) {
    await releaseDuplicateKey(fingerprint);
    console.error('submit-public-form review insert failed:', error.code);
    return jsonResponse({ error: 'Unable to submit review right now.' }, 500);
  }

  return jsonResponse({ ok: true }, 201);
});
