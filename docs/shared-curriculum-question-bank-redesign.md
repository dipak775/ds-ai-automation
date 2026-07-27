# Shared Curriculum and Question Bank Redesign

Date: 2026-07-19

## 1. Problem Statement

The current Student Portal learning hierarchy is Course-bound:

```text
Course
  -> CourseModule
      -> Chapter
          -> Note
          -> Question
```

This duplicates curriculum when several Courses teach the same Subject and Chapter. For example, `Certificate in Java`, `Diploma in Java`, and `Advanced Java` may all teach a Java Subject with an Array Chapter, Array Notes, and Array Questions. Under the current model, those Chapters, Notes, and Questions must be copied for each Course.

The corrected architecture must create shared curriculum once and assign selected shared Chapters to one or more Courses:

```text
Course
  -> CourseCurriculum
      -> LearningSubject
          -> LearningChapter
              -> Shared Note
              -> Shared Question Bank
```

Enrollment remains the only Student Course-access authority. Curriculum assignment determines which shared content belongs to a Course. Names are never authorization identifiers.

## 2. Final Architecture Decision

Adopt a shared curriculum model.

- `LearningSubject` is reusable and does not belong to a Course.
- `LearningChapter` belongs to `LearningSubject`, not Course.
- `Note` belongs to `LearningSubject + LearningChapter`, not Course.
- `Question` belongs to `LearningSubject + LearningChapter`, not Course.
- `CourseCurriculum` assigns one shared Chapter to one Course.
- Student access requires both active Enrollment and active CourseCurriculum assignment.
- Automatic Exams use only eligible MCQ Questions.
- Short Answer, Long Answer, and Coding Questions are study/practice content only in the current system.

Existing Course-bound models should be adapted through a versioned transition, not destructively replaced in one step.

## 3. Shared Subject Model

Proposed model: `LearningSubject`

Fields:

| Field | Type | Required | Rule |
| --- | --- | --- | --- |
| `title` | String | Yes | Trimmed, max 180 |
| `slug` | String | Yes | Normalized, lowercase, unique |
| `description` | String | No | Trimmed, max 2000 |
| `category` | String | No | Trimmed, max 120 |
| `active` | Boolean | Yes | Default true |
| `order` | Number | Yes | Default 0 |
| `createdAt` / `updatedAt` | Date | Yes | Mongoose timestamps |

Indexes:

- Unique: `{ slug: 1 }`
- Ordered listing: `{ active: 1, order: 1, title: 1 }`
- Category listing: `{ category: 1, active: 1 }`

Examples:

- Java
- Python
- Computer Fundamentals
- MS Word
- MS Excel
- Accounting
- Web Development

Subject title is for display. Authorization and relationships use ObjectId references and slug uniqueness only.

Archive behaviour:

- Set `active: false`.
- Do not delete while any CourseCurriculum assignment, Chapter, Note, Question, ExamAttempt, or Result refers to it.

## 4. Shared Chapter Model

Proposed model: `LearningChapter`

Fields:

| Field | Type | Required | Rule |
| --- | --- | --- | --- |
| `subject` | ObjectId ref `LearningSubject` | Yes | Parent subject |
| `title` | String | Yes | Trimmed, max 180 |
| `slug` | String | Yes | Normalized within subject |
| `description` | String | No | Trimmed, max 2000 |
| `order` | Number | Yes | Default 0, subject-level default order |
| `active` | Boolean | Yes | Default true |
| `createdAt` / `updatedAt` | Date | Yes | Mongoose timestamps |

Indexes:

- Unique: `{ subject: 1, slug: 1 }`
- Ordered subject chapters: `{ subject: 1, active: 1, order: 1, title: 1 }`

Example:

- `LearningSubject: Java`
- `LearningChapter: Array`

The same `Array` Chapter can be assigned to multiple Courses.

Archive behaviour:

- Set `active: false`.
- Existing CourseCurriculum assignments stay stored but Student APIs must not return inactive Chapters.
- Do not destructively delete assigned Chapters.

## 5. Course Curriculum Assignment Model

Proposed model: `CourseCurriculum`

