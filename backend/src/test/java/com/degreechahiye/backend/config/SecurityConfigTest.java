package com.degreechahiye.backend.config;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.util.Map;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
    "spring.autoconfigure.exclude=org.springframework.boot.jdbc.autoconfigure.DataSourceAutoConfiguration",
    "app.cors.allowed-origins=http://localhost:4173"
})
class SecurityConfigTest {

    @Autowired
    private WebApplicationContext context;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context)
            .apply(springSecurity())
            .build();
    }

    @Autowired
    private JwtAuthenticationConverter jwtAuthenticationConverter;

    @MockitoBean
    private JwtDecoder jwtDecoder;

    @Test
    void healthEndpointIsPublic() throws Exception {
        mockMvc.perform(get("/api/health"))
            .andExpect(status().isOk());
    }

    @Test
    void leadsEndpointRequiresAuthentication() throws Exception {
        mockMvc.perform(get("/api/leads"))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void rolelessJwtIsForbidden() throws Exception {
        mockMvc.perform(get("/api/leads/me")
                .with(jwt().jwt(j -> j.subject("user-1"))))
            .andExpect(status().isForbidden());
    }

    @Test
    void invalidRoleJwtIsForbidden() throws Exception {
        mockMvc.perform(get("/api/leads/me")
                .with(jwt().jwt(j -> j.subject("user-2")
                    .claim("app_metadata", Map.of("role", "GUEST")))))
            .andExpect(status().isForbidden());
    }

    @Test
    void adminWithoutAal2MfaIsForbidden() throws Exception {
        mockMvc.perform(get("/api/leads/me")
                .with(jwt().jwt(j -> j.subject("admin-1")
                    .claim("app_metadata", Map.of("role", "ADMIN"))
                    .claim("aal", "aal1"))))
            .andExpect(status().isForbidden());
    }

    @Test
    void superAdminWithoutAal2MfaIsForbidden() throws Exception {
        mockMvc.perform(get("/api/leads/me")
                .with(jwt().jwt(j -> j.subject("super-1")
                    .claim("app_metadata", Map.of("role", "SUPER_ADMIN"))
                    .claim("aal", "aal1"))))
            .andExpect(status().isForbidden());
    }

    @Test
    void adminWithAal2MfaIsAuthorized() throws Exception {
        mockMvc.perform(get("/api/leads/me")
                .with(jwt().jwt(j -> j.subject("admin-1")
                    .claim("app_metadata", Map.of("role", "ADMIN"))
                    .claim("aal", "aal2"))
                    .authorities(j -> jwtAuthenticationConverter.convert(j).getAuthorities())))
            .andExpect(status().isOk());
    }

    @Test
    void counsellorIsAuthorized() throws Exception {
        mockMvc.perform(get("/api/leads/me")
                .with(jwt().jwt(j -> j.subject("counsellor-1")
                    .claim("app_metadata", Map.of("role", "COUNSELLOR")))
                    .authorities(j -> jwtAuthenticationConverter.convert(j).getAuthorities())))
            .andExpect(status().isOk());
    }

    @Test
    void editorIsForbiddenOnLeadsEndpoint() throws Exception {
        mockMvc.perform(get("/api/leads/me")
                .with(jwt().jwt(j -> j.subject("editor-1")
                    .claim("app_metadata", Map.of("role", "EDITOR")))))
            .andExpect(status().isForbidden());
    }
}
