import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import { Course } from './models/Course.js';

dotenv.config();

function getSlugSource(course) {
  return course.name || course.title || String(course._id);
}

function slugify(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

function getIdSuffix(course) {
  return String(course._id).slice(-6).toLowerCase();
}

async function seedCourseSlugs() {
  await connectDB();

  const courses = await Course.find().sort({ createdAt: 1 });
  const usedSlugs = new Set(
    courses
      .filter((course) => course.slug)
      .map((course) => String(course.slug).toLowerCase())
  );

  let updated = 0;
  let skipped = 0;

  for (const course of courses) {
    if (course.slug) {
      skipped += 1;
      continue;
    }

    const baseSlug = slugify(getSlugSource(course)) || `course-${getIdSuffix(course)}`;
    let slug = baseSlug;

    if (usedSlugs.has(slug)) {
      slug = `${baseSlug}-${getIdSuffix(course)}`;
    }

    course.slug = slug;
    await course.save();
    usedSlugs.add(slug);
    updated += 1;
    console.log(`Slug added: ${course.title} -> ${slug}`);
  }

  console.log(`Course slugs updated: ${updated}`);
  console.log(`Courses skipped: ${skipped}`);
  console.log(`Courses processed: ${courses.length}`);
}

seedCourseSlugs()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });