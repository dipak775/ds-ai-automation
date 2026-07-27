# 1. EXECUTIVE SUMMARY

VERIFIED FROM SOURCE: `D:\ds-ai-automation` is a multi-app MERN-style institute management project with:
- `server`: Node/Express/Mongoose API server.
- `client`: CRM/Admin Vite React frontend.
- `public-website`: public marketing/admission Vite React frontend.
- `student-portal`: Student Portal Vite React frontend.
- `docs`: project notes and prior reports.

The backend contains implemented Student Shared Curriculum read APIs under `/api/v1/student/shared-curriculum`. The Student Portal does not contain shared-curriculum routes, API client functions, pages, navigation, or multi-type shared-question rendering. Phase 3B is therefore not implemented.

Final readiness decision: `READY_FOR_PHASE_3B_IMPLEMENTATION`.

Audit boundaries honored: no `.env` was read, no MongoDB connection was made, no backend/frontend dev server was started, no migrations/seeds/cleanup/index scripts were run, and no application source code was modified. The Student Portal production build was run and passed.

# 2. PROJECT IDENTITY AND VERIFIED PATH

VERIFIED FROM SOURCE:
- Project path inspected: `D:\ds-ai-automation`.
- Path exists: yes.
- Root has no `package.json`.
- Root directories found: `.agents`, `.git`, `client`, `docs`, `password`, `PROJECT_DISCOVERY`, `public-website`, `server`, `student-portal`, `README.md`.
- Canonical active directories appear to be root-level `server`, `client`, `public-website`, and `student-portal`.

CLAIMED BY DOCUMENTATION ONLY:
- README describes the project as "DS Computer Institute AI Automation System".
- README claims development URLs: public website `http://localhost:5174`, CRM `http://localhost:5173`, API `http://localhost:5000`.

UNKNOWN:
- Git history/status is unavailable. `git status` and `git log` fail with "not a git repository" even though an empty-looking `.git` directory exists.

# 3. CANONICAL PROJECT CONFIDENCE

Canonical confidence: HIGH for the root-level project copy.

Reasons:
- The requested path exists.
- Root-level `server`, `client`, `public-website`, and `student-portal` are present and internally consistent.
- `server/src/index.js` mounts all current API areas.
- `student-portal/package.json` builds successfully.
- `PROJECT_DISCOVERY` contains older copied/zipped snapshots and should not be treated as canonical.

Git confidence: LOW. The `.git` directory is present but unusable/empty from Git commands, so recent history and dirty status cannot be verified.

# 4. TECHNOLOGY STACK

VERIFIED FROM SOURCE:
- Backend: Node.js ESM, Express 4, Mongoose 8, JWT, bcryptjs, CORS, dotenv, OpenAI SDK.
- CRM/Admin frontend: React 18, Vite 5, Tailwind/PostCSS, browser `localStorage` token.
- Public Website: React 18, Vite 5, Tailwind/PostCSS, `lucide-react`, public API client.
- Student Portal: React 18, Vite 5, custom hash router, custom CSS, browser `sessionStorage` token.
- Database layer: MongoDB through Mongoose models only. No DB runtime verification was performed.

Package evidence:
- `server/package.json`
- `client/package.json`
- `public-website/package.json`
- `student-portal/package.json`

# 5. COMPLETE ARCHITECTURE

VERIFIED FROM SOURCE:

Public Website:
- Directory: `public-website`.
- API client: `public-website/src/lib/api.js`.
- Default API base: `VITE_PUBLIC_API_BASE_URL` or `http://localhost:5000/api/v1/public`.
- Calls public course, testimonial, settings, enquiry, demo-booking, and admission APIs.

CRM/Admin frontend:
- Directory: `client`.
- API client: `client/src/api/client.js`.
- Default API base: `VITE_API_URL` or `http://localhost:5000/api`.
- Stores Admin JWT and user in `localStorage`.
- Main app: `client/src/App.jsx`.
- Admin navigation includes Dashboard, Courses, Learning Content, Testimonials, Leads, Students, Student Portal, Exam Results, Payments, Certificates, AI Tools.
- Current `LearningContent.jsx` manages legacy modules/chapters/notes/questions only. No shared curriculum admin UI was found in `client/src`.

Student Portal:
- Directory: `student-portal`.
- Default dev server port: `5176` from `student-portal/vite.config.js`.
- API client: `student-portal/src/api/studentApi.js`.
- Default API base: `VITE_API_BASE_URL` or `http://localhost:5000/api/v1/student`.
- Stores Student JWT/session and active exam attempt in `sessionStorage`.
- Hash routes are parsed in `student-portal/src/App.jsx`.

Backend:
- Directory: `server`.
- Entry point: `server/src/index.js`.
- Mounts:
  - `GET /api/health`
  - `/api/auth`
  - `/api/v1/public`
  - `/api/v1/student`
  - `/api/certificates/verify/:certificateId`
  - `/api/courses`
  - `/api/v1/admin/testimonials`
  - `/api/v1/admin/learning`
  - `/api/v1/admin/results`
  - `/api/v1/admin`
  - `/api/leads`
  - `/api/payments`
  - `/api/students`
  - `/api/ai`
  - `/api/dashboard`

Authentication systems:
- Admin auth: `POST /api/auth/login`, JWT payload `{ id, role }`, 7 day expiry, middleware `protect`.
- Student auth: `POST /api/v1/student/auth/login`, JWT payload `{ sub, studentId, role: 'student', tokenType: 'student' }`, 8 hour expiry, middleware `studentAuth`.

Database relationship overview:
- Admin User authenticates CRM/Admin APIs.
- Student has optional legacy `courseId` and `course` text, but Student Portal access is governed by `StudentAccount` and `Enrollment`.
- `Enrollment` connects `Student` to `Course` and controls notes/exam permissions and access date window.
- Legacy learning: `Course -> CourseModule -> Chapter -> Note/Question`.
- Shared curriculum: `Course -> CourseCurriculum -> LearningSubject + LearningChapter -> SharedNote/SharedQuestion`.
- Exams currently use legacy `Question`, `ExamAttempt`, and `Result`, not `SharedQuestion`.

# 6. DIRECTORY AND IMPORTANT FILE INVENTORY

Concise tree, excluding `node_modules`, `dist`, `build`, `coverage`, `.git` internals, caches, and secrets:

```text
D:\ds-ai-automation
  README.md
  client
    package.json
    src
      App.jsx
      api/client.js
      api/learningContent.js
      api/portalAccess.js
      api/results.js
      pages/LearningContent.jsx
      pages/PortalAccess.jsx
      pages/Results.jsx
      pages/Courses.jsx
      pages/Students.jsx
  docs
    shared-curriculum-question-bank-redesign.md
    student-portal-architecture-design.md
    student-portal-*.md
  public-website
    package.json
    vite.config.js
    src/App.jsx
    src/lib/api.js
  server
    package.json
    src/index.js
    src/config/db.js
    src/middleware/auth.js
    src/middleware/studentAuth.js
    src/middleware/studentAccess.js
    src/routes/*.js
    src/controllers/*.js
    src/models/*.js
    src/utils/studentPortalSerializers.js
    src/utils/publicSerializers.js
  student-portal
    package.json
    vite.config.js
    src/App.jsx
    src/main.jsx
    src/index.css
    src/api/studentApi.js
    src/auth/studentSession.js
    src/components/*.jsx
    src/pages/*.jsx
```

