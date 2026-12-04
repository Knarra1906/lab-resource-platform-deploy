-- V15: End-to-end User Feedback table

CREATE TABLE IF NOT EXISTS feedback (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    institution_id BIGINT REFERENCES institutions(id) ON DELETE SET NULL,
    category VARCHAR(40) NOT NULL CHECK (category IN ('BUG_REPORT', 'FEATURE_REQUEST', 'EQUIPMENT_ISSUE', 'GENERAL')),
    subject VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    rating INT CHECK (rating IS NULL OR (rating BETWEEN 1 AND 5)),
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'IN_REVIEW', 'RESOLVED')),
    admin_response TEXT,
    responded_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    responded_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_feedback_user_created
    ON feedback(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_feedback_institution_status
    ON feedback(institution_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_feedback_status_category
    ON feedback(status, category, created_at DESC);
