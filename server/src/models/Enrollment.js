import mongoose from 'mongoose';

const enrollmentSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    status: { type: String, enum: ['Active', 'Suspended', 'Expired', 'Revoked'], default: 'Active' },
    notesEnabled: { type: Boolean, default: true },
    examEnabled: { type: Boolean, default: true },
    accessStartDate: { type: Date },
    accessEndDate: { type: Date },
    grantedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    grantedAt: { type: Date, default: Date.now },
    revokedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    revokedAt: { type: Date },
    revokeReason: { type: String, default: '', trim: true, maxlength: 500 }
  },
  { timestamps: true }
);

enrollmentSchema.index({ student: 1, course: 1 }, { unique: true });
enrollmentSchema.index({ student: 1, status: 1 });
enrollmentSchema.index({ course: 1, status: 1 });
enrollmentSchema.index({ student: 1, course: 1, status: 1 });
enrollmentSchema.index({ accessStartDate: 1, accessEndDate: 1 });

export const Enrollment = mongoose.model('Enrollment', enrollmentSchema);
