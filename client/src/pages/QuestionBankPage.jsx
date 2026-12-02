import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { HelpCircle, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Badge, ConfirmDialog, EmptyState, ErrorBox, PageHeader, PageLoader, Pagination, StatusBadge } from '../components/ui.jsx';
import { useToast } from '../context/ToastContext.jsx';
import useFetch from '../hooks/useFetch.js';
import { api, errMsg } from '../services/api.js';
import { TYPE_LABEL } from '../utils/format.js';

export default function QuestionBankPage() {
  const toast = useToast();
  const [filters, setFilters] = useState({ search: '', subject: '', topic: '', difficulty: '', type: '' });
  const [query, setQuery] = useState(filters);
  const [page, setPage] = useState(1);
  const [toDelete, setToDelete] = useState(null);
  const [busy, setBusy] = useState(false);

  // Debounce the search box so we don't query on every keystroke
  useEffect(() => {
    const t = setTimeout(() => { setQuery(filters); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [filters]);

  const { data: meta } = useFetch(async () => (await api.get('/questions/meta')).data, []);
  const { data, loading, error, reload } = useFetch(async () => {
    const params = Object.fromEntries(Object.entries({ ...query, page, limit: 10 }).filter(([, v]) => v !== ''));
    return (await api.get('/questions', { params })).data;
  }, [query, page]);

  const set = (k) => (e) => setFilters((f) => ({ ...f, [k]: e.target.value }));

  const remove = async () => {
    setBusy(true);
    try {
      await api.delete(`/questions/${toDelete._id}`);
      toast.success('Question deleted');
      setToDelete(null);
      reload();
    } catch (err) {
      toast.error(errMsg(err));
      setToDelete(null);
    } finally {
      setBusy(false);
    }
  };

  const hasFilters = Object.values(query).some(Boolean);

  return (
    <>
      <PageHeader
        title="Question bank"
        subtitle="Reusable questions you can add to any examination."
        actions={<Link to="/teacher/questions/new" className="btn-primary"><Plus className="h-4 w-4" /> Add question</Link>}
      />

      <div className="card mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input className="input pl-9" placeholder="Search question text" value={filters.search} onChange={set('search')} aria-label="Search questions" />
        </div>
        <select className="input" value={filters.subject} onChange={set('subject')} aria-label="Subject">
          <option value="">All subjects</option>{(meta?.subjects || []).map((s) => <option key={s}>{s}</option>)}
        </select>
        <select className="input" value={filters.difficulty} onChange={set('difficulty')} aria-label="Difficulty">
          <option value="">Any difficulty</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
        </select>
        <select className="input" value={filters.type} onChange={set('type')} aria-label="Type">
          <option value="">Any type</option><option value="mcq">MCQ</option><option value="truefalse">True/False</option><option value="short">Short answer</option>
        </select>
        <select className="input lg:col-span-2" value={filters.topic} onChange={set('topic')} aria-label="Topic">
          <option value="">All topics</option>{(meta?.topics || []).map((s) => <option key={s}>{s}</option>)}
        </select>
        {hasFilters && <button className="btn-ghost" onClick={() => setFilters({ search: '', subject: '', topic: '', difficulty: '', type: '' })}>Clear filters</button>}
      </div>

      {error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <PageLoader />}
      {data && data.data.length === 0 && (
        <EmptyState
          icon={HelpCircle}
          title={hasFilters ? 'No questions match your filters' : 'Your question bank is empty'}
          hint={hasFilters ? 'Try different filters or clear them.' : 'Add your first question to start building examinations.'}
          action={!hasFilters && <Link to="/teacher/questions/new" className="btn-primary"><Plus className="h-4 w-4" /> Add question</Link>}
        />
      )}
      {data && data.data.length > 0 && (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Question</th><th>Type</th><th>Subject / Topic</th><th>Difficulty</th><th>Marks</th><th className="text-right">Actions</th></tr></thead>
              <tbody>
                {data.data.map((q) => (
                  <tr key={q._id}>
                    <td className="max-w-md"><p className="line-clamp-2">{q.text}</p></td>
                    <td><Badge tone="indigo">{TYPE_LABEL[q.type]}</Badge></td>
                    <td><p className="font-medium">{q.subject}</p><p className="text-xs text-slate-500">{q.topic}</p></td>
                    <td><StatusBadge status={q.difficulty} /></td>
                    <td>{q.marks}</td>
                    <td className="text-right">
                      <Link to={`/teacher/questions/${q._id}/edit`} className="btn-ghost btn-sm" aria-label="Edit"><Pencil className="h-4 w-4" /></Link>
                      <button className="btn-ghost btn-sm text-red-600" onClick={() => setToDelete(q)} aria-label="Delete"><Trash2 className="h-4 w-4" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} pages={data.pages} onChange={setPage} />
          <p className="mt-2 text-xs text-slate-400">{data.total} question{data.total === 1 ? '' : 's'}</p>
        </>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)} danger busy={busy} title="Delete question?" confirmLabel="Delete"
        message="This cannot be undone. Questions used in an examination cannot be deleted."
        onConfirm={remove} onCancel={() => setToDelete(null)}
      />
    </>
  );
}
