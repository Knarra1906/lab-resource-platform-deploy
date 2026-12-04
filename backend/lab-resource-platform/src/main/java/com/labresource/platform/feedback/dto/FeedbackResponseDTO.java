package com.labresource.platform.feedback.dto;

import com.labresource.platform.feedback.model.FeedbackCategory;
import com.labresource.platform.feedback.model.FeedbackStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FeedbackResponseDTO {

    private Long id;
    private Long userId;
    private String userName;
    private String userEmail;
    private String userRole;
    private Long institutionId;
    private String institutionName;
    private FeedbackCategory category;
    private String subject;
    private String message;
    private Integer rating;
    private FeedbackStatus status;
    private String adminResponse;
    private Long respondedBy;
    private String respondedByName;
    private LocalDateTime respondedAt;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
