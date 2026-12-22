import { Course } from '../models/Course.js';
import { findMockCourses } from '../controllers/aiController.js';

// Website enquiry chatbot in English, Bangla (বাংলা) and Hindi (हिन्दी).
// It is rule based and answers from the live course list in the database. It deliberately does NOT
// call an AI provider: the public website is open to everyone, so a paid model would be an easy
// target for abuse, and fee/address answers must be exact. Unknown questions are handed to a human
// through the lead form.

export const LANGUAGES = ['en', 'bn', 'hi'];
export const DEFAULT_LANGUAGE = 'en';

export function normalizeLanguage(value) {
  return LANGUAGES.includes(value) ? value : DEFAULT_LANGUAGE;
}

const call = () => process.env.INSTITUTE_PHONE || '7679004777';
const whatsapp = () => process.env.INSTITUTE_WHATSAPP || '8327587395';

const TEXT = {
  en: {
    welcome: 'Hello! I am the DS Computer Institute assistant. Ask me about courses, fees, free demo class, certificate or our address.',
    empty: 'What would you like to know? You can ask about courses, fees, demo class, certificate or address.',
    address: (c, w) => `Our address:\nDS Computer Institute\nThana Road, Dhupguri, West Bengal\n\nCall: ${c}\nWhatsApp: ${w}`,
    contact: (c, w) => `You can contact us here:\nCall: ${c}\nWhatsApp: ${w}`,
    certificate: (c, w) =>
      `Yes, you get a valid certificate after completing the course and the exam.\n\nTo get it:\n- Complete the course\n- Pass or complete the exam\n- Minimum 80% attendance\n- Fees fully paid\n\nCertificates can be verified online with the certificate ID or QR code.\n\nCall: ${c}\nWhatsApp: ${w}`,
    demo: (c, w) =>
      `You can join a free demo class before taking admission. We can share the fees, syllabus, duration and batch timing.\n\nCall: ${c}\nWhatsApp: ${w}`,
    installment: (c, w) =>
      `Installment support is available for courses. For refund, installment or fee details please contact our office.\n\nCall: ${c}\nWhatsApp: ${w}`,
    matched: 'These courses are available:',
    overview: 'Some of our courses:',
    footer: 'You can join a free demo class before admission.',
    human: (c) => `I could not find an exact answer to this here. Please leave your name and phone number and our team will call you, or call us directly: ${c}.`,
    suggestions: ['Course fees', 'Python course', 'Free demo class', 'Address', 'Certificate']
  },
  bn: {
    welcome: 'নমস্কার! আমি ডি.এস. কম্পিউটার ইনস্টিটিউটের অ্যাসিস্ট্যান্ট। কোর্স, ফি, ফ্রি ডেমো ক্লাস, সার্টিফিকেট বা ঠিকানা সম্পর্কে জিজ্ঞাসা করুন।',
    empty: 'আপনি কী জানতে চান? কোর্স, ফি, ডেমো ক্লাস, সার্টিফিকেট বা ঠিকানা সম্পর্কে জিজ্ঞাসা করতে পারেন।',
    address: (c, w) => `আমাদের ঠিকানা:\nডি.এস. কম্পিউটার ইনস্টিটিউট\nথানা রোড, ধূপগুড়ি, পশ্চিমবঙ্গ\n\nফোন: ${c}\nহোয়াটসঅ্যাপ: ${w}`,
    contact: (c, w) => `আপনি আমাদের সঙ্গে এখানে যোগাযোগ করতে পারেন:\nফোন: ${c}\nহোয়াটসঅ্যাপ: ${w}`,
    certificate: (c, w) =>
      `হ্যাঁ, কোর্স ও পরীক্ষা শেষ করার পর বৈধ সার্টিফিকেট দেওয়া হয়।\n\nসার্টিফিকেট পেতে হলে:\n- কোর্স সম্পূর্ণ করতে হবে\n- পরীক্ষায় উত্তীর্ণ বা সম্পন্ন হতে হবে\n- ন্যূনতম ৮০% উপস্থিতি থাকতে হবে\n- সম্পূর্ণ ফি জমা থাকতে হবে\n\nসার্টিফিকেট আইডি বা QR কোড দিয়ে অনলাইনে যাচাই করা যায়।\n\nফোন: ${c}\nহোয়াটসঅ্যাপ: ${w}`,
    demo: (c, w) =>
      `ভর্তির আগে আপনি ফ্রি ডেমো ক্লাসে যোগ দিতে পারেন। ফি, সিলেবাস, সময়কাল ও ব্যাচের সময় আমরা জানিয়ে দেব।\n\nফোন: ${c}\nহোয়াটসঅ্যাপ: ${w}`,
    installment: (c, w) =>
      `কোর্সের ফি কিস্তিতে দেওয়ার সুবিধা আছে। রিফান্ড, কিস্তি বা ফি-র বিস্তারিত জানতে আমাদের অফিসে যোগাযোগ করুন।\n\nফোন: ${c}\nহোয়াটসঅ্যাপ: ${w}`,
    matched: 'এই কোর্সগুলো পাওয়া যাচ্ছে:',
    overview: 'আমাদের কিছু কোর্স:',
    footer: 'ভর্তির আগে ফ্রি ডেমো ক্লাসে যোগ দিতে পারেন।',
    human: (c) => `এই প্রশ্নের সঠিক উত্তর আমি এখানে দিতে পারছি না। আপনার নাম ও ফোন নম্বর রেখে যান, আমাদের টিম আপনাকে ফোন করবে। অথবা সরাসরি ফোন করুন: ${c}।`,
    suggestions: ['কোর্সের ফি', 'পাইথন কোর্স', 'ফ্রি ডেমো ক্লাস', 'ঠিকানা', 'সার্টিফিকেট']
  },
  hi: {
    welcome: 'नमस्ते! मैं डी.एस. कंप्यूटर इंस्टीट्यूट का असिस्टेंट हूँ। कोर्स, फीस, फ्री डेमो क्लास, सर्टिफिकेट या पते के बारे में पूछिए।',
    empty: 'आप क्या जानना चाहते हैं? कोर्स, फीस, डेमो क्लास, सर्टिफिकेट या पते के बारे में पूछ सकते हैं।',
    address: (c, w) => `हमारा पता:\nडी.एस. कंप्यूटर इंस्टीट्यूट\nथाना रोड, धूपगुड़ी, पश्चिम बंगाल\n\nफ़ोन: ${c}\nव्हाट्सऐप: ${w}`,
    contact: (c, w) => `आप हमसे यहाँ संपर्क कर सकते हैं:\nफ़ोन: ${c}\nव्हाट्सऐप: ${w}`,
    certificate: (c, w) =>
      `जी हाँ, कोर्स और परीक्षा पूरी करने के बाद वैध सर्टिफिकेट दिया जाता है।\n\nसर्टिफिकेट पाने के लिए:\n- कोर्स पूरा करना होगा\n- परीक्षा पास या पूरी करनी होगी\n- कम से कम 80% उपस्थिति ज़रूरी है\n- पूरी फीस जमा होनी चाहिए\n\nसर्टिफिकेट आईडी या QR कोड से ऑनलाइन जाँच की जा सकती है।\n\nफ़ोन: ${c}\nव्हाट्सऐप: ${w}`,
    demo: (c, w) =>
      `एडमिशन से पहले आप फ्री डेमो क्लास में शामिल हो सकते हैं। हम फीस, सिलेबस, अवधि और बैच का समय बता देंगे।\n\nफ़ोन: ${c}\nव्हाट्सऐप: ${w}`,
    installment: (c, w) =>
      `कोर्स की फीस किस्तों में देने की सुविधा है। रिफ़ंड, किस्त या फीस की जानकारी के लिए कृपया हमारे ऑफिस से संपर्क करें।\n\nफ़ोन: ${c}\nव्हाट्सऐप: ${w}`,
    matched: 'ये कोर्स उपलब्ध हैं:',
    overview: 'हमारे कुछ कोर्स:',
    footer: 'एडमिशन से पहले आप फ्री डेमो क्लास में शामिल हो सकते हैं।',
    human: (c) => `इस सवाल का सही जवाब मैं यहाँ नहीं दे पा रहा हूँ। कृपया अपना नाम और फ़ोन नंबर छोड़ दें, हमारी टीम आपको कॉल करेगी। या सीधे कॉल करें: ${c}।`,
    suggestions: ['कोर्स की फीस', 'पाइथन कोर्स', 'फ्री डेमो क्लास', 'पता', 'सर्टिफिकेट']
  }
};

