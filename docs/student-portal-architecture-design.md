# 1. Decision Summary

Option B is final: keep the Student Portal as a separate frontend, migrate the required ExamApp learning capabilities into the existing central backend, and keep the existing central MongoDB as the single source of truth.

ExamApp is a reference source only. Its independent User, Student and Payment collections must not remain authorities for portal identity, enrollment, payment, notes, exams or results.

The central system will preserve three separate concepts:

- `User`: existing admin CRM login identity. Remains admin-only.
- `Student`: existing institute/student business record. Remains the operational CRM record.
- `StudentAccount`: new student portal login identity. One-to-one with `Student`.

Portal learning authorization is based only on `Enrollment` records. Payment state must never automatically grant access. Admin can grant, suspend, expire or revoke access regardless of whether payment is Pending, Partial or Paid.

# 2. Existing Compatibility Constraints

The design must not break or replace the following existing behavior:

- Existing admin login through `/api/auth/login`.
- Existing admin JWT middleware behavior for CRM routes.
- Existing CRM student CRUD under `/api/students`.
- Existing course CRUD under `/api/courses`.
- Existing payment CRUD under `/api/payments`.
- Existing certificate logic that reads `Student.course`, `Student.courseDuration`, `Student.examStatus`, `Student.attendancePercentage`, `Student.totalFee`, `Student.paidAmount` and `Student.feeStatus`.
- Existing public course APIs under `/api/v1/public/*`.
- Existing public website enquiry, demo booking and admission forms.
- Existing `Student.courseId` and `Student.course` fields during the transition.

New portal APIs must use non-conflicting namespaces:

- Student Portal: `/api/v1/student/*`
- Admin/CRM portal management: `/api/v1/admin/*`

The existing `User` model must not be extended into a mixed admin/student identity store in the initial implementation.

# 3. Identity and StudentAccount Design

Proposed model: `StudentAccount`.

Purpose: authenticate a student into the separate Student Portal and link that login identity to exactly one central `Student` business record.

Fields:

- `student`: ObjectId, required, ref `Student`, unique. Enforces one account per student.
- `phoneNormalized`: String, required, unique, indexed. Login identifier.
- `passwordHash`: String, required. Never returned through any API.
- `status`: String enum `Active`, `Disabled`, default `Active`.
- `lastLoginAt`: Date, optional.
- `passwordChangedAt`: Date, optional, set when Admin creates or changes password.
- `failedLoginCount`: Number, default `0`.
- `lastFailedLoginAt`: Date, optional.
- `lockedUntil`: Date, optional. Enables brute-force throttling without adding a separate lockout model.
- `createdBy`: ObjectId, optional, ref `User`.
- `updatedBy`: ObjectId, optional, ref `User`.
- timestamps: enabled.

Unique indexes:

- `{ student: 1 }`, unique.
- `{ phoneNormalized: 1 }`, unique.

One-to-one enforcement:

- A `StudentAccount.student` value must be unique.
- A `StudentAccount.phoneNormalized` value must be unique.
- Admin account creation must reject a student that already has an account.
- Admin account creation must reject a normalized phone already assigned to another account.

Phone normalization rule:

- Convert input to string.
- Trim whitespace.
- Remove spaces, hyphens, parentheses and other non-digit characters.
- For Indian numbers, if the result has 10 digits, store those 10 digits.
- If the result starts with country code `91` and has 12 digits, strip the leading `91` and store the final 10 digits.
- Reject values that do not normalize to exactly 10 digits in Phase 1.

Safe public student serializer:

- `id`: Student id.
- `name`.
- `phoneMasked`: masked phone, for example final 4 digits only.
- `email`: optional.
- `status`: account status.
- `lastLoginAt`.

Safe admin serializer:

- `id`: StudentAccount id.
- `student`: minimal student object `{ id, name, phone, email, course, feeStatus }`.
- `phoneNormalized`.
- `status`.
- `lastLoginAt`.
- `passwordChangedAt`.
- `failedLoginCount`.
- `lockedUntil`.
- `createdAt`.
- `updatedAt`.

Fields that must never leave the server:

- `passwordHash`.
- Password input values.
- Raw JWT signing material.
- Any reset token fields if introduced later.
- Internal password comparison result.

# 4. Enrollment and Access Policy

Proposed model: `Enrollment`.

Purpose: the sole authorization source for Student Portal learning content.

Fields:

- `student`: ObjectId, required, ref `Student`, indexed.
- `course`: ObjectId, required, ref `Course`, indexed.
- `status`: String enum `Active`, `Suspended`, `Expired`, `Revoked`, default `Active`.
- `notesEnabled`: Boolean, default `true`.
- `examEnabled`: Boolean, default `false`.
- `accessStartDate`: Date, optional.
- `accessEndDate`: Date, optional.
- `grantedBy`: ObjectId, required, ref `User`.
- `grantedAt`: Date, required, default current date.
- `revokedBy`: ObjectId, optional, ref `User`.
- `revokedAt`: Date, optional.
- `revokeReason`: String, optional, max recommended 500 chars.
- `adminNote`: String, optional, max recommended 1000 chars.
- timestamps: enabled.

Indexes:

- `{ student: 1, course: 1 }`, unique.
- `{ student: 1, status: 1 }`.
- `{ course: 1, status: 1 }`.
- `{ accessEndDate: 1 }`.

Access states:

- `Active`: eligible if dates and related records also allow access.
- `Suspended`: temporarily blocked; can be reactivated by Admin.
- `Expired`: access window ended; blocked unless Admin extends/reactivates.
- `Revoked`: intentionally removed; blocked unless Admin creates/reactivates according to policy.

Date-based access rules:

- If `accessStartDate` exists and is in the future, access is denied.
- If `accessEndDate` exists and is before the request time, access is denied and may be treated as effectively expired.
- Date checks are enforced on every protected learning request.

Notes permission:

- Student must have a valid active enrollment for the note's course.
- `notesEnabled` must be `true`.
- The note must be active/published.

Exam permission:

- Student must have a valid active enrollment for the exam course.
- `examEnabled` must be `true`.
- The question set/chapter must belong to the enrolled course.

Admin grant workflow:

- Admin selects an existing `Student`.
- Admin selects a central `Course`.
- Admin may review payment/fee information, but payment status does not decide access.
- Admin creates or updates an `Enrollment` with status, notes permission, exam permission and optional access dates.

Admin revoke workflow:

- Admin sets `status` to `Revoked`.
- Server sets `revokedBy`, `revokedAt` and stores optional `revokeReason`.
- Student Portal access stops immediately.

Inactive Student or Course behavior:

- If `Student.status` is not `Active`, portal learning access is denied even if enrollment is active.
- If `Course.status` is not `Active` or `Course.active` is `false`, portal learning access is denied.
- Admin may retain the enrollment record for audit/history.

Payment behavior:

- `Pending`, `Partial` and `Paid` may be shown to Admin as context.
- Payment state must never automatically create, activate, suspend or revoke an enrollment.
- Enrollment remains the only authorization source.

# 5. Learning Content Hierarchy

Hierarchy:

`Course -> CourseModule -> Chapter -> Note -> Question`

Names can be stored for display and search. Authorization must use ObjectId references, not names.

Proposed model: `CourseModule`.

Fields:

- `course`: ObjectId, required, ref `Course`, indexed.
- `title`: String, required.
- `description`: String, optional.
- `order`: Number, default `0`.
- `status`: String enum `Draft`, `Published`, `Archived`, default `Draft`.
- `active`: Boolean, default `true`.
- timestamps: enabled.

Indexes:

- `{ course: 1, order: 1 }`.
- `{ course: 1, status: 1, active: 1 }`.

Delete/archive behavior:

- Prefer archive by setting `status: Archived` or `active: false`.
- Hard delete should be blocked if chapters, questions, attempts or results reference it.

Proposed model: `Chapter`.

Fields:

- `course`: ObjectId, required, ref `Course`, indexed.
- `module`: ObjectId, required, ref `CourseModule`, indexed.
- `title`: String, required.
- `description`: String, optional.
- `order`: Number, default `0`.
- `status`: String enum `Draft`, `Published`, `Archived`, default `Draft`.
- `active`: Boolean, default `true`.
- timestamps: enabled.

Indexes:

- `{ course: 1, module: 1, order: 1 }`.
- `{ module: 1, status: 1, active: 1 }`.

Delete/archive behavior:

- Prefer archive.
- Hard delete should be blocked if notes, questions, attempts or results reference it.

Proposed model: `Note`.

Fields:

- `course`: ObjectId, required, ref `Course`, indexed.
- `module`: ObjectId, required, ref `CourseModule`, indexed.
- `chapter`: ObjectId, required, ref `Chapter`, indexed.
- `title`: String, required.
- `content`: String, optional.
- `attachments`: Array of objects, optional, with `label`, `url`, `type`.
- `order`: Number, default `0`.
- `status`: String enum `Draft`, `Published`, `Archived`, default `Draft`.
- `active`: Boolean, default `true`.
- `createdBy`: ObjectId, optional, ref `User`.
- `updatedBy`: ObjectId, optional, ref `User`.
- timestamps: enabled.

