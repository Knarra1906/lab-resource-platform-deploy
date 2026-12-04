package com.labresource.platform.feedback.dto;

import com.labresource.platform.feedback.model.FeedbackCategory;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
public class FeedbackCreateRequest {

    @NotNull(message = "Feedback category is required.")
    private FeedbackCategory category;

    @NotBlank(message = "Subject is required.")
    @Size(min = 3, max = 200, message = "Subject must be between 3 and 200 characters.")
    private String subject;

    @NotBlank(message = "Message is required.")
    @Size(min = 5, max = 4000, message = "Message must be between 5 and 4000 characters.")
    private String message;

    @Min(value = 1, message = "Rating must be between 1 and 5.")
    @Max(value = 5, message = "Rating must be between 1 and 5.")
    private Integer rating;
}
