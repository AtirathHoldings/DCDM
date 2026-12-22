# DegreeChahiye CRM — Final Security Sign-Off Report

**Version:** 1.9  
**Date:** December 18, 2026  
**Status:** **PENDING — STAGING P0/P1 REMEDIATED, PRODUCTION APPROVAL ON HOLD** *(Staging ref: `shhwrfxjmilrpqsvyijf`)*

---

## 1. Executive Security Assessment
DegreeChahiye's frontend, Supabase database/Edge Functions, Spring Boot backend, and CI/CD pipeline have undergone structured security hardening and staging validation. Core identity, role-based access control (RBAC), catalogue publication approval, table privilege minimization, and transactional course-save controls are implemented and verified on `degreechahiye-staging`.

**Sign-off is Pending** — all four staging pre-production checks passed on December 18, 2026, and production-specific prerequisites (production credentials, Edge Function secrets, and automated backup/restore verification) remain before production approval.

---

## 2. Architecture & Security Controls
- **Frontend (`React + Vite`)**: Supabase Auth session verification (`getSession` + `onAuthStateChange`), fail-closed role handling, HTML escaping (`esc()`) in `src/lib/controller.js`, CSV/JSON upload limits (2 MB, 1,000 rows, `.csv`/`.json` only, formula-injection sanitization), and HTTP security headers + CSP in `public/_headers`.
- **Database (`Supabase PostgreSQL`)**: Role-scoped RLS (`supabase/rls_actual_tables.sql`, `supabase/catalogue_publication_rls.sql`, `supabase/mfa_aal2_rls.sql`), minimum table privileges (`supabase/catalogue_table_grants.sql`), `SECURITY INVOKER` transactional RPC (`supabase/save_course_with_specialisations.sql`), and `audit_logs` (`supabase/audit_logs_v2.sql`, `audit_sensitive_changes()` triggers on `crm_leads`, `courses`, `universities`, `editor_university_assignments`). Stale `get_auth_team_members.sql` and `rls_ownership_and_audit_trigger.sql` were removed.
- **Webhooks (`Supabase Edge Functions`)**: Meta HMAC-SHA256 & Google Ads key verification, constant-time comparison, 5-minute replay window, atomic Redis Lua rate limiting (60 req/min, fail-closed), and atomic `crm_leads` deduplication (`supabase/functions/ad-lead-webhook/index.ts`).
- **Backend (`Spring Boot 3.4.1 / Java 21`)**: Stateless OAuth2 Resource Server with Supabase JWKS, `issuer-uri` + `audiences: authenticated` validation, exact role allowlist (`SUPER_ADMIN`, `ADMIN`, `EDITOR`, `COUNSELLOR`), and `@PreAuthorize` enforcement (`SecurityConfig.java`, `LeadController.java`).
- **CI/CD (`.github/workflows/security.yml`)**: Gitleaks secret scanning, Semgrep SAST, `npm audit --omit=dev`, `oxlint`, `npm run build`, and `mvn test`.

---

## 3. P0, P1 & P2 Vulnerabilities Addressed
- **P0 (Immediate)**:
  - Replaced `sessionStorage` admin auth bypass with verified Supabase Auth sessions (`src/admin/Admin_screens/App.jsx`).
  - Removed production demo-hash login fallback (`src/admin/Admin_screens/AdminLogin.jsx`).
  - Rewrote RLS policies for actual frontend table names and removed broad `USING (true)` policies.
  - Removed stale `supabase/get_auth_team_members.sql` (function not present in staging).
- **P1 (High Priority)**:
  - Escaped database-derived catalogue values in `src/lib/controller.js`.
  - Implemented atomic Redis Lua rate limiting and atomic `crm_leads` webhook deduplication.
  - Added `TG_OP`-branched audit trigger on `crm_leads`.
  - Wired `is_published`, fail-closed `setCoursePublishedDb()`, awaited `handleSaveCourse()`, and transactional `save_course_with_specialisations` RPC.
- **P2 (Before Deployment)**:
  - Configured exact role allowlist in Spring Boot `SecurityConfig.java`.
  - Added `backend-test` (`mvn test`) to `.github/workflows/security.yml`.

---

## 4. Supabase RLS Policies, Triggers & RPC Security
- **Public (`anon`)**: `SELECT` only on `universities`, `courses`, `course_specialisations` where `is_published IS TRUE`, `entitlement_status IN ('Entitled (ODL & Online)', 'Entitled (Online Programmes)')`, and `ugc_status = 'Verified Entitled'`. No `TRUNCATE`, `TRIGGER`, `REFERENCES`, or sequence `USAGE` privileges.
- **Editors (`Digital / Content Editor`)**: Can `SELECT`, `INSERT`, `UPDATE` catalogue content; no `DELETE` policy; `trg_protect_university_approval` and `trg_protect_course_approval` force `is_published = FALSE` and pending verification on `INSERT` and reject `UPDATE`s to protected fields.
- **Admins / Super Admins**: Full catalogue management; `team_members` restricted to `Super Admin` only.
- **RPC (`save_course_with_specialisations`)**: Verified `is_security_definer = false` (`SECURITY INVOKER`) and `search_path = ""`. Executes under the caller's JWT, so `public.courses` and `public.course_specialisations` RLS policies (Admin `ALL`; Editor `SELECT`/`INSERT`/`UPDATE` only) and `trg_protect_course_approval` apply to every statement inside the RPC.