Important files and status:
- `server/src/index.js`: Express app and route mounts. VERIFIED COMPLETE.
- `server/src/middleware/auth.js`: Admin JWT middleware. VERIFIED COMPLETE.
- `server/src/middleware/studentAuth.js`: Student JWT and active account/student enforcement. VERIFIED COMPLETE.
- `server/src/middleware/studentAccess.js`: Enrollment, course, notes, exam access helpers. VERIFIED COMPLETE.
- `server/src/routes/studentPortalRoutes.js`: Student auth, courses, shared curriculum, legacy learning, exams, results. VERIFIED COMPLETE.
- `server/src/controllers/studentSharedCurriculumController.js`: Phase 3A Student shared-curriculum read controller. VERIFIED COMPLETE.
- `server/src/controllers/studentPortalController.js`: Student login/profile/my courses. VERIFIED COMPLETE.
- `server/src/controllers/studentLearningController.js`: legacy Student modules/chapters/notes. VERIFIED COMPLETE.
- `server/src/controllers/studentExamController.js`: legacy exam start/resume/questions/submit/results. VERIFIED COMPLETE.
- `server/src/controllers/sharedCurriculumAdminController.js`: Admin APIs for subjects, shared chapters, notes, questions, course curriculum. VERIFIED COMPLETE as backend API.
- `server/src/controllers/learningAdminController.js`: legacy learning admin APIs. VERIFIED COMPLETE.
- `server/src/utils/studentPortalSerializers.js`: Student/Admin serializers for portal, legacy exam, result. VERIFIED COMPLETE.
- `client/src/pages/LearningContent.jsx`: legacy learning content UI only. INCOMPLETE for shared curriculum admin UI.
- `student-portal/src/App.jsx`: current Student Portal hash routes; no shared curriculum routes. INCOMPLETE for Phase 3B.
- `student-portal/src/api/studentApi.js`: no Phase 3A shared-curriculum client functions. INCOMPLETE for Phase 3B.

# 7. FRONTEND APPLICATIONS

Public Website:
- Directory: `public-website`.
- Framework/build: React + Vite.
- Scripts: `dev` on port 5174, `build`, `preview`.
- API base env: `VITE_PUBLIC_API_BASE_URL`.
- Auth: none found.
- API dependency: `/api/v1/public`.

CRM/Admin:
- Directory: `client`.
- Framework/build: React + Vite + Tailwind.
- Scripts: `dev`, `build`, `preview`.
- API base env: `VITE_API_URL`.
- Auth storage: `localStorage` keys `token`, `user`.
- Main routing: state-driven navigation in `client/src/App.jsx`, not React Router.
- Admin learning UI: legacy only in `client/src/pages/LearningContent.jsx`.
- Portal access UI: `client/src/pages/PortalAccess.jsx` and `client/src/api/portalAccess.js`.

Student Portal:
- Directory: `student-portal`.
- Framework/build: React + Vite.
- Scripts: `dev`, `build`, `preview`.
- Vite server port: 5176, strict.
- API base env: `VITE_API_BASE_URL`.
- Auth storage: `sessionStorage` key `ds_student_portal_session`.
- Active exam storage: `sessionStorage` key `ds_student_portal_active_attempt`.
- Routing: custom hash parser in `student-portal/src/App.jsx`.
- Protected behavior: if no session token or route is login, renders Login; otherwise loads profile/courses and renders `AppShell`.
- 401 handling: `studentApi.js` clears session and throws `StudentApiError`.
- 403 handling: page-specific display in modules/chapters/notes/exams; no global redirect.

# 8. BACKEND STRUCTURE AND API MOUNTS

Backend root: `server`.

Mount evidence: `server/src/index.js`.

Admin mounts:
- `/api/auth`: `server/src/routes/authRoutes.js`
- `/api/courses`: `server/src/routes/courseRoutes.js`, protected.
- `/api/leads`: `server/src/routes/leadRoutes.js`, protected.
- `/api/payments`: `server/src/routes/paymentRoutes.js`, protected.
- `/api/students`: `server/src/routes/studentRoutes.js`, protected after certificate verify route.
- `/api/ai`: `server/src/routes/aiRoutes.js`, protected.
- `/api/dashboard`: `server/src/routes/dashboardRoutes.js`, protected.
- `/api/v1/admin`: `server/src/routes/portalAdminRoutes.js`, protected.
- `/api/v1/admin/learning`: `server/src/routes/learningAdminRoutes.js`, protected.
- `/api/v1/admin/results`: `server/src/routes/resultAdminRoutes.js`, protected.
- `/api/v1/admin/testimonials`: `server/src/routes/testimonialRoutes.js`, protected.

Public mounts:
- `/api/v1/public`: `server/src/routes/publicRoutes.js`.
- `/api/certificates/verify/:certificateId`: direct mount.

Student mounts:
- `/api/v1/student`: `server/src/routes/studentPortalRoutes.js`.

# 9. AUTHENTICATION SYSTEMS

Admin:
- Login route: `POST /api/auth/login`.
- Controller: `server/src/controllers/authController.js`.
- Identifier: email.
- Password check: `User.matchPassword`.
- Token: JWT signed with `JWT_SECRET`, expires `7d`, payload `{ id, role }`.
- Middleware: `server/src/middleware/auth.js`.
- Middleware behavior: requires `Authorization: Bearer <token>`, verifies JWT, loads `User` without password, sets `req.user`, otherwise 401.
- CRM token storage expectation: `localStorage` via `client/src/api/client.js`.

Student:
- Login route: `POST /api/v1/student/auth/login`.
- Controller: `server/src/controllers/studentPortalController.js`.
- Identifier: phone normalized by removing non-digits and accepting Indian `91` prefix only if 12 digits.
- Password check: `StudentAccount.matchPassword`.
- Lockout: 5 failed attempts locks for 15 minutes.
- Token: JWT signed with `JWT_SECRET`, expires `8h`, payload `{ sub: accountId, studentId, role: 'student', tokenType: 'student' }`.
- Middleware: `server/src/middleware/studentAuth.js`.
- Student Portal token storage expectation: `sessionStorage` via `student-portal/src/auth/studentSession.js`.

# 10. STUDENT AUTHORIZATION CHAIN

Actual chain:
Authenticated Student token
-> `StudentAccount`
-> `Student`
-> `Enrollment`
-> `Course`
-> `CourseCurriculum`
-> `LearningSubject`
-> `LearningChapter`
-> `SharedNote` or `SharedQuestion`

