import mongoose from 'mongoose';

const studentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    guardianName: { type: String, default: '', trim: true },
    phone: { type: String, required: true, trim: true },
    whatsapp: { type: String, default: '', trim: true },
    email: { type: String, default: '', trim: true },
    photoUrl: { type: String, default: '' },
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

export const Student = mongoose.model('Student', studentSchema);
