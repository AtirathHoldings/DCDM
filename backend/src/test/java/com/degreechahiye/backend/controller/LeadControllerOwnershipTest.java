package com.degreechahiye.backend.controller;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

@SpringBootTest
class LeadControllerOwnershipTest {

    @Autowired
    private WebApplicationContext context;

    private MockMvc mockMvc;

    @Autowired
    private LeadController leadController;

    @MockitoBean
    private JwtDecoder jwtDecoder;

    private long ownLeadId;
    private long otherLeadId;
    private long unassignedLeadId;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        ownLeadId = leadController.seedLeadForTest("Own Lead", "9876543210", "counsellor-1").id();
        otherLeadId = leadController.seedLeadForTest("Other Lead", "9876543211", "counsellor-2").id();
        unassignedLeadId = leadController.seedLeadForTest("Unassigned Lead", "9876543212", null).id();
    }

    @Test
    void unauthenticatedGetLeadsIsRejected() throws Exception {
        mockMvc.perform(get("/api/leads/" + ownLeadId))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void counsellorCanReadOwnLead() throws Exception {
        mockMvc.perform(get("/api/leads/" + ownLeadId)
                .with(jwt()
                    .jwt(j -> j.subject("counsellor-1").claim("aal", "aal1").claim("app_metadata", Map.of("role", "Counsellor")))
                    .authorities(new SimpleGrantedAuthority("ROLE_COUNSELLOR"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.id").value(ownLeadId));
    }

    @Test
    void counsellorCannotReadAnotherCounsellorsLead() throws Exception {
        mockMvc.perform(get("/api/leads/" + otherLeadId)
                .with(jwt()
                    .jwt(j -> j.subject("counsellor-1").claim("aal", "aal1").claim("app_metadata", Map.of("role", "Counsellor")))
                    .authorities(new SimpleGrantedAuthority("ROLE_COUNSELLOR"))))
            .andExpect(status().isForbidden());
    }

    @Test
    void counsellorCannotReadUnassignedLead() throws Exception {
        mockMvc.perform(get("/api/leads/" + unassignedLeadId)
                .with(jwt()
                    .jwt(j -> j.subject("counsellor-1").claim("aal", "aal1").claim("app_metadata", Map.of("role", "Counsellor")))
                    .authorities(new SimpleGrantedAuthority("ROLE_COUNSELLOR"))))
            .andExpect(status().isForbidden());
    }

    @Test
    void adminWithAal2CanReadAnyLead() throws Exception {
        mockMvc.perform(get("/api/leads/" + otherLeadId)
                .with(jwt()
                    .jwt(j -> j.subject("admin-1").claim("aal", "aal2").claim("app_metadata", Map.of("role", "Admin")))
                    .authorities(new SimpleGrantedAuthority("ROLE_ADMIN"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.id").value(otherLeadId));
    }

    @Test
    void counsellorListsOnlyAssignedLeads() throws Exception {
        mockMvc.perform(get("/api/leads")
                .with(jwt()
                    .jwt(j -> j.subject("counsellor-1").claim("aal", "aal1").claim("app_metadata", Map.of("role", "Counsellor")))
                    .authorities(new SimpleGrantedAuthority("ROLE_COUNSELLOR"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[?(@.id == " + ownLeadId + ")]").isNotEmpty())
            .andExpect(jsonPath("$[?(@.assignedCounsellorId != 'counsellor-1')]").isEmpty());
    }

    @Test
    void superAdminListsAllLeads() throws Exception {
        mockMvc.perform(get("/api/leads")
                .with(jwt()
                    .jwt(j -> j.subject("super-1").claim("aal", "aal2").claim("app_metadata", Map.of("role", "Super Admin")))
                    .authorities(new SimpleGrantedAuthority("ROLE_SUPER_ADMIN"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(org.hamcrest.Matchers.greaterThanOrEqualTo(3)));
    }

    @Test
    void postLeadIgnoresForgedOwnershipFields() throws Exception {
        String response = mockMvc.perform(post("/api/leads")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"Test\",\"phone\":\"9876543219\",\"assignedCounsellorId\":\"counsellor-2\",\"createdBy\":\"admin-1\"}")
                .with(jwt()
                    .jwt(j -> j.subject("counsellor-1").claim("aal", "aal1").claim("app_metadata", Map.of("role", "Counsellor")))
                    .authorities(new SimpleGrantedAuthority("ROLE_COUNSELLOR"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.createdBy").value("counsellor-1"))
            .andReturn().getResponse().getContentAsString();

        long createdId = Long.parseLong(response.replaceAll(".*\"id\":(\\d+).*", "$1"));
        mockMvc.perform(get("/api/leads/" + createdId)
                .with(jwt()
                    .jwt(j -> j.subject("counsellor-1").claim("aal", "aal1").claim("app_metadata", Map.of("role", "Counsellor")))
                    .authorities(new SimpleGrantedAuthority("ROLE_COUNSELLOR"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.assignedCounsellorId").value("counsellor-1"));
    }

    @Test
    void missingJwtSubjectIsRejectedSafely() throws Exception {
        mockMvc.perform(get("/api/leads/" + ownLeadId)
                .with(jwt()
                    .jwt(j -> j.claim("aal", "aal1").claim("app_metadata", Map.of("role", "Counsellor")))
                    .authorities(new SimpleGrantedAuthority("ROLE_COUNSELLOR"))))
            .andExpect(status().isForbidden());
    }
}
