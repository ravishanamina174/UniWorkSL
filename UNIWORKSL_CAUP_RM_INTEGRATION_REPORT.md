# UniWorkSL Phase 06 · CAUP-RM integration

14 December 2026 · Local implementation and verification

## 1. Implementation summary

The existing Spring Boot application now derives a separate commitment reliability assessment for each participant. The index supports human decisions. It has no effect on matching, ranking, selection, enforcement, eligibility, payments, ratings or achievements.

The preparation audit and report were checked against V25 and the task services. Both acceptance paths insert an execution. A deferred trigger snapshots the agreement at commit, including the Direct Task link. Cancellation records preserve stage and schedule. A completion timestamp alone establishes a Student report. Cancellation reviews have a revision pointer, while completion decisions are time ordered. Those differences determine how the worker selects evidence.

## 2. Model

For each participant, sum positive contributions S, established adverse weights F and maximum unresolved adverse weights U. The Beta(1,1) prior gives

```
lower = 100 × (S + 1) / (S + F + U + 2)
upper = 100 × (S + 1) / (S + F + 2)
responsibility uncertainty = upper − lower
```

The lower scenario attributes all unresolved weight to the participant. The upper scenario exempts it. At U = 0 the bounds coincide. There is no midpoint substitution. Java doubles and PostgreSQL float8 retain calculation precision, with rounding to two decimal places for display only. These index points describe alternative findings. They provide neither a statistical confidence interval nor a calibrated forecast.

## 3. Evidence rules

| Recorded outcome for this participant | S | F | U |
|---|---:|---:|---:|
| Student report and Poster confirmation, or report and successful Admin resolution | 1 | 0 | 0 |
| Attributable cancellation more than 24 hours early | 0 | 0.5 | 0 |
| Attributable cancellation exactly 24 hours before start or later, including after start | 0 | 1 | 0 |
| Unresolved or insufficient evidence with known timing | 0 | 0 | 0.5 early, otherwise 1 |
| External circumstances or other participant responsible | 0 | 0 | 0 |
| Missing timing context, unconfirmed, reported only or disputed completion | 0 | 0 | 0 |

STARTED and ONGOING override the clock. Otherwise compare cancellation time with the commitment schedule, falling back to the preserved cancellation schedule. A missing stage or required schedule yields MISSING_CONTEXT. A cancellation takes precedence over completion. The latest completion finding controls a reviewed report. A review request alone leaves an existing finding in force.

Two platform adaptations matter. SHARED is an explicit finding against both participants and gives each the full applicable weight. Ambiguity remains unresolved. Positive evidence requires confirmation or successful adjudication, so a unilateral report cannot increase either index. Withdrawals, declines and republication alone create no commitment. Acceptance of a new task starts independent evidence.

## 4. Parameters and availability

Default version `CAUP-RM/1.0-24h-min3`. Caup centralizes priors, weights, timing and minimum. Change `reliability.hours` or `reliability.minimum` with positive integers. Both appear in the version. Bump the base version for other model changes. Keep all instances on matching settings.

Count successful commitments plus the number of attributable cancellations, including half-weight cases. F is a weight, so using F as a count would undercount early cancellations. Neutral and unresolved events cannot unlock the number. Below three informative cases the UI displays “Building reliability — insufficient commitment history.” Even a narrow range can reflect little history.

## 5. Architecture and database

V26 adds four tables. The existing source tables remain authoritative.

- `reliability_queue` coalesces work by user and indexes due time.
- `reliability_evidence` stores one current row per user and commitment, with participant role, reason, S/F/U, decision reference, version, revision and change time.
- `reliability_assessments` stores totals, bounds, width, counts, status, version and last material calculation time. S also counts confirmed successes.
- `reliability_history` snapshots changed evidence and assessments. Its user, kind and sequence index supports recent history. Source decisions remain independently auditable.

The pure Java model can be reused independently of HTTP and persistence. The worker queries current facts by participant, joins the current cancellation revision and selects the latest completion review. New completion decisions use the database clock after acquiring the existing review lock so a transaction that waited uses its insertion time. No separate runtime or messaging infrastructure is required.

