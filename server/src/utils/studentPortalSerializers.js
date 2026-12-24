export function normalizePhone(value) {
  const digits = String(value || '').replace(/\D/g, '');
  if (digits.length === 10) return digits;
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  return '';
}

export function isValidPasswordPolicy(password) {
  const value = String(password || '');
  return value.length >= 8 && /[A-Za-z]/.test(value) && /\d/.test(value);
}

function idOf(value) {
  return value?._id?.toString?.() || value?.toString?.() || '';
}

function maskPhone(phone) {
  const normalized = normalizePhone(phone);
  return normalized ? `******${normalized.slice(-4)}` : '';
}

export function serializeAdminStudentAccount(account) {
  if (!account) return null;
  const student = account.student && typeof account.student === 'object' ? account.student : null;

  return {
    id: idOf(account._id),
    student: student
      ? {
          id: idOf(student._id),
          name: student.name || '',
          phone: student.phone || '',
          email: student.email || '',
          course: student.course || '',
          feeStatus: student.feeStatus || ''
        }
      : idOf(account.student),
    phoneNormalized: account.phoneNormalized,
    status: account.status,
    lastLoginAt: account.lastLoginAt || null,
    passwordChangedAt: account.passwordChangedAt || null,
    usingDefaultPassword: Boolean(account.usingDefaultPassword),
    createdAt: account.createdAt,
    updatedAt: account.updatedAt
  };
}

export function serializeStudentProfile(student, account) {
  return {
    student: {
      id: idOf(student?._id),
      name: student?.name || '',
      phoneMasked: maskPhone(student?.phone || account?.phoneNormalized),
      email: student?.email || '',
      status: student?.status || ''
    },
    account: {
      id: idOf(account?._id),
      status: account?.status || '',
      lastLoginAt: account?.lastLoginAt || null,
      usingDefaultPassword: Boolean(account?.usingDefaultPassword)
    }
  };
}

function serializeCourse(course) {
  if (!course || typeof course !== 'object') return { id: idOf(course) };
  return {
    id: idOf(course._id),
    title: course.title || course.name || '',
    name: course.name || '',
    duration: course.duration || '',
    category: course.category || '',
    thumbnailUrl: course.thumbnailUrl || course.thumbnail || '',
    status: course.status || '',
    active: course.active !== false
  };
}

export function serializeMinimalCourse(course) {
  return serializeCourse(course);
}

export function serializeStudentEnrollment(enrollment) {
  if (!enrollment) return null;
  return {
    id: idOf(enrollment._id),
    course: serializeCourse(enrollment.course),
    status: enrollment.status,
    notesEnabled: Boolean(enrollment.notesEnabled),
    examEnabled: Boolean(enrollment.examEnabled),
    accessStartDate: enrollment.accessStartDate || null,
    accessEndDate: enrollment.accessEndDate || null
  };
}

export function serializeAdminEnrollment(enrollment) {
  if (!enrollment) return null;
  return {
    id: idOf(enrollment._id),
    student: enrollment.student && typeof enrollment.student === 'object'
      ? {
          id: idOf(enrollment.student._id),
          name: enrollment.student.name || '',
          phone: enrollment.student.phone || '',
          email: enrollment.student.email || '',
          course: enrollment.student.course || '',
          feeStatus: enrollment.student.feeStatus || ''
        }
      : idOf(enrollment.student),
    course: serializeCourse(enrollment.course),
    status: enrollment.status,
    notesEnabled: Boolean(enrollment.notesEnabled),
    examEnabled: Boolean(enrollment.examEnabled),
    accessStartDate: enrollment.accessStartDate || null,
    accessEndDate: enrollment.accessEndDate || null,
    grantedBy: idOf(enrollment.grantedBy),
    grantedAt: enrollment.grantedAt || null,
    revokedBy: idOf(enrollment.revokedBy),
    revokedAt: enrollment.revokedAt || null,
    revokeReason: enrollment.revokeReason || '',
    createdAt: enrollment.createdAt,
    updatedAt: enrollment.updatedAt
  };
}

export function serializeStudentQuestion(question) {
  if (!question) return null;
  return {
    questionId: idOf(question._id),
    questionText: question.questionText || '',
    options: Array.isArray(question.options) ? question.options : [],
    marks: question.marks || 1
  };
}

export function serializeAdminQuestion(question) {
  if (!question) return null;
  return {
    id: idOf(question._id),
    course: serializeMinimalCourse(question.course),
    module: question.module && typeof question.module === 'object'
      ? {
          id: idOf(question.module._id),
          title: question.module.title || '',
          active: question.module.active !== false
        }
      : idOf(question.module),
    chapter: question.chapter && typeof question.chapter === 'object'
      ? {
          id: idOf(question.chapter._id),
          title: question.chapter.title || '',
          active: question.chapter.active !== false
        }
      : idOf(question.chapter),
    questionText: question.questionText || '',
    options: Array.isArray(question.options) ? question.options : [],
    correctOption: question.correctOption,
    explanation: question.explanation || '',
    marks: question.marks || 1,
    active: question.active !== false,
    createdAt: question.createdAt,
    updatedAt: question.updatedAt
  };
}

