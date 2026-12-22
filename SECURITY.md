# DegreeChahiye Security Documentation

This document summarizes all security controls implemented across the **React + Vite Frontend**, **Supabase (Auth, PostgreSQL, Edge Functions)**, **Spring Boot Backend**, and **CI/CD Pipeline**.

---

## 1. Identity, Authentication & Access Control (RBAC)
- **Supabase JWT Authentication** (`src/admin/Admin_screens/AdminLogin.jsx`, `src/lib/supabaseClient.js`):
  - Admin login authenticates against Supabase Auth (`signInWithPassword`) with `persistSession: true`, `autoRefreshToken: true`, and `detectSessionInUrl: false`.
  - Production builds (`import.meta.env.PROD`) strictly disable the local demo-hash fallback.
  - Display names and roles are resolved from Supabase `user_metadata` / `app_metadata`.
- **Role-Based Access Control (RBAC)** (`src/admin/data/adminStore.js`, `src/admin/Admin_screens/RolesTeam.jsx`):
  - Roles are separated into **Super Admin**, **Admin**, **Counsellor**, and **Digital / Content Editor**.
  - **Super Admin** has full access to all 10 modules (including `Roles & Team (RBAC)`).
  - **Admin** has operational access but `No Access` to `Roles & Team (RBAC)`.
  - **Super Admin** and **Admin** require `aal2` MFA (`current_app_role()` in PostgreSQL, Spring Boot `SecurityConfig.java`, and `AdminLogin.jsx`). Missing or unknown `app_metadata.role` values are rejected without fallback.
- **Spring Boot Resource Server** (`backend/src/main/java/com/degreechahiye/backend/config/SecurityConfig.java`, `backend/src/main/resources/application.yml`):
  - Stateless session management (`SessionCreationPolicy.STATELESS`).
  - Verifies Supabase JWTs against `SUPABASE_JWKS_URI`.
  - Maps `app_metadata.role` / `user_role` to Spring Security authorities (`ROLE_ADMIN`, `ROLE_COUNSELLOR`, `ROLE_EDITOR`).
  - Enforces `@PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'COUNSELLOR')")` on `LeadController.java` (in-memory `ConcurrentHashMap` demo/test implementation; persistent CRM data is governed by Supabase RLS in `supabase/crm_leads_counsellor_rls.sql`).
  - Frontend requests attach the Supabase Bearer token automatically via `src/lib/apiClient.js`.

---

## 2. Database & Audit Log Security (Supabase / PostgreSQL)
- **Row Level Security (RLS)** (`supabase/rls_actual_tables.sql`, `supabase/catalogue_publication_rls.sql`, `supabase/mfa_aal2_rls.sql`):
  - Enables RLS on `crm_leads`, `student_enquiries`, `student_reviews`, `universities`, `courses`, `course_specialisations`, `cms_faqs`, `cms_settings`, `counsellors`, `counsellor_activity_logs`, `team_members`, `editor_university_assignments`, `lead_timeline_events`, and `audit_logs`.
  - `current_app_role()` enforces `aal2` MFA for `Super Admin` and `Admin` roles.
  - Public (`anon`) access is restricted to approved & UGC-entitled catalogue data (`universities`, `courses`, `course_specialisations`), `cms_faqs`, and `Approved` `student_reviews`.
  - Public form inserts are constrained (`student_reviews` requires `status = 'Pending'`; `student_enquiries` requires `COALESCE(status, 'New') = 'New'`).
  - Minimum table grants are enforced via `supabase/catalogue_table_grants.sql`.
- **Immutable Audit Logging** (`supabase/audit_logs_v2.sql`, `public.audit_logs`):
  - Append-only table with `audit_sensitive_changes()` triggers on `crm_leads`, `courses`, `universities`, and `editor_university_assignments`.
  - `UPDATE`, `DELETE`, and `TRUNCATE` are explicitly revoked from `authenticated`.
- **Service-Role Key Hygiene**:
  - Verified `src/` contains no `service_role` or `SERVICE_ROLE` references; `SUPABASE_SERVICE_ROLE_KEY` is used only server-side in Edge Functions.

---

## 3. Ad Webhook Security (Meta Ads & Google Ads)
- **Edge Function** (`supabase/functions/ad-lead-webhook/index.ts`):
  - **Cryptographic Verification**: Verifies Meta `X-Hub-Signature-256` (HMAC-SHA256) and Google Ads `google_key` using constant-time (`timingSafeEqual`) comparison.
  - **Replay & Idempotency Protection**: Rejects stale `x-webhook-timestamp` headers (> 5 minutes) and deduplicates leads via `external_lead_id` (`leadgen_id` / `lead_id`).
  - **Rate Limiting & Payload Bounds**: Enforces per-IP (`60/min`) and per-provider (`120/min`) Redis Lua rate limits before auth, global (`200/min`) Redis Lua rate limit after provider auth, fail-closed `503` on Redis unavailability, and a 512 KB payload limit.
  - **Idempotency & Repeat Enquiries**: Deduplicates via `external_lead_id`, normalizes 10-digit Indian mobiles (`/^[+\d\s().-]+$/`), logs `repeat_enquiry` events to `lead_timeline_events`, and checks `markEventProcessed()` (`503` on failure).

---

## 4. Application, File Upload & HTTP Header Security
- **Bulk CSV / JSON Import Hardening** (`src/admin/Admin_screens/CrmPipeline.jsx`):
  - Restricts uploads to `.csv` and `.json` files, max **2 MB** file size, and max **1,000 rows** per import.
  - Sanitizes imported cells against CSV formula injection.
- **Backend Input Validation** (`LeadController.java`):
  - Uses `@Valid` DTO validation (`@NotBlank`, `@Size`) and formula-injection sanitization.
- **HTTP Security Headers & CSP** (`public/_headers`, `SecurityConfig.java`):
  - Enforces `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, and `Content-Security-Policy`.

---

## 5. CI/CD & Secret Hygiene
- **GitHub Actions Security Workflow** (`.github/workflows/security.yml`):
  - **`secret-scan`**: Runs **Gitleaks** across full git history.
  - **`sast-scan`**: Runs **Semgrep** (`p/security-audit`, `p/react`, `p/typescript`).
  - **`security-and-build`**: Runs `npm audit --omit=dev --audit-level=high`, `npm run lint`, and `npm run build`.
- **Git Ignore** (`.gitignore`):
  - Ignores `.env`, `.env.local`, and `.env.*.local` so local secrets are never committed.
