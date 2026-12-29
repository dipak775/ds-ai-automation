# Changelog

Every released version, newest first. Each version is a git tag (`v1.4.0`, ...), so any of them can be
checked out or redeployed. Format: what changed for people using the system, then what changed inside.

## v1.5.0 - Clear errors and safer student logins
- **Fixed:** a wrong API address no longer looks like success. The student portal, admin panel and website now show an error (before, the website could say an enquiry was submitted when nothing was saved).
- **Security:** a student who still has the starting password must change it before the portal opens.
- **Deploy order:** API first, then the three sites.

## v1.4.0 - Hardening (security, tests, safety nets)
- **Security:** database driver (mongoose 9) and vite (6.4.6) upgraded; `npm audit` shows 0 known vulnerabilities in all four apps.
- **Fixed:** exam auto-submit stopped retrying after two failed attempts (now retries every 5 seconds until it works).
- **Fixed:** after changing the password the success message flashed and vanished (the page was rebuilt behind it); it now stays.
- **Fixed:** the change-password form could stay on "Saving..." when the server answered very quickly.
- **Safer screens:** a crash in any screen now shows a readable message with a Reload button instead of a blank page.
- **Safer dashboard:** the student dashboard opens even if the server sends incomplete or wrong-typed data.
- **Tests:** 28 student-portal tests (login, dashboard, password change, exam screen, timer, wrong phone clock), server suites unchanged and passing.
- **Tooling:** CI runs lint, server tests, builds and portal tests on every push; `.gitattributes` ends the "every file modified" line-ending noise on Windows.

## v1.3.0 - Student logins
- New student = new login: user ID is the phone number, starting password `Rahu@210` style (4 letters of the name + `@` + last 3 digits).
- Students can change their own password; admin can reset (random or default) and sees a one-time password.
- Dashboard banner until the default password is changed.
- Exam timer follows the server clock, so a wrong phone clock cannot end an exam early or late.

## v1.2.0 - Public website redesign
- New look: ink and cobalt palette, orange main button, hero code editor that types a short Python program, scroll animations.
- Chatbot in English, Bangla and Hindi.

## v1.1.0 - New features
- Fee reminders (WhatsApp), AI tutor in the student portal, student risk reports.

## v1.0.0 - Starting point
- Admin panel, student portal, public website and API as received (commit `845093c`).
