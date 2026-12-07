CREATE TABLE saved_students (
    poster_user_id UUID NOT NULL REFERENCES uniwork_users(user_id) ON DELETE CASCADE,
    student_user_id UUID NOT NULL REFERENCES uniwork_users(user_id) ON DELETE CASCADE,
    saved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (poster_user_id, student_user_id)
);
CREATE INDEX saved_students_student_idx ON saved_students(student_user_id);