Responsible files:
- `server/src/controllers/studentPortalController.js`: login and my courses.
- `server/src/middleware/studentAuth.js`: token/account/student checks.
- `server/src/middleware/studentAccess.js`: legacy enrollment/course/notes/exam checks.
- `server/src/controllers/studentSharedCurriculumController.js`: Phase 3A direct-ID shared resource protection.

Rules verified:
- `studentAuth` requires Bearer token.
- JWT must have `tokenType: student`, `role: student`, and `sub`.
- Account must exist, populate `student`, status must be `Active`, not locked.
- Token `studentId` must match populated account student.
- Student `status`, when present, must be `Active`.
- Enrollment must have `status: Active`.
- Enrollment access window is valid when `accessStartDate` is absent or <= now, and `accessEndDate` is absent or >= now.
- Course must exist, `active !== false`, and `status === 'Active'`.
- Shared Course detail and Course Subjects require active valid Enrollment to that Course.
- Shared Chapter/Note/Question direct IDs require active valid Enrollment to at least one Course with active `CourseCurriculum` assignment for that Chapter and matching active Subject/Chapter.
- Inaccessible shared Course/Chapter/Note/Question generally returns 404, limiting disclosure.
- Invalid ObjectId generally returns 400.

Important difference:
- `Enrollment` has `accessStartDate` and `accessEndDate`.
- `CourseCurriculum` does not have `accessStartAt`, `accessEndAt`, `notesEnabled`, `practiceQuestionsEnabled`, or `examEnabled`.

# 11. DATA MODEL SUMMARY

`server/src/models/User.js`
- Fields: `name` String required trim; `email` String required unique lowercase trim; `password` String required; `role` enum `admin`, default `admin`.
- Password hashed pre-save with bcrypt 10.
- Method: `matchPassword`.
- Timestamps: yes.
- Privacy: password not select false, but Admin middleware selects `-password`.

`server/src/models/Student.js`
- Fields include `name` required, `guardianName`, `phone` required, `whatsapp`, `email`, `photoUrl`, `address`, `courseId` ref Course, `course` required text, course metadata, admission/completion dates, fees, attendance, examStatus enum, follow-up fields, `status` enum `Active|Completed|Dropped` default Active.
- Timestamps: yes.
- Privacy-sensitive: phone, whatsapp, email, address, photoUrl, fee information.

`server/src/models/StudentAccount.js`
- Fields: `student` ObjectId ref Student required unique; `phoneNormalized` required unique indexed, 10 digit regex; `password` required `select:false`; `status` enum Active/Disabled default Active; failed login/lock/last login/password changed fields.
- Password hashed pre-save.
- Methods: `matchPassword`, `isLocked`.
- JSON/Object transforms delete password.
- Timestamps: yes.

`server/src/models/Enrollment.js`
- Fields: `student` ref Student required; `course` ref Course required; `status` enum Active/Suspended/Expired/Revoked default Active; `notesEnabled` Boolean default true; `examEnabled` Boolean default true; `accessStartDate`; `accessEndDate`; grant/revoke metadata.
- Indexes: unique `{ student, course }`; `{ student, status }`; `{ course, status }`; `{ student, course, status }`; `{ accessStartDate, accessEndDate }`.
- Timestamps: yes.

`server/src/models/Course.js`
- Fields: title required; name; duration required; fee required min 0; category; mode; certificate; active default true; description; slug lowercase unique sparse; public visibility/featured/order; shortDescription max 300; thumbnail fields; highlights; syllabus; status enum Active/Inactive default Active.
- Timestamps: yes.

`server/src/models/CourseModule.js`
- Fields: course ref Course required; title required max 180; description max 2000; order default 0; active default true.
- Indexes: `{ course, order }`; unique `{ course, title }`; `{ course, active }`.
- Timestamps: yes.

`server/src/models/Chapter.js` legacy
- Fields: course ref Course required; module ref CourseModule required; title required max 180; description max 2000; order default 0; active default true.
- Indexes: `{ course, module, order }`; unique `{ module, title }`; `{ module, active }`.
- Timestamps: yes.

`server/src/models/Note.js` legacy
- Fields: course ref Course required; module ref CourseModule required; chapter ref Chapter required; title required max 180; content default trim; order default 0; published default false.
- Indexes: `{ course, module, chapter, order }`; `{ chapter, published }`.
- Timestamps: yes.

`server/src/models/Question.js` legacy
- Fields: course/module/chapter refs required; `questionText` required max 3000; `options` 2-6 distinct required strings; `correctOption` Number required `select:false`; `explanation` `select:false`; `marks` default 1 min 1 max 100; `active` default true.
- Indexes: course/module/chapter active; chapter active; course/module/chapter createdAt.
- Timestamps: yes.

`server/src/models/LearningSubject.js`
- Fields: `title` required max 180; `slug` required unique lowercase max 180 safe slug regex; description max 2000; category max 120; active default true; order non-negative integer default 0.
- Collection: `learningsubjects`.
- Indexes: unique slug; active/order/title; category/active.
- Timestamps: yes.

`server/src/models/LearningChapter.js`
- Fields: subject ref LearningSubject required indexed; title required max 180; slug required lowercase safe slug max 180; description max 2000; active default true; order non-negative integer default 0.
- Collection: `learningchapters`.
- Indexes: unique `{ subject, slug }`; `{ subject, active, order, title }`.
- Timestamps: yes.

`server/src/models/SharedNote.js`
- Fields: subject ref LearningSubject required indexed; chapter ref LearningChapter required indexed; title required max 180; content required max 100000; published default false; active default true; order non-negative integer; createdBy/updatedBy refs User.
- Collection: `sharednotes`.
- Indexes: subject/chapter/active/published/order; chapter/order.
- Timestamps: yes.

`server/src/models/SharedQuestion.js`
- Question types: `MCQ`, `ShortAnswer`, `LongAnswer`, `Coding`.
- Common fields: subject ref LearningSubject required; chapter ref LearningChapter required; questionType required enum indexed; questionText required max 10000; difficulty enum Easy/Medium/Hard default Medium; marks default 1 min 0 max 100; studentVisible default true; examEligible default false; active default true; order non-negative integer; tags max 20 items max 80; createdBy/updatedBy.
- Student visibility field: `studentVisible`.
- Exam eligibility field: `examEligible`.
- Answer/privacy fields using `select:false`: `correctOption`, `explanation`, `modelAnswer`, `detailedAnswer`, `keyPoints`, `solutionCode`, `codingExplanation`.
- MCQ fields: `options` visible, 2-6 distinct strings; `correctOption` required hidden; `explanation` hidden.
- ShortAnswer: `modelAnswer` required hidden.
- LongAnswer: `detailedAnswer` required hidden; `keyPoints` hidden.
- Coding: `programmingLanguage`, `problemStatement`, `starterCode`, `sampleInput`, `sampleOutput` visible; `solutionCode` required hidden; `codingExplanation` hidden.
- Safe prompt fields for Students: `questionType`, `questionText`, `difficulty`, `marks`, `order`, `tags`, `options` for MCQ, and Coding prompt fields `programmingLanguage`, `problemStatement`, `starterCode`, `sampleInput`, `sampleOutput`.
- Validation: only MCQ can have `examEligible: true`; non-MCQ options prohibited; answer fields stripped in toJSON/toObject.
- Indexes: subject/chapter/questionType/active; chapter/studentVisible/active; chapter/questionType/examEligible/active.
- Timestamps: yes.

