import mongoose from 'mongoose';
import { ATTEMPT_STATUS } from '../utils/constants.js';

const examAttemptSchema = new mongoose.Schema(
  {
    exam: { type: mongoose.Schema.Types.ObjectId, ref: 'Exam', required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    attemptNumber: { type: Number, required: true, min: 1 },
    status: { type: String, enum: Object.values(ATTEMPT_STATUS), default: ATTEMPT_STATUS.IN_PROGRESS, index: true },
    startedAt: { type: Date, required: true },
    deadline: { type: Date, required: true, index: true }, // set by the server, never by the client
    submittedAt: Date,
    submissionType: { type: String, enum: ['manual', 'auto'] },
    totalMarks: { type: Number, default: 0 },
    obtainedMarks: { type: Number, default: 0 },
    percentage: { type: Number, default: 0 },
    evaluationStatus: { type: String, enum: ['not_started', 'pending', 'completed'], default: 'not_started' },
  },
  { timestamps: true }
);

// Prevents duplicate attempts (and race conditions) for single-attempt exams
examAttemptSchema.index({ exam: 1, student: 1, attemptNumber: 1 }, { unique: true });
examAttemptSchema.index({ student: 1, status: 1 });

export default mongoose.model('ExamAttempt', examAttemptSchema);
