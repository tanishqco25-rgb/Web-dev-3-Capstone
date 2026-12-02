import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, CalendarClock, Download, Eye, EyeOff, Pencil, Plus, Send, Trash2, Unlock } from 'lucide-react';
import { ConfirmDialog, EmptyState, ErrorBox, PageHeader, PageLoader, StatusBadge } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import useFetch from '../hooks/useFetch.js';
import { api, downloadFile, errMsg } from '../services/api.js';
import { fmtDate, fmtNum } from '../utils/format.js';

const RELEASE_LABEL = { immediate: 'Immediately', after_end: 'After exam ends', manual: 'Manual release' };

export default function ExamSchedulePage() {
  const { user } = useAuth();
  const base = `/${user.role}`;
  const toast = useToast();
  const [dialog, setDialog] = useState(null); // { type, exam }
  const [busy, setBusy] = useState(false);
  const { data, loading, error, reload } = useFetch(async () => (await api.get('/exams')).data.data, []);

  const run = async () => {
    const { type, exam } = dialog;
    setBusy(true);
    try {
      if (type === 'delete') await api.delete(`/exams/${exam._id}`);
      if (type === 'publish') await api.patch(`/exams/${exam._id}/publish`, { publish: true });
      if (type === 'unpublish') await api.patch(`/exams/${exam._id}/publish`, { publish: false });
      if (type === 'release') await api.patch(`/exams/${exam._id}/release-results`, { publish: !exam.resultsReleased });
      toast.success({ delete: 'Examination deleted', publish: 'Examination published', unpublish: 'Examination unpublished', release: exam.resultsReleased ? 'Results hidden again' : 'Results released to students' }[type]);
      setDialog(null);
      reload();
    } catch (err) {
      toast.error(errMsg(err));
      setDialog(null);
    } finally {
      setBusy(false);
    }
  };

  const download = async (exam) => {
    try { await downloadFile(`/analytics/exams/${exam._id}/report.csv`); } catch (err) { toast.error(errMsg(err, 'Could not download the report')); }
  };

  const messages = {
    delete: 'This permanently deletes the examination. Examinations with attempts cannot be deleted.',
    publish: 'Students in the assigned classes will see this examination according to its schedule.',
    unpublish: 'Students will no longer see this examination. Not possible while someone is taking it.',
    release: dialog?.exam?.resultsReleased ? 'Students will no longer see their results.' : 'Students whose attempts are fully evaluated will be able to see their results.',
  };

  return (
    <>
      <PageHeader
        title="Examinations & schedule"
        subtitle={user.role === 'admin' ? 'Monitor every examination on the platform.' : 'Create, schedule and publish your examinations.'}
        actions={<Link to={`${base}/exams/new`} className="btn-primary"><Plus className="h-4 w-4" /> New examination</Link>}
      />
      {loading && !data && <PageLoader />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {data && data.length === 0 && (
        <EmptyState icon={CalendarClock} title="No examinations yet" hint="Create an examination from your question bank and assign it to classes." action={<Link to={`${base}/exams/new`} className="btn-primary"><Plus className="h-4 w-4" /> New examination</Link>} />
      )}
      {data && data.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Examination</th><th>Schedule</th><th>Setup</th><th>Status</th><th>Attempts</th><th className="text-right">Actions</th></tr></thead>
            <tbody>
              {data.map((e) => (
                <tr key={e._id}>
                  <td className="max-w-xs">
                    <p className="font-medium">{e.title}</p>
                    <p className="text-xs text-slate-500">{e.subject}{user.role === 'admin' && e.createdBy?.name ? ` | by ${e.createdBy.name}` : ''}</p>
                  </td>
                  <td className="whitespace-nowrap text-xs text-slate-600">
                    <p>{fmtDate(e.startDate)}</p><p>to {fmtDate(e.endDate)}</p><p className="text-slate-400">{e.duration} min per attempt</p>
                  </td>
                  <td className="whitespace-nowrap text-xs text-slate-600">
                    <p>{e.questionCount} questions | {fmtNum(e.totalMarks)} marks</p>
                    <p>{e.classCount} class{e.classCount === 1 ? '' : 'es'} | {e.maxAttempts} attempt{e.maxAttempts === 1 ? '' : 's'}</p>
                    <p className="text-slate-400">Results: {RELEASE_LABEL[e.resultRelease]}</p>
                  </td>
                  <td><StatusBadge status={e.status} /></td>
                  <td>{e.attemptCount}</td>
                  <td className="whitespace-nowrap text-right">
                    {e.isPublished
                      ? <button className="btn-ghost btn-sm" title="Unpublish" onClick={() => setDialog({ type: 'unpublish', exam: e })}><EyeOff className="h-4 w-4" /></button>
                      : <button className="btn-ghost btn-sm text-emerald-700" title="Publish" onClick={() => setDialog({ type: 'publish', exam: e })}><Send className="h-4 w-4" /></button>}
                    {e.resultRelease === 'manual' && (
                      <button className="btn-ghost btn-sm" title={e.resultsReleased ? 'Hide results' : 'Release results'} onClick={() => setDialog({ type: 'release', exam: e })}>{e.resultsReleased ? <Eye className="h-4 w-4 text-emerald-600" /> : <Unlock className="h-4 w-4" />}</button>
                    )}
                    <Link to={`${base}/analytics/${e._id}`} className="btn-ghost btn-sm" title="Analytics"><BarChart3 className="h-4 w-4" /></Link>
                    <button className="btn-ghost btn-sm" title="Download report (CSV)" onClick={() => download(e)}><Download className="h-4 w-4" /></button>
                    <Link to={`${base}/exams/${e._id}/edit`} className="btn-ghost btn-sm" title="Edit"><Pencil className="h-4 w-4" /></Link>
                    <button className="btn-ghost btn-sm text-red-600" title="Delete" onClick={() => setDialog({ type: 'delete', exam: e })}><Trash2 className="h-4 w-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(dialog)} busy={busy} danger={dialog?.type === 'delete'}
        title={dialog ? { delete: 'Delete examination?', publish: 'Publish examination?', unpublish: 'Unpublish examination?', release: dialog.exam.resultsReleased ? 'Hide results?' : 'Release results?' }[dialog.type] : ''}
        message={dialog ? <><p className="mb-2 font-medium text-slate-800">{dialog.exam.title}</p><p>{messages[dialog.type]}</p></> : null}
        confirmLabel={dialog ? { delete: 'Delete', publish: 'Publish', unpublish: 'Unpublish', release: dialog.exam.resultsReleased ? 'Hide' : 'Release' }[dialog.type] : ''}
        onConfirm={run} onCancel={() => setDialog(null)}
      />
    </>
  );
}
