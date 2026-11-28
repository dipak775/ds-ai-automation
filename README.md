# DS Computer Institute AI Automation System

Full-stack local management system for DS Computer Institute. It includes admin login, dashboard summaries, course, lead, student, payment, certificate, print, export, and AI message tools.

## Completed Features

- Admin login with JWT authentication.
- Dashboard summary cards for institute operations.
- Course CRUD with active/inactive status and category support.
- Lead CRUD with status, follow-up tracking, search, filters, and CSV export.
- Student CRUD with course, fee, attendance, exam, certificate eligibility, search, filters, and CSV export.
- Payment installment entry, student fee summary, payment history, receipt printing, payment search/filter, and CSV export.
- Certificate report with eligibility checks and QR/online verification.
- Admission form print.
- Payment receipt print.
- AI reply and follow-up generator with OpenAI support and local mock mode.
- Mock AI intent handling for course enquiries, address, contact, certificate, admission/demo, payment/installment/refund, and common course categories.

## Public API Step 1

### Architecture

- Separate Public Website.
- Separate CRM Frontend.
- Shared Central API.
- Single MongoDB database.

The public website and CRM are separate frontends. Both communicate with the shared API server, and only the API server connects to MongoDB.

### Institute Contact Details

```text
Call: 7679004777
WhatsApp: 8327587395
Email: dscidqg@gmail.com
Address: Thana Road, Dhupguri, West Bengal
```

### Development URLs

```text
Website: http://localhost:5174
CRM (admin): http://localhost:5173
Student portal: http://localhost:5175
API: http://localhost:5000
```

### Public APIs

```text
GET /api/v1/public/courses
GET /api/v1/public/courses/:slug
GET /api/v1/public/settings
POST /api/v1/public/enquiries
POST /api/v1/public/demo-bookings
POST /api/v1/public/admissions
```

### PowerShell Test Examples

Create public enquiry:

```powershell
$body = @{
  name = "Rahul Sharma"
  phone = "7679004777"
  interestedCourse = "Python"
  message = "I want course details"
} | ConvertTo-Json

Invoke-RestMethod `
  -Method Post `
  -Uri "http://localhost:5000/api/v1/public/enquiries" `
  -ContentType "application/json" `
  -Body $body
```

Create demo booking:

```powershell
$body = @{
  name = "Priya Singh"
  phone = "8327587395"
  interestedCourse = "Full Stack Development"
  preferredDate = "2026-07-20"
  preferredTime = "11:00 AM"
} | ConvertTo-Json

Invoke-RestMethod `
  -Method Post `
  -Uri "http://localhost:5000/api/v1/public/demo-bookings" `
  -ContentType "application/json" `
  -Body $body
```

Create admission request:

```powershell
$body = @{
  name = "Aman Verma"
  phone = "7679004777"
  interestedCourse = "PGDCA"
  address = "Thana Road, Dhupguri, West Bengal"
  message = "Please contact me for admission"
} | ConvertTo-Json

Invoke-RestMethod `
  -Method Post `
  -Uri "http://localhost:5000/api/v1/public/admissions" `
  -ContentType "application/json" `
  -Body $body
```

### Important Rules

- Public website must not access MongoDB directly.
- Public website must not call AI/LLM directly.
- AI routes are CRM-only and protected.
- Public admission creates a pending lead/request, not a student directly.

## Requirements

- Node.js 20.19+
- MongoDB running locally or MongoDB Atlas
- npm
- Optional: OpenAI API key for real AI replies

## MongoDB Setup

For local MongoDB, start MongoDB and use:

```env
MONGO_URI=mongodb://127.0.0.1:27017/ds-ai-automation
```

For MongoDB Atlas, use your Atlas connection string:

```env
MONGO_URI=mongodb+srv://USER:PASSWORD@CLUSTER.mongodb.net/ds-ai-automation
```

Keep the database name stable so certificates, payments, and student records remain connected.

## How To Run Server

```bash
cd server
npm ci
```

Copy `server/.env.example` to `server/.env` (and likewise for `client`, `student-portal`, `public-website`), then edit it. Minimum values:

```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://127.0.0.1:27017/ds-ai-automation
JWT_SECRET=replace-with-a-long-random-secret
AI_MOCK_MODE=true
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4.1-mini
```

Development-only seed commands are never run by application startup. To create an Admin explicitly, set `DEV_ADMIN_NAME`, `DEV_ADMIN_EMAIL`, and a `DEV_ADMIN_PASSWORD` of at least 12 characters, then run:

```bash
npm run seed:admin
```

Start server:

```bash
npm run dev
```

Server runs at:

```text
http://localhost:5000
```

Health check:

```text
http://localhost:5000/api/health
```

## How To Run Client

```bash
cd client
npm ci
```

Copy `client/.env.example` to `client/.env` if needed:

```env
VITE_API_URL=http://localhost:5000/api
```

Start client:

```bash
npm run dev
```

Open the Vite URL shown in the terminal, usually:

```text
http://localhost:5173
```

## Admin Login

No production or default Admin credentials are embedded in the source. Use an existing Admin account, or run the explicit development-only seed command with credentials supplied through environment variables.

## Mock AI Mode

Mock AI mode works without OpenAI billing or API access.

In `server/.env`:

```env
AI_MOCK_MODE=true
```

Mock mode supports common WhatsApp-ready replies for:

- Course enquiries: Python, Java, coding/programming, web designing, full stack, computer, accounting, hardware/networking.
- Address/location.
- Contact/phone/WhatsApp.
- Certificate policy and certificate validity.
- Admission/demo.
- Payment/installment/refund.

Student-facing mock replies do not include a mock-mode note.

## OpenAI API Setup

To use real OpenAI replies, update `server/.env`:

```env
AI_MOCK_MODE=false
OPENAI_API_KEY=your-openai-api-key
OPENAI_MODEL=gpt-4.1-mini
```

Restart the server after changing `.env`.

If OpenAI quota is missing or the API key is not configured, the server can fall back to mock responses when fallback conditions are met.

## Certificate QR Verification

Certificate reports generate a certificate ID and QR code for online verification.

Local verification URL format:

```text
http://localhost:5173/verify-certificate/<CERTIFICATE_ID>
```

Backend verification API:

```text
GET /api/certificates/verify/:certificateId
```

For production, update certificate verification URLs to the deployed client domain.

## Print Settings

Use these browser print settings for certificate, admission form, and payment receipt:

- Paper size: A4
- Orientation:
  - Certificate: use the orientation shown by the certificate print page, usually landscape for the certificate report.
  - Admission form: portrait.
  - Payment receipt: A4 portrait.
- Turn off browser Headers and Footers.
- Enable Background graphics.
- Scale: Default or 100%.
- Destination: Printer or Save as PDF.

Payment receipt is designed as a clean A4 half-page receipt. The receipt print toolbar is hidden during printing.

## Backup Instruction

Back up MongoDB regularly before major changes.

Local MongoDB backup example:

```bash
mongodump --db ds-ai-automation --out backups/ds-ai-automation
```

Restore example:

```bash
mongorestore --db ds-ai-automation backups/ds-ai-automation/ds-ai-automation
```

Also back up:

- `server/.env`
- `client/.env`
- MongoDB data
- Any uploaded/student photo data if moved to file storage later

Do not commit `.env` files or real student data to public repositories.

## Future Deployment Notes

- Use MongoDB Atlas or a managed MongoDB instance.
- Set strong `JWT_SECRET` in production.
- Set `AI_MOCK_MODE=false` only when OpenAI API billing/key is ready.
- Configure production `VITE_API_URL` to the backend API URL.
- Configure CORS for the deployed frontend domain.
- Use HTTPS for client, server, certificate verification, and QR links.
- Update certificate QR verification URL generation from localhost to the production domain.
- Run production builds:

```bash
cd client
npm run build
```

```bash
cd server
npm start
```

- Keep database backups before every deployment or data migration.

## Reliability and Security Notes

Full details: [docs/SECURITY.md](docs/SECURITY.md).

- Async route errors become clean 400/404/409 JSON responses instead of crashing the API.
- Admin/student login is constant-time, throttled per IP+account, with one generic failure message; admin logout revokes every session.
- Rate limits use Redis when `REDIS_URL` is set (shared across instances) and fall back to memory otherwise.
- Search text is escaped and length-capped; request bodies with `$` keys are rejected; query strings cannot inject operators.
- Payments are validated and race-safe; a student's paid amount only changes through the Payments module.
- New certificates use a random `DSC-XXXX-XXXX-XXXX` number; old `DSCI-` numbers still verify with masked details.
- Public forms have a honeypot, timing check, body cap and per-IP/per-phone limits, and never overwrite an existing lead.
- Never commit `.env` files. If a `.env` was ever shared (zip, chat, email), rotate `JWT_SECRET` and any admin password.
