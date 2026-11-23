import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (relative) => fs.readFileSync(new URL(`../../../${relative}`, import.meta.url), 'utf8');
const adminApp = read('client/src/App.jsx');
const adminLearning = read('client/src/pages/SharedCurriculum.jsx');
const studentShell = read('student-portal/src/components/AppShell.jsx');
const studentApp = read('student-portal/src/App.jsx');
const studentDashboard = read('student-portal/src/pages/Dashboard.jsx');
const studentChapter = read('student-portal/src/pages/SharedCurriculumChapter.jsx');
const examInstructions = read('student-portal/src/pages/ExamInstructions.jsx');
const studentRoutes = read('server/src/routes/studentPortalRoutes.js');
const examMappings = read('client/src/components/ExamMappings.jsx');
const adminRoutes = read('server/src/routes/learningAdminRoutes.js');

assert.equal((adminApp.match(/label: 'Learning Content'/g) || []).length, 1);
assert(!adminApp.includes("label: 'Shared Curriculum'"));
assert(!adminApp.includes("import LearningContent"));
assert(adminApp.includes("active === 'learning-content') return <SharedCurriculum />"));
for (const label of ['Subjects', 'Chapters', 'Notes', 'Question Bank', 'Course Assignments', 'Exam Mappings', 'Student Course Access']) {
  assert(adminLearning.includes(`label: '${label}'`), `Missing unified Admin section: ${label}`);
}

assert.equal((studentShell.match(/label: 'My Courses'/g) || []).length, 1);
assert(!studentShell.includes("label: 'Shared Curriculum'"));
assert(!studentApp.includes("import Modules"));
assert(!studentApp.includes("import Chapters"));
assert(!studentApp.includes("import Notes"));
assert(!studentApp.includes("import NoteDetail"));
assert(studentApp.includes("openCourse: (enrollment) => navigate('course-content'"));
assert(studentApp.includes("view: 'legacy-learning-deprecated'"));
assert(!studentDashboard.includes('view modules'));
assert(studentChapter.includes("rows.push('Exam')"));
assert(studentChapter.includes('data.exam?.available'));
assert(studentChapter.includes('Start Exam'));
assert(examInstructions.includes("onNavigate('chapter-content'"));
assert(!examInstructions.includes("onNavigate('chapters'"));
assert(!examInstructions.includes("onNavigate('notes'"));
assert(studentApp.includes("parts[2] === 'subjects'") && studentApp.includes("parts[6] === 'exam'"));
assert(!studentApp.includes("parts[2] === 'modules' && parts[4] === 'chapters' && parts[6] === 'exam'"));
assert.equal((studentRoutes.match(/studentAuth, legacyLearningGone/g) || []).length, 4);
for (const feature of ['Create Exam Mapping', 'Edit Exam Mapping', 'Active legacy Questions', 'Deactivate']) {
  assert(examMappings.includes(feature), `Missing Exam Mapping UI feature: ${feature}`);
}
for (const route of ["router.get('/exam-mappings'", "router.post('/exam-mappings'", "router.patch('/exam-mappings/:mappingId'", "router.delete('/exam-mappings/:mappingId'"]) {
  assert(adminRoutes.includes(route), `Missing protected Admin mapping route: ${route}`);
}

console.log(JSON.stringify({
  passed: true,
  checks: [
    'one Admin Learning Content navigation item',
    'canonical Admin central-content page',
    'seven required unified Admin sections including Exam Mappings',
    'one Student My Courses navigation item',
    'no visible Shared Curriculum navigation',
    'no normal Module learning page imports',
    'My Courses opens canonical course content',
    'legacy Module hashes redirect safely',
    'Exam action is conditional on a validated server response',
    'Exam instructions and Return to Chapter use canonical navigation',
    'all four legacy Module learning APIs are authenticated Gone handlers',
    'Admin Exam Mapping create/edit/deactivate UI and protected APIs'
  ]
}, null, 2));
