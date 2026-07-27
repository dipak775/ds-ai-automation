const CONTACT_DETAILS = {
  instituteName: 'DS Computer Institute',
  address: 'Thana Road, Dhupguri, West Bengal',
  callNumber: '7679004777',
  whatsappNumber: '8327587395',
  email: 'dscidqg@gmail.com'
};

function normalizeLocation(location) {
  const value = String(location || '').trim();
  const compact = value.toLowerCase().replace(/\s+/g, '');
  if (!value || compact === 'dhupguri,thanaroad') return CONTACT_DETAILS.address;
  return value;
}

function normalizeCertificate(value) {
  if (typeof value === 'boolean') return value;

  const normalized = String(value || '').trim().toLowerCase();
  if (!normalized) return false;

  return !['no', 'false', 'not available', 'none'].includes(normalized);
}

export function serializePublicCourse(course) {
  if (!course) return null;

  return {
    id: course._id,
    title: course.title,
    name: course.name || '',
    slug: course.slug || '',
    duration: course.duration,
    fee: course.fee,
    category: course.category,
    mode: course.mode,
    certificate: normalizeCertificate(course.certificate),
    description: course.description || '',
    shortDescription: course.shortDescription || '',
    thumbnail: course.thumbnail || course.thumbnailUrl || '',
    thumbnailUrl: course.thumbnailUrl || course.thumbnail || '',
    highlights: course.highlights || [],
    syllabus: course.syllabus || []
  };
}

export function serializePublicTestimonial(testimonial) {
  if (!testimonial) return null;

  return {
    id: testimonial._id,
    studentName: testimonial.studentName,
    courseName: testimonial.courseName,
    reviewText: testimonial.reviewText,
    rating: testimonial.rating,
    photo: testimonial.photo || '',
    verified: Boolean(testimonial.verified)
  };
}

export function serializePublicSettings(profile) {
  const instituteName = profile?.name || CONTACT_DETAILS.instituteName;
  const address = normalizeLocation(profile?.location);
  const callNumber = profile?.callNumber || CONTACT_DETAILS.callNumber;
  const whatsappNumber = profile?.whatsappNumber || CONTACT_DETAILS.whatsappNumber;
  const email = profile?.email || CONTACT_DETAILS.email;

  return {
    instituteName,
    location: address,
    address,
    callNumber,
    phone: callNumber,
    whatsappNumber,
    whatsapp: whatsappNumber,
    email,
    demoClass: 'Free',
    admission: 'Online/Offline',
    installment: 'Available',
    minimumAdvance: '40%',
    refundPolicy: 'No refund',
    certificateRule: 'Certificate after course completion and exam',
    attendanceRule: '80% attendance required for certificate',
    rules: profile?.rules || [
      'No separate admission fee.',
      'Installment available.',
      'Minimum 40% advance required.',
      'Free demo class.',
      'No refund.',
      'Certificate after course completion and exam.',
      '80% attendance compulsory for certificate.',
      'No certificate if course is not completed.'
    ]
  };
}

export function serializePublicLeadResponse(lead) {
  return {
    leadId: lead._id
  };
}

