import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity } from 'lucide-react';
import { Badge, EmptyState, ErrorBox, PageHeader, PageLoader, Pagination, StatusBadge } from '../components/ui.jsx';
import useFetch from '../hooks/useFetch.js';
import { api } from '../services/api.js';
import { fmtDate, fmtNum, fmtPct } from '../utils/format.js';

export default function AdminAttemptsPage() {
  const [status, setStatus] = useState('');
  const [exam, setExam] = useState('');
  const [page, setPage] = useState(1);
  const exams = useFetch(async () => (await api.get('/exams')).data.data, []);
  const { data, loading, error, reload } = useFetch(async () => {
    const params = { page, limit: 20 };
    if (status) params.status = status;
    if (exam) params.exam = exam;
    return (await api.get('/admin/attempts', { params })).data;
  }, [status, exam, page]);

  return (
    <>
      <PageHeader title="Examination attempts" subtitle="Monitor who is taking, has submitted and has been evaluated across all examinations." />
      <div className="card mb-4 grid gap-3 p-4 sm:grid-cols-2">
        <select className="input" value={exam} onChange={(e) => { setExam(e.target.value); setPage(1); }} aria-label="Examination"><option value="">All examinations</option>{(exams.data || []).map((e) => <option key={e._id} value={e._id}>{e.title}</option>)}</select>
        <select className="input" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Status"><option value="">Any status</option><option value="in_progress">In progress</option><option value="submitted">Awaiting evaluation</option><option value="evaluated">Evaluated</option></select>
      </div>
      {error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <PageLoader />}
      {data && data.data.length === 0 && <EmptyState icon={Activity} title="No attempts found" />}
      {data && data.data.length > 0 && (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Student</th><th>Examination</th><th>Started</th><th>Status</th><th>Score</th><th /></tr></thead>
              <tbody>{data.data.map((a) => (
                <tr key={a._id}>
                  <td><p className="font-medium">{a.student?.name}</p><p className="text-xs text-slate-500">{a.student?.email}</p></td>
                  <td>{a.exam?.title}</td>
                  <td className="whitespace-nowrap text-slate-600">{fmtDate(a.startedAt)}</td>
                  <td><StatusBadge status={a.status} />{a.submissionType === 'auto' && <> <Badge tone="amber">Auto</Badge></>}</td>
                  <td>{a.status === 'in_progress' ? '-' : `${fmtNum(a.obtainedMarks)} / ${fmtNum(a.totalMarks)} (${fmtPct(a.percentage)})`}</td>
                  <td className="text-right">{a.status !== 'in_progress' && <Link to={`/admin/evaluations/${a._id}`} className="btn-secondary btn-sm">Review</Link>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <Pagination page={data.page} pages={data.pages} onChange={setPage} />
        </>
      )}
    </>
  );
}
