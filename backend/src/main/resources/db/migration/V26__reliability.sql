-- Coalesce source changes per participant. A worker holds this row until its snapshot commits.
CREATE TABLE reliability_queue (
 user_id uuid PRIMARY KEY REFERENCES uniwork_users, due_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reliability_due ON reliability_queue(due_at);
CREATE INDEX commitment_by_student ON task_commitments(student_user_id);
CREATE INDEX commitment_by_poster ON task_commitments(poster_user_id);
CREATE INDEX completion_latest ON completion_review_decisions(task_id,created_at DESC);

CREATE FUNCTION request_reliability() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO reliability_queue(user_id)
 SELECT unnest(array[student_user_id,poster_user_id]) AS participant
 FROM task_commitments WHERE task_id=NEW.task_id ORDER BY participant
 ON CONFLICT(user_id) DO UPDATE SET due_at=now();
 RETURN NEW;
END $$;
CREATE TRIGGER refresh_reliability AFTER INSERT OR UPDATE ON task_commitments
 FOR EACH ROW EXECUTE FUNCTION request_reliability();
CREATE TRIGGER refresh_reliability AFTER INSERT OR UPDATE ON task_cancellations
 FOR EACH ROW EXECUTE FUNCTION request_reliability();
CREATE TRIGGER refresh_reliability AFTER INSERT OR UPDATE ON commitment_reviews
 FOR EACH ROW EXECUTE FUNCTION request_reliability();
CREATE TRIGGER refresh_reliability AFTER INSERT OR UPDATE ON commitment_decisions
 FOR EACH ROW EXECUTE FUNCTION request_reliability();
CREATE TRIGGER refresh_reliability AFTER INSERT OR UPDATE ON task_completion_evidence
 FOR EACH ROW EXECUTE FUNCTION request_reliability();
CREATE TRIGGER refresh_reliability AFTER INSERT OR UPDATE ON completion_review_decisions
 FOR EACH ROW EXECUTE FUNCTION request_reliability();
INSERT INTO reliability_queue(user_id)
 SELECT student_user_id FROM task_commitments UNION SELECT poster_user_id FROM task_commitments;

CREATE TABLE reliability_evidence (
 user_id uuid REFERENCES uniwork_users, task_id uuid REFERENCES task_commitments,
 participant_role text NOT NULL, reason text NOT NULL, s float8 NOT NULL, f float8 NOT NULL, u float8 NOT NULL,
 source_id uuid, version text NOT NULL, revision bigint NOT NULL DEFAULT 1,
 changed_at timestamptz NOT NULL DEFAULT clock_timestamp(), PRIMARY KEY(user_id,task_id)
);
CREATE TABLE reliability_assessments (
 user_id uuid PRIMARY KEY REFERENCES uniwork_users, s float8 NOT NULL,f float8 NOT NULL,u float8 NOT NULL,
 lower_bound float8 NOT NULL,upper_bound float8 NOT NULL,uncertainty float8 NOT NULL,
 attributable int NOT NULL, unresolved int NOT NULL, status text NOT NULL,
 version text NOT NULL, calculated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE reliability_history (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, user_id uuid NOT NULL,
 kind text NOT NULL, snapshot jsonb NOT NULL
);
CREATE INDEX reliability_recent ON reliability_history(user_id,kind,id DESC);
CREATE FUNCTION trace_reliability() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO reliability_history(user_id,kind,snapshot) VALUES(NEW.user_id,TG_ARGV[0],to_jsonb(NEW));
 RETURN NEW;
END $$;
CREATE TRIGGER evidence_trace AFTER INSERT OR UPDATE ON reliability_evidence
 FOR EACH ROW EXECUTE FUNCTION trace_reliability('evidence');
CREATE TRIGGER assessment_trace AFTER INSERT OR UPDATE ON reliability_assessments
 FOR EACH ROW EXECUTE FUNCTION trace_reliability('assessment');