Indexes:

- `{ course: 1, chapter: 1, status: 1, active: 1 }`.
- `{ chapter: 1, order: 1 }`.

Delete/archive behavior:

- Prefer archive.
- Student APIs return only active, published notes.

Proposed model: `Question`.

Fields:

- `course`: ObjectId, required, ref `Course`, indexed.
- `module`: ObjectId, required, ref `CourseModule`, indexed.
- `chapter`: ObjectId, required, ref `Chapter`, indexed.
- `type`: String enum `MCQ`, `FillBlank`, `Long`, `Code`, required.
- `prompt`: String, required.
- `options`: Array of strings, optional for MCQ.
- `correctAnswer`: Mixed or String, required for auto-scored types. Never sent to Student Portal.
- `explanation`: String, optional. Admin-only by default; student visibility controlled by result feedback policy.
- `points`: Number, default `1`.
- `difficulty`: String enum `Easy`, `Medium`, `Hard`, optional.
- `status`: String enum `Draft`, `Published`, `Archived`, default `Draft`.
- `active`: Boolean, default `true`.
- `createdBy`: ObjectId, optional, ref `User`.
- `updatedBy`: ObjectId, optional, ref `User`.
- timestamps: enabled.

Indexes:

- `{ course: 1, module: 1, chapter: 1, status: 1, active: 1 }`.
- `{ type: 1 }`.

Delete/archive behavior:

- Prefer archive.
- Hard delete should be blocked if any `ExamAttempt` references the question.

# 6. Secure Exam and Result Design

Question and ExamAttempt should be separate models.

Reason:

- `Question` is reusable content controlled by Admin.
- `ExamAttempt` is a per-student immutable exam session snapshot.
- Attempts must store selected question IDs and submission state so students cannot alter scope during submission.
- Results must link to the attempt that was actually served.

Proposed model: `ExamAttempt`.

Fields:

- `student`: ObjectId, required, ref `Student`, indexed.
- `studentAccount`: ObjectId, required, ref `StudentAccount`.
- `enrollment`: ObjectId, required, ref `Enrollment`, indexed.
- `course`: ObjectId, required, ref `Course`, indexed.
- `module`: ObjectId, optional, ref `CourseModule`.
- `chapter`: ObjectId, optional, ref `Chapter`.
- `questionIds`: Array of ObjectId refs `Question`, required.
- `status`: String enum `InProgress`, `Submitted`, `Expired`, `Cancelled`, default `InProgress`.
- `startedAt`: Date, required, default current date.
- `expiresAt`: Date, required.
- `submittedAt`: Date, optional.
- `answers`: Array of objects with `question`, `selectedAnswer`, `isCorrect`, `pointsAwarded`.
- `score`: Number, optional.
- `totalPoints`: Number, optional.
- timestamps: enabled.

Indexes:

- `{ student: 1, course: 1, createdAt: -1 }`.
- `{ enrollment: 1, status: 1 }`.
- `{ expiresAt: 1 }`.

Proposed model: `Result`.

Fields:

- `student`: ObjectId, required, ref `Student`, indexed.
- `studentAccount`: ObjectId, required, ref `StudentAccount`.
- `enrollment`: ObjectId, required, ref `Enrollment`, indexed.
- `course`: ObjectId, required, ref `Course`, indexed.
- `module`: ObjectId, optional, ref `CourseModule`.
- `chapter`: ObjectId, optional, ref `Chapter`.
- `examAttempt`: ObjectId, required, unique, ref `ExamAttempt`.
- `score`: Number, required.
- `totalPoints`: Number, required.
- `percentage`: Number, required.
- `status`: String enum `Passed`, `Failed`, `Completed`, default `Completed`.
- `submittedAt`: Date, required.
- timestamps: enabled.

Indexes:

- `{ student: 1, course: 1, submittedAt: -1 }`.
- `{ examAttempt: 1 }`, unique.

Exam start flow:

- Authenticate student token.
- Resolve student from `StudentAccount`.
- Validate account is active.
- Validate requested course/module/chapter ObjectIds.
- Confirm module and chapter belong to the requested course.
- Confirm active `Enrollment` for student and course.
- Confirm `examEnabled` is true.
- Select only active, published questions belonging to the validated course/module/chapter.
- Create `ExamAttempt` with selected question IDs and expiry.
- Return sanitized questions without `correctAnswer`, scoring keys or admin-only explanation.

