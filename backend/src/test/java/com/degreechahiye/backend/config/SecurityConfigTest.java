package com.degreechahiye.backend.config;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.degreechahiye.backend.security.AccountSecurityService;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

@SpringBootTest(properties = {
    "spring.autoconfigure.exclude=org.springframework.boot.jdbc.autoconfigure.DataSourceAutoConfiguration",
    "app.cors.allowed-origins=http://localhost:4173,https://dcdm.vercel.app"
})
class SecurityConfigTest {

    @Autowired
    private WebApplicationContext context;
    @Autowired
    private JwtAuthenticationConverter jwtAuthenticationConverter;
    @MockitoBean
    private JwtDecoder jwtDecoder;
    @MockitoBean
    private JdbcTemplate jdbcTemplate;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context)
            .apply(springSecurity())
            .build();
    }

    private void stubState(boolean active, String role, Instant validAfter, Instant bannedUntil, Instant deletedAt) {
        when(jdbcTemplate.query(anyString(), any(RowMapper.class), any(), any()))
            .thenReturn(List.of(new AccountSecurityService.SecurityState(active, role, validAfter, bannedUntil, deletedAt)));
    }

    @Test
    void healthEndpointIsPublicAndSetsSecurityHeaders() throws Exception {
        mockMvc.perform(get("/api/health"))
            .andExpect(status().isOk())
            .andExpect(header().string("X-Content-Type-Options", "nosniff"))
            .andExpect(header().string("X-Frame-Options", "DENY"))
            .andExpect(header().string("Referrer-Policy", "strict-origin-when-cross-origin"));
    }

    @Test
    void leadsEndpointRequiresAuthentication() throws Exception {
        mockMvc.perform(get("/api/leads"))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void rolelessJwtIsForbidden() throws Exception {
        mockMvc.perform(get("/api/leads/me")
                .with(jwt().jwt(j -> j.subject("user-1"))
                    .authorities(j -> jwtAuthenticationConverter.convert(j).getAuthorities())))
            .andExpect(status().isForbidden());
    }

    @Test
    void invalidRoleJwtIsForbidden() throws Exception {
        mockMvc.perform(get("/api/leads/me")
                .with(jwt().jwt(j -> j.subject("user-2").claim("aal", "aal2")
                    .claim("app_metadata", Map.of("role", "GUEST")))
                    .authorities(j -> jwtAuthenticationConverter.convert(j).getAuthorities())))
            .andExpect(status().isForbidden());
    }

    @Test
    void adminWithoutAal2MfaIsForbidden() throws Exception {
        stubState(true, "Admin", null, null, null);
        mockMvc.perform(get("/api/leads/me")
                .with(jwt().jwt(j -> j.subject("admin-1")
                    .claim("app_metadata", Map.of("role", "ADMIN"))
                    .claim("aal", "aal1"))
                    .authorities(j -> jwtAuthenticationConverter.convert(j).getAuthorities())))
            .andExpect(status().isForbidden());
    }

    @Test
    void superAdminWithoutAal2MfaIsForbidden() throws Exception {
        stubState(true, "Super Admin", null, null, null);
        mockMvc.perform(get("/api/leads/me")
                .with(jwt().jwt(j -> j.subject("super-1")
                    .claim("app_metadata", Map.of("role", "SUPER_ADMIN"))
                    .claim("aal", "aal1"))
                    .authorities(j -> jwtAuthenticationConverter.convert(j).getAuthorities())))
            .andExpect(status().isForbidden());
    }

    @Test
    void counsellorWithoutAal2MfaIsForbidden() throws Exception {
        stubState(true, "Counsellor", null, null, null);
        mockMvc.perform(get("/api/leads/me")
                .with(jwt().jwt(j -> j.subject("cns-1")
                    .claim("app_metadata", Map.of("role", "Counsellor"))
                    .claim("aal", "aal1"))
                    .authorities(j -> jwtAuthenticationConverter.convert(j).getAuthorities())))
            .andExpect(status().isForbidden());
    }

    @Test
    void editorWithoutAal2MfaIsForbidden() throws Exception {
        stubState(true, "Digital / Content Editor", null, null, null);
        mockMvc.perform(get("/api/leads/me")
                .with(jwt().jwt(j -> j.subject("ed-1")
                    .claim("app_metadata", Map.of("role", "Digital / Content Editor"))
                    .claim("aal", "aal1"))
                    .authorities(j -> jwtAuthenticationConverter.convert(j).getAuthorities())))
            .andExpect(status().isForbidden());
    }

    @Test
    void adminWithAal2AndActiveRowIsAuthorized() throws Exception {
        stubState(true, "Admin", Instant.now().minusSeconds(60), null, null);
        mockMvc.perform(get("/api/leads/me")
                .with(jwt().jwt(j -> j.subject("admin-1")
                    .issuedAt(Instant.now())
                    .claim("app_metadata", Map.of("role", "ADMIN"))
                    .claim("aal", "aal2"))
                    .authorities(j -> jwtAuthenticationConverter.convert(j).getAuthorities())))
            .andExpect(status().isOk());
    }

    @Test
    void counsellorWithAal2AndActiveRowIsAuthorized() throws Exception {
        stubState(true, "Counsellor", null, null, null);
        mockMvc.perform(get("/api/leads/me")
                .with(jwt().jwt(j -> j.subject("cns-1")
                    .claim("app_metadata", Map.of("role", "COUNSELLOR"))
                    .claim("aal", "aal2"))
                    .authorities(j -> jwtAuthenticationConverter.convert(j).getAuthorities())))
            .andExpect(status().isOk());
    }

    @Test
    void editorWithAal2IsForbiddenOnLeadsEndpoint() throws Exception {
        stubState(true, "Digital / Content Editor", null, null, null);
        mockMvc.perform(get("/api/leads/me")
                .with(jwt().jwt(j -> j.subject("editor-1")
                    .claim("app_metadata", Map.of("role", "EDITOR"))
                    .claim("aal", "aal2"))
                    .authorities(j -> jwtAuthenticationConverter.convert(j).getAuthorities())))
            .andExpect(status().isForbidden());
    }

    @Test
    void disabledUserWithExistingValidJwtIsForbidden() throws Exception {
        stubState(false, "Admin", null, null, null);
        mockMvc.perform(get("/api/leads/me")
                .with(jwt().jwt(j -> j.subject("admin-disabled")
                    .issuedAt(Instant.now())
                    .claim("app_metadata", Map.of("role", "Admin"))
                    .claim("aal", "aal2"))
                    .authorities(j -> jwtAuthenticationConverter.convert(j).getAuthorities())))
            .andExpect(status().isForbidden());
    }

    @Test
    void bannedAuthUserWithExistingJwtIsForbidden() throws Exception {
        stubState(true, "Admin", null, Instant.now().plusSeconds(3600), null);
        mockMvc.perform(get("/api/leads/me")
                .with(jwt().jwt(j -> j.subject("admin-banned")
                    .issuedAt(Instant.now())
                    .claim("app_metadata", Map.of("role", "Admin"))
                    .claim("aal", "aal2"))
                    .authorities(j -> jwtAuthenticationConverter.convert(j).getAuthorities())))
            .andExpect(status().isForbidden());
    }

    @Test
    void roleDowngradeWithExistingJwtIsForbidden() throws Exception {
        // JWT still claims Admin, but DB team_members row was downgraded to Counsellor
        stubState(true, "Counsellor", null, null, null);
        mockMvc.perform(get("/api/leads/me")
                .with(jwt().jwt(j -> j.subject("downgraded-1")
                    .issuedAt(Instant.now())
                    .claim("app_metadata", Map.of("role", "Admin"))
                    .claim("aal", "aal2"))
                    .authorities(j -> jwtAuthenticationConverter.convert(j).getAuthorities())))
            .andExpect(status().isForbidden());
    }

    @Test
    void tokenIssuedBeforeTokensValidAfterIsForbidden() throws Exception {
        Instant now = Instant.now();
        stubState(true, "Admin", now, null, null);
        mockMvc.perform(get("/api/leads/me")
                .with(jwt().jwt(j -> j.subject("revoked-token-1")
                    .issuedAt(now.minusSeconds(120))
                    .claim("app_metadata", Map.of("role", "Admin"))
                    .claim("aal", "aal2"))
                    .authorities(j -> jwtAuthenticationConverter.convert(j).getAuthorities())))
            .andExpect(status().isForbidden());
    }
}
