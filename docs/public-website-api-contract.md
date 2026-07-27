# Public Website API Contract

## Architecture Summary

- Public Website frontend: `http://localhost:5174`
- CRM frontend: `http://localhost:5173`
- API backend: `http://localhost:5000`
- Shared MongoDB
- Public website uses only `/api/v1/public/*`
- Public website must not call AI routes
- Public website must not access MongoDB

The Public Website and CRM are separate frontend applications. Both use the API backend, and the API backend is the only layer that connects to MongoDB.

## Base API URL

Development:

```text
http://localhost:5000/api/v1/public
```

Production planned:

```text
https://api.dscomputerinstitute.com/api/v1/public
```

## Public Endpoints

### GET /courses

Purpose:
Show course list on public website.

Response fields:

- `id`
- `title`
- `name`
- `slug`
- `duration`
- `fee`
- `category`
- `mode`
- `certificate`
- `description`
- `shortDescription`
- `thumbnailUrl`
- `highlights`
- `syllabus`

Example request:

```http
GET http://localhost:5000/api/v1/public/courses
```

Example response:

```json
{
  "success": true,
  "data": [
    {
      "id": "64f1c2a5b8a7d12345678901",
      "title": "Python Programming",
      "name": "Python Programming",
      "slug": "python-programming",
      "duration": "3 months",
      "fee": 12000,
      "category": "Programming",
      "mode": "Offline",
      "certificate": true,
      "description": "Learn Python from basics to practical projects.",
      "shortDescription": "Beginner-friendly Python course.",
      "thumbnailUrl": "https://example.com/images/python-course.jpg",
      "highlights": [
        "Basic to advanced Python",
        "Project-based learning",
        "Certificate included"
      ],
      "syllabus": [
        "Python basics",
        "Functions and modules",
        "File handling",
        "Mini projects"
      ]
    }
  ]
}
```

### GET /courses/:slug

Purpose:
Show course details page.

Example request:

```http
GET http://localhost:5000/api/v1/public/courses/python-programming
```

Example response:

```json
{
  "success": true,
  "data": {
    "id": "64f1c2a5b8a7d12345678901",
    "title": "Python Programming",
    "name": "Python Programming",
    "slug": "python-programming",
    "duration": "3 months",
    "fee": 12000,
    "category": "Programming",
    "mode": "Offline",
    "certificate": true,
    "description": "Learn Python from basics to practical projects.",
    "shortDescription": "Beginner-friendly Python course.",
    "thumbnailUrl": "https://example.com/images/python-course.jpg",
    "highlights": [
      "Basic to advanced Python",
      "Project-based learning",
      "Certificate included"
    ],
    "syllabus": [
      "Python basics",
      "Functions and modules",
      "File handling",
      "Mini projects"
    ]
  }
}
```

### GET /settings

Purpose:
Show institute public information.

Example request:

```http
GET http://localhost:5000/api/v1/public/settings
```

Example response:

```json
{
  "success": true,
  "data": {
    "instituteName": "DS Computer Institute",
    "phone": "7679004777",
    "whatsapp": "8327587395",
    "email": "dscidqg@gmail.com",
    "address": "Thana Road, Dhupguri, West Bengal",
    "openingHours": "Mon-Sat, 9:00 AM to 7:00 PM",
    "socialLinks": {
      "facebook": "https://facebook.com/dscomputerinstitute",
      "instagram": "https://instagram.com/dscomputerinstitute",
      "youtube": "https://youtube.com/@dscomputerinstitute"
    }
  }
}
```

### POST /enquiries

Purpose:
Quick enquiry form.

Request body:

- `name`
- `phone`
- `email`
- `interestedCourse`
- `message`
- `pageUrl`
- `campaign`

Example request:

```http
POST http://localhost:5000/api/v1/public/enquiries
Content-Type: application/json
```

```json
{
  "name": "Rahul Sharma",
  "phone": "7679004777",
  "email": "rahul@example.com",
  "interestedCourse": "Python Programming",
  "message": "I want course details.",
  "pageUrl": "http://localhost:5174/courses/python-programming",
  "campaign": "homepage"
}
```

Example response:

```json
{
  "success": true,
  "message": "Enquiry submitted successfully.",
  "data": {
    "id": "64f1d3a5b8a7d12345678902",
    "status": "new"
  }
}
```

### POST /demo-bookings

Purpose:
Free demo booking form.

Request body:

- `name`
- `phone`
- `interestedCourse`
- `preferredDate`
- `preferredTime`
- `message`
- `pageUrl`
- `campaign`

Example request:

```http
POST http://localhost:5000/api/v1/public/demo-bookings
Content-Type: application/json
```

```json
{
  "name": "Priya Singh",
  "phone": "8327587395",
  "interestedCourse": "Full Stack Web Development",
  "preferredDate": "2026-07-20",
  "preferredTime": "11:00 AM",
  "message": "I want to attend a free demo class.",
  "pageUrl": "http://localhost:5174/free-demo",
  "campaign": "demo-page"
}
```

Example response:

```json
{
  "success": true,
  "message": "Demo booking submitted successfully.",
  "data": {
    "id": "64f1d3a5b8a7d12345678903",
    "status": "pending"
  }
}
```

### POST /admissions

Purpose:
Online admission request form.

Request body:

- `name`
- `phone`
- `guardianName`
- `whatsapp`
- `email`
- `address`
- `interestedCourse`
- `message`
- `pageUrl`
- `campaign`

Example request:

```http
POST http://localhost:5000/api/v1/public/admissions
Content-Type: application/json
```

```json
{
  "name": "Aman Verma",
  "phone": "7679004777",
  "guardianName": "Suresh Verma",
  "whatsapp": "8327587395",
  "email": "aman@example.com",
  "address": "Thana Road, Dhupguri, West Bengal",
  "interestedCourse": "ADCA",
  "message": "Please contact me for admission.",
  "pageUrl": "http://localhost:5174/admission",
  "campaign": "admission-page"
}
```

Example response:

```json
{
  "success": true,
  "message": "Admission request submitted successfully.",
  "data": {
    "id": "64f1d3a5b8a7d12345678904",
    "status": "pending"
  }
}
```

Public admission creates a pending lead/request. It must not create a student directly.

## Frontend Usage Notes

- Use `fetch` or `axios`.
- Show loading state.
- Show success message after form submit.
- Disable submit button while submitting.
- Validate phone minimum 10 digits.
- Do not expose any secret.
- Do not call `/api/ai` from public website.

## Error Response Format

### 400 Validation Error

```json
{
  "success": false,
  "message": "Validation failed.",
  "errors": [
    {
      "field": "phone",
      "message": "Phone must be at least 10 digits."
    }
  ]
}
```

### 404 Not Found

```json
{
  "success": false,
  "message": "Resource not found."
}
```

### 500 Server Error

```json
{
  "success": false,
  "message": "Something went wrong. Please try again later."
}
```

## Website Page-to-API Mapping

| Website page | API endpoint |
| --- | --- |
| Home page | `/courses` + `/settings` |
| Course listing | `/courses` |
| Course detail | `/courses/:slug` |
| Contact page | `/settings` |
| Quick enquiry | `/enquiries` |
| Free demo booking | `/demo-bookings` |
| Online admission | `/admissions` |

## Notes for Future

- When domain is ready, update API base URL.
- CORS should allow public website domain.
- QR verification public route may later be linked from website.