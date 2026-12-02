import { Link } from 'react-router-dom';
import { CalendarClock, CheckCircle2, ClipboardList, Clock, Play } from 'lucide-react';
import { EmptyState, ErrorBox, PageHeader, PageLoader, StatCard, StatusBadge } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import useFetch from '../hooks/useFetch.js';
import { api } from '../services/api.js';
import { fmtDate, fmtNum } from '../utils/format.js';

function ExamCard({ exam }) {
  const finished = exam.attemptsUsed >= exam.maxAttempts && !exam.inProgressAttemptId;
  let action;
  if (exam.inProgressAttemptId) action = <Link to={`/student/attempt/${exam.inProgressAttemptId}`} className="btn-success w-full"><Play className="h-4 w-4" /> Resume exam</Link>;
  else if (exam.canStart) action = <Link to={`/student/exams/${exam.id}/instructions`} className="btn-primary w-full"><Play className="h-4 w-4" /> Start / view instructions</Link>;
  else if (exam.phase === 'upcoming') action = <Link to={`/student/exams/${exam.id}/instructions`} className="btn-secondary w-full">View instructions</Link>;
  else if (finished) action = <Link to="/student/results" className="btn-secondary w-full">See my results</Link>;
  else action = <button className="btn-secondary w-full" disabled>Closed</button>;

  return (
    <div className="card flex flex-col p-5">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold leading-snug">{exam.title}</h3>
          <p className="text-sm text-slate-500">{exam.subject}</p>
        </div>
        <StatusBadge status={exam.phase} />
      </div>
      {exam.description && <p className="mb-3 line-clamp-2 text-sm text-slate-600">{exam.description}</p>}
      <dl className="mb-4 space-y-1 text-sm text-slate-600">
        <div className="flex justify-between"><dt>Opens</dt><dd>{fmtDate(exam.startDate)}</dd></div>
        <div className="flex justify-between"><dt>Closes</dt><dd>{fmtDate(exam.endDate)}</dd></div>
        <div className="flex justify-between"><dt>Duration</dt><dd>{exam.duration} min</dd></div>
        <div className="flex justify-between"><dt>Total marks</dt><dd>{fmtNum(exam.totalMarks)}</dd></div>
        <div className="flex justify-between"><dt>Attempts used</dt><dd>{exam.attemptsUsed} / {exam.maxAttempts}</dd></div>
      </dl>
      <div className="mt-auto">{action}</div>
    </div>
  );
}

export default function StudentDashboardPage() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useFetch(async () => (await api.get('/student/exams')).data.data, []);

  const live = (data || []).filter((e) => e.phase === 'live');
  const upcoming = (data || []).filter((e) => e.phase === 'upcoming');
  const ended = (data || []).filter((e) => e.phase === 'ended');
  const completed = (data || []).filter((e) => e.attemptsUsed > 0).length;

  const section = (title, list) => list.length > 0 && (
    <section className="mb-8">
      <h2 className="mb-3 text-lg font-semibold">{title}</h2>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{list.map((e) => <ExamCard key={e.id} exam={e} />)}</div>
    </section>
  );

  return (
    <>
      <PageHeader title={`Hello, ${user.name.split(' ')[0]}`} subtitle="Your assigned examinations." />
      {loading && !data && <PageLoader />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {data && (
        <>
          <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Available now" value={live.length} icon={Clock} tone="emerald" />
            <StatCard label="Upcoming" value={upcoming.length} icon={CalendarClock} tone="sky" />
            <StatCard label="Attempted" value={completed} icon={CheckCircle2} tone="indigo" />
            <StatCard label="Total assigned" value={data.length} icon={ClipboardList} tone="amber" />
          </div>
          {data.length === 0 && (
            <EmptyState title="No examinations assigned yet" hint="When your teacher publishes an examination for your class it will appear here. If you are not in a class yet, ask your administrator to add you." />
          )}
          {section('Available now', live)}
          {section('Upcoming', upcoming)}
          {section('Past examinations', ended)}
        </>
      )}
    </>
  );
}
