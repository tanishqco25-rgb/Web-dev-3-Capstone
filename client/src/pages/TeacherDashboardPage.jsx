import { Link } from 'react-router-dom';
import { CalendarClock, ClipboardCheck, FileText, HelpCircle, Plus, Users } from 'lucide-react';
import { ErrorBox, PageHeader, PageLoader, StatCard } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import useFetch from '../hooks/useFetch.js';
import { api } from '../services/api.js';
import { fmtNum, fmtPct } from '../utils/format.js';

export default function TeacherDashboardPage() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useFetch(async () => (await api.get('/analytics/overview')).data, []);
  if (loading && !data) return <PageLoader />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  const { summary, examWise } = data;

  return (
    <>
      <PageHeader
        title={`Welcome, ${user.name.split(' ')[0]}`}
        subtitle="Your teaching overview."
        actions={<><Link to="/teacher/questions/new" className="btn-secondary"><Plus className="h-4 w-4" /> Question</Link><Link to="/teacher/exams/new" className="btn-primary"><Plus className="h-4 w-4" /> Examination</Link></>}
      />
      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Questions" value={summary.questions} icon={HelpCircle} />
        <StatCard label="Examinations" value={summary.exams} icon={FileText} tone="sky" />
        <StatCard label="Published" value={summary.published} icon={CalendarClock} tone="emerald" />
        <StatCard label="Attempts" value={summary.attempts} icon={Users} tone="amber" />
        <Link to="/teacher/evaluations"><StatCard label="To evaluate" value={summary.pendingEvaluations} icon={ClipboardCheck} tone="rose" /></Link>
      </div>

      <h2 className="mb-3 text-lg font-semibold">Recent examinations</h2>
      {examWise.length === 0 ? (
        <div className="card p-8 text-center text-slate-500">You have not created any examinations yet. <Link className="text-indigo-600 underline" to="/teacher/exams/new">Create your first one</Link>.</div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Examination</th><th>Attempts</th><th>Pending</th><th>Average</th><th /></tr></thead>
            <tbody>
              {examWise.slice(0, 6).map((e) => (
                <tr key={e.examId}>
                  <td><p className="font-medium">{e.title}</p><p className="text-xs text-slate-500">{e.subject} | {fmtNum(e.totalMarks)} marks</p></td>
                  <td>{e.attempts}</td><td>{e.pending}</td><td>{e.evaluated ? fmtPct(e.averagePercentage) : '-'}</td>
                  <td className="text-right"><Link to={`/teacher/analytics/${e.examId}`} className="btn-secondary btn-sm">Analytics</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
