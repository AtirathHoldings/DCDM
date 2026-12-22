# DegreeChahiye CRM — Backend (`dcdm-backend`)

Stateless Spring Boot 4.2.0 (Java 21) OAuth2 Resource Server for DegreeChahiye CRM & Admin.

> **Architecture Note:** Persistent CRM data (`crm_leads`, `universities`, `courses`, `audit_logs`, etc.) is accessed directly by the React frontend via Supabase and governed by PostgreSQL Row Level Security (`supabase/crm_leads_counsellor_rls.sql`). `LeadController` in this service currently uses an in-memory `ConcurrentHashMap` as a demonstration/API-gateway layer for JWT, MFA, and ownership enforcement.

---

## 1. Tech Stack & Dependencies (`backend/pom.xml`)

- **Parent**: `org.springframework.boot:spring-boot-starter-parent` `4.2.0` (Java `21`)
- **Runtime Dependencies**:
  - `spring-boot-starter-web` — REST controllers and embedded Tomcat (`11.0.27`)
  - `spring-boot-starter-security` — Filter chain, stateless sessions, `@EnableMethodSecurity` (`@PreAuthorize`), security headers
  - `spring-boot-starter-oauth2-resource-server` — Supabase JWT validation via `issuer-uri` / JWKS (`jwk-set-uri`) and `audiences: authenticated`
  - `spring-boot-starter-validation` — Jakarta Bean Validation (`@Valid`, `@NotBlank`, `@Size`)
  - `spring-boot-starter-actuator` — `/actuator/health` endpoint
  - `org.postgresql:postgresql` (`42.7.15`, `runtime`) — PostgreSQL JDBC driver
  - `spring-boot-devtools` (`runtime`, `optional`) — Local development reload
  - `org.projectlombok:lombok` (`optional`) — Boilerplate reduction
- **Test Dependencies**:
  - `spring-boot-starter-test` (`test`) — JUnit 5, MockMvc, Spring Boot test support
  - `spring-security-test` (`test`) — `SecurityMockMvcRequestPostProcessors.jwt()`, `springSecurity()`

---

## 2. Security & Business Logic

### A. Authentication & Authorization (`SecurityConfig.java`)
1. **Stateless OAuth2 Resource Server**:
   - `SessionCreationPolicy.STATELESS`, CSRF disabled (Bearer token auth), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`.
   - Public routes: `/api/health` and `/actuator/health` (`permitAll()`).
   - All other routes require `.hasAnyRole("SUPER_ADMIN", "ADMIN", "EDITOR", "COUNSELLOR")`.
2. **JWT Role & `aal2` MFA Mapping (`jwtAuthenticationConverter`)**:
   - Reads `app_metadata.role` from the validated Supabase JWT (never trusts client-supplied roles).
   - Normalizes spaces to `_` and uppercases (`Super Admin` → `SUPER_ADMIN`, `Digital / Content Editor` → `ROLE_EDITOR`).
   - **MFA Enforcement**: `SUPER_ADMIN` and `ADMIN` are granted `ROLE_SUPER_ADMIN` / `ROLE_ADMIN` **only** when `aal == "aal2"`. Without `aal2`, empty authorities are returned (`403 Forbidden`).
   - `EDITOR` (`Digital / Content Editor`) and `COUNSELLOR` are granted `ROLE_EDITOR` / `ROLE_COUNSELLOR`.
   - Missing or unknown roles return empty authorities (fail closed).
3. **CORS**:
   - Configured via `app.cors.allowed-origins` (`CORS_ALLOWED_ORIGINS`), allowing `GET, POST, PUT, PATCH, DELETE, OPTIONS` with `Authorization` and `Content-Type` headers and `allowCredentials(true)`.

### B. Lead Ownership & Sanitization (`LeadController.java`)
1. **In-Memory Store**: `ConcurrentHashMap<Long, LeadRecord>` + `AtomicLong` ID sequence.
2. **Ownership Enforcement**:
   - `SUPER_ADMIN` and `ADMIN` (with `aal2`) can list and read all leads.
   - `COUNSELLOR` can list and read **only** leads where `assignedCounsellorId.equals(jwt.getSubject())`. Unassigned leads or leads assigned to another counsellor return `403 Forbidden`.
   - `POST /api/leads` rejects missing/blank `jwt.getSubject()` with `403 Forbidden` and derives `assignedCounsellorId` and `createdBy` exclusively from `jwt.getSubject()` (ignoring any forged ownership fields in the request body).
3. **CSV Formula-Injection Sanitization**:
   - `sanitize()` trims input and prefixes values starting with `=`, `+`, `-`, `@`, `\t`, or `\r` with `'`.

---

## 3. API Reference

| Method | Path | Auth / Role Required | Description | Responses |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public (`permitAll`) | Service health check | `200 OK`: `{"status":"ok","service":"dcdm-backend"}` |
| `GET` | `/actuator/health` | Public (`permitAll`) | Spring Boot Actuator health | `200 OK`: `{"status":"UP"}` |
| `GET` | `/api/leads/me` | `SUPER_ADMIN`, `ADMIN` (`aal2`), `COUNSELLOR` | Returns caller's JWT `subject` and `email` | `200 OK`, `401`, `403` |
| `GET` | `/api/leads` | `SUPER_ADMIN`, `ADMIN` (`aal2`), `COUNSELLOR` | Lists all leads (Admin/Super Admin) or only assigned leads (Counsellor) | `200 OK`: `LeadRecord[]`, `401`, `403` |
| `GET` | `/api/leads/{id}` | `SUPER_ADMIN`, `ADMIN` (`aal2`), `COUNSELLOR` | Fetches a single lead by ID (Counsellor restricted to own `assignedCounsellorId`) | `200 OK`, `401`, `403`, `404` |
| `POST` | `/api/leads` | `SUPER_ADMIN`, `ADMIN` (`aal2`), `COUNSELLOR` | Creates a lead (`@Valid CreateLeadRequest`), deriving `createdBy` & `assignedCounsellorId` from `jwt.getSubject()` | `200 OK`, `400`, `401`, `403` |

### `CreateLeadRequest` Schema
- `name` (`String`, `@NotBlank`, `@Size(max = 120)`)
- `phone` (`String`, `@NotBlank`, `@Size(max = 30)`)
- `email` (`String`, `@Size(max = 160)`)
- `targetDegree` (`String`, `@Size(max = 120)`)
- `university` (`String`, `@Size(max = 160)`)
- `source` (`String`, `@Size(max = 60)`)
- `campaign` (`String`, `@Size(max = 120)`)

---

## 4. Running & Testing

```powershell
# Run all unit/security tests (18/18: SecurityConfigTest 9/9 + LeadControllerOwnershipTest 9/9)
docker run --rm -v "${PWD}/backend:/app" -w /app maven:3.9-eclipse-temurin-21-alpine mvn test

# Run full stack with Docker Compose
docker compose --env-file .env.local up -d
```
