import mongoose from 'mongoose';
import { Payment } from '../models/Payment.js';
import { Student } from '../models/Student.js';
import { getFeeStatus } from '../utils/certificate.js';
import { httpError, pick } from '../utils/pick.js';

async function syncStudentPayment(studentId) {
  const student = await Student.findById(studentId);
  if (!student) return null;

  const [summary] = await Payment.aggregate([
    { $match: { student: new mongoose.Types.ObjectId(String(studentId)) } },
    { $group: { _id: '$student', total: { $sum: '$amount' } } }
  ]);
  const paidAmount = summary?.total || 0;
  student.paidAmount = paidAmount;
  student.feeStatus = getFeeStatus(student.totalFee || 0, paidAmount);
  await student.save();
  return student;
}

function withSummary(student) {
  const totalFee = student.totalFee || 0;
  const paidAmount = student.paidAmount || 0;
  return {
    ...student.toObject(),
    dueAmount: Math.max(totalFee - paidAmount, 0),
    paymentStatus: getFeeStatus(totalFee, paidAmount)
  };
}

export async function listPayments(req, res) {
  const [students, payments] = await Promise.all([
    Student.find().sort({ createdAt: -1 }),
    Payment.find().populate('student', 'name phone course totalFee paidAmount feeStatus').sort({ paymentDate: -1 })
  ]);

  res.json({
    students: students.map(withSummary),
    payments
  });
}

export async function createPayment(req, res) {
  const payload = pick(req.body, ['student', 'amount', 'mode', 'paymentDate', 'remarks']);

  if (!mongoose.Types.ObjectId.isValid(payload.student)) throw httpError(400, 'A valid student is required');
  const amount = Number(payload.amount);
  if (!Number.isFinite(amount) || amount <= 0) throw httpError(400, 'Payment amount must be greater than 0');
  payload.amount = amount;
  if (payload.paymentDate === '') delete payload.paymentDate;

  const student = await Student.findById(payload.student);
  if (!student) throw httpError(404, 'Student not found');

  const totalFee = student.totalFee || 0;
  const due = totalFee - (student.paidAmount || 0);
  if (totalFee > 0 && amount > due) {
    throw httpError(400, `Payment exceeds the remaining due amount (Rs ${Math.max(due, 0)})`);
  }

  const payment = await Payment.create(payload);
  await syncStudentPayment(payment.student);
  const savedPayment = await Payment.findById(payment._id).populate('student', 'name phone course totalFee paidAmount feeStatus');
  res.status(201).json(savedPayment);
}

export async function deletePayment(req, res) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) throw httpError(400, 'Invalid payment id');
  const payment = await Payment.findByIdAndDelete(req.params.id);

  if (!payment) return res.status(404).json({ message: 'Payment not found' });

  await syncStudentPayment(payment.student);
  res.json({ message: 'Payment deleted' });
}