Recommended design: Option 2, one document per `Course + Subject + Chapter` assignment.

Fields:

| Field | Type | Required | Rule |
| --- | --- | --- | --- |
| `course` | ObjectId ref `Course` | Yes | Enrolled Course |
| `subject` | ObjectId ref `LearningSubject` | Yes | Shared Subject |
| `chapter` | ObjectId ref `LearningChapter` | Yes | Shared Chapter |
| `subjectOrder` | Number | Yes | Course-specific Subject ordering |
| `chapterOrder` | Number | Yes | Course-specific Chapter ordering |
| `notesEnabled` | Boolean | Yes | Default true for this Course assignment |
| `examEnabled` | Boolean | Yes | Default true for this Course assignment |
| `active` | Boolean | Yes | Default true |
| `createdAt` / `updatedAt` | Date | Yes | Mongoose timestamps |

Indexes:

- Unique: `{ course: 1, subject: 1, chapter: 1 }`
- Course curriculum listing: `{ course: 1, active: 1, subjectOrder: 1, chapterOrder: 1 }`
- Subject reuse lookup: `{ subject: 1, chapter: 1, active: 1 }`
- Course subject listing: `{ course: 1, subject: 1, active: 1, subjectOrder: 1 }`

Decision rationale:

- Easier partial Chapter assignment than an array document.
- Direct unique index prevents duplicate Course/Subject/Chapter assignment.
- Per-Chapter order updates do not race on large arrays.
- Student authorization query can verify Course + Chapter assignment with one indexed lookup.
- Future updates can activate/archive a single Chapter assignment without rewriting a Course-level curriculum array.

Option 1, one document per Course+Subject with ordered Chapter references, is rejected because Chapter array edits can race, uniqueness per Chapter is harder, and partial updates are less targeted.

## 6. Shared Note Model

Proposed model: `Note` adapted to shared curriculum.

Fields:

| Field | Type | Required | Rule |
| --- | --- | --- | --- |
| `subject` | ObjectId ref `LearningSubject` | Yes | Shared Subject |
| `chapter` | ObjectId ref `LearningChapter` | Yes | Shared Chapter |
| `title` | String | Yes | Trimmed, max 180 |
| `content` | String | Yes | Plain text or sanitized display text, max policy enforced |
| `order` | Number | Yes | Default 0 |
| `published` | Boolean | Yes | Default false |
| `active` | Boolean | Yes | Default true |
| `createdAt` / `updatedAt` | Date | Yes | Mongoose timestamps |

Indexes:

- Ordered Chapter Notes: `{ subject: 1, chapter: 1, active: 1, published: 1, order: 1 }`
- Admin listing: `{ subject: 1, chapter: 1, order: 1 }`

Student Note access requires:

1. Active Student Enrollment for Course.
2. Active CourseCurriculum assignment for the requested Chapter in that Course.
3. `Enrollment.notesEnabled === true`.
4. Assignment `notesEnabled === true`.
5. Subject, Chapter, and Note are active.
6. Note is published.

## 7. Multi-Type Question Model

Proposed model: `Question` adapted to shared curriculum.

Common fields:

| Field | Type | Required | Rule |
| --- | --- | --- | --- |
| `subject` | ObjectId ref `LearningSubject` | Yes | Shared Subject |
| `chapter` | ObjectId ref `LearningChapter` | Yes | Shared Chapter |
| `questionType` | String enum | Yes | `MCQ`, `ShortAnswer`, `LongAnswer`, `Coding` |
| `questionText` | String | Conditional | Required except Coding may use `problemStatement` as primary |
| `difficulty` | String enum | No | `Easy`, `Medium`, `Hard`; default `Medium` |
| `marks` | Number | Yes | Default 1, min 1, max 100 |
| `studentVisible` | Boolean | Yes | Default true |
| `examEligible` | Boolean | Yes | True only allowed for eligible MCQ |
| `active` | Boolean | Yes | Default true |
| `order` | Number | Yes | Default 0 |
| `tags` | [String] | No | Trimmed, bounded |
| `createdAt` / `updatedAt` | Date | Yes | Mongoose timestamps |

MCQ-specific fields:

- `options`: array of 2-6 distinct strings
- `correctOption`: number index into `options`, `select: false`
- `explanation`: optional, `select: false` for Student exam APIs

ShortAnswer-specific fields:

- `modelAnswer`: required, `select: false` for initial list APIs
- `explanation`: optional, `select: false`

LongAnswer-specific fields:

- `modelAnswer` or `detailedAnswer`: required, `select: false`
- `keyPoints`: optional array, `select: false`

Coding-specific fields:

- `programmingLanguage`: required
- `problemStatement`: required
- `starterCode`: optional
- `solutionCode`: required, `select: false`
- `explanation`: optional, `select: false`
- `sampleInput`: optional
- `sampleOutput`: optional

Indexes:

- Study listing: `{ subject: 1, chapter: 1, questionType: 1, active: 1, studentVisible: 1, order: 1 }`
- Exam pool: `{ subject: 1, chapter: 1, questionType: 1, examEligible: 1, active: 1 }`
- Admin listing: `{ subject: 1, chapter: 1, questionType: 1, active: 1, createdAt: -1 }`

## 8. Per-Type Validation Matrix

| Type | Required answer fields | Prohibited fields | `examEligible` |
| --- | --- | --- | --- |
| `MCQ` | `options`, `correctOption` | None of Short/Long/Coding solution-only fields | May be true or false |
| `ShortAnswer` | `modelAnswer` | `options`, `correctOption`, `solutionCode` | Always false |
| `LongAnswer` | `modelAnswer` or `detailedAnswer` | `options`, `correctOption`, `solutionCode` | Always false |
| `Coding` | `programmingLanguage`, `problemStatement`, `solutionCode` | `options`, `correctOption` | Always false |

MCQ validation:

- 2-6 distinct non-empty options.
- `correctOption` required and must reference an existing option index.
- `examEligible` can be true only when `active` is true and options are valid.

Non-MCQ validation:

- `examEligible` is forced false server-side.
- `options` and `correctOption` are rejected.
- Answer/solution fields are never returned through automatic Exam APIs.

## 9. Student Study Visibility Policy

Student Chapter Study sections:

- Notes
- Practice MCQ
- Short Answer
- Long Answer
- Coding Practice

Visibility rules:

- Student must have active Enrollment for Course.
- Course must have active CourseCurriculum assignment for the Chapter.
- Content must be active.
- Questions must have `studentVisible: true`.
- Notes must be active and published.

Answer reveal policy:

- Practice MCQ answer/explanation is hidden initially and may be revealed by explicit Student action.
- Short Answer model answer is hidden initially and may be revealed by explicit Student action.
- Long Answer model answer/key points are hidden initially and may be revealed by explicit Student action.
- Coding solution is hidden initially and may be revealed by explicit `View Solution` action.
- Automatic Exam APIs never reveal answer keys before or after submission in the current phase.

Study Question APIs must be separate from Exam APIs.

## 10. MCQ Exam Eligibility Policy

Automatic Exam selects only Questions where:

- `questionType === "MCQ"`
- `examEligible === true`
- `active === true`
- Subject and Chapter are assigned to the enrolled Course through active CourseCurriculum.
- Enrollment is active and within date window.
- `Enrollment.examEnabled === true`.
- Assignment `examEnabled === true`.

ShortAnswer, LongAnswer, and Coding Questions must never enter the current automatic ExamAttempt.

Exam security remains:

- Server-side question selection.
- Server-side scoring.
- Server-only correct answers.
- Answer snapshot retained server-only.
- No correct answers or explanations in Student exam responses.

## 11. Admin CRM Workflow

Replace the Course-first duplicate content workflow with:

1. Subjects
2. Shared Chapters
3. Shared Notes
4. Shared Question Bank
5. Course Curriculum Assignment

Admin examples:

- Create `Java` Subject once.
- Create `Array` Chapter once under Java.
- Create Array Notes/Questions once.
- Assign the Array Chapter to Certificate, Diploma, and Advanced Java Courses.

