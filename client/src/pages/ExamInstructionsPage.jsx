import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Play } from 'lucide-react';
import { ErrorBox, PageHeader, PageLoader, Spinner, StatusBadge } from '../components/ui.jsx';
import { useToast } from '../context/ToastContext.jsx';
import useFetch from '../hooks/useFetch.js';
import { api, errMsg } from '../services/api.js';
import { fmtDate, fmtNum } from '../utils/format.js';

export default function ExamInstructionsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const { data: exam, loading, error, reload } = useFetch(async () => (await api.get(`/student/exams/${id}`)).data.data, [id]);

  const start = async () => {
    setBusy(true);
    try {
      const res = await api.post(`/student/exams/${id}/start`);
      navigate(`/student/attempt/${res.data.attempt.id}`, { replace: true });
    } catch (err) {
      toast.error(errMsg(err));
      reload();
      setBusy(false);
    }
  };

  if (loading && !exam) return <PageLoader />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;

  const resuming = Boolean(exam.inProgressAttemptId);
  return (
    <>
      <Link to="/student" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700"><ArrowLeft className="h-4 w-4" /> My exams</Link>
      <PageHeader title={exam.title} subtitle={`${exam.subject} | Instructions`} actions={<StatusBadge status={exam.phase} />} />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card p-6 lg:col-span-2">
          {exam.description && <p className="mb-4 text-slate-600">{exam.description}</p>}
          <h2 className="mb-2 font-semibold">Instructions</h2>
          <p className="whitespace-pre-wrap text-sm text-slate-700">{exam.instructions || 'No special instructions were provided for this examination.'}</p>

          <h2 className="mb-2 mt-6 font-semibold">Important rules</h2>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-700">
            <li>The timer starts the moment you click <strong>Start</strong> and is controlled by the server. Refreshing or closing the page does not pause it.</li>
            <li>Your answers are saved automatically as you work. You can use <strong>Mark for review</strong> and the question palette to navigate.</li>
            <li>When time runs out your examination is submitted automatically with the answers saved so far.</li>
            <li>You cannot change answers after submitting.</li>
            {exam.negativeMarking?.enabled && <li className="text-red-700">Negative marking applies: {exam.negativeMarking.penaltyPercent}% of a question&apos;s marks is deducted for each wrong MCQ or True/False answer. Unanswered questions are not penalised.</li>}
          </ul>
        </div>

        <aside className="card h-fit space-y-4 p-6">
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-slate-500">Questions</dt><dd className="font-medium">{exam.questionCount}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Total marks</dt><dd className="font-medium">{fmtNum(exam.totalMarks)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Duration</dt><dd className="font-medium">{exam.duration} minutes</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Opens</dt><dd className="font-medium">{fmtDate(exam.startDate)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Closes</dt><dd className="font-medium">{fmtDate(exam.endDate)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Attempts used</dt><dd className="font-medium">{exam.attemptsUsed} / {exam.maxAttempts}</dd></div>
          </dl>

          {exam.phase === 'upcoming' && <p className="flex gap-2 rounded-lg bg-sky-50 p-3 text-sm text-sky-800"><AlertTriangle className="h-4 w-4 shrink-0" /> This examination opens on {fmtDate(exam.startDate)}.</p>}
          {exam.phase === 'ended' && !resuming && <p className="flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800"><AlertTriangle className="h-4 w-4 shrink-0" /> This examination has ended.</p>}
          {exam.phase === 'live' && !exam.canStart && <p className="flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800"><AlertTriangle className="h-4 w-4 shrink-0" /> You have used all your attempts.</p>}

          {exam.canStart && (
            <>
              {!resuming && (
                <label className="flex items-start gap-2 text-sm">
                  <input type="checkbox" className="mt-0.5 h-4 w-4 accent-indigo-600" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                  I have read the instructions and I am ready to begin.
                </label>
              )}
              <button className="btn-primary w-full py-3" disabled={busy || (!resuming && !agree)} onClick={start}>
                {busy ? <Spinner className="h-4 w-4 text-white" /> : <Play className="h-4 w-4" />} {resuming ? 'Resume examination' : 'Start examination'}
              </button>
            </>
          )}
        </aside>
      </div>
    </>
  );
}
