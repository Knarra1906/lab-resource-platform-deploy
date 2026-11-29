package com.labresource.platform.billing.controller;

import com.labresource.platform.billing.model.DepartmentAllocationResponse;
import com.labresource.platform.billing.model.EquipmentCostDTO;
import com.labresource.platform.billing.model.FinancialSummaryDTO;
import com.labresource.platform.billing.service.BillingAnalyticsService;
import com.labresource.platform.common.security.ResourceAccessPolicy;
import com.labresource.platform.institution.entity.Institution;
import com.labresource.platform.institution.repository.InstitutionRepository;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/billing")
public class BillingAnalyticsController {

    private final BillingAnalyticsService analyticsService;
    private final ResourceAccessPolicy resourceAccess;
    private final InstitutionRepository institutionRepository;

    public BillingAnalyticsController(
            BillingAnalyticsService analyticsService,
            ResourceAccessPolicy resourceAccess,
            InstitutionRepository institutionRepository) {
        this.analyticsService = analyticsService;
        this.resourceAccess = resourceAccess;
        this.institutionRepository = institutionRepository;
    }

    private Long resolveInstitutionId(Long requestedInstitutionId, Authentication authentication) {
        if (resourceAccess.isSystemAdmin(authentication)) {
            if (requestedInstitutionId != null) {
                return requestedInstitutionId;
            }
            return institutionRepository.findByStatus("APPROVED").stream()
                    .findFirst()
                    .map(Institution::getId)
                    .orElseGet(() -> institutionRepository.findAll().stream().findFirst().map(Institution::getId).orElse(null));
        }
        return resourceAccess.scopedInstitutionId(requestedInstitutionId, authentication);
    }

    @GetMapping("/costs/equipment")
    @PreAuthorize("@resourceAccess.hasAnyRole(authentication, 'INSTITUTION_ADMIN', 'LAB_MANAGER', 'SYSTEM_ADMIN')")
    public ResponseEntity<List<EquipmentCostDTO>> getEquipmentCosts(
            @RequestParam(required = false) Long institutionId,
            @RequestParam(required = false) Long departmentId,
            @RequestParam(value = "startDate", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(value = "from", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(value = "endDate", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(value = "to", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            Authentication authentication) {

        Long scopedInstId = resolveInstitutionId(institutionId, authentication);
        LocalDate effectiveStart = startDate != null ? startDate : from;
        LocalDate effectiveEnd = endDate != null ? endDate : to;
        return ResponseEntity.ok(analyticsService.getEquipmentCosts(scopedInstId, departmentId, effectiveStart, effectiveEnd));
    }

    @GetMapping("/allocations/department")
    @PreAuthorize("@resourceAccess.hasAnyRole(authentication, 'INSTITUTION_ADMIN', 'LAB_MANAGER', 'DEPARTMENT_HEAD', 'SYSTEM_ADMIN')")
    public ResponseEntity<DepartmentAllocationResponse> getDepartmentAllocations(
            @RequestParam(required = false) Long institutionId,
            @RequestParam(value = "startDate", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(value = "from", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(value = "endDate", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(value = "to", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            Authentication authentication) {

        Long scopedInstId = resolveInstitutionId(institutionId, authentication);
        LocalDate effectiveStart = startDate != null ? startDate : from;
        LocalDate effectiveEnd = endDate != null ? endDate : to;
        return ResponseEntity.ok(analyticsService.getDepartmentAllocations(scopedInstId, effectiveStart, effectiveEnd));
    }

    @GetMapping("/summary")
    @PreAuthorize("@resourceAccess.hasAnyRole(authentication, 'INSTITUTION_ADMIN', 'LAB_MANAGER', 'SYSTEM_ADMIN')")
    public ResponseEntity<FinancialSummaryDTO> getFinancialSummary(
            @RequestParam(required = false) Long institutionId,
            @RequestParam(value = "startDate", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(value = "from", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(value = "endDate", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(value = "to", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            Authentication authentication) {

        Long scopedInstId = resolveInstitutionId(institutionId, authentication);
        LocalDate effectiveStart = startDate != null ? startDate : from;
        LocalDate effectiveEnd = endDate != null ? endDate : to;
        return ResponseEntity.ok(analyticsService.getFinancialSummary(scopedInstId, effectiveStart, effectiveEnd));
    }
}