Question Bank UI must include a Question Type selector:

- MCQ
- Short Answer
- Long Answer
- Coding

The form changes by type. MCQ shows options/correct option. Short/Long/Coding show answer/solution fields appropriate to the type. Answer keys remain Admin-only or study-reveal-only, never automatic Exam response fields.

## 12. Student Portal Workflow

Updated navigation:

```text
My Courses
  -> Course Curriculum
      -> Shared Subject
          -> Assigned Chapters
              -> Chapter Study
```

Chapter Study sections:

- Notes
- Practice MCQ
- Short Answer
- Long Answer
- Coding Practice
- Take Exam, shown only when Exam access is enabled and eligible MCQs exist

Course IDs still originate from enrolled My Courses. Subject and Chapter IDs must originate from server-returned CourseCurriculum assignments.

## 13. Authorization Flow

Student content request flow:

1. Authenticate Student JWT.
2. Load StudentAccount and Student.
3. Validate Course ObjectId from route.
4. Verify active/date-valid Enrollment for Student + Course.
5. Validate Subject/Chapter ObjectIds from route.
6. Verify active CourseCurriculum assignment for Course + Subject + Chapter.
7. Enforce `notesEnabled` or `examEnabled` from Enrollment where relevant.
8. Enforce assignment-level visibility where relevant.
9. Fetch shared content by Subject + Chapter ObjectIds.
10. Serialize with Student-safe whitelists.

Authorization must never use Subject title, Chapter title, Course name, or client-provided Student ID.

## 14. API Redesign

Recommended Admin namespaces:

- `GET/POST/PATCH /api/v1/admin/learning/subjects`
- `GET/POST/PATCH /api/v1/admin/learning/subjects/:subjectId/chapters`
- `GET/POST/PATCH /api/v1/admin/learning/chapters/:chapterId/notes`
- `GET/POST/PATCH /api/v1/admin/learning/chapters/:chapterId/questions`
- `GET/POST/PATCH /api/v1/admin/learning/course-curriculum`

Recommended Student namespaces:

- `GET /api/v1/student/courses/:courseId/curriculum`
- `GET /api/v1/student/courses/:courseId/subjects/:subjectId/chapters`
- `GET /api/v1/student/courses/:courseId/subjects/:subjectId/chapters/:chapterId/study`
- `GET /api/v1/student/courses/:courseId/subjects/:subjectId/chapters/:chapterId/notes`
- `GET /api/v1/student/courses/:courseId/subjects/:subjectId/chapters/:chapterId/questions`
- `GET /api/v1/student/courses/:courseId/subjects/:subjectId/chapters/:chapterId/questions/:questionId/reveal`
- `POST /api/v1/student/exams/start`

Exam start payload should change from `courseId/moduleId/chapterId` to:

- `courseId`
- `subjectId`
- `chapterId`
- `questionCount`

Legacy Course-bound routes may remain temporarily as compatibility adapters.

## 15. Current Model Transition Plan

Current Course-bound points found:

- `CourseModule.course` directly scopes modules to Course.
- `Chapter.course` and `Chapter.module` directly scope Chapters to Course/CourseModule.
- `Note.course`, `Note.module`, and `Note.chapter` directly scope Notes to Course hierarchy.
- `Question.course`, `Question.module`, and `Question.chapter` directly scope Questions to Course hierarchy.
- `ExamAttempt.course`, `ExamAttempt.module`, and `ExamAttempt.chapter` persist Course-bound exam identity.
- `Result.course` remains appropriate, but module/chapter display currently comes from `ExamAttempt.module/chapter`.
- `studentLearningController` queries Course-bound modules, chapters, notes.
- `studentExamController` validates CourseModule and Chapter under Course and selects Questions by Course/Module/Chapter.
- `learningAdminController` creates and lists Modules/Chapters/Notes/Questions with `courseId/moduleId/chapterId`.
- `learningAdminRoutes` exposes Course-bound admin routes.
- `studentPortalRoutes` exposes `/courses/:courseId/modules/...`.
- `studentAccess` verifies only Enrollment by Course; future flow must add CourseCurriculum assignment verification.
- CRM `LearningContent.jsx` uses Course -> Module -> Chapter selectors and sends `courseId/moduleId/chapterId`.
- Student Portal `studentApi.js`, Modules, Chapters, Notes, ExamInstructions, and ActiveExam use Course/Module/Chapter route identity.

