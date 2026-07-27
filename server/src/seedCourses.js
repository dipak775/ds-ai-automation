import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import { Course } from './models/Course.js';

dotenv.config();

const defaultMode = 'Offline';
const defaultCertificate = 'Yes';

const activeCourses = [
  { title: 'CITA - Certificate in Information Technology and Application', name: 'Certificate in Information Technology and Application', duration: '6 Months', fee: 3000, category: 'Computer Application' },
  { title: 'FA - Financial Accounting', name: 'Financial Accounting', duration: '6 Months', fee: 3000, category: 'Accounting' },
  { title: 'CCA - Certificate in Computer Application', name: 'Certificate in Computer Application', duration: '6 Months', fee: 2500, category: 'Computer Application' },
  { title: 'DITA - Diploma in Information Technology and Application', name: 'Diploma in Information Technology and Application', duration: '1 Year', fee: 5500, category: 'Information Technology' },
  { title: 'DIT - Diploma in Information Technology', name: 'Diploma in Information Technology', duration: '1 Year', fee: 6000, category: 'Information Technology' },
  { title: 'DFA - Diploma in Financial Accounting', name: 'Diploma in Financial Accounting', duration: '1 Year', fee: 6500, category: 'Accounting' },
  { title: 'DMCA - Diploma in Modern Computer Application', name: 'Diploma in Modern Computer Application', duration: '12 Months', fee: 8500, category: 'Computer Application' },
  { title: 'DCH - Diploma in Computer Hardware', name: 'Diploma in Computer Hardware', duration: '6 Months', fee: 7500, category: 'Hardware' },
  { title: 'ADTP - Advance Desktop Publishing', name: 'Advance Desktop Publishing', duration: '1 Year', fee: 12000, category: 'Desktop Publishing' },
  { title: 'ADHN - Advance Diploma in Hardware & Networking', name: 'Advance Diploma in Hardware & Networking', duration: '1 Year', fee: 10999, category: 'Hardware & Networking' },
  { title: 'ADITA', name: 'ADITA', duration: '18 Months', fee: 8500, category: 'Information Technology' },
  { title: 'PGDCA', name: 'PGDCA', duration: '2 Years', fee: 11999, category: 'Computer Application' },
  { title: 'AMDCC', name: 'AMDCC', duration: '2 Years', fee: 11999, category: 'Computer Application' },
  { title: 'PGDCTT', name: 'PGDCTT', duration: '2 Years', fee: 12999, category: 'Computer Teacher Training' },
  { title: 'PGDIT', name: 'PGDIT', duration: '2 Years', fee: 11999, category: 'Information Technology' },
  { title: 'Computer Crash Course', name: 'Computer Crash Course', duration: 'Not fixed', fee: 2000, category: 'Computer Application' },
  { title: 'Certificate in Python', name: 'Certificate in Python', duration: '3 Months', fee: 2999, category: 'Programming' },
  { title: 'Diploma in Python', name: 'Diploma in Python', duration: '1 Year', fee: 8500, category: 'Programming' },
  { title: 'Advanced Python', name: 'Advanced Python', duration: '2 Years', fee: 12999, category: 'Programming' },
  { title: 'Certificate in Java', name: 'Certificate in Java', duration: '3 Months', fee: 2999, category: 'Programming' },
  { title: 'Diploma in Java', name: 'Diploma in Java', duration: '1 Year', fee: 8500, category: 'Programming' },
  { title: 'Advanced Java', name: 'Advanced Java', duration: '2 Years', fee: 11999, category: 'Programming' },
  { title: 'Web Designing using HTML CSS JavaScript', name: 'Web Designing using HTML CSS JavaScript', duration: '1 Year', fee: 8500, category: 'Web Development' },
  { title: 'Full Stack Development', name: 'Full Stack Development', duration: '1 Year', fee: 10999, category: 'Web Development' }
];

const inactiveCourses = [
  { title: 'Spoken English', name: 'Spoken English', duration: 'Not fixed', fee: 0, category: 'Language', certificate: 'No' },
  { title: 'Vocational Course', name: 'Vocational Course', duration: 'Not fixed', fee: 0, category: 'Vocational', certificate: 'No' }
];

const courses = [
  ...activeCourses.map((course) => ({
    ...course,
    mode: defaultMode,
    certificate: course.certificate || defaultCertificate,
    active: true,
    status: 'Active',
    description: `${course.name} course at DS Computer Institute.`
  })),
  ...inactiveCourses.map((course) => ({
    ...course,
    mode: defaultMode,
    active: false,
    status: 'Inactive',
    description: `${course.name} is currently inactive.`
  }))
];

async function seedCourses() {
  await connectDB();

  let inserted = 0;
  let updated = 0;

  for (const course of courses) {
    const existingCourse = await Course.findOne({ title: course.title });

    if (existingCourse) {
      await Course.updateOne({ _id: existingCourse._id }, { $set: course }, { runValidators: true });
      updated += 1;
    } else {
      await Course.create(course);
      inserted += 1;
    }
  }

  console.log(`Courses inserted: ${inserted}`);
  console.log(`Courses updated: ${updated}`);
  console.log(`Courses processed: ${inserted + updated}`);
}

seedCourses()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
