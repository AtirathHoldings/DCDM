// Supabase Edge Function: Secure Webhook Ingestion for Meta Ads & Google Ads
// Deploy to staging: supabase functions deploy ad-lead-webhook --project-ref shhwrfxjmilrpqsvyijf

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const encoder = new TextEncoder();
const RATE_LIMIT_IP_MAX = 60;
const RATE_LIMIT_PROVIDER_MAX = 120;
const RATE_LIMIT_GLOBAL_MAX = 200;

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

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

type RateLimitResult = 'allowed' | 'limited' | 'unavailable';

async function checkRateLimit(key: string, max: number): Promise<RateLimitResult> {
  const redisUrl = Deno.env.get('UPSTASH_REDIS_REST_URL') || '';
  const redisToken = Deno.env.get('UPSTASH_REDIS_REST_TOKEN') || '';
  if (!redisUrl || !redisToken) {
    return 'unavailable';
  }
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

async function readBodyLimited(req: Request, maxBytes: number): Promise<string | null> {
  const reader = req.body?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(combined);
}

function validateExternalLeadId(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const id = value.trim();
  if (!id || id.length > 200) return null;
  if (/[\u0000-\u001F\u007F]/.test(id)) return null;
  return id;
}

type EventLockResult =
  | { status: 'acquired'; token: string }
  | { status: 'duplicate' }
  | { status: 'unavailable' };

async function redisCommand(command: unknown[]): Promise<any> {
  const redisUrl = Deno.env.get('UPSTASH_REDIS_REST_URL') || '';
  const redisToken = Deno.env.get('UPSTASH_REDIS_REST_TOKEN') || '';
  if (!redisUrl || !redisToken) {
    throw new Error('Redis is not configured');
  }
  const response = await fetch(redisUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${redisToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(command),
  });
  if (!response.ok) {
    throw new Error('Redis request failed');
  }
  const result = await response.json();
  if (result?.error) {
    throw new Error('Redis command failed');
  }
  return result?.result;
}

async function claimEventLock(eventId: string): Promise<EventLockResult> {
  const token = crypto.randomUUID();
  try {
    const result = await redisCommand(['SET', `rl:event:${eventId}`, token, 'EX', '30', 'NX']);
    return result === 'OK' ? { status: 'acquired', token } : { status: 'duplicate' };
  } catch {
    return { status: 'unavailable' };
  }
}

async function releaseEventLock(eventId: string, token: string): Promise<void> {
  const lua = `
    if redis.call("GET", KEYS[1]) == ARGV[1] then
      return redis.call("DEL", KEYS[1])
    end
    return 0
  `;
  await redisCommand(['EVAL', lua, '1', `rl:event:${eventId}`, token]);
}

async function markEventProcessed(eventId: string, token: string): Promise<boolean> {
  const lua = `
    if redis.call("GET", KEYS[1]) == ARGV[1] then
      redis.call("SET", KEYS[1], "processed", "EX", 86400)
      return 1
    end
    return 0
  `;
  const result = await redisCommand(['EVAL', lua, '1', `rl:event:${eventId}`, token]);
  return Number(result) === 1;
}

async function verifyMetaSignature(rawBody: string, signatureHeader: string | null, secret: string): Promise<boolean> {
  if (!signatureHeader || !signatureHeader.startsWith('sha256=') || !secret) return false;
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(rawBody));
  const expected = 'sha256=' + Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, '0')).join('');
  return timingSafeEqual(expected, signatureHeader);
}

function sanitizeText(val: unknown): string {
  const str = String(val ?? '').trim().slice(0, 500);
  return /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
}

