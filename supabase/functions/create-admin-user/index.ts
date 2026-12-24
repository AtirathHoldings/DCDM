import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const DEFAULT_ALLOWED_ORIGINS = [
  'https://dcdm.vercel.app',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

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

const ALLOWED_ROLES = new Set([
  'Super Admin',
  'Admin',
  'Counsellor',
  'Digital / Content Editor',
]);

function normalizeRole(raw: unknown): string {
  const s = String(raw || '').trim().toUpperCase().replace(/\s+/g, '_');
  if (s === 'SUPER_ADMIN') return 'SUPER_ADMIN';
  if (s === 'ADMIN') return 'ADMIN';
  if (s === 'COUNSELLOR') return 'COUNSELLOR';
  if (s === 'EDITOR' || s === 'DIGITAL_/_CONTENT_EDITOR') return 'EDITOR';
  return '';
}

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    return JSON.parse(atob(padded));
  } catch {
    return null;
  }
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
    return jsonResponse({ error: 'Server misconfigured' }, 500);
  }

  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    return jsonResponse({ error: 'Missing Authorization header' }, 401);
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);
  const { data: userData, error: userErr } = await supabaseAdmin.auth.getUser(token);
  if (userErr || !userData?.user) {
    return jsonResponse({ error: 'Invalid or expired session' }, 401);
  }

  const callerNormRole = normalizeRole(userData.user.app_metadata?.role);
  const isSuperAdmin = callerNormRole === 'SUPER_ADMIN';
  const isAdmin = callerNormRole === 'ADMIN';
  if (!isSuperAdmin && !isAdmin) {
    return jsonResponse({ error: 'Forbidden: Admin or Super Admin required' }, 403);
  }

  const claims = decodeJwtPayload(token);
  if (String(claims?.aal || '').toLowerCase() !== 'aal2') {
    return jsonResponse({ error: 'MFA (aal2) verification required' }, 403);
  }

  // Enforce caller active-account status, role match, and token freshness
  let { data: callerTeamRow } = await supabaseAdmin
    .from('team_members')
    .select('id, role, active, tokens_valid_after')
    .eq('auth_user_id', userData.user.id)
    .limit(1)
    .maybeSingle();

  if (!callerTeamRow && userData.user.email) {
    const fallback = await supabaseAdmin
      .from('team_members')
      .select('id, role, active, tokens_valid_after')
      .ilike('email', userData.user.email.trim().toLowerCase())
      .limit(1)
      .maybeSingle();
    callerTeamRow = fallback.data;
  }

  if (!callerTeamRow || !callerTeamRow.active) {
    return jsonResponse({ error: 'Caller account is deactivated' }, 403);
  }
  if (normalizeRole(callerTeamRow.role) !== callerNormRole) {
    return jsonResponse({ error: 'Caller authorization changed; please sign in again' }, 403);
  }
  if (callerTeamRow.tokens_valid_after) {
    const validAfterSec = Math.floor(new Date(callerTeamRow.tokens_valid_after).getTime() / 1000);
    if (Number(claims?.iat || 0) < validAfterSec) {
      return jsonResponse({ error: 'Session revoked; please sign in again' }, 403);
    }
  }

  let body: { name?: string; email?: string; password?: string; role?: string };
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }

  const name = String(body.name || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  const role = String(body.role || '').trim();

  if (!name || name.length > 100) {
    return jsonResponse({ error: 'Valid name is required' }, 400);
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonResponse({ error: 'Valid email is required' }, 400);
  }
  if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return jsonResponse({ error: 'Password must be at least 8 characters and include letters and numbers' }, 400);
  }
  if (!ALLOWED_ROLES.has(role)) {
    return jsonResponse({ error: 'Invalid role' }, 400);
  }
  if (isAdmin && role === 'Super Admin') {
    return jsonResponse({ error: 'Only Super Admin can create a Super Admin account' }, 403);
  }

  const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { role },
    user_metadata: { display_name: name },
  });

  if (createErr || !created?.user) {
    return jsonResponse({ error: createErr?.message || 'Failed to create auth user' }, 400);
  }

  const tempCode = `TM-${created.user.id.slice(0, 8).toUpperCase()}`;
  const { data: insertedMember, error: dbErr } = await supabaseAdmin
    .from('team_members')
    .insert({
      member_code: tempCode,
      auth_user_id: created.user.id,
      name,
      email,
      password_hash: 'managed_by_supabase_auth',
      role,
      active: true,
      authz_version: 1,
      created_at: new Date().toISOString(),
    })
    .select('id, member_code')
    .single();

  if (dbErr || !insertedMember) {
    // Roll back the auth.users account so no orphaned login remains
    const { error: delErr } = await supabaseAdmin.auth.admin.deleteUser(created.user.id);
    if (delErr) {
      console.error('Failed to roll back orphaned auth user:', created.user.id, delErr.message);
    }
    return jsonResponse({ error: dbErr?.message || 'Failed to create team member record' }, 500);
  }

  const finalCode = `TM-${String(insertedMember.id).padStart(3, '0')}`;
  await supabaseAdmin
    .from('team_members')
    .update({ member_code: finalCode })
    .eq('id', insertedMember.id);

  // Record audit log without storing passwords or hashes
  const { error: auditErr } = await supabaseAdmin.from('audit_logs').insert({
    actor_id: userData.user.id,
    actor_role: String(userData.user.app_metadata?.role || callerNormRole),
    actor_email: userData.user.email || '',
    action: 'CREATE_USER',
    table_name: 'team_members',
    record_id: String(insertedMember.id),
    old_values: null,
    new_values: {
      id: insertedMember.id,
      member_code: finalCode,
      name,
      email,
      role,
      auth_user_id: created.user.id,
    },
  });
  if (auditErr) {
    console.error('Failed to write audit log for CREATE_USER:', auditErr.message);
  }

  return jsonResponse({
    ok: true,
    id: insertedMember.id,
    member_code: finalCode,
    email,
    role,
  }, 200);
});
