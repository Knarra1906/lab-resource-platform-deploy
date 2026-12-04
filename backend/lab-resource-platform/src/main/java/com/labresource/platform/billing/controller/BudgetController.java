package com.labresource.platform.billing.controller;

import com.labresource.platform.billing.entity.DepartmentBudget;
import com.labresource.platform.billing.model.BudgetOverviewItem;
import com.labresource.platform.billing.model.CreateBudgetRequest;
import com.labresource.platform.billing.service.BudgetService;
import com.labresource.platform.common.security.ResourceAccessPolicy;
import com.labresource.platform.institution.entity.Department;
import com.labresource.platform.institution.entity.Institution;
import com.labresource.platform.institution.repository.DepartmentRepository;
import com.labresource.platform.institution.repository.InstitutionRepository;
import com.labresource.platform.user.entity.User;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/billing/budgets")
public class BudgetController {

    private final BudgetService budgetService;
    private final ResourceAccessPolicy resourceAccess;
    private final InstitutionRepository institutionRepository;

    @Autowired(required = false)
    private DepartmentRepository departmentRepository;

    @Autowired
    public BudgetController(
            BudgetService budgetService,
            ResourceAccessPolicy resourceAccess,
            InstitutionRepository institutionRepository) {
        this.budgetService = budgetService;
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

    @GetMapping
    @PreAuthorize("@resourceAccess.hasAnyRole(authentication, 'INSTITUTION_ADMIN', 'LAB_MANAGER', 'DEPARTMENT_HEAD', 'SYSTEM_ADMIN')")
    public ResponseEntity<List<BudgetOverviewItem>> getBudgets(
            @RequestParam(required = false) Long institutionId,
            @RequestParam(required = false) Integer fiscalYear,
            Authentication authentication) {

        boolean isPureDeptHead = resourceAccess.hasAnyRole(authentication, "DEPARTMENT_HEAD")
                && !resourceAccess.hasAnyRole(authentication, "INSTITUTION_ADMIN", "LAB_MANAGER", "SYSTEM_ADMIN");
        if (isPureDeptHead) {
            User user = resourceAccess.currentUser(authentication).orElse(null);
            if (user == null || user.getDepartmentId() == null) {
                return ResponseEntity.ok(List.of());
            }
            return ResponseEntity.ok(List.of(budgetService.getDepartmentBudget(user.getDepartmentId(), fiscalYear)));
        }

        Long scopedInstId = resolveInstitutionId(institutionId, authentication);
        return ResponseEntity.ok(budgetService.getBudgetsOverview(scopedInstId, fiscalYear));
    }

    @GetMapping("/department/{departmentId}")
    @PreAuthorize("@resourceAccess.hasAnyRole(authentication, 'INSTITUTION_ADMIN', 'LAB_MANAGER', 'DEPARTMENT_HEAD', 'SYSTEM_ADMIN')")
    public ResponseEntity<BudgetOverviewItem> getDepartmentBudget(
            @PathVariable Long departmentId,
            @RequestParam(required = false) Integer fiscalYear,
            Authentication authentication) {

        User user = resourceAccess.currentUser(authentication).orElse(null);
        boolean isPureDeptHead = resourceAccess.hasAnyRole(authentication, "DEPARTMENT_HEAD")
                && !resourceAccess.hasAnyRole(authentication, "INSTITUTION_ADMIN", "LAB_MANAGER", "SYSTEM_ADMIN");
        if (isPureDeptHead) {
            if (user == null || user.getDepartmentId() == null || !user.getDepartmentId().equals(departmentId)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Department heads can only view their own department budget.");
            }
        } else if (!resourceAccess.isSystemAdmin(authentication) && departmentRepository != null) {
            Department dept = departmentRepository.findById(departmentId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Department not found."));
            if (user == null || user.getInstitutionId() == null || !user.getInstitutionId().equals(dept.getInstitutionId())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Department does not belong to your institution.");
            }
        }
        return ResponseEntity.ok(budgetService.getDepartmentBudget(departmentId, fiscalYear));
    }

    @PostMapping
    @PreAuthorize("@resourceAccess.hasAnyRole(authentication, 'INSTITUTION_ADMIN', 'SYSTEM_ADMIN')")
    public ResponseEntity<DepartmentBudget> createBudget(
            @RequestParam(required = false) Long institutionId,
            @RequestBody CreateBudgetRequest request,
            Authentication authentication) {

        Long scopedInstId = resolveInstitutionId(institutionId, authentication);
        DepartmentBudget created = budgetService.createBudget(scopedInstId, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/{id}")
    @PreAuthorize("@resourceAccess.hasAnyRole(authentication, 'INSTITUTION_ADMIN', 'SYSTEM_ADMIN')")
    public ResponseEntity<DepartmentBudget> updateBudget(
            @PathVariable Long id,
            @RequestParam(required = false) Long institutionId,
            @RequestBody Map<String, BigDecimal> body,
            Authentication authentication) {

        Long scopedInstId = resolveInstitutionId(institutionId, authentication);
        BigDecimal amount = body.get("allocatedAmount");
        if (amount == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "allocatedAmount is required in body.");
        }
        return ResponseEntity.ok(budgetService.updateBudget(id, amount, scopedInstId));
    }
}
