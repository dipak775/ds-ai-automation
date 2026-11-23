import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { Chapter } from '../models/Chapter.js';
import { Course } from '../models/Course.js';
import { CourseCurriculum } from '../models/CourseCurriculum.js';
import { CourseModule } from '../models/CourseModule.js';
import { ExamChapterMapping } from '../models/ExamChapterMapping.js';
import { LearningChapter } from '../models/LearningChapter.js';
import { LearningSubject } from '../models/LearningSubject.js';
import { Question } from '../models/Question.js';

dotenv.config();
const testMode = process.argv.includes('--test');

const id = (value) => value?._id?.toString?.() || value?.toString?.() || '';
const minimal = (value) => ({ id: id(value?._id), title: value?.title || value?.name || '' });

async function main() {
  const uri = testMode ? process.env.MONGO_URI_TEST : process.env.MONGO_URI;
  if (!uri) throw new Error(testMode ? 'MONGO_URI_TEST is required in --test mode' : 'MONGO_URI is required');
  if (testMode && !/\/ds_ai_content_assignment_test(?:\?|$)/.test(uri)) throw new Error('MONGO_URI_TEST must target ds_ai_content_assignment_test');
  process.env.MONGO_URI = uri;
  await connectDB();

  const grouped = await Question.aggregate([
    { $match: { active: true } },
    { $group: { _id: { course: '$course', module: '$module', chapter: '$chapter' }, activeQuestionCount: { $sum: 1 } } },
    { $sort: { '_id.course': 1, '_id.module': 1, '_id.chapter': 1 } }
  ]);
  const legacyLocations = [];
  for (const group of grouped) {
    const chapter = await Chapter.findOne({
      _id: group._id.chapter,
      course: group._id.course,
      module: group._id.module,
      active: true
    }).populate('course', 'title name').populate('module', 'title');
    if (!chapter || !chapter.course || !chapter.module) continue;
    const mappingCount = await ExamChapterMapping.countDocuments({
      course: group._id.course,
      module: group._id.module,
      legacyChapter: group._id.chapter,
      active: true
    });
    legacyLocations.push({
      course: minimal(chapter.course),
      module: minimal(chapter.module),
      chapter: minimal(chapter),
      activeQuestionCount: group.activeQuestionCount,
      activeMappingCount: mappingCount
    });
  }

  const curricula = await CourseCurriculum.find({ active: true })
    .populate('course', 'title name active status')
    .populate('subject', 'title active')
    .populate('chapter', 'title active subject');
  const canonicalLocations = [];
  for (const row of curricula) {
    if (!row.course || !row.subject || !row.chapter || id(row.chapter.subject) !== id(row.subject._id)) continue;
    const mappingCount = await ExamChapterMapping.countDocuments({
      course: row.course._id,
      subject: row.subject._id,
      learningChapter: row.chapter._id,
      active: true
    });
    canonicalLocations.push({
      course: minimal(row.course),
      subject: minimal(row.subject),
      chapter: minimal(row.chapter),
      activeMappingCount: mappingCount
    });
  }

  console.log(JSON.stringify({
    mode: 'dry-run',
    writesPerformed: 0,
    warning: 'No mappings are inferred or created. Use the protected Admin Exam Mappings UI/API for explicit mapping.',
    legacyLocations,
    canonicalLocations,
    unmappedLegacyLocations: legacyLocations.filter((row) => row.activeMappingCount === 0),
    unmappedCanonicalLocations: canonicalLocations.filter((row) => row.activeMappingCount === 0)
  }, null, 2));
  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error(error);
  await mongoose.disconnect().catch(() => {});
  process.exitCode = 1;
});