// Keywords are understood in every language (plus Banglish/Hinglish spelling), whichever language
// is selected, because people mix languages when they type.
const KEYWORDS = {
  greeting: ['hi', 'hii', 'hello', 'hey', 'namaste', 'namaskar', 'নমস্কার', 'হ্যালো', 'হাই', 'নমস্তে', 'नमस्ते', 'नमस्कार', 'हैलो', 'हेलो'],
  address: ['address', 'location', 'directions', 'kothay', 'kothai', 'ঠিকানা', 'কোথায়', 'লোকেশন', 'पता', 'पते', 'कहाँ', 'कहां', 'लोकेशन', 'एड्रेस', 'अड्रेस'],
  certificate: ['certificate', 'certification', 'সার্টিফিকেট', 'সনদ', 'প্রমাণপত্র', 'सर्टिफिकेट', 'सर्टिफ़िकेट', 'प्रमाणपत्र', 'प्रमाण पत्र'],
  installment: ['installment', 'instalment', 'emi', 'refund', 'kisti', 'কিস্তি', 'রিফান্ড', 'किस्त', 'किश्त', 'रिफंड', 'रिफ़ंड'],
  demo: ['admission', 'admit', 'demo', 'trial', 'bhorti', 'ভর্তি', 'ডেমো', 'অ্যাডমিশন', 'এডমিশন', 'एडमिशन', 'दाखिला', 'डेमो'],
  fee: ['fee', 'fees', 'price', 'cost', 'charge', 'rate', 'koto taka', 'কত টাকা', 'ফি', 'ফী', 'খরচ', 'দাম', 'টাকা', 'फीस', 'फ़ीस', 'शुल्क', 'कीमत', 'कितना', 'कितने', 'रुपये'],
  courses: ['course', 'courses', 'syllabus', 'কোর্স', 'সিলেবাস', 'कोर्स', 'सिलेबस', 'ki ki', 'kon kon'],
  contact: ['contact', 'phone', 'mobile', 'call', 'whatsapp', 'number', 'যোগাযোগ', 'ফোন', 'মোবাইল', 'নম্বর', 'হোয়াটসঅ্যাপ', 'संपर्क', 'फोन', 'फ़ोन', 'मोबाइल', 'नंबर', 'व्हाट्सऐप', 'व्हाट्सएप']
};

