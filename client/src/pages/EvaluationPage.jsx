import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardCheck } from 'lucide-react';
import { EmptyState, ErrorBox, PageHeader, PageLoader, StatusBadge } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import useFetch from '../hooks/useFetch.js';
import { api } from '../services/api.js';
import { fmtDate, fmtNum, fmtPct } from '../utils/format.js';

export default function EvaluationPage() {
  const { user } = useAuth();
  const base = `/${user.role}`;
  const [examId, setExamId] = useState('');
  const pending = useFetch(async () => (await api.get('/evaluations/pending')).data.data, []);
  const exams = useFetch(async () => (await api.get('/exams')).data.data, []);
  const attempts = useFetch(async () => (examId ? (await api.get(`/exams/${examId}/attempts`)).data.data : []), [examId]);

  return (
    <>
      <PageHeader title="Evaluation" subtitle="Grade short-answer questions. Objective questions are scored automatically." />

      <h2 className="mb-3 text-lg font-semibold">Waiting for your review</h2>
      {pending.loading && !pending.data && <PageLoader />}
      {pending.error && <ErrorBox message={pending.error} onRetry={pending.reload} />}
      {pending.data && pending.data.length === 0 && <EmptyState icon={ClipboardCheck} title="Nothing to grade" hint="Submitted attempts with short-answer questions will appear here." />}
      {pending.data && pending.data.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Student</th><th>Examination</th><th>Submitted</th><th>Answers to grade</th><th /></tr></thead>
            <tbody>
              {pending.data.map((p) => (
                <tr key={p.attemptId}>
                  <td><p className="font-medium">{p.student?.name}</p><p className="text-xs text-slate-500">{p.student?.rollNumber || p.student?.email}</p></td>
                  <td>{p.examTitle}</td>
                  <td className="whitespace-nowrap text-slate-600">{fmtDate(p.submittedAt)}</td>
                  <td>{p.pendingAnswers}</td>
                  <td className="text-right"><Link to={`${base}/evaluations/${p.attemptId}`} className="btn-primary btn-sm">Grade</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2 className="mb-3 mt-10 text-lg font-semibold">Browse attempts by examination</h2>
      <select className="input mb-4 max-w-md" value={examId} onChange={(e) => setExamId(e.target.value)} aria-label="Examination">
        <option value="">Select an examination</option>
        {(exams.data || []).map((e) => <option key={e._id} value={e._id}>{e.title}</option>)}
      </select>
      {examId && attempts.loading && <PageLoader />}
      {examId && attempts.data && attempts.data.length === 0 && <EmptyState title="No attempts yet" />}
      {examId && attempts.data && attempts.data.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Student</th><th>Status</th><th>Score</th><th>Submitted</th><th /></tr></thead>
            <tbody>
              {attempts.data.map((a) => (
                <tr key={a._id}>
                  <td><p className="font-medium">{a.student?.name}</p><p className="text-xs text-slate-500">{a.student?.email}</p></td>
                  <td><StatusBadge status={a.status} /></td>
                  <td>{a.status === 'in_progress' ? '-' : `${fmtNum(a.obtainedMarks)} / ${fmtNum(a.totalMarks)} (${fmtPct(a.percentage)})`}</td>
                  <td className="text-slate-600">{a.submittedAt ? fmtDate(a.submittedAt) : '-'}</td>
                  <td className="text-right">{a.status !== 'in_progress' && <Link to={`${base}/evaluations/${a._id}`} className="btn-secondary btn-sm">Review</Link>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
