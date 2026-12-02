import mongoose from 'mongoose';
import { QUESTION_TYPES, DIFFICULTIES } from '../utils/constants.js';

const questionSchema = new mongoose.Schema(
  {
    type: { type: String, enum: QUESTION_TYPES, required: true },
    text: { type: String, required: true, trim: true, minlength: 5, maxlength: 2000 },
    options: [{ type: String, trim: true, maxlength: 500 }],
    // mcq: index of the correct option as a string; truefalse: "true"/"false"; short: optional model answer
    correctAnswer: { type: String, default: '', maxlength: 2000 },
    explanation: { type: String, trim: true, maxlength: 2000, default: '' },
    subject: { type: String, required: true, trim: true, maxlength: 80 },
    topic: { type: String, required: true, trim: true, maxlength: 80 },
    difficulty: { type: String, enum: DIFFICULTIES, required: true },
    marks: { type: Number, required: true, min: 0.25, max: 100 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  },
  { timestamps: true }
);

questionSchema.pre('validate', function checkByType(next) {
  if (this.type === 'mcq') {
    if (this.options.length < 2 || this.options.length > 6) return next(new Error('MCQ needs between 2 and 6 options'));
    const idx = Number(this.correctAnswer);
    if (!Number.isInteger(idx) || idx < 0 || idx >= this.options.length) {
      return next(new Error('MCQ correct answer must be a valid option index'));
    }
  } else if (this.type === 'truefalse') {
    if (!['true', 'false'].includes(this.correctAnswer)) return next(new Error('True/False answer must be "true" or "false"'));
    this.options = [];
  } else {
    this.options = [];
  }
  next();
});

questionSchema.index({ createdBy: 1, subject: 1, topic: 1, difficulty: 1 });
questionSchema.index({ text: 'text', topic: 'text', subject: 'text' });

export default mongoose.model('Question', questionSchema);
