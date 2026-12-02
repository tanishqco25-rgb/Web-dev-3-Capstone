import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Field, Spinner } from './ui.jsx';
import useFetch from '../hooks/useFetch.js';
import { api } from '../services/api.js';

const EMPTY = {
  type: 'mcq', text: '', options: ['', '', '', ''], correctAnswer: '0', explanation: '',
  subject: '', topic: '', difficulty: 'easy', marks: 1,
};

export default function QuestionForm({ initial, onSubmit, submitLabel, serverErrors = {} }) {
  const [form, setForm] = useState(() => ({ ...EMPTY, ...(initial || {}), options: initial?.options?.length ? initial.options : EMPTY.options, marks: initial?.marks ?? 1 }));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const { data: meta } = useFetch(async () => (await api.get('/questions/meta')).data, []);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const err = { ...serverErrors, ...errors };

  const changeType = (type) => setForm((f) => ({
    ...f, type,
    correctAnswer: type === 'truefalse' ? 'true' : type === 'mcq' ? '0' : '',
    options: type === 'mcq' && f.options.length < 2 ? ['', '', '', ''] : f.options,
  }));

  const setOption = (i, v) => set('options', form.options.map((o, idx) => (idx === i ? v : o)));
  const addOption = () => form.options.length < 6 && set('options', [...form.options, '']);
  const removeOption = (i) => {
    if (form.options.length <= 2) return;
    const options = form.options.filter((_, idx) => idx !== i);
    let correct = Number(form.correctAnswer);
    if (i === correct) correct = 0;
    else if (i < correct) correct -= 1;
    setForm((f) => ({ ...f, options, correctAnswer: String(correct) }));
  };

  const validate = () => {
    const next = {};
    if (form.text.trim().length < 5) next.text = 'Question text must be at least 5 characters';
    if (form.subject.trim().length < 2) next.subject = 'Subject is required';
    if (!form.topic.trim()) next.topic = 'Topic is required';
    if (!(Number(form.marks) >= 0.25)) next.marks = 'Marks must be at least 0.25';
    if (form.type === 'mcq') {
      if (form.options.some((o) => !o.trim())) next.options = 'Fill in or remove every option';
      else if (new Set(form.options.map((o) => o.trim().toLowerCase())).size !== form.options.length) next.options = 'Options must be different';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setBusy(true);
    const payload = {
      type: form.type, text: form.text.trim(), subject: form.subject.trim(), topic: form.topic.trim(),
      difficulty: form.difficulty, marks: Number(form.marks), explanation: form.explanation.trim(),
      options: form.type === 'mcq' ? form.options.map((o) => o.trim()) : [],
      correctAnswer: form.correctAnswer,
    };
    try { await onSubmit(payload); } finally { setBusy(false); }
  };

  const cls = (k) => `input ${err[k] ? 'input-error' : ''}`;

  return (
    <form onSubmit={submit} className="card space-y-5 p-6" noValidate>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Question type" required>
          <select className="input" value={form.type} onChange={(e) => changeType(e.target.value)}>
            <option value="mcq">Multiple choice (MCQ)</option>
            <option value="truefalse">True / False</option>
            <option value="short">Short answer</option>
          </select>
        </Field>
        <Field label="Difficulty" required>
          <select className="input" value={form.difficulty} onChange={(e) => set('difficulty', e.target.value)}>
            <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
          </select>
        </Field>
        <Field label="Default marks" error={err.marks} required>
          <input className={cls('marks')} type="number" min="0.25" step="0.25" value={form.marks} onChange={(e) => set('marks', e.target.value)} />
        </Field>
      </div>

      <Field label="Question" error={err.text} required>
        <textarea className={cls('text')} rows={3} value={form.text} onChange={(e) => set('text', e.target.value)} placeholder="Type the question here" />
      </Field>

      {form.type === 'mcq' && (
        <Field label="Options (select the correct one)" error={err.options || err.correctAnswer} required>
          <div className="space-y-2">
            {form.options.map((opt, i) => (
              <div key={i} className="flex items-center gap-2">
                <input type="radio" name="correct" className="h-4 w-4 accent-indigo-600" checked={Number(form.correctAnswer) === i} onChange={() => set('correctAnswer', String(i))} aria-label={`Option ${i + 1} is correct`} />
                <input className="input" value={opt} onChange={(e) => setOption(i, e.target.value)} placeholder={`Option ${i + 1}`} />
                <button type="button" className="btn-ghost btn-sm" onClick={() => removeOption(i)} disabled={form.options.length <= 2} aria-label="Remove option"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
          {form.options.length < 6 && <button type="button" className="btn-secondary btn-sm mt-3" onClick={addOption}><Plus className="h-4 w-4" /> Add option</button>}
        </Field>
      )}

      {form.type === 'truefalse' && (
        <Field label="Correct answer" error={err.correctAnswer} required>
          <div className="flex gap-6">
            {['true', 'false'].map((v) => (
              <label key={v} className="flex items-center gap-2 text-sm">
                <input type="radio" name="tf" className="h-4 w-4 accent-indigo-600" checked={form.correctAnswer === v} onChange={() => set('correctAnswer', v)} />
                {v === 'true' ? 'True' : 'False'}
              </label>
            ))}
          </div>
        </Field>
      )}

      {form.type === 'short' && (
        <Field label="Model answer (visible to teachers only)" hint="Helps you grade consistently. Students never see it before results are released.">
          <textarea className="input" rows={3} value={form.correctAnswer} onChange={(e) => set('correctAnswer', e.target.value)} />
        </Field>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Subject" error={err.subject} required>
          <input className={cls('subject')} list="subjects" value={form.subject} onChange={(e) => set('subject', e.target.value)} />
          <datalist id="subjects">{(meta?.subjects || []).map((s) => <option key={s} value={s} />)}</datalist>
        </Field>
        <Field label="Topic" error={err.topic} required>
          <input className={cls('topic')} list="topics" value={form.topic} onChange={(e) => set('topic', e.target.value)} />
          <datalist id="topics">{(meta?.topics || []).map((s) => <option key={s} value={s} />)}</datalist>
        </Field>
      </div>

      <Field label="Explanation" hint="Shown to students with their results when correct answers are enabled.">
        <textarea className="input" rows={2} value={form.explanation} onChange={(e) => set('explanation', e.target.value)} />
      </Field>

      <div className="flex justify-end">
        <button className="btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4 text-white" />} {submitLabel}</button>
      </div>
    </form>
  );
}
