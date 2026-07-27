import express from 'express';
import {
  createCourse,
  deleteCourse,
  listCourses,
  updateCourse
} from '../controllers/courseController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);
router.route('/').get(listCourses).post(createCourse);
router.route('/:id').put(updateCourse).delete(deleteCourse);

export default router;
