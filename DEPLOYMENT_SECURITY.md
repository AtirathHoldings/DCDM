# Secure Staging Rollout & Production Cutover Checklist

> **Do NOT modify or deploy to production (`meiqyvtkhbhmywrfwskh`) without explicit approval.**

## 1. Staging Status (`shhwrfxjmilrpqsvyijf`)
- [x] `supabase/security_remediation_v3.sql` applied and verified (`5/5` team members linked, `anon` direct `INSERT` revoked, `5/5` `CHECK` constraints validated, `current_app_role()` `SECURITY DEFINER` + `search_path = ""`, `cms_settings` restricted).
- [x] Edge Functions deployed: `create-admin-user`, `manage-team-member`, `submit-public-form` (`--no-verify-jwt`), `ad-lead-webhook`.
- [x] `backend/pom.xml`: Tomcat upgraded to `11.0.29` (fixes `GHSA-hjgg-fgrg-v37h` / `CVE-2026-118028`). OSV.dev scan: **0/79 vulnerable**.
- [x] `public.get_user_security_state` + `dcdm_backend_app` (`NOSUPERUSER`, `NOBYPASSRLS`, `NOINHERIT`, `memberships=0`) deployed on staging, `backend/.env` switched, **`12/12` `42501` negative blocks** + rolled-back `INSERT`/`UPDATE` smoke verified.
- [x] `GRANT UPDATE ON TABLE public.cms_settings TO authenticated;` applied on staging; **`6/6` rolled-back matrix** verified (`Super Admin`/`Admin` w/ `aal2` read+update; `Super Admin` w/ `aal1` denied; `Counsellor` denied; `Editor` read-only; `anon` `42501`).
- [x] `LeadController.createLead()` updated with required `NOT NULL` defaults (`stage`, `attribution`, `options_shared`, non-blank `source`) + `AccountSecurityService.java` calls `public.get_user_security_state(?, ?)`.
- [x] `pg_dump` + full isolated `pg_restore` verified on disposable PostgreSQL 17.4 (`PSQL_RESTORE_EXIT: 0`, `ERROR_COUNT: 0`, `14/14` tables, `14/14` RLS, `36/36` policies, `21/21` triggers, `5/5` check constraints, `30/30` indexes, `12/12` functions, exact row counts, `692` join parity, `anon_unis=146` / `anon_leads=0`).
- [x] Transactional RLS/IDOR suite passed (`16/16`).

## 2. Remaining Staging Steps (Manual / External Console)
1. **Cloudflare Turnstile (keep `CAPTCHA_BYPASS_NONPROD` disabled):**
   - Create a Turnstile widget in Cloudflare Dashboard covering your staging domain + `localhost`/`127.0.0.1`.
   - Set server secret on staging: `npx supabase secrets set "TURNSTILE_SECRET_KEY=<value>" --remote=shhwrfxjmilrpqsvyijf --yes`
   - Set frontend env in isolated Vercel staging project/branch: `VITE_TURNSTILE_SITE_KEY=<site-key>`
