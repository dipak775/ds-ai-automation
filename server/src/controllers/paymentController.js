import { Payment } from '../models/Payment.js';
import { Student } from '../models/Student.js';

function getFeeStatus(totalFee, paidAmount) {
  if (totalFee > 0 && paidAmount >= totalFee) return 'Paid';
  if (paidAmount > 0) return 'Partial';
  return 'Pending';
}

async function syncStudentPayment(studentId) {
  const student = await Student.findById(studentId);
  if (!student) return null;

  const payments = await Payment.find({ student: studentId });
  const paidAmount = payments.reduce((sum, payment) => sum + payment.amount, 0);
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
  const payment = await Payment.create(req.body);
  await syncStudentPayment(payment.student);
  const savedPayment = await Payment.findById(payment._id).populate('student', 'name phone course totalFee paidAmount feeStatus');
  res.status(201).json(savedPayment);
}

export async function deletePayment(req, res) {
  const payment = await Payment.findByIdAndDelete(req.params.id);

  if (!payment) return res.status(404).json({ message: 'Payment not found' });

  await syncStudentPayment(payment.student);
  res.json({ message: 'Payment deleted' });
}
