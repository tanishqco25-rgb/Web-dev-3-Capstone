import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BarChart3, CheckCircle2, Clock, Percent, Trophy } from 'lucide-react';
import { EmptyState, ErrorBox, PageHeader, PageLoader, StatCard } from '../components/ui.jsx';
import useFetch from '../hooks/useFetch.js';
import { api } from '../services/api.js';
import { fmtDay, fmtNum, fmtPct } from '../utils/format.js';

export default function StudentAnalyticsPage() {
  const { data, loading, error, reload } = useFetch(async () => (await api.get('/student/analytics')).data, []);
  if (loading && !data) return <PageLoader />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  const { summary, examWise, subjectWise } = data;

  return (
    <>
      <PageHeader title="My performance" subtitle="Based on examinations whose results have been released to you." />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Exams with results" value={summary.examsCompleted} icon={CheckCircle2} tone="emerald" />
        <StatCard label="Average score" value={fmtPct(summary.averagePercentage)} icon={Percent} tone="sky" />
        <StatCard label="Best score" value={fmtPct(summary.best)} icon={Trophy} tone="amber" hint={summary.examsCompleted ? `Lowest ${fmtPct(summary.lowest)}` : undefined} />
        <StatCard label="Awaiting results" value={summary.awaitingResults} icon={Clock} tone="rose" />
      </div>
      {examWise.length === 0 ? (
        <EmptyState icon={BarChart3} title="No released results yet" hint="Charts will appear once your teacher releases results." />
      ) : (
        <>
          <div className="mb-6 grid gap-6 lg:grid-cols-2">
            <div className="card p-5">
              <h3 className="mb-4 font-semibold">Exam-wise performance (%)</h3>
              <div className="h-72"><ResponsiveContainer width="100%" height="100%">
                <LineChart data={examWise.map((e) => ({ name: e.title.length > 14 ? `${e.title.slice(0, 14)}...` : e.title, percentage: e.percentage }))}>
                  <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" fontSize={12} /><YAxis domain={[0, 100]} fontSize={12} /><Tooltip />
                  <Line type="monotone" dataKey="percentage" name="Score %" stroke="#4f46e5" strokeWidth={2} dot />
                </LineChart></ResponsiveContainer></div>
            </div>
            <div className="card p-5">
              <h3 className="mb-4 font-semibold">Subject-wise performance (%)</h3>
              <div className="h-72"><ResponsiveContainer width="100%" height="100%">
                <BarChart data={subjectWise}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="subject" fontSize={12} /><YAxis domain={[0, 100]} fontSize={12} /><Tooltip /><Legend />
                  <Bar dataKey="percentage" name="Score %" fill="#10b981" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div>
            </div>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Subject</th><th>Questions</th><th>Correct</th><th>Marks</th><th>Score</th></tr></thead>
              <tbody>{subjectWise.map((s) => (
                <tr key={s.subject}><td className="font-medium">{s.subject}</td><td>{s.questions}</td><td>{s.correct}</td><td>{fmtNum(s.obtained)} / {fmtNum(s.total)}</td><td>{fmtPct(s.percentage)}</td></tr>
              ))}</tbody>
            </table>
          </div>
          <h2 className="mb-3 mt-8 text-lg font-semibold">Exam history</h2>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Examination</th><th>Date</th><th>Marks</th><th>Score</th></tr></thead>
              <tbody>{[...examWise].reverse().map((e) => (
                <tr key={e.attemptId}><td className="font-medium">{e.title}<span className="block text-xs font-normal text-slate-500">{e.subject}</span></td><td>{fmtDay(e.submittedAt)}</td><td>{fmtNum(e.obtained)} / {fmtNum(e.total)}</td><td>{fmtPct(e.percentage)}</td></tr>
              ))}</tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
