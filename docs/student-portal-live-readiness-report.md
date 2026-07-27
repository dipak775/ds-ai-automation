# Student Portal Live Readiness Report

Date/time: 2026-07-19 12:26:46 +05:30

## Phase 10 Decision

Readiness decision: `NEEDS_INITIAL_PORTAL_SETUP`

Reason: central Courses exist, but there are no central Students, StudentAccounts, Enrollments, learning content, questions, attempts or results available for a manual authenticated Student Portal test.

## Builds

- Backend syntax checks: passed for Student Portal integration files.
- Admin CRM build: passed.
- Public Website build: passed.
- Student Portal build: passed.

## Backend Health Result

- `GET http://localhost:5000/api/health`: `200`
- Response status field: `ok`

## Expected 401 Checks

- `GET /api/v1/student/profile`: `401`
- `GET /api/v1/student/courses`: `401`
- `GET /api/v1/admin/results`: `401`

Expected 401 responses are security passes for unauthenticated protected routes.

## Aggregate Database Counts

### Central Business Data

| Metric | Count |
|---|---:|
| Student count | 0 |
| Active Student count | 0 |
| Students with courseId count | 0 |
| Students missing courseId count | 0 |
| Students with phone count | 0 |
| Students missing/invalid normalized 10-digit phone count | 0 |
| Duplicate normalized-phone group count | 0 |
| Total Students affected by duplicate normalized-phone groups | 0 |
| Course count | 26 |
| Active Course count | 17 |
| Payment count | 4 |

### Portal Data

| Metric | Count |
|---|---:|
| StudentAccount count | 0 |
| Active StudentAccount count | 0 |
| Disabled StudentAccount count | 0 |
| Enrollment count | 0 |
| Active Enrollment count | 0 |
| Revoked Enrollment count | 0 |
| Suspended Enrollment count | 0 |
| Expired Enrollment count | 0 |
| CourseModule count | 0 |
| Active CourseModule count | 0 |
| Chapter count | 0 |
| Active Chapter count | 0 |
| Note count | 0 |
| Published Note count | 0 |
| Question count | 0 |
| Active Question count | 0 |
| ExamAttempt InProgress count | 0 |
| ExamAttempt Submitted count | 0 |
| ExamAttempt Expired count | 0 |
| Result count | 0 |
| Results without matching ExamAttempt count | 0 |
| StudentAccounts without matching Student count | 0 |
| Enrollments without matching Student count | 0 |
| Enrollments without matching Course count | 0 |
| Duplicate StudentAccount-per-Student group count | 0 |
| Duplicate Enrollment student+course group count | 0 |

## Readiness Flags

| Flag | Value |
|---|---|
| HAS_STUDENTS | false |
| HAS_COURSES | true |
| HAS_PORTAL_ACCOUNTS | false |
| HAS_ACTIVE_ENROLLMENTS | false |
| HAS_LEARNING_CONTENT | false |
| HAS_ACTIVE_QUESTIONS | false |
| READY_FOR_STUDENT_LOGIN_TEST | false |
| READY_FOR_NOTE_TEST | false |
| READY_FOR_EXAM_TEST | false |

## Public Website to Student Portal Check

- Public Website dev server responded at its configured development port.
- Student Portal dev server responded at `http://localhost:5176`.
- Public Website served source contains `Student Login`.
- Public Website served source contains `http://localhost:5176` when no production override is supplied.
- Public Website served source does not call `/api/v1/student`.
- Student Portal served login source contains `Student Login`.
- Student Portal login source contains no signup wording.
- Student Login is linked by same-tab anchor, not iframe or internal Public Website routing.

## CORS Review

Current backend uses `app.use(cors())`.

No CORS code was changed in this phase. Production should replace broad/default CORS with an environment-configurable allowlist for the actual Public Website, Admin CRM and Student Portal origins.

## Legacy ExamApp Entity Map

| Legacy entity | Central target | Recommended action |
|---|---|---|
| Legacy User | StudentAccount or Admin User, depending on reviewed role | Do not directly migrate as authentication authority. Recreate Student Portal access through Admin-controlled StudentAccount. |
| Legacy Student | Central Student | Match/review against central Student; do not duplicate automatically. |
| Legacy Payment | Central Payment as historical finance only | Do not migrate into authorization. Payment must not grant access. |
| Legacy Subject | CourseModule after Course mapping | Map only after choosing the central Course. |
| Legacy chapter representation | Chapter | Legacy chapters appear as strings under Subject classes; convert only after CourseModule mapping. |
| Legacy Note / OldNote | Note | Transform after Course, Module and Chapter mapping. |
| Legacy Question / OldQuestion | Question | Transform with option/answer validation and answer sanitization. |
| Legacy Result | Result or historical result archive | Optional historical import only after Student and attempt mapping policy is approved. |
| Legacy Code content | Note or future Code model | Review for conversion into Note content or a future dedicated Code model. |

## Recommended Next Phase

Recommended next action: `initial portal data setup`

Minimum setup before manual authenticated E2E:

1. Create or confirm at least one central Student.
2. Create or activate that Student's StudentAccount.
3. Grant an Enrollment to an active Course.
4. Add at least one CourseModule, Chapter and published Note.
5. Add active Questions for exam testing if exam flow is in scope.

## Test Limitations

- No authenticated Admin or Student HTTP requests were made.
- No browser automation login was performed.
- No Exam was started or submitted.
- No live Student record, Portal account, Enrollment, learning content, Question or Result was created.
- Existing running dev servers were used read-only where available.

## Database Safety Confirmation

The audit script used read-only database operations only and did not call write, deletion, index synchronization, seed or migration operations. No database mutation occurred during this phase.