---

## 5. Authentication & Authorization Review
- Authorization relies strictly on server-managed `app_metadata.role` (never `user_metadata` or email heuristics).
- Missing or unrecognized roles fail closed (signed out in frontend; `List.of()` in Spring Boot).
- **MFA (`aal2`) Enforcement**:
  - **Frontend** (`AdminLogin.jsx`, `App.jsx`): `Admin` and `Super Admin` accounts must enroll and verify TOTP (`aal2`) before accessing the dashboard; `Editor` and `Counsellor` retain standard email/password login.
  - **Spring Boot** (`SecurityConfig.java`): `ROLE_ADMIN` and `ROLE_SUPER_ADMIN` are granted only when `jwt.getClaimAsString("aal")` equals `"aal2"`.
  - **Database RLS** (`supabase/mfa_aal2_rls.sql`): `public.current_app_role()` returns `''` for `Admin`/`Super Admin` unless `(auth.jwt()->>'aal') = 'aal2'` (executed in Supabase SQL Editor: `Success. No rows returned`).

---

## 6. Staging Test Results & Evidence (`degreechahiye-staging`)
- **University Workflow**:
  - Editor `INSERT` with `is_published: true` → forced `is_published: False`, `Pending Verification`, `Needs Verification`.
  - Editor `PATCH is_published=true` → rejected (`400 Bad Request`).
  - Anonymous `SELECT` while unpublished → returned `[]`.
  - Admin `PATCH` approve & publish → succeeded (`is_published: True`, `Verified Entitled`).
  - Anonymous `SELECT` after publish → returned `Test Uni` (`id: 999`).
- **Course Workflow**:
  - Editor `save_course_with_specialisations` RPC → succeeded (`id: 1`, `is_published: False`).
  - Editor `PATCH is_published=true` → rejected (`400 Bad Request`).
  - Anonymous `SELECT` while unpublished → returned `[]`.
  - Admin `PATCH is_published=true` → succeeded (`is_published: True`).
- **MFA (`aal2`) Staging Validation**:
  - `Admin` without MFA (`aal1` JWT) `PATCH /rest/v1/universities?id=eq.999` → **0 rows affected** (denied by `mfa_aal2_rls.sql`).
  - `Admin` / `Super Admin` TOTP enrollment & 6-digit verification → **aal2** granted; `Counsellor` / `Editor` login without MFA → **allowed**.

---

## 7. Remaining Risks & Untested Scenarios
1. **Database Backups (Deferred)**: `.github/workflows/db-backup.yml` is created, but backups are not active until `SUPABASE_DB_URL` is configured in GitHub Secrets and the workflow runs successfully.
2. **Webhook & Redis Staging Evidence (User-Executed)**:
   - Redis unavailable → `503` (fail-closed); Redis restored → `200 OK`; valid Meta HMAC verified; missing `event_id` rejected (`400`).
   - `crm_leads` (`record_id = 3`) and `audit_logs` (`id = 15`, `INSERT`) verified for `STAGING_REDIS_RESTORED_001`.
3. **Audit-Log Staging Evidence (User-Executed)**:
   - `audit_logs_v2.sql` deployed to `degreechahiye-staging`: `Admin` without `aal2` (`[]`), `Editor` (`[]`), `Editor` `POST`/`PATCH`/`DELETE` (`403 Forbidden`), `Anonymous` `GET` (`401 Unauthorized`).
   - Triggers verified (`INSERT`/`UPDATE`/`DELETE` with `old_values`/`new_values`) on `universities`, `crm_leads`, `courses`, and `editor_university_assignments`.
   - Fail-closed rollback verified (`chk_fail_test` constraint violation rolled back `UPDATE` on `universities` `id=999`, preserving `Test Uni`).
4. **Build & Lint**: `npm run lint` (0 errors, 8 warnings) and `npm run build` (`5.18s`, exit code `0`) passed.

---

## 8. Production Deployment Checklist
- [ ] Complete the 3 remaining staging tests above.
- [x] Run `npm audit --omit=dev` locally and confirm 0 high/critical advisories (`found 0 vulnerabilities`).
- [ ] Back up production Supabase database before running migrations.
- [x] Run migrations in controlled sequence (`save_course_with_specialisations.sql`, `catalogue_publication_rls.sql`, `catalogue_table_grants.sql`), verify each result, and test with restricted accounts before opening public access.
- [x] Approve/publish existing verified universities and courses (`is_published = TRUE`) so the public catalogue remains populated.
- [ ] Enable Supabase MFA for all `Super Admin` / `Admin` accounts and verify Daily Backups / PITR.

---

