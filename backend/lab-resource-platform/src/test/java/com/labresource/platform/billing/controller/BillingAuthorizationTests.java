package com.labresource.platform.billing.controller;

import com.labresource.platform.billing.model.BudgetOverviewItem;
import com.labresource.platform.billing.model.ChargesPageResponse;
import com.labresource.platform.billing.model.DepartmentAllocationResponse;
import com.labresource.platform.billing.model.FinancialSummaryDTO;
import com.labresource.platform.billing.model.GenerateInvoiceRequest;
import com.labresource.platform.billing.model.InvoiceDetailDTO;
import com.labresource.platform.billing.service.BillingAnalyticsService;
import com.labresource.platform.billing.service.BudgetService;
import com.labresource.platform.billing.service.InvoiceService;
import com.labresource.platform.billing.service.UsageChargeService;
import com.labresource.platform.common.security.ResourceAccessPolicy;
import com.labresource.platform.institution.entity.Institution;
import com.labresource.platform.institution.repository.InstitutionRepository;
import com.labresource.platform.report.service.PdfExportService;
import com.labresource.platform.user.entity.User;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.junit.jupiter.SpringJUnitConfig;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@SpringJUnitConfig(BillingAuthorizationTests.TestConfig.class)
class BillingAuthorizationTests {

    @Autowired private BillingAnalyticsController analyticsController;
    @Autowired private UsageChargeController chargeController;
    @Autowired private InvoiceController invoiceController;
    @Autowired private BudgetController budgetController;

