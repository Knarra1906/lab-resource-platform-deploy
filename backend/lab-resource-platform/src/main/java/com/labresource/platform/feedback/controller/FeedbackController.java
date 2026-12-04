package com.labresource.platform.feedback.controller;

import com.labresource.platform.common.security.ResourceAccessPolicy;
import com.labresource.platform.feedback.dto.FeedbackAdminUpdateRequest;
import com.labresource.platform.feedback.dto.FeedbackCreateRequest;
import com.labresource.platform.feedback.dto.FeedbackResponseDTO;
import com.labresource.platform.feedback.model.FeedbackCategory;
import com.labresource.platform.feedback.model.FeedbackStatus;
import com.labresource.platform.feedback.service.FeedbackService;
import com.labresource.platform.user.entity.User;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Locale;

@RestController
@RequestMapping("/api/feedback")
@PreAuthorize("isAuthenticated()")
public class FeedbackController {

    private final FeedbackService feedbackService;
    private final ResourceAccessPolicy resourceAccess;

    public FeedbackController(FeedbackService feedbackService,
                              ResourceAccessPolicy resourceAccess) {
        this.feedbackService = feedbackService;
        this.resourceAccess = resourceAccess;
    }

    @PostMapping
    @PreAuthorize("@resourceAccess.isApprovedUser(authentication)")
    public ResponseEntity<FeedbackResponseDTO> submitFeedback(
            @Valid @RequestBody FeedbackCreateRequest request,
            Authentication authentication) {
        Long userId = resourceAccess.currentUserId(authentication);
        if (userId == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required.");
        }
        FeedbackResponseDTO created = feedbackService.submitFeedback(userId, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @GetMapping("/my")
    @PreAuthorize("@resourceAccess.isApprovedUser(authentication)")
    public ResponseEntity<List<FeedbackResponseDTO>> getMyFeedback(Authentication authentication) {
        Long userId = resourceAccess.currentUserId(authentication);
        if (userId == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required.");
        }
        return ResponseEntity.ok(feedbackService.getMyFeedback(userId));
    }

    @GetMapping
    @PreAuthorize("@resourceAccess.isApprovedUser(authentication) and @resourceAccess.hasAnyRole(authentication, 'SYSTEM_ADMIN', 'INSTITUTION_ADMIN')")
    public ResponseEntity<List<FeedbackResponseDTO>> listFeedbackForAdmin(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String category,
            Authentication authentication) {
        User adminUser = resourceAccess.currentUser(authentication)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required."));
        boolean isSystemAdmin = resourceAccess.isSystemAdmin(authentication);
        FeedbackStatus parsedStatus = parseEnumParam(status, FeedbackStatus.class, "status");
        FeedbackCategory parsedCategory = parseEnumParam(category, FeedbackCategory.class, "category");
        return ResponseEntity.ok(feedbackService.listFeedbackForAdmin(adminUser, isSystemAdmin, parsedStatus, parsedCategory));
    }

    @PatchMapping("/{id}")
    @PreAuthorize("@resourceAccess.isApprovedUser(authentication) and @resourceAccess.hasAnyRole(authentication, 'SYSTEM_ADMIN', 'INSTITUTION_ADMIN')")
    public ResponseEntity<FeedbackResponseDTO> updateFeedbackByAdmin(
            @PathVariable Long id,
            @Valid @RequestBody FeedbackAdminUpdateRequest request,
            Authentication authentication) {
        User adminUser = resourceAccess.currentUser(authentication)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required."));
        boolean isSystemAdmin = resourceAccess.isSystemAdmin(authentication);
        return ResponseEntity.ok(feedbackService.updateFeedbackByAdmin(id, adminUser, isSystemAdmin, request));
    }

    private <E extends Enum<E>> E parseEnumParam(String raw, Class<E> enumType, String paramName) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        try {
            return Enum.valueOf(enumType, raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("Invalid feedback " + paramName + ": " + raw.trim());
        }
    }
}