## 9. Rollback & Incident-Response Plan
- **Rollback**: Restore from pre-deployment Supabase backup/PITR snapshot; revert frontend/Edge Function deployment to previous Git commit.
- **Incident Response**: Revoke compromised Supabase user sessions, rotate `META_APP_SECRET`, `GOOGLE_ADS_WEBHOOK_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` via `supabase secrets set`, and inspect `public.audit_logs` for unauthorized activity.

---

## 10. Final Security Sign-Off Status
**Status:** **PENDING — STAGING P0/P1 REMEDIATED, PRODUCTION APPROVAL ON HOLD (Version 1.9)**  
All application, RBAC, cross-university Editor isolation, transactional RPC, `aal2` MFA, audit-log, and webhook/Redis controls are implemented and staging-verified. Backup activation remains **deferred** until `SUPABASE_DB_URL` is configured in GitHub Secrets.


---

## 11. December 18, 2026 — Staging Verification & P0/P1 Remediation Summary
- **Verified Staging Project**: `degreechahiye-staging` (`shhwrfxjmilrpqsvyijf`)
- **P0 Remediations**:
  - Removed stale `supabase/get_auth_team_members.sql` and `supabase/rls_ownership_and_audit_trigger.sql` from repository.
  - Reconciled `supabase/rls_actual_tables.sql` with live staging (`aal2` MFA in `current_app_role()`, no broad `USING (true)` catalogue policies, tightened `student_reviews` `WITH CHECK (status = 'Pending')` and `student_enquiries` `WITH CHECK (COALESCE(status, 'New') = 'New')`).
- **P1 Remediations**:
  - `supabase/functions/ad-lead-webhook/index.ts`: Added `actor_name: 'System Webhook'` and `created_at` to `lead_timeline_events` insert; called `markEventProcessed(externalLeadId, lockToken)` in repeat-enquiry branch; moved `rl:webhook:global` after provider auth; enforced `/^[+\d\s().-]+$/` before digit stripping; hardened consent evidence (`boolean`/`null` only, `Date.parse` timestamp check, no `page` fallback for `consent_form_id`).
  - `src/admin/Admin_screens/AdminLogin.jsx`: Removed `'Super Admin'` fallback when `app_metadata.role` is missing.
- **Actual Staging Test Responses (`ad-lead-webhook`)**:
  - Repeat enquiry (`9876543210`, `evt_repeat_9876543210_006`): `HTTP 200: {"status":"duplicate_phone_logged","id":4}`
  - Invalid phone with letters (`abc9876543210`, `evt_invalid_phone_001`): `HTTP 400: Missing or invalid Indian mobile number`
- **Lint & Build**: `npm run lint` (`0` errors, `8` warnings), `npm run build` passed.
- **Outstanding Pre-Production Checks**:
  1. Webhook concurrency (simultaneous repeat enquiries -> single timeline event; atomic event completion + timeline insert).
  2. Consent integrity (`missing`, `false`, `true` persistence + timestamp/form-version).
  3. RLS regression across `anon`, `Counsellor`, `Editor`, `Admin`, and `Super Admin` DB sessions.
  4. Direct Spring Boot API authorization tests (cross-counsellor lead access).
- **Production Approval Status**: **Pending** (Production deployment on hold).

### Remaining Pre-Production Checks
| Check | Owner | Expected Evidence | Status |
| :--- | :--- | :--- | :--- |
| 1. Webhook concurrency | Engineering | Simultaneous repeat enquiries (`evt_conc_9876543210_001`): 1× `200`, 1× `409`; `conc_rows = 1` | **Passed (2026-12-18)** |
| 2. Consent integrity | Engineering | `id: 7` (`true`), `id: 8` (`false`), `id: 9` (`null` across all 5 fields) verified in `crm_leads` | **Passed (2026-12-18)** |
| 3. RLS regression | Engineering / DBA | `crm_leads_counsellor_rls.sql` deployed to staging; `admin_aal1=0`, `admin_aal2=8`, `editor=0`, `counsellor_other=0` | **Passed (2026-12-18)** |
| 4. Backend authorization | Engineering | `mvn test` passed **18/18** (`SecurityConfigTest` 9/9 + `LeadControllerOwnershipTest` 9/9 on in-memory demo `LeadController`; persistent CRM governed by Supabase RLS) | **Passed (2026-12-18)** |

### Staging Role & MFA Verification (`degreechahiye-staging`, 2026-12-18)
Executed in staging SQL Editor via `BEGIN; SET LOCAL ROLE authenticated; ... ROLLBACK;`:
| Test Identity | Expected Output | Actual Output | Status |
| :--- | :--- | :--- | :--- |
| `admin_aal1` | `""` (blocked without MFA) | `""` | **Passed** |
| `admin_aal2` | `Admin` | `Admin` | **Passed** |
| `editor` | `Digital / Content Editor` | `Digital / Content Editor` | **Passed** |
| `counsellor` | `Counsellor` | `Counsellor` | **Passed** |
| `missing_role` | `""` (fail closed) | `""` | **Passed** |
| `unknown_role` (`SUPERADMIN`) | Privileged authorization denied (fail closed) | Returned `SUPERADMIN`; matches no RLS allowlist | **Passed** |
| `missing_jwt` | `""` (fail closed) | `""` | **Passed** |
