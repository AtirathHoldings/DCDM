import React, { useState } from 'react';
import { Lock, Mail, Eye, EyeOff, ArrowRight } from 'lucide-react';
import bgImage from '../../assets/admin_bg.jpg';
import dcdmLogo from '../../assets/logo.jpg';
import { isSupabaseConfigured, supabase } from '../../lib/supabaseClient';

export default function AdminLogin({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [mfaState, setMfaState] = useState(null); // { mode: 'enroll'|'verify', factorId, qrCode, secret }
  const [mfaCode, setMfaCode] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const normalizedEmail = email.trim().toLowerCase();
      let authenticated = false;
      let supabaseUser = null;

      if (!isSupabaseConfigured || !supabase) {
        setError('Supabase authentication is not configured.');
        return;
      }

      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });
      if (authError) {
        setError(authError.message || 'Invalid email or password. Please try again.');
        return;
      }
      authenticated = Boolean(data?.session);
      supabaseUser = data?.user || null;

      if (authenticated) {
        sessionStorage.setItem('dc_admin_auth', '1');
        const metaName =
          supabaseUser?.user_metadata?.display_name ||
          supabaseUser?.user_metadata?.full_name ||
          supabaseUser?.user_metadata?.name ||
          '';
        const emailPrefix = normalizedEmail.split('@')[0] || 'User';
        const formattedPrefix = emailPrefix.charAt(0).toUpperCase() + emailPrefix.slice(1);
        let displayName = metaName || formattedPrefix;
        // Fail-closed: authorization role must come strictly from server-managed app_metadata
        const appRole = supabaseUser?.app_metadata?.role ?? null;
        if (isSupabaseConfigured && !appRole) {
          await supabase.auth.signOut();
          setError('Access denied: no authorized role assigned to this account.');
          return;
        }
        // Task 7: Enforce AAL2 MFA for ALL 4 authorized team roles
        const validRoles = ['Super Admin', 'Admin', 'Counsellor', 'Digital / Content Editor', 'SUPER_ADMIN', 'ADMIN', 'COUNSELLOR', 'EDITOR'];
        if (isSupabaseConfigured && !validRoles.includes(appRole)) {
          await supabase.auth.signOut();
          setError('Account is missing an authorized team role.');
          return;
        }
        if (isSupabaseConfigured && supabase) {
          const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
          if (aalData?.currentLevel !== 'aal2') {
            const { data: factorsData } = await supabase.auth.mfa.listFactors();
            const totpFactors = factorsData?.totp || [];
            const verifiedTotp = totpFactors.find((f) => f.status === 'verified');
            if (verifiedTotp) {
              setMfaState({ mode: 'verify', factorId: verifiedTotp.id });
            } else {
              // Clean up stale unverified TOTP factors so interrupted enrollments never lock users out
              for (const stale of totpFactors.filter((f) => f.status === 'unverified')) {
                await supabase.auth.mfa.unenroll({ factorId: stale.id }).catch(() => {});
              }
              const { data: enrollData, error: enrollErr } = await supabase.auth.mfa.enroll({
                factorType: 'totp',
              });
              if (enrollErr) {
                setError(enrollErr.message || 'Failed to start MFA enrollment.');
                return;
              }
              setMfaState({
                mode: 'enroll',
                factorId: enrollData.id,
                qrCode: enrollData.totp.qr_code,
                secret: enrollData.totp.secret,
              });
            }
            return;
          }
        }
        let userRole = appRole || '';
        if (!isSupabaseConfigured) {
          try {
            const team = JSON.parse(localStorage.getItem('dc_admin_team_v1') || '[]');
            const match = Array.isArray(team)
              ? team.find((m) => m.email?.toLowerCase() === normalizedEmail)
              : null;
            if (!metaName && match?.name) displayName = match.name;
            if (match?.role) userRole = match.role;
          } catch {
            // Ignore storage errors
          }
        }
        const loggedInUser = { name: displayName, email: normalizedEmail, role: userRole };
        sessionStorage.setItem('dc_admin_user', JSON.stringify(loggedInUser));
        onLogin(loggedInUser);
      } else {
        setError('Invalid email or password. Please try again.');
      }
    } catch {
      setError('Unable to verify credentials in this browser context.');
    }
  };

  const handleMfaVerify = async (e) => {
    e.preventDefault();
    if (!mfaState?.factorId || !mfaCode.trim()) return;
    setError('');
    const { error: verifyErr } = await supabase.auth.mfa.challengeAndVerify({
      factorId: mfaState.factorId,
      code: mfaCode.trim(),
    });
    if (verifyErr) {
      setError(verifyErr.message || 'Invalid authenticator code.');
      return;
    }
    const { data: userData } = await supabase.auth.getUser();
    const u = userData?.user;
    let verifiedUser = null;
    if (u) {
      const name =
        u.user_metadata?.display_name ||
        u.user_metadata?.full_name ||
        (u.email ? u.email.split('@')[0] : 'Admin');
      const role = u.app_metadata?.role || '';
      if (!['Super Admin', 'Admin', 'Counsellor', 'Digital / Content Editor', 'SUPER_ADMIN', 'ADMIN', 'COUNSELLOR', 'EDITOR'].includes(role)) {
        await supabase.auth.signOut();
        setError('Account is missing an authorized admin role.');
        return;
      }
      verifiedUser = { name, email: u.email || '', role };
      sessionStorage.setItem('dc_admin_user', JSON.stringify(verifiedUser));
    }
    setMfaState(null);
    setMfaCode('');
    onLogin(verifiedUser);
  };

  return (
    <div
      className="min-h-screen w-full flex items-center justify-center relative overflow-hidden px-4 py-10"
      style={{
        backgroundImage: `linear-gradient(135deg, rgba(15, 23, 42, 0.92), rgba(30, 41, 59, 0.86)), url(${bgImage})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center center',
      }}
    >
      <div className="w-full max-w-md bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-white/20 p-8">
        <div className="flex flex-col items-center text-center mb-7">
          <div className="w-16 h-16 rounded-full overflow-hidden mb-3 flex items-center justify-center" style={{ width: 64, height: 64, borderRadius: '50%', overflow: 'hidden' }}>
            <img src={dcdmLogo} alt="DCDM Logo" width={64} height={64} className="w-full h-full object-cover scale-[1.18]" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            DegreeChahiye Admin
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Sign in to manage universities, leads &amp; enquiries
          </p>
        </div>

        {mfaState ? (
          <form onSubmit={handleMfaVerify} className="space-y-4">
            <div className="text-center">
              <p className="text-sm font-semibold text-slate-800">
                {mfaState.mode === 'enroll'
                  ? 'Scan QR Code with Authenticator App'
                  : 'Enter 6-Digit Authenticator Code'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                MFA (`aal2`) is required for all team accounts.
              </p>
            </div>
            {mfaState.mode === 'enroll' && mfaState.qrCode && (
              <div className="flex flex-col items-center gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
                <img src={mfaState.qrCode} alt="TOTP QR Code" className="w-40 h-40" />
                <code className="text-[11px] text-slate-600 break-all">{mfaState.secret}</code>
              </div>
            )}
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              required
              placeholder="000000"
              value={mfaCode}
              onChange={(e) => setMfaCode(e.target.value)}
              className="w-full text-center tracking-[0.35em] text-lg font-bold border border-slate-300 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
            {error && (
              <div className="text-xs font-medium text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {error}
              </div>
            )}
            <button
              type="submit"
              className="w-full py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-900 font-semibold rounded-xl transition-colors"
            >
              Verify &amp; Continue
            </button>
            <button
              type="button"
              onClick={async () => {
                setMfaState(null);
                setMfaCode('');
                setError('');
                sessionStorage.removeItem('dc_admin_auth');
                sessionStorage.removeItem('dc_admin_user');
                await supabase?.auth?.signOut().catch(() => {});
              }}
              className="w-full py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 border border-slate-200 rounded-xl transition-colors"
            >
              Cancel &amp; Sign Out
            </button>
            {mfaState.mode === 'verify' && (
              <p className="text-[11px] text-slate-500 text-center">
                Lost your authenticator device? Ask a Super Admin to reset your MFA factor via Supabase Auth.
              </p>
            )}
          </form>
        ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              Admin Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@degreechahiye.com"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPass ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label="Toggle password visibility"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="text-xs font-medium text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 shadow-md shadow-amber-500/20 transition cursor-pointer"
          >
            <span>Sign In to Dashboard</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
        )}
      </div>
    </div>
  );
}
