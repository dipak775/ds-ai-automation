import express from 'express';
import { createPayment, deletePayment, listPayments } from '../controllers/paymentController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);
router.route('/').get(listPayments).post(createPayment);
router.route('/:id').delete(deletePayment);

export default router;
