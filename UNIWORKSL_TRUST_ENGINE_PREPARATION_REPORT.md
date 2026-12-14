# UniWorkSL Trust Engine platform preparation

Implemented on 14 December 2026. This phase records evidence and human decisions; it introduces no reliability score, CAUP-RM formula, automatic penalty, AI attribution, or payment processing.

## 1. Existing capabilities reused

Reused pending-application withdrawal/reapplication, task ownership and persisted role checks, the shared normal/Direct Task execution lifecycle, Student completion and payment declaration, critical cancellation notifications, PIN cleanup, SafeTask revocation, synthetic after-start safety reports, Clerk Admin authorization, Admin audit events, task publishing validation, and the existing task form and dialog components.

The source audit remains a description of the earlier platform. This report records the subsequent changes rather than rewriting that historical audit.

## 2. New capabilities implemented

- Withdrawal events survive reapplication, with their own timestamps. Posters receive a withdrawal notification targeting Posted Tasks and the exact application. The task stays published. The target application is loaded directly, independently of list pagination, and displayed with its current status and withdrawal timestamps.
- Final acceptance creates one durable commitment per task with participants, acceptance time, agreed schedule and amount, normal/direct origin, acceptance source, and a JSON conditions snapshot. Direct counteroffer acceptance is distinguished from original-offer acceptance.
- Accepted/started cancellation stores category, explanation, initiator, participants, schedule and execution stage. It preserves the existing notification, PIN, safety and session handling. A cancellation creates an unresolved review record without inferring responsibility or forcing an investigation.
- Both participants can append private explanations and request review/correction. Decisions and revisions remain in append-only history. Admin decisions require a supporting reason and the revision the Admin last read; stale revisions are rejected. Participants are notified of decisions and corrections.
- Student-reported work completion remains immediate. Poster confirmation or disagreement is stored separately, with its timestamp and explanation. Completion disagreements have an Admin queue and append-only review outcomes. Payment receipt remains a separate Student declaration.
- Cancelled normal tasks expose Republish and Edit & Republish. Confirmation reuses previous conditions and accepts a new schedule; editing reuses the task form. Republishing creates and publishes a new task, records its predecessor, and copies no applications/executions/reviews/disputes. The original row is locked; a unique predecessor reference limits each cancelled task to one replacement and repeat requests return that replacement. A later cancelled replacement can itself be republished.
- Cancelled Direct Tasks direct Posters to a fresh offer; they cannot be republished through the normal-task API or silently reassign the previous Student.

## 3. Existing defects corrected

`PublicStudentService` no longer derives Student ratings from Student-authored Poster reviews. It returns zero rating/review count as the compatible no-rating representation, and public Student pages say “No Student ratings yet.” Valid Poster reviews, NIC Reviewed indicators, completion counts and tiers remain intact.

Direct acceptance actions now lock the offer row. Generated Direct Task titles respect the task title column length. Direct offer creation also respects active publishing restrictions through the existing identity gate.

## 4. Migration and data models

Only the additive [V25 migration](backend/src/main/resources/db/migration/V25__commitment_evidence.sql) was added; V1–V24 were not edited.

| Data | Storage |
| --- | --- |
| Agreed conditions and acceptance | `task_commitments`, one PK/FK per task |
| Repeated withdrawals | `application_withdrawals`, independent generated event IDs |
| Structured cancellation | Additional nullable context columns on `task_cancellations` |
| Current review summary | `commitment_reviews`, responsibility defaults to `UNRESOLVED`, review-request flag and revision |
| Participant statements | `commitment_statements`, explanation/review request/completion disagreement with actor and time |
| Responsibility revisions | `commitment_decisions`, unique task/revision and Admin actor/reason/time |
| Completion evidence | `task_completion_evidence`, Student report time and optional Poster response/time |
| Completion review revisions | `completion_review_decisions`, Admin outcome/reason/actor/time |
| Replacement lineage | `tasks.republished_from_task_id`, unique non-null predecessor |

