import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

const studentAccountSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, unique: true },
    phoneNormalized: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
      match: [/^\d{10}$/, 'Phone must be a normalized 10 digit number']
    },
    password: { type: String, required: true, select: false },
    status: { type: String, enum: ['Active', 'Disabled'], default: 'Active' },
    failedLoginAttempts: { type: Number, default: 0, min: 0 },
    lockedUntil: { type: Date, default: null },
    lastLoginAt: { type: Date },
    passwordChangedAt: { type: Date }
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        delete ret.password;
        return ret;
      }
    },
    toObject: {
      transform(doc, ret) {
        delete ret.password;
        return ret;
      }
    }
  }
);

studentAccountSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 10);
  this.passwordChangedAt = new Date();
  next();
});

studentAccountSchema.methods.matchPassword = function matchPassword(password) {
  return bcrypt.compare(password, this.password);
};

studentAccountSchema.methods.isLocked = function isLocked(now = new Date()) {
  return Boolean(this.lockedUntil && this.lockedUntil > now);
};

export const StudentAccount = mongoose.model('StudentAccount', studentAccountSchema);