## 6. Recalculation and corrections

Source triggers enqueue both parties in sorted order inside the source transaction. A rollback also rolls back the request. Spring polls committed work every three seconds by default (`reliability.poll-ms`). Each pass handles up to 12 users, one transaction each, using FOR UPDATE SKIP LOCKED. Concurrent writes for the same user can briefly wait on the queue row and enqueue again after processing. The derived calculation runs separately from cancellation and SafeTask operations.

The worker reconstructs totals from canonical rows and batches writes in groups of 100. Conditional upserts replace changed contributions and preserve unchanged revisions. The worker acknowledges the queue item in the same transaction. Failed work rolls back and retries after 30 seconds. A minute reconciliation pass queues up to 100 outdated versions. Rapid successive decisions may coalesce into one processed snapshot. Source decisions retain the intervening findings.

Reads check the queue and version alongside persisted assessments. Pending work yields UPDATING with hidden numbers. No profile request invokes the calculator. A client already on screen can retain its last response until refresh, normally 15 seconds for details or 30 seconds for summaries. Refresh failures show unavailable.

## 7. API and interfaces

- Authenticated POST `/api/v1/reliability/summaries` accepts scope and up to 200 UUIDs. STUDENT allows Posters to see discoverable or associated Students. TASK allows Students to see a published task or one they applied to. OFFER checks the recipient. Results are keyed by requested reference and expose only status and eligible bounds. This shared batch call keeps existing public responses unchanged and avoids a request per card.
- GET `/api/v1/reliability/me?page=0` returns personal counts and 20 recent evidence revisions per page. Web and mobile My Reliability sections link to task review screens.
- GET `/api/v1/admin/reliability/{id}?page=0` adds assessment revisions. Commitment Reviews shows both parties, weights, decision references, version and timestamps. Admins correct source findings through the existing workflow.
- Web includes applications, decision dialogs, application notifications, selected Students, category results, saved profiles and Direct Task offers. Mobile includes marketplace detail, task detail and active offers. Shared labels distinguish range, single index, insufficient history, updating, unavailable and disabled states. Mobile discovery cards remain unchanged.

## 8. Historical initialization

V26 queues distinct participants from existing commitments. The normal bounded worker handles initial processing and retries. Legacy execution records without agreement details remain eligible only for supported facts. No timestamps, findings or confirmations are inferred. Reprocessing the same records preserves current values and history. Synthetic fixtures belong only in a disposable test database.

## 9. Privacy and fairness

The reliability module ignores narratives, initiator, acknowledgement, GPS, safety allegations, unestablished payment disputes, identity checks, profile attributes, badges, saved counts and star ratings. Public pages have no reliability lookup. The API uses authenticated role checks and the existing Admin rule. There is no score editing endpoint or automated sanction.

“Reliability reflects recorded task commitments. It is not a guarantee of personal safety or future behavior.”

## 10. Research comparison

No original Python notebook or synthetic dataset was located in the workspace. Direct prototype parity remains unverified. An independent Python 3 evaluation of `900/(10+F+U), 900/(10+F)` for eight successes agreed with the Java assertions.

| Two cancellations | F | U | Python bounds | Java bounds |
|---|---:|---:|---|---|
| Attributable late | 2 | 0 | 75–75 | 75–75 |
| Attributable early | 1 | 0 | 81.8181818…–81.8181818… | 81.8181818…–81.8181818… |
| Exempt | 0 | 0 | 90–90 | 90–90 |
| Unresolved late | 0 | 2 | 75–90 | 75–90 |

## 11. Verification performed

