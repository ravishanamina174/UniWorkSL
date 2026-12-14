-- Historical acceptance times and conditions are intentionally unknown.
CREATE TABLE task_commitments (
 task_id uuid PRIMARY KEY REFERENCES tasks(task_id),
 student_user_id uuid NOT NULL REFERENCES uniwork_users(user_id),
 poster_user_id uuid NOT NULL REFERENCES uniwork_users(user_id),
 accepted_at timestamptz, scheduled_at timestamptz, amount_lkr numeric(12,2),
 task_type varchar(12) NOT NULL CHECK(task_type IN ('NORMAL','DIRECT','UNKNOWN')),
 acceptance_source varchar(40) NOT NULL,
 conditions jsonb, historical boolean NOT NULL DEFAULT false
);
INSERT INTO task_commitments(task_id,student_user_id,poster_user_id,task_type,acceptance_source,historical)
 SELECT e.task_id,e.student_user_id,t.poster_user_id,'UNKNOWN','HISTORICAL_UNKNOWN',true
 FROM task_executions e JOIN tasks t USING(task_id);
CREATE FUNCTION capture_commitment() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO task_commitments(task_id,student_user_id,poster_user_id,accepted_at,scheduled_at,amount_lkr,task_type,acceptance_source,conditions)
 SELECT t.task_id,NEW.student_user_id,t.poster_user_id,statement_timestamp(),t.scheduled_at,t.amount_lkr,
 CASE WHEN d.direct_task_id IS NULL THEN 'NORMAL' ELSE 'DIRECT' END,
 CASE WHEN d.direct_task_id IS NULL THEN 'POSTER_APPLICATION_ACCEPTED' WHEN d.counter_amount_lkr IS NULL THEN 'STUDENT_OFFER_ACCEPTED' ELSE 'POSTER_COUNTER_ACCEPTED' END,
 jsonb_build_object('title',t.title,'description',t.description,'locationAddress',t.location_address,'latitude',t.latitude,'longitude',t.longitude,'category',t.category,'skills',(SELECT jsonb_agg(skill) FROM task_skills WHERE task_id=t.task_id))
 FROM tasks t LEFT JOIN direct_tasks d ON d.task_id=t.task_id WHERE t.task_id=NEW.task_id;
 RETURN NEW;
END $$;
-- Deferred so the Direct Task link and ORM inserts are visible at transaction commit.
CREATE CONSTRAINT TRIGGER capture_task_commitment AFTER INSERT ON task_executions
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION capture_commitment();
CREATE TABLE application_withdrawals (
 withdrawal_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 application_id uuid NOT NULL REFERENCES task_applications(application_id), withdrawn_at timestamptz NOT NULL DEFAULT now()
);
CREATE FUNCTION capture_withdrawal() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.status='WITHDRAWN' AND OLD.status<>NEW.status THEN
 INSERT INTO application_withdrawals(application_id) VALUES(NEW.application_id);
 END IF; RETURN NEW;
END $$;
CREATE TRIGGER application_withdrawal_history AFTER UPDATE ON task_applications FOR EACH ROW EXECUTE FUNCTION capture_withdrawal();
ALTER TABLE task_cancellations ADD COLUMN category varchar(48), ADD COLUMN scheduled_at timestamptz,
 ADD COLUMN execution_stage varchar(24), ADD COLUMN student_user_id uuid REFERENCES uniwork_users(user_id),
 ADD COLUMN poster_user_id uuid REFERENCES uniwork_users(user_id);
