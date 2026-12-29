# CLAUDE.md: DS Computer Institute system (handoff and working rules)

Read this whole file before doing anything. It is the full state of the project as of 28 Dec 2026,
handed over from an online Claude session to local Claude Code.

## 1. The person you work for
- Owner of DS Computer Institute, Dhupguri, West Bengal (phone 7679004777, WhatsApp 8327587395). Not a developer.
- **Talk in romanized Bengali (Banglish), short and simple**, the way they write to you. Technical words stay English.
- They work on **Windows PowerShell 5.1**: no `&&`, give one command per line, use full paths (`D:\ds-ai-github\...`).
  Since you run commands yourself, do the work instead of handing them commands whenever you can.
- They paste command output back. Read it carefully, say plainly what it means, then the next single step.
- Ask before anything destructive or irreversible (force push, deleting data, dropping a database, changing Render settings).
- Never claim something works unless you ran it. Say clearly what you could not test.

## 2. What the system is
Four apps and one API, one MongoDB database. Only the API talks to MongoDB.

| App | Folder | Dev port | Stack | Live (Render service) |
|---|---|---|---|---|
| API | `server` | 5000 | Node 22, Express 4, Mongoose 9, JWT | `ds-ai-automation-api` |
| Admin panel | `client` | 5173 | React 18, Vite 6, Tailwind | `ds-ai-automation-admin` |
| Public website | `public-website` | 5174 | React, Vite, Tailwind, lucide | `ds-ai-automation-public-website` |
| Student portal | `student-portal` | 5175 | React, Vite, Vitest | `ds-ai-automation-student-portal` (https://ds-ai-automation-student.onrender.com) |

API prefixes: admin `/api/*` (students, courses, payments, leads, reminders, reports, ai, auth),
admin v1 `/api/v1/admin/*` (portal-accounts, enrollments, learning content), public `/api/v1/public/*`,
student `/api/v1/student/*`. Health check: `/api/health`. Redis is optional (shared rate-limit store).

## 3. Where things are
- `server/src/app.js` mounts routes, security headers, CORS, rate limits. `controllers/`, `routes/`, `models/`, `services/`, `utils/`, `middleware/`, `tests/`.
- Student login: `models/StudentAccount.js`, `controllers/studentPortalController.js`, `middleware/studentAuth.js`, `controllers/portalAdminController.js`, `services/portalAccountService.js`, `utils/defaultPassword.js`.
- Exams: `controllers/studentExamController.js` (pass mark 40, sends `serverTime` and `passMarkPercent`).
- Features added in this project: `services/feeReminderService.js` + `controllers/reminderController.js` (fee reminders),
  `services/tutorService.js` + `controllers/studentTutorController.js` (AI tutor from course notes),
  `services/enquiryBotService.js` + `controllers/publicChatController.js` (website chatbot, English/Bangla/Hindi, rule based),
  `services/performanceService.js` + `controllers/reportController.js` + `studentInsightsController.js` (risk reports, weak chapters).
- Frontends: admin pages in `client/src/pages` (FeeReminders, Reports, PortalAccess is a tab inside SharedCurriculum "Student Course Access"),
  portal pages in `student-portal/src/pages`, website `public-website/src/App.jsx` (large, one file) + `components/ChatWidget.jsx`, `CodeTerminal.jsx`.
- Each frontend has `src/ErrorBoundary.jsx` (readable crash screen instead of a blank page).
- Docs: `docs/NEW_FEATURES.md`, `docs/VERSIONING.md`, `CHANGELOG.md`, older reports in `docs/`.

## 4. Commands
```
server:          npm ci | npm run dev | npm test        (test = auth, content-runtime, security, features)
client:          npm ci | npm run dev | npm run build
student-portal:  npm ci | npm run dev | npm test | npm run build
public-website:  npm ci | npm run dev | npm run build
repo root:       npm install --legacy-peer-deps | npm run lint     (0 errors expected; ~42 warnings are known and accepted)
```
Server tests use an in-memory MongoDB, except `test:content-runtime`, which needs `MONGO_URI_TEST` pointing to a database named
exactly `ds_ai_content_assignment_test`. **Tests wipe their database. Never point `MONGO_URI_TEST` or any test at the real/production database.**

## 5. Environment (names only, values are secrets and live in untracked `.env` files)
`server/.env`: NODE_ENV, PORT, MONGO_URI, JWT_SECRET (32+ random chars), CORS_ALLOWED_ORIGINS (must list every frontend origin),
AI_MOCK_MODE, OPENAI_API_KEY, OPENAI_MODEL, REDIS_URL, REMINDER_PROVIDER, WHATSAPP_CLOUD_TOKEN, WHATSAPP_PHONE_NUMBER_ID,
WHATSAPP_REMINDER_TEMPLATE, INSTITUTE_PHONE, INSTITUTE_WHATSAPP. Frontends: `VITE_API_URL` (admin), `VITE_PUBLIC_API_BASE_URL` (website),
`VITE_API_BASE_URL` and optional `VITE_INSTITUTE_PHONE` (student portal). Vite variables are baked in at build time: restart/rebuild after changing.
**Never print, commit or paste real secrets.** `.env` is git-ignored; if `git status` ever lists one, stop.

## 6. Rules you must not break
- The **public website must never call an AI provider**. The chatbot is rule based on purpose (abuse and cost).
- Passwords are bcrypt hashed, never returned by any API. Password change or admin reset bumps `tokenVersion`, which signs out older tokens.
- New student => login created automatically: user ID = phone, password = first 4 English letters of the name (first capital) + `@` + last 3 digits of phone (`Rahu@210`).
  Short or non-English names are padded with `dsci`. A banner tells the student to change it (`usingDefaultPassword`).
- The tutor answers only from published notes assigned to the student's enrolled course, never from exam questions or answers.
- Input goes through `sanitizeInput` (objects with `$` keys are rejected) and `cleanText`. Keep using them for new endpoints.
- Rate limits exist on login, tutor, chatbot, reminders, password change. Keep them when refactoring.
- Mongoose 9: no `next()` in hooks (use plain async functions), use `returnDocument: 'after'` not `new: true`.

## 7. Version control (follow `docs/VERSIONING.md`)
- GitHub repo `dipak775/ds-ai-automation`. **`main` is always working.** Never commit straight to `main`.
- One branch per change, small commits with clear messages (`fix:`, `feat:`, `chore:`, `docs:`), run tests and build before pushing, open a pull request, wait for CI (`.github/workflows/ci.yml`), merge.
- Releases are tags (`v1.4.0`) plus a `CHANGELOG.md` entry. Rollback with `git revert`, or in Render deploy an earlier commit.
- `.gitattributes` forces LF line endings. Do not bulk-copy whole folders over the repo (that caused 170-file noise before).
- Local folders: `D:\ds-ai-github` = the git clone to work in. `D:\ds-ai-automation-new\ds-ai-automation` = older copy used to run the apps.
  `D:\ds-repo` = the owner's original folder with local-only data and `.env` files (do not delete; `.env` values come from there).

## 8. Current state (important)
- GitHub `main` is at commit `0e729e7` = **v1.3.0** (features, redesign, student logins, password change).
- **Not merged yet:** branch `audit/hardening-1` (10 commits, v1.4.0): mongoose 8 to 9 and vite 5 to 6 (0 `npm audit` vulnerabilities in all apps),
  exam auto-submit retry fix, password-change confirmation fix, crash screens, dashboard tolerant of bad data, 28 portal tests, lint, CI, changelog,
  versioning guide, Node 22.12 pinned in `render.yaml`. It is in the bundle `C:\Users\Pc\Downloads\files\ds-v1.4.0-hardening.bundle`.
  Apply with: `git fetch "<bundle path>" audit/hardening-1:audit/hardening-1`, then `git checkout audit/hardening-1`, then `npm ci` in all four apps
  (package files changed), check locally, push the branch, open a PR, let CI go green, merge, then tag:
  `v1.0.0`=845093c, `v1.1.0`=a1dc0a4, `v1.2.0`=dfe9c34, `v1.3.0`=0e729e7, `v1.4.0`=new main head.
- All checks passed on the online side: server suites (auth 10, security 22, features 36 + content runtime), 28 portal tests, lint 0 errors,
  builds, and a real-browser production-mode walkthrough (17/17). **GitHub Actions has never run yet.** If it fails, read the log and fix on the branch.
- After merging, redeploy on Render (Manual Deploy > Deploy latest commit): API first, then the three sites.
  Check the API service has `NODE_VERSION` 22.12.0 in the Render dashboard (dashboard values override `render.yaml`).
  The repo was temporarily private; confirm Render can still read it.

## 9. Open problems and ideas
1. **Live student portal dashboard does not open** (reported on the Render site: URL changes to `#/dashboard`, page does not show, all network calls return 200).
   Could not be reproduced: against old and new API locally it works. Crash screens now exist, so after deploying v1.4.0 the page should show an error text. Ask the owner for that text (or the browser Console error) and fix the cause.
2. Optional, not done: force password change at first login; auto-grant course access when a student is created (needs the right course mapping, owner said not now);
   English/Bangla/Hindi switch in the student portal (today English only); dark footer on the public website; reduce lint warnings in old large files.
3. WhatsApp Cloud API (automatic fee reminders) and OpenAI (tutor answers) are **not configured**. Without them the system uses WhatsApp click-to-chat links and notes-only answers, which work.
4. Free Render plan: the API sleeps, the first request after idle can take about a minute. That is not a bug.

## 10. How to work here
1. Read the relevant code before changing it. Prefer small, surgical changes in the style already used.
2. Add or update tests with every fix. A test must fail on the old behaviour (check it) and pass on the new.
3. Before saying done: run the affected tests, `npm run build` of touched frontends, `npm run lint`; for anything visible, open it in a browser.
4. Report to the owner in short Banglish: what changed, what you checked, what you could not check, and the one next step.