Transition:

- Introduce new shared models alongside existing Course-bound models.
- Build new shared APIs and UI under versioned or parallel routes.
- Convert existing Course-bound records by dry-run only.
- Once shared flow is verified, deprecate old Course-bound learning APIs.
- Keep old routes temporarily as adapters if needed by deployed Student Portal versions.

## 16. Backward Compatibility

Must preserve:

- Admin login.
- Student login.
- Enrollment access authority.
- CRM Student/Course/Payment/Certificate/Public Website behaviour.
- Existing Student Portal access until shared curriculum UI/API replaces it.
- Existing Course-bound data until reviewed conversion is complete.

Compatibility adapter approach:

- Existing `/courses/:courseId/modules` can return Subjects as module-like rows during transition only if the frontend is not yet updated.
- Existing Chapter and Note routes can map old route params to CourseCurriculum internally during transition.
- New Student Portal should move to explicit Subject/Chapter routes as soon as practical.

## 17. Data Conversion Dry-Run Plan

Do not run conversion yet.

Dry-run steps:

1. Count existing CourseModules, Chapters, Notes, Questions.
2. Group CourseModules by normalized title to propose LearningSubject records.
3. Group Chapters by normalized CourseModule title + normalized Chapter title to propose shared LearningChapters.
4. Group Notes by proposed Subject + Chapter + normalized title/content fingerprint.
5. Group Questions by proposed Subject + Chapter + normalized question text/options fingerprint.
6. Detect conflicts where the same title has different content or answer keys.
7. Propose CourseCurriculum rows for each current Course/Module/Chapter relationship.
8. Produce a review report.
9. Execute only after explicit approval.

Current documented counts:

- Phase 10 verified CourseModule: 0
- Phase 10 verified Chapter: 0
- Phase 10 verified Note: 0
- Phase 10 verified Question: 0
- Phase 12 cleanup report says isolated QA content was removed and learning/question readiness returned false.
- No fresh database count was performed during this design step because database connection is prohibited.

## 18. File Change Forecast

Backend create:

- `server/src/models/LearningSubject.js`
- `server/src/models/LearningChapter.js`
- `server/src/models/CourseCurriculum.js`
- `server/src/controllers/sharedLearningAdminController.js`
- `server/src/controllers/studentSharedLearningController.js`
- `server/src/controllers/studentSharedExamController.js`
- `server/src/routes/sharedLearningAdminRoutes.js`
- `server/src/middleware/courseCurriculumAccess.js`
- `server/src/scripts/dryRunSharedCurriculumConversion.js`

Backend modify:

- `server/src/models/Note.js`
- `server/src/models/Question.js`
- `server/src/models/ExamAttempt.js`
- `server/src/models/Result.js`
- `server/src/utils/studentPortalSerializers.js`
- `server/src/routes/studentPortalRoutes.js`
- `server/src/index.js`

CRM modify:

- `client/src/pages/LearningContent.jsx`
- `client/src/api/learningContent.js`
- Potentially create `client/src/pages/CourseCurriculum.jsx`

Student Portal modify:

- `student-portal/src/api/studentApi.js`
- Course curriculum/pages replacing Module-centric flow
- Notes/study/exam entry pages

## 19. Implementation Phases

1. Shared schema foundation: add LearningSubject, LearningChapter, CourseCurriculum; extend Note/Question for shared references without removing old fields.
2. Admin shared curriculum APIs: Subjects, Chapters, Notes, Questions, CourseCurriculum assignment.
3. Student shared read APIs: Course curriculum, Chapter study, shared Notes, study Questions.
4. Shared MCQ exam APIs: start/submit using Course + Subject + Chapter assignment.
5. CRM shared Learning Content UI.
6. Student Portal shared Course Curriculum and Chapter Study UI.
7. Dry-run conversion report from existing Course-bound data.
8. Approved conversion execution, if real content exists.
9. Deprecate old Course-bound APIs after compatibility window.

