import { Link, useParams } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowLeft, Download, BarChart3 } from 'lucide-react';
import { EmptyState, ErrorBox, PageHeader, PageLoader, StatCard } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import useFetch from '../hooks/useFetch.js';
import { api, downloadFile, errMsg } from '../services/api.js';
import { fmtNum, fmtPct } from '../utils/format.js';
import { ClipboardCheck, Percent, Trophy, Users } from 'lucide-react';

const ChartBox = ({ title, children }) => (
  <div className="card p-5">
    <h3 className="mb-4 font-semibold">{title}</h3>
    <div className="h-72">{children}</div>
  </div>
);

function Overview({ base }) {
  const { data, loading, error, reload } = useFetch(async () => (await api.get('/analytics/overview')).data, []);
  if (loading && !data) return <PageLoader />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  const exams = data.examWise.filter((e) => e.attempts > 0);

  return (
    <>
      <PageHeader title="Analytics & reports" subtitle="Exam-wise performance across your examinations. Only fully evaluated attempts count towards averages." />
      {data.examWise.length === 0 && <EmptyState icon={BarChart3} title="No examinations yet" hint="Create and run an examination to see analytics." />}
      {exams.length > 0 && (
        <div className="mb-6">
          <ChartBox title="Average percentage by examination">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={exams.map((e) => ({ name: e.title.length > 18 ? `${e.title.slice(0, 18)}...` : e.title, average: e.averagePercentage }))}>
                <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" fontSize={12} /><YAxis domain={[0, 100]} fontSize={12} /><Tooltip />
                <Bar dataKey="average" name="Average %" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartBox>
        </div>
      )}
      {data.examWise.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Examination</th><th>Attempts</th><th>Evaluated</th><th>Avg %</th><th>Highest</th><th>Lowest</th><th /></tr></thead>
            <tbody>
              {data.examWise.map((e) => (
                <tr key={e.examId}>
                  <td><p className="font-medium">{e.title}</p><p className="text-xs text-slate-500">{e.subject} | {fmtNum(e.totalMarks)} marks</p></td>
                  <td>{e.attempts}</td><td>{e.evaluated}{e.pending > 0 && <span className="text-xs text-amber-600"> (+{e.pending} pending)</span>}</td>
                  <td>{e.evaluated ? fmtPct(e.averagePercentage) : '-'}</td><td>{e.evaluated ? fmtNum(e.highest) : '-'}</td><td>{e.evaluated ? fmtNum(e.lowest) : '-'}</td>
                  <td className="text-right"><Link to={`${base}/analytics/${e.examId}`} className="btn-secondary btn-sm">Details</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function ExamDetail({ base, examId }) {
  const toast = useToast();
  const { data, loading, error, reload } = useFetch(async () => (await api.get(`/analytics/exams/${examId}`)).data, [examId]);
  if (loading && !data) return <PageLoader />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  const { exam, summary, distribution, questionWise } = data;

  const download = async () => {
    try { await downloadFile(`/analytics/exams/${examId}/report.csv`); } catch (err) { toast.error(errMsg(err, 'Could not download the report')); }
  };

  return (
    <>
      <Link to={`${base}/analytics`} className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700"><ArrowLeft className="h-4 w-4" /> All analytics</Link>
      <PageHeader title={exam.title} subtitle={`${exam.subject} | ${fmtNum(exam.totalMarks)} marks | pass at ${exam.passingPercentage}%`} actions={<button className="btn-secondary" onClick={download}><Download className="h-4 w-4" /> Download report (CSV)</button>} />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Evaluated attempts" value={summary.evaluatedAttempts} icon={Users} hint={`${summary.pendingEvaluation} pending | ${summary.inProgress} in progress`} />
        <StatCard label="Average marks" value={fmtNum(summary.averageMarks)} icon={Percent} tone="sky" hint={fmtPct(summary.averagePercentage)} />
        <StatCard label="Highest / lowest" value={`${fmtNum(summary.highest)} / ${fmtNum(summary.lowest)}`} icon={Trophy} tone="amber" />
        <StatCard label="Pass rate" value={fmtPct(summary.passRate)} icon={ClipboardCheck} tone="emerald" />
      </div>
      {summary.evaluatedAttempts === 0 ? (
        <EmptyState icon={BarChart3} title="No evaluated attempts yet" hint="Charts appear once students have submitted and all their answers are graded." />
      ) : (
        <div className="mb-6 grid gap-6 lg:grid-cols-2">
          <ChartBox title="Score distribution (students per percentage band)">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={distribution}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="range" fontSize={11} /><YAxis allowDecimals={false} fontSize={12} /><Tooltip />
                <Bar dataKey="count" name="Students" fill="#4f46e5" radius={[6, 6, 0, 0]} /></BarChart>
            </ResponsiveContainer>
          </ChartBox>
          <ChartBox title="Question-wise accuracy (%)">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={questionWise.map((q) => ({ name: `Q${q.number}`, accuracy: q.accuracy }))}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" fontSize={12} /><YAxis domain={[0, 100]} fontSize={12} /><Tooltip />
                <Bar dataKey="accuracy" name="Accuracy %" fill="#10b981" radius={[6, 6, 0, 0]} /></BarChart>
            </ResponsiveContainer>
          </ChartBox>
        </div>
      )}
      <h2 className="mb-3 text-lg font-semibold">Question-wise analysis</h2>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>#</th><th>Question</th><th>Difficulty</th><th>Attempted</th><th>Correct</th><th>Accuracy</th><th>Avg marks</th></tr></thead>
          <tbody>
            {questionWise.map((q) => (
              <tr key={q.questionId}>
                <td>{q.number}</td><td className="max-w-md"><p className="line-clamp-2">{q.text}</p></td><td className="capitalize">{q.difficulty}</td>
                <td>{q.attempted}</td><td>{q.type === 'short' ? <span className="text-slate-400">manual</span> : q.correct}</td>
                <td>{q.type === 'short' ? '-' : fmtPct(q.accuracy)}</td><td>{fmtNum(q.avgMarks)} / {fmtNum(q.maxMarks)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default function AnalyticsPage() {
  const { examId } = useParams();
  const { user } = useAuth();
  const base = `/${user.role}`;
  return examId ? <ExamDetail base={base} examId={examId} /> : <Overview base={base} />;
}
