import mongoose from 'mongoose';

const examAssignmentSchema = new mongoose.Schema(
  {
    exam: { type: mongoose.Schema.Types.ObjectId, ref: 'Exam', required: true },
    class: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true },
    assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

examAssignmentSchema.index({ exam: 1, class: 1 }, { unique: true });
examAssignmentSchema.index({ class: 1 });

export default mongoose.model('ExamAssignment', examAssignmentSchema);
