import mongoose from 'mongoose';

// One row per fee reminder that was prepared, sent or failed. Used for the "last reminded" column
// and the cooldown that stops the same student from being messaged over and over.
const reminderLogSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    kind: { type: String, enum: ['FeeDue'], default: 'FeeDue' },
    channel: { type: String, enum: ['WhatsApp', 'SMS', 'Call'], default: 'WhatsApp' },
    via: { type: String, enum: ['manual', 'whatsapp_cloud'], default: 'manual' },
    status: { type: String, enum: ['Sent', 'Failed'], required: true },
    dueAmount: { type: Number, min: 0, default: 0 },
    error: { type: String, default: '', maxlength: 300 },
    providerMessageId: { type: String, default: '', maxlength: 200 },
    sentBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  },
  { timestamps: true }
);

reminderLogSchema.index({ student: 1, createdAt: -1 });
// Reminder history is operational data, not a permanent record: keep one year.
reminderLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 365 * 24 * 60 * 60 });

export const ReminderLog = mongoose.models.ReminderLog || mongoose.model('ReminderLog', reminderLogSchema);
