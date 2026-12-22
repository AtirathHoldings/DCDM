package com.degreechahiye.backend.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class LeadController {

    public record LeadRecord(
        long id,
        String name,
        String phone,
        String assignedCounsellorId,
        String createdBy
    ) {}

    public record CreateLeadRequest(
        @NotBlank @Size(max = 120) String name,
        @NotBlank @Size(max = 30) String phone,
        @Size(max = 160) String email,
        @Size(max = 120) String targetDegree,
        @Size(max = 160) String university,
        @Size(max = 60) String source,
        @Size(max = 120) String campaign
    ) {}

    public record UpdateLeadRequest(
        @Size(max = 60) String currentStatus,
        @Size(max = 60) String stage,
        @Size(max = 160) String lostReason,
        @Size(max = 60) String followUpWindow,
        @Size(max = 1000) String notes
    ) {}

    @Autowired(required = false)
    private JdbcTemplate jdbcTemplate;

    private final Map<Long, LeadRecord> testLeads = new ConcurrentHashMap<>();
    private final AtomicLong testIdSeq = new AtomicLong(1);

    @GetMapping("/health")
    public ResponseEntity<Map<String, String>> health() {
        return ResponseEntity.ok(Map.of("status", "ok", "service", "dcdm-backend"));
    }

    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'COUNSELLOR')")
    @GetMapping("/leads/me")
    public ResponseEntity<Map<String, Object>> currentUser(@AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.ok(Map.of(
            "subject", jwt.getSubject(),
            "email", jwt.getClaimAsString("email") != null ? jwt.getClaimAsString("email") : ""
        ));
    }

    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'COUNSELLOR')")
    @GetMapping("/leads")
    public ResponseEntity<List<LeadRecord>> listLeads(
        @AuthenticationPrincipal Jwt jwt,
        Authentication authentication
    ) {
        if (jdbcTemplate != null) {
            if (isAdmin(authentication)) {
                List<LeadRecord> rows = jdbcTemplate.query(
                    "SELECT id, name, phone, counsellor_id FROM public.crm_leads ORDER BY created_at DESC LIMIT 500",
                    LeadController::mapRow
                );
                return ResponseEntity.ok(rows);
            }
            Long counsellorId = resolveCounsellorId(jwt);
            if (counsellorId == null) {
                return ResponseEntity.ok(List.of());
            }
            List<LeadRecord> rows = jdbcTemplate.query(
                "SELECT id, name, phone, counsellor_id FROM public.crm_leads WHERE counsellor_id = ? ORDER BY created_at DESC LIMIT 500",
                LeadController::mapRow,
                counsellorId
            );
            return ResponseEntity.ok(rows);
        }

        Collection<LeadRecord> all = testLeads.values();
        if (isAdmin(authentication)) {
            return ResponseEntity.ok(List.copyOf(all));
        }
        String callerId = jwt.getSubject();
        List<LeadRecord> owned = all.stream()
            .filter(l -> callerId != null && callerId.equals(l.assignedCounsellorId()))
            .toList();
        return ResponseEntity.ok(owned);
    }

    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'COUNSELLOR')")
    @GetMapping("/leads/{id}")
    public ResponseEntity<LeadRecord> getLead(
        @PathVariable long id,
        @AuthenticationPrincipal Jwt jwt,
        Authentication authentication
    ) {
        if (jdbcTemplate != null) {
            List<LeadRecord> rows = jdbcTemplate.query(
                "SELECT id, name, phone, counsellor_id FROM public.crm_leads WHERE id = ?",
                LeadController::mapRow,
                id
            );
            if (rows.isEmpty()) {
                return ResponseEntity.notFound().build();
            }
            LeadRecord lead = rows.get(0);
            if (!isAdmin(authentication)) {
                Long counsellorId = resolveCounsellorId(jwt);
                if (counsellorId == null || !String.valueOf(counsellorId).equals(lead.assignedCounsellorId())) {
                    return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
                }
            }
            return ResponseEntity.ok(lead);
        }

        LeadRecord lead = testLeads.get(id);
        if (lead == null) {
            return ResponseEntity.notFound().build();
        }
        if (!isAdmin(authentication)) {
            String callerId = jwt.getSubject();
            if (callerId == null || !callerId.equals(lead.assignedCounsellorId())) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
            }
        }
        return ResponseEntity.ok(lead);
    }

    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'COUNSELLOR')")
    @PostMapping("/leads")
    public ResponseEntity<Map<String, Object>> createLead(
        @Valid @RequestBody CreateLeadRequest request,
        @AuthenticationPrincipal Jwt jwt
    ) {
        String callerId = jwt.getSubject();
        if (callerId == null || callerId.isBlank()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        String safeName = sanitize(request.name());
        String safePhone = sanitize(request.phone());

        if (jdbcTemplate != null) {
            Long counsellorId = resolveCounsellorId(jwt);
            Long newId = jdbcTemplate.queryForObject(
                "INSERT INTO public.crm_leads (name, phone, email, target_degree, university_name, source, counsellor_id, created_at, updated_at) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), NOW()) RETURNING id",
                Long.class,
                safeName,
                safePhone,
                sanitize(request.email()),
                sanitize(request.targetDegree()),
                sanitize(request.university()),
                sanitize(request.source()),
                counsellorId
            );
            return ResponseEntity.ok(Map.of(
                "ok", true,
                "id", newId != null ? newId : 0L,
                "createdBy", callerId,
                "name", safeName,
                "phone", safePhone
            ));
        }

        long id = testIdSeq.getAndIncrement();
        LeadRecord saved = new LeadRecord(id, safeName, safePhone, callerId, callerId);
        testLeads.put(id, saved);
        return ResponseEntity.ok(Map.of(
            "ok", true,
            "id", id,
            "createdBy", callerId,
            "name", saved.name(),
            "phone", saved.phone()
        ));
    }

    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'COUNSELLOR')")
    @PatchMapping("/leads/{id}")
    public ResponseEntity<Map<String, Object>> updateLead(
        @PathVariable long id,
        @Valid @RequestBody UpdateLeadRequest request,
        @AuthenticationPrincipal Jwt jwt,
        Authentication authentication
    ) {
        if (jdbcTemplate == null) {
            return ResponseEntity.status(HttpStatus.NOT_IMPLEMENTED).build();
        }
        List<LeadRecord> rows = jdbcTemplate.query(
            "SELECT id, name, phone, counsellor_id FROM public.crm_leads WHERE id = ?",
            LeadController::mapRow,
            id
        );
        if (rows.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        if (!isAdmin(authentication)) {
            Long counsellorId = resolveCounsellorId(jwt);
            if (counsellorId == null || !String.valueOf(counsellorId).equals(rows.get(0).assignedCounsellorId())) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
            }
        }
        jdbcTemplate.update(
            "UPDATE public.crm_leads SET current_status = COALESCE(?, current_status), " +
            "stage = COALESCE(?, stage), lost_reason = COALESCE(?, lost_reason), " +
            "follow_up_window = COALESCE(?, follow_up_window), notes = COALESCE(?, notes), updated_at = NOW() WHERE id = ?",
            request.currentStatus() != null ? sanitize(request.currentStatus()) : null,
            request.stage() != null ? sanitize(request.stage()) : null,
            request.lostReason() != null ? sanitize(request.lostReason()) : null,
            request.followUpWindow() != null ? sanitize(request.followUpWindow()) : null,
            request.notes() != null ? sanitize(request.notes()) : null,
            id
        );
        return ResponseEntity.ok(Map.of("ok", true, "id", id));
    }

    /** Package-private helper for unit tests to seed unassigned or other-counsellor leads. */
    LeadRecord seedLeadForTest(String name, String phone, String assignedCounsellorId) {
        long id = testIdSeq.getAndIncrement();
        LeadRecord record = new LeadRecord(id, name, phone, assignedCounsellorId, "system");
        testLeads.put(id, record);
        return record;
    }

    private Long resolveCounsellorId(Jwt jwt) {
        String email = jwt.getClaimAsString("email");
        if (email == null || email.isBlank() || jdbcTemplate == null) {
            return null;
        }
        List<Long> ids = jdbcTemplate.queryForList(
            "SELECT id FROM public.counsellors WHERE lower(email) = lower(trim(?))",
            Long.class,
            email
        );
        return ids.size() == 1 ? ids.get(0) : null;
    }

    private static LeadRecord mapRow(ResultSet rs, int rowNum) throws SQLException {
        Object cid = rs.getObject("counsellor_id");
        return new LeadRecord(
            rs.getLong("id"),
            rs.getString("name"),
            rs.getString("phone"),
            cid != null ? String.valueOf(cid) : null,
            "supabase"
        );
    }

    private static boolean isAdmin(Authentication authentication) {
        if (authentication == null) return false;
        return authentication.getAuthorities().stream()
            .anyMatch(a -> "ROLE_SUPER_ADMIN".equals(a.getAuthority()) || "ROLE_ADMIN".equals(a.getAuthority()));
    }

    private static String sanitize(String value) {
        if (value == null) return "";
        String trimmed = value.trim();
        return trimmed.matches("^[=+\\-@\\t\\r].*") ? "'" + trimmed : trimmed;
    }
}
