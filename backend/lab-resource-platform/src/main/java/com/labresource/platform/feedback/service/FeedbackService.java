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
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

@Service
public class FeedbackService {

    private final FeedbackRepository feedbackRepository;
    private final UserRepository userRepository;
    private final InstitutionRepository institutionRepository;

    public FeedbackService(FeedbackRepository feedbackRepository,
                           UserRepository userRepository,
                           InstitutionRepository institutionRepository) {
        this.feedbackRepository = feedbackRepository;
        this.userRepository = userRepository;
        this.institutionRepository = institutionRepository;
    }

    @Transactional
    public FeedbackResponseDTO submitFeedback(Long userId, FeedbackCreateRequest request) {
        if (userId == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required.");
        }
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authenticated user not found."));

        String subject = request.getSubject() != null ? request.getSubject().trim() : "";
        String message = request.getMessage() != null ? request.getMessage().trim() : "";
        if (subject.length() < 3 || subject.length() > 200) {
            throw new IllegalArgumentException("Subject must be between 3 and 200 characters.");
        }
        if (message.length() < 5 || message.length() > 4000) {
            throw new IllegalArgumentException("Message must be between 5 and 4000 characters.");
        }
        if (request.getRating() != null && (request.getRating() < 1 || request.getRating() > 5)) {
            throw new IllegalArgumentException("Rating must be between 1 and 5.");
        }

        Feedback feedback = new Feedback();
        feedback.setUserId(user.getId());
        feedback.setInstitutionId(user.getInstitutionId());
        feedback.setCategory(request.getCategory());
        feedback.setSubject(subject);
        feedback.setMessage(message);
        feedback.setRating(request.getRating());
        feedback.setStatus(FeedbackStatus.OPEN);

        Feedback saved = feedbackRepository.save(feedback);
        return toDTOList(List.of(saved)).getFirst();
    }

    @Transactional(readOnly = true)
    public List<FeedbackResponseDTO> getMyFeedback(Long userId) {
        if (userId == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required.");
        }
        return toDTOList(feedbackRepository.findByUserIdOrderByCreatedAtDesc(userId));
    }

    @Transactional(readOnly = true)
    public List<FeedbackResponseDTO> listFeedbackForAdmin(User adminUser,
                                                          boolean isSystemAdmin,
                                                          FeedbackStatus status,
                                                          FeedbackCategory category) {
        Long scopedInstitutionId = null;
        if (!isSystemAdmin) {
            if (adminUser == null || adminUser.getInstitutionId() == null) {
                throw new AccessDeniedException("Institution administrator must belong to an institution.");
            }
            scopedInstitutionId = adminUser.getInstitutionId();
        }
        return toDTOList(feedbackRepository.findFiltered(scopedInstitutionId, status, category));
    }

    @Transactional
    public FeedbackResponseDTO updateFeedbackByAdmin(Long feedbackId,
                                                     User adminUser,
                                                     boolean isSystemAdmin,
                                                     FeedbackAdminUpdateRequest request) {
        if (feedbackId == null || feedbackId <= 0) {
            throw new IllegalArgumentException("Valid feedback id is required.");
        }
        Feedback feedback = feedbackRepository.findById(feedbackId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Feedback item not found."));

        if (!isSystemAdmin) {
            if (adminUser == null
                    || adminUser.getInstitutionId() == null
                    || !Objects.equals(adminUser.getInstitutionId(), feedback.getInstitutionId())) {
                throw new AccessDeniedException("Cannot manage feedback outside your institution.");
            }
        }

        boolean hasStatusUpdate = request != null && request.getStatus() != null;
        String trimmedResponse = request != null && request.getAdminResponse() != null
                ? request.getAdminResponse().trim()
                : null;
        boolean hasResponseUpdate = trimmedResponse != null && !trimmedResponse.isEmpty();

        if (!hasStatusUpdate && !hasResponseUpdate) {
            throw new IllegalArgumentException("Provide a status update or admin response.");
        }

        if (hasStatusUpdate) {
            feedback.setStatus(request.getStatus());
        }
        if (trimmedResponse != null && !trimmedResponse.isEmpty()) {
            feedback.setAdminResponse(trimmedResponse);
            feedback.setRespondedBy(adminUser != null ? adminUser.getId() : null);
            feedback.setRespondedAt(LocalDateTime.now());
        }

        Feedback saved = feedbackRepository.save(feedback);
        return toDTOList(List.of(saved)).getFirst();
    }

    private List<FeedbackResponseDTO> toDTOList(List<Feedback> items) {
        if (items == null || items.isEmpty()) {
            return Collections.emptyList();
        }

        Set<Long> userIds = new HashSet<>();
        Set<Long> institutionIds = new HashSet<>();
        for (Feedback item : items) {
            if (item.getUserId() != null) {
                userIds.add(item.getUserId());
            }
            if (item.getRespondedBy() != null) {
                userIds.add(item.getRespondedBy());
            }
            if (item.getInstitutionId() != null) {
                institutionIds.add(item.getInstitutionId());
            }
        }

        Map<Long, User> usersById = new HashMap<>();
        if (!userIds.isEmpty()) {
            userRepository.findAllById(userIds).forEach(u -> usersById.put(u.getId(), u));
        }

        Map<Long, String> institutionNames = new HashMap<>();
        if (!institutionIds.isEmpty()) {
            institutionRepository.findAllById(institutionIds)
                    .forEach((Institution inst) -> institutionNames.put(inst.getId(), inst.getName()));
        }

        return items.stream().map(item -> {
            User submitter = usersById.get(item.getUserId());
            User responder = item.getRespondedBy() != null ? usersById.get(item.getRespondedBy()) : null;
            return FeedbackResponseDTO.builder()
                    .id(item.getId())
                    .userId(item.getUserId())
                    .userName(submitter != null ? submitter.getFullName() : null)
                    .userEmail(submitter != null ? submitter.getEmail() : null)
                    .userRole(submitter != null ? submitter.getRequestedRole() : null)
                    .institutionId(item.getInstitutionId())
                    .institutionName(item.getInstitutionId() != null ? institutionNames.get(item.getInstitutionId()) : null)
                    .category(item.getCategory())
                    .subject(item.getSubject())
                    .message(item.getMessage())
                    .rating(item.getRating())
                    .status(item.getStatus())
                    .adminResponse(item.getAdminResponse())
                    .respondedBy(item.getRespondedBy())
                    .respondedByName(responder != null ? responder.getFullName() : null)
                    .respondedAt(item.getRespondedAt())
                    .createdAt(item.getCreatedAt())
                    .updatedAt(item.getUpdatedAt())
                    .build();
        }).toList();
    }
}