`server/src/models/CourseCurriculum.js`
- Fields present: course ref Course required; subject ref LearningSubject required; chapter ref LearningChapter required; active default true; subjectOrder non-negative integer default 0; chapterOrder non-negative integer default 0; assignedBy ref User; assignedAt default Date.now.
- Fields absent: `notesEnabled`, `practiceQuestionsEnabled`, `examEnabled`, `accessStartAt`, `accessEndAt`.
- Indexes: unique `{ course, subject, chapter }`; `{ course, active, subjectOrder, chapterOrder }`; `{ course, subject, active, subjectOrder, chapterOrder }`.
- Collection: `coursecurriculums`.
- Timestamps: yes.

`server/src/models/ExamAttempt.js`
- Fields: student/enrollment/course refs required; module ref CourseModule; chapter ref Chapter; `questionIds` refs legacy Question; hidden `answerSnapshot` with correctOption/marks; hidden `presentationSnapshot` with questionText/options/marks; status enum InProgress/Submitted/Expired; start/expiry/submission dates; score/totalMarks.
- Indexes include unique partial in-progress attempt per student/course/module/chapter.
- Immutable fields include student/enrollment/course/module/chapter/questionIds/snapshots/startedAt.
- Timestamps: yes.

`server/src/models/Result.js`
- Fields: student/enrollment/course refs required; examAttempt ref ExamAttempt required unique; score; totalMarks; percentage 0-100; status enum Passed/Failed; submittedAt default now.
- Indexes: student/course/submittedAt; enrollment/submittedAt; status/submittedAt.
- Timestamps: yes.

# 12. LEGACY LEARNING SYSTEM

VERIFIED FROM SOURCE:
- Backend models: Course, CourseModule, legacy Chapter, legacy Note, legacy Question.
- Admin routes: under `/api/v1/admin/learning`:
  - `/modules`
  - `/chapters`
  - `/notes`
  - `/questions`
- Admin controller: `server/src/controllers/learningAdminController.js`.
- Student routes:
  - `GET /api/v1/student/courses/:courseId/modules`
  - `GET /api/v1/student/courses/:courseId/modules/:moduleId/chapters`
  - `GET /api/v1/student/courses/:courseId/modules/:moduleId/chapters/:chapterId/notes`
  - `GET /api/v1/student/courses/:courseId/modules/:moduleId/chapters/:chapterId/notes/:noteId`
- Student controller: `server/src/controllers/studentLearningController.js`.
- Frontend pages:
  - `student-portal/src/pages/Courses.jsx`
  - `Modules.jsx`
  - `Chapters.jsx`
  - `Notes.jsx`
  - `NoteDetail.jsx`
- API client functions:
  - `getMyCourses`
  - `getCourseModules`
  - `getModuleChapters`
  - `getChapterNotes`
  - `getNote`

Phase 3B must not replace or silently reroute this flow. It should add parallel shared-curriculum routes/screens.

# 13. SHARED CURRICULUM SYSTEM

VERIFIED FROM SOURCE:
- Models: `LearningSubject`, `LearningChapter`, `SharedNote`, `SharedQuestion`, `CourseCurriculum`.
- Admin backend APIs are mounted under `/api/v1/admin/learning` in `learningAdminRoutes.js`.
- Student read backend APIs are mounted under `/api/v1/student/shared-curriculum` in `studentPortalRoutes.js`.
- Shared Notes require `active: true` and `published: true` for Students.
- Shared Questions require `active: true` and `studentVisible: true` for Students.
- Course visibility depends on active valid Enrollment plus active `CourseCurriculum` with active Subject and Chapter.

INCOMPLETE:
- CRM/Admin frontend UI for shared curriculum was not found.
- Student Portal UI for shared curriculum was not found.
- Exam generation from `SharedQuestion` is not connected.

# 14. EXAM AND RESULT SYSTEM

VERIFIED FROM SOURCE:
- Student exam routes under `/api/v1/student`:
  - `POST /exams/start`
  - `GET /exams/:attemptId/questions`
  - `GET /exams/:attemptId/status`
  - `POST /exams/:attemptId/submit`
  - `GET /results`
  - `GET /results/:resultId`
- Controller: `server/src/controllers/studentExamController.js`.
- Question source: legacy `Question` model only.
- Exam start validates Course, Module, Chapter, Enrollment, access window, and `examEnabled`.
- Existing unexpired in-progress attempt returns 409 with `attemptId`.
- Expired in-progress attempts are updated to `Expired`.
- Selected questions are shuffled and sliced to requested count, default 20, max 50.
- `ExamAttempt` stores hidden `answerSnapshot` and `presentationSnapshot`.
- Student question payload exposes question text/options/marks, not correct answers.
- Submission validates question IDs belong to attempt, rejects duplicates, scores server-side, finalizes attempt, creates one `Result`.
- Pass percentage is 40.

Automatic SharedQuestion exam integration: NOT AVAILABLE.

# 15. PHASE-BY-PHASE VERIFIED STATUS

Phase 1 - Shared Curriculum Models: VERIFIED COMPLETE.
Evidence: `LearningSubject.js`, `LearningChapter.js`, `SharedNote.js`, `SharedQuestion.js`, `CourseCurriculum.js`.

Phase 2A - Subject and Chapter Admin APIs: VERIFIED COMPLETE.
Evidence: `sharedCurriculumAdminController.js` exports subject/chapter handlers; `learningAdminRoutes.js` mounts subject/chapter routes.

Phase 2B - Shared Note Admin APIs: VERIFIED COMPLETE.
Evidence: `SharedNote.js`; `createSharedNote`, `listSharedNotesForChapter`, `getSharedNote`, `updateSharedNote`, `archiveSharedNote`; routes mounted.

Phase 2C - Shared Multi-Type Question Admin APIs: VERIFIED COMPLETE.
Evidence: `SharedQuestion.js`; `SHARED_QUESTION_TYPES`; admin create/list/detail/update/archive routes.

Phase 2D - CourseCurriculum Assignment Admin APIs: VERIFIED COMPLETE.
Evidence: `CourseCurriculum.js`; admin list/create/get/update/archive CourseCurriculum routes.

Phase 2E - DB-Free Verification and Architecture Audit: DOCUMENTED BUT NOT VERIFIED.
Evidence: docs contain prior audit notes, but this is not an implementation artifact. Current audit performed new DB-free checks separately.

