# Production Deployment Guide

This guide prepares the current `ds-ai-automation` project for deployment. It does not include real credentials and does not require database cleanup, reset, migration, or seed commands.

## 1. Final Safe Project Preparation

1. Work from the project root: `D:\ds-ai-automation`.
2. Do not upload or commit real `.env` files.
3. Do not upload `node_modules`, `dist`, logs, duplicate backup files, or the `password` folder.
4. Run the local verification commands before deployment:
   - `npm run build` in `client`
   - `npm run build` in `student-portal`
   - `npm run build` in `public-website`
   - `node --check src\index.js` in `server`
5. Do not run Phase 3C cleanup, Phase 4 cleanup, database reset, migration, or seed scripts as part of deployment.

## 2. GitHub Repository Preparation

1. Create a private GitHub repository unless the code is intended to be public.
2. If `git status` fails in the local folder, repair the repository metadata or initialize a fresh Git repository before committing.
3. Confirm `.gitignore` is present at the project root.
4. Confirm `.env.example` files are included:
   - `server/.env.example`
   - `client/.env.example`
   - `student-portal/.env.example`
   - `public-website/.env.example`
5. Confirm real `.env` files are not staged.
6. Confirm `render.yaml` is included if using Render Blueprint deployment.

## 3. Files and Folders That Must Not Be Uploaded

Exclude:
- `server/.env`
- Any `.env`, `.env.local`, or environment-specific secret file.
- `password/`
- `node_modules/`
- `dist/` and `build/`
- `*.log`, `*.err.log`, and other runtime logs.
- Duplicate backup files such as `client/src/pages/Login (2).jsx`.
- Private keys such as `*.pem`, `*.key`, `*.p12`, `*.pfx`.
- Database dumps such as `*.sql`, `*.dump`, archives, or local backups.

## 4. MongoDB Atlas Setup

1. Create a MongoDB Atlas project.
2. Create a production cluster.
3. Create a database user with a strong password.
4. Restrict network access to the deployment provider where possible. If static egress IPs are unavailable, use the provider-recommended Atlas network configuration.
5. Copy the MongoDB connection string.
6. Set it only as the backend service `MONGO_URI` environment variable.
7. Do not paste the connection string into source files or documentation.

## 5. Backend Deployment

Recommended Render service:
- Type: Web Service
- Root directory: `server`
- Build command: `npm ci`
- Start command: `npm start`
- Health check path: `/api/health`

Required backend environment variables:
- `NODE_ENV=production`
- `PORT` supplied by provider or configured service port
- `MONGO_URI`
- `JWT_SECRET`
- `CORS_ALLOWED_ORIGINS`
- `OPENAI_API_KEY` if AI is enabled
- `OPENAI_MODEL` if using a specific model
- `AI_MOCK_MODE=true` or `false`

Do not run seed scripts automatically in production.

## 6. CRM/Admin Deployment

Recommended Render service:
- Type: Static Site
- Root directory: `client`
- Build command: `npm ci && npm run build`
- Publish directory: `dist`
- Rewrite rule: `/*` to `/index.html`

Required environment variables:
- `VITE_API_URL=https://<backend-domain>/api`
- `VITE_CERTIFICATE_VERIFY_BASE_URL=https://<certificate-verification-domain>`

The development fallback remains local, but production must configure both values.

## 7. Student Portal Deployment

Recommended Render service:
- Type: Static Site
- Root directory: `student-portal`
- Build command: `npm ci && npm run build`
- Publish directory: `dist`
- Rewrite rule: `/*` to `/index.html`

Required environment variable:
- `VITE_API_BASE_URL=https://<backend-domain>/api/v1/student`

## 8. Public Website Deployment

Recommended Render service:
- Type: Static Site
- Root directory: `public-website`
- Build command: `npm ci && npm run build`
- Publish directory: `dist`
- Rewrite rule: `/*` to `/index.html`

Required environment variables:
- `VITE_PUBLIC_API_BASE_URL=https://<backend-domain>/api/v1/public`
- `VITE_STUDENT_PORTAL_URL=https://<student-portal-domain>`

## 9. Environment Variable Setup

Use the `.env.example` files as templates only. Replace placeholders in the hosting dashboard, not in committed files.

