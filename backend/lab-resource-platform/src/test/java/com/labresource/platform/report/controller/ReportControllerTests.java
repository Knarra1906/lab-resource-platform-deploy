package com.labresource.platform.report.controller;

import com.labresource.platform.common.security.ResourceAccessPolicy;
import com.labresource.platform.institution.entity.Institution;
import com.labresource.platform.institution.repository.InstitutionRepository;
import com.labresource.platform.report.model.ReportResult;
import com.labresource.platform.report.service.ReportService;
import com.labresource.platform.user.entity.User;
import com.labresource.platform.user.service.UserService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.junit.jupiter.SpringJUnitConfig;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@SpringJUnitConfig(ReportControllerTests.TestConfig.class)
class ReportControllerTests {

    @Autowired private ReportController reportController;
    @Autowired private ReportService reportService;
    @Autowired private ResourceAccessPolicy resourceAccess;
    @Autowired private UserService userService;
    @Autowired private InstitutionRepository institutionRepository;

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
        reset(reportService, resourceAccess, userService, institutionRepository);
    }

    @Test
    @WithMockUser(username = "bunty@1234.com", roles = "SYSTEM_ADMIN")
    void systemAdminWithoutInstitutionIdDefaultsToFirstApprovedInstitution() {
        User sysAdmin = new User();
        sysAdmin.setId(2L);
        sysAdmin.setInstitutionId(null);

        Institution mrec = new Institution();
        mrec.setId(1L);
        mrec.setName("Malla Reddy Engineering College");

        ReportResult emptyResult = new ReportResult(
                "UTILIZATION", "Equipment Utilization Report", LocalDateTime.now(),
                Map.of(), List.of(), List.of(), Map.of(), List.of()
        );

        when(resourceAccess.currentUser(any())).thenReturn(Optional.of(sysAdmin));
        when(resourceAccess.isSystemAdmin(any())).thenReturn(true);
        when(userService.getRoleNames(2L)).thenReturn(List.of("SYSTEM_ADMIN"));
        when(institutionRepository.findByStatus("APPROVED")).thenReturn(List.of(mrec));
        when(reportService.generateReportPreview(eq("UTILIZATION"), eq(List.of("SYSTEM_ADMIN")), eq(1L), any(), any(), any(), any()))
                .thenReturn(emptyResult);

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        assertEquals(HttpStatus.OK, reportController.getReportPreview("UTILIZATION", null, null, null, null, null, auth).getStatusCode());
        verify(reportService).generateReportPreview(eq("UTILIZATION"), eq(List.of("SYSTEM_ADMIN")), eq(1L), any(), any(), any(), any());
    }

    @Test
    @WithMockUser(username = "hod@mrec.test", roles = "DEPARTMENT_HEAD")
    void departmentHeadIsStrictlyScopedToOwnDepartmentAndInstitution() {
        User hod = new User();
        hod.setId(5L);
        hod.setInstitutionId(1L);
        hod.setDepartmentId(3L);

        ReportResult deptResult = new ReportResult(
                "DEPARTMENT_USAGE", "Department Usage & Cost Report", LocalDateTime.now(),
                Map.of(), List.of(), List.of(), Map.of(), List.of()
        );

        when(resourceAccess.currentUser(any())).thenReturn(Optional.of(hod));
        when(resourceAccess.isSystemAdmin(any())).thenReturn(false);
        when(userService.getRoleNames(5L)).thenReturn(List.of("DEPARTMENT_HEAD"));
        when(reportService.generateReportPreview(eq("DEPARTMENT_USAGE"), eq(List.of("DEPARTMENT_HEAD")), eq(1L), eq(3L), any(), any(), any()))
                .thenReturn(deptResult);

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        assertEquals(HttpStatus.OK, reportController.getReportPreview("DEPARTMENT_USAGE", null, 99L, null, null, null, auth).getStatusCode());
        verify(reportService).generateReportPreview(eq("DEPARTMENT_USAGE"), eq(List.of("DEPARTMENT_HEAD")), eq(1L), eq(3L), any(), any(), any());

        ResponseStatusException foreignDenied = assertThrows(ResponseStatusException.class,
                () -> reportController.getReportPreview("DEPARTMENT_USAGE", 2L, 3L, null, null, null, auth));
        assertEquals(HttpStatus.FORBIDDEN, foreignDenied.getStatusCode());
    }

    @Test
    @WithMockUser(username = "unassigned.hod@mrec.test", roles = "DEPARTMENT_HEAD")
    void departmentHeadWithoutDepartmentUsesSentinelInsteadOfNullInstitutionLeak() {
        User unassignedHod = new User();
        unassignedHod.setId(9L);
        unassignedHod.setInstitutionId(1L);
        unassignedHod.setDepartmentId(null);

        ReportResult emptyResult = new ReportResult(
                "DEPARTMENT_USAGE", "Department Usage & Cost Report", LocalDateTime.now(),
                Map.of(), List.of(), List.of(), Map.of(), List.of()
        );

        when(resourceAccess.currentUser(any())).thenReturn(Optional.of(unassignedHod));
        when(resourceAccess.isSystemAdmin(any())).thenReturn(false);
        when(userService.getRoleNames(9L)).thenReturn(List.of("DEPARTMENT_HEAD"));
        when(reportService.generateReportPreview(eq("DEPARTMENT_USAGE"), eq(List.of("DEPARTMENT_HEAD")), eq(1L), eq(-1L), any(), any(), any()))
                .thenReturn(emptyResult);

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        assertEquals(HttpStatus.OK, reportController.getReportPreview("DEPARTMENT_USAGE", null, null, null, null, null, auth).getStatusCode());
        verify(reportService).generateReportPreview(eq("DEPARTMENT_USAGE"), eq(List.of("DEPARTMENT_HEAD")), eq(1L), eq(-1L), any(), any(), any());
    }

    @Configuration
    @EnableMethodSecurity
    static class TestConfig {
        @Bean ReportService reportService() { return mock(ReportService.class); }
        @Bean ResourceAccessPolicy resourceAccess() { return mock(ResourceAccessPolicy.class); }
        @Bean UserService userService() { return mock(UserService.class); }
        @Bean InstitutionRepository institutionRepository() { return mock(InstitutionRepository.class); }

        @Bean ReportController reportController(
                ReportService reportService,
                ResourceAccessPolicy resourceAccess,
                UserService userService,
                InstitutionRepository institutionRepository) {
            ReportController controller = new ReportController(reportService, resourceAccess, userService);
            ReflectionTestUtils.setField(controller, "institutionRepository", institutionRepository);
            return controller;
        }
    }
}