Exam submit flow:

- Authenticate student token.
- Load `ExamAttempt` by attempt id.
- Verify attempt belongs to current student account/student.
- Verify status is `InProgress`.
- Reject duplicate submission if status is already `Submitted`.
- Reject or expire if `expiresAt` is before server time. Phase 1 policy: mark attempt `Expired` and return 403.
- Ignore course/module/chapter identifiers from the request body during scoring.
- Score only against stored `questionIds`.
- Store answers and score on `ExamAttempt`.
- Create one `Result` linked to `Student`, `Enrollment`, `Course` and `ExamAttempt`.
- Return summary feedback only.

Student feedback policy:

- Student receives score, total, percentage, status, submittedAt and optionally per-question correctness.
- Correct answers and explanations are not returned in Phase 1.

Admin feedback policy:

- Admin may view selected answers, correct answers, scoring and explanations through admin-only result endpoints.

# 7. Authentication and Authorization Flow

Student login endpoint:

- `POST /api/v1/student/auth/login`

Student JWT claims:

- `sub`: StudentAccount id.
- `studentId`: linked Student id.
- `type`: `student`.
- `iat`, `exp`.

Token expiry recommendation:

- 8 hours for Phase 1.
- No refresh token in Phase 1 unless explicitly added later.

Middleware order for student routes:

- Parse JSON.
- `requireStudent`.
- Account status check.
- Route-specific ownership or enrollment middleware.
- Controller.

`requireStudent` behavior:

- Read Bearer token.
- Verify JWT using the student JWT secret/config.
- Require `type === 'student'`.
- Load `StudentAccount` by `sub`, excluding `passwordHash`.
- Reject if account not found or not `Active`.
- Load linked `Student`.
- Reject if linked student is missing or inactive.
- Attach `req.studentAccount` and `req.student`.

`requireActiveEnrollment(courseResolver)` behavior:

- Resolve course id from params, query or validated related record.
- Find `Enrollment` by current student and course.
- Require status `Active`.
- Enforce access dates.
- Require linked Course active.
- Attach `req.enrollment`.

Permission enforcement:

- Notes routes require `notesEnabled === true`.
- Exam routes require `examEnabled === true`.
- Results routes require ownership by current student unless admin route.

401 versus 403:

- 401: missing, invalid or expired student token.
- 401: login failed.
- 403: valid student token but disabled account, inactive student, missing enrollment, revoked enrollment, disabled note/exam permission, ID mismatch or expired access window.
- 404: resource does not exist or should not be disclosed. For student-owned records, prefer 404 for another student's resource to reduce IDOR signal.

Admin auth remains separate:

- Existing CRM admin routes continue to use existing `protect` middleware and `User` lookup.
- Student authentication must not reuse the admin `User` lookup.

# 8. Student Portal API Contract

`POST /api/v1/student/auth/login`

- Authentication: none.
- Authorization: none.
- Body: `{ phone, password }`.
- Response: `{ token, user: { accountId, studentId, name, phoneMasked, status } }`.
- Validations: phone normalizes to 10 digits; password present; account active; password matches; lockout not active.
- Status: 200, 400, 401, 403, 429.

`POST /api/v1/student/auth/logout`

- Authentication: student JWT.
- Authorization: current student.
- Body: none.
- Response: `{ success: true }`.
- Validations: valid token.
- Status: 200, 401.

`GET /api/v1/student/profile`

- Authentication: student JWT.
- Authorization: own profile only.
- Query/body: none.
- Response: `{ student: { id, name, phoneMasked, email, status }, account: { status, lastLoginAt } }`.
- Validations: active account, active student.
- Status: 200, 401, 403.

`GET /api/v1/student/courses`

- Authentication: student JWT.
- Authorization: own active enrollments.
- Query: optional `status`.
- Response: `{ courses: [{ enrollmentId, course: { id, title, duration, category, thumbnailUrl }, notesEnabled, examEnabled, accessStartDate, accessEndDate }] }`.
- Validations: only current student's enrollments; active courses only for student view.
- Status: 200, 401, 403.

`GET /api/v1/student/courses/:courseId/modules`

- Authentication: student JWT.
- Authorization: active enrollment for `courseId`.
- Query/body: none.
- Response: `{ modules: [{ id, title, description, order, chapters: [{ id, title, order }] }] }`.
- Validations: enrollment active; modules/chapters published and active.
- Status: 200, 401, 403, 404.