A deferred PostgreSQL constraint trigger captures commitments from new execution records at commit, after Hibernate has flushed the Direct Task link and conditions. The same boundary therefore covers all three final acceptance paths. Withdrawal and completion triggers preserve their events even when the corresponding service writes are flushed at transaction end. A task trigger rejects changes to published/agreed title, description, amount, schedule, location and category; existing service rules also prevent skill edits after publication.

Existing executions receive historical commitment rows with unknown acceptance time, agreed conditions, schedule, amount and origin explicitly left unavailable. Existing known `completed_at` values can be retained as Student completion evidence. No historical responsibility or missing withdrawal timestamp is fabricated. Existing cancellation context fields remain nullable for historical records.

## 5. Lifecycle and cancellation behavior

Applying states willingness to undertake the specified work if selected; the mobile marketplace and task detail explain this. The existing Poster selection is still final acceptance. Direct offer and counteroffer acceptance retain their existing steps.

Cancellation categories are PERSONAL, EMERGENCY, TRANSPORTATION, PARTICIPANT_UNAVAILABLE, REQUIREMENTS_CHANGED, SAFETY, MUTUAL and OTHER. Older clients sending only `reason` remain compatible and map to OTHER. No reason or initiator automatically assigns fault. Safety cancellation never waits for review.

A responsibility request marks the case as requiring attention while retaining its current decision and previous revisions. Admin decisions can retain UNRESOLVED or INSUFFICIENT_EVIDENCE. The responsibility queue is distinct from payment and safety queues; the task identifier provides the relationship to those existing records.

Completion evidence states are STUDENT_REPORTED, MUTUALLY_CONFIRMED and DISPUTED. A Poster response is recorded once, and subsequent Admin review outcomes are additional evidence rather than rewrites of either party's original declaration. Student completion, achievements and existing payment complaints are not blocked by missing Poster action.

## 6. APIs, services and UI

The [evidence service](backend/src/main/java/lk/uniwork/task/CommitmentEvidenceService.java) and [controller](backend/src/main/java/lk/uniwork/task/CommitmentEvidenceController.java) provide:

| API | Purpose |
| --- | --- |
| `GET /api/v1/tasks/{id}/evidence` | Participant-only conditions, cancellation, statements, decisions and completion evidence |
| `POST /api/v1/tasks/{id}/evidence/statements` | Append explanation or review request |
| `GET /api/v1/applications/{id}/withdrawals` | Owner/Poster-only withdrawal history |
| `GET /api/v1/poster/applications/{id}` | Exact owned application for notification navigation |
| `GET /api/v1/poster/tasks/{id}/republication` | Eligibility, explanation and existing replacement |
| `POST /api/v1/poster/tasks/{id}/republish` | Atomic creation and publication of a replacement |
| `POST /api/v1/poster/tasks/{id}/completion-confirmation` | Record Poster confirmation or disagreement |
| `GET /api/v1/admin/commitment-reviews?state=PENDING|RESOLVED|ALL&page=0` | Paginated cancellation review queue |
| `GET /api/v1/admin/commitment-reviews/{id}` | Private Admin evidence detail |
| `POST /api/v1/admin/commitment-reviews/{id}/decisions` | Append responsibility decision/correction with expected revision |
| `GET /api/v1/admin/completion-disagreements?page=0` | Completion disagreement queue |
| `POST /api/v1/admin/completion-disagreements/{id}/decisions` | Append completion review outcome |

New web components include [republication](apps/web/src/features/dashboard/republish-task.tsx), [participant evidence](apps/web/src/features/dashboard/commitment-panel.tsx), [notification target application](apps/web/src/features/dashboard/withdrawn-application.tsx), and [Admin Commitment Reviews](apps/web/src/features/admin/commitment-reviews-page.tsx). Existing dashboard task details, Posted Tasks, notifications, task form and Admin sidebar integrate them.

The mobile [evidence component](apps/mobile/src/components/commitment-evidence.tsx) is connected to cancelled/completed task details and the completion screen. Accepted-task cancellation offers structured categories and an explanation. Existing task notifications navigate participants to the same task record, including after cancellation/completion. Contract types were added in [api-contracts](packages/api-contracts/src/index.ts).

