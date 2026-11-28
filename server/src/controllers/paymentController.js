import mongoose from 'mongoose';
import { Payment } from '../models/Payment.js';
import { Student } from '../models/Student.js';
import { getFeeStatus } from '../utils/certificate.js';
import { httpError, pick } from '../utils/pick.js';

const MAX_PAYMENT_AMOUNT = 10_000_000;
const MAX_CAS_ATTEMPTS = 40;

function roundMoney(value) {
  return Math.round(value * 100) / 100;
}

// Accepts 500, "500", "500.50". Rejects NaN, Infinity, exponent notation, more than 2 decimals,
// zero/negative values and absurdly large amounts.
function parseAmount(value) {
  let number = NaN;
  if (typeof value === 'number') number = value;
  else if (typeof value === 'string' && /^\d{1,9}(\.\d{1,2})?$/.test(value.trim())) number = Number(value.trim());

  if (!Number.isFinite(number) || number <= 0 || number > MAX_PAYMENT_AMOUNT) {
    throw httpError(400, `Payment amount must be between 0.01 and ${MAX_PAYMENT_AMOUNT.toLocaleString('en-IN')}`);
  }
  if (Math.abs(number * 100 - Math.round(number * 100)) > 1e-6) {
    throw httpError(400, 'Payment amount can have at most 2 decimal places');
  }
  return roundMoney(number);
}

// Serialises payment changes per student inside this process, so a double-click or a retry that
// arrives at the same instant is processed one after the other. The compare-and-set below then
// protects the same rule when several server instances run at once.
const studentLocks = new Map();
async function withStudentLock(key, task) {
  const previous = studentLocks.get(key) || Promise.resolve();
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const tail = previous.then(() => gate);
  studentLocks.set(key, tail);
  await previous;
  try {
    return await task();
  } finally {
    release();
    if (studentLocks.get(key) === tail) studentLocks.delete(key);
  }
}

/**
 * Atomically adds `delta` to a student's paid amount (compare-and-set).
 * Reads the current value, validates in JS, then updates only if the stored value is still
 * what we read. If two requests race, one loses the compare, re-reads and re-validates, so the
 * "cannot pay more than the fee" rule holds even for simultaneous or double-clicked requests.
 */
function adjustPaidAmount(studentId, delta) {
  return withStudentLock(String(studentId), () => adjustPaidAmountUnlocked(studentId, delta));
}

async function adjustPaidAmountUnlocked(studentId, delta) {
  for (let attempt = 0; attempt < MAX_CAS_ATTEMPTS; attempt += 1) {
    const student = await Student.findById(studentId).select('totalFee paidAmount').lean();
    if (!student) throw httpError(404, 'Student not found');

    const fee = Number(student.totalFee || 0);
    const paid = Number(student.paidAmount || 0);
    let next = roundMoney(paid + delta);

    if (delta > 0) {
      if (fee <= 0) throw httpError(400, "Set the student's total fee before recording a payment");
      if (next > fee) {
        throw httpError(400, `Payment exceeds the remaining due amount (Rs ${Math.max(roundMoney(fee - paid), 0)})`);
      }
    }
    if (next < 0) next = 0;

    const result = await Student.updateOne(
      { _id: studentId, paidAmount: student.paidAmount ?? 0 },
      { $set: { paidAmount: next, feeStatus: getFeeStatus(fee, next) } }
    );

    if (result.matchedCount === 1) return next;
    await new Promise((resolve) => setTimeout(resolve, Math.random() * 15));
  }

  throw httpError(409, 'Payment could not be recorded because the student is being updated. Please try again.');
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
  payload.student = String(payload.student);
  payload.amount = parseAmount(payload.amount);
  if (payload.paymentDate === '' || payload.paymentDate === null) delete payload.paymentDate;
  if (typeof payload.remarks === 'string') payload.remarks = payload.remarks.slice(0, 300);

  // Reserve the amount first (atomic). If saving the payment record then fails, give it back.
  await adjustPaidAmount(payload.student, payload.amount);

  let payment;
  try {
    payment = await Payment.create(payload);
  } catch (error) {
    await adjustPaidAmount(payload.student, -payload.amount).catch(() => {});
    throw error;
  }

  const savedPayment = await Payment.findById(payment._id).populate('student', 'name phone course totalFee paidAmount feeStatus');
  res.status(201).json(savedPayment);
}

export async function deletePayment(req, res) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) throw httpError(400, 'Invalid payment id');
  const payment = await Payment.findByIdAndDelete(req.params.id);

  if (!payment) return res.status(404).json({ message: 'Payment not found' });

  await adjustPaidAmount(payment.student, -payment.amount).catch(() => {});
  res.json({ message: 'Payment deleted' });
}
