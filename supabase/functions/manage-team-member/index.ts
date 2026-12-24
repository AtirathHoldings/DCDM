import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const DEFAULT_ALLOWED_ORIGINS = [
  'https://dcdm.vercel.app',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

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

const BAN_FOREVER = '876000h'; // ~100 years; reversed with 'none' on reactivation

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
  const { data: callerData, error: callerErr } = await supabaseAdmin.auth.getUser(token);
  if (callerErr || !callerData?.user) {
    return jsonResponse({ error: 'Invalid or expired session' }, 401);
  }

  const callerUser = callerData.user;
  const callerNormRole = normalizeRole(callerUser.app_metadata?.role);
  if (callerNormRole !== 'SUPER_ADMIN' && callerNormRole !== 'ADMIN') {
    return jsonResponse({ error: 'Forbidden: Admin or Super Admin required' }, 403);
  }

  const claims = decodeJwtPayload(token);
  if (String(claims?.aal || '').toLowerCase() !== 'aal2') {
    return jsonResponse({ error: 'MFA (aal2) verification required' }, 403);
  }

  // Enforce live active-account, role-match, and token freshness on caller
  let { data: callerTeamRow } = await supabaseAdmin
    .from('team_members')
    .select('id, role, active, tokens_valid_after')
    .eq('auth_user_id', callerUser.id)
    .limit(1)
    .maybeSingle();

  if (!callerTeamRow && callerUser.email) {
    const fallback = await supabaseAdmin
      .from('team_members')
      .select('id, role, active, tokens_valid_after')
      .ilike('email', callerUser.email.trim().toLowerCase())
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
    const iat = Number(claims?.iat || 0);
    if (iat < validAfterSec) {
      return jsonResponse({ error: 'Session revoked; please sign in again' }, 403);
    }
  }

  let body: {
    targetAuthUserId?: string;
    targetEmail?: string;
    action?: 'set_active' | 'set_role';
    active?: boolean;
    role?: string;
  };
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }

  const action = body.action;
  if (action !== 'set_active' && action !== 'set_role') {
    return jsonResponse({ error: 'Invalid action' }, 400);
  }

  // Resolve target team_members row and auth.users account
  let targetTeamQuery = supabaseAdmin
    .from('team_members')
    .select('id, member_code, name, email, role, active, auth_user_id, authz_version, tokens_valid_after')
    .limit(1);

  if (body.targetAuthUserId && /^[0-9a-f-]{36}$/i.test(body.targetAuthUserId)) {
    targetTeamQuery = targetTeamQuery.eq('auth_user_id', body.targetAuthUserId);
  } else if (body.targetEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.targetEmail.trim())) {
    targetTeamQuery = targetTeamQuery.ilike('email', body.targetEmail.trim().toLowerCase());
  } else {
    return jsonResponse({ error: 'Valid targetAuthUserId or targetEmail is required' }, 400);
  }

  const { data: targetRow, error: targetLookupErr } = await targetTeamQuery.maybeSingle();
  if (targetLookupErr || !targetRow) {
    return jsonResponse({ error: 'Target team member not found' }, 404);
  }

  let targetAuthId: string | null = targetRow.auth_user_id || body.targetAuthUserId || null;
  if (!targetAuthId) {
    const { data: listData } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 });
    const match = listData?.users?.find(
      (u) => (u.email || '').toLowerCase() === (targetRow.email || '').toLowerCase()
    );
    targetAuthId = match?.id || null;
  }
  if (!targetAuthId) {
    return jsonResponse({ error: 'Target Supabase Auth account not linked; reconcile before updating' }, 409);
  }

  // Prevent unauthorized self-promotion, self-demotion, or self-deactivation
  if (targetAuthId === callerUser.id) {
    return jsonResponse({ error: 'Forbidden: you cannot modify your own role or account status' }, 403);
  }

  const { data: targetAuthData, error: getAuthErr } = await supabaseAdmin.auth.admin.getUserById(targetAuthId);
  if (getAuthErr || !targetAuthData?.user) {
    return jsonResponse({ error: 'Target auth user not found' }, 404);
  }
  const targetAuthUser = targetAuthData.user;
  const targetCurrentNormRole = normalizeRole(targetRow.role || targetAuthUser.app_metadata?.role);
  const callerIsSuperAdmin = callerNormRole === 'SUPER_ADMIN';

  // Only Super Admins can modify privileged users (Super Admin / Admin)
  if (!callerIsSuperAdmin && (targetCurrentNormRole === 'SUPER_ADMIN' || targetCurrentNormRole === 'ADMIN')) {
    return jsonResponse({ error: 'Forbidden: only Super Admin can modify Admin or Super Admin accounts' }, 403);
  }

  const previousAuthRole = String(targetAuthUser.app_metadata?.role || targetRow.role || '');
  const previousBannedUntil = targetAuthUser.banned_until || null;
  const oldValues = {
    role: targetRow.role,
    auth_role: previousAuthRole,
    active: Boolean(targetRow.active),
    banned_until: previousBannedUntil,
    authz_version: Number(targetRow.authz_version || 1),
  };

  const nowIso = new Date().toISOString();
  let nextRole = targetRow.role;
  let nextActive = Boolean(targetRow.active);
  let auditAction = '';
  let authUpdate: { app_metadata?: Record<string, unknown>; ban_duration?: string } = {};

  if (action === 'set_role') {
    const requestedRole = String(body.role || '').trim();
    if (!ALLOWED_ROLES.has(requestedRole)) {
      return jsonResponse({ error: 'Invalid role' }, 400);
    }
    const requestedNorm = normalizeRole(requestedRole);
    if (!callerIsSuperAdmin && (requestedNorm === 'SUPER_ADMIN' || requestedNorm === 'ADMIN')) {
      return jsonResponse({ error: 'Forbidden: only Super Admin can assign Admin or Super Admin roles' }, 403);
    }
    nextRole = requestedRole;
    auditAction = 'UPDATE_USER_ROLE';
    authUpdate = {
      app_metadata: { ...(targetAuthUser.app_metadata || {}), role: nextRole },
    };
  } else {
    if (typeof body.active !== 'boolean') {
      return jsonResponse({ error: 'Boolean active field is required' }, 400);
    }
    nextActive = body.active;
    auditAction = nextActive ? 'REACTIVATE_USER' : 'DEACTIVATE_USER';
    authUpdate = {
      ban_duration: nextActive ? 'none' : BAN_FOREVER,
    };
  }

  // Step 1: Update Supabase Auth first
  const { error: authUpdateErr } = await supabaseAdmin.auth.admin.updateUserById(targetAuthId, authUpdate);
  if (authUpdateErr) {
    return jsonResponse({ error: 'Failed to update authentication provider state' }, 500);
  }

  // Step 2: Update public.team_members atomically with bumped authz_version & tokens_valid_after
  const nextVersion = Number(targetRow.authz_version || 1) + 1;
  const { error: dbUpdateErr } = await supabaseAdmin
    .from('team_members')
    .update({
      role: nextRole,
      active: nextActive,
      auth_user_id: targetAuthId,
      authz_version: nextVersion,
      tokens_valid_after: nowIso,
    })
    .eq('id', targetRow.id);

  if (dbUpdateErr) {
    // Roll back Supabase Auth to prevent split-brain state
    const rollbackPayload: { app_metadata?: Record<string, unknown>; ban_duration?: string } = {};
    if (action === 'set_role') {
      rollbackPayload.app_metadata = { ...(targetAuthUser.app_metadata || {}), role: previousAuthRole };
    } else {
      rollbackPayload.ban_duration = oldValues.active ? 'none' : BAN_FOREVER;
    }
    const { error: rollbackErr } = await supabaseAdmin.auth.admin.updateUserById(targetAuthId, rollbackPayload);
    if (rollbackErr) {
      console.error('RECONCILIATION_REQUIRED: Auth updated but DB failed and rollback failed', {
        targetAuthId,
        teamMemberId: targetRow.id,
        action,
      });
      return jsonResponse({
        error: 'Partial failure: reconciliation required. Contact Super Admin.',
        reconciliationRequired: true,
      }, 500);
    }
    return jsonResponse({ error: 'Database update failed; auth state rolled back' }, 500);
  }

  // Keep public.counsellors status in sync when deactivating/reactivating
  if (action === 'set_active') {
    await supabaseAdmin
      .from('counsellors')
      .update({ status: nextActive ? 'Active' : 'Paused' })
      .ilike('email', targetRow.email);
  }

  // Step 3: Record immutable audit log
  const { error: auditErr } = await supabaseAdmin.from('audit_logs').insert({
    actor_id: callerUser.id,
    actor_role: String(callerUser.app_metadata?.role || callerNormRole),
    actor_email: callerUser.email || '',
    action: auditAction,
    table_name: 'team_members',
    record_id: String(targetRow.id),
    old_values: oldValues,
    new_values: {
      role: nextRole,
      auth_role: nextRole,
      active: nextActive,
      auth_user_id: targetAuthId,
      authz_version: nextVersion,
      tokens_valid_after: nowIso,
    },
  });
  if (auditErr) {
    console.error('Failed to write audit log for', auditAction, auditErr.message);
  }

  return jsonResponse({
    ok: true,
    id: targetRow.id,
    member_code: targetRow.member_code,
    auth_user_id: targetAuthId,
    role: nextRole,
    active: nextActive,
    authz_version: nextVersion,
    tokens_valid_after: nowIso,
  }, 200);
});
