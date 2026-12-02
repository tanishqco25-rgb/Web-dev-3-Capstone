import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, X } from 'lucide-react';
import { Badge, ErrorBox, PageHeader, PageLoader, StatCard } from '../components/ui.jsx';
import useFetch from '../hooks/useFetch.js';
import { api } from '../services/api.js';
import { TYPE_LABEL, fmtNum, fmtPct } from '../utils/format.js';
import { Percent, Target, Trophy } from 'lucide-react';

const show = (q, value) => {
  if (value === '' || value === undefined) return <span className="italic text-slate-400">Not answered</span>;
  if (q.type === 'mcq') return `${String.fromCharCode(65 + Number(value))}. ${q.options[Number(value)] ?? ''}`;
  if (q.type === 'truefalse') return value === 'true' ? 'True' : 'False';
  return <span className="whitespace-pre-wrap">{value}</span>;
};

export default function ResultDetailPage() {
  const { attemptId } = useParams();
  const { data, loading, error, reload } = useFetch(async () => (await api.get(`/student/results/${attemptId}`)).data.data, [attemptId]);

  if (loading && !data) return <PageLoader />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;

  return (
    <>
      <Link to="/student/results" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700"><ArrowLeft className="h-4 w-4" /> All results</Link>
      <PageHeader title={data.title} subtitle={`${data.subject} | attempt #${data.attemptNumber}`} />
      {!data.resultVisible ? (
        <div className="card p-8 text-center text-slate-600">Your result is not available yet. {data.resultNote}</div>
      ) : (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-3">
            <StatCard label="Marks" value={`${fmtNum(data.obtainedMarks)} / ${fmtNum(data.totalMarks)}`} icon={Target} />
            <StatCard label="Percentage" value={fmtPct(data.percentage)} icon={Percent} tone="sky" />
            <StatCard label="Result" value={data.passed ? 'Pass' : 'Fail'} icon={Trophy} tone={data.passed ? 'emerald' : 'rose'} hint={`Passing: ${data.passingPercentage}%`} />
          </div>
          <div className="space-y-3">
            {data.questions.map((q) => {
              const hasCorrect = q.correctAnswer !== undefined;
              const full = q.marksAwarded >= q.maxMarks;
              return (
                <div key={q.number} className="card p-5">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm text-slate-500"><span className="font-semibold">Q{q.number}</span><Badge tone="indigo">{TYPE_LABEL[q.type]}</Badge></div>
                    <Badge tone={full ? 'green' : q.marksAwarded > 0 ? 'amber' : 'red'}>{fmtNum(q.marksAwarded)} / {fmtNum(q.maxMarks)}</Badge>
                  </div>
                  <p className="mb-3 whitespace-pre-wrap">{q.text}</p>
                  <div className="space-y-2 text-sm">
                    <p className="flex items-start gap-2">
                      {q.type !== 'short' && (q.isCorrect ? <Check className="mt-0.5 h-4 w-4 text-emerald-600" /> : <X className="mt-0.5 h-4 w-4 text-red-600" />)}
                      <span><span className="text-slate-500">Your answer: </span>{show(q, q.response)}</span>
                    </p>
                    {hasCorrect && q.correctAnswer !== '' && q.type !== 'short' && <p className="text-emerald-700"><span className="text-slate-500">Correct answer: </span>{show(q, q.correctAnswer)}</p>}
                    {hasCorrect && q.type === 'short' && q.correctAnswer && <p className="rounded-lg bg-slate-50 p-3 text-slate-700"><span className="font-medium">Model answer: </span>{q.correctAnswer}</p>}
                    {hasCorrect && q.explanation && <p className="text-slate-600"><span className="font-medium">Explanation: </span>{q.explanation}</p>}
                    {q.feedback && <p className="rounded-lg bg-indigo-50 p-3 text-indigo-900"><span className="font-medium">Teacher feedback: </span>{q.feedback}</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
