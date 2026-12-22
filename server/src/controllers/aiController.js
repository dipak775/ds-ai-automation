import OpenAI from 'openai';
import { Course } from '../models/Course.js';
import { cleanText } from '../utils/validators.js';

const mockModeNote = 'Demo AI response generated in mock mode.';
const callNumber = '7679004777';
const whatsappNumber = '8327587395';

function isMockMode() {
  return process.env.AI_MOCK_MODE === 'true';
}

function isOpenAiQuotaError(error) {
  return error.code === 'insufficient_quota' || error.status === 429;
}

function getClient() {
  if (!process.env.OPENAI_API_KEY) {
    const error = new Error('OpenAI API key is not configured. Add OPENAI_API_KEY in server/.env.');
    error.code = 'OPENAI_API_KEY_MISSING';
    throw error;
  }

  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

async function generateMessage(prompt) {
  if (isMockMode()) {
    throw Object.assign(new Error('AI mock mode is enabled.'), { code: 'AI_MOCK_MODE' });
  }

  const client = getClient();

  const completion = await client.chat.completions.create({
    model: process.env.OPENAI_MODEL || 'gpt-4.1-mini',
    messages: [
      {
        role: 'system',
        content:
          'You write short, professional, friendly messages for DS Computer Institute. Keep replies clear, helpful, and suitable for WhatsApp or email.'
      },
      { role: 'user', content: prompt }
    ],
    temperature: 0.6,
    max_tokens: 220
  });

  return completion.choices[0]?.message?.content?.trim() || 'No message generated.';
}

function normalizeText(value) {
  return String(value || '').toLowerCase();
}

function getCourseSearchTerms({ course, inquiry, notes }) {
  return normalizeText(`${course || ''} ${inquiry || ''} ${notes || ''}`);
}

function isAddressQuery(terms) {
  return hasAnyTerm(terms, [
    'address',
    'adress',
    'location',
    'kothay',
    'kothy',
    'kothae',
    'কোথায়',
    'কোথায়',
    'thikana',
    'ঠিকানা',
    'institute kothay',
    'apnader address',
    'apnader location'
  ]);
}

function isCertificateQuery(terms) {
  return hasAnyTerm(terms, [
    'certificate',
    'certificate kobe',
    'certificate pabo',
    'certificate kokhon',
    'certificate debe',
    'সার্টিফিকেট',
    'সার্টিফিকেট কবে',
    'certificate rule',
    'exam er por certificate',
    'attendance certificate'
  ]);
}

function isCertificateValidityQuery(terms) {
  return hasAnyTerm(terms, [
    'certificate valid',
    'certificate validity',
    'valid certificate',
    'certificate ki valid',
    'certificate valid ki',
    'all over india valid',
    'online verification',
    'qr verification',
    'certificate verify'
  ]);
}

function courseMatches(course, terms) {
  return normalizeText(course.title).includes(terms) || normalizeText(course.name).includes(terms);
}

function hasAnyTerm(text, terms) {
  return terms.some((term) => text.includes(term));
}

function isCodingQuery(terms) {
  return hasAnyTerm(terms, [
    'coding',
    'programming',
    'code',
    'software',
    'app development',
    'web development'
  ]);
}

function isContactQuery(terms) {
  return hasAnyTerm(terms, ['contact', 'phone', 'mobile', 'call', 'whatsapp', 'number', 'phone number', 'contact number']);
}

function isAdmissionQuery(terms) {
  return hasAnyTerm(terms, ['admission', 'admission process', 'admit', 'demo', 'demo class', 'free demo', 'trial class']);
}

function isPaymentQuery(terms) {
  return hasAnyTerm(terms, ['payment', 'installment', 'instalment', 'emi', 'fee payment', 'refund', 'money back', 'advance']);
}

function isPythonQuery(terms) {
  return terms.includes('python');
}

function isJavaQuery(terms) {
  return terms.includes('java');
}

function isWebQuery(terms) {
  return hasAnyTerm(terms, ['web designing', 'website course', 'web design', 'website', 'full stack']);
}

function isHardwareQuery(terms) {
  return hasAnyTerm(terms, ['hardware', 'networking']);
}

function isAccountingQuery(terms) {
  return hasAnyTerm(terms, ['accounting', 'financial accounting', 'accounts', 'tally']);
}

function isGeneralComputerQuery(terms) {
  return hasAnyTerm(terms, ['computer', 'basic computer', 'beginner', 'general computer']);
}

function getCourseName(course) {
  return course?.name || course?.title || '';
}

function getDisplayCourseName(course) {
  const courseName = getCourseName(course);
  const aliases = {
    'Certificate in Computer Application': 'CCA',
    'Certificate in Information Technology and Application': 'CITA',
    'Diploma in Information Technology and Application': 'DITA',
    'Diploma in Information Technology': 'DIT',
    'Financial Accounting': 'FA',
    'Diploma in Financial Accounting': 'DFA',
    'Diploma in Computer Hardware': 'DCH',
    'Advance Diploma in Hardware & Networking': 'ADHN'
  };

  return aliases[courseName] || courseName;
}

function findCourseByName(activeCourses, courseName) {
  const requestedName = normalizeText(courseName);
  return activeCourses.find((course) => {
    const title = normalizeText(course.title);
    const name = normalizeText(course.name);
    return title === requestedName || name === requestedName || title.includes(requestedName) || name.includes(requestedName);
  });
}

function findCoursesByNames(activeCourses, courseNames) {
  return courseNames.map((courseName) => findCourseByName(activeCourses, courseName)).filter(Boolean);
}

function getSpecificCourseRequest(terms) {
  const specificCourses = [
    'Advanced Python',
    'Diploma in Python',
    'Certificate in Python',
    'Advanced Java',
    'Diploma in Java',
    'Certificate in Java',
    'Full Stack Development',
    'Web Designing using HTML CSS JavaScript',
    'Computer Crash Course'
  ];

  return specificCourses.find((courseName) => terms.includes(normalizeText(courseName)));
}

function getCourseCategoryLabel(terms) {
  if (isPythonQuery(terms)) return 'Python courses';
  if (isJavaQuery(terms)) return 'Java courses';
  if (hasAnyTerm(terms, ['web designing', 'website course', 'web design'])) return 'web designing courses';
  if (isCodingQuery(terms)) return 'coding courses';
  if (isGeneralComputerQuery(terms)) return 'computer course options';
  if (isAccountingQuery(terms)) return 'accounting courses';
  if (isHardwareQuery(terms)) return 'hardware courses';
  return '';
}

function getCodingCourses(activeCourses) {
  return findCoursesByNames(activeCourses, [
    'Certificate in Python',
    'Diploma in Python',
    'Advanced Python',
    'Certificate in Java',
    'Diploma in Java',
    'Advanced Java',
    'Web Designing using HTML CSS JavaScript',
    'Full Stack Development'
  ]);
}

export async function findMockCourses(form) {
  const terms = getCourseSearchTerms(form);
  const activeCourses = await Course.find({ status: 'Active' }).sort({ title: 1 }).lean();

  if (isCodingQuery(terms)) {
    return getCodingCourses(activeCourses);
  }

  if (isPythonQuery(terms)) {
    return findCoursesByNames(activeCourses, ['Certificate in Python', 'Diploma in Python', 'Advanced Python']);
  }

  if (isJavaQuery(terms)) {
    return findCoursesByNames(activeCourses, ['Certificate in Java', 'Diploma in Java', 'Advanced Java']);
  }

  if (isWebQuery(terms)) {
    return findCoursesByNames(activeCourses, ['Web Designing using HTML CSS JavaScript', 'Full Stack Development']);
  }

  if (isHardwareQuery(terms)) {
    return findCoursesByNames(activeCourses, ['Diploma in Computer Hardware', 'Advance Diploma in Hardware & Networking']);
  }

  if (isAccountingQuery(terms)) {
    return findCoursesByNames(activeCourses, ['Financial Accounting', 'Diploma in Financial Accounting']);
  }

  if (isGeneralComputerQuery(terms)) {
    return findCoursesByNames(activeCourses, [
      'Certificate in Computer Application',
      'Certificate in Information Technology and Application',
      'Diploma in Information Technology and Application',
      'Diploma in Information Technology',
      'Computer Crash Course'
    ]);
  }

  const specificCourse = getSpecificCourseRequest(terms);
  if (specificCourse) {
    return findCoursesByNames(activeCourses, [specificCourse]);
  }

  const requestedCourse = normalizeText(form.course);
  if (requestedCourse) {
    const matchedCourse = activeCourses.find((course) => courseMatches(course, requestedCourse));
    if (matchedCourse) return [matchedCourse];
  }

  return [];
}

function formatFee(course) {
  return `₹${course.fee}`;
}

function getCourseLine(course) {
  if (!course) return '';
  const duration = course.duration && course.duration !== 'Not fixed' ? `${course.duration} - ` : '';
  return `${getDisplayCourseName(course)} - ${duration}${formatFee(course)}`;
}

function getCourseLines(courses) {
  return courses.map((course) => `- ${getCourseLine(course)}`).join('\n');
}

function isPaymentPending({ status, notes }) {
  const text = normalizeText(`${status || ''} ${notes || ''}`);
  return text.includes('payment') || text.includes('fee') || text.includes('due') || text.includes('pending');
}

async function generateMockReply({ name, course, inquiry }) {
  const terms = getCourseSearchTerms({ course, inquiry });
  const greeting = 'Hello, thank you for contacting DS Computer Institute.';

  if (isAddressQuery(terms)) {
    return `${greeting}\n\nOur address:\nDS Computer Institute\nThana Road, Dhupguri, West Bengal\n\nFor direction or admission support:\nCall: ${callNumber}\nWhatsApp: ${whatsappNumber}`;
  }

  if (isContactQuery(terms)) {
    return `${greeting}\n\nYou can contact us here:\nCall: ${callNumber}\nWhatsApp: ${whatsappNumber}`;
  }

  if (isCertificateQuery(terms)) {
    if (isCertificateValidityQuery(terms)) {
      return `${greeting}\n\nYes, DS Computer Institute provides valid certificate after course completion and exam.\n\nCertificate pete hole:\n- Course complete korte hobe\n- Exam pass/complete korte hobe\n- Minimum 80% attendance thakte hobe\n- Payment complete thakte hobe\n\nOur certificate also supports online verification through certificate ID / QR code.\n\nCall: ${callNumber}\nWhatsApp: ${whatsappNumber}`;
    }

    return `${greeting}\n\nCertificate course complete korar por and exam-er pore dewa hoy.\n\nCertificate pete hole:\n- Course complete korte hobe\n- Exam pass/complete korte hobe\n- Minimum 80% attendance thakte hobe\n- Payment complete thakte hobe\n\nCall: ${callNumber}\nWhatsApp: ${whatsappNumber}`;
  }

  if (isAdmissionQuery(terms)) {
    return `${greeting}\n\nAdmission support is available at DS Computer Institute.\n\nYou can join a free demo class before admission. We can share course fees, syllabus, duration, and batch timing.\nCall: ${callNumber}\nWhatsApp: ${whatsappNumber}`;
  }

  if (isPaymentQuery(terms)) {
    return `${greeting}\n\nInstallment/payment support is available for courses.\n\nFor refund, installment, or fee details, please contact our office.\nCall: ${callNumber}\nWhatsApp: ${whatsappNumber}`;
  }

  const matchedCourses = await findMockCourses({ course, inquiry });
  const categoryLabel = getCourseCategoryLabel(terms);

  if (matchedCourses.length === 0) {
    return `${greeting}\n\nPlease tell us which course or information you want to know. You can ask about course fees, admission, demo class, certificate, address, or installment.\nCall: ${callNumber}\nWhatsApp: ${whatsappNumber}`;
  }

  const heading =
    matchedCourses.length === 1
      ? `${greeting}\n\nYes, this course is available:`
      : `${greeting}\n\nYes, ${categoryLabel || 'these course options'} are available:`;

  return `${heading}\n${getCourseLines(matchedCourses)}\n\nYou can join a free demo class before admission.\nCall: ${callNumber}\nWhatsApp: ${whatsappNumber}`;
}

async function generateMockFollowUp({ name, course, status, notes }) {
  const matchedCourses = await findMockCourses({ course, notes });
  const matchedCourse = matchedCourses[0];
  const greeting = 'Hello, thank you for contacting DS Computer Institute.';
  const studentReference = name ? `${name}'s` : 'your';
  const courseLine = matchedCourses.length > 1 ? `\n${getCourseLines(matchedCourses)}` : matchedCourse ? getCourseLine(matchedCourse) : course || 'your selected course';

  if (isPaymentPending({ status, notes })) {
    return `${greeting}\n\nThis is a gentle reminder that ${studentReference} ${matchedCourse ? matchedCourse.name || matchedCourse.title : course || 'course'} payment is still pending.\n\nPlease update the payment when possible. For any query, call or WhatsApp us.\nCall: ${callNumber}\nWhatsApp: ${whatsappNumber}`;
  }

  if ((status || '').toLowerCase() === 'new') {
    return `${greeting}\n\nYou enquired about ${courseLine}.\n\nYou can join a free demo class before admission. We can help with syllabus, demo timing, and admission support.\nCall: ${callNumber}\nWhatsApp: ${whatsappNumber}`;
  }

  return `${greeting}\n\nFollowing up on your interest in ${courseLine}.\n\nYou can join a free demo class before admission. For syllabus, batch timing, fees, or admission support, please reply.\nCall: ${callNumber}\nWhatsApp: ${whatsappNumber}`;
}

function shouldUseMockFallback(error) {
  return error.code === 'AI_MOCK_MODE' || error.code === 'OPENAI_API_KEY_MISSING' || isOpenAiQuotaError(error);
}

function sendAiError(error, res) {
  console.error('AI generation failed:', error);

  if (error.code === 'OPENAI_API_KEY_MISSING') {
    return res.status(503).json({
      message: error.message,
      code: 'OPENAI_API_KEY_MISSING'
    });
  }

  if (isOpenAiQuotaError(error)) {
    return res.status(429).json({
      message: 'OpenAI API quota is not available. Please check billing or API credits.',
      code: 'OPENAI_QUOTA_EXCEEDED'
    });
  }

  return res.status(500).json({
    message: 'AI message generation failed. Please try again later.',
    code: 'AI_GENERATION_FAILED'
  });
}

export async function generateReply(req, res) {
  // Inputs go into an LLM prompt (and cost money): text only, length-capped, control characters removed.
  const name = cleanText(req.body?.name, 100);
  const course = cleanText(req.body?.course, 150);
  const inquiry = cleanText(req.body?.inquiry, 1000);

  try {
    const text = await generateMessage(
      `Create a reply for a course inquiry.
Student/lead name: ${name || 'Student'}
Interested course: ${course || 'Not specified'}
Inquiry: ${inquiry || 'Asked for course details'}
Mention that our team can share syllabus, fees, duration, and batch timing.`
    );

    res.json({ text });
  } catch (error) {
    if (shouldUseMockFallback(error)) {
      try {
        const text = await generateMockReply({ name, course, inquiry });
        return res.json({ text, note: mockModeNote, mock: true });
      } catch (mockError) {
        return sendAiError(mockError, res);
      }
    }

    sendAiError(error, res);
  }
}

export async function generateFollowUp(req, res) {
  const name = cleanText(req.body?.name, 100);
  const course = cleanText(req.body?.course, 150);
  const status = cleanText(req.body?.status, 40);
  const notes = cleanText(req.body?.notes, 1000);

  try {
    const text = await generateMessage(
      `Create a polite follow-up message.
Lead name: ${name || 'Student'}
Interested course: ${course || 'Not specified'}
Lead status: ${status || 'New'}
Notes: ${notes || 'No notes'}
Ask if they want course details, demo class information, or admission support.`
    );

    res.json({ text });
  } catch (error) {
    if (shouldUseMockFallback(error)) {
      try {
        const text = await generateMockFollowUp({ name, course, status, notes });
        return res.json({ text, note: mockModeNote, mock: true });
      } catch (mockError) {
        return sendAiError(mockError, res);
      }
    }

    sendAiError(error, res);
  }
}
