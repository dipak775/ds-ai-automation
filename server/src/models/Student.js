import mongoose from 'mongoose';
import { generateCertificateId } from '../utils/certificateId.js';

const studentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    guardianName: { type: String, default: '', trim: true },
    phone: { type: String, required: true, trim: true },
    whatsapp: { type: String, default: '', trim: true },
    email: { type: String, default: '', trim: true },
    photoUrl: { type: String, default: '', maxlength: 450000 },
    // Random, unguessable public certificate number. Older records get one the first time it is needed.
    certificateId: { type: String, unique: true, sparse: true, uppercase: true, trim: true },
    address: { type: String, default: '', trim: true },
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course' },
    course: { type: String, required: true, trim: true },
    courseDuration: { type: String, default: '', trim: true },
    batchTiming: { type: String, default: '', trim: true },
    admissionDate: { type: Date, default: Date.now },
    completionDate: { type: Date },
    totalFee: { type: Number, default: 0, min: 0 },
    paidAmount: { type: Number, default: 0, min: 0 },
    feeStatus: { type: String, enum: ['Pending', 'Partial', 'Paid'], default: 'Pending' },
    attendancePercentage: { type: Number, default: 0, min: 0, max: 100 },
    examStatus: { type: String, enum: ['Pending', 'Passed', 'Completed', 'Failed'], default: 'Pending' },
    nextFollowUpDate: { type: Date },
    followUpStatus: { type: String, enum: ['Pending', 'Done', 'Missed'], default: 'Pending' },
    status: { type: String, enum: ['Active', 'Completed', 'Dropped'], default: 'Active' }
  },
  { timestamps: true }
);

studentSchema.index({ status: 1, feeStatus: 1 });

// Assigned only when a record is first created. (A schema "default" would also be applied to old
// records every time they are loaded, producing a different random ID on each request.)
studentSchema.pre('validate', function assignCertificateId(next) {
  if (this.isNew && !this.certificateId) this.certificateId = generateCertificateId();
  next();
});

export const Student = mongoose.model('Student', studentSchema);
