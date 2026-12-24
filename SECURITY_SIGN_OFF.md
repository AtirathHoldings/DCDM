# Security Remediation & Sign-Off Status

- **Target Environment Remediated:** Local repository + staging (`shhwrfxjmilrpqsvyijf`)
- **Production Environment (`meiqyvtkhbhmywrfwskh`):** **NOT MODIFIED**
- **Production Approval Status:** **PENDING**
- **Last Updated:** 2026-12-24
- **Estimated Staging Security Score:** **~9.0 / 10** (staging DB least-privilege role live & verified 12/12 negative blocks, `cms_settings` UPDATE grant + 6/6 RLS matrix verified, isolated PG restore 100% parity, zero known CVEs across 79 Maven JARs and npm prod deps; Turnstile live config, isolated staging Vercel deploy + CSP enforcement, live HTTP MFA tests, and production Supabase audit remain)

## Completed & Verified With Actual Test Evidence

### Automated & Local Regression Checks
- **Frontend unit tests (`npm test`):** **PASS — 9/9 passed** (`csvUtils.test.mjs` 5/5, `xssUtils.test.mjs` 2/2, `turnstile.test.mjs` 2/2)
- **Lint (`npm run lint` / `oxlint`):** **PASS — 0 errors**, 9 warnings (4 intentional control-char regexes in sanitizers, 5 pre-existing React warnings)
- **Frontend production build (`npm run build`):** **PASS** (`dist/assets/index-C0G1xRRl.js`, `dist/assets/App-CYlB8Zzy.js`)
- **Frontend dependency audit (`npm audit --omit=dev`):** **PASS — 0 vulnerabilities** (`critical: 0`, `high: 0`, `moderate: 0`, `low: 0`)
- **Backend CVE scan (Maven runtime JARs via OSV.dev API):** **PASS — 0/79 vulnerable** after upgrading `tomcat.version` to **`11.0.29`** in `backend/pom.xml` (fixed **`GHSA-hjgg-fgrg-v37h` / `CVE-2026-118028`**, CVSS 3.1 `AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:N`, previously present in `tomcat-embed-core@11.0.27`)
- **Spring Boot Maven tests (`mvn -f backend/pom.xml clean test -o`):** **PASS — 27/27 passed** (`SecurityConfigTest` 15/15, `LeadControllerOwnershipTest` 12/12) with patched Tomcat `11.0.29`, `AccountSecurityService.java` calling `public.get_user_security_state(?, ?)`, and `LeadController.createLead()` supplying required `NOT NULL` columns (`stage`, `attribution`, `options_shared`, non-blank `source`)
- **Static secret scan (`dist/`):** **PASS** (no leaked secrets; `sb_secret_` appears only in `@supabase/supabase-js`'s built-in `startsWith('sb_secret_')` helper)

### Live Staging Verification (`shhwrfxjmilrpqsvyijf`)
- **Applied `supabase/security_remediation_v3.sql`:**
  - `team_members.auth_user_id` linked: **`5/5`**
  - `anon` `INSERT` on `student_enquiries` / `student_reviews`: **`false` / `false`** (`HTTP 401` / `42501` confirmed live)
  - Public `GET` preserved on `universities` (`HTTP 200`) and `student_reviews` safe columns (`HTTP 200`)
  - All 5 `chk_student_*` constraints validated (`convalidated = true`)
  - `current_app_role()` verified `prosecdef = true`, `search_path = ""`
  - `cms_settings` policies: `Admins manage cms_settings [ALL]` + `Editors read cms_settings [SELECT]`
- **Transactional cross-role RLS & IDOR suite (`BEGIN; ... ROLLBACK;` — zero staging data modified):** **PASS — 16/16**
  1. `super_admin_aal1_denied` — PASS
  2. `super_admin_aal2_allowed` — PASS
  3. `counsellor_aal1_denied` — PASS
  4. `counsellor_aal2_allowed` — PASS
  5. `editor_aal1_denied` — PASS
  6. `editor_aal2_allowed` — PASS
  7. `role_mismatch_denied` — PASS
  8. `inactive_user_with_jwt_denied` — PASS
  9. `stale_iat_token_denied` — PASS
  10. `self_promotion_blocked_by_trigger` — PASS
  11. `editor_cannot_update_cms_settings` — PASS (`42501`)
  12. `editor_cannot_read_crm_leads` — PASS (`42501`)
  13. `editor_cannot_read_audit_logs` — PASS (`42501`)
  14. `counsellor_sees_no_other_leads` — PASS
  15. `counsellor_cannot_read_audit_logs` — PASS (`42501`)
  16. `counsellor_cannot_read_team_members` — PASS (`42501`)
- **Edge Functions deployed & negative-probed (`shhwrfxjmilrpqsvyijf`):**
  - `create-admin-user` — missing auth → `HTTP 401`
  - `manage-team-member` — missing auth → `HTTP 401`, exact CORS allowlist verified
  - `submit-public-form` (`--no-verify-jwt`) — exact CORS allowlist verified, honeypot → `HTTP 400`, missing `TURNSTILE_SECRET_KEY` → `HTTP 503` (fail-closed; `CAPTCHA_BYPASS_NONPROD` kept disabled)
  - `ad-lead-webhook` — missing/stale timestamp → `HTTP 401`
- **MFA factor audit on staging `auth.users`:**
  - `ajay@degreechahiye.com` (`Super Admin`): `verified_factors = 1`, `unverified_factors = 0`, `active_sessions = 1`
  - `akki@degreechahiye.com` (`Super Admin`): `verified_factors = 1`, `unverified_factors = 0`, `active_sessions = 1`
  - `abhirup.anand@degreechahiye.com` (`Super Admin`): `verified_factors = 0`, **`unverified_factors = 1`**, `active_sessions = 8` *(AdminLogin.jsx now cleans up stale unverified TOTP factors before re-enrolling and includes Cancel & Sign Out + recovery instructions)*
  - `test-admin@degreechahiye.com` (`Admin`): `verified_factors = 0`, `active_sessions = 9`
  - `test-editor@degreechahiye.com` (`Editor`): `verified_factors = 0`, `active_sessions = 7`
  - `suryabhai`, `surya`, `praveen`, `priya`, `test-superadmin`: `verified_factors = 0`, `active_sessions = 0`
- **Least-privilege backend DB role (`dcdm_backend_app`) LIVE on staging (`shhwrfxjmilrpqsvyijf`):**
  - `public.get_user_security_state(TEXT, TEXT)`: `SECURITY DEFINER`, `search_path=""`, `EXECUTE` revoked from `PUBLIC`, `anon`, `authenticated`, and `service_role`; granted **only** to `dcdm_backend_app`.
  - Role attributes: `NOSUPERUSER`, `NOBYPASSRLS`, `NOINHERIT`, `NOCREATEDB`, `NOCREATEROLE`, `memberships = 0`.
  - Table grants: `counsellors` (`SELECT`), `crm_leads` (`SELECT`, `INSERT`, `UPDATE`), `crm_leads_id_seq` (`USAGE`, `SELECT`). No `DELETE`/`TRUNCATE`, no `CREATE` on `public`.
  - Explicit RLS policies: `Backend app read crm_leads`, `Backend app insert crm_leads`, `Backend app update crm_leads`, `Backend app read counsellors`.
  - `backend/.env` switched to `dcdm_backend_app.shhwrfxjmilrpqsvyijf` with a 256-bit cryptographically random password (never logged or committed).
  - **Positive smoke test (rolled back cleanly):** `current_user=dcdm_backend_app`, unknown user → `0` rows, active linked user → `active=t, db_role=Super Admin`, `counsellors=4`, `crm_leads=20`, `INSERT`/`UPDATE` round-trip (`LD-35`) succeeded and rolled back cleanly. *(Caught and fixed missing `stage`, `attribution`, `options_shared` columns in `LeadController.createLead()`!)*
  - **Negative privilege blocks:** **`12/12` denied with `42501`** (`auth.users`, `team_members`, `audit_logs`, `student_enquiries`, `student_reviews`, `cms_settings`, `universities`, `DELETE FROM crm_leads`, `INSERT INTO counsellors`, `CREATE TABLE`, `ALTER ROLE ... SUPERUSER`, `DROP POLICY`).
- **`cms_settings` `UPDATE` grant & 6-role matrix on staging (`shhwrfxjmilrpqsvyijf`):**
  - Applied `GRANT UPDATE ON TABLE public.cms_settings TO authenticated;` (no `INSERT`/`DELETE` granted; `anon` has 0 grants).
  - Rolled-back atomic matrix (`MATRIX_ROLLBACK`):
    - `super_admin_aal2`: read **true**, update **true**
    - `super_admin_aal1` (no MFA): read **false**, update **false**
    - `admin_aal2`: read **true**, update **true**
    - `counsellor_aal2`: read **false**, update **false**
    - `editor_aal2`: read **true**, update **false**
    - `anonymous`: read **false** (`42501`), update **false** (`42501`)
- **Staging `auth.sessions` review (read-only — NO sessions revoked):**
  - Test/unlinked accounts: `test-admin@degreechahiye.com` (`9` sessions, `2026-12-15`–`16`), `test-editor@degreechahiye.com` (`7` sessions, `2026-12-15`–`16`).
  - Active staff accounts: `abhirup.anand@degreechahiye.com` (`8` sessions, latest `2026-12-24`, `mfa_verified=0`, `mfa_unverified=1`), `ajay@degreechahiye.com` (`1` session, `2026-12-22`, `mfa_verified=1`), `akki@degreechahiye.com` (`1` session, `2026-12-24`, `mfa_verified=1`), `priya@degreechahiye.com` (`0`), `suryabhai@degreechahiye.com` (`0`).
- **Full isolated backup & restore verification (`pg_dump` → disposable local PostgreSQL 17.4 on `127.0.0.1:55432`):**
  - Source: staging PostgreSQL **17.12**, `PG_DUMP_EXIT: 0`, `349,347` bytes custom-format dump (`-n public --no-owner --no-acl -Fc`)
  - Portable restore (`psql -v ON_ERROR_STOP=1` after stripping 170 Supabase-specific `SET (pg_attver=201467600)` lines + `CREATE SCHEMA public;` and seeding 5 stub `auth.users` UUIDs to satisfy `team_members_auth_user_id_fkey`): **`PSQL_RESTORE_EXIT: 0`**, **`ERROR_COUNT: 0`**
  - **100% parity (live staging == restored):** `tables` `14 == 14`, `rls_enabled` `14 == 14`, `policies` `36 == 36`, `triggers` `21 == 21`, `check_constraints` `5 == 5`, `indexes` `30 == 30`, `functions` `12 == 12`, `courses ⋈ universities` join `692 == 692`
  - **Row counts (all 14 tables exact match):** `universities=147`, `courses=692`, `course_specialisations=0`, `team_members=5`, `crm_leads=20`, `counsellors=4`, `counsellor_activity_logs=29`, `lead_timeline_events=31`, `editor_university_assignments=0`, `student_enquiries=9`, `student_reviews=4`, `cms_faqs=2`, `cms_settings=1`, `audit_logs=1100`
  - **Restored RLS smoke test (`SET ROLE anon`):** `anon_unis=146` (1 unpublished university filtered out), `anon_leads=0`
  - Temp cluster and dump deleted immediately (`CLEANUP_EXISTS: False`)
  - **DR runbook caveats discovered:** (1) `pg_dump` from Supabase PG 17.12 emits `SET (pg_attver=...)` rejected by vanilla PG 17.4 unless stripped or restored to PG 17.12+/Supabase; (2) `auth.users` must be restored BEFORE `public` due to `team_members_auth_user_id_fkey`, and role ownership/ACLs must be managed separately since `--no-owner --no-acl` excludes them.

### Implemented in Repo — Pending External Config / Isolated Staging Deploy
- **Cloudflare Turnstile (Items 1–3):** Implemented in `src/lib/turnstile.js`, `Contact.jsx`, `Reviews.jsx`, `ShellWidgets.jsx`, and `controller.js` across all 4 public forms (contact, popup/source-link, scholarship quiz, student reviews) with token generation, expiry/error handling, reset on failure/close, and honeypot `website`. **CAPTCHA bypass remains disabled.** Requires `VITE_TURNSTILE_SITE_KEY` (Vercel staging env) and `TURNSTILE_SECRET_KEY` (Supabase staging secret) to accept live submissions.
- **MFA recovery/cleanup (Item 4):** `AdminLogin.jsx` now removes stale `unverified` TOTP factors before `enroll()`, removes the stray `setLoading(false)` bug, and adds a Cancel & Sign Out button + recovery note.
- **Least-privilege backend DB role (Item 5):** `AccountSecurityService.java` is now refactored to query `public.get_user_security_state(?, ?)` (verified by 27/27 Maven tests); `supabase/backend_least_privilege_role.sql` holds Part 1 (`SECURITY DEFINER`, `SET search_path = ''`, not yet applied on staging) and Part 2 (manual `CREATE ROLE dcdm_backend_app`, no password hardcoded).

---

### Remaining Blockers & Production Readiness
| Area | Status |
|---|---|
| Database restore parity (`public`) | Passed with compatibility caveats (see `DEPLOYMENT_SECURITY.md`) |
| RLS and IDOR testing (staging SQL) | Passed (`16/16` + `cms_settings` `6/6`) |
| Least-privilege DB role (`dcdm_backend_app`) | Passed on staging (`12/12` `42501` blocks; production cutover pending) |
| Maven security regression | Passed (`27/27`, Tomcat `11.0.29`) |
| Frontend regression & lint | Passed (`9/9`, 0 lint errors) |
| Dependency scanning (npm + 79 Maven JARs) | Passed (`0` known vulnerabilities) |
| Turnstile live integration | **Pending** (keys + live 4-form staging test) |
| Enforced CSP | **Pending** (Report-Only on `staging-security`, inspect & promote) |
| Live HTTP MFA & session verification | **Pending** (confirm staff vs test session resets; run `aal2` HTTP tests across all 4 roles) |
| Vercel Dashboard protection & WAF | **Pending** (ensure public staging pages remain testable for anonymous students while protecting admin/env isolation) |
| Production Supabase audit (`meiqyvtkhbhmywrfwskh`) | **Pending** (read-only audit before any approved cutover) |

**Production Approval Status: PENDING**