ALTER TABLE task_cancellations ADD CONSTRAINT cancellation_category_check CHECK(category IS NULL OR category IN ('PERSONAL','EMERGENCY','TRANSPORTATION','PARTICIPANT_UNAVAILABLE','REQUIREMENTS_CHANGED','SAFETY','MUTUAL','OTHER'));
CREATE TABLE commitment_reviews (
 task_id uuid PRIMARY KEY REFERENCES tasks(task_id),
 responsibility varchar(32) NOT NULL DEFAULT 'UNRESOLVED' CHECK(responsibility IN ('UNRESOLVED','STUDENT','TASK_POSTER','EXTERNAL','SHARED','INSUFFICIENT_EVIDENCE')),
 review_requested boolean NOT NULL DEFAULT false, revision integer NOT NULL DEFAULT 0
);
INSERT INTO commitment_reviews(task_id) SELECT task_id FROM task_cancellations;
CREATE TABLE commitment_statements (
 statement_id uuid PRIMARY KEY, task_id uuid NOT NULL REFERENCES tasks(task_id),
 user_id uuid NOT NULL REFERENCES uniwork_users(user_id), kind varchar(24) NOT NULL CHECK(kind IN ('EXPLANATION','REVIEW_REQUEST','COMPLETION_DISAGREEMENT')),
 explanation varchar(2000) NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE commitment_decisions (
 decision_id uuid PRIMARY KEY, task_id uuid NOT NULL REFERENCES commitment_reviews(task_id),
 revision integer NOT NULL, responsibility varchar(32) NOT NULL CHECK(responsibility IN ('UNRESOLVED','STUDENT','TASK_POSTER','EXTERNAL','SHARED','INSUFFICIENT_EVIDENCE')), reason varchar(2000) NOT NULL,
 admin_clerk_id varchar(255) NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(task_id,revision)
);
CREATE TABLE task_completion_evidence (
 task_id uuid PRIMARY KEY REFERENCES tasks(task_id), student_reported_at timestamptz,
 poster_response varchar(16) CHECK(poster_response IN ('CONFIRMED','DISAGREED')),
 poster_responded_at timestamptz, explanation varchar(2000)
);
INSERT INTO task_completion_evidence(task_id,student_reported_at) SELECT task_id,completed_at FROM task_executions WHERE completed_at IS NOT NULL;
CREATE FUNCTION capture_completion() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.completed_at IS NOT NULL AND OLD.completed_at IS NULL THEN
 INSERT INTO task_completion_evidence(task_id,student_reported_at) VALUES(NEW.task_id,NEW.completed_at);
 END IF; RETURN NEW;
END $$;
CREATE TRIGGER completion_evidence AFTER UPDATE ON task_executions FOR EACH ROW EXECUTE FUNCTION capture_completion();
ALTER TABLE tasks ADD COLUMN republished_from_task_id uuid REFERENCES tasks(task_id);
CREATE UNIQUE INDEX one_republication_per_original ON tasks(republished_from_task_id) WHERE republished_from_task_id IS NOT NULL;
CREATE INDEX commitment_statements_task_time ON commitment_statements(task_id,created_at);
CREATE TABLE completion_review_decisions (
 decision_id uuid PRIMARY KEY, task_id uuid NOT NULL REFERENCES task_completion_evidence(task_id),
 outcome varchar(24) NOT NULL CHECK(outcome IN ('UNRESOLVED','CONFIRMED','DISPUTED','INSUFFICIENT_EVIDENCE')),
 reason varchar(2000) NOT NULL, admin_clerk_id varchar(255) NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
-- Published and agreed task terms are immutable; republishing creates a new identity.
CREATE FUNCTION protect_task_conditions() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF OLD.status<>'DRAFT' AND (NEW.title,NEW.description,NEW.amount_lkr,NEW.scheduled_at,NEW.location_address,NEW.latitude,NEW.longitude,NEW.category)
 IS DISTINCT FROM (OLD.title,OLD.description,OLD.amount_lkr,OLD.scheduled_at,OLD.location_address,OLD.latitude,OLD.longitude,OLD.category)
 THEN RAISE EXCEPTION 'Published task conditions cannot change'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER task_conditions_immutable BEFORE UPDATE ON tasks FOR EACH ROW EXECUTE FUNCTION protect_task_conditions();
