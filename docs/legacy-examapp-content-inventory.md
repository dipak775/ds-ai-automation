# Legacy ExamApp Content Inventory

Date: 2026-07-19

## Scope

This report covers a read-only inventory of legacy ExamApp learning content for migration planning only. No database record was created, changed, indexed, migrated, or deleted.

Out of scope:

- Legacy User authentication migration
- Legacy Student automatic migration
- Legacy Payment authorization
- Password, token, or credential migration
- Historical Result import execution

## Source Model And Collection Summary

| Legacy source | Model name in source | Likely collection | Verified fields | Inventory status |
| --- | --- | --- | --- | --- |
| `Subject.js` | `Subject` | `subjects` | `name`, `classes[].classLevel`, `classes[].chapters[]` | Collection present, 0 records |
| `OldNote.js` | `Note` | `notes` | `classLevels[]`, `subjectName`, `chapterName`, `content` | Collection present, 0 records |
| `OldQuestion.js` | `Question` | `questions` | `classLevels[]`, `subjectName`, `chapterName`, `questionText`, `options[]`, `answer` | Same collection name as newer Question model |
| `Question.js` | `Question` | `questions` | `question_type`, `hierarchy`, `question_data`, `is_approved`, `created_by`, timestamps | Collection present, 1 record |
| `Code.js` | `Code` | `codes` | `classLevels[]`, `subjectName`, `chapterName`, `code`, `explanation` | Collection present, 0 records |
| `Result.js` | `Result` | `results` | `userId`, `score`, `attempts`, `total`, `subjectName`, `chapterName`, `submittedAt` | Collection present, 0 records |

Notes:

- The legacy `Question` model appears in both `OldQuestion.js` and `Question.js`, with incompatible schemas and the same Mongoose model name. Migration tooling must read the `questions` collection generically and detect shape per record.
- Legacy Result data is deferred historical material only and must not become an authorization or scoring authority.

## Aggregate Inventory

| Area | Count |
| --- | ---: |
| Subjects | 0 |
| Legacy Notes in `notes` | 0 |
| Legacy Notes in `oldnotes` | 0 |
| Legacy Questions in `questions` | 1 |
| Legacy Questions in `oldquestions` | 0 |
| Code content | 0 |
| Results | 0 |

## Subject Inventory

- Subject titles: none found.
- Class-level records: 0.
- Chapter records from Subject definitions: 0.
- Duplicate normalized Subject-title groups: 0.
- Duplicate normalized Chapter-title groups within Subject/Class: 0.

## Notes Inventory

- Total Note records: 0.
- Records missing Subject: 0.
- Records missing Chapter: 0.
- Records missing content: 0.
- Duplicate logical Note groups: 0.
- Content length buckets: none.

## Question Inventory

| Finding | Count |
| --- | ---: |
| Total Question records | 1 |
| Subject label `Math` | 1 |
| Missing Chapter label | 1 |
| Type `mcq` | 1 |
| Approved | 0 |
| Not approved | 1 |
| Missing question text | 0 |
| Invalid options shape | 0 |
| Missing correct-answer value | 0 |
| Correct answer not matching option | 0 |
| Fewer than two distinct options | 0 |
| More than six options | 0 |
| Invalid marks | 0 |
| Duplicate logical Question groups | 0 |

Question text and answer values were intentionally not printed.

## Code Content Inventory

- Total Code records: 0.
- Missing hierarchy count: 0.
- Empty code/content count: 0.
- Language/type distribution: none.

Code bodies were intentionally not printed.

## Result Inventory

- Total Result records: 0.
- Results with legacy ownership reference: 0.
- Results missing ownership reference: 0.

Result migration remains deferred and optional.

## Central Course Inventory

| Central Course | Active | Category | Existing module count |
| --- | --- | --- | ---: |
| ADHN - Advance Diploma in Hardware & Networking | No | Hardware & Networking | 0 |
| ADITA | No | Information Technology | 0 |
| ADTP - Advance Desktop Publishing | No | Desktop Publishing | 0 |
| Advanced Java Programming | Yes | Programming | 0 |
| Advanced Python Programming | Yes | Programming | 0 |
| AMDCC | No | Computer Application | 0 |
| CCA - Certificate in Computer Application | Yes | Computer Application | 0 |
| Certificate in Java | Yes | Programming | 1 |
| Certificate in Python Programming | Yes | Programming | 0 |
| CITA - Certificate in Information Technology and Application | Yes | Computer Application | 0 |
| Computer Crash Course | Yes | Computer Application | 0 |
| DCH - Diploma in Computer Hardware | No | Hardware | 0 |
| DFA - Diploma in Financial Accounting | Yes | Accounting | 0 |
| Diploma in Java Programming | Yes | Programming | 0 |
| Diploma in Python Programming | Yes | Programming | 0 |
| DIT - Diploma in Information Technology | Yes | Information Technology | 0 |
| DITA - Diploma in Information Technology and Application | Yes | Information Technology | 0 |
| DMCA - Diploma in Modern Computer Application | Yes | Computer Application | 0 |
| FA - Financial Accounting | Yes | Accounting | 0 |
| Full Stack Development | Yes | Web Development | 0 |
| PGDCA | Yes | Computer Application | 0 |
| PGDCTT | No | Computer Teacher Training | 0 |
| PGDIT | No | Information Technology | 0 |
| Spoken English | No | Language | 0 |
| Vocational Course | No | Vocational | 0 |
| Web Designing using HTML CSS JavaScript | Yes | Web Development | 0 |

## Data Quality Findings

- No legacy Subject records exist, so Subject-to-Course mapping cannot be derived from the Subject collection.
- One legacy Question exists with Subject label `Math`, but no matching legacy Subject record was found.
- The same Question record has no Chapter label, so it cannot be safely mapped into the required Course -> Module -> Chapter hierarchy.
- The legacy Question is not approved.
- No legacy Notes, Code content, or Results were found.

## Safety Confirmation

- No personal legacy User or Student fields were reported.
- No Note content, Code bodies, Question text, correct answers, database identifiers, credentials, or environment values were reported.
- The audit used read-only collection operations only.
