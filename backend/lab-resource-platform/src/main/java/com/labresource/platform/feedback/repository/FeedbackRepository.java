package com.labresource.platform.feedback.repository;

import com.labresource.platform.feedback.entity.Feedback;
import com.labresource.platform.feedback.model.FeedbackCategory;
import com.labresource.platform.feedback.model.FeedbackStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface FeedbackRepository extends JpaRepository<Feedback, Long> {

    List<Feedback> findByUserIdOrderByCreatedAtDesc(Long userId);

    @Query("""
            SELECT f FROM Feedback f
            WHERE (:institutionId IS NULL OR f.institutionId = :institutionId)
              AND (:status IS NULL OR f.status = :status)
              AND (:category IS NULL OR f.category = :category)
            ORDER BY f.createdAt DESC
            """)
    List<Feedback> findFiltered(
            @Param("institutionId") Long institutionId,
            @Param("status") FeedbackStatus status,
            @Param("category") FeedbackCategory category
    );
}
