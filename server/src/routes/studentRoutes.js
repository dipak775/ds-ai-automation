import express from 'express';
import {
  certificateReport,
  createStudent,
  deleteStudent,
  listStudents,
  updateStudent
} from '../controllers/studentController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);
router.get('/certificate-report', certificateReport);
router.route('/').get(listStudents).post(createStudent);
router.route('/:id').put(updateStudent).delete(deleteStudent);

export default router;
