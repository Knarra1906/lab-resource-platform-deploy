package com.labresource.platform.billing.controller;

import com.labresource.platform.billing.model.FinancialSummaryDTO;
import com.labresource.platform.billing.model.GenerateInvoiceRequest;
import com.labresource.platform.billing.model.InvoiceDTO;
import com.labresource.platform.billing.model.InvoiceDetailDTO;
import com.labresource.platform.billing.model.InvoiceStatus;
import com.labresource.platform.billing.service.BillingAnalyticsService;
import com.labresource.platform.billing.service.InvoiceService;
import com.labresource.platform.common.security.ResourceAccessPolicy;
import com.labresource.platform.institution.entity.Department;
import com.labresource.platform.institution.entity.Institution;
import com.labresource.platform.institution.repository.DepartmentRepository;
import com.labresource.platform.institution.repository.InstitutionRepository;
import org.springframework.web.server.ResponseStatusException;
import com.labresource.platform.report.service.PdfExportService;
import com.labresource.platform.user.entity.User;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/billing/invoices")
public class InvoiceController {

    private final InvoiceService invoiceService;
    private final ResourceAccessPolicy resourceAccess;
    private final PdfExportService pdfExportService;

    @Autowired(required = false)
    private BillingAnalyticsService billingAnalyticsService;

    @Autowired(required = false)
    private InstitutionRepository institutionRepository;

    @Autowired(required = false)
    private DepartmentRepository departmentRepository;

    @Autowired
    public InvoiceController(InvoiceService invoiceService, ResourceAccessPolicy resourceAccess, PdfExportService pdfExportService) {
        this.invoiceService = invoiceService;
        this.resourceAccess = resourceAccess;
        this.pdfExportService = pdfExportService;
    }

