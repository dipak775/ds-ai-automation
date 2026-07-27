import mongoose from 'mongoose';

const testimonialSchema = new mongoose.Schema(
  {
    studentName: { type: String, required: true, trim: true, maxlength: 100 },
    courseName: { type: String, required: true, trim: true, maxlength: 150 },
    reviewText: { type: String, required: true, trim: true, maxlength: 1000 },
    rating: { type: Number, required: true, min: 1, max: 5 },
    photo: { type: String, trim: true, default: '' },
    verified: { type: Boolean, default: false },
    permissionConfirmed: { type: Boolean, default: false },
    published: { type: Boolean, default: false },
    displayOrder: { type: Number, default: 0, min: -10000, max: 10000 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  },
  { timestamps: true }
);

testimonialSchema.pre('validate', function enforcePublishingPermission(next) {
  if (!this.permissionConfirmed) {
    this.published = false;
  }
  next();
});

export const Testimonial = mongoose.model('Testimonial', testimonialSchema);