    @Autowired private BillingAnalyticsService analyticsService;
    @Autowired private UsageChargeService usageChargeService;
    @Autowired private InvoiceService invoiceService;
    @Autowired private BudgetService budgetService;
    @Autowired private ResourceAccessPolicy resourceAccess;
    @Autowired private InstitutionRepository institutionRepository;

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
        reset(analyticsService, usageChargeService, invoiceService, budgetService, resourceAccess, institutionRepository);
    }

    private void stubRolePolicy(String role) {
        when(resourceAccess.hasAnyRole(any(), any(String[].class))).thenAnswer(inv -> {
            Object[] args = inv.getArguments();
            for (int i = 1; i < args.length; i++) {
                if (role.equals(args[i])) {
                    return true;
                }
            }
            return false;
        });
        when(resourceAccess.isSystemAdmin(any())).thenReturn("SYSTEM_ADMIN".equals(role));
    }

    @Test
    @WithMockUser(username = "sysadmin@platform.test", roles = "SYSTEM_ADMIN")
    void systemAdminHasReadAccessAcrossCostsChargesAndInvoicesButCannotMutateInvoices() {
        stubRolePolicy("SYSTEM_ADMIN");
        when(resourceAccess.scopedInstitutionId(any(), any())).thenAnswer(inv -> inv.getArgument(0));
        when(resourceAccess.currentUser(any())).thenReturn(Optional.empty());

        Institution defaultInst = new Institution();
        defaultInst.setId(1L);
        when(institutionRepository.findByStatus("APPROVED")).thenReturn(List.of(defaultInst));

        when(analyticsService.getEquipmentCosts(eq(1L), any(), any(), any())).thenReturn(List.of());
        when(analyticsService.getDepartmentAllocations(eq(1L), any(), any()))
                .thenReturn(DepartmentAllocationResponse.builder().allocations(List.of()).grandTotalCost(BigDecimal.ZERO).build());
        when(analyticsService.getFinancialSummary(eq(1L), any(), any()))
                .thenReturn(FinancialSummaryDTO.builder().build());
        when(usageChargeService.getInstitutionalCharges(any(), any(), any(), any(), any(), any(), any()))
                .thenReturn(ChargesPageResponse.builder().content(List.of()).build());
        when(invoiceService.getIssuedInvoices(any(), any(), any(), any(), any())).thenReturn(Page.empty());
        when(invoiceService.getReceivedInvoices(any(), any(), any(), any(), any(), any())).thenReturn(Page.empty());
        when(invoiceService.getInvoiceDetail(eq(55L), any(), any(), eq(true)))
                .thenReturn(InvoiceDetailDTO.builder().build());
        when(budgetService.getBudgetsOverview(eq(1L), any())).thenReturn(List.of());

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();

        assertEquals(HttpStatus.OK, analyticsController.getEquipmentCosts(1L, null, null, null, null, null, auth).getStatusCode());
        assertEquals(HttpStatus.OK, analyticsController.getDepartmentAllocations(1L, null, null, null, null, auth).getStatusCode());
        assertEquals(HttpStatus.OK, analyticsController.getFinancialSummary(1L, null, null, null, null, auth).getStatusCode());
        assertEquals(HttpStatus.OK, chargeController.getInstitutionalCharges(null, null, null, null, null, null, 0, 20, "createdAt,desc", auth).getStatusCode());
        assertEquals(HttpStatus.OK, invoiceController.getInvoiceSummary(null, null, null, null, null, auth).getStatusCode());
        assertEquals(HttpStatus.OK, invoiceController.getIssuedInvoices(null, null, null, null, 0, 20, "createdAt,desc", auth).getStatusCode());
        assertEquals(HttpStatus.OK, invoiceController.getIssuedInvoices(2L, null, null, null, 0, 20, "createdAt,desc", auth).getStatusCode());
        assertEquals(HttpStatus.OK, invoiceController.getReceivedInvoices(null, null, null, null, null, 0, 20, "createdAt,desc", auth).getStatusCode());
        assertEquals(HttpStatus.OK, invoiceController.getReceivedInvoices(2L, null, null, null, null, 0, 20, "createdAt,desc", auth).getStatusCode());
        assertEquals(HttpStatus.OK, invoiceController.getInvoiceDetail(55L, auth).getStatusCode());
        assertEquals(HttpStatus.OK, budgetController.getBudgets(1L, 2026, auth).getStatusCode());

        assertThrows(AccessDeniedException.class,
                () -> invoiceController.generateInvoices(1L, new GenerateInvoiceRequest(), auth));
        assertThrows(AccessDeniedException.class,
                () -> invoiceController.issueInvoice(55L, auth));
        assertThrows(AccessDeniedException.class,
                () -> invoiceController.markInvoiceAsPaid(55L, auth));
        assertThrows(AccessDeniedException.class,
                () -> invoiceController.cancelInvoice(55L, auth));
    }

    @Test
    @WithMockUser(username = "researcher@mrec.test", roles = "RESEARCHER_STUDENT")
    void researcherCannotAccessInstitutionalCostsChargesInvoicesOrBudgets() {
        stubRolePolicy("RESEARCHER_STUDENT");
        when(resourceAccess.currentUserId(any())).thenReturn(10L);
        when(usageChargeService.getMyCharges(eq(10L), any(), any(), any(), any()))
                .thenReturn(ChargesPageResponse.builder().content(List.of()).build());

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();

        assertEquals(HttpStatus.OK, chargeController.getMyCharges(null, null, null, 0, 20, "createdAt,desc", auth).getStatusCode());
        assertThrows(AccessDeniedException.class, () -> analyticsController.getEquipmentCosts(null, null, null, null, null, null, auth));
        assertThrows(AccessDeniedException.class, () -> analyticsController.getDepartmentAllocations(null, null, null, null, null, auth));
        assertThrows(AccessDeniedException.class, () -> chargeController.getInstitutionalCharges(null, null, null, null, null, null, 0, 20, "createdAt,desc", auth));
        assertThrows(AccessDeniedException.class, () -> invoiceController.getIssuedInvoices(null, null, null, null, 0, 20, "createdAt,desc", auth));
        assertThrows(AccessDeniedException.class, () -> budgetController.getBudgets(null, 2026, auth));
    }

    @Test
    @WithMockUser(username = "hod@mrec.test", roles = "DEPARTMENT_HEAD")
    void departmentHeadCanReadAllocationsBudgetsAndReceivedInvoicesOnly() {
        stubRolePolicy("DEPARTMENT_HEAD");
        when(resourceAccess.scopedInstitutionId(any(), any())).thenReturn(1L);
        User hod = new User();
        hod.setId(5L);
        hod.setInstitutionId(1L);
        hod.setDepartmentId(3L);
        when(resourceAccess.currentUser(any())).thenReturn(Optional.of(hod));
        when(analyticsService.getDepartmentAllocationsForDepartment(eq(1L), eq(3L), any(), any()))
                .thenReturn(DepartmentAllocationResponse.builder().allocations(List.of()).grandTotalCost(BigDecimal.ZERO).build());
        when(budgetService.getDepartmentBudget(eq(3L), any()))
                .thenReturn(BudgetOverviewItem.builder().departmentId(3L).departmentName("ECE").build());
        when(invoiceService.getReceivedInvoices(eq(1L), eq(3L), any(), any(), any(), any())).thenReturn(Page.empty());
        when(invoiceService.getInvoiceDetail(eq(77L), eq(null), eq(3L), eq(false)))
                .thenReturn(InvoiceDetailDTO.builder().build());

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();

        assertEquals(HttpStatus.OK, analyticsController.getDepartmentAllocations(null, null, null, null, null, auth).getStatusCode());
        assertEquals(HttpStatus.OK, budgetController.getBudgets(null, 2026, auth).getStatusCode());
        assertEquals(HttpStatus.OK, invoiceController.getReceivedInvoices(null, null, null, null, null, 0, 20, "createdAt,desc", auth).getStatusCode());
        assertEquals(HttpStatus.OK, invoiceController.getInvoiceDetail(77L, auth).getStatusCode());

        verify(analyticsService).getDepartmentAllocationsForDepartment(eq(1L), eq(3L), any(), any());
        verify(budgetService).getDepartmentBudget(eq(3L), eq(2026));
        verify(budgetService, never()).getBudgetsOverview(any(), any());
        verify(invoiceService).getInvoiceDetail(eq(77L), eq(null), eq(3L), eq(false));

        assertThrows(AccessDeniedException.class, () -> analyticsController.getEquipmentCosts(null, null, null, null, null, null, auth));
        assertThrows(AccessDeniedException.class, () -> chargeController.getInstitutionalCharges(null, null, null, null, null, null, 0, 20, "createdAt,desc", auth));
        assertThrows(AccessDeniedException.class, () -> invoiceController.getIssuedInvoices(null, null, null, null, 0, 20, "createdAt,desc", auth));
        assertThrows(AccessDeniedException.class, () -> budgetController.createBudget(null, null, auth));
    }

    @Test
    @WithMockUser(username = "instadmin@mrec.test", roles = "INSTITUTION_ADMIN")
    void institutionAdminHasFullInstitutionBillingAndInvoiceLifecycleAccess() {
        stubRolePolicy("INSTITUTION_ADMIN");
        when(resourceAccess.scopedInstitutionId(any(), any())).thenReturn(1L);
        User admin = new User();
        admin.setId(2L);
        admin.setInstitutionId(1L);
        when(resourceAccess.currentUser(any())).thenReturn(Optional.of(admin));

        when(analyticsService.getEquipmentCosts(eq(1L), any(), any(), any())).thenReturn(List.of());
        when(analyticsService.getDepartmentAllocations(eq(1L), any(), any()))
                .thenReturn(DepartmentAllocationResponse.builder().allocations(List.of()).grandTotalCost(BigDecimal.ZERO).build());
        when(usageChargeService.getInstitutionalCharges(eq(1L), any(), any(), any(), any(), any(), any()))
                .thenReturn(ChargesPageResponse.builder().content(List.of()).build());
        when(budgetService.getBudgetsOverview(eq(1L), eq(2026))).thenReturn(List.of());
        when(invoiceService.generateInvoices(eq(1L), any())).thenReturn(List.of());

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();

        assertEquals(HttpStatus.OK, analyticsController.getEquipmentCosts(99L, null, null, null, null, null, auth).getStatusCode());
        assertEquals(HttpStatus.OK, analyticsController.getDepartmentAllocations(99L, null, null, null, null, auth).getStatusCode());
        assertEquals(HttpStatus.OK, chargeController.getInstitutionalCharges(99L, null, null, null, null, null, 0, 20, "createdAt,desc", auth).getStatusCode());
        assertEquals(HttpStatus.OK, budgetController.getBudgets(99L, 2026, auth).getStatusCode());
        assertEquals(HttpStatus.CREATED, invoiceController.generateInvoices(99L, new GenerateInvoiceRequest(), auth).getStatusCode());

        verify(analyticsService).getEquipmentCosts(eq(1L), any(), any(), any());
    }

    @Test
    @WithMockUser(username = "manager@mrec.test", roles = "LAB_MANAGER")
    void labManagerCanViewEquipmentCostsAndChargesButCannotMutateInvoicesOrBudgets() {
        stubRolePolicy("LAB_MANAGER");
        when(resourceAccess.scopedInstitutionId(any(), any())).thenReturn(1L);
        when(analyticsService.getEquipmentCosts(eq(1L), any(), any(), any())).thenReturn(List.of());
        when(analyticsService.getDepartmentAllocations(eq(1L), any(), any()))
                .thenReturn(DepartmentAllocationResponse.builder().allocations(List.of()).grandTotalCost(BigDecimal.ZERO).build());
        when(usageChargeService.getInstitutionalCharges(eq(1L), any(), any(), any(), any(), any(), any()))
                .thenReturn(ChargesPageResponse.builder().content(List.of()).build());

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();

        assertEquals(HttpStatus.OK, analyticsController.getEquipmentCosts(null, null, null, null, null, null, auth).getStatusCode());
        assertEquals(HttpStatus.OK, analyticsController.getDepartmentAllocations(null, null, null, null, null, auth).getStatusCode());
        assertEquals(HttpStatus.OK, chargeController.getInstitutionalCharges(null, null, null, null, null, null, 0, 20, "createdAt,desc", auth).getStatusCode());

        assertThrows(AccessDeniedException.class, () -> invoiceController.generateInvoices(null, new GenerateInvoiceRequest(), auth));
        assertThrows(AccessDeniedException.class, () -> budgetController.createBudget(null, null, auth));
    }

    @Configuration
    @EnableMethodSecurity
    static class TestConfig {
        @Bean BillingAnalyticsService analyticsService() { return mock(BillingAnalyticsService.class); }
        @Bean UsageChargeService usageChargeService() { return mock(UsageChargeService.class); }
        @Bean InvoiceService invoiceService() { return mock(InvoiceService.class); }
        @Bean BudgetService budgetService() { return mock(BudgetService.class); }
        @Bean PdfExportService pdfExportService() { return mock(PdfExportService.class); }
        @Bean ResourceAccessPolicy resourceAccess() { return mock(ResourceAccessPolicy.class); }
        @Bean InstitutionRepository institutionRepository() { return mock(InstitutionRepository.class); }

        @Bean BillingAnalyticsController analyticsController(
                BillingAnalyticsService analyticsService,
                ResourceAccessPolicy resourceAccess,
                InstitutionRepository institutionRepository) {
            return new BillingAnalyticsController(analyticsService, resourceAccess, institutionRepository);
        }

        @Bean UsageChargeController usageChargeController(
                UsageChargeService usageChargeService,
                ResourceAccessPolicy resourceAccess) {
            return new UsageChargeController(usageChargeService, resourceAccess);
        }

        @Bean InvoiceController invoiceController(
                InvoiceService invoiceService,
                ResourceAccessPolicy resourceAccess,
                PdfExportService pdfExportService,
                BillingAnalyticsService analyticsService,
                InstitutionRepository institutionRepository) {
            InvoiceController controller = new InvoiceController(invoiceService, resourceAccess, pdfExportService);
            ReflectionTestUtils.setField(controller, "billingAnalyticsService", analyticsService);
            ReflectionTestUtils.setField(controller, "institutionRepository", institutionRepository);
            return controller;
        }

        @Bean BudgetController budgetController(
                BudgetService budgetService,
                ResourceAccessPolicy resourceAccess,
                InstitutionRepository institutionRepository) {
            return new BudgetController(budgetService, resourceAccess, institutionRepository);
        }
    }
}
