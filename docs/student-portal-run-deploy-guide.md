# Student Portal Run and Deployment Guide

## 1. Final Architecture

- Public Website: public marketing and enquiry/admission forms.
- Admin CRM: institute administration, students, courses, payments, portal accounts, enrollments, learning content, questions and results.
- Student Portal: separate frontend for student login, enrolled courses, notes, exams and results.
- Central Backend: single API source for Public Website, CRM and Student Portal.
- Single MongoDB: central source of truth. The legacy ExamApp database is not the authority.

## 2. Development Services

Run each service in a separate PowerShell terminal.

Backend:

```powershell
cd D:\ds-ai-automation\server
npm run dev
```

CRM:

```powershell
cd D:\ds-ai-automation\client
npm run dev
```

Public Website:

```powershell
cd D:\ds-ai-automation\public-website
npm run dev
```

Student Portal:

```powershell
cd D:\ds-ai-automation\student-portal
npm run dev
```

## 3. Development URLs

- Backend: `http://localhost:5000`
- Student Portal: `http://localhost:5176`
- Public Website: follows `public-website` Vite configuration/output.
- Admin CRM: follows `client` Vite configuration/output.

## 4. Environment Variable Names

Backend variable names expected by source:

- `PORT`
- `MONGO_URI`
- `JWT_SECRET`
- `AI_MOCK_MODE`
- `OPENAI_API_KEY`
- `OPENAI_MODEL`

Public Website:

- `VITE_PUBLIC_API_BASE_URL`
- `VITE_STUDENT_PORTAL_URL`

Student Portal:

- `VITE_API_BASE_URL`

Do not commit or expose real `.env` files or secret values.

## 5. Recommended Production Layout

Example only. Actual domains must be configured later.

- Main/Public Website: `https://example.com`
- Student Portal: `https://student.example.com`
- Admin CRM: `https://admin.example.com`
- API: `https://api.example.com`

## 6. Deployment Requirements

- Use HTTPS for all production applications.
- Set the Public Website `VITE_STUDENT_PORTAL_URL` to the deployed Student Portal URL.
- Set the Student Portal `VITE_API_BASE_URL` to the central Student API base.
- Backend CORS production configuration should allow only actual Public Website, CRM and Student Portal origins.
- Do not place JWTs in URLs.
- Do not expose `.env` files.
- Student Portal and other Vite SPAs need fallback/rewrite to `index.html` for client-side routes when deployed behind static hosting.

Build commands and output directories:

```powershell
cd D:\ds-ai-automation\client
npm run build
```

Output: `D:\ds-ai-automation\client\dist`

```powershell
cd D:\ds-ai-automation\public-website
npm run build
```

Output: `D:\ds-ai-automation\public-website\dist`

```powershell
cd D:\ds-ai-automation\student-portal
npm run build
```

Output: `D:\ds-ai-automation\student-portal\dist`

## 7. Admin Setup Workflow

1. Create the Student in CRM.
2. Open Student Portal Access in CRM.
3. Create or activate the Student Portal account.
4. Grant Course Enrollment.
5. Enable Notes and/or Exam access.
6. Build Course Modules, Chapters, Notes and Questions.
7. Student opens Public Website and chooses Student Login.
8. Student logs in using Institute-provided credentials.

## 8. Initial Real Setup

1. Create or select a real Student in CRM.
2. Open Student Portal Access.
3. Create or activate the Portal Account.
4. Grant one or more Course Enrollments.
5. Enable Notes and Exam permissions as required.
6. Open Learning Content.
7. Select the Course.
8. Create a Module.
9. Create a Chapter.
10. Create a published Note.
11. Create at least one active Question.
12. Student logs in from Public Website Student Login.
13. Verify My Courses, Notes, Exam and Results.

## 9. Access Rules

- Payment does not automatically grant access.
- Enrollment controls Student learning access.
- Public Website does not authenticate Students.
- Student Portal does not use the Admin token.
- ExamApp legacy database is not used as the authority.
