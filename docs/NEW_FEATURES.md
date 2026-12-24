# New features: fee reminders, AI tutor, website chatbot, student reports

## Database choice
MongoDB stays. The data is document shaped, every list is already indexed, and the new features
only add indexes, not a second database. Redis stays optional (rate limits and a 60 second report cache).

New indexes: `Student {status, feeStatus}`, `Result {student, submittedAt}`, `ReminderLog {student, createdAt}`,
`TutorQuestion {course, answered, createdAt}`, and a text index on `SharedNote` (title, summary, content)
that powers the tutor's note search. Reminder history is deleted after 1 year, tutor questions after 180 days.

## 1. Fee reminders (admin panel > Fee Reminders)
- Lists active students with pending fees, biggest first, with the message already written (Banglish or English).
- Manual mode (default, free): "WhatsApp" opens WhatsApp with the message ready; "Mark as sent" stores history.
- Automatic mode: set `REMINDER_PROVIDER=whatsapp_cloud` and the WhatsApp values in `server/.env`.
  Needs a WhatsApp Business account and an approved template with 3 variables (name, course, due amount).
- Safety: the message and amount always come from the database, one reminder per student per 24 hours
  (override with force), max 50 per batch, 10 batches per 10 minutes per admin, provider token never returned or stored.

## 2. AI tutor (student portal > Ask AI Tutor)
- Answers only from published notes assigned to a course the student is actively enrolled in with notes enabled.
- Never uses exam questions or answers. Other courses' notes are never searched.
- Works without OpenAI (returns the best matching note passages). With `OPENAI_API_KEY` and `AI_MOCK_MODE=false`
  it writes a short answer from those passages; if OpenAI fails it falls back to the passages.
- Limits per student: 6 questions per minute, 60 per day.
- Questions the notes could not answer appear in admin > Student Reports > "Topics missing from the notes".

## 3. Website chatbot (public website, bottom-right button)
- Three separate languages: **English, বাংলা (Bangla), हिन्दी (Hindi)**. The visitor picks one with the buttons at the top of
  the chat window; the whole chat (welcome message, answers, quick-reply buttons, call-back form) switches to it, and the choice is remembered.
- It understands questions typed in any language (Bangla and Hindi script, Banglish, Hinglish, English) whichever language is selected.
- Rule based, answers from live course data (fees, duration) plus address, certificate, demo class, installment and contact answers.
  It deliberately does not call OpenAI, so strangers cannot run up your AI bill.
- Unknown questions ask for name and phone, which creates a normal Lead through the existing protected enquiry form.
- 40 messages per 15 minutes per IP, 300 characters per message.
- Phone numbers can be changed with `INSTITUTE_PHONE` and `INSTITUTE_WHATSAPP` in `server/.env`.
  The address text is in `server/src/services/enquiryBotService.js` (one line per language).

## 4. Student reports (admin > Student Reports, student dashboard "My progress")
- Risk level (High / Medium) from attendance, recent exam results and pending fees, with the reasons listed.
  Students admitted in the last 2 weeks (attendance) or 30 days (fees) are not flagged.
- Weak chapters = chapters where the student's exam average is below 60%.
- Students see only their own attendance, results and weak chapters (no fee amounts).

## Tests
`npm test` in `server/` now also runs `test:features` (28 checks). Run `npm run test:features` alone while developing.

## 5. Student logins (default password)
- Saving a new student also creates the student's portal login: **user ID = phone number**, **password = first 4 letters of the name
  (first letter capital) + `@` + last 3 digits of the phone**, for example Rahul Saha, 9876543210 gives `Rahu@210`.
  Names with fewer than 4 English letters (or none) are filled up with `dsci`.
- The admin sees the login (user ID and password) in a green box right after saving the student. If a login cannot be made
  (invalid phone, phone already used) the student is still saved and the box says why.
- Students see a banner on the dashboard until they change the default password in Profile. Admin sees the same note in
  Learning Content > Student Course Access.
- Older students without a login: Student Course Access > "Create with default password instead".
  Forgotten password: "Reset Password" (random) or "Reset to default password". Both show the password once.
- A student still on the starting password can be given a chosen password by the admin; once the student changes it, it is protected.
- The student still needs **course access** (Student Course Access) before they can see notes or exams.
