package com.degreechahiye.backend.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.degreechahiye.backend.controller.LeadController.LeadRecord;
import com.degreechahiye.backend.security.AccountSecurityService.SecurityState;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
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
class LeadControllerOwnershipTest {

    @Autowired
    private WebApplicationContext context;
    @Autowired
    private JwtAuthenticationConverter jwtAuthenticationConverter;
    @MockitoBean
    private JwtDecoder jwtDecoder;
    @MockitoBean
    private JdbcTemplate jdbcTemplate;

    private MockMvc mockMvc;

    private static final LeadRecord OWN_LEAD = new LeadRecord(101L, "Own Lead", "9876543210", "11", "supabase");
    private static final LeadRecord OTHER_LEAD = new LeadRecord(102L, "Other Lead", "9876543211", "22", "supabase");
    private static final LeadRecord UNASSIGNED_LEAD = new LeadRecord(103L, "Unassigned Lead", "9876543212", null, "supabase");

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context)
            .apply(springSecurity())
            .build();
    }

    @SuppressWarnings("unchecked")
    private void stubActiveUser(String role) {
        when(jdbcTemplate.query(contains("public.get_user_security_state"), any(RowMapper.class), any(), any()))
            .thenReturn(List.of(new SecurityState(true, role, Instant.now().minusSeconds(60), null, null)));
    }

    private void stubCounsellorLookup(String email, List<Long> ids) {
        when(jdbcTemplate.queryForList(contains("FROM public.counsellors"), eq(Long.class), eq(email)))
            .thenReturn(ids);
    }

    @SuppressWarnings("unchecked")
    private void stubLeadById(long id, List<LeadRecord> rows) {
        when(jdbcTemplate.query(contains("FROM public.crm_leads WHERE id = ?"), any(RowMapper.class), eq(id)))
            .thenReturn(rows);
    }

    @Test
    void unauthenticatedGetLeadIsRejected() throws Exception {
        mockMvc.perform(get("/api/leads/101"))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void counsellorCanReadOwnLeadWithAal2() throws Exception {
        stubActiveUser("Counsellor");
        stubCounsellorLookup("c1@degreechahiye.com", List.of(11L));
        stubLeadById(101L, List.of(OWN_LEAD));

        mockMvc.perform(get("/api/leads/101")
                .with(jwt().jwt(j -> j.subject("c1-uid")
                    .issuedAt(Instant.now())
                    .claim("email", "c1@degreechahiye.com")
                    .claim("aal", "aal2")
                    .claim("app_metadata", Map.of("role", "Counsellor")))
                    .authorities(j -> jwtAuthenticationConverter.convert(j).getAuthorities())))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.id").value(101));
    }

    @Test
    void counsellorCannotReadAnotherCounsellorsLead() throws Exception {
        stubActiveUser("Counsellor");
        stubCounsellorLookup("c1@degreechahiye.com", List.of(11L));
        stubLeadById(102L, List.of(OTHER_LEAD));

        mockMvc.perform(get("/api/leads/102")
                .with(jwt().jwt(j -> j.subject("c1-uid")
                    .issuedAt(Instant.now())
                    .claim("email", "c1@degreechahiye.com")
                    .claim("aal", "aal2")
                    .claim("app_metadata", Map.of("role", "Counsellor")))
                    .authorities(j -> jwtAuthenticationConverter.convert(j).getAuthorities())))
            .andExpect(status().isForbidden());
    }

    @Test
    void counsellorCannotReadUnassignedLead() throws Exception {
        stubActiveUser("Counsellor");
        stubCounsellorLookup("c1@degreechahiye.com", List.of(11L));
        stubLeadById(103L, List.of(UNASSIGNED_LEAD));

        mockMvc.perform(get("/api/leads/103")
                .with(jwt().jwt(j -> j.subject("c1-uid")
                    .issuedAt(Instant.now())
                    .claim("email", "c1@degreechahiye.com")
                    .claim("aal", "aal2")
                    .claim("app_metadata", Map.of("role", "Counsellor")))
                    .authorities(j -> jwtAuthenticationConverter.convert(j).getAuthorities())))
            .andExpect(status().isForbidden());
    }

    @Test
    @SuppressWarnings("unchecked")
    void counsellorListsOnlyAssignedLeadsViaJdbcFilter() throws Exception {
        stubActiveUser("Counsellor");
        stubCounsellorLookup("c1@degreechahiye.com", List.of(11L));
        when(jdbcTemplate.query(contains("WHERE counsellor_id = ?"), any(RowMapper.class), eq(11L)))
            .thenReturn(List.of(OWN_LEAD));

        mockMvc.perform(get("/api/leads")
                .with(jwt().jwt(j -> j.subject("c1-uid")
                    .issuedAt(Instant.now())
                    .claim("email", "c1@degreechahiye.com")
                    .claim("aal", "aal2")
                    .claim("app_metadata", Map.of("role", "Counsellor")))
                    .authorities(j -> jwtAuthenticationConverter.convert(j).getAuthorities())))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[0].id").value(101))
            .andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void inactiveCounsellorCannotListLeads() throws Exception {
        stubActiveUser("Counsellor");
        stubCounsellorLookup("inactive@degreechahiye.com", List.of());

        mockMvc.perform(get("/api/leads")
                .with(jwt().jwt(j -> j.subject("c-inactive")
                    .issuedAt(Instant.now())
                    .claim("email", "inactive@degreechahiye.com")
                    .claim("aal", "aal2")
                    .claim("app_metadata", Map.of("role", "Counsellor")))
                    .authorities(j -> jwtAuthenticationConverter.convert(j).getAuthorities())))
            .andExpect(status().isForbidden());
    }

    @Test
    void counsellorCannotPatchAnotherCounsellorsLead() throws Exception {
        stubActiveUser("Counsellor");
        stubCounsellorLookup("c1@degreechahiye.com", List.of(11L));
        stubLeadById(102L, List.of(OTHER_LEAD));

        mockMvc.perform(patch("/api/leads/102")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"currentStatus\":\"Contacted\"}")
                .with(jwt().jwt(j -> j.subject("c1-uid")
                    .issuedAt(Instant.now())
                    .claim("email", "c1@degreechahiye.com")
                    .claim("aal", "aal2")
                    .claim("app_metadata", Map.of("role", "Counsellor")))
                    .authorities(j -> jwtAuthenticationConverter.convert(j).getAuthorities())))
            .andExpect(status().isForbidden());
    }

    @Test
    void counsellorCanPatchOwnLead() throws Exception {
        stubActiveUser("Counsellor");
        stubCounsellorLookup("c1@degreechahiye.com", List.of(11L));
        stubLeadById(101L, List.of(OWN_LEAD));
        when(jdbcTemplate.update(contains("UPDATE public.crm_leads"), any(), any(), any(), any(), any(), eq(101L)))
            .thenReturn(1);

        mockMvc.perform(patch("/api/leads/101")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"currentStatus\":\"Contacted\"}")
                .with(jwt().jwt(j -> j.subject("c1-uid")
                    .issuedAt(Instant.now())
                    .claim("email", "c1@degreechahiye.com")
                    .claim("aal", "aal2")
                    .claim("app_metadata", Map.of("role", "Counsellor")))
                    .authorities(j -> jwtAuthenticationConverter.convert(j).getAuthorities())))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.ok").value(true));
        verify(jdbcTemplate).update(contains("UPDATE public.crm_leads"), eq("Contacted"), any(), any(), any(), any(), eq(101L));
    }

    @Test
    void adminWithAal2CanReadAnyLead() throws Exception {
        stubActiveUser("Admin");
        stubLeadById(102L, List.of(OTHER_LEAD));

        mockMvc.perform(get("/api/leads/102")
                .with(jwt().jwt(j -> j.subject("admin-1")
                    .issuedAt(Instant.now())
                    .claim("aal", "aal2")
                    .claim("app_metadata", Map.of("role", "Admin")))
                    .authorities(j -> jwtAuthenticationConverter.convert(j).getAuthorities())))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.id").value(102));
    }

    @Test
    @SuppressWarnings("unchecked")
    void superAdminListsAllLeads() throws Exception {
        stubActiveUser("Super Admin");
        when(jdbcTemplate.query(contains("ORDER BY created_at DESC LIMIT 500"), any(RowMapper.class)))
            .thenReturn(List.of(OWN_LEAD, OTHER_LEAD, UNASSIGNED_LEAD));

        mockMvc.perform(get("/api/leads")
                .with(jwt().jwt(j -> j.subject("super-1")
                    .issuedAt(Instant.now())
                    .claim("aal", "aal2")
                    .claim("app_metadata", Map.of("role", "Super Admin")))
                    .authorities(j -> jwtAuthenticationConverter.convert(j).getAuthorities())))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(3));
    }

    @Test
    void postLeadIgnoresForgedOwnershipFields() throws Exception {
        stubActiveUser("Counsellor");
        stubCounsellorLookup("c1@degreechahiye.com", List.of(11L));
        when(jdbcTemplate.queryForObject(
                contains("INSERT INTO public.crm_leads"),
                eq(Long.class),
                any(), any(), any(), any(), any(), any(), eq(11L)))
            .thenReturn(205L);

        mockMvc.perform(post("/api/leads")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"=HYPERLINK(\\\"http://evil\\\")\",\"phone\":\"9876543219\",\"assignedCounsellorId\":\"counsellor-2\",\"createdBy\":\"admin-1\"}")
                .with(jwt().jwt(j -> j.subject("c1-uid")
                    .issuedAt(Instant.now())
                    .claim("email", "c1@degreechahiye.com")
                    .claim("aal", "aal2")
                    .claim("app_metadata", Map.of("role", "Counsellor")))
                    .authorities(j -> jwtAuthenticationConverter.convert(j).getAuthorities())))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.id").value(205))
            .andExpect(jsonPath("$.createdBy").value("c1-uid"))
            .andExpect(jsonPath("$.assignedCounsellorId").value("11"))
            .andExpect(jsonPath("$.name").value("'=HYPERLINK(\"http://evil\")"));
    }

    @Test
    void missingJwtSubjectIsRejected() throws Exception {
        stubActiveUser("Counsellor");
        stubLeadById(101L, List.of(OWN_LEAD));

        mockMvc.perform(get("/api/leads/101")
                .with(jwt().jwt(j -> j.subject("")
                    .issuedAt(Instant.now())
                    .claim("aal", "aal2")
                    .claim("app_metadata", Map.of("role", "Counsellor")))
                    .authorities(j -> jwtAuthenticationConverter.convert(j).getAuthorities())))
            .andExpect(status().isForbidden());
    }
}
