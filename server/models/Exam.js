import mongoose from 'mongoose';
import { RESULT_RELEASE } from '../utils/constants.js';

const examSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 150 },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    instructions: { type: String, trim: true, maxlength: 5000, default: '' },
    subject: { type: String, required: true, trim: true, maxlength: 80, index: true },
    duration: { type: Number, required: true, min: 1, max: 600 }, // minutes
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    totalMarks: { type: Number, default: 0, min: 0 },
    passingPercentage: { type: Number, default: 40, min: 0, max: 100 },
    negativeMarking: {
      enabled: { type: Boolean, default: false },
      penaltyPercent: { type: Number, default: 25, min: 0, max: 100 }, // % of question marks deducted per wrong answer
    },
    maxAttempts: { type: Number, default: 1, min: 1, max: 10 },
    resultRelease: { type: String, enum: RESULT_RELEASE, default: 'after_end' },
    resultsReleased: { type: Boolean, default: false }, // used when resultRelease === 'manual'
    showCorrectAnswers: { type: Boolean, default: true },
    isPublished: { type: Boolean, default: false, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  },
  { timestamps: true }
);

examSchema.index({ startDate: 1, endDate: 1 });

export default mongoose.model('Exam', examSchema);
