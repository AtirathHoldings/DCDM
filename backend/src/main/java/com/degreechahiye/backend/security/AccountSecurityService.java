package com.degreechahiye.backend.security;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;

/**
 * Verifies live server-side authorization state for every authenticated JWT:
 * - Role allowlist (SUPER_ADMIN, ADMIN, COUNSELLOR, EDITOR)
 * - AAL2 MFA required for ALL 4 team roles
 * - auth.users not deleted and not banned
 * - public.team_members exists, active = true, role matches JWT claim
 * - JWT iat >= team_members.tokens_valid_after (rejects revoked/pre-change tokens)
 */
@Service
public class AccountSecurityService {

    public record SecurityState(
        boolean active,
        String dbRole,
        Instant tokensValidAfter,
        Instant bannedUntil,
        Instant deletedAt
    ) {}

    private final JdbcTemplate jdbcTemplate;

    public AccountSecurityService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public static String normalizeRole(Object rawRole) {
        if (rawRole == null) return "";
        String normalized = String.valueOf(rawRole).trim().toUpperCase().replaceAll("\\s+", "_");
        return switch (normalized) {
            case "SUPER_ADMIN" -> "SUPER_ADMIN";
            case "ADMIN" -> "ADMIN";
            case "COUNSELLOR" -> "COUNSELLOR";
            case "DIGITAL_/_CONTENT_EDITOR", "EDITOR" -> "EDITOR";
            default -> "";
        };
    }

    public Optional<String> resolveAuthorizedRole(Jwt jwt) {
        if (jwt == null || jwt.getSubject() == null || jwt.getSubject().isBlank()) {
            return Optional.empty();
        }
        Object appMeta = jwt.getClaim("app_metadata");
        if (!(appMeta instanceof Map<?, ?> map)) {
            return Optional.empty();
        }
        String jwtRole = normalizeRole(map.get("role"));
        if (jwtRole.isEmpty()) {
            return Optional.empty();
        }
        // Task 7: Enforce AAL2 MFA for ALL 4 roles
        String aal = jwt.getClaimAsString("aal");
        if (aal == null || !"aal2".equalsIgnoreCase(aal)) {
            return Optional.empty();
        }

        SecurityState state;
        try {
            state = loadSecurityState(jwt.getSubject(), jwt.getClaimAsString("email"));
        } catch (RuntimeException ex) {
            // Fail closed on any lookup error
            return Optional.empty();
        }
        if (state == null || !state.active()) {
            return Optional.empty();
        }
        Instant now = Instant.now();
        if (state.deletedAt() != null) {
            return Optional.empty();
        }
        if (state.bannedUntil() != null && state.bannedUntil().isAfter(now)) {
            return Optional.empty();
        }
        String dbNormRole = normalizeRole(state.dbRole());
        if (dbNormRole.isEmpty() || !dbNormRole.equals(jwtRole)) {
            return Optional.empty();
        }
        if (state.tokensValidAfter() != null) {
            Instant issuedAt = jwt.getIssuedAt();
            if (issuedAt == null || issuedAt.getEpochSecond() < state.tokensValidAfter().getEpochSecond()) {
                return Optional.empty();
            }
        }
        return Optional.of(jwtRole);
    }

    SecurityState loadSecurityState(String subject, String email) {
        List<SecurityState> rows = jdbcTemplate.query(
            "SELECT active, db_role, tokens_valid_after, banned_until, deleted_at " +
            "FROM public.get_user_security_state(?, ?)",
            (rs, rowNum) -> {
                Timestamp validAfter = rs.getTimestamp("tokens_valid_after");
                Timestamp bannedUntil = rs.getTimestamp("banned_until");
                Timestamp deletedAt = rs.getTimestamp("deleted_at");
                return new SecurityState(
                    rs.getBoolean("active"),
                    rs.getString("db_role"),
                    validAfter != null ? validAfter.toInstant() : null,
                    bannedUntil != null ? bannedUntil.toInstant() : null,
                    deletedAt != null ? deletedAt.toInstant() : null
                );
            },
            subject,
            email != null ? email : ""
        );
        return rows.isEmpty() ? null : rows.get(0);
    }
}