Backend:
- `NODE_ENV`
- `PORT`
- `MONGO_URI`
- `JWT_SECRET`
- `CORS_ALLOWED_ORIGINS`
- `OPENAI_API_KEY`
- `OPENAI_MODEL`
- `AI_MOCK_MODE`

CRM/Admin:
- `VITE_API_URL`
- `VITE_CERTIFICATE_VERIFY_BASE_URL`

Student Portal:
- `VITE_API_BASE_URL`

Public Website:
- `VITE_PUBLIC_API_BASE_URL`
- `VITE_STUDENT_PORTAL_URL`

## 10. CORS Origin Configuration

Set backend `CORS_ALLOWED_ORIGINS` as a comma-separated list:

`https://<admin-domain>,https://<student-portal-domain>,https://<public-website-domain>`

Rules:
- Include exact origins only.
- Do not include paths.
- Do not include trailing slashes.
- Local origins are allowed automatically only outside production.

## 11. Production URL Wiring

Use these values:
- Admin to backend: `VITE_API_URL`
- Student Portal to backend: `VITE_API_BASE_URL`
- Public Website to backend: `VITE_PUBLIC_API_BASE_URL`
- Public Website to Student Portal: `VITE_STUDENT_PORTAL_URL`
- Certificate QR and verification URL: `VITE_CERTIFICATE_VERIFY_BASE_URL`

## 12. Certificate and QR Verification URL Setup

The certificate QR code uses:
- `VITE_CERTIFICATE_VERIFY_BASE_URL`
- Path: `/verify-certificate/:certificateId`

Set this to the public verification domain that serves the existing verification page. Do not point QR codes to Admin-only management routes.

## 13. SPA Rewrite Settings

For all static apps, configure:
- Source: `/*`
- Destination: `/index.html`
- Type: rewrite

This preserves refresh and direct navigation for SPA routes.

## 14. Custom Domain Connection

1. Add domains in the hosting provider.
2. Configure DNS records exactly as the provider instructs.
3. Wait for DNS propagation.
4. Update all frontend environment variables after final domains are known.
5. Update backend `CORS_ALLOWED_ORIGINS` with final domains.

## 15. HTTPS Expectations

Use HTTPS for all production domains. Do not configure production frontend variables with `http://` URLs.

The backend sends HSTS in production. Make sure the app is served behind HTTPS before using production domains publicly.

## 16. First Admin Account Handling

Use the existing safe admin seed process only when the production database has no Admin user and only from a controlled one-time environment. Do not commit the admin password or seed output.

Preferred process:
1. Set production backend environment variables.
2. Run the existing admin seed command only once if required.
3. Immediately change the password through the operational process used by the institute.
4. Remove any temporary seed-only environment values.

## 17. Post-Deployment Smoke Testing

Backend:
- Open `/api/health`.
- Confirm unexpected origins are rejected by browser requests.

Admin:
- Login.
- Open Dashboard.
- Open Shared Curriculum.
- Open Courses, Students, Portal Access, Legacy Learning, Exam Results.
- Generate a certificate QR and verify the URL domain.

Student Portal:
- Login as a real test student account.
- Open Dashboard/Profile.
- Open Courses.
- Open legacy notes.
- Open shared curriculum.
- Start and submit a legacy exam.
- Open Results.

Public Website:
- Load Home.
- Load Courses and one Course detail.
- Submit test enquiry/demo/admission entries only if the institute accepts test leads.
- Verify Student Login link goes to the production Student Portal.

## 18. Rollback Guidance

1. Keep the previous successful deployment active until smoke tests pass.
2. If a deployment fails, use the hosting provider rollback to the previous build.
3. Do not run database cleanup as a rollback.
4. If env values caused the issue, fix env values and redeploy the same source version.

## 19. Log Inspection Without Exposing Secrets

When checking logs:
- Look for status codes, route names, and error messages.
- Do not copy tokens, authorization headers, MongoDB URIs, OpenAI keys, passwords, or full request bodies into tickets or chat.
- Redact phone numbers and student personal data unless required for local admin troubleshooting.

## 20. Updating the Application Later

1. Make changes in a local branch or controlled working copy.
2. Run builds and relevant E2E checks.
3. Update `.env.example` when new environment variables are introduced.
4. Update `CORS_ALLOWED_ORIGINS` whenever frontend domains change.
5. Redeploy backend first when API contracts change.
6. Redeploy frontends after backend health passes.