Phase 3A - Student Shared Curriculum Read APIs: VERIFIED COMPLETE.
Evidence: `studentSharedCurriculumController.js`; routes mounted in `studentPortalRoutes.js`; syntax check passed.

Phase 3B - Student Portal Shared Curriculum UI: NOT IMPLEMENTED.
Evidence: no `shared-curriculum` route/API/page/component references in `student-portal/src`.

# 16. PHASE 3A EXACT API CONTRACT

All paths below are mounted by `server/src/index.js` at `/api/v1/student` and require `studentAuth`.

1. GET shared curriculum Courses
- Method/path: `GET /api/v1/student/shared-curriculum/courses`
- Router: `server/src/routes/studentPortalRoutes.js`
- Controller: `listSharedCurriculumCourses`
- Middleware: `studentAuth`
- Params: none.
- Query: none allowed. Any query key, dotted key, or `$` key returns 400.
- Authorization: active StudentAccount, active Student, active date-valid Enrollments, active Courses, active CourseCurriculum, active Subject/Chapter.
- Response: `{ courses: [{ id,title,name,duration,category,slug,shortDescription,thumbnailUrl,curriculum:{available,chapterCount} }] }`
- Status: 200, 400, 401, 403 from auth, 500 possible uncaught.
- Privacy: no notes/questions/answers.
- Limitation: returns only enrolled courses with at least one valid active curriculum assignment.

2. GET shared curriculum Course detail
- Method/path: `GET /api/v1/student/shared-curriculum/courses/:courseId`
- Controller: `getSharedCurriculumCourse`
- Middleware: `studentAuth`
- Params: `courseId` ObjectId.
- Query: none allowed.
- Authorization: `getAccessibleCourse` requires active date-valid Enrollment and active Course.
- Response: `{ course, subjects: [{ subject, subjectOrder, chapters: [...] }] }`, with per-chapter `noteCount` and `questionCount`.
- Status: 200, 400 invalid course id, 401, 403 auth account/student, 404 inaccessible/not found.
- Limitation: counts are queried per chapter sequentially.

3. GET Course Subjects
- Method/path: `GET /api/v1/student/shared-curriculum/courses/:courseId/subjects`
- Controller: `listSharedCurriculumSubjects`
- Middleware: `studentAuth`
- Params: `courseId`.
- Query: none allowed.
- Response: `{ subjects: [{ id,title,slug,description,category,order }] }`
- Authorization/status same as Course detail.

4. GET Subject Chapters
- Method/path: `GET /api/v1/student/shared-curriculum/courses/:courseId/subjects/:subjectId/chapters`
- Controller: `listSharedCurriculumChapters`
- Middleware: `studentAuth`
- Params: `courseId`, `subjectId`.
- Query: none allowed.
- Validation: both IDs must be ObjectId; invalid subject id returns 400.
- Authorization: enrolled active Course plus active CourseCurriculum for requested subject.
- Response: `{ chapters: [{ id,title,slug,description,order,subjectOrder,noteCount?,questionCount? }] }`
- Limitation: this list does not include note/question counts.

5. GET Chapter detail
- Method/path: `GET /api/v1/student/shared-curriculum/chapters/:chapterId`
- Controller: `getSharedCurriculumChapter`
- Middleware: `studentAuth`
- Params: `chapterId`.
- Query: none allowed.
- Authorization: direct-ID protection via `getAuthorizedChapterForStudent`.
- Response: `{ chapter: { id,title,slug,description,order,subjectOrder,noteCount,questionCount,subject } }`
- Status: 200, 400 invalid id, 401, 403, 404 non-disclosing inaccessible/not found.

6. GET Chapter Notes
- Method/path: `GET /api/v1/student/shared-curriculum/chapters/:chapterId/notes`
- Controller: `listSharedCurriculumNotes`
- Middleware: `studentAuth`
- Params: `chapterId`.
- Query allowlist: `page`, `limit`, `search`, `sortBy`, `sortOrder`.
- Pagination: default page 1, limit 20, max limit 100; response includes `{ notes, items, page, limit, total, totalPages, hasNextPage, hasPreviousPage }`.
- Search: max 100 chars, escaped regex against title.
- Sort allowlist: `order`, `title`, `createdAt`, `updatedAt`; sortOrder `asc|desc`; default `{ order: 1, title: 1, _id: 1 }`.
- Authorization: active valid chapter assignment.
- Content filter: `active: true`, `published: true`.
- Response notes exclude `content`.
- Status: 200, 400, 401, 403, 404.

7. GET Note detail
- Method/path: `GET /api/v1/student/shared-curriculum/notes/:noteId`
- Controller: `getSharedCurriculumNote`
- Middleware: `studentAuth`
- Params: `noteId`.
- Query: none allowed.
- Filter: note must be `active: true`, `published: true`.
- Authorization: note chapter must be authorized for student and note subject must match authorized subject.
- Response: `{ note: { id,title,content,order,updatedAt } }`
- Status: 200, 400 invalid id, 401, 403, 404.

8. GET Chapter Practice Questions
- Method/path: `GET /api/v1/student/shared-curriculum/chapters/:chapterId/questions`
- Controller: `listSharedCurriculumQuestions`
- Middleware: `studentAuth`
- Params: `chapterId`.
- Query allowlist: `page`, `limit`, `search`, `questionType`, `difficulty`, `tags`, `sortBy`, `sortOrder`.
- Pagination: same as notes.
- Search: max 100 chars, escaped regex against questionText.
- `questionType`: one of `MCQ`, `ShortAnswer`, `LongAnswer`, `Coding`.
- `difficulty`: one of `Easy`, `Medium`, `Hard`.
- `tags`: comma-separated, max 20 tags, each max 80 chars, uses `$all`.
- Sort allowlist: `order`, `questionType`, `difficulty`, `marks`, `createdAt`, `updatedAt`; default `{ order: 1, createdAt: 1, _id: 1 }`.
- Filter: `active: true`, `studentVisible: true`.
- Response excludes answer fields and includes visible prompt fields.
- Status: 200, 400, 401, 403, 404.

9. GET Practice Question detail
- Method/path: `GET /api/v1/student/shared-curriculum/questions/:questionId`
- Controller: `getSharedCurriculumQuestion`
- Middleware: `studentAuth`
- Params: `questionId`.
- Query: none allowed.
- Filter: `active: true`, `studentVisible: true`.
- Authorization: question chapter must be authorized for student and question subject must match authorized subject.
- Response: `{ question }` with visible prompt fields only.
- Status: 200, 400 invalid id, 401, 403, 404.

# 17. STUDENT PORTAL CURRENT UI AND ROUTES

