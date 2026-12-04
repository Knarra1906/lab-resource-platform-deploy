package com.labresource.platform.analytics.controller;

import com.labresource.platform.analytics.dto.*;
import com.labresource.platform.analytics.service.DailyUtilizationSnapshotService;
import com.labresource.platform.analytics.service.UtilizationAnalyticsService;
import com.labresource.platform.common.security.ResourceAccessPolicy;
import com.labresource.platform.institution.entity.Department;
import com.labresource.platform.institution.repository.DepartmentRepository;
import com.labresource.platform.user.entity.User;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Objects;

@RestController
@RequestMapping({"/api/analytics", "/api/utilization/analytics"})
public class AnalyticsController {

    private final UtilizationAnalyticsService analyticsService;
    private final ResourceAccessPolicy resourceAccess;

    @Autowired(required = false)
    private DailyUtilizationSnapshotService snapshotService;

    @Autowired(required = false)
    private DepartmentRepository departmentRepository;

    public AnalyticsController(
            UtilizationAnalyticsService analyticsService,
            ResourceAccessPolicy resourceAccess) {
        this.analyticsService = analyticsService;
        this.resourceAccess = resourceAccess;
    }

    public void setSnapshotService(DailyUtilizationSnapshotService snapshotService) {
        this.snapshotService = snapshotService;
    }

    @GetMapping("/utilization/equipment")
    @PreAuthorize("@resourceAccess.hasAnyRole(authentication, 'RESEARCHER_STUDENT', 'LAB_TECHNICIAN', 'LAB_MANAGER', 'DEPARTMENT_HEAD', 'INSTITUTION_ADMIN', 'SYSTEM_ADMIN')")
    public ResponseEntity<List<EquipmentUtilizationRateDto>> getEquipmentUtilization(
            @RequestParam(required = false) Long institutionId,
            @RequestParam(required = false) Long departmentId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime start,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime end,
            @RequestParam(required = false) Double operatingHoursPerDay,
            @RequestParam(required = false) Double targetUtilizationRate,
            Authentication auth) {

        Long scopedInstitution = resourceAccess.scopedInstitutionId(institutionId, auth);
        Long scopedDepartment = resolveScopedDepartment(departmentId, scopedInstitution, auth);
        return ResponseEntity.ok(analyticsService.getEquipmentUtilizationRates(
                scopedInstitution, scopedDepartment, start, end, operatingHoursPerDay, targetUtilizationRate));
    }

    @GetMapping("/utilization/departments")
    @PreAuthorize("@resourceAccess.hasAnyRole(authentication, 'LAB_TECHNICIAN', 'LAB_MANAGER', 'DEPARTMENT_HEAD', 'INSTITUTION_ADMIN', 'SYSTEM_ADMIN')")
    public ResponseEntity<List<DepartmentUtilizationSummaryDto>> getDepartmentUtilization(
            @RequestParam(required = false) Long institutionId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime start,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime end,
            @RequestParam(required = false) Double operatingHoursPerDay,
            @RequestParam(required = false) Double targetUtilizationRate,
            Authentication auth) {

        Long scopedInstitution = resourceAccess.scopedInstitutionId(institutionId, auth);
        List<DepartmentUtilizationSummaryDto> list = analyticsService.getDepartmentUtilization(
                scopedInstitution, start, end, operatingHoursPerDay, targetUtilizationRate);
        if (isPureDeptHead(auth)) {
            Long deptId = resolveScopedDepartment(null, scopedInstitution, auth);
            list = list.stream().filter(d -> Objects.equals(d.getDepartmentId(), deptId)).toList();
        }
        return ResponseEntity.ok(list);
    }

    @GetMapping("/utilization/institution")
    @PreAuthorize("@resourceAccess.hasAnyRole(authentication, 'LAB_MANAGER', 'INSTITUTION_ADMIN', 'SYSTEM_ADMIN')")
    public ResponseEntity<InstitutionUtilizationSummaryDto> getInstitutionUtilization(
            @RequestParam(required = false) Long institutionId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime start,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime end,
            @RequestParam(required = false) Double operatingHoursPerDay,
            @RequestParam(required = false) Double targetUtilizationRate,
            Authentication auth) {

        Long scopedInstitution = resourceAccess.scopedInstitutionId(institutionId, auth);
        return ResponseEntity.ok(analyticsService.getInstitutionUtilization(
                scopedInstitution, start, end, operatingHoursPerDay, targetUtilizationRate));
    }

    @GetMapping("/demand")
    @PreAuthorize("@resourceAccess.hasAnyRole(authentication, 'LAB_TECHNICIAN', 'LAB_MANAGER', 'DEPARTMENT_HEAD', 'INSTITUTION_ADMIN', 'SYSTEM_ADMIN')")
    public ResponseEntity<DemandAnalysisDto> getDemandAnalysis(
            @RequestParam(required = false) Long institutionId,
            @RequestParam(required = false) Long departmentId,
            @RequestParam(required = false) Long equipmentId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime start,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime end,
            Authentication auth) {

        Long scopedInstitution = resourceAccess.scopedInstitutionId(institutionId, auth);
        Long scopedDepartment = resolveScopedDepartment(departmentId, scopedInstitution, auth);
        return ResponseEntity.ok(analyticsService.getDemandAnalysis(
                scopedInstitution, scopedDepartment, equipmentId, start, end));
    }