// Course names typed in Bangla or Hindi script, mapped to the English words the course matcher knows.
const COURSE_ALIASES = [
  [['পাইথন', 'पाइथन', 'पायथन', 'पाइथॉन'], 'python'],
  [['জাভা', 'जावा'], 'java'],
  [['ট্যালি', 'টালি', 'टैली', 'टेली'], 'tally accounting'],
  [['অ্যাকাউন্টিং', 'একাউন্টিং', 'अकाउंटिंग'], 'accounting'],
  [['এক্সেল', 'एक्सेल'], 'excel'],
  [['হার্ডওয়্যার', 'हार्डवेयर'], 'hardware'],
  [['ওয়েব', 'वेब'], 'web design'],
  [['কম্পিউটার', 'কম্পিউটার', 'कंप्यूटर', 'कम्प्यूटर'], 'computer'],
  [['কোডিং', 'कोडिंग'], 'coding']
];

function tokensOf(text) {
  return text.split(/[\s,.;:!?()"'“”।]+/).filter(Boolean);
}

// Short words must match a whole word (so "hi" does not match "this"); longer ones can match inside a word.
function hasKeyword(text, tokens, list) {
  return list.some((keyword) => (keyword.length <= 3 ? tokens.includes(keyword) : text.includes(keyword)));
}

function withCourseAliases(text) {
  const extra = COURSE_ALIASES.filter(([words]) => words.some((word) => text.includes(word))).map(([, latin]) => latin);
  return extra.length ? `${text} ${extra.join(' ')}` : text;
}

function courseLine(course) {
  const name = course.name || course.title;
  const duration = course.duration && course.duration !== 'Not fixed' ? ` - ${course.duration}` : '';
  return `- ${name}${duration} - ₹${course.fee}`;
}

async function courseOverview() {
  const courses = await Course.find({ status: 'Active', active: true, publicVisible: { $ne: false } })
    .sort({ featured: -1, publicOrder: 1, title: 1 })
    .select('title name fee duration')
    .limit(8)
    .lean();
  return courses.map(courseLine).join('\n');
}

export function chatStartFor(language) {
  const lang = normalizeLanguage(language);
  return { reply: TEXT[lang].welcome, suggestions: TEXT[lang].suggestions, language: lang };
}

export async function buildChatReply(message, language) {
  const lang = normalizeLanguage(language);
  const t = TEXT[lang];
  const base = { suggestions: t.suggestions, language: lang };
  const text = String(message || '').normalize('NFC').toLowerCase().trim();
  if (!text) return { ...base, reply: t.empty, needsHuman: false };

  const tokens = tokensOf(text);
  const is = (name) => hasKeyword(text, tokens, KEYWORDS[name]);
  const reply = (body, needsHuman = false) => ({ ...base, reply: body, needsHuman });

  if (is('address')) return reply(t.address(call(), whatsapp()));
  if (is('certificate')) return reply(t.certificate(call(), whatsapp()));
  if (is('installment')) return reply(t.installment(call(), whatsapp()));

  // A named course (Python, Java, Tally...) gets that course's real fee and duration.
  const matched = await findMockCourses({ course: '', inquiry: withCourseAliases(text) });
  if (matched.length) {
    return reply(`${t.matched}\n${matched.map(courseLine).join('\n')}\n\n${t.footer}\n${call()}`);
  }

  if (is('demo')) return reply(t.demo(call(), whatsapp()));

  if (is('fee') || is('courses')) {
    const overview = await courseOverview();
    if (overview) return reply(`${t.overview}\n${overview}\n\n${t.footer}`);
  }

  if (is('contact')) return reply(t.contact(call(), whatsapp()));
  if (tokens.length <= 3 && is('greeting')) return reply(t.welcome);

  return reply(t.human(call()), true);
}
