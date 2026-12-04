package com.labresource.platform.feedback.controller;

import com.labresource.platform.common.security.ResourceAccessPolicy;
import com.labresource.platform.feedback.dto.FeedbackAdminUpdateRequest;
import com.labresource.platform.feedback.dto.FeedbackCreateRequest;
import com.labresource.platform.feedback.dto.FeedbackResponseDTO;
import com.labresource.platform.feedback.model.FeedbackCategory;
import com.labresource.platform.feedback.model.FeedbackStatus;
import com.labresource.platform.feedback.service.FeedbackService;
import com.labresource.platform.user.entity.User;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.junit.jupiter.SpringJUnitConfig;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@SpringJUnitConfig(FeedbackAuthorizationTests.TestConfig.class)
class FeedbackAuthorizationTests {

    @Autowired private FeedbackController feedbackController;
    @Autowired private FeedbackService feedbackService;
    @Autowired private ResourceAccessPolicy resourceAccess;

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
        reset(feedbackService, resourceAccess);
    }

    private void stubRole(String role, Long userId, Long instId) {
        when(resourceAccess.isApprovedUser(any())).thenReturn(true);
        when(resourceAccess.currentUserId(any())).thenReturn(userId);
        when(resourceAccess.isSystemAdmin(any())).thenReturn("SYSTEM_ADMIN".equals(role));
        when(resourceAccess.hasAnyRole(any(), any(String[].class))).thenAnswer(inv -> {
            Object[] args = inv.getArguments();
            for (int i = 1; i < args.length; i++) {
                if (role.equals(args[i])) {
                    return true;
                }
            }
            return false;
        });
        User user = new User();
        user.setId(userId);
        user.setInstitutionId(instId);
        user.setEmail("user@test.local");
        user.setRequestedRole(role);
        when(resourceAccess.currentUser(any())).thenReturn(Optional.of(user));
    }

    @Test
    @WithMockUser(username = "researcher@mrec.test", roles = "RESEARCHER_STUDENT")
    void researcherCanSubmitAndReadOwnFeedbackButCannotAccessAdminEndpoints() {
        stubRole("RESEARCHER_STUDENT", 9L, 1L);
        FeedbackResponseDTO created = FeedbackResponseDTO.builder()
                .id(1L)
                .userId(9L)
                .status(FeedbackStatus.OPEN)
                .build();
        when(feedbackService.submitFeedback(eq(9L), any())).thenReturn(created);
        when(feedbackService.getMyFeedback(9L)).thenReturn(List.of(created));

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();

        FeedbackCreateRequest req = new FeedbackCreateRequest();
        req.setCategory(FeedbackCategory.GENERAL);
        req.setSubject("Helpful UI");
        req.setMessage("Works cleanly on tablet.");
        req.setRating(5);

        ResponseEntity<FeedbackResponseDTO> postRes = feedbackController.submitFeedback(req, auth);
        assertEquals(HttpStatus.CREATED, postRes.getStatusCode());
        assertEquals(1L, postRes.getBody().getId());

        ResponseEntity<List<FeedbackResponseDTO>> myRes = feedbackController.getMyFeedback(auth);
        assertEquals(HttpStatus.OK, myRes.getStatusCode());
        assertEquals(1, myRes.getBody().size());

        assertThrows(AccessDeniedException.class,
                () -> feedbackController.listFeedbackForAdmin(null, null, auth));

        FeedbackAdminUpdateRequest patch = new FeedbackAdminUpdateRequest();
        patch.setStatus(FeedbackStatus.RESOLVED);
        assertThrows(AccessDeniedException.class,
                () -> feedbackController.updateFeedbackByAdmin(1L, patch, auth));
    }

    @Test
    @WithMockUser(username = "admin@mrec.test", roles = "INSTITUTION_ADMIN")
    void institutionAdminCanFilterAndRespondToFeedback() {
        stubRole("INSTITUTION_ADMIN", 3L, 1L);
        when(feedbackService.listFeedbackForAdmin(any(), eq(false), eq(FeedbackStatus.OPEN), eq(FeedbackCategory.BUG_REPORT)))
                .thenReturn(List.of());
        FeedbackResponseDTO updated = FeedbackResponseDTO.builder()
                .id(10L)
                .status(FeedbackStatus.RESOLVED)
                .adminResponse("Fixed.")
                .build();
        when(feedbackService.updateFeedbackByAdmin(eq(10L), any(), eq(false), any())).thenReturn(updated);

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        ResponseEntity<List<FeedbackResponseDTO>> listRes =
                feedbackController.listFeedbackForAdmin("OPEN", "BUG_REPORT", auth);
        assertEquals(HttpStatus.OK, listRes.getStatusCode());

        FeedbackAdminUpdateRequest patch = new FeedbackAdminUpdateRequest();
        patch.setStatus(FeedbackStatus.RESOLVED);
        patch.setAdminResponse("Fixed.");
        ResponseEntity<FeedbackResponseDTO> patchRes =
                feedbackController.updateFeedbackByAdmin(10L, patch, auth);
        assertEquals(HttpStatus.OK, patchRes.getStatusCode());
        assertEquals(FeedbackStatus.RESOLVED, patchRes.getBody().getStatus());
    }

    @Test
    @WithMockUser(username = "sysadmin@platform.test", roles = "SYSTEM_ADMIN")
    void systemAdminHasFullAdminFeedbackAccess() {
        stubRole("SYSTEM_ADMIN", 2L, null);
        when(feedbackService.listFeedbackForAdmin(any(), eq(true), eq(null), eq(null)))
                .thenReturn(List.of());

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        ResponseEntity<List<FeedbackResponseDTO>> listRes =
                feedbackController.listFeedbackForAdmin(null, null, auth);
        assertEquals(HttpStatus.OK, listRes.getStatusCode());
        verify(feedbackService).listFeedbackForAdmin(any(), eq(true), eq(null), eq(null));
    }

    @Configuration
    @EnableMethodSecurity
    static class TestConfig {
        @Bean FeedbackService feedbackService() { return mock(FeedbackService.class); }
        @Bean ResourceAccessPolicy resourceAccess() { return mock(ResourceAccessPolicy.class); }
        @Bean FeedbackController feedbackController(FeedbackService feedbackService, ResourceAccessPolicy resourceAccess) {
            return new FeedbackController(feedbackService, resourceAccess);
        }
    }
}
