import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, X } from 'lucide-react';
import { Badge, ErrorBox, PageHeader, PageLoader, Spinner, StatusBadge } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import useFetch from '../hooks/useFetch.js';
import { api, errMsg } from '../services/api.js';
import { TYPE_LABEL, fmtNum, fmtPct } from '../utils/format.js';

const show = (q, value) => {
  if (value === '' || value === undefined || value === null) return <span className="italic text-slate-400">Not answered</span>;
  if (q.type === 'mcq') return `${String.fromCharCode(65 + Number(value))}. ${q.options[Number(value)] ?? ''}`;
  if (q.type === 'truefalse') return value === 'true' ? 'True' : 'False';
  return <span className="whitespace-pre-wrap">{value}</span>;
};

function ShortAnswerGrader({ item, onGraded }) {
  const toast = useToast();
  const [marks, setMarks] = useState(item.marksAwarded ?? '');
  const [feedback, setFeedback] = useState(item.feedback || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    const value = Number(marks);
    if (marks === '' || Number.isNaN(value) || value < 0 || value > item.maxMarks) {
      setError(`Enter marks between 0 and ${item.maxMarks}`);
      return;
    }
    setError('');
    setBusy(true);
    try {
      const res = await api.put(`/evaluations/answers/${item.answerId}`, { marksAwarded: value, feedback });
      toast.success('Marks saved');
      onGraded(item.answerId, value, feedback, res.data.attempt);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 rounded-lg bg-slate-50 p-4">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="label">Marks (max {fmtNum(item.maxMarks)})</label>
          <input className={`input w-28 ${error ? 'input-error' : ''}`} type="number" min="0" max={item.maxMarks} step="0.25" value={marks} onChange={(e) => setMarks(e.target.value)} />
        </div>
        <div className="min-w-[14rem] flex-1">
          <label className="label">Feedback (optional)</label>
          <input className="input" value={feedback} maxLength={1000} onChange={(e) => setFeedback(e.target.value)} />
        </div>
        <button className="btn-primary" onClick={save} disabled={busy}>{busy && <Spinner className="h-4 w-4 text-white" />} {item.marksAwarded === null ? 'Save marks' : 'Update marks'}</button>
      </div>
      {error && <p className="mt-2 text-xs text-red-600" role="alert">{error}</p>}
    </div>
  );
}

export default function EvaluationAttemptPage() {
  const { attemptId } = useParams();
  const { user } = useAuth();
  const base = `/${user.role}`;
  const { data, loading, error, reload, setData } = useFetch(async () => (await api.get(`/evaluations/attempts/${attemptId}`)).data, [attemptId]);

  if (loading && !data) return <PageLoader />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;

  const onGraded = (answerId, marks, feedback, attempt) => setData((d) => ({
    ...d,
    attempt: { ...d.attempt, ...attempt, status: attempt.status },
    answers: d.answers.map((a) => (a.answerId === answerId ? { ...a, marksAwarded: marks, feedback, isCorrect: marks >= a.maxMarks } : a)),
  }));

  const { attempt, exam, answers } = data;
  const pending = answers.filter((a) => a.needsManualGrading && a.marksAwarded === null).length;

  return (
    <>
      <Link to={`${base}/evaluations`} className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700"><ArrowLeft className="h-4 w-4" /> Evaluation</Link>
      <PageHeader
        title={`${attempt.student?.name} | ${exam.title}`}
        subtitle={attempt.student?.rollNumber || attempt.student?.email}
        actions={<><StatusBadge status={attempt.status} /><Badge tone="indigo">{fmtNum(attempt.obtainedMarks)} / {fmtNum(exam.totalMarks)} ({fmtPct(attempt.percentage)})</Badge></>}
      />
      {pending > 0
        ? <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{pending} answer{pending === 1 ? '' : 's'} still need grading. The student&apos;s result is calculated once all are graded.</p>
        : <p className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">Evaluation complete. You can still adjust marks below.</p>}

      <div className="space-y-3">
        {answers.map((a) => (
          <div key={a.number} className="card p-5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm text-slate-500"><span className="font-semibold">Q{a.number}</span><Badge tone="indigo">{TYPE_LABEL[a.question.type]}</Badge></div>
              {a.marksAwarded !== null && <Badge tone={a.marksAwarded >= a.maxMarks ? 'green' : a.marksAwarded > 0 ? 'amber' : 'red'}>{fmtNum(a.marksAwarded)} / {fmtNum(a.maxMarks)}</Badge>}
              {a.marksAwarded === null && <Badge tone="amber">Needs grading | {fmtNum(a.maxMarks)} marks</Badge>}
            </div>
            <p className="mb-3 whitespace-pre-wrap">{a.question.text}</p>
            <div className="space-y-2 text-sm">
              <p className="flex items-start gap-2">
                {a.question.type !== 'short' && (a.isCorrect ? <Check className="mt-0.5 h-4 w-4 text-emerald-600" /> : <X className="mt-0.5 h-4 w-4 text-red-600" />)}
                <span><span className="text-slate-500">Student answer: </span>{show(a.question, a.response)}</span>
              </p>
              {a.question.type !== 'short'
                ? <p className="text-emerald-700"><span className="text-slate-500">Correct answer: </span>{show(a.question, a.question.correctAnswer)}</p>
                : a.question.correctAnswer && <p className="rounded-lg bg-slate-50 p-3 text-slate-700"><span className="font-medium">Model answer: </span>{a.question.correctAnswer}</p>}
            </div>
            {a.needsManualGrading && <ShortAnswerGrader item={a} onGraded={onGraded} />}
          </div>
        ))}
      </div>
    </>
  );
}
