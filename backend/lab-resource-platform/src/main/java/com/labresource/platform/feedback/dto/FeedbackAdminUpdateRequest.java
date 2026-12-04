package com.labresource.platform.feedback.dto;

import com.labresource.platform.feedback.model.FeedbackStatus;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
public class FeedbackAdminUpdateRequest {

    private FeedbackStatus status;

    @Size(max = 4000, message = "Admin response must not exceed 4000 characters.")
    private String adminResponse;
}