Route configuration in `student-portal/src/App.jsx`:
- `#/login`: `Login`, public/unprotected by route but rendered when no session.
- `#/dashboard`: `Dashboard`, protected, depends on profile and my courses.
- `#/profile`: `Profile`, protected, profile state.
- `#/courses`: `Courses`, protected, API `getMyCourses`.
- `#/courses/:courseId/modules`: `Modules`, protected, API `getCourseModules`.
- `#/courses/:courseId/modules/:moduleId/chapters`: `Chapters`, protected, API `getModuleChapters`.
- `#/courses/:courseId/modules/:moduleId/chapters/:chapterId/notes`: `Notes`, protected, API `getChapterNotes`.
- `#/courses/:courseId/modules/:moduleId/chapters/:chapterId/notes/:noteId`: `NoteDetail`, protected, API `getNote`.
- `#/courses/:courseId/modules/:moduleId/chapters/:chapterId/exam`: `ExamInstructions`, protected, API `startExam`.
- `#/exams/:attemptId`: `ActiveExam`, protected, uses active/resumed attempt.
- `#/exam-submitted`: `ExamResultSummary`, protected.
- `#/results`: `Results`, protected, API `getMyResults`.
- `#/results/:resultId`: `ResultDetail`, protected, API `getMyResult`.

Existing implemented areas:
- Dashboard: implemented.
- Profile: implemented.
- My Courses: implemented.
- Legacy Course Modules: implemented.
- Legacy Chapters: implemented.
- Legacy Notes: implemented.
- Exams: implemented for legacy MCQ exams.
- Results: implemented.

Not implemented in Student Portal:
- Shared Curriculum Courses.
- Shared Subjects.
- Shared Chapters.
- Shared Notes.
- Shared Practice Questions.
- MCQ/ShortAnswer/LongAnswer/Coding shared-question renderers.

# 18. PHASE 3B GAP ANALYSIS

Needed items:
- API client functions: not existing. Add to `student-portal/src/api/studentApi.js`.
- Route definitions: not existing. Modify `student-portal/src/App.jsx` hash parser, route renderer, `routeToHash`, selection helpers.
- Navigation entry: not existing. Modify `student-portal/src/components/AppShell.jsx`, likely add "Shared Curriculum" or route from course cards.
- Course list screen: reusable `InfoCard`, `StateBlock`, `Badge`; new page likely `SharedCourses.jsx`; modify `App.jsx`.
- Course overview screen: reusable breadcrumbs/cards; new page likely `SharedCourseDetail.jsx`.
- Subject list/navigation: no current subject component; new page/component likely required.
- Assigned Chapter list: reusable `InfoCard`; new component likely required.
- Chapter detail: new page likely `SharedChapterDetail.jsx`.
- Note list: can reuse `Notes.jsx` patterns but should be separate to avoid legacy params; new `SharedNotes.jsx`.
- Note detail: can reuse styling from `NoteDetail.jsx`; new `SharedNoteDetail.jsx`.
- Practice Question list: new page with filters/pagination.
- Practice Question detail: new page.
- MCQ rendering: new component; display options only, no answer reveal.
- ShortAnswer rendering: new component; prompt only, no model answer.
- LongAnswer rendering: new component; prompt only, no detailed answer/key points.
- Coding rendering: new component; display language/problem/starter/sample I/O only, no solution/coding explanation.
- Filters: add questionType, difficulty, tags/search; use URL/query-like state in hash or local component state.
- Pagination: implement page/limit using Phase 3A contract.
- Loading states: reuse `StateBlock`.
- Empty states: reuse `StateBlock`.
- Safe error states: follow existing 403/404 non-disclosing copy patterns.
- Responsive behavior: existing CSS card/grid patterns can be extended.
- Legacy UI isolation: keep current `/courses/:courseId/modules...` routes unchanged.

Primary dependencies:
- Phase 3A backend routes.
- Existing Student JWT session.
- Existing shared UI components.

Risks:
- Confusing legacy Course "Open Course" with shared curriculum Course route.
- Accidentally exposing answer fields if rendering raw unexpected payloads.
- Breaking active exam leave-guard in `App.jsx` while adding routes.
- Hash route collisions with existing `/courses/.../modules`.
- No backend `notesEnabled` check on shared notes; Phase 3A currently uses Enrollment validity, not `notesEnabled`, for shared notes.

# 19. ANSWER PRIVACY AND SECURITY FINDINGS

PASS findings:
- `SharedQuestion` answer fields are `select:false`.
- Student shared question controller never explicitly selects hidden answer fields.
- Student shared question serializer includes only prompt-safe fields.
- Shared Note detail exposes content only for active/published notes and authorized chapters.
- Shared Question list/detail filters on `active: true` and `studentVisible: true`.
- Shared Chapter direct access requires active CourseCurriculum through active valid Enrollment.
- Unknown query fields, dotted keys, and `$` keys are rejected in Phase 3A.
- Search strings have max length and escaped regex.
- Pagination has positive integer validation and max limit 100.
- Sort fields and enum filters are allowlisted.
- Phase 3A routes are GET-only.
- Admin shared routes are mounted only behind Admin `protect`.
- Public routes do not mount shared curriculum.

Security notes:
- Student `listSharedCurriculumNotes` does not check Enrollment `notesEnabled`; it relies on active Enrollment, access dates, Course, CourseCurriculum, and note publication.
- Student `listSharedCurriculumQuestions` does not check Enrollment `examEnabled`; these are practice/study questions, not exam attempts.
- GET request bodies are ignored by the controller, but Express still parses JSON globally.
- `studentPortalSerializers.js` includes admin serializers that expose legacy `correctOption`/`explanation`; these are used by admin/legacy paths, not Phase 3A Student shared routes.

# 20. LEGACY COMPATIBILITY RISKS

Risks for Phase 3B:
- Do not remove or rename current Student Portal legacy routes.
- Do not change `getMyCourses` response assumptions; legacy Courses page depends on Enrollment shape.
- Do not reroute `Open Course` unless adding a clearly separate shared entry.
- Do not change legacy `Chapters.jsx` exam button behavior; exams still require legacy CourseModule/Chapter.
- Do not modify `studentExamController.js` to use `SharedQuestion`.
- Do not alter legacy `Question`, `ExamAttempt`, or `Result` schemas during Phase 3B.

# 21. EXAM INTEGRATION BOUNDARY

VERIFIED FROM SOURCE:
- Current exam generation selects from `Question.find({ course, module, chapter, active: true }).select('+correctOption')`.
- `SharedQuestion` is not imported by `studentExamController.js`.
- `ExamAttempt.questionIds` references model `Question`, not `SharedQuestion`.
- `presentationSnapshot` stores MCQ text/options/marks from legacy Question.
- Result creation is tied to legacy `ExamAttempt`.
- `SharedQuestion.examEligible` exists, but no runtime exam selection uses it.

Boundary decision:
- Automatic SharedQuestion exam integration is unavailable.
- Phase 3B should not connect SharedQuestion to exams.
- Shared Practice Questions should be rendered as read-only study/practice prompts only.

# 22. BUILD AND STATIC VERIFICATION RESULTS

