import assert from 'node:assert/strict';
import fs from 'node:fs';
import { NoteAssignment } from '../models/NoteAssignment.js';
import { QuestionAssignment } from '../models/QuestionAssignment.js';
import { SharedNote } from '../models/SharedNote.js';
import { SharedQuestion } from '../models/SharedQuestion.js';

const questionIndexes = QuestionAssignment.schema.indexes();
const noteIndexes = NoteAssignment.schema.indexes();
assert(questionIndexes.some(([fields, options]) => fields.question && fields.course && fields.subject && fields.chapter && options.unique));
assert(noteIndexes.some(([fields, options]) => fields.note && fields.course && fields.subject && fields.chapter && options.unique));
assert.notEqual(SharedQuestion.schema.path('chapter').isRequired, true);
assert.notEqual(SharedNote.schema.path('chapter').isRequired, true);
assert.equal(SharedQuestion.schema.path('correctOption').options.select, false);
assert.equal(SharedQuestion.schema.path('solutionCode').options.select, false);

const studentController = fs.readFileSync(new URL('../controllers/courseContentStudentController.js', import.meta.url), 'utf8');
for (const check of [
  "status: 'Active'",
  'isAccessWindowValid(enrollment)',
  'CourseCurriculum.findOne',
  'NoteAssignment.findOne',
  'QuestionAssignment.findOne',
  'published: true',
  'studentVisible: true'
]) assert(studentController.includes(check), `Missing access check: ${check}`);
assert(!studentController.includes('+correctOption'));
assert(!studentController.includes('+solutionCode'));

const examController = fs.readFileSync(new URL('../controllers/studentExamController.js', import.meta.url), 'utf8');
assert(!examController.includes('SharedQuestion'));
assert(examController.includes("from '../models/Question.js'"));
assert(examController.includes('resolveCanonicalExamMapping'));
assert(examController.includes('canonicalSubject'));
assert(examController.includes('canonicalChapter'));

console.log(JSON.stringify({
  passed: true,
  checks: [
    'QuestionAssignment unique compound index',
    'NoteAssignment unique compound index',
    'legacy chapter references optional',
    'answer fields hidden',
    'student enrollment/curriculum/assignment/content checks',
    'legacy exam isolation'
  ]
}, null, 2));