export function serializeAdminCourseModule(module) {
  if (!module) return null;
  return {
    id: idOf(module._id),
    course: serializeMinimalCourse(module.course),
    title: module.title || '',
    description: module.description || '',
    order: module.order || 0,
    active: module.active !== false,
    createdAt: module.createdAt,
    updatedAt: module.updatedAt
  };
}

export function serializeStudentCourseModule(module) {
  if (!module) return null;
  return {
    id: idOf(module._id),
    title: module.title || '',
    description: module.description || '',
    order: module.order || 0
  };
}

export function serializeAdminChapter(chapter) {
  if (!chapter) return null;
  return {
    id: idOf(chapter._id),
    course: serializeMinimalCourse(chapter.course),
    module: chapter.module && typeof chapter.module === 'object'
      ? {
          id: idOf(chapter.module._id),
          title: chapter.module.title || '',
          active: chapter.module.active !== false
        }
      : idOf(chapter.module),
    title: chapter.title || '',
    description: chapter.description || '',
    order: chapter.order || 0,
    active: chapter.active !== false,
    createdAt: chapter.createdAt,
    updatedAt: chapter.updatedAt
  };
}

export function serializeStudentChapter(chapter) {
  if (!chapter) return null;
  return {
    id: idOf(chapter._id),
    title: chapter.title || '',
    description: chapter.description || '',
    order: chapter.order || 0
  };
}

export function serializeAdminNote(note) {
  if (!note) return null;
  return {
    id: idOf(note._id),
    course: serializeMinimalCourse(note.course),
    module: note.module && typeof note.module === 'object'
      ? {
          id: idOf(note.module._id),
          title: note.module.title || '',
          active: note.module.active !== false
        }
      : idOf(note.module),
    chapter: note.chapter && typeof note.chapter === 'object'
      ? {
          id: idOf(note.chapter._id),
          title: note.chapter.title || '',
          active: note.chapter.active !== false
        }
      : idOf(note.chapter),
    title: note.title || '',
    content: note.content || '',
    order: note.order || 0,
    published: Boolean(note.published),
    createdAt: note.createdAt,
    updatedAt: note.updatedAt
  };
}

export function serializeStudentNote(note, { includeContent = true } = {}) {
  if (!note) return null;
  return {
    id: idOf(note._id),
    title: note.title || '',
    ...(includeContent ? { content: note.content || '' } : {}),
    order: note.order || 0,
    updatedAt: note.updatedAt
  };
}

export function serializeMinimalModule(module) {
  if (!module || typeof module !== 'object') return { id: idOf(module) };
  return {
    id: idOf(module._id),
    title: module.title || ''
  };
}

export function serializeMinimalChapter(chapter) {
  if (!chapter || typeof chapter !== 'object') return { id: idOf(chapter) };
  return {
    id: idOf(chapter._id),
    title: chapter.title || ''
  };
}

export function serializeStudentExamAttemptStatus(attempt) {
  if (!attempt) return null;
  return {
    attemptId: idOf(attempt._id),
    status: attempt.status,
    startedAt: attempt.startedAt,
    expiresAt: attempt.expiresAt,
    submittedAt: attempt.submittedAt || null,
    totalMarks: attempt.totalMarks || 0,
    score: attempt.status === 'Submitted' ? attempt.score || 0 : undefined
  };
}

export function serializeStudentResult(result) {
  if (!result) return null;
  return {
    id: idOf(result._id),
    course: serializeMinimalCourse(result.course),
    module: serializeMinimalModule(result.examAttempt?.module),
    chapter: serializeMinimalChapter(result.examAttempt?.chapter),
    score: result.score || 0,
    totalMarks: result.totalMarks || 0,
    percentage: result.percentage || 0,
    status: result.status,
    submittedAt: result.submittedAt
  };
}

export function serializeAdminResult(result) {
  if (!result) return null;
  const attempt = result.examAttempt && typeof result.examAttempt === 'object' ? result.examAttempt : null;
  return {
    id: idOf(result._id),
    student: result.student && typeof result.student === 'object'
      ? {
          id: idOf(result.student._id),
          name: result.student.name || '',
          phone: result.student.phone || '',
          email: result.student.email || ''
        }
      : idOf(result.student),
    course: serializeMinimalCourse(result.course),
    enrollment: idOf(result.enrollment),
    examAttempt: attempt
      ? {
          id: idOf(attempt._id),
          status: attempt.status,
          module: serializeMinimalModule(attempt.module),
          chapter: serializeMinimalChapter(attempt.chapter),
          startedAt: attempt.startedAt,
          expiresAt: attempt.expiresAt,
          submittedAt: attempt.submittedAt || null,
          questionCount: Array.isArray(attempt.questionIds) ? attempt.questionIds.length : 0
        }
      : idOf(result.examAttempt),
    score: result.score || 0,
    totalMarks: result.totalMarks || 0,
    percentage: result.percentage || 0,
    status: result.status,
    submittedAt: result.submittedAt,
    createdAt: result.createdAt,
    updatedAt: result.updatedAt
  };
}
