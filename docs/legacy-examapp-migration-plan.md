# Legacy ExamApp Migration Plan

Date: 2026-07-19

## Final Mapping Policy

The central DS Computer Institute backend remains the source of truth.

- Legacy User records must not become the Student Portal authentication authority.
- Legacy Student records must not be automatically duplicated into central Student records.
- Legacy Payment records must never grant Student Portal access.
- Central `Student`, `StudentAccount`, and `Enrollment` remain authoritative for identity and access.
- Legacy Subject records may map to central `CourseModule` records only after an explicit mapping to a central `Course`.
- Legacy Chapter strings may become central `Chapter` records after Subject/Course mapping approval.
- Legacy Notes may become central `Note` records after hierarchy mapping and content safety checks.
- Legacy Questions may become central `Question` records only after MCQ validation and hierarchy mapping.
- Legacy Results are deferred historical records and are not part of the initial content migration.
- Legacy Code content requires manual review before conversion into Note content or a future dedicated Code model.

## Current Legacy Content Position

The read-only inventory found no legacy Subject, Note, Code, or Result records. It found one legacy Question record with Subject label `Math`, no Chapter label, and no matching legacy Subject record.

That Question is not eligible for automatic migration because the required target hierarchy cannot be resolved.

## Subject-To-Course Mapping Table

No verified legacy Subject records were found, so no Subject-to-Course mapping can be approved from the current Subject collection.

| Legacy Subject | Suggested Central Course | Confidence | Reason | Decision Needed |
| --- | --- | --- | --- | --- |
| Math | None | NONE | Present only as a Question subject label, absent from legacy Subject records, and no safe central Course match exists | Yes |

## Chapter Mapping Design

Default design when valid legacy Subject and Chapter data exists:

| Legacy source | Central target | Rule |
| --- | --- | --- |
| Subject | CourseModule | Subject title becomes module title after central Course mapping approval |
| Subject class level | CourseModule or Chapter description metadata | Preserve as descriptive migration metadata because the central schema has no class-level field |
| Chapter string | Chapter | Chapter title becomes central Chapter under the mapped CourseModule |
| Chapter order | Chapter `order` | Use legacy array order when available; otherwise stable title order |
| Active status | `active: true` | Imported content starts active only after Admin approval |

Duplicate-title handling:

- Detect normalized duplicates inside the same CourseModule.
- Do not silently create duplicate Chapters.
- Send duplicates to manual review unless an exact provenance match proves the record was already migrated.

For the current legacy inventory:

- Proposed Chapter count: 0.
- The single `Math` Question has no Chapter label and cannot be attached to a central Chapter.

## Note Transformation Plan

Legacy source fields:

- `subjectName`
- `chapterName`
- `classLevels[]`
- `content`

Central target fields:

- `course`
- `module`
- `chapter`
- `title`
- `content`
- `order`
- `published`

Rules:

- Generate title from the first safe content line when no legacy title exists, capped to central title limits.
- Preserve Note content as plain text.
- Do not render or import executable HTML/script content as trusted markup.
- Default `published` should be false for the first dry-run unless Admin explicitly approves immediate publishing.
- Use stable ordering by legacy order if available; otherwise by normalized title/content fingerprint.
- Oversized content must go to manual review or be split by an approved content policy.
- Duplicate handling must rely on source collection, hierarchy, normalized title, and content fingerprint.

Automatic rejection/manual-review conditions:

- Missing mapped Course, Module, or Chapter.
- Missing content.
- Unsafe HTML/script content requiring editorial cleanup.
- Content exceeding central field limits.
- Duplicate content without a clear provenance match.

Current inventory:

- No Note records were found.

## Question Transformation Plan

Initial migration supports MCQ only.

Legacy source shapes:

- Old shape: `questionText`, `options[]`, `answer`, `subjectName`, `chapterName`.
- New shape: `question_type`, `hierarchy`, `question_data`, `is_approved`.

Central target fields:

- `course`
- `module`
- `chapter`
- `questionText`
- `options[]`
- `correctOption`
- `explanation`
- `marks`
- `active`

Rules:

