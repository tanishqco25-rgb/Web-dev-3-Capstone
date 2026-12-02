import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Clock, Flag, Save, Send } from 'lucide-react';
import { Badge, ConfirmDialog, ErrorBox, PageLoader } from '../components/ui.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api, errMsg } from '../services/api.js';
import { TYPE_LABEL, fmtClock, fmtNum } from '../utils/format.js';

const blank = { response: '', markedForReview: false };

export default function LiveExamPage() {
  const { attemptId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [paper, setPaper] = useState(null);
  const [answers, setAnswers] = useState({});
  const [current, setCurrent] = useState(0);
  const [remaining, setRemaining] = useState(null);
  const [saveState, setSaveState] = useState({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loadError, setLoadError] = useState('');

  const offsetRef = useRef(0); // server clock minus client clock
  const deadlineRef = useRef(0);
  const answersRef = useRef({});
  const timersRef = useRef({});
  const submittedRef = useRef(false);

  const goSubmitted = useCallback(() => navigate(`/student/submitted/${attemptId}`, { replace: true }), [navigate, attemptId]);

  // Load the attempt (works after a refresh because the server stores answers and the deadline)
  useEffect(() => {
    let alive = true;
    api.get(`/attempts/${attemptId}`)
      .then((res) => {
        if (!alive) return;
        if (res.data.finished) { submittedRef.current = true; goSubmitted(); return; }
        offsetRef.current = new Date(res.data.serverTime).getTime() - Date.now();
        deadlineRef.current = new Date(res.data.attempt.deadline).getTime();
        const initial = {};
        for (const q of res.data.questions) initial[q.questionId] = { ...blank, ...(res.data.answers[q.questionId] || {}) };
        answersRef.current = initial;
        setAnswers(initial);
        setPaper(res.data);
        setRemaining(deadlineRef.current - (Date.now() + offsetRef.current));
      })
      .catch((err) => alive && setLoadError(errMsg(err)));
    return () => { alive = false; };
  }, [attemptId, goSubmitted]);

  const submit = useCallback(async (auto = false) => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    setConfirmOpen(false);
    Object.values(timersRef.current).forEach(clearTimeout);
    const payload = Object.entries(answersRef.current).map(([questionId, a]) => ({ questionId, response: a.response, markedForReview: a.markedForReview }));
    try {
      await api.post(`/attempts/${attemptId}/submit`, { answers: payload });
      goSubmitted();
    } catch (err) {
      submittedRef.current = false;
      setSubmitting(false);
      if (err.response?.status === 403 || err.response?.status === 404) { toast.error(errMsg(err)); return; }
      toast.error(auto ? 'Time is up. Retrying submission...' : errMsg(err));
      if (auto) setTimeout(() => submit(true), 3000);
    }
  }, [attemptId, goSubmitted, toast]);

  // Countdown driven by the server's deadline
  useEffect(() => {
    if (!paper) return undefined;
    const tick = () => {
      const left = deadlineRef.current - (Date.now() + offsetRef.current);
      setRemaining(left);
      if (left <= 0) submit(true);
    };
    const id = setInterval(tick, 500);
    tick();
    return () => clearInterval(id);
  }, [paper, submit]);

  // Warn before leaving mid-exam
  useEffect(() => {
    const handler = (e) => { if (!submittedRef.current) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, []);

  useEffect(() => () => Object.values(timersRef.current).forEach(clearTimeout), []);

  const save = useCallback(async (qid) => {
    const a = answersRef.current[qid] || blank;
    setSaveState((s) => ({ ...s, [qid]: 'saving' }));
    try {
      await api.put(`/attempts/${attemptId}/answers/${qid}`, { response: a.response, markedForReview: a.markedForReview });
      setSaveState((s) => ({ ...s, [qid]: 'saved' }));
    } catch (err) {
      const code = err.response?.data?.code;
      if (code === 'EXPIRED') { submit(true); return; }
      if (code === 'SUBMITTED') { submittedRef.current = true; goSubmitted(); return; }
      setSaveState((s) => ({ ...s, [qid]: 'error' }));
    }
  }, [attemptId, submit, goSubmitted]);

  const update = (qid, patch, immediate) => {
    const next = { ...(answersRef.current[qid] || blank), ...patch };
    answersRef.current = { ...answersRef.current, [qid]: next };
    setAnswers(answersRef.current);
    clearTimeout(timersRef.current[qid]);
    if (immediate) save(qid);
    else timersRef.current[qid] = setTimeout(() => save(qid), 700);
  };

  const flush = (qid) => { if (timersRef.current[qid]) { clearTimeout(timersRef.current[qid]); timersRef.current[qid] = null; save(qid); } };
  const goTo = (i) => { flush(paper.questions[current].questionId); setCurrent(i); };

  const counts = useMemo(() => {
    if (!paper) return { answered: 0, marked: 0, unanswered: 0 };
    let answered = 0; let marked = 0;
    for (const q of paper.questions) {
      const a = answers[q.questionId] || blank;
      if (a.response.trim() !== '') answered += 1;
      if (a.markedForReview) marked += 1;
    }
    return { answered, marked, unanswered: paper.questions.length - answered };
  }, [paper, answers]);

  if (loadError) return <div className="mx-auto max-w-xl p-6"><ErrorBox message={loadError} /></div>;
  if (!paper) return <PageLoader label="Loading your examination..." />;

  const { questions, exam } = paper;
  const q = questions[current];
  const a = answers[q.questionId] || blank;
  const isLast = current === questions.length - 1;
  const low = remaining !== null && remaining < 5 * 60000;
  const state = saveState[q.questionId];

  const paletteClass = (i) => {
    const qa = answers[questions[i].questionId] || blank;
    const answered = qa.response.trim() !== '';
    let c = 'border-slate-300 bg-white text-slate-700';
    if (answered && qa.markedForReview) c = 'border-violet-500 bg-violet-100 text-violet-800';
    else if (qa.markedForReview) c = 'border-amber-400 bg-amber-100 text-amber-800';
    else if (answered) c = 'border-emerald-500 bg-emerald-100 text-emerald-800';
    return `${c} ${i === current ? 'ring-2 ring-indigo-500 ring-offset-1' : ''}`;
  };

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white shadow-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <h1 className="text-base font-bold leading-tight sm:text-lg">{exam.title}</h1>
            <p className="text-xs text-slate-500">{exam.subject} | {fmtNum(exam.totalMarks)} marks{exam.negativeMarking?.enabled ? ` | negative marking ${exam.negativeMarking.penaltyPercent}%` : ''}</p>
          </div>
          <div className="flex items-center gap-3">
            <div className={`flex items-center gap-2 rounded-lg px-4 py-2 font-mono text-lg font-bold ${low ? 'animate-pulse bg-red-100 text-red-700' : 'bg-slate-100 text-slate-800'}`} role="timer" aria-live="off">
              <Clock className="h-5 w-5" /> {fmtClock(remaining ?? 0)}
            </div>
            <button className="btn-primary" onClick={() => setConfirmOpen(true)} disabled={submitting}><Send className="h-4 w-4" /> Submit</button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[1fr_20rem]">
        <section className="card p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-slate-500">Question {current + 1} of {questions.length}</p>
            <div className="flex gap-2"><Badge tone="indigo">{TYPE_LABEL[q.type]}</Badge><Badge tone="gray">{fmtNum(q.marks)} mark{q.marks === 1 ? '' : 's'}</Badge></div>
          </div>
          <p className="mb-6 whitespace-pre-wrap text-lg leading-relaxed">{q.text}</p>

          {q.type === 'mcq' && (
            <div className="space-y-3" role="radiogroup" aria-label="Options">
              {q.options.map((opt, i) => (
                <label key={i} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition ${a.response === String(i) ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 hover:bg-slate-50'}`}>
                  <input type="radio" name={`q-${q.questionId}`} className="h-4 w-4 accent-indigo-600" checked={a.response === String(i)} onChange={() => update(q.questionId, { response: String(i) }, true)} />
                  <span className="font-semibold text-slate-400">{String.fromCharCode(65 + i)}.</span><span>{opt}</span>
                </label>
              ))}
            </div>
          )}
          {q.type === 'truefalse' && (
            <div className="grid max-w-md grid-cols-2 gap-3" role="radiogroup" aria-label="True or false">
              {['true', 'false'].map((v) => (
                <label key={v} className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border p-4 font-medium transition ${a.response === v ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 hover:bg-slate-50'}`}>
                  <input type="radio" name={`q-${q.questionId}`} className="h-4 w-4 accent-indigo-600" checked={a.response === v} onChange={() => update(q.questionId, { response: v }, true)} />
                  {v === 'true' ? 'True' : 'False'}
                </label>
              ))}
            </div>
          )}
          {q.type === 'short' && (
            <textarea className="input min-h-[10rem]" placeholder="Type your answer here" maxLength={5000} value={a.response} onChange={(e) => update(q.questionId, { response: e.target.value }, false)} onBlur={() => flush(q.questionId)} />
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm">
            <div className="flex items-center gap-3">
              {a.response !== '' && q.type !== 'short' && <button className="btn-ghost btn-sm" onClick={() => update(q.questionId, { response: '' }, true)}>Clear answer</button>}
              <span className={state === 'error' ? 'text-red-600' : 'text-slate-400'} aria-live="polite">
                {state === 'saving' && 'Saving...'}
                {state === 'saved' && <span className="inline-flex items-center gap-1 text-emerald-600"><Check className="h-3 w-3" /> Saved</span>}
                {state === 'error' && 'Not saved yet. It will be retried on your next change or when you submit.'}
              </span>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <button className="btn-secondary" disabled={current === 0} onClick={() => goTo(current - 1)}><ArrowLeft className="h-4 w-4" /> Previous</button>
            <div className="flex gap-2">
              <button className={a.markedForReview ? 'btn-secondary border-amber-400 bg-amber-50 text-amber-800' : 'btn-secondary'} onClick={() => update(q.questionId, { markedForReview: !a.markedForReview }, true)}>
                <Flag className="h-4 w-4" /> {a.markedForReview ? 'Unmark review' : 'Mark for review'}
              </button>
              <button className="btn-secondary" onClick={() => { clearTimeout(timersRef.current[q.questionId]); save(q.questionId); }}><Save className="h-4 w-4" /> Save</button>
            </div>
            {isLast
              ? <button className="btn-primary" onClick={() => setConfirmOpen(true)}><Send className="h-4 w-4" /> Finish</button>
              : <button className="btn-primary" onClick={() => goTo(current + 1)}>Next <ArrowRight className="h-4 w-4" /></button>}
          </div>
        </section>

        <aside className="card h-fit p-5 lg:sticky lg:top-24">
          <h2 className="mb-3 font-semibold">Question palette</h2>
          <div className="grid grid-cols-5 gap-2">
            {questions.map((qq, i) => (
              <button key={qq.questionId} onClick={() => goTo(i)} aria-label={`Go to question ${i + 1}`} className={`h-10 rounded-lg border text-sm font-semibold ${paletteClass(i)}`}>{i + 1}</button>
            ))}
          </div>
          <ul className="mt-4 space-y-1.5 text-xs text-slate-600">
            <li className="flex items-center gap-2"><span className="h-3 w-3 rounded border border-emerald-500 bg-emerald-100" /> Answered ({counts.answered})</li>
            <li className="flex items-center gap-2"><span className="h-3 w-3 rounded border border-slate-300 bg-white" /> Not answered ({counts.unanswered})</li>
            <li className="flex items-center gap-2"><span className="h-3 w-3 rounded border border-amber-400 bg-amber-100" /> Marked for review ({counts.marked})</li>
            <li className="flex items-center gap-2"><span className="h-3 w-3 rounded border border-violet-500 bg-violet-100" /> Answered and marked</li>
          </ul>
        </aside>
      </div>

      <ConfirmDialog
        open={confirmOpen} busy={submitting} title="Submit examination?" confirmLabel="Yes, submit"
        message={(
          <div className="space-y-2">
            <p>You have answered <strong>{counts.answered}</strong> of <strong>{questions.length}</strong> questions.</p>
            {counts.unanswered > 0 && <p className="text-amber-700">{counts.unanswered} question{counts.unanswered === 1 ? ' is' : 's are'} unanswered.</p>}
            {counts.marked > 0 && <p className="text-amber-700">{counts.marked} question{counts.marked === 1 ? ' is' : 's are'} marked for review.</p>}
            <p>You cannot change your answers after submitting.</p>
          </div>
        )}
        onConfirm={() => submit(false)} onCancel={() => setConfirmOpen(false)}
      />
      {submitting && <div className="fixed inset-0 z-[60] flex items-center justify-center bg-white/70 text-slate-700"><PageLoader label="Submitting your answers..." /></div>}
    </div>
  );
}
