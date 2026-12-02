import { useEffect, useState } from 'react';
import { Pencil, Plus, School, Search, Trash2, UserMinus, Users } from 'lucide-react';
import { ConfirmDialog, EmptyState, ErrorBox, Field, Modal, PageHeader, PageLoader, Spinner } from '../components/ui.jsx';
import { useToast } from '../context/ToastContext.jsx';
import useFetch from '../hooks/useFetch.js';
import { api, errMsg, fieldErrors } from '../services/api.js';

function StudentsModal({ cls, onClose, onChanged }) {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState([]);
  const [busy, setBusy] = useState(false);
  const detail = useFetch(async () => (await api.get(`/classes/${cls._id}`)).data.data, [cls._id]);
  const [debounced, setDebounced] = useState('');
  useEffect(() => { const t = setTimeout(() => setDebounced(search), 300); return () => clearTimeout(t); }, [search]);
  const candidates = useFetch(async () => (await api.get('/users', { params: { role: 'student', isActive: 'true', search: debounced || undefined, limit: 30 } })).data.data, [debounced]);

  const members = new Set((detail.data?.students || []).map((s) => s._id));
  const available = (candidates.data || []).filter((s) => !members.has(s._id));

  const add = async () => {
    setBusy(true);
    try {
      await api.post(`/classes/${cls._id}/students`, { studentIds: picked });
      toast.success(`${picked.length} student${picked.length === 1 ? '' : 's'} added`);
      setPicked([]);
      detail.reload();
      onChanged();
    } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };
  const remove = async (id) => {
    try { await api.delete(`/classes/${cls._id}/students/${id}`); detail.reload(); onChanged(); } catch (err) { toast.error(errMsg(err)); }
  };

  return (
    <Modal open title={`Students in ${cls.name}`} onClose={onClose} wide>
      <div className="grid gap-6 md:grid-cols-2">
        <div>
          <h3 className="mb-2 text-sm font-semibold">Current students ({detail.data?.students.length ?? 0})</h3>
          {detail.loading && !detail.data && <PageLoader />}
          {detail.data?.students.length === 0 && <p className="text-sm text-slate-500">No students yet.</p>}
          <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
            {(detail.data?.students || []).map((s) => (
              <li key={s._id} className="flex items-center justify-between px-3 py-2 text-sm">
                <span><span className="font-medium">{s.name}</span><span className="block text-xs text-slate-500">{s.rollNumber || s.email}</span></span>
                <button className="btn-ghost btn-sm text-red-600" onClick={() => remove(s._id)} aria-label={`Remove ${s.name}`}><UserMinus className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="mb-2 text-sm font-semibold">Add students</h3>
          <div className="relative mb-2"><Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><input className="input pl-9" placeholder="Search students" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          <ul className="max-h-60 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
            {available.length === 0 && <li className="px-3 py-4 text-center text-sm text-slate-500">No students to add.</li>}
            {available.map((s) => (
              <li key={s._id}>
                <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-slate-50">
                  <input type="checkbox" className="h-4 w-4 accent-indigo-600" checked={picked.includes(s._id)} onChange={() => setPicked((p) => (p.includes(s._id) ? p.filter((x) => x !== s._id) : [...p, s._id]))} />
                  <span><span className="font-medium">{s.name}</span><span className="block text-xs text-slate-500">{s.rollNumber || s.email}</span></span>
                </label>
              </li>
            ))}
          </ul>
          <button className="btn-primary mt-3 w-full" disabled={!picked.length || busy} onClick={add}>{busy && <Spinner className="h-4 w-4 text-white" />} Add {picked.length || ''} selected</button>
        </div>
      </div>
    </Modal>
  );
}

export default function ClassManagementPage() {
  const toast = useToast();
  const { data, loading, error, reload } = useFetch(async () => (await api.get('/classes')).data.data, []);
  const [editing, setEditing] = useState(null); // null | {} (new) | class
  const [form, setForm] = useState({ name: '', description: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [managing, setManaging] = useState(null);

  const openForm = (cls) => { setEditing(cls); setForm({ name: cls._id ? cls.name : '', description: cls._id ? cls.description : '' }); setErrors({}); };

  const save = async (e) => {
    e.preventDefault();
    if (form.name.trim().length < 2) { setErrors({ name: 'Enter a class name' }); return; }
    setBusy(true);
    try {
      if (editing._id) await api.put(`/classes/${editing._id}`, form);
      else await api.post('/classes', form);
      toast.success(editing._id ? 'Class updated' : 'Class created');
      setEditing(null);
      reload();
    } catch (err) { setErrors(fieldErrors(err)); toast.error(errMsg(err)); } finally { setBusy(false); }
  };

  const remove = async () => {
    setBusy(true);
    try { await api.delete(`/classes/${toDelete._id}`); toast.success('Class deleted'); reload(); } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); setToDelete(null); }
  };

  return (
    <>
      <PageHeader title="Classes & groups" subtitle="Examinations are assigned to classes. Students only see exams for classes they belong to." actions={<button className="btn-primary" onClick={() => openForm({})}><Plus className="h-4 w-4" /> New class</button>} />
      {loading && !data && <PageLoader />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {data && data.length === 0 && <EmptyState icon={School} title="No classes yet" hint="Create a class, then add students to it." action={<button className="btn-primary" onClick={() => openForm({})}><Plus className="h-4 w-4" /> New class</button>} />}
      {data && data.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((c) => (
            <div key={c._id} className="card flex flex-col p-5">
              <h3 className="font-semibold">{c.name}</h3>
              <p className="mt-1 line-clamp-2 min-h-[2.5rem] text-sm text-slate-500">{c.description || 'No description'}</p>
              <p className="my-3 flex items-center gap-2 text-sm text-slate-600"><Users className="h-4 w-4" /> {c.studentCount} student{c.studentCount === 1 ? '' : 's'}</p>
              <div className="mt-auto flex gap-2">
                <button className="btn-primary btn-sm flex-1" onClick={() => setManaging(c)}>Manage students</button>
                <button className="btn-secondary btn-sm" onClick={() => openForm(c)} aria-label="Edit class"><Pencil className="h-4 w-4" /></button>
                <button className="btn-secondary btn-sm text-red-600" onClick={() => setToDelete(c)} aria-label="Delete class"><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={Boolean(editing)} title={editing?._id ? 'Edit class' : 'New class'} onClose={() => setEditing(null)}>
        <form onSubmit={save} className="space-y-4" noValidate>
          <Field label="Name" error={errors.name} required><input className={`input ${errors.name ? 'input-error' : ''}`} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Description"><textarea className="input" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          <div className="flex justify-end gap-2"><button type="button" className="btn-secondary" onClick={() => setEditing(null)}>Cancel</button><button className="btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4 text-white" />} Save</button></div>
        </form>
      </Modal>
      <ConfirmDialog open={Boolean(toDelete)} danger busy={busy} title="Delete class?" confirmLabel="Delete" message={<>Delete <strong>{toDelete?.name}</strong>? Classes with assigned examinations cannot be deleted.</>} onConfirm={remove} onCancel={() => setToDelete(null)} />
      {managing && <StudentsModal cls={managing} onClose={() => setManaging(null)} onChanged={reload} />}
    </>
  );
}