Deno.serve(async (req) => {
  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (!supabaseUrl || !serviceRoleKey) {
    return new Response('Server misconfigured', { status: 500 });
  }

  const url = new URL(req.url);
  const clientIp = extractTrustedClientIp(req);

  // Meta Webhook Verification Challenge (GET) - separate rate-limit bucket
  if (req.method === 'GET') {
    const rl = await checkRateLimit(`rl:webhook:get:ip:${clientIp}`, RATE_LIMIT_IP_MAX);
    if (rl === 'unavailable') return new Response('Rate limiter unavailable', { status: 503 });
    if (rl === 'limited') return new Response('Too Many Requests', { status: 429 });
    const mode = url.searchParams.get('hub.mode');
    const token = url.searchParams.get('hub.verify_token');
    const challenge = url.searchParams.get('hub.challenge');
    const expectedToken = Deno.env.get('META_VERIFY_TOKEN') || '';
    if (mode === 'subscribe' && expectedToken && token && timingSafeEqual(token, expectedToken)) {
      return new Response(challenge || '', { status: 200 });
    }
    return new Response('Forbidden', { status: 403 });
  }

  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }
  const rlIp = await checkRateLimit(`rl:webhook:ip:${clientIp}`, RATE_LIMIT_IP_MAX);
  if (rlIp === 'unavailable') return new Response('Rate limiter unavailable', { status: 503 });
  if (rlIp === 'limited') return new Response('Too Many Requests (IP)', { status: 429 });

  // Require fresh timestamp header (<= 5 minutes) for replay protection
  const tsHeader = req.headers.get('x-webhook-timestamp');
  if (!tsHeader) {
    return new Response('Missing Webhook Timestamp', { status: 401 });
  }
  const tsMs = Number(tsHeader) * (tsHeader.length <= 10 ? 1000 : 1);
  if (!Number.isFinite(tsMs) || Math.abs(Date.now() - tsMs) > 5 * 60 * 1000) {
    return new Response('Stale Webhook Timestamp', { status: 401 });
  }

  const contentLengthHeader = req.headers.get('content-length');
  if (contentLengthHeader !== null) {
    if (!/^\d+$/.test(contentLengthHeader)) {
      return new Response('Invalid Content-Length', { status: 400 });
    }
    if (Number(contentLengthHeader) > 512 * 1024) {
      return new Response('Payload Too Large', { status: 413 });
    }
  }

  let rawBody: string;
  try {
    const body = await readBodyLimited(req, 512 * 1024);
    if (body === null) {
      return new Response('Payload Too Large', { status: 413 });
    }
    rawBody = body;
  } catch {
    return new Response('Invalid request body', { status: 400 });
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return new Response('Invalid JSON', { status: 400 });
  }

  const metaSig = req.headers.get('x-hub-signature-256');
  const isMeta = Boolean(metaSig);
  const isGoogle = typeof payload.google_key === 'string';

  if (isMeta || isGoogle) {
    const provider = isMeta ? 'meta' : 'google';
    const rlProvider = await checkRateLimit(`rl:webhook:provider:${provider}`, RATE_LIMIT_PROVIDER_MAX);
    if (rlProvider === 'unavailable') return new Response('Rate limiter unavailable', { status: 503 });
    if (rlProvider === 'limited') return new Response('Too Many Requests (Provider)', { status: 429 });
  }

  if (isMeta) {
    const ok = await verifyMetaSignature(rawBody, metaSig, Deno.env.get('META_APP_SECRET') || '');
    if (!ok) return new Response('Invalid Meta Signature', { status: 401 });
  } else if (isGoogle) {
    const expectedKey = Deno.env.get('GOOGLE_ADS_WEBHOOK_KEY') || '';
    if (!expectedKey) {
      return new Response('Google Ads webhook disabled', { status: 503 });
    }
    if (!timingSafeEqual(String(payload.google_key), expectedKey)) {
      return new Response('Invalid Google Ads Key', { status: 401 });
    }
  } else {
    return new Response('Unauthorized Source', { status: 401 });
  }

  const rlGlobal = await checkRateLimit('rl:webhook:global', RATE_LIMIT_GLOBAL_MAX);
  if (rlGlobal === 'unavailable') return new Response('Rate limiter unavailable', { status: 503 });
  if (rlGlobal === 'limited') return new Response('Too Many Requests (Global)', { status: 429 });

  const name = sanitizeText(payload.name || payload.full_name);
  const rawPhone = sanitizeText(payload.phone || payload.phone_number || payload.mobile);
  const digitsOnly = /^[+\d\s().-]+$/.test(rawPhone) ? rawPhone.replace(/\D/g, '') : '';
  let phone = '';
  if (/^[6-9]\d{9}$/.test(digitsOnly)) {
    phone = digitsOnly;
  } else if (/^0[6-9]\d{9}$/.test(digitsOnly)) {
    phone = digitsOnly.slice(1);
  } else if (/^91[6-9]\d{9}$/.test(digitsOnly)) {
    phone = digitsOnly.slice(2);
  }
  if (!name || !phone) {
    return new Response('Missing or invalid Indian mobile number', { status: 400 });
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey);

  const externalLeadId = validateExternalLeadId(
    payload.event_id || payload.leadgen_id || payload.lead_id
  );
  if (!externalLeadId) {
    return new Response('Invalid or missing event ID', { status: 400 });
  }
  const lock = await claimEventLock(externalLeadId);
  if (lock.status === 'unavailable') {
    return new Response('Webhook protection temporarily unavailable', { status: 503 });
  }
  if (lock.status === 'duplicate') {
    return new Response('Duplicate or Replayed Event', { status: 409 });
  }
  const lockToken = lock.token;
  const source = isMeta ? 'Meta Ads' : 'Google Ads';
  const programme = sanitizeText(payload.programme_of_interest || payload.target_degree || payload.course);
  const leadRecord = {
    external_lead_id: externalLeadId,
    name,
    phone,
    email: sanitizeText(payload.email || payload.email_id),
    target_degree: programme,
    university_name: sanitizeText(payload.university_name || payload.university),
    source,
    stage: 'New Lead',
    attribution: {
      campaign: sanitizeText(payload.campaign_name || payload.campaign_id || 'Ad_Webhook'),
      adSet: sanitizeText(payload.adset_name || payload.ad_group_id || '-'),
      keyword: sanitizeText(payload.keyword || '-'),
      utm: isMeta ? 'meta_ads' : 'google_ads',
      utm_source: sanitizeText(payload.utm_source || (isMeta ? 'meta' : 'google')),
      utm_medium: sanitizeText(payload.utm_medium || 'cpc'),
      utm_campaign: sanitizeText(payload.utm_campaign || payload.campaign_name || ''),
      page: sanitizeText(payload.page || '/webhook'),
      referrer: sanitizeText(payload.referrer || ''),
      gclid: sanitizeText(payload.gclid || ''),
      fbclid: sanitizeText(payload.fbclid || ''),
      highest_qualification: sanitizeText(payload.highest_qualification || ''),
      specialisation: sanitizeText(payload.specialisation || ''),
      consent: typeof payload.consent === 'boolean'
        ? payload.consent
        : payload.consent === 'true'
          ? true
          : payload.consent === 'false'
            ? false
            : null,
      consent_timestamp: (() => {
        const rawTs = sanitizeText(payload.consent_timestamp || '');
        return rawTs && !Number.isNaN(Date.parse(rawTs)) ? rawTs : null;
      })(),
      consent_source: (typeof payload.consent === 'boolean' || payload.consent === 'true' || payload.consent === 'false') ? source : null,
      consent_form_id: sanitizeText(payload.consent_form_id || payload.form_id || '') || null,
      consent_text_version: sanitizeText(payload.consent_text_version || payload.consent_version || '') || null,
      landingPage: sanitizeText(payload.page || '/webhook'),
    },
    options_shared: [],
  };

  // Section 03 duplicate handling: match on mobile number; keep first lead & add to its history
  const { data: existingByPhone } = await supabase
    .from('crm_leads')
    .select('id')
    .eq('phone', phone)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (existingByPhone?.id) {
    const { error: timelineErr } = await supabase.from('lead_timeline_events').insert({
      lead_id: existingByPhone.id,
      event_type: 'repeat_enquiry',
      description: `Repeat ${source} enquiry (${externalLeadId})${programme ? ` for ${programme}` : ''}`,
      actor_name: 'System Webhook',
      created_at: new Date().toISOString(),
    });
    if (timelineErr) {
      console.error('Failed to log repeat enquiry timeline event:', timelineErr);
      try {
        await releaseEventLock(externalLeadId, lockToken);
      } catch {
        console.error('Could not release event lock');
      }
      return new Response('Database Error', { status: 500 });
    }
    const marked = await markEventProcessed(externalLeadId, lockToken);
    if (!marked) {
      return new Response('Idempotency store unavailable', { status: 503 });
    }
    return new Response(JSON.stringify({ status: 'duplicate_phone_logged', id: existingByPhone.id }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Atomic deduplication via UNIQUE constraint on external_lead_id in crm_leads
  // (trg_audit_crm_lead_changes automatically records the audit trail)
  const { data, error } = externalLeadId
    ? await supabase
        .from('crm_leads')
        .upsert(leadRecord, { onConflict: 'external_lead_id', ignoreDuplicates: true })
        .select('id')
        .maybeSingle()
    : await supabase.from('crm_leads').insert(leadRecord).select('id').single();

  if (error) {
    console.error('CRM lead database insertion failed:', {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });

    try {
      await releaseEventLock(externalLeadId, lockToken);
    } catch {
      console.error('Could not release event lock');
    }

    return new Response(JSON.stringify({ error: 'Failed to store lead' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  try {
    const marked = await markEventProcessed(externalLeadId, lockToken);
    if (!marked) {
      return new Response('Event stored; processing state requires reconciliation', { status: 503 });
    }
  } catch {
    return new Response('Event stored; processing state requires reconciliation', { status: 503 });
  }
  if (externalLeadId && !data) {
    return new Response(JSON.stringify({ ok: true, deduplicated: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  return new Response(JSON.stringify({ ok: true, id: data?.id }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
});
