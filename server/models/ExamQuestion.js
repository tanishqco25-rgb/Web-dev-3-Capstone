import mongoose from 'mongoose';

const examQuestionSchema = new mongoose.Schema(
  {
    exam: { type: mongoose.Schema.Types.ObjectId, ref: 'Exam', required: true },
    question: { type: mongoose.Schema.Types.ObjectId, ref: 'Question', required: true },
    marks: { type: Number, required: true, min: 0.25, max: 100 },
    order: { type: Number, required: true, min: 0 },
  },
  { timestamps: true }
);

examQuestionSchema.index({ exam: 1, question: 1 }, { unique: true });
examQuestionSchema.index({ exam: 1, order: 1 });
examQuestionSchema.index({ question: 1 });

export default mongoose.model('ExamQuestion', examQuestionSchema);
