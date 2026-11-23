import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { CourseCurriculum } from '../models/CourseCurriculum.js';
import { NoteAssignment } from '../models/NoteAssignment.js';
import { QuestionAssignment } from '../models/QuestionAssignment.js';
import { SharedNote } from '../models/SharedNote.js';
import { SharedQuestion } from '../models/SharedQuestion.js';
import { LearningChapter } from '../models/LearningChapter.js';
import { LearningSubject } from '../models/LearningSubject.js';

dotenv.config();
const apply = process.argv.includes('--apply');
const testMode = process.argv.includes('--test');

async function migrate(Model, Assignment, ownerField, label) {
  const report = { scanned: 0, created: 0, duplicatesSkipped: 0, invalidReferences: [], unassignedLegacyRecords: [] };
  const records = await Model.find({ chapter: { $exists: true, $ne: null } }).select('_id subject chapter');
  report.scanned = records.length;
  for (const record of records) {
    if (!mongoose.Types.ObjectId.isValid(record.chapter) || !mongoose.Types.ObjectId.isValid(record.subject)) {
      report.invalidReferences.push(record._id.toString());
      continue;
    }
    const [subjectExists, chapterExists] = await Promise.all([
      LearningSubject.exists({ _id: record.subject }),
      LearningChapter.exists({ _id: record.chapter, subject: record.subject })
    ]);
    if (!subjectExists || !chapterExists) {
      report.invalidReferences.push(record._id.toString());
      continue;
    }
    const curricula = await CourseCurriculum.find({ subject: record.subject, chapter: record.chapter }).select('course subject chapter active');
    if (!curricula.length) {
      report.unassignedLegacyRecords.push(record._id.toString());
      continue;
    }
    for (const curriculum of curricula) {
      const filter = {
        [ownerField]: record._id,
        course: curriculum.course,
        subject: curriculum.subject,
        chapter: curriculum.chapter
      };
      if (await Assignment.exists(filter)) {
        report.duplicatesSkipped += 1;
      } else {
        report.created += 1;
        if (apply) await Assignment.create({ ...filter, active: curriculum.active !== false, assignedAt: new Date() });
      }
    }
  }
  return { contentType: label, ...report };
}

async function main() {
  const uri = testMode ? process.env.MONGO_URI_TEST : process.env.MONGO_URI;
  if (!uri) throw new Error(testMode ? 'MONGO_URI_TEST is required in --test mode' : 'MONGO_URI is required');
  if (testMode && !/\/ds_ai_content_assignment_test(?:\?|$)/.test(uri)) throw new Error('MONGO_URI_TEST must target ds_ai_content_assignment_test');
  process.env.MONGO_URI = uri;
  await connectDB();
  const reports = [
    await migrate(SharedQuestion, QuestionAssignment, 'question', 'SharedQuestion'),
    await migrate(SharedNote, NoteAssignment, 'note', 'SharedNote')
  ];
  console.log(JSON.stringify({
    mode: apply ? 'apply' : 'dry-run',
    databaseSource: testMode ? 'MONGO_URI_TEST' : 'MONGO_URI',
    idempotent: true,
    collections: {
      SharedQuestion: reports[0].scanned,
      SharedNote: reports[1].scanned,
      QuestionAssignment: reports[0].created,
      NoteAssignment: reports[1].created
    },
    reports
  }, null, 2));
  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error(error.message);
  await mongoose.disconnect();
  process.exitCode = 1;
});
