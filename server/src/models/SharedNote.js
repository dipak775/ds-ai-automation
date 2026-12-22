import mongoose from 'mongoose';

const sharedNoteSchema = new mongoose.Schema(
  {
    // Optional legacy ownership. New content is located through NoteAssignment.
    subject: { type: mongoose.Schema.Types.ObjectId, ref: 'LearningSubject', index: true },
    chapter: { type: mongoose.Schema.Types.ObjectId, ref: 'LearningChapter', index: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    summary: { type: String, default: '', trim: true, maxlength: 2000 },
    codeExamples: { type: String, default: '', maxlength: 50000 },
    content: { type: String, required: true, maxlength: 100000 },
    published: { type: Boolean, default: false },
    active: { type: Boolean, default: true },
    order: { type: Number, default: 0, min: 0, validate: Number.isInteger },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  },
  { timestamps: true, collection: 'sharednotes' }
);

sharedNoteSchema.index({ subject: 1, chapter: 1, active: 1, published: 1, order: 1 });
sharedNoteSchema.index({ chapter: 1, order: 1 });
// Powers the AI tutor's note search. "none" turns off English stemming, which would mangle code
// and Bengali/Hindi words. Titles count most, then the summary, then the body.
sharedNoteSchema.index(
  { title: 'text', summary: 'text', content: 'text' },
  { name: 'sharednote_text', weights: { title: 10, summary: 5, content: 1 }, default_language: 'none' }
);

// Later controllers must verify that the Chapter belongs to the Subject.
export const SharedNote =
  mongoose.models.SharedNote || mongoose.model('SharedNote', sharedNoteSchema);
