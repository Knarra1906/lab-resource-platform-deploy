package com.labresource.platform.feedback.service;

import com.labresource.platform.feedback.dto.FeedbackAdminUpdateRequest;
import com.labresource.platform.feedback.dto.FeedbackCreateRequest;
import com.labresource.platform.feedback.dto.FeedbackResponseDTO;
import com.labresource.platform.feedback.entity.Feedback;
import com.labresource.platform.feedback.model.FeedbackCategory;
import com.labresource.platform.feedback.model.FeedbackStatus;
import com.labresource.platform.feedback.repository.FeedbackRepository;
import com.labresource.platform.institution.entity.Institution;
import com.labresource.platform.institution.repository.InstitutionRepository;
import com.labresource.platform.user.entity.User;
import com.labresource.platform.user.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class FeedbackServiceTests {

    @Mock
    private FeedbackRepository feedbackRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private InstitutionRepository institutionRepository;

    @InjectMocks
    private FeedbackService feedbackService;

    private User buildUser(Long id, Long institutionId, String fullName, String email, String role) {
        User u = new User();
        u.setId(id);
        u.setInstitutionId(institutionId);
        u.setFullName(fullName);
        u.setEmail(email);
        u.setRequestedRole(role);
        return u;
    }

    @Test
    void submitFeedbackPersistsWithOpenStatusAndSubmitterInstitution() {
        User researcher = buildUser(9L, 1L, "Aarav Mehta", "researcher@mrec.test", "RESEARCHER_STUDENT");
        Institution mrec = new Institution();
        mrec.setId(1L);
        mrec.setName("Malla Reddy Engineering College");

        when(userRepository.findById(9L)).thenReturn(Optional.of(researcher));
        when(feedbackRepository.save(any(Feedback.class))).thenAnswer(inv -> {
            Feedback f = inv.getArgument(0);
            f.setId(42L);
            return f;
        });
        when(userRepository.findAllById(any())).thenReturn(List.of(researcher));
        when(institutionRepository.findAllById(any())).thenReturn(List.of(mrec));

        FeedbackCreateRequest req = new FeedbackCreateRequest();
        req.setCategory(FeedbackCategory.BUG_REPORT);
        req.setSubject("  Booking calendar date offset  ");
        req.setMessage("  Selecting Saturday shifts slot preview by one hour.  ");
        req.setRating(4);

        FeedbackResponseDTO result = feedbackService.submitFeedback(9L, req);

        assertEquals(42L, result.getId());
        assertEquals(9L, result.getUserId());
        assertEquals(1L, result.getInstitutionId());
        assertEquals("Malla Reddy Engineering College", result.getInstitutionName());
        assertEquals(FeedbackCategory.BUG_REPORT, result.getCategory());
        assertEquals("Booking calendar date offset", result.getSubject());
        assertEquals("Selecting Saturday shifts slot preview by one hour.", result.getMessage());
        assertEquals(4, result.getRating());
        assertEquals(FeedbackStatus.OPEN, result.getStatus());
    }

    @Test
    void institutionAdminListingScopesStrictlyToOwnInstitution() {
        User instAdmin = buildUser(3L, 1L, "Dr. Rao", "admin@mrec.test", "INSTITUTION_ADMIN");
        Feedback row = new Feedback();
        row.setId(10L);
        row.setUserId(9L);
        row.setInstitutionId(1L);
        row.setCategory(FeedbackCategory.GENERAL);
        row.setSubject("UI feedback");
        row.setMessage("Clean dark mode layout.");
        row.setStatus(FeedbackStatus.OPEN);

        when(feedbackRepository.findFiltered(1L, FeedbackStatus.OPEN, null)).thenReturn(List.of(row));
        when(userRepository.findAllById(any())).thenReturn(List.of());
        when(institutionRepository.findAllById(any())).thenReturn(List.of());

        List<FeedbackResponseDTO> list = feedbackService.listFeedbackForAdmin(
                instAdmin, false, FeedbackStatus.OPEN, null);

        assertEquals(1, list.size());
        verify(feedbackRepository).findFiltered(1L, FeedbackStatus.OPEN, null);
    }

    @Test
    void institutionAdminCannotUpdateCrossInstitutionFeedback() {
        User instAdmin = buildUser(3L, 1L, "Dr. Rao", "admin@mrec.test", "INSTITUTION_ADMIN");
        Feedback externalFeedback = new Feedback();
        externalFeedback.setId(99L);
        externalFeedback.setUserId(10L);
        externalFeedback.setInstitutionId(2L);
        externalFeedback.setCategory(FeedbackCategory.EQUIPMENT_ISSUE);
        externalFeedback.setSubject("Spectrophotometer alignment");
        externalFeedback.setMessage("Needs wavelength check.");
        externalFeedback.setStatus(FeedbackStatus.OPEN);

        when(feedbackRepository.findById(99L)).thenReturn(Optional.of(externalFeedback));

        FeedbackAdminUpdateRequest update = new FeedbackAdminUpdateRequest();
        update.setStatus(FeedbackStatus.RESOLVED);
        update.setAdminResponse("Checked.");

        assertThrows(AccessDeniedException.class,
                () -> feedbackService.updateFeedbackByAdmin(99L, instAdmin, false, update));
    }

    @Test
    void systemAdminCanUpdateAnyFeedbackWithResponseAndResolvedStatus() {
        User sysAdmin = buildUser(2L, null, "System Admin", "sysadmin@platform.test", "SYSTEM_ADMIN");
        User researcher = buildUser(9L, 1L, "Aarav Mehta", "researcher@mrec.test", "RESEARCHER_STUDENT");

        Feedback item = new Feedback();
        item.setId(15L);
        item.setUserId(9L);
        item.setInstitutionId(1L);
        item.setCategory(FeedbackCategory.FEATURE_REQUEST);
        item.setSubject("Export CSV summary");
        item.setMessage("Please add quick CSV summary on cost cards.");
        item.setStatus(FeedbackStatus.OPEN);

        when(feedbackRepository.findById(15L)).thenReturn(Optional.of(item));
        when(feedbackRepository.save(any(Feedback.class))).thenAnswer(inv -> inv.getArgument(0));
        when(userRepository.findAllById(any())).thenReturn(List.of(researcher, sysAdmin));
        when(institutionRepository.findAllById(any())).thenReturn(List.of());

        FeedbackAdminUpdateRequest update = new FeedbackAdminUpdateRequest();
        update.setStatus(FeedbackStatus.RESOLVED);
        update.setAdminResponse("Implemented in latest release.");

        FeedbackResponseDTO updated = feedbackService.updateFeedbackByAdmin(15L, sysAdmin, true, update);

        assertEquals(FeedbackStatus.RESOLVED, updated.getStatus());
        assertEquals("Implemented in latest release.", updated.getAdminResponse());
        assertEquals(2L, updated.getRespondedBy());
        assertEquals("System Admin", updated.getRespondedByName());
        assertNotNull(updated.getRespondedAt());
    }

    @Test
    void updateFeedbackRejectsEmptyPayloadAndMissingId() {
        User sysAdmin = buildUser(2L, null, "System Admin", "sysadmin@platform.test", "SYSTEM_ADMIN");
        Feedback item = new Feedback();
        item.setId(7L);
        item.setUserId(9L);
        item.setStatus(FeedbackStatus.OPEN);

        when(feedbackRepository.findById(7L)).thenReturn(Optional.of(item));
        when(feedbackRepository.findById(404L)).thenReturn(Optional.empty());

        FeedbackAdminUpdateRequest emptyReq = new FeedbackAdminUpdateRequest();
        assertThrows(IllegalArgumentException.class,
                () -> feedbackService.updateFeedbackByAdmin(7L, sysAdmin, true, emptyReq));

        FeedbackAdminUpdateRequest validReq = new FeedbackAdminUpdateRequest();
        validReq.setStatus(FeedbackStatus.IN_REVIEW);
        assertThrows(ResponseStatusException.class,
                () -> feedbackService.updateFeedbackByAdmin(404L, sysAdmin, true, validReq));
    }
}