## 20. Acceptance Criteria

- A Subject such as Java can be created once.
- A Chapter such as Array can be created once under Java.
- Notes and Questions under Array are stored once.
- Multiple Courses can include the same Java Array Chapter through CourseCurriculum.
- Student with Enrollment to one Course can access only Chapters assigned to that Course.
- Student cannot access a shared Chapter assigned only to another Course.
- Notes require Enrollment, CourseCurriculum assignment, and Notes permission.
- Exam requires Enrollment, CourseCurriculum assignment, Exam permission, and eligible MCQ Questions.
- ShortAnswer, LongAnswer, and Coding Questions never enter automatic ExamAttempt.
- Student study answer reveal is explicit and separate from Exam.
- Existing CRM/Public/Certificate/Payment behaviour remains unchanged.

## 21. Risks and Rollback

Risks:

- Existing Course-bound UI/API assumptions are broad and touch CRM and Student Portal.
- ExamAttempt and Result reporting currently depend on module/chapter references.
- Converting content with same titles but different details can merge records incorrectly if not reviewed.
- Adapter routes may hide migration bugs if kept too long.

Rollback:

- Add shared models and APIs without deleting old Course-bound models.
- Keep old data intact during conversion.
- Use dry-run conversion first.
- If shared flow fails, switch Student Portal/CRM navigation back to existing Course-bound APIs.
- Do not remove old fields until shared production usage is verified.

## 22. Schema Foundation Implemented

Phase 1 added transition-safe backend schema files only:

- `server/src/models/LearningSubject.js` -> `learningsubjects`
- `server/src/models/LearningChapter.js` -> `learningchapters`
- `server/src/models/CourseCurriculum.js` -> `coursecurriculums`
- `server/src/models/SharedNote.js` -> `sharednotes`
- `server/src/models/SharedQuestion.js` -> `sharedquestions`

The final SharedQuestion enum is `MCQ`, `ShortAnswer`, `LongAnswer`, and `Coding`.

`CourseCurriculum` declares one unique assignment per `course + subject + chapter`.

Indexes are declared in schemas only; this phase does not run index creation, `syncIndexes`, migrations, seeds, or any database connection. Existing course-bound models remain unchanged, including `CourseModule`, `Chapter`, `Note`, `Question`, `ExamAttempt`, and `Result`.

## 23. Phase 2A Subject and Chapter Admin APIs Implemented

Phase 2A added Admin-only Subject and Chapter APIs under the existing `/api/v1/admin/learning` route tree:

- `GET /subjects`
- `POST /subjects`
- `GET /subjects/:subjectId`
- `PATCH /subjects/:subjectId`
- `DELETE /subjects/:subjectId`
- `GET /subjects/:subjectId/chapters`
- `POST /subjects/:subjectId/chapters`
- `GET /chapters/:chapterId`
- `PATCH /chapters/:chapterId`
- `DELETE /chapters/:chapterId`

The controller is `server/src/controllers/sharedCurriculumAdminController.js`.

Validation is controller-level plus Mongoose schema validation: ObjectIds are checked before queries, request bodies are allowlisted, query pagination/sort/search values are parsed strictly, search regex is escaped, and create/update payloads are built field-by-field. Duplicate Subject slug and duplicate Chapter slug within a Subject return HTTP 409.

Archive is soft-only by setting `active: false`; no physical deletion or cascade occurs. Chapters are owned by their URL/record Subject ObjectId, Chapter creation under inactive Subjects is rejected, Chapter reactivation is rejected while the parent Subject is inactive, and Chapter subject reassignment is prohibited in this phase.

No migration, seed, cleanup, index execution, or database operation occurred during implementation verification. Legacy Course-bound learning APIs remain unchanged; the shared Chapter PATCH route dispatches shared Chapter ids to the new controller while preserving the existing legacy Chapter PATCH handler for legacy ids.

## 24. Phase 2B Shared Note Admin APIs Implemented

