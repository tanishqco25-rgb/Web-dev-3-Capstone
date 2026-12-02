import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowUp, Plus, Search, Trash2 } from 'lucide-react';
import { Badge, EmptyState, ErrorBox, Field, PageHeader, PageLoader, Spinner } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import useFetch from '../hooks/useFetch.js';
import { api, errMsg, fieldErrors } from '../services/api.js';
import { TYPE_LABEL, fmtNum, toLocalInput } from '../utils/format.js';

const defaultStart = () => toLocalInput(new Date(Date.now() + 3600000));
const defaultEnd = () => toLocalInput(new Date(Date.now() + 7 * 86400000));

const BLANK = {
  title: '', subject: '', description: '', instructions: '',
  duration: 60, startDate: defaultStart(), endDate: defaultEnd(),
  passingPercentage: 40, maxAttempts: 1, resultRelease: 'after_end', showCorrectAnswers: true,
  negEnabled: false, negPercent: 25,
};

export default function ExamBuilderPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const base = `/${user.role}`;
  const navigate = useNavigate();
  const toast = useToast();
  const editing = Boolean(id);

  const [form, setForm] = useState(BLANK);
  const [selected, setSelected] = useState([]); // [{ question, marks }]
  const [classIds, setClassIds] = useState([]);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState(false);
  const [filters, setFilters] = useState({ search: '', subject: '', difficulty: '' });
  const [debounced, setDebounced] = useState(filters);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(filters), 300);
    return () => clearTimeout(t);
  }, [filters]);

  const existing = useFetch(async () => {
    if (!editing) return null;
    const exam = (await api.get(`/exams/${id}`)).data.data;
    setForm({
      title: exam.title, subject: exam.subject, description: exam.description, instructions: exam.instructions,
      duration: exam.duration, startDate: toLocalInput(exam.startDate), endDate: toLocalInput(exam.endDate),
      passingPercentage: exam.passingPercentage, maxAttempts: exam.maxAttempts, resultRelease: exam.resultRelease,
      showCorrectAnswers: exam.showCorrectAnswers, negEnabled: exam.negativeMarking?.enabled, negPercent: exam.negativeMarking?.penaltyPercent ?? 25,
    });
    setSelected(exam.questions.map((q) => ({ question: q.question, marks: q.marks })));
    setClassIds(exam.classes.map((c) => c._id));
    setLocked(exam.attemptCount > 0);
    return exam;
  }, [id]);

  const classes = useFetch(async () => (await api.get('/classes')).data.data, []);
  const meta = useFetch(async () => (await api.get('/questions/meta')).data, []);
  const bank = useFetch(async () => {
    const params = { limit: 50, ...Object.fromEntries(Object.entries(debounced).filter(([, v]) => v)) };
    return (await api.get('/questions', { params })).data;
  }, [debounced]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const selectedIds = useMemo(() => new Set(selected.map((s) => s.question._id)), [selected]);
  const total = selected.reduce((sum, s) => sum + (Number(s.marks) || 0), 0);

  const addQuestion = (q) => setSelected((s) => [...s, { question: q, marks: q.marks }]);
  const removeQuestion = (qid) => setSelected((s) => s.filter((x) => x.question._id !== qid));
  const setMarks = (qid, marks) => setSelected((s) => s.map((x) => (x.question._id === qid ? { ...x, marks } : x)));
  const move = (i, dir) => setSelected((s) => {
    const j = i + dir;
    if (j < 0 || j >= s.length) return s;
    const copy = [...s];
    [copy[i], copy[j]] = [copy[j], copy[i]];
    return copy;
  });
  const toggleClass = (cid) => setClassIds((ids) => (ids.includes(cid) ? ids.filter((x) => x !== cid) : [...ids, cid]));

  const validate = () => {
    const next = {};
    if (form.title.trim().length < 3) next.title = 'Title must be at least 3 characters';
    if (form.subject.trim().length < 2) next.subject = 'Subject is required';
    if (!(Number(form.duration) >= 1)) next.duration = 'Duration must be at least 1 minute';
    const start = new Date(form.startDate);
    const end = new Date(form.endDate);
    if (Number.isNaN(start.getTime())) next.startDate = 'Choose a start date';
    if (Number.isNaN(end.getTime())) next.endDate = 'Choose an end date';
    else if (end <= start) next.endDate = 'End must be after the start';
    if (!selected.length) next.questions = 'Select at least one question';
    else if (selected.some((s) => !(Number(s.marks) >= 0.25))) next.questions = 'Every question needs marks of at least 0.25';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validate()) {
      toast.error('Please fix the highlighted fields');
      return;
    }
    const payload = {
      title: form.title.trim(), subject: form.subject.trim(), description: form.description.trim(), instructions: form.instructions.trim(),
      startDate: new Date(form.startDate).toISOString(), endDate: new Date(form.endDate).toISOString(),
      passingPercentage: Number(form.passingPercentage), maxAttempts: Number(form.maxAttempts),
      resultRelease: form.resultRelease, showCorrectAnswers: form.showCorrectAnswers, classes: classIds,
    };
    if (!locked) {
      payload.duration = Number(form.duration);
      payload.negativeMarking = { enabled: form.negEnabled, penaltyPercent: Number(form.negPercent) };
      payload.questions = selected.map((s) => ({ question: s.question._id, marks: Number(s.marks) }));
    }
    setBusy(true);
    try {
      if (editing) await api.put(`/exams/${id}`, payload);
      else await api.post('/exams', payload);
      toast.success(editing ? 'Examination updated' : 'Examination created. Publish it from the schedule page when ready.');
      navigate(`${base}/exams`);
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  if (editing && existing.loading) return <PageLoader />;
  if (editing && existing.error) return <ErrorBox message={existing.error} onRetry={existing.reload} />;

  const cls = (k) => `input ${errors[k] ? 'input-error' : ''}`;

  return (
    <form onSubmit={submit} noValidate>
      <Link to={`${base}/exams`} className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700"><ArrowLeft className="h-4 w-4" /> Examinations</Link>
      <PageHeader
        title={editing ? 'Edit examination' : 'Examination builder'}
        subtitle="Set up details, schedule, questions and the classes that can take this exam."
        actions={<button className="btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4 text-white" />} {editing ? 'Save changes' : 'Create examination'}</button>}
      />

      {locked && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Students have already attempted this examination, so its questions, duration and negative marking are locked. You can still change the schedule, instructions, result settings and classes.
        </div>
      )}

      <div className="space-y-6">
        <section className="card space-y-4 p-6">
          <h2 className="font-semibold">1. Details</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Title" error={errors.title} required><input className={cls('title')} value={form.title} onChange={set('title')} /></Field>
            <Field label="Subject" error={errors.subject} required>
              <input className={cls('subject')} list="exam-subjects" value={form.subject} onChange={set('subject')} />
              <datalist id="exam-subjects">{(meta.data?.subjects || []).map((s) => <option key={s} value={s} />)}</datalist>
            </Field>
          </div>
          <Field label="Description"><textarea className="input" rows={2} value={form.description} onChange={set('description')} /></Field>
          <Field label="Instructions for students" hint="Shown on the instructions page before the exam starts."><textarea className="input" rows={4} value={form.instructions} onChange={set('instructions')} /></Field>
        </section>

        <section className="card space-y-4 p-6">
          <h2 className="font-semibold">2. Schedule and rules</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Starts" error={errors.startDate} required><input className={cls('startDate')} type="datetime-local" value={form.startDate} onChange={set('startDate')} /></Field>
            <Field label="Ends" error={errors.endDate} required><input className={cls('endDate')} type="datetime-local" value={form.endDate} onChange={set('endDate')} /></Field>
            <Field label="Duration (minutes)" error={errors.duration} hint="Per attempt. Capped at the end time." required><input className={cls('duration')} type="number" min="1" disabled={locked} value={form.duration} onChange={set('duration')} /></Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Passing percentage"><input className="input" type="number" min="0" max="100" value={form.passingPercentage} onChange={set('passingPercentage')} /></Field>
            <Field label="Attempts allowed"><input className="input" type="number" min="1" max="10" value={form.maxAttempts} onChange={set('maxAttempts')} /></Field>
            <Field label="Result release">
              <select className="input" value={form.resultRelease} onChange={set('resultRelease')}>
                <option value="immediate">Immediately after evaluation</option>
                <option value="after_end">After the exam window ends</option>
                <option value="manual">When I release them</option>
              </select>
            </Field>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-indigo-600" checked={form.showCorrectAnswers} onChange={set('showCorrectAnswers')} /> Show correct answers with results</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-indigo-600" disabled={locked} checked={form.negEnabled} onChange={set('negEnabled')} /> Negative marking</label>
            {form.negEnabled && (
              <label className="flex items-center gap-2 text-sm">Deduct <input className="input w-20" type="number" min="0" max="100" disabled={locked} value={form.negPercent} onChange={set('negPercent')} /> % of marks per wrong objective answer</label>
            )}
          </div>
        </section>

        <section className="card p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">3. Questions</h2>
            <Badge tone="indigo">{selected.length} selected | {fmtNum(total)} total marks</Badge>
          </div>
          {errors.questions && <p className="mb-3 text-sm text-red-600" role="alert">{errors.questions}</p>}
          <div className="grid gap-6 lg:grid-cols-2">
            <div>
              <p className="mb-2 text-sm font-medium text-slate-600">Question bank</p>
              <div className="mb-3 grid grid-cols-3 gap-2">
                <div className="relative col-span-3 sm:col-span-1"><Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><input className="input pl-9" placeholder="Search" value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} /></div>
                <select className="input" value={filters.subject} onChange={(e) => setFilters({ ...filters, subject: e.target.value })}><option value="">All subjects</option>{(meta.data?.subjects || []).map((s) => <option key={s}>{s}</option>)}</select>
                <select className="input" value={filters.difficulty} onChange={(e) => setFilters({ ...filters, difficulty: e.target.value })}><option value="">Any level</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select>
              </div>
              <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
                {bank.loading && <PageLoader />}
                {bank.data?.data.length === 0 && <p className="py-6 text-center text-sm text-slate-500">No questions found. <Link to="/teacher/questions/new" className="text-indigo-600 underline">Add some</Link>.</p>}
                {bank.data?.data.map((q) => (
                  <div key={q._id} className="flex items-start gap-3 rounded-lg border border-slate-200 p-3">
                    <div className="flex-1 text-sm">
                      <p className="line-clamp-2">{q.text}</p>
                      <p className="mt-1 text-xs text-slate-500">{TYPE_LABEL[q.type]} | {q.subject} | {q.difficulty} | {q.marks} marks</p>
                    </div>
                    <button type="button" className="btn-secondary btn-sm" disabled={locked || selectedIds.has(q._id)} onClick={() => addQuestion(q)}>{selectedIds.has(q._id) ? 'Added' : <><Plus className="h-3 w-3" /> Add</>}</button>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 text-sm font-medium text-slate-600">In this examination (in order)</p>
              {selected.length === 0 ? (
                <EmptyState title="No questions yet" hint="Add questions from the bank on the left." />
              ) : (
                <div className="max-h-[28rem] space-y-2 overflow-y-auto pr-1">
                  {selected.map((s, i) => (
                    <div key={s.question._id} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <span className="w-6 text-center text-sm font-semibold text-slate-500">{i + 1}</span>
                      <p className="line-clamp-2 flex-1 text-sm">{s.question.text}</p>
                      <input className="input w-20" type="number" min="0.25" step="0.25" aria-label="Marks" disabled={locked} value={s.marks} onChange={(e) => setMarks(s.question._id, e.target.value)} />
                      {!locked && (
                        <>
                          <button type="button" className="btn-ghost btn-sm" onClick={() => move(i, -1)} aria-label="Move up"><ArrowUp className="h-4 w-4" /></button>
                          <button type="button" className="btn-ghost btn-sm" onClick={() => move(i, 1)} aria-label="Move down"><ArrowDown className="h-4 w-4" /></button>
                          <button type="button" className="btn-ghost btn-sm text-red-600" onClick={() => removeQuestion(s.question._id)} aria-label="Remove"><Trash2 className="h-4 w-4" /></button>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="card p-6">
          <h2 className="mb-1 font-semibold">4. Assign to classes</h2>
          <p className="mb-4 text-sm text-slate-500">Only students in the selected classes can see and take this examination. You can publish once at least one class is chosen.</p>
          {classes.loading && <PageLoader />}
          {classes.data?.length === 0 && <p className="text-sm text-slate-500">No classes exist yet. Ask an administrator to create one.</p>}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(classes.data || []).map((c) => (
              <label key={c._id} className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm ${classIds.includes(c._id) ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200'}`}>
                <input type="checkbox" className="h-4 w-4 accent-indigo-600" checked={classIds.includes(c._id)} onChange={() => toggleClass(c._id)} />
                <span className="flex-1"><span className="font-medium">{c.name}</span><span className="block text-xs text-slate-500">{c.studentCount} students</span></span>
              </label>
            ))}
          </div>
        </section>
      </div>
    </form>
  );
}