- Java 21 Maven test suite with both evidence and reliability opt-ins enabled on isolated local PostgreSQL. 113 total, 109 passed, four skipped, zero failures or errors. Skips were two Admin service tests, one feedback repository test and one marketplace repository test.
- V26 SQL was applied directly to the prepared disposable schema. The local setup omitted PostGIS V3 and the V11 geographic index. This was a targeted relational check, with no complete Flyway/PostGIS startup verification.
- Model tests covered the four scenarios, threshold boundaries, new users, both roles, shared findings, incomplete evidence and completion disputes. PostgreSQL tests exercised normal and Direct Task commitments, rollback and retry, concurrent drains, duplicate work, reversible corrections, privacy, restricted scope, disabled presentation and one summary SQL call for 200 references after mocked identity lookup. MockMvc checked unauthenticated access, Admin denial and empty batch validation.
- Shared contracts built. Web Vitest passed 80 tests and mobile Jest passed 18. Both TypeScript checks and ESLint runs passed with four existing web image warnings. Next.js production build passed. The posted-task test now targets the cancelled task link because a republish heading can contain identical text.

## 12. Limitations

These are functional checks. There is no validation of predictive performance, statistical calibration, fairness across populations or superiority over other methods. Weights, shared handling and visibility threshold need empirical study. Confirmation patterns and review access may introduce bias.

Worker cost grows with one participant’s history. Measure queue age, lock waits, history growth and idle polling cost on Neon before scaling. A single batch query count is not a production latency benchmark. Large migrations, overlapping source writes under load, live Clerk, R2, PostGIS, hosted infrastructure, device behavior and visual accessibility across themes remain unverified.

## 13. Deployment and manual checks

1. Back up the database. In staging use the normal PostgreSQL/PostGIS Flyway sequence through V26 and Java 21. Start with `RELIABILITY_VISIBLE=false` to hide presentation while processing. Verify schema, scheduler, logs and decreasing queue depth. Keep calculations enabled when hiding the feature.
2. Inspect representative legacy cases against source records. To request a targeted rebuild, bind the affected UUID in `INSERT INTO reliability_queue(user_id) VALUES (?) ON CONFLICT(user_id) DO UPDATE SET due_at=now()`. Use the same model version across workers.
3. Build shared contracts, update the API and both clients, then enable presentation with `RELIABILITY_VISIBLE=true` and restart the backend. Verify role isolation, no public disclosure, dark and light themes, slow requests and offline recovery. Hide again via the flag if needed.
4. To repeat database tests use only a dedicated disposable V26 schema with the test role `uniwork_test`. Set `UNIWORK_EVIDENCE_TEST_DB_URL` and `UNIWORK_RELIABILITY_TEST_DB_URL` to its JDBC URL before running Maven tests. Fixtures commit and workers drain that schema. Never point these tests at a shared environment.

### University demonstration

Use isolated test accounts. Pause after each step until the queue clears and refresh the profiles.

1. Show the building state. Accept and mutually confirm eight tasks, including a Direct Task. Both profiles should show 90.
2. Cancel two further accepted commitments within 24 hours of their agreed starts. Leave responsibility pending. Both profiles should show 75–90.
3. In Commitment Reviews, record STUDENT for both cases with supporting reasons. The Student should show 75 and the Poster 90.
4. Correct both findings to EXTERNAL. The Student should return to 90. Show the original and corrected decisions, the changes from U to F to zero, and ten current evidence rows per participant. Requeue once and confirm no extra revisions.

## 14. Source map

- `backend/src/main/java/lk/uniwork/reliability/{Caup,ReliabilityWorker,ReliabilityController}.java`
- `backend/src/main/java/lk/uniwork/task/CommitmentEvidenceService.java`
- `backend/src/main/resources/db/migration/V26__reliability.sql`
- `backend/src/test/java/lk/uniwork/reliability/{CaupTest,ReliabilityDatabaseTest,ReliabilitySecurityTest}.java`
- `packages/api-contracts/src/index.ts`
- `apps/web/src/features/dashboard/{reliability,reliability.test,dashboard-pages,profile-pages,student-categories-page,withdrawn-application,posted-tasks.test}.tsx`
- `apps/web/src/features/admin/commitment-reviews-page.tsx`
- `apps/mobile/src/components/reliability.tsx`, `apps/mobile/src/lib/__tests__/reliability.test.ts`
- `apps/mobile/src/app/(student)/(tabs)/{marketplace,direct-tasks,profile}.tsx` and `apps/mobile/src/app/(student)/task/[taskId].tsx`
