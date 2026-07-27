import path from 'node:path';
import process from 'node:process';
import dotenv from 'dotenv';
import mongoose from 'mongoose';

const legacyRoot = 'E:\\ExamApp';

const cleanText = (value) => String(value ?? '').trim();

const norm = (value) => {
  const parts = cleanText(value).toLowerCase().normalize('NFKD').match(/[a-z0-9]+/g);
  return parts ? parts.join(' ') : '';
};

const bucketText = (value) => {
  const length = cleanText(value).length;
  if (length === 0) return 'empty';
  if (length <= 500) return '1-500';
  if (length <= 2000) return '501-2000';
  return 'over-2000';
};

const keyOf = (...values) => values.map((value) => norm(value) || '(missing)').join(' | ');

const summarizeGroups = (items, keyFn) => {
  const counts = new Map();
  for (const item of items) {
    const key = keyFn(item);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  let groupCount = 0;
  let itemCount = 0;
  for (const count of counts.values()) {
    if (count > 1) {
      groupCount += 1;
      itemCount += count;
    }
  }
  return { groupCount, itemCount };
};

const collectionExists = async (db, name) => {
  const found = await db.listCollections({ name }).toArray();
  return found.length > 0;
};

const docsFrom = async (db, name, projection = {}) => {
  if (!(await collectionExists(db, name))) return [];
  return db.collection(name).find({}, { projection }).toArray();
};

const countFrom = async (db, name, filter = {}) => {
  if (!(await collectionExists(db, name))) return 0;
  return db.collection(name).countDocuments(filter);
};

const asArray = (value) => (Array.isArray(value) ? value : []);

const subjectOf = (doc) => cleanText(doc.subjectName || doc.hierarchy?.subject);
const chapterOf = (doc) => cleanText(doc.chapterName || doc.hierarchy?.chapter);
const classLevelsOf = (doc) => {
  if (Array.isArray(doc.classLevels)) return doc.classLevels.map(cleanText).filter(Boolean);
  if (doc.hierarchy?.class) return [cleanText(doc.hierarchy.class)].filter(Boolean);
  return [];
};

const questionTextOf = (doc) => cleanText(doc.questionText || doc.question_data?.question);
const optionsOf = (doc) => {
  if (Array.isArray(doc.options)) return doc.options.map(cleanText);
  if (Array.isArray(doc.question_data?.options)) return doc.question_data.options.map(cleanText);
  return [];
};
const answerOf = (doc) => cleanText(doc.answer || doc.question_data?.answer);

const findCourseMatch = (subjectTitle, centralCourses) => {
  const subjectNorm = norm(subjectTitle);
  const exact = centralCourses.filter((course) => [course.title, course.name].some((value) => norm(value) === subjectNorm));
  if (exact.length === 1) {
    return { course: exact[0].title, confidence: 'HIGH', reason: 'Exact normalized title match' };
  }
  if (exact.length > 1) {
    return { course: exact.map((course) => course.title).join(' / '), confidence: 'LOW', reason: 'Multiple exact title matches' };
  }

  const aliases = [
    { terms: ['computer', 'office', 'basic', 'fundamental'], courseTerms: ['computer', 'application', 'office'] },
    { terms: ['program', 'coding', 'code', 'java', 'python', 'c'], courseTerms: ['program', 'coding', 'software'] },
    { terms: ['web', 'html', 'css', 'javascript'], courseTerms: ['web'] },
    { terms: ['account', 'tally', 'gst'], courseTerms: ['account', 'tally'] },
    { terms: ['hardware', 'network'], courseTerms: ['hardware', 'network'] }
  ];

  for (const alias of aliases) {
    if (!alias.terms.some((term) => subjectNorm.includes(term))) continue;
    const semantic = centralCourses.filter((course) => {
      const courseNorm = norm(`${course.title} ${course.name ?? ''} ${course.category ?? ''}`);
      return alias.courseTerms.some((term) => courseNorm.includes(term));
    });
    if (semantic.length === 1) {
      return { course: semantic[0].title, confidence: 'MEDIUM', reason: 'Semantic curriculum-category match' };
    }
    if (semantic.length > 1) {
      return { course: semantic.map((course) => course.title).join(' / '), confidence: 'LOW', reason: 'Multiple semantic matches' };
    }
  }

  return { course: '', confidence: 'NONE', reason: 'No safe title or semantic match' };
};

const main = async () => {
  dotenv.config({ path: path.resolve(process.cwd(), '.env') });
  const centralUri = process.env.MONGODB_URI || process.env.MONGO_URI;

  const previousUri = process.env.MONGODB_URI;
  const legacyLoad = dotenv.config({ path: path.join(legacyRoot, '.env') });
  const legacyUri = legacyLoad.parsed?.MONGODB_URI || legacyLoad.parsed?.MONGO_URI || process.env.LEGACY_EXAMAPP_MONGODB_URI || previousUri;

  if (!centralUri || !legacyUri) {
    throw new Error('Required database configuration is unavailable to the audit process.');
  }

  const central = new mongoose.Mongoose();
  const legacy = new mongoose.Mongoose();
  let report;

  try {
    await central.connect(centralUri, { maxPoolSize: 2 });
    await legacy.connect(legacyUri, { maxPoolSize: 2 });

    const centralDb = central.connection.db;
    const legacyDb = legacy.connection.db;
    const sameDatabaseTarget = centralUri === legacyUri;

    const subjects = await docsFrom(legacyDb, 'subjects', { name: 1, classes: 1 });
    const notes = await docsFrom(legacyDb, 'notes', { subjectName: 1, chapterName: 1, classLevels: 1, content: 1 });
    const oldNotes = await docsFrom(legacyDb, 'oldnotes', { subjectName: 1, chapterName: 1, classLevels: 1, content: 1 });
    const questions = await docsFrom(legacyDb, 'questions', {
      subjectName: 1,
      chapterName: 1,
      classLevels: 1,
      questionText: 1,
      options: 1,
      answer: 1,
      question_type: 1,
      hierarchy: 1,
      question_data: 1,
      is_approved: 1,
      marks: 1
    });
    const oldQuestions = await docsFrom(legacyDb, 'oldquestions', {
      subjectName: 1,
      chapterName: 1,
      classLevels: 1,
      questionText: 1,
      options: 1,
      answer: 1
    });
    const codes = await docsFrom(legacyDb, 'codes', { subjectName: 1, chapterName: 1, classLevels: 1, code: 1, explanation: 1, language: 1, type: 1 });
    const results = await docsFrom(legacyDb, 'results', { userId: 1, subjectName: 1, chapterName: 1 });

    const courseModuleCounts = await centralDb.collection('coursemodules').aggregate([
      { $group: { _id: '$course', count: { $sum: 1 } } }
    ]).toArray();
    const moduleCountMap = new Map(courseModuleCounts.map((item) => [String(item._id), item.count]));
    const centralCourses = await docsFrom(centralDb, 'courses', { title: 1, name: 1, active: 1, status: 1, category: 1 });
    const centralCourseReport = centralCourses
      .map((course) => ({
        title: cleanText(course.title || course.name),
        active: course.active !== false && course.status !== 'Inactive',
        category: cleanText(course.category),
        moduleCount: moduleCountMap.get(String(course._id)) || 0
      }))
      .sort((a, b) => a.title.localeCompare(b.title));

    const subjectTitles = subjects.map((subject) => cleanText(subject.name)).filter(Boolean).sort();
    const subjectClassChapter = subjects.map((subject) => ({
      subject: cleanText(subject.name),
      classLevels: asArray(subject.classes).length,
      chaptersByClass: asArray(subject.classes).map((level) => ({
        classLevel: cleanText(level.classLevel) || '(missing)',
        chapterCount: asArray(level.chapters).filter((chapter) => cleanText(chapter)).length
      }))
    }));

    const allSubjectChapterRows = [];
    for (const subject of subjects) {
      for (const level of asArray(subject.classes)) {
        for (const chapter of asArray(level.chapters)) {
          allSubjectChapterRows.push({
            subject: cleanText(subject.name),
            classLevel: cleanText(level.classLevel),
            chapter: cleanText(chapter)
          });
        }
      }
    }

    const noteRows = [...notes.map((item) => ({ ...item, source: 'notes' })), ...oldNotes.map((item) => ({ ...item, source: 'oldnotes' }))];
    const noteBuckets = noteRows.reduce((acc, note) => {
      const bucket = bucketText(note.content);
      acc[bucket] = (acc[bucket] || 0) + 1;
      return acc;
    }, {});

    const questionRows = [...questions.map((item) => ({ ...item, source: 'questions' })), ...oldQuestions.map((item) => ({ ...item, source: 'oldquestions' }))];
    const questionQuality = questionRows.reduce(
      (acc, question) => {
        const text = questionTextOf(question);
        const options = optionsOf(question).filter(Boolean);
        const distinctOptions = new Set(options.map(norm));
        const answer = answerOf(question);
        const type = cleanText(question.question_type) || (options.length ? 'legacy-mcq' : 'unknown');
        acc.byType[type] = (acc.byType[type] || 0) + 1;
        if (question.is_approved === true) acc.approved += 1;
        if (question.is_approved === false) acc.notApproved += 1;
        if (!text) acc.missingText += 1;
        if (!Array.isArray(question.options) && !Array.isArray(question.question_data?.options)) acc.invalidOptions += 1;
        if (!answer) acc.missingAnswer += 1;
        if (answer && !options.some((option) => option === answer)) acc.answerMismatch += 1;
        if (distinctOptions.size < 2) acc.fewerThanTwoDistinct += 1;
        if (options.length > 6) acc.moreThanSixOptions += 1;
        if (question.marks != null && (!Number.isFinite(Number(question.marks)) || Number(question.marks) <= 0 || Number(question.marks) > 100)) {
          acc.invalidMarks += 1;
        }
        return acc;
      },
      {
        byType: {},
        approved: 0,
        notApproved: 0,
        missingText: 0,
        invalidOptions: 0,
        missingAnswer: 0,
        answerMismatch: 0,
        fewerThanTwoDistinct: 0,
        moreThanSixOptions: 0,
        invalidMarks: 0
      }
    );

    const codeSummary = codes.reduce(
      (acc, item) => {
        const subject = subjectOf(item) || '(missing)';
        const chapter = chapterOf(item) || '(missing)';
        acc.bySubject[subject] = (acc.bySubject[subject] || 0) + 1;
        acc.byChapter[keyOf(subject, chapter)] = (acc.byChapter[keyOf(subject, chapter)] || 0) + 1;
        if (!subjectOf(item) || !chapterOf(item)) acc.missingHierarchy += 1;
        if (!cleanText(item.code) && !cleanText(item.explanation)) acc.emptyContent += 1;
        const lang = cleanText(item.language || item.type) || 'unspecified';
        acc.languageType[lang] = (acc.languageType[lang] || 0) + 1;
        return acc;
      },
      { bySubject: {}, byChapter: {}, missingHierarchy: 0, emptyContent: 0, languageType: {} }
    );

    const mapping = subjectTitles.map((subject) => ({
      legacySubject: subject,
      ...findCourseMatch(subject, centralCourseReport),
      decisionNeeded: findCourseMatch(subject, centralCourseReport).confidence === 'HIGH' ? 'No' : 'Yes'
    }));

    report = {
      sameDatabaseTarget,
      legacyCollectionsPresent: {
        subjects: await collectionExists(legacyDb, 'subjects'),
        notes: await collectionExists(legacyDb, 'notes'),
        oldnotes: await collectionExists(legacyDb, 'oldnotes'),
        questions: await collectionExists(legacyDb, 'questions'),
        oldquestions: await collectionExists(legacyDb, 'oldquestions'),
        codes: await collectionExists(legacyDb, 'codes'),
        results: await collectionExists(legacyDb, 'results')
      },
      subjects: {
        total: subjects.length,
        titles: subjectTitles,
        classChapter: subjectClassChapter,
        duplicateSubjectGroups: summarizeGroups(subjects, (subject) => norm(subject.name)).groupCount,
        duplicateChapterGroups: summarizeGroups(allSubjectChapterRows, (row) => keyOf(row.subject, row.classLevel, row.chapter)).groupCount
      },
      notes: {
        totalNotes: notes.length,
        totalOldNotes: oldNotes.length,
        total: noteRows.length,
        bySubject: noteRows.reduce((acc, note) => {
          const subject = subjectOf(note) || '(missing)';
          acc[subject] = (acc[subject] || 0) + 1;
          return acc;
        }, {}),
        byChapter: noteRows.reduce((acc, note) => {
          const chapter = chapterOf(note) || '(missing)';
          acc[chapter] = (acc[chapter] || 0) + 1;
          return acc;
        }, {}),
        missingSubject: noteRows.filter((note) => !subjectOf(note)).length,
        missingChapter: noteRows.filter((note) => !chapterOf(note)).length,
        missingContent: noteRows.filter((note) => !cleanText(note.content)).length,
        duplicateLogicalGroups: summarizeGroups(noteRows, (note) => keyOf(note.source, subjectOf(note), chapterOf(note), classLevelsOf(note).join(','), note.content)).groupCount,
        contentLengthBuckets: noteBuckets
      },
      questions: {
        totalQuestions: questions.length,
        totalOldQuestions: oldQuestions.length,
        total: questionRows.length,
        bySubject: questionRows.reduce((acc, question) => {
          const subject = subjectOf(question) || '(missing)';
          acc[subject] = (acc[subject] || 0) + 1;
          return acc;
        }, {}),
        byChapter: questionRows.reduce((acc, question) => {
          const chapter = chapterOf(question) || '(missing)';
          acc[chapter] = (acc[chapter] || 0) + 1;
          return acc;
        }, {}),
        quality: questionQuality,
        duplicateLogicalGroups: summarizeGroups(questionRows, (question) => keyOf(question.source, subjectOf(question), chapterOf(question), questionTextOf(question))).groupCount
      },
      codes: {
        total: codes.length,
        ...codeSummary
      },
      results: {
        total: results.length,
        withOwnership: results.filter((result) => Boolean(result.userId)).length,
        missingOwnership: results.filter((result) => !result.userId).length
      },
      centralCourses: centralCourseReport,
      mapping
    };
  } finally {
    await Promise.allSettled([central.disconnect(), legacy.disconnect()]);
  }

  console.log(JSON.stringify(report, null, 2));
};

main().catch((error) => {
  console.error(`AUDIT_FAILED: ${error.message}`);
  process.exitCode = 1;
});