Phase 2B added Admin-only SharedNote APIs under `/api/v1/admin/learning`:

- `GET /chapters/:chapterId/notes`
- `POST /chapters/:chapterId/notes`
- `GET /shared-notes/:noteId`
- `PATCH /shared-notes/:noteId`
- `DELETE /shared-notes/:noteId`

The controller is `server/src/controllers/sharedCurriculumAdminController.js`.

Ownership is derived from the stored `LearningChapter`: `chapter` comes from the route parameter and `subject` comes from the Chapter record. Caller-supplied ownership fields are rejected. SharedNote has no Course field.

Creation is rejected when the parent Subject or Chapter is inactive. Updating `active` or `published` to true requires both parent records to be active. If `active` is explicitly set to false, `published` is forced to false. Archive is soft-only and sets `active: false` and `published: false`.

No migration, seed, cleanup, index execution, or database operation occurred during implementation verification. Legacy Note APIs remain unchanged, and no Student or Exam API was implemented.

## 25. Phase 2C Shared Question Admin APIs Implemented

Phase 2C added Admin-only SharedQuestion APIs under `/api/v1/admin/learning`:

- `GET /chapters/:chapterId/questions`
- `POST /chapters/:chapterId/questions`
- `GET /shared-questions/:questionId`
- `PATCH /shared-questions/:questionId`
- `DELETE /shared-questions/:questionId`

The controller is `server/src/controllers/sharedCurriculumAdminController.js`.

Ownership is derived from the stored `LearningChapter`: `chapter` comes from the route parameter and `subject` comes from the Chapter record. Caller-supplied ownership fields are rejected. SharedQuestion has no Course field.

The question type enum remains exactly `MCQ`, `ShortAnswer`, `LongAnswer`, and `Coding`. Controller validation enforces type-specific required fields and rejects incompatible answer fields. Non-MCQ questions cannot accept `examEligible: true`.

Admin list responses never expose hidden answer fields. Admin detail responses explicitly select hidden answer fields and serialize only the fields appropriate to the current question type.

Question type changes are prohibited in Phase 2C to avoid unsafe hidden answer carryover. A later phase may add explicit type conversion if it also clears incompatible stored fields.

When setting `active`, `studentVisible`, or `examEligible` to true, the parent Subject and Chapter must be active. `examEligible: true` additionally requires an active MCQ. Archive is soft-only and sets `active: false`, `studentVisible: false`, and `examEligible: false`.

No migration, seed, cleanup, index execution, or database operation occurred during implementation verification. Legacy Question APIs remain unchanged, and no Student, Exam, or CourseCurriculum API was implemented.

## 26. Phase 2D Course Curriculum Assignment Admin APIs Implemented

Phase 2D added Admin-only CourseCurriculum APIs under `/api/v1/admin/learning`:

- `GET /courses/:courseId/curriculum`
- `POST /courses/:courseId/curriculum`
- `GET /course-curricula/:curriculumId`
- `PATCH /course-curricula/:curriculumId`
- `DELETE /course-curricula/:curriculumId`

The controller is `server/src/controllers/sharedCurriculumAdminController.js`.

Each assignment maps exactly one Course, one LearningSubject, and one LearningChapter. The Subject is derived from the stored `LearningChapter.subject` relationship, and callers can only provide `chapterId` as the external create input. Course, Subject, and Chapter reassignment is prohibited.

The actual schema supports `active`, `subjectOrder`, `chapterOrder`, `assignedBy`, and `assignedAt`; it does not contain assignment permission flags or access-window fields, so this phase does not accept or serialize `notesEnabled`, `practiceQuestionsEnabled`, `examEnabled`, `accessStartAt`, or `accessEndAt`.

Duplicate `course + subject + chapter` mappings return HTTP 409. Archived duplicates are not treated as unrelated records; callers must reactivate the existing assignment through PATCH instead of creating another mapping.

Creation and reactivation require an active Course, Subject, and Chapter, and the Chapter must still belong to the stored Subject. Soft archive sets `active: false` on the assignment only. No cascade deletion or archive is applied to Course, Subject, Chapter, SharedNote, SharedQuestion, or legacy learning content.