`GET /api/v1/student/chapters/:chapterId/notes`

- Authentication: student JWT.
- Authorization: active enrollment for chapter course and `notesEnabled`.
- Query/body: none.
- Response: `{ chapter: { id, title }, notes: [{ id, title, content, attachments, order }] }`.
- Validations: chapter exists; chapter active/published; module/course relationship valid; enrollment active.
- Status: 200, 401, 403, 404.

`POST /api/v1/student/exams/start`

- Authentication: student JWT.
- Authorization: active enrollment and `examEnabled`.
- Body: `{ courseId, moduleId?, chapterId? }`.
- Response: `{ attemptId, startedAt, expiresAt, questions: [{ id, type, prompt, options, points }] }`.
- Validations: course/module/chapter ObjectIds valid; hierarchy belongs to course; questions active/published; answers stripped.
- Status: 201, 400, 401, 403, 404.

`POST /api/v1/student/exams/:attemptId/submit`

- Authentication: student JWT.
- Authorization: owner of attempt.
- Body: `{ answers: [{ questionId, selectedAnswer }] }`.
- Response: `{ resultId, score, totalPoints, percentage, status, submittedAt }`.
- Validations: attempt belongs to student; attempt in progress; not expired; question ids must be subset of attempt questionIds; no duplicate submit.
- Status: 200, 400, 401, 403, 404, 409.

`GET /api/v1/student/results`

- Authentication: student JWT.
- Authorization: own results only.
- Query: optional `courseId`.
- Response: `{ results: [{ id, course, module, chapter, score, totalPoints, percentage, status, submittedAt }] }`.
- Validations: if courseId supplied, must belong to own enrollment.
- Status: 200, 401, 403.

`GET /api/v1/student/results/:resultId`

- Authentication: student JWT.
- Authorization: own result only.
- Query/body: none.
- Response: `{ result: { id, course, module, chapter, score, totalPoints, percentage, status, submittedAt, feedback } }`.
- Validations: result belongs to current student.
- Status: 200, 401, 403, 404.

# 9. Admin/CRM API Contract

All Admin/CRM endpoints use existing admin authentication.

`GET /api/v1/admin/portal-accounts`

- Authentication: admin JWT.
- Authorization: admin.
- Query: `search`, `status`, pagination.
- Response: `{ accounts: [...], page, total }`.
- Validations: sanitized query.
- Status: 200, 401, 403.

`POST /api/v1/admin/portal-accounts`

- Authentication: admin JWT.
- Authorization: admin.
- Body: `{ studentId, phone, password, status? }`.
- Response: `{ account: safeAdminAccount }`.
- Validations: student exists; one account per student; normalized phone unique; password meets policy.
- Status: 201, 400, 401, 403, 404, 409.

`PUT /api/v1/admin/portal-accounts/:accountId`

- Authentication: admin JWT.
- Authorization: admin.
- Body: `{ phone?, status? }`.
- Response: `{ account: safeAdminAccount }`.
- Validations: account exists; phone unique if changed.
- Status: 200, 400, 401, 403, 404, 409.

`POST /api/v1/admin/portal-accounts/:accountId/password`

- Authentication: admin JWT.
- Authorization: admin.
- Body: `{ password }`.
- Response: `{ success: true, passwordChangedAt }`.
- Validations: password policy; account exists.
- Status: 200, 400, 401, 403, 404.

`GET /api/v1/admin/enrollments`

- Authentication: admin JWT.
- Authorization: admin.
- Query: `studentId`, `courseId`, `status`, pagination.
- Response: `{ enrollments: [...], page, total }`.
- Validations: ObjectId filters valid.
- Status: 200, 400, 401, 403.

`POST /api/v1/admin/enrollments`

- Authentication: admin JWT.
- Authorization: admin.
- Body: `{ studentId, courseId, status, notesEnabled, examEnabled, accessStartDate?, accessEndDate?, adminNote? }`.
- Response: `{ enrollment }`.
- Validations: student exists; course exists; unique student/course; dates valid.
- Status: 201, 400, 401, 403, 404, 409.

`PUT /api/v1/admin/enrollments/:enrollmentId`

- Authentication: admin JWT.
- Authorization: admin.
- Body: `{ status?, notesEnabled?, examEnabled?, accessStartDate?, accessEndDate?, adminNote? }`.
- Response: `{ enrollment }`.
- Validations: enrollment exists; state transition valid; dates valid.
- Status: 200, 400, 401, 403, 404.

