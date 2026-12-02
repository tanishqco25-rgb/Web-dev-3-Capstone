import { useState } from 'react';
import { ScrollText } from 'lucide-react';
import { Badge, EmptyState, ErrorBox, PageHeader, PageLoader, Pagination } from '../components/ui.jsx';
import useFetch from '../hooks/useFetch.js';
import { api } from '../services/api.js';
import { fmtDate } from '../utils/format.js';

const ACTIONS = [
  'USER_REGISTERED', 'USER_LOGIN', 'USER_LOGOUT', 'USER_CREATED', 'ROLE_CHANGED', 'USER_STATUS_CHANGED',
  'EXAM_CREATED', 'EXAM_UPDATED', 'EXAM_DELETED', 'EXAM_PUBLISHED', 'EXAM_UNPUBLISHED', 'EXAM_STARTED',
  'EXAM_SUBMITTED', 'EXAM_AUTO_SUBMITTED', 'MANUAL_EVALUATION', 'RESULTS_RELEASED',
];
const tone = (a) => (a.includes('AUTO') ? 'amber' : a.includes('DELETED') ? 'red' : a.startsWith('EXAM') ? 'indigo' : a.includes('ROLE') || a.includes('STATUS') ? 'red' : 'gray');

const summarize = (d) => (d ? Object.entries(d).map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(' | ') : '');

export default function AuditLogsPage() {
  const [action, setAction] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useFetch(async () => {
    const params = { page, limit: 25 };
    if (action) params.action = action;
    if (from) params.from = new Date(from).toISOString();
    if (to) params.to = new Date(`${to}T23:59:59`).toISOString();
    return (await api.get('/admin/audit-logs', { params })).data;
  }, [action, from, to, page]);

  return (
    <>
      <PageHeader title="Audit logs" subtitle="A record of logins, examination activity, evaluations and role changes." />
      <div className="card mb-4 grid gap-3 p-4 sm:grid-cols-3">
        <select className="input" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }} aria-label="Action"><option value="">All actions</option>{ACTIONS.map((a) => <option key={a}>{a}</option>)}</select>
        <input className="input" type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} aria-label="From date" />
        <input className="input" type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} aria-label="To date" />
      </div>
      {error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <PageLoader />}
      {data && data.data.length === 0 && <EmptyState icon={ScrollText} title="No log entries" hint="Nothing matches these filters." />}
      {data && data.data.length > 0 && (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Time</th><th>User</th><th>Action</th><th>Details</th></tr></thead>
              <tbody>{data.data.map((l) => (
                <tr key={l._id}>
                  <td className="whitespace-nowrap text-slate-600">{fmtDate(l.createdAt)}</td>
                  <td>{l.actorName ? <><p className="font-medium">{l.actorName}</p><p className="text-xs capitalize text-slate-500">{l.actorRole}</p></> : <span className="text-slate-400">System</span>}</td>
                  <td><Badge tone={tone(l.action)}>{l.action}</Badge></td>
                  <td className="max-w-md truncate text-xs text-slate-500" title={summarize(l.details)}>{summarize(l.details)}</td>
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
