import { Link } from 'react-router-dom';
import { Activity, CalendarClock, ClipboardList, GraduationCap, School, Users } from 'lucide-react';
import { ErrorBox, PageHeader, PageLoader, StatCard, StatusBadge } from '../components/ui.jsx';
import useFetch from '../hooks/useFetch.js';
import { api } from '../services/api.js';
import { fmtDate } from '../utils/format.js';

export default function AdminDashboardPage() {
  const { data, loading, error, reload } = useFetch(async () => (await api.get('/admin/stats')).data, []);
  if (loading && !data) return <PageLoader />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  const { stats, recentAttempts } = data;

  return (
    <>
      <PageHeader title="Admin dashboard" subtitle="Platform-wide overview." actions={<Link to="/admin/users" className="btn-primary">Manage users</Link>} />
      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="Total students" value={stats.students} icon={GraduationCap} />
        <StatCard label="Total teachers" value={stats.teachers} icon={Users} tone="sky" />
        <StatCard label="Total examinations" value={stats.exams} icon={CalendarClock} tone="emerald" hint={`${stats.publishedExams} published`} />
        <StatCard label="Total attempts" value={stats.attempts} icon={ClipboardList} tone="amber" />
        <StatCard label="In progress now" value={stats.inProgress} icon={Activity} tone="rose" />
        <StatCard label="Classes" value={stats.classes} icon={School} tone="indigo" />
      </div>

      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold">Recent attempts</h2>
        <Link to="/admin/attempts" className="text-sm text-indigo-600 hover:underline">View all</Link>
      </div>
      {recentAttempts.length === 0 ? (
        <div className="card p-8 text-center text-slate-500">No attempts yet.</div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Student</th><th>Examination</th><th>Started</th><th>Status</th></tr></thead>
            <tbody>{recentAttempts.map((a) => (
              <tr key={a._id}><td className="font-medium">{a.student?.name}</td><td>{a.exam?.title}</td><td className="text-slate-600">{fmtDate(a.startedAt)}</td><td><StatusBadge status={a.status} /></td></tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </>
  );
}