2. **Isolated Staging Frontend Deployment & CSP Promotion:**
   - Push to a dedicated staging branch (not production `main`) or Vercel staging preview protected by Vercel Authentication.
   - Verify live headers (`Content-Security-Policy-Report-Only`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`).
   - Test all 4 public forms (contact, popup/source-link, scholarship quiz, student reviews) with Turnstile + honeypot + rate limits + admin login/MFA.
   - Only after **zero** legitimate CSP violations, rename `Content-Security-Policy-Report-Only` → `Content-Security-Policy` in `vercel.json`.
3. **MFA Enrollment & Existing Sessions (do NOT revoke blindly):**
   - Review `auth.sessions` first: active staff (`abhirup.anand`: 8 sessions, active today `2026-12-24`, `mfa_unverified=1`; `ajay`: 1; `akki`: 1) vs inactive/test accounts (`test-admin`: 9, `test-editor`: 7, last active `2026-12-16`).
   - Notify staff before any forced logout; revoke sessions only for disabled accounts, confirmed authz changes, or retired test accounts.
   - Recovery procedure: if a user loses their authenticator device, a Super Admin resets/deletes the factor in Supabase Auth Dashboard after out-of-band identity verification.
4. **Least-Privilege Backend DB Role (done on staging; repeat on production only after approval):**
   - Run `supabase/backend_least_privilege_role.sql` Part 1 (`public.get_user_security_state` with `SECURITY DEFINER`, `search_path=""`, revoked from `PUBLIC`/`anon`/`authenticated`/`service_role`) and Part 2 (`CREATE ROLE dcdm_backend_app` with a strong generated password stored directly in runtime secret config — never Git or chat).
   - Note: `dcdm_backend_app` enforces table/DDL/function least privilege; Spring Boot `LeadController` enforces per-counsellor lead ownership on `crm_leads` (verified by 12/12 Maven tests).
5. **Vercel Dashboard Controls:**
   - Verify Preview Deployment Protection (ensure anonymous students can still reach public staging pages being tested — e.g., shareable bypass link or unprotected staging preview strictly isolated from production credentials).
   - Review Vercel Firewall / WAF rate-limiting rules on `/`, `/admin`, and API routes.
   - Confirm staging and production env vars are strictly separated (`shhwrfxjmilrpqsvyijf` vs `meiqyvtkhbhmywrfwskh`).
6. **CI Hardening:**
   - Add Maven runtime dependency CVE scanning (OSV-Scanner or Trivy) to `.github/workflows/security.yml`.

## 3. Disaster Recovery Procedures

> Normal recovery should use a **compatible PostgreSQL 17.12+ / Supabase restore target**. Stripping `pg_attver` lines is only for local compatibility drills against older PG 17.x builds (e.g., PG 17.4).

### A. Application Database Recovery (`public` schema only)
1. Restore onto a clean PostgreSQL 17.12+ / Supabase staging branch (if testing on vanilla PG 17.4, strip `ALTER TABLE ... SET (pg_attver=\d+);` and `CREATE SCHEMA public;` first).
2. Restore all **14 `public` tables**, sequences, functions (`12`), triggers (`21`), `CHECK` constraints (`5`), indexes (`30`), and RLS policies (`36`, `14/14` RLS enabled).
3. Validate exact row counts across all 14 tables, relational joins (`courses ⋈ universities`), and `SET ROLE anon` RLS filtering (`anon_unis=146`, `anon_leads=0`).

### B. Full Service Recovery (Complete Supabase + App Stack)
1. **Auth & Identity first:** Restore or recover `auth.users` (and `auth.mfa_factors`, `auth.identities`, auth config) preserving exact UUIDs **before** restoring `public`, because `public.team_members.auth_user_id` enforces FK `team_members_auth_user_id_fkey`.
2. **Roles, Grants & Ownership:** Restore custom DB roles (`dcdm_backend_app` with a freshly rotated secret), function/table/sequence grants, and object ownership separately (since `--no-owner --no-acl` excludes them).
3. **Storage:** Back up and restore Supabase Storage buckets, objects, and `storage.objects` policies.
4. **Edge Functions & Secrets:** Redeploy `create-admin-user`, `manage-team-member`, `submit-public-form`, and `ad-lead-webhook`; reconfigure `ALLOWED_ORIGINS`, `TURNSTILE_SECRET_KEY`, `UPSTASH_REDIS_*`, `GOOGLE_ADS_WEBHOOK_KEY`, and Vercel / Spring Boot env vars (`VITE_TURNSTILE_SITE_KEY`, `SPRING_DATASOURCE_*`, etc.).
5. **Post-Recovery Verification:** Confirm existing users can authenticate with MFA (`aal2`), `dcdm_backend_app` passes its negative privilege checks, and all 4 public forms + CRM workflows succeed.

## 4. Rollback Notes
- **Edge Functions:** Redeploy prior Git revision via `supabase functions deploy <name> --remote=shhwrfxjmilrpqsvyijf`.
- **SQL (`security_remediation_v3.sql`):** Additive columns are safe to leave in place. Re-enabling `anon` direct `INSERT` is discouraged except emergency recovery.
- **CSP:** Keeping `Content-Security-Policy-Report-Only` avoids accidental UI breakage until verified.
- **Tomcat:** Pinned via `<tomcat.version>11.0.29</tomcat.version>` in `backend/pom.xml`; revert only if a Spring Boot bump supersedes it.