No migration, seed, cleanup, index execution, or database operation occurred during implementation verification. Legacy APIs remain unchanged, and no Student, public, Exam, or CourseCurriculum consumption API was implemented.

## 27. Phase 2E Combined Verification and Architecture Audit

Phase 2E performed a DB-free static audit of Phase 1 through Phase 2D.

Route and authentication audit result: all shared curriculum Admin routes are registered only in `server/src/routes/learningAdminRoutes.js`, which applies the existing Admin `protect` middleware before route handlers. No Student or public router registers these APIs.

Ownership audit result: Subjects remain independent of Courses; Chapters belong to Subjects; SharedNotes, SharedQuestions, and CourseCurriculum derive Subject ownership from the stored Chapter relationship; API bodies cannot reassign verified ownership.

Archive audit result: Subject and Chapter archive set `active: false`; SharedNote archive also clears `published`; SharedQuestion archive also clears `studentVisible` and `examEligible`; CourseCurriculum archive only clears assignment `active`. No physical delete method exists in the shared curriculum controller.

Answer privacy audit result: SharedQuestion answer fields remain `select: false` in the schema. Admin list endpoints and CourseCurriculum endpoints do not explicitly select hidden answers. Admin question detail and update load hidden answers only through explicit Admin-only projection, and detail serialization returns only type-appropriate answer fields.

Exam boundary audit result: only MCQ can retain `examEligible: true`; enabling exam eligibility requires an active MCQ and active ownership hierarchy. SharedQuestion is not connected to the current exam-selection flow, and ExamAttempt, Result, and current Exam controllers remain unchanged.

Runtime testing limitation: no reliable DB-free mocked route test harness exists in the server package, so verification was static and syntax-only. The backend was not started and no MongoDB connection was made.

Shared curriculum Admin management is implemented, but Student consumption and automatic Exam integration remain intentionally unavailable.

## 28. Phase 3A Student Shared Curriculum Read APIs

Phase 3A added Student-authenticated, read-only shared curriculum APIs under `/api/v1/student/shared-curriculum`:

- `GET /courses`
- `GET /courses/:courseId`
- `GET /courses/:courseId/subjects`
- `GET /courses/:courseId/subjects/:subjectId/chapters`
- `GET /chapters/:chapterId`
- `GET /chapters/:chapterId/notes`
- `GET /notes/:noteId`
- `GET /chapters/:chapterId/questions`
- `GET /questions/:questionId`

The controller is `server/src/controllers/studentSharedCurriculumController.js`, and routes are registered in `server/src/routes/studentPortalRoutes.js` using the existing `studentAuth` middleware.

Authorization follows the server-side chain: active StudentAccount, active Student, active and date-valid Enrollment, active Course, active CourseCurriculum, active LearningSubject, active LearningChapter, then active/published SharedNote or active/studentVisible SharedQuestion. Direct possession of Course, Subject, Chapter, Note, or Question IDs does not grant access.

Subject and Chapter visibility is derived only from active CourseCurriculum assignments, so partial Chapter assignment is supported. SharedNotes must be active and published. SharedQuestions must be active and studentVisible. Supported study question types remain `MCQ`, `ShortAnswer`, `LongAnswer`, and `Coding`.

Student serializers are allowlist-based and never expose hidden answer fields such as correct options, explanations, model answers, detailed answers, key points, solution code, or coding explanations. MCQ options may be returned for study prompts without correctness data.

List endpoints use bounded pagination, strict query allowlists, escaped search regex, enum validation, and safe sorting. Legacy Student learning routes remain unchanged and are separate from the shared curriculum route prefix.

CourseCurriculum still has no assignment permission or access-window fields, so Phase 3A relies on Enrollment access plus active CourseCurriculum, Subject, Chapter, Note, and Question visibility fields. Student shared curriculum study APIs are implemented. Automatic Exam integration remains intentionally unavailable.

No migration, seed, cleanup, index execution, or database operation occurred during implementation verification. Runtime API behavior was not database-tested because no DB-free mocked route harness exists.
