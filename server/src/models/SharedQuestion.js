import mongoose from 'mongoose';

export const SHARED_QUESTION_TYPES = ['MCQ', 'ShortAnswer', 'LongAnswer', 'Coding'];

const answerFieldNames = [
  'correctOption',
  'explanation',
  'modelAnswer',
  'detailedAnswer',
  'keyPoints',
  'solutionCode',
  'codingExplanation'
];

const boundedHiddenString = (maxlength) => ({ type: String, default: '', trim: true, maxlength, select: false });

const sharedQuestionSchema = new mongoose.Schema(
  {
    // Optional legacy ownership. New content is located through QuestionAssignment.
    subject: { type: mongoose.Schema.Types.ObjectId, ref: 'LearningSubject', index: true },
    chapter: { type: mongoose.Schema.Types.ObjectId, ref: 'LearningChapter', index: true },
    questionType: { type: String, required: true, enum: SHARED_QUESTION_TYPES, index: true },
    questionText: { type: String, required: true, trim: true, maxlength: 10000 },
    difficulty: { type: String, enum: ['Easy', 'Medium', 'Hard'], default: 'Medium' },
    marks: { type: Number, default: 1, min: 0, max: 100 },
    studentVisible: { type: Boolean, default: true },
    examEligible: { type: Boolean, default: false },
    active: { type: Boolean, default: true },
    order: { type: Number, default: 0, min: 0, validate: Number.isInteger },
    tags: {
      type: [{ type: String, trim: true, maxlength: 80 }],
      default: [],
      validate: {
        validator(tags) {
          return Array.isArray(tags) && tags.length <= 20;
        },
        message: 'Questions can have at most 20 tags'
      }
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

    options: {
      type: [{ type: String, trim: true, maxlength: 1000 }],
      default: undefined,
      validate: {
        validator(options) {
          if (this.questionType !== 'MCQ') return !Array.isArray(options) || options.length === 0;
          if (!Array.isArray(options) || options.length < 2 || options.length > 6) return false;
          const cleaned = options.map((option) => String(option || '').trim()).filter(Boolean);
          return cleaned.length === options.length && new Set(cleaned.map((option) => option.toLowerCase())).size === cleaned.length;
        },
        message: 'MCQ questions require 2 to 6 distinct non-empty options; non-MCQ questions cannot include options'
      }
    },
    correctOption: {
      type: Number,
      required() {
        return this.questionType === 'MCQ';
      },
      select: false,
      validate: {
        validator(value) {
          if (this.questionType !== 'MCQ') return value === undefined || value === null;
          return Number.isInteger(value) && value >= 0 && Array.isArray(this.options) && value < this.options.length;
        },
        message: 'Correct option must be a zero-based index into the MCQ options'
      }
    },
    explanation: boundedHiddenString(5000),

    modelAnswer: {
      type: String,
      trim: true,
      maxlength: 20000,
      select: false,
      required() {
        return this.questionType === 'ShortAnswer';
      }
    },
    detailedAnswer: {
      type: String,
      trim: true,
      maxlength: 50000,
      select: false,
      required() {
        return this.questionType === 'LongAnswer';
      }
    },
    keyPoints: {
      type: [{ type: String, trim: true, maxlength: 1000 }],
      default: undefined,
      select: false,
      validate: {
        validator(keyPoints) {
          return !Array.isArray(keyPoints) || keyPoints.length <= 30;
        },
        message: 'Long answer key points can have at most 30 entries'
      }
    },

    programmingLanguage: {
      type: String,
      trim: true,
      maxlength: 80,
      required() {
        return this.questionType === 'Coding';
      }
    },
    title: { type: String, default: '', trim: true, maxlength: 300 },
    problemStatement: {
      type: String,
      trim: true,
      maxlength: 30000,
      required() {
        return this.questionType === 'Coding';
      }
    },
    starterCode: { type: String, default: '', maxlength: 50000 },
    solutionCode: {
      type: String,
      trim: true,
      maxlength: 50000,
      select: false,
      required() {
        return this.questionType === 'Coding';
      }
    },
    codingExplanation: boundedHiddenString(20000),
    sampleInput: { type: String, default: '', maxlength: 10000 },
    sampleOutput: { type: String, default: '', maxlength: 10000 }
    ,
    inputDescription: { type: String, default: '', maxlength: 10000 },
    outputDescription: { type: String, default: '', maxlength: 10000 },
    examples: { type: String, default: '', maxlength: 20000 },
    constraints: { type: String, default: '', maxlength: 20000 }
  },
  {
    timestamps: true,
    collection: 'sharedquestions',
    toJSON: {
      transform(doc, ret) {
        for (const fieldName of answerFieldNames) delete ret[fieldName];
        return ret;
      }
    },
    toObject: {
      transform(doc, ret) {
        for (const fieldName of answerFieldNames) delete ret[fieldName];
        return ret;
      }
    }
  }
);

sharedQuestionSchema.path('examEligible').validate({
  validator(value) {
    // Non-MCQ exam eligibility is rejected rather than silently rewritten so bad
    // caller behavior is visible before automatic exam integration exists.
    return this.questionType === 'MCQ' || value !== true;
  },
  message: 'Only MCQ questions can be exam eligible'
});

sharedQuestionSchema.index({ subject: 1, chapter: 1, questionType: 1, active: 1 });
sharedQuestionSchema.index({ chapter: 1, studentVisible: 1, active: 1 });
sharedQuestionSchema.index({ chapter: 1, questionType: 1, examEligible: 1, active: 1 });

// Later controllers must verify that the Chapter belongs to the Subject.
export const SharedQuestion =
  mongoose.models.SharedQuestion || mongoose.model('SharedQuestion', sharedQuestionSchema);