    @GetMapping("/idle-time")
    @PreAuthorize("@resourceAccess.hasAnyRole(authentication, 'LAB_TECHNICIAN', 'LAB_MANAGER', 'DEPARTMENT_HEAD', 'INSTITUTION_ADMIN', 'SYSTEM_ADMIN')")
    public ResponseEntity<List<IdleTimeReportDto>> getIdleTimeReports(
            @RequestParam(required = false) Long institutionId,
            @RequestParam(required = false) Long departmentId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime start,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime end,
            @RequestParam(required = false) Double operatingHoursPerDay,
            @RequestParam(required = false) Double thresholdPercent,
            Authentication auth) {

        Long scopedInstitution = resourceAccess.scopedInstitutionId(institutionId, auth);
        Long scopedDepartment = resolveScopedDepartment(departmentId, scopedInstitution, auth);
        // Idle alerts mandatory rule: always evaluate last 7 completed calendar days ending yesterday; ignore dashboard filters.
        return ResponseEntity.ok(analyticsService.getIdleTimeReports(
                scopedInstitution, scopedDepartment, null, null, operatingHoursPerDay, thresholdPercent));
    }

    @GetMapping("/peak-usage")
    @PreAuthorize("@resourceAccess.hasAnyRole(authentication, 'RESEARCHER_STUDENT', 'LAB_TECHNICIAN', 'LAB_MANAGER', 'DEPARTMENT_HEAD', 'INSTITUTION_ADMIN', 'SYSTEM_ADMIN')")
    public ResponseEntity<PeakUsagePatternDto> getPeakUsage(
            @RequestParam(required = false) Long institutionId,
            @RequestParam(required = false) Long departmentId,
            @RequestParam(required = false) Long equipmentId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime start,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime end,
            Authentication auth) {

        Long scopedInstitution = resourceAccess.scopedInstitutionId(institutionId, auth);
        Long scopedDepartment = resolveScopedDepartment(departmentId, scopedInstitution, auth);
        return ResponseEntity.ok(analyticsService.getPeakUsagePattern(
                scopedInstitution, scopedDepartment, equipmentId, start, end));
    }

    @GetMapping("/heatmap")
    @PreAuthorize("@resourceAccess.hasAnyRole(authentication, 'RESEARCHER_STUDENT', 'LAB_TECHNICIAN', 'LAB_MANAGER', 'DEPARTMENT_HEAD', 'INSTITUTION_ADMIN', 'SYSTEM_ADMIN')")
    public ResponseEntity<HeatmapDataDto> getHeatmap(
            @RequestParam(required = false) Long institutionId,
            @RequestParam(required = false) Long departmentId,
            @RequestParam(required = false) Long equipmentId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime start,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime end,
            Authentication auth) {

        Long scopedInstitution = resourceAccess.scopedInstitutionId(institutionId, auth);
        Long scopedDepartment = resolveScopedDepartment(departmentId, scopedInstitution, auth);
        return ResponseEntity.ok(analyticsService.getHeatmapData(
                scopedInstitution, scopedDepartment, equipmentId, start, end));
    }

    private boolean isPureDeptHead(Authentication auth) {
        return auth != null
                && resourceAccess.hasAnyRole(auth, "DEPARTMENT_HEAD")
                && !resourceAccess.hasAnyRole(auth, "LAB_MANAGER", "INSTITUTION_ADMIN", "SYSTEM_ADMIN");
    }

    private Long resolveScopedDepartment(Long requestedDeptId, Long scopedInstId, Authentication auth) {
        if (isPureDeptHead(auth)) {
            User user = resourceAccess.currentUser(auth).orElse(null);
            Long ownDeptId = user != null ? user.getDepartmentId() : null;
            if (requestedDeptId != null && !Objects.equals(requestedDeptId, ownDeptId)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to foreign department analytics.");
            }
            return ownDeptId != null ? ownDeptId : -1L;
        }
        if (requestedDeptId != null && auth != null && !resourceAccess.isSystemAdmin(auth) && departmentRepository != null && scopedInstId != null) {
            Department dept = departmentRepository.findById(requestedDeptId).orElse(null);
            if (dept != null && !Objects.equals(scopedInstId, dept.getInstitutionId())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Department does not belong to your institution.");
            }
        }
        return requestedDeptId;
    }

    @PostMapping("/snapshots/run")
    @PreAuthorize("@resourceAccess.hasAnyRole(authentication, 'INSTITUTION_ADMIN', 'SYSTEM_ADMIN')")
    public ResponseEntity<?> runDailySnapshot() {
        if (snapshotService == null) {
            return ResponseEntity.badRequest().body(Map.of("message", "Snapshot service unavailable"));
        }
        snapshotService.runDailySnapshot();
        return ResponseEntity.ok(Map.of("message", "Daily snapshot completed successfully"));
    }

    @PostMapping("/snapshots/backfill")
    @PreAuthorize("@resourceAccess.hasAnyRole(authentication, 'INSTITUTION_ADMIN', 'SYSTEM_ADMIN')")
    public ResponseEntity<?> backfillSnapshots(@RequestParam(defaultValue = "90") int days) {
        if (snapshotService == null) {
            return ResponseEntity.badRequest().body(Map.of("message", "Snapshot service unavailable"));
        }
        int created = snapshotService.backfillSnapshots(days);
        return ResponseEntity.ok(Map.of("message", "Backfill completed successfully", "snapshotsCreated", created));
    }
}