PASS:
- Command: `npm run build`
- Workdir: `D:\ds-ai-automation\student-portal`
- Result: Vite production build completed successfully; 54 modules transformed; output written to `student-portal/dist`.

PASS:
- Command: `node --check src\controllers\studentSharedCurriculumController.js; node --check src\routes\studentPortalRoutes.js; node --check src\middleware\studentAuth.js; node --check src\middleware\studentAccess.js; node --check src\models\SharedQuestion.js; node --check src\models\CourseCurriculum.js`
- Workdir: `D:\ds-ai-automation\server`
- Result: no syntax errors output.

PASS:
- Command: `rg -n 'shared-curriculum|listSharedCurriculum|studentAuth|studentVisible|correctOption|modelAnswer|detailedAnswer|solutionCode|codingExplanation|select' src\routes src\controllers src\utils src\models`
- Workdir: `D:\ds-ai-automation\server`
- Result: confirmed route mounts, Student shared filters, hidden answer fields, Admin-only selects, and legacy exam selects.

FAIL:
- Command: `git status --short; git log --oneline -5`
- Workdir: `D:\ds-ai-automation`
- Result: failed with "not a git repository".
- Reason: `.git` entry exists but Git cannot use it.

FAIL:
- Command: `git diff --stat`
- Workdir: `D:\ds-ai-automation`
- Result: failed because the directory is not recognized as a Git repository.

FAIL THEN PASS:
- Initial privacy `rg` command failed from PowerShell quoting.
- Rerun with simplified quoting passed, as listed above.

NOT RUN:
- Backend start/dev server: prohibited by task.
- Frontend dev servers: prohibited by task.
- MongoDB/API runtime requests: prohibited by task.
- Seeds/migrations/index scripts: prohibited by task.
- Database-dependent tests: prohibited by task.
- `.env` inspection: prohibited by task.

# 23. DATABASE/RUNTIME VERIFICATION LIMITATIONS

No MongoDB connection was made. Therefore these are UNKNOWN:
- Actual collection contents.
- Existing indexes in the live database.
- Whether seed data exists.
- Whether any CourseCurriculum records exist.
- Whether any StudentAccount/Enrollment records exist.
- Whether Phase 3A APIs work against real data.
- Whether current `.env` values are correct.

# 24. CURRENT ISSUES AND BLOCKERS

Issues:
- Git status/history unavailable because `.git` is unusable.
- Student Portal has no Phase 3B implementation.
- CRM/Admin frontend has no shared curriculum management UI despite backend Admin APIs.
- Phase 3A backend has no Student Portal consumer yet.
- Shared curriculum notes/questions do not use Enrollment `notesEnabled`/`examEnabled`; this may be intentional but should be confirmed before product rollout.
- CourseCurriculum has no access window or per-assignment permission fields.

Blockers for Phase 3B:
- No source blocker found. Backend Phase 3A source exists.
- Student Portal source exists and builds.

# 25. EXACT NEXT SAFE IMPLEMENTATION STEP

Implement Phase 3B in `student-portal` only, starting with API client functions and read-only routes for the already-mounted Phase 3A backend:

1. Add shared-curriculum API functions to `student-portal/src/api/studentApi.js`.
2. Add isolated hash routes under a new prefix such as `#/shared-curriculum/...`.
3. Add read-only pages for shared courses, course overview, subjects/chapters, notes, and practice questions.
4. Keep all legacy `/courses/:courseId/modules...` routes and exam routes unchanged.
5. Build Student Portal after implementation.

# 26. RECOMMENDED PHASE 3B FILE PLAN

Likely new files:
- `student-portal/src/pages/SharedCurriculumCourses.jsx`
- `student-portal/src/pages/SharedCurriculumCourse.jsx`
- `student-portal/src/pages/SharedCurriculumChapter.jsx`
- `student-portal/src/pages/SharedCurriculumNotes.jsx`
- `student-portal/src/pages/SharedCurriculumNoteDetail.jsx`
- `student-portal/src/pages/SharedCurriculumQuestions.jsx`
- `student-portal/src/pages/SharedCurriculumQuestionDetail.jsx`
- `student-portal/src/components/SharedQuestionRenderer.jsx`
- Optional: `student-portal/src/components/PaginationControls.jsx`
- Optional: `student-portal/src/components/FilterBar.jsx`

Likely modified files:
- `student-portal/src/api/studentApi.js`
- `student-portal/src/App.jsx`
- `student-portal/src/components/AppShell.jsx`
- `student-portal/src/index.css`

Do not modify backend in Phase 3B unless a verified backend bug blocks UI integration.

# 27. FILES THAT MUST NOT BE MODIFIED IN PHASE 3B

Do not modify during Phase 3B:
- `.env` files or any secret files.
- `server/src/models/ExamAttempt.js`
- `server/src/models/Result.js`
- `server/src/models/Question.js`
- `server/src/controllers/studentExamController.js`
- `server/src/controllers/resultAdminController.js`
- `server/src/controllers/learningAdminController.js` unless intentionally changing legacy Admin behavior.
- `server/src/routes/studentPortalRoutes.js` unless backend contract changes are explicitly approved.
- `server/src/controllers/studentSharedCurriculumController.js` unless a verified Phase 3A bug is found.
- Seed, migration, cleanup, or index scripts.
- Legacy Student Portal pages in ways that change existing URLs/behavior: `Courses.jsx`, `Modules.jsx`, `Chapters.jsx`, `Notes.jsx`, `NoteDetail.jsx`, `ExamInstructions.jsx`, `ActiveExam.jsx`.

# 28. HANDOFF ARTIFACTS CREATED

Created:
- `D:\ds-ai-automation\docs\AI_PROJECT_HANDOFF_REPORT.md`
- `D:\ds-ai-automation\AI_PROJECT_HANDOFF_REPORT.txt`
- `D:\ds-ai-automation\AI_PROJECT_HANDOFF_PACKAGE.zip`

ZIP contents intended:
- `AI_PROJECT_HANDOFF_REPORT.txt`
- `docs/AI_PROJECT_HANDOFF_REPORT.md`

# 29. FINAL READINESS DECISION

READY_FOR_PHASE_3B_IMPLEMENTATION

Reason:
- Phase 3A backend source was actually found and statically verified.
- Student Portal source was actually found and production build passed.
- Phase 3B UI is absent, which is expected as the next implementation phase.
- No backend/project source blocker was found for beginning isolated Student Portal integration.

# 30. COPY-PASTE CONTEXT FOR ANOTHER AI