- Normalize options by trimming whitespace.
- Reject blank options.
- Reject duplicate options.
- Require two to six distinct options.
- Require correct answer to match one stored option exactly after approved normalization.
- Convert the correct answer to the central `correctOption` index.
- Default marks to 1 when legacy marks are missing.
- Require marks to be positive and within the central safe bound.
- Map explanation only when present and within the central limit.
- Map `is_approved: true` to `active: true`; otherwise set `active: false` or send for review, based on approved batch policy.

Automatic rejection conditions:

- Hierarchy cannot be mapped.
- Fewer than two valid distinct options.
- Missing answer.
- Answer does not match an option.
- Missing question text.
- More than six options without an approved reduction policy.
- Unsupported question type.

Current inventory decision:

- The single legacy `Math` MCQ is rejected from automatic migration because no legacy Subject mapping exists and the Chapter label is missing.
- No answer key or question text was included in this plan.

## Code Content Policy

Legacy `Code` records should not be automatically merged into Notes.

Recommended options:

- Convert reviewed explanation-only content into central Notes.
- Convert code examples into plain-text Notes only if formatting remains understandable.
- Design a future dedicated Code model if interactive code exercises are needed.

Current inventory:

- No Code records were found.

## Deferred Result Policy

Legacy Result records are optional historical data only.

They must not be imported during initial content migration because:

- Central Result records are tied to central Student, Enrollment, Course, and ExamAttempt.
- Legacy ownership references must be matched manually to central Student records.
- Historical scoring should not affect current enrollment authorization.

Current inventory:

- No legacy Result records were found.

## Migration Batch Sequence

Every batch must be idempotent, dry-run by default, and require an explicit execute flag after review.

1. Course mapping approval.
2. CourseModule dry-run.
3. Chapter dry-run.
4. Notes dry-run.
5. Questions dry-run.
6. Admin review report.
7. Execute only the approved batch.
8. Post-migration count verification.
9. Student access remains controlled separately through Enrollment.

## Idempotency Strategy

Future migration tooling should:

- Store source provenance for every migrated content record where schema support exists or in a separate reviewed mapping record.
- Match existing migrated records by exact source collection, source record reference, central hierarchy, and normalized title/content fingerprint.
- Skip already migrated records unless the exact provenance match is approved for correction.
- Never overwrite real central content without an exact provenance match.
- Never delete legacy data.
- Never create or modify Enrollment as part of content migration.

## Rollback Strategy

Because MongoDB deletion is not automatically reversible, rollback must be planned before execution:

- Execute in small batches.
- Record every target record created by the batch in a review report.
- Prefer disabling/unpublishing newly migrated content over deletion when possible.
- If hard removal is required, delete only records with exact migration provenance.
- Keep legacy data unchanged so equivalent content can be regenerated by an approved migration run.

## Manual Decisions Required

1. Decide whether the orphaned `Math` Question should be migrated at all.
2. If yes, choose the exact central Course for `Math`.
3. If yes, define the CourseModule title and Chapter title because the legacy Subject and Chapter records are missing.
4. Decide whether unapproved legacy Questions should become inactive drafts or remain excluded.

## Recommended First Migration Batch

No executable migration batch should run yet.

Recommended next batch:

1. Manual mapping review for the orphaned `Math` Question.
2. If approved, create a dry-run-only mapping proposal that would place it under an explicitly selected Course, CourseModule, and Chapter.
3. If not approved, document the Question as excluded from migration.

## Safety Requirements For Future Tooling

- No database writes in dry-run mode.
- Explicit execute flag for approved writes.
- No Payment reads or writes for authorization decisions.
- No User password/token migration.
- No Student duplication.
- No answer keys in reports.
- No full Note, Question, or Code body output.

## Final Architect Decision

Legacy migration status: CANCELLED / NOT REQUIRED.

No legacy ExamApp record will be migrated.

The orphaned `Math` Question is intentionally excluded because it is unapproved, has no Chapter mapping, has no safe matching central Course, and provides no meaningful migration value by itself.

New learning content will be created through the CRM Learning Content page.

The central `Student`, `StudentAccount`, `Enrollment`, `CourseModule`, `Chapter`, `Note`, `Question`, `ExamAttempt`, and `Result` models remain authoritative for the Student Portal.

Legacy `User`, `Student`, and `Payment` records will not be imported.

ExamApp is retained only as an archived reference and must not run as a production authority.