    @GetMapping("/summary")
    @PreAuthorize("@resourceAccess.hasAnyRole(authentication, 'INSTITUTION_ADMIN', 'LAB_MANAGER', 'SYSTEM_ADMIN')")
    public ResponseEntity<FinancialSummaryDTO> getInvoiceSummary(
            @RequestParam(required = false) Long institutionId,
            @RequestParam(value = "startDate", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(value = "from", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(value = "endDate", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(value = "to", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            Authentication authentication) {

        Long scopedInstId = resourceAccess.scopedInstitutionId(institutionId, authentication);
        if (scopedInstId == null && resourceAccess.isSystemAdmin(authentication) && institutionRepository != null) {
            scopedInstId = institutionRepository.findByStatus("APPROVED").stream()
                    .findFirst()
                    .map(Institution::getId)
                    .orElseGet(() -> institutionRepository.findAll().stream().findFirst().map(Institution::getId).orElse(null));
        }
        LocalDate effectiveStart = startDate != null ? startDate : from;
        LocalDate effectiveEnd = endDate != null ? endDate : to;
        if (billingAnalyticsService == null) {
            return ResponseEntity.ok(FinancialSummaryDTO.builder().build());
        }
        return ResponseEntity.ok(billingAnalyticsService.getFinancialSummary(scopedInstId, effectiveStart, effectiveEnd));
    }

    @PostMapping("/generate")
    @PreAuthorize("@resourceAccess.hasAnyRole(authentication, 'INSTITUTION_ADMIN')")
    public ResponseEntity<List<InvoiceDTO>> generateInvoices(
            @RequestParam(required = false) Long institutionId,
            @RequestBody GenerateInvoiceRequest request,
            Authentication authentication) {

        Long scopedInstId = resourceAccess.scopedInstitutionId(institutionId, authentication);
        List<InvoiceDTO> generated = invoiceService.generateInvoices(scopedInstId, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(generated);
    }

    @GetMapping("/issued")
    @PreAuthorize("@resourceAccess.hasAnyRole(authentication, 'INSTITUTION_ADMIN', 'LAB_MANAGER', 'SYSTEM_ADMIN')")
    public ResponseEntity<Page<InvoiceDTO>> getIssuedInvoices(
            @RequestParam(required = false) Long institutionId,
            @RequestParam(required = false) InvoiceStatus status,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "createdAt,desc") String sort,
            Authentication authentication) {

        Long scopedInstId = resourceAccess.scopedInstitutionId(institutionId, authentication);
        int clampedSize = Math.min(100, Math.max(1, size));
        Pageable pageable = PageRequest.of(Math.max(0, page), clampedSize, parseSort(sort));
        if (scopedInstId == null && !resourceAccess.isSystemAdmin(authentication)) {
            return ResponseEntity.ok(Page.empty(pageable));
        }
        return ResponseEntity.ok(invoiceService.getIssuedInvoices(scopedInstId, status, startDate, endDate, pageable));
    }

    @GetMapping("/received")
    @PreAuthorize("@resourceAccess.hasAnyRole(authentication, 'INSTITUTION_ADMIN', 'LAB_MANAGER', 'DEPARTMENT_HEAD', 'SYSTEM_ADMIN')")
    public ResponseEntity<Page<InvoiceDTO>> getReceivedInvoices(
            @RequestParam(required = false) Long institutionId,
            @RequestParam(required = false) Long departmentId,
            @RequestParam(required = false) InvoiceStatus status,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "createdAt,desc") String sort,
            Authentication authentication) {

        Long scopedInstId = resourceAccess.scopedInstitutionId(institutionId, authentication);
        User user = resourceAccess.currentUser(authentication).orElse(null);
        Long deptId = departmentId;
        boolean isPureDeptHead = resourceAccess.hasAnyRole(authentication, "DEPARTMENT_HEAD")
                && !resourceAccess.hasAnyRole(authentication, "INSTITUTION_ADMIN", "LAB_MANAGER", "SYSTEM_ADMIN");
        Pageable pageable = PageRequest.of(Math.max(0, page), Math.min(100, Math.max(1, size)), parseSort(sort));
        if (isPureDeptHead) {
            if (user == null || user.getDepartmentId() == null) {
                return ResponseEntity.ok(Page.empty(pageable));
            }
            if (departmentId != null && !departmentId.equals(user.getDepartmentId())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to foreign department invoices.");
            }
            deptId = user.getDepartmentId();
        } else if (scopedInstId == null && !resourceAccess.isSystemAdmin(authentication)) {
            return ResponseEntity.ok(Page.empty(pageable));
        } else if (deptId != null && !resourceAccess.isSystemAdmin(authentication) && departmentRepository != null && scopedInstId != null) {
            Department requestedDept = departmentRepository.findById(deptId).orElse(null);
            if (requestedDept != null && !scopedInstId.equals(requestedDept.getInstitutionId())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Department does not belong to your institution.");
            }
        }

        return ResponseEntity.ok(invoiceService.getReceivedInvoices(scopedInstId, deptId, status, startDate, endDate, pageable));
    }

    @GetMapping("/{id}")
    @PreAuthorize("@resourceAccess.hasAnyRole(authentication, 'INSTITUTION_ADMIN', 'LAB_MANAGER', 'DEPARTMENT_HEAD', 'SYSTEM_ADMIN')")
    public ResponseEntity<InvoiceDetailDTO> getInvoiceDetail(
            @PathVariable Long id,
            Authentication authentication) {

        boolean isSysAdmin = resourceAccess.isSystemAdmin(authentication);
        User user = resourceAccess.currentUser(authentication).orElse(null);
        boolean isPureDeptHead = user != null && !isSysAdmin
                && resourceAccess.hasAnyRole(authentication, "DEPARTMENT_HEAD")
                && !resourceAccess.hasAnyRole(authentication, "INSTITUTION_ADMIN", "LAB_MANAGER");
        Long actorInstId = (user != null && !isSysAdmin && !isPureDeptHead) ? user.getInstitutionId() : null;
        Long actorDeptId = isPureDeptHead ? user.getDepartmentId() : null;
        return ResponseEntity.ok(invoiceService.getInvoiceDetail(id, actorInstId, actorDeptId, isSysAdmin));
    }

    @GetMapping("/{id}/pdf")
    @PreAuthorize("@resourceAccess.hasAnyRole(authentication, 'INSTITUTION_ADMIN', 'LAB_MANAGER', 'DEPARTMENT_HEAD', 'SYSTEM_ADMIN')")
    public ResponseEntity<byte[]> getInvoicePdf(
            @PathVariable Long id,
            Authentication authentication) {

        boolean isSysAdmin = resourceAccess.isSystemAdmin(authentication);
        User user = resourceAccess.currentUser(authentication).orElse(null);
        boolean isPureDeptHead = user != null && !isSysAdmin
                && resourceAccess.hasAnyRole(authentication, "DEPARTMENT_HEAD")
                && !resourceAccess.hasAnyRole(authentication, "INSTITUTION_ADMIN", "LAB_MANAGER");
        Long actorInstId = (user != null && !isSysAdmin && !isPureDeptHead) ? user.getInstitutionId() : null;
        Long actorDeptId = isPureDeptHead ? user.getDepartmentId() : null;

        InvoiceDetailDTO invoiceDetail = invoiceService.getInvoiceDetail(id, actorInstId, actorDeptId, isSysAdmin);
        byte[] pdfBytes = pdfExportService.generateInvoicePdf(invoiceDetail);

        String invNum = (invoiceDetail.getInvoice() != null && invoiceDetail.getInvoice().getInvoiceNumber() != null)
                ? invoiceDetail.getInvoice().getInvoiceNumber()
                : String.valueOf(id);
        String filename = "invoice_" + invNum + ".pdf";
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + filename + "\"")
                .body(pdfBytes);
    }

    @PostMapping("/{id}/issue")
    @PreAuthorize("@resourceAccess.hasAnyRole(authentication, 'INSTITUTION_ADMIN')")
    public ResponseEntity<InvoiceDTO> issueInvoice(
            @PathVariable Long id,
            Authentication authentication) {

        User user = resourceAccess.currentUser(authentication).orElse(null);
        Long actorInstId = user != null ? user.getInstitutionId() : null;
        return ResponseEntity.ok(invoiceService.issueInvoice(id, actorInstId));
    }

    @PostMapping("/{id}/pay")
    @PreAuthorize("@resourceAccess.hasAnyRole(authentication, 'INSTITUTION_ADMIN')")
    public ResponseEntity<InvoiceDTO> markInvoiceAsPaid(
            @PathVariable Long id,
            Authentication authentication) {

        User user = resourceAccess.currentUser(authentication).orElse(null);
        Long actorInstId = user != null ? user.getInstitutionId() : null;
        return ResponseEntity.ok(invoiceService.markInvoiceAsPaid(id, actorInstId));
    }

    @PostMapping("/{id}/cancel")
    @PreAuthorize("@resourceAccess.hasAnyRole(authentication, 'INSTITUTION_ADMIN')")
    public ResponseEntity<InvoiceDTO> cancelInvoice(
            @PathVariable Long id,
            Authentication authentication) {

        User user = resourceAccess.currentUser(authentication).orElse(null);
        Long actorInstId = user != null ? user.getInstitutionId() : null;
        return ResponseEntity.ok(invoiceService.cancelInvoice(id, actorInstId));
    }

    private Sort parseSort(String sort) {
        if (sort == null || sort.isBlank()) {
            return Sort.by(Sort.Direction.DESC, "createdAt");
        }
        String[] parts = sort.split(",");
        String property = parts[0].trim();
        if (!java.util.Set.of("createdAt", "dueDate", "totalAmount", "subtotal", "status", "invoiceNumber", "periodStart", "periodEnd", "issuedAt", "id").contains(property)) {
            property = "createdAt";
        }
        Sort.Direction direction = parts.length > 1 && "asc".equalsIgnoreCase(parts[1].trim())
                ? Sort.Direction.ASC : Sort.Direction.DESC;
        return Sort.by(direction, property);
    }
}
