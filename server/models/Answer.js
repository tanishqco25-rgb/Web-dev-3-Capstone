import mongoose from 'mongoose';
import { QUESTION_TYPES } from '../utils/constants.js';

const answerSchema = new mongoose.Schema(
  {
    attempt: { type: mongoose.Schema.Types.ObjectId, ref: 'ExamAttempt', required: true },
    exam: { type: mongoose.Schema.Types.ObjectId, ref: 'Exam', required: true, index: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    question: { type: mongoose.Schema.Types.ObjectId, ref: 'Question', required: true },
    response: { type: String, default: '', maxlength: 5000 }, // mcq: option index, truefalse: "true"/"false", short: free text
    markedForReview: { type: Boolean, default: false },
    // Filled in when the attempt is finalized
    type: { type: String, enum: QUESTION_TYPES },
    subject: String,
    topic: String,
    maxMarks: { type: Number, default: 0 },
    answered: { type: Boolean, default: false },
    isCorrect: { type: Boolean, default: null },
    marksAwarded: { type: Number, default: null },
    needsManualGrading: { type: Boolean, default: false },
    feedback: { type: String, maxlength: 1000, default: '' },
    gradedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    gradedAt: Date,
  },
  { timestamps: true }
);

answerSchema.index({ attempt: 1, question: 1 }, { unique: true });
answerSchema.index({ exam: 1, question: 1 });
answerSchema.index({ needsManualGrading: 1, marksAwarded: 1 });

export default mongoose.model('Answer', answerSchema);
