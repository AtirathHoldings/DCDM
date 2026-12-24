# DegreeChahiye Security Architecture & Remediation Guide

> **Scope:** Repository + Staging (`shhwrfxjmilrpqsvyijf`).
> **Production (`meiqyvtkhbhmywrfwskh`):** **NOT modified. Approval status: PENDING.**

## Security Model Overview

1. **Identity & MFA (`aal2`)**
   - Supabase Auth manages identities and TOTP MFA.
   - `public.current_app_role()`, Edge Functions (`create-admin-user`, `manage-team-member`), Spring Boot (`AccountSecurityService`), and frontend guards (`AdminLogin.jsx`, `App.jsx`, `Header.jsx`) enforce **`aal2` MFA across all 4 team roles**: `Super Admin`, `Admin`, `Counsellor`, and `Digital / Content Editor`.
   - Frontend sessions use `window.sessionStorage` with tab-continuity checks (`src/lib/sessionGuard.js`).

2. **Account Deactivation, Role Sync & Revocation**
   - `supabase/functions/manage-team-member/index.ts` is the single privileged path for changing roles or disabling/reactivating accounts (uses `service_role` strictly server-side).
   - Updates `auth.users` (`app_metadata.role`, `ban_duration`) and `public.team_members` (`role`, `active`, `auth_user_id`, `authz_version`, `tokens_valid_after`) with rollback on failure and immutable `audit_logs` entries.
   - Rejects self-promotion, self-demotion, and self-deactivation (both in Edge Function and `trg_protect_team_members_mutation` trigger).
   - Rejects previously issued unexpired JWTs when `active = false`, `banned_until > NOW()`, role differs from `team_members.role`, or `jwt.iat < team_members.tokens_valid_after` (enforced in both `public.current_app_role()` and Spring Boot `AccountSecurityService`).
   - **Reconciliation process (if partial failure returns `reconciliationRequired: true`):**
     1. Inspect `auth.users` (`raw_app_meta_data->>'role'`, `banned_until`) and `public.team_members` (`role`, `active`, `authz_version`, `tokens_valid_after`) for the target account.
     2. Align both sides manually to the intended state, bump `authz_version = authz_version + 1`, set `tokens_valid_after = NOW()`.
     3. Insert a manual reconciliation note in `public.audit_logs`.

3. **Public Forms Abuse Protection**
   - `supabase/security_remediation_v3.sql` revokes `anon` direct `INSERT` on `student_enquiries` and `student_reviews` and adds defense-in-depth `CHECK` constraints.
   - `supabase/functions/submit-public-form/index.ts` enforces:
     - Exact-origin CORS allowlist (no wildcard `*`)
     - Size limits (`32 KB` enquiry / `3 MB` review) and ID attachment MIME allowlist (`jpeg`, `png`, `webp`, `pdf`)
     - Upstash Redis fail-closed per-IP (`10/min` enquiry, `5/min` review) and global (`100/min`) rate limiting
     - Redis duplicate submission lock (`EX 300`)
     - Honeypot field (`website`) + Cloudflare Turnstile verification (`TURNSTILE_SECRET_KEY`)
     - Server-side input sanitization, control-char stripping, CSV neutralization, and generic error responses

4. **Database RBAC & Least Privilege**
   - All 14 `public` tables have Row Level Security (RLS) enabled.
   - `cms_settings`: writable only by `Super Admin` / `Admin` (`aal2`); read-only for `Digital / Content Editor` (`aal2`).
   - `cms_faqs`: editable by `Super Admin`, `Admin`, and `Digital / Content Editor` (`aal2`).
   - `crm_leads` / `lead_timeline_events`: Counsellors restricted to assigned rows (`current_counsellor_id()`).
   - `universities` / `courses` / `course_specialisations`: Editors restricted to assigned universities via `editor_university_assignments`.
   - Spring Boot backend least-privilege role template: `supabase/backend_least_privilege_role.sql` (manual run, no hardcoded password).

5. **XSS, CSV Formula Injection & HTTP Security Headers**
   - `src/lib/sanitize.js` provides contextual `esc()` and `safeUrl()` (blocks `javascript:`, `data:`, `vbscript:`, `//`).
   - `src/lib/controller.js` uses `createElement` / `textContent` / `replaceChildren` for select lists and escapes templated strings/attributes/URLs.
   - `src/lib/csvUtils.js` provides centralized RFC 4180 + CWE-1236 formula neutralization (`=`, `+`, `-`, `@`, `\t`, `\r`, `\n`, whitespace-prefixed formulas) across all 6 admin CSV exports and CRM import.
   - `vercel.json` defines `Content-Security-Policy-Report-Only`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy`.

6. **Spring Boot Backend (`backend/`)**
   - Removed all in-memory `testLeads` fallback code from `LeadController.java`; `JdbcTemplate` is constructor-injected and mandatory.
   - `AccountSecurityService.java` verifies `aal2`, role allowlist, `active`, `banned_until`, `deleted_at`, DB role match, and `tokens_valid_after` on every request, failing closed on lookup errors.
   - `LeadController.java` verifies active counsellor ownership on `GET /api/leads`, `GET /api/leads/{id}`, `POST /api/leads`, and `PATCH /api/leads/{id}` and ignores forged ownership fields.
