import { Link } from 'react-router-dom';
import { Download, Trophy } from 'lucide-react';
import { Badge, EmptyState, ErrorBox, PageHeader, PageLoader, StatusBadge } from '../components/ui.jsx';
import { useToast } from '../context/ToastContext.jsx';
import useFetch from '../hooks/useFetch.js';
import { api, downloadFile, errMsg } from '../services/api.js';
import { fmtDate, fmtNum, fmtPct } from '../utils/format.js';

export default function ResultsPage() {
  const toast = useToast();
  const { data, loading, error, reload } = useFetch(async () => (await api.get('/student/results')).data.data, []);

  const download = async () => {
    try { await downloadFile('/student/report.csv', 'my-results.csv'); } catch (err) { toast.error(errMsg(err, 'Could not download your report')); }
  };

  return (
    <>
      <PageHeader
        title="My results"
        subtitle="Your examination history. Results appear once evaluation is complete and your teacher's release setting allows it."
        actions={<button className="btn-secondary" onClick={download}><Download className="h-4 w-4" /> Download report</button>}
      />
      {loading && !data && <PageLoader />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {data && data.length === 0 && <EmptyState icon={Trophy} title="No submitted examinations yet" hint="Once you submit an examination it will be listed here." />}
      {data && data.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Examination</th><th>Submitted</th><th>Status</th><th>Score</th><th>Result</th><th /></tr></thead>
            <tbody>
              {data.map((r) => (
                <tr key={r.attemptId}>
                  <td><p className="font-medium">{r.title}</p><p className="text-xs text-slate-500">{r.subject} | attempt #{r.attemptNumber}{r.submissionType === 'auto' ? ' | auto-submitted' : ''}</p></td>
                  <td className="whitespace-nowrap text-slate-600">{fmtDate(r.submittedAt)}</td>
                  <td><StatusBadge status={r.status} /></td>
                  {r.resultVisible ? (
                    <>
                      <td>{fmtNum(r.obtainedMarks)} / {fmtNum(r.totalMarks)} <span className="text-slate-400">({fmtPct(r.percentage)})</span></td>
                      <td><Badge tone={r.passed ? 'green' : 'red'}>{r.passed ? 'Pass' : 'Fail'}</Badge></td>
                      <td className="text-right"><Link to={`/student/results/${r.attemptId}`} className="btn-secondary btn-sm">View details</Link></td>
                    </>
                  ) : (
                    <td colSpan={3} className="text-sm text-slate-500">{r.resultNote}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