## 7. Evidence available for future research

Future Java integration can consume commitments as the single unit of accepted work, withdrawal events as pre-commitment behavior, contextual cancellations as unadjudicated statements, versioned human responsibility decisions, and independent completion/payment declarations. Deduplicate by task and source record, not by counting notification/safety/report rows as separate failures. An after-start cancellation still generates a safety report describing the same incident.

Identity review, achievement tier, completion volume, safety signals and Poster star reviews are separate platform indicators. None is converted into a reliability score by this change.

## 8. Verification and actual results

- Backend suite: **109 tests, 0 failures, 0 errors, 4 skipped** (105 executed), including two real PostgreSQL evidence tests, six evidence-service tests and the new controller security test. Existing opt-in integration tests account for the four skips.
- Real PostgreSQL tests validate repeated withdrawal history without cancelling the task, normal acceptance snapshot, deferred Direct Task counteroffer source, one commitment per task, immutable agreed terms, completion declaration, initial unresolved responsibility, and decision/correction persistence through the actual JDBC service.
- Web tests: **79 passed across 27 files**. Added republication tests and updated the Posted Tasks regression test for eligible cancellation actions.
- Mobile tests: **17 passed across 6 suites**.
- Shared contracts build, web/mobile TypeScript checks, and web/mobile lint: passed. Web lint retains four existing `no-img-element` warnings.
- Next.js production build: passed, including compilation, TypeScript and route generation.
- `git diff --check`: passed.

Backend testing used Java 21, offline Maven resolution and Mockito's Java agent because this environment prevents dynamic agent attachment. Initial sandbox file-lock/agent failures were resolved for the final successful runs. The opt-in database tests use `UNIWORK_EVIDENCE_TEST_DB_URL` against a disposable PostgreSQL schema and roll back their fixtures.

The non-spatial migration sequence was applied to a disposable local database. V3/PostGIS and V11/spatial-index validation were excluded because the installed local PostgreSQL does not provide PostGIS. No production database, deployed Clerk/R2 integration, physical device, browser interaction or APK was exercised. The existing live integration configuration is not reported as newly verified.

## 9. Remaining limitations and technical risks

- Historical acceptance terms/times and earlier withdrawal events cannot be reconstructed reliably. Their absence remains explicit.
- One replacement per cancelled task is intentional duplicate prevention. Independent additional work should use normal task creation or a new direct offer.
- Concurrent requests are controlled by task/offer row locks, unique commitment/republication constraints, single Poster completion response and Admin revision checks. Automated contention/load testing was not performed.
- Completion review outcomes are preserved as additional human evidence; they do not rewrite original declarations or automatically change completion counts or task status.
- The Admin queue lists 30 records per page. Participant evidence history is currently returned together for an individual task; unusually long discussions could eventually need pagination.
- Notifications use the existing database notification system and client polling; immediate persistence does not promise real-time device push delivery.
- Cancellation explanations are visible to both participants and Admins. Public profile APIs receive no new private evidence. Supporting-document uploads and evidence verification are outside this phase.
- Database triggers are part of the evidence boundary. Future lifecycle imports and alternate write paths must preserve their behavior; any future event publisher should consume these canonical records rather than duplicate them.

## 10. Manual deployment steps

1. Review and back up the target database under the existing deployment process.
2. Apply V25 through Flyway with the backend release. Existing migration checksums must remain unchanged. Verify PostGIS/spatial migrations on the actual PostGIS-enabled target; the local non-spatial check does not replace that gate.
3. Deploy the matching API, rebuild shared contracts, and deploy the web/mobile source updates through the existing workflow. No new environment secrets or services are required.
4. Smoke-test normal selection and both direct acceptance paths, withdrawal/reapplication notification targeting, cancellation from both roles, Poster completion response, responsibility correction, and republication using test accounts.
5. Confirm participant privacy and Admin-only decision endpoints in the deployed environment. Historical records should display unavailable evidence rather than inferred acceptance times or responsibility.

No commit, push, deployment, existing-data deletion or APK build was performed.
