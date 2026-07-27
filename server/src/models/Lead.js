import mongoose from 'mongoose';

const leadSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, default: '', trim: true },
    interestedCourse: { type: String, required: true, trim: true },
    source: { type: String, default: 'Walk-in', trim: true },
    requestType: {
      type: String,
      enum: ['Enquiry', 'DemoBooking', 'AdmissionRequest'],
      default: 'Enquiry'
    },
    message: { type: String, default: '', trim: true },
    preferredDate: { type: String, default: '', trim: true },
    preferredTime: { type: String, default: '', trim: true },
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course' },
    pageUrl: { type: String, default: '', trim: true },
    campaign: { type: String, default: '', trim: true },
    timeline: [
      {
        type: { type: String, trim: true },
        message: { type: String, trim: true },
        createdAt: { type: Date, default: Date.now }
      }
    ],
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    status: {
      type: String,
      enum: ['New', 'Contacted', 'Interested', 'Not Interested', 'Converted'],
      default: 'New'
    },
    notes: { type: String, default: '', trim: true },
    nextFollowUpDate: { type: Date },
    followUpStatus: { type: String, enum: ['Pending', 'Done', 'Missed'], default: 'Pending' }
  },
  { timestamps: true }
);

export const Lead = mongoose.model('Lead', leadSchema);
