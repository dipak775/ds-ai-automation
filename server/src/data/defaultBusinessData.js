export const instituteProfileSeed = {
  key: 'default',
  name: 'DS Computer Institute',
  location: 'Thana Road, Dhupguri, West Bengal',
  callNumber: '7679004777',
  whatsappNumber: '8327587395',
  email: 'dscidqg@gmail.com',
  rules: [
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

// Add the exact active course list from the SRS here when the SRS is available.
// Each item should include: title, duration, fee, description, status.
export const activeCoursesFromSrs = [];

export const inactiveCoursesSeed = [
  {
    title: 'Spoken English',
    duration: 'Cancelled',
    fee: 0,
    description: 'Course cancelled/inactive as per institute rules.',
    status: 'Cancelled'
  },
  {
    title: 'Vocational Course',
    duration: 'Cancelled',
    fee: 0,
    description: 'Course cancelled/inactive as per institute rules.',
    status: 'Cancelled'
  }
];