`POST /api/v1/admin/enrollments/:enrollmentId/revoke`

- Authentication: admin JWT.
- Authorization: admin.
- Body: `{ revokeReason? }`.
- Response: `{ enrollment }`.
- Validations: enrollment exists; not already revoked unless idempotent.
- Status: 200, 400, 401, 403, 404.

`GET /api/v1/admin/learning/courses/:courseId/modules`

- Authentication: admin JWT.
- Authorization: admin.
- Response: `{ modules: [...] }`.
- Status: 200, 400, 401, 403, 404.

`POST /api/v1/admin/learning/modules`

- Authentication: admin JWT.
- Authorization: admin.
- Body: `{ courseId, title, description?, order?, status?, active? }`.
- Response: `{ module }`.
- Status: 201, 400, 401, 403, 404.

`PUT /api/v1/admin/learning/modules/:moduleId`

- Authentication: admin JWT.
- Authorization: admin.
- Body: mutable module fields.
- Response: `{ module }`.
- Status: 200, 400, 401, 403, 404.

`POST /api/v1/admin/learning/chapters`

- Authentication: admin JWT.
- Authorization: admin.
- Body: `{ courseId, moduleId, title, description?, order?, status?, active? }`.
- Response: `{ chapter }`.
- Validations: module belongs to course.
- Status: 201, 400, 401, 403, 404.

`PUT /api/v1/admin/learning/chapters/:chapterId`

- Authentication: admin JWT.
- Authorization: admin.
- Body: mutable chapter fields.
- Response: `{ chapter }`.
- Status: 200, 400, 401, 403, 404.

`POST /api/v1/admin/learning/notes`

- Authentication: admin JWT.
- Authorization: admin.
- Body: `{ courseId, moduleId, chapterId, title, content?, attachments?, order?, status?, active? }`.
- Response: `{ note }`.
- Validations: course/module/chapter relationship valid.
- Status: 201, 400, 401, 403, 404.

`PUT /api/v1/admin/learning/notes/:noteId`

- Authentication: admin JWT.
- Authorization: admin.
- Body: mutable note fields.
- Response: `{ note }`.
- Status: 200, 400, 401, 403, 404.

`POST /api/v1/admin/learning/questions`

- Authentication: admin JWT.
- Authorization: admin.
- Body: `{ courseId, moduleId, chapterId, type, prompt, options?, correctAnswer, explanation?, points?, difficulty?, status?, active? }`.
- Response: `{ question }`.
- Validations: hierarchy valid; correctAnswer required; MCQ options valid.
- Status: 201, 400, 401, 403, 404.

`PUT /api/v1/admin/learning/questions/:questionId`

- Authentication: admin JWT.
- Authorization: admin.
- Body: mutable question fields.
- Response: `{ question }`.
- Status: 200, 400, 401, 403, 404.

`GET /api/v1/admin/results`

- Authentication: admin JWT.
- Authorization: admin.
- Query: `studentId`, `courseId`, date range, pagination.
- Response: `{ results: [...], page, total }`.
- Status: 200, 400, 401, 403.

`GET /api/v1/admin/results/:resultId`

- Authentication: admin JWT.
- Authorization: admin.
- Response: `{ result, attempt, answers }`.
- Validations: result exists.
- Status: 200, 401, 403, 404.

# 10. Response Serialization Rules

Student serializers must never include:

- `passwordHash`.
- `correctAnswer`.
- Raw tokens or signing data.
- Other students' ids except public course/admin-approved display data.
- Admin notes not intended for students.

Student Portal question serializer:

- Include `id`, `type`, `prompt`, `options`, `points`.
- Exclude `correctAnswer`, admin-only `explanation`, `createdBy`, `updatedBy`.

Admin question serializer:

- May include `correctAnswer` and `explanation`.
- Must still exclude unrelated secrets and internal auth fields.

Student result serializer:

- Include own score summary and allowed feedback.
- Exclude correct answers in Phase 1.

Admin result serializer:

- Include attempt answers, correct answers and scoring audit.

Portal account serializer:

- Public/student view masks phone.
- Admin view can show normalized phone.
- No serializer returns password hashes or password input.

# 11. Database Indexes and Integrity Rules

Required indexes:

- `StudentAccount`: unique `{ student: 1 }`.
- `StudentAccount`: unique `{ phoneNormalized: 1 }`.
- `Enrollment`: unique `{ student: 1, course: 1 }`.
- `Enrollment`: `{ student: 1, status: 1 }`.
- `Enrollment`: `{ course: 1, status: 1 }`.
- `CourseModule`: `{ course: 1, order: 1 }`.
- `Chapter`: `{ course: 1, module: 1, order: 1 }`.
- `Note`: `{ course: 1, chapter: 1, status: 1, active: 1 }`.
- `Question`: `{ course: 1, module: 1, chapter: 1, status: 1, active: 1 }`.
- `ExamAttempt`: `{ student: 1, course: 1, createdAt: -1 }`.
- `Result`: unique `{ examAttempt: 1 }`.
- `Result`: `{ student: 1, course: 1, submittedAt: -1 }`.

Integrity rules:

- `CourseModule.course` must reference an existing Course.
- `Chapter.module` must belong to `Chapter.course`.
- `Note.course`, `Note.module` and `Note.chapter` must form a valid hierarchy.
- `Question.course`, `Question.module` and `Question.chapter` must form a valid hierarchy.
- `Enrollment.student` must reference an existing Student.
- `Enrollment.course` must reference an existing Course.
- `ExamAttempt.enrollment` must match the current student and course.
- `Result.examAttempt` must be unique to prevent duplicate result creation.

# 12. Backward Compatibility Plan

Existing CRM operations continue to use current routes and models.

`Student.courseId` and `Student.course` remain in place during transition. New learning access reads from `Enrollment`, not those fields.

Certificate logic remains unchanged in Phase 1. It can continue using existing student course/status/payment fields.

Course CRUD remains unchanged. Learning hierarchy records are additive and reference Course by ObjectId.

Payment CRUD remains unchanged. Admin enrollment screens may display payment information as context, but payment writes must not create or alter enrollments automatically.

Public Website course pages and forms remain unchanged. The only future public website change is adding a `Student Login` navigation entry pointing to the separate Student Portal.

# 13. Future Migration Plan

No migration is part of this design-document step.

StudentAccount creation:

- Existing central Student records receive StudentAccount records only through Admin action or a future reviewed batch tool.
- Accounts require a valid normalized phone and Admin-created password.
- Students with duplicate normalized phone numbers go to manual review.
- Students with missing or invalid phone numbers go to manual review.

Initial Enrollment creation:

- Existing `Student.courseId` may suggest an initial Enrollment.
- No Enrollment is created automatically without Admin review.
- If `courseId` is missing but `course` string matches a Course by title/name, the record goes to manual review.
- If multiple possible course matches exist, the record goes to manual review.

ExamApp Subject mapping:

- ExamApp `Subject.name` maps to `CourseModule.title` or a Course-specific module depending on Admin review.
- ExamApp class/chapter names map to `Chapter.title`.
- ObjectId relationships must be created in central models; names are not used as authorization identifiers.

ExamApp Result mapping:

- ExamApp Result can map only if its user can be linked to a central StudentAccount/Student and its subject/chapter can be linked to central CourseModule/Chapter.
- Ambiguous user, phone, subject or chapter matches go to manual review.

Manual-review queue candidates:

- Duplicate phone numbers.
- Missing phone numbers.
- Invalid phone numbers.
- Course string without a unique Course match.
- ExamApp users not linked to central Students.
- ExamApp subjects/chapters not mapped to a central Course hierarchy.
- Results without reliable Student and Course mapping.

Rollback strategy:

- Future migration scripts must be additive first.
- Store source identifiers and migration batch ids on created records.
- Rollback deletes or disables only records created by a specific batch id.
- Existing central Student, Course and Payment records must not be overwritten by migration.

Idempotency requirements:

- Use deterministic source keys where possible.
- Re-running a script must not duplicate StudentAccounts, Enrollments, modules, chapters, notes, questions or results.
- Each created record should store `migrationSource`, `sourceId` and `migrationBatchId` if migration tooling is introduced.

# 14. Threat Model and Security Controls

Student accessing another student's profile/results:

- Student routes derive student id from JWT-loaded StudentAccount, never from request body.
- Result detail routes verify ownership.

Direct URL/API access to an unauthorized course:

- Every module, note and exam route checks active Enrollment for the resolved course.

IDOR:

- All ObjectId params are validated.
- Student-owned records use ownership checks.
- For inaccessible student records, prefer 404 where disclosure is unnecessary.

Answer exposure:

- Student question serializers remove `correctAnswer`.
- Student result serializers do not return correct answers in Phase 1.
- Admin-only result/question routes are protected by admin auth.

Client-side score manipulation:

- Server stores attempt question IDs.
- Server scores from stored questions.
- Submission body cannot replace course/module/chapter identity.

Replaying exam submission:

- Attempt status changes from `InProgress` to `Submitted`.
- Result has unique `examAttempt` index.
- Duplicate submission returns 409.

Disabled account login:

- Login rejects `StudentAccount.status !== Active`.
- `requireStudent` rejects disabled accounts on every request.

Revoked enrollment access:

- `requireActiveEnrollment` rejects `Revoked`, `Suspended` and `Expired`.
- Access dates are checked per request.

Brute-force login attempts:

- Track failed login count and `lastFailedLoginAt`.
- Use `lockedUntil` for temporary lockouts.
- Future extension can add IP/device throttling.

Sensitive field exposure:

- Central serializers exclude password hashes, token internals and answer keys.
- Admin serializers still exclude auth secrets.

Course/module/chapter ID mismatch:

- Server validates that module belongs to course and chapter belongs to module/course before serving notes or exams.

# 15. Implementation Phase Breakdown

Phase 1: Backend foundations.

- Add StudentAccount, Enrollment, CourseModule, Chapter, Note, Question, ExamAttempt and Result models.
- Add student auth middleware and enrollment-access middleware.
- Add serializers.
- Add route skeletons and minimal controllers for auth, profile and enrollments.

Phase 2: Admin account and enrollment management.

- Add CRM APIs and screens for StudentAccount creation/password setting/status changes.
- Add Enrollment grant/suspend/revoke/edit screens.

Phase 3: Learning content management.

- Add admin APIs and screens for modules, chapters, notes and questions.

Phase 4: Student Portal frontend.

- Build separate frontend with login, profile, my courses, modules, chapters, notes, exams and results.

Phase 5: Secure exam flow.

- Implement attempt creation, sanitized question delivery, submission scoring, result creation and admin review.

Phase 6: Public Website integration.

- Add `Student Login` nav entry linking to the separate Student Portal.

Phase 7: Future migration tooling.

- Build reviewed, idempotent migration scripts only after manual mapping rules are approved.

# 16. Phase 1 Exact File Forecast

Create:

- `server/src/models/StudentAccount.js`
- `server/src/models/Enrollment.js`
- `server/src/models/CourseModule.js`
- `server/src/models/Chapter.js`
- `server/src/models/Note.js`
- `server/src/models/Question.js`
- `server/src/models/ExamAttempt.js`
- `server/src/models/Result.js`
- `server/src/middleware/studentAuth.js`
- `server/src/middleware/studentAccess.js`
- `server/src/utils/studentPortalSerializers.js`
- `server/src/controllers/studentPortalAuthController.js`
- `server/src/controllers/studentPortalController.js`
- `server/src/controllers/learningAdminController.js`
- `server/src/routes/studentPortalRoutes.js`
- `server/src/routes/learningAdminRoutes.js`

Modify:

- `server/src/index.js` to mount `/api/v1/student/*` and `/api/v1/admin/*` portal-learning routes.

Do not modify in Phase 1:

- Existing `User` admin model behavior beyond imports remaining compatible.
- Existing CRM client pages.
- Existing public website.
- Existing payment logic.
- Existing certificate logic.

# 17. Acceptance Criteria

Design acceptance:

- Student Portal identity is separate from admin `User`.
- Existing `Student` remains the business record.
- Enrollment is the only learning authorization source.
- Payment never grants access automatically.
- One student can have multiple course enrollments.
- Existing `Student.courseId` and `Student.course` remain during transition.
- Student login uses normalized phone plus password.
- Email is optional.
- Public self-signup is excluded.
- Password hashes are never returned.
- Correct answers are never returned to Student Portal.
- Exam scoring is server-side.
- Duplicate exam submissions are rejected.
- Course/module/chapter relationships use ObjectIds for authorization.
- API namespaces do not conflict with existing routes.

Implementation acceptance for future Phase 1:

- Existing admin login still works.
- Existing CRM student/course/payment/certificate APIs still work.
- Existing public course APIs and forms still work.
- Student auth does not query admin `User`.
- Protected student APIs return 401 for missing/invalid token and 403 for valid token without permission.

# 18. Open Risks

- Existing central Student phone values may be duplicated, missing or inconsistently formatted.
- Existing single-course student fields may not reliably map to the intended portal Course.
- ExamApp Subject and Result data may require manual mapping before migration.
- Existing certificate logic uses `Student.examStatus`, while portal results will use a separate `Result` model; later reconciliation policy is needed.
- Account lockout thresholds and password policy need final operational values before implementation.
- Student Portal hosting path/domain is not yet specified.