```text
Project path: D:\ds-ai-automation

This is a DS Computer Institute full-stack project with four root-level apps:
- server: Node/Express/Mongoose API.
- client: CRM/Admin React/Vite frontend.
- public-website: public React/Vite website.
- student-portal: Student React/Vite portal.

Use root-level folders as canonical. Ignore PROJECT_DISCOVERY snapshots. Git status/history is unavailable because git commands say this is not a repository even though .git exists.

Backend entry: server/src/index.js. API mounts:
- /api/auth
- /api/v1/public
- /api/v1/student
- /api/courses
- /api/v1/admin/learning
- /api/v1/admin/results
- /api/v1/admin
- /api/leads, /api/payments, /api/students, /api/ai, /api/dashboard

Admin auth:
- POST /api/auth/login, email/password, JWT { id, role }, expires 7d.
- Middleware: server/src/middleware/auth.js.
- CRM stores token/user in localStorage.

Student auth:
- POST /api/v1/student/auth/login, phone/password.
- Phone normalized to 10 digits.
- JWT { sub: StudentAccount id, studentId, role: student, tokenType: student }, expires 8h.
- Middleware: server/src/middleware/studentAuth.js.
- Student Portal stores session in sessionStorage key ds_student_portal_session.

Student authorization chain for shared curriculum:
Student token -> StudentAccount Active/not locked -> Student Active -> Enrollment Active and accessStartDate/accessEndDate valid -> Course active/status Active -> active CourseCurriculum -> active LearningSubject -> active LearningChapter -> active/published SharedNote or active/studentVisible SharedQuestion.

Legacy learning model:
Course -> CourseModule -> Chapter -> Note/Question.
Legacy Student routes:
- GET /api/v1/student/courses
- GET /api/v1/student/courses/:courseId/modules
- GET /api/v1/student/courses/:courseId/modules/:moduleId/chapters
- GET /api/v1/student/courses/:courseId/modules/:moduleId/chapters/:chapterId/notes
- GET /api/v1/student/courses/:courseId/modules/:moduleId/chapters/:chapterId/notes/:noteId
Do not break these in Phase 3B.

Shared curriculum model:
LearningSubject -> LearningChapter. SharedNote and SharedQuestion belong to subject+chapter. CourseCurriculum assigns one shared chapter to one Course.
CourseCurriculum has fields course, subject, chapter, active, subjectOrder, chapterOrder, assignedBy, assignedAt. It does NOT have notesEnabled, practiceQuestionsEnabled, examEnabled, accessStartAt, accessEndAt.

SharedQuestion:
Types: MCQ, ShortAnswer, LongAnswer, Coding.
Visibility: studentVisible boolean.
Exam eligibility: examEligible boolean, only MCQ can be true.
Hidden select:false answer fields: correctOption, explanation, modelAnswer, detailedAnswer, keyPoints, solutionCode, codingExplanation.
Safe Student prompt fields: questionType, questionText, difficulty, marks, order, tags, MCQ options, and Coding programmingLanguage/problemStatement/starterCode/sampleInput/sampleOutput.

Verified completed phases:
- Phase 1 shared models: complete.
- Phase 2A subject/chapter Admin APIs: complete.
- Phase 2B SharedNote Admin APIs: complete.
- Phase 2C multi-type SharedQuestion Admin APIs: complete.
- Phase 2D CourseCurriculum Admin APIs: complete.
- Phase 3A Student shared read APIs: complete.
- Phase 3B Student Portal shared UI: NOT implemented.

Exact Phase 3A Student routes, all under /api/v1/student and protected by studentAuth:
- GET /shared-curriculum/courses -> listSharedCurriculumCourses
- GET /shared-curriculum/courses/:courseId -> getSharedCurriculumCourse
- GET /shared-curriculum/courses/:courseId/subjects -> listSharedCurriculumSubjects
- GET /shared-curriculum/courses/:courseId/subjects/:subjectId/chapters -> listSharedCurriculumChapters
- GET /shared-curriculum/chapters/:chapterId -> getSharedCurriculumChapter
- GET /shared-curriculum/chapters/:chapterId/notes -> listSharedCurriculumNotes
- GET /shared-curriculum/notes/:noteId -> getSharedCurriculumNote
- GET /shared-curriculum/chapters/:chapterId/questions -> listSharedCurriculumQuestions
- GET /shared-curriculum/questions/:questionId -> getSharedCurriculumQuestion

Phase 3A query rules:
- Courses/course/subjects/chapters/chapter/note detail/question detail allow no query params.
- Notes list allows page, limit, search, sortBy, sortOrder. Default page 1 limit 20 max 100. Sort fields order/title/createdAt/updatedAt.
- Questions list allows page, limit, search, questionType, difficulty, tags, sortBy, sortOrder. questionType MCQ/ShortAnswer/LongAnswer/Coding. difficulty Easy/Medium/Hard. tags comma-separated max 20 tags. Sort fields order/questionType/difficulty/marks/createdAt/updatedAt.
- Unknown, dotted, or $ query keys rejected. Search length max 100 and regex escaped.

Student Portal current state:
- Directory: student-portal.
- React/Vite, dev port 5176.
- API client: student-portal/src/api/studentApi.js with base VITE_API_BASE_URL or http://localhost:5000/api/v1/student.
- Hash router in student-portal/src/App.jsx.
- Current routes: #/login, #/dashboard, #/profile, #/courses, #/courses/:courseId/modules, #/courses/:courseId/modules/:moduleId/chapters, #/courses/:courseId/modules/:moduleId/chapters/:chapterId/notes, #/courses/:courseId/modules/:moduleId/chapters/:chapterId/notes/:noteId, #/courses/:courseId/modules/:moduleId/chapters/:chapterId/exam, #/exams/:attemptId, #/exam-submitted, #/results, #/results/:resultId.
- No shared-curriculum routes/API functions/pages/components were found.

Exam boundary:
- Current exams use legacy Question model only.
- studentExamController imports Question, not SharedQuestion.
- ExamAttempt.questionIds ref Question.
- ExamAttempt stores hidden answerSnapshot and presentationSnapshot.
- Result is created from legacy ExamAttempt.
- SharedQuestion.examEligible exists but is not connected to exam generation.
- Do not integrate SharedQuestion into exams during Phase 3B.

Phase 3B required work:
- Add shared API client functions in student-portal/src/api/studentApi.js.
- Add isolated hash routes under a new prefix like #/shared-curriculum.
- Add navigation entry or course-card entry without changing legacy routes.
- Add pages for shared courses, course overview, subjects, chapters, chapter detail, notes list/detail, practice questions list/detail.
- Add renderers for MCQ, ShortAnswer, LongAnswer, Coding that never reveal hidden answer fields.
- Add filters, pagination, loading, empty, 403/404 safe error states.
- Keep legacy modules/chapters/notes/exams/results unchanged.

Verification already run:
- student-portal npm run build: PASS.
- server node --check on Phase 3A/controller/router/auth/models: PASS.
- source privacy/route grep: PASS.
- git status/diff: FAIL, not a git repository.

Known blockers:
- No source blocker for Phase 3B.
- Git unavailable.
- No DB/runtime verification was performed, and .env was not read.

Exact next action:
Implement Phase 3B in student-portal only. Start by adding Phase 3A API client functions, then add isolated shared-curriculum hash routes/pages/components. Do not modify backend exams, legacy learning flow, database scripts, seeds, migrations, or .env.
```
