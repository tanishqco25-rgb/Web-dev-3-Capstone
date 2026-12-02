import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Clock } from 'lucide-react';
import { ErrorBox, PageLoader } from '../components/ui.jsx';
import useFetch from '../hooks/useFetch.js';
import { api } from '../services/api.js';
import { fmtDate } from '../utils/format.js';

export default function SubmissionPage() {
  const { attemptId } = useParams();
  const { data, loading, error, reload } = useFetch(async () => (await api.get(`/student/results/${attemptId}`)).data.data, [attemptId]);

  if (loading && !data) return <PageLoader />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  const auto = data.submissionType === 'auto';

  return (
    <div className="mx-auto max-w-xl">
      <div className="card p-8 text-center">
        <div className={`mx-auto mb-4 inline-flex rounded-full p-4 ${auto ? 'bg-amber-100 text-amber-600' : 'bg-emerald-100 text-emerald-600'}`}>
          {auto ? <Clock className="h-10 w-10" /> : <CheckCircle2 className="h-10 w-10" />}
        </div>
        <h1 className="text-2xl font-bold">{auto ? 'Time is up. Your exam was submitted' : 'Examination submitted'}</h1>
        <p className="mt-2 text-slate-600">{data.title}</p>
        <dl className="mx-auto mt-6 max-w-xs space-y-2 text-left text-sm">
          <div className="flex justify-between"><dt className="text-slate-500">Submitted at</dt><dd className="font-medium">{fmtDate(data.submittedAt)}</dd></div>
          <div className="flex justify-between"><dt className="text-slate-500">Submission</dt><dd className="font-medium">{auto ? 'Automatic (timer ended)' : 'Manual'}</dd></div>
          <div className="flex justify-between"><dt className="text-slate-500">Attempt</dt><dd className="font-medium">#{data.attemptNumber}</dd></div>
        </dl>
        <p className="mt-6 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
          {data.resultVisible ? 'Your result is ready.' : `Your result is not available yet. ${data.resultNote || ''}`}
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link to="/student" className="btn-secondary">Back to my exams</Link>
          <Link to={data.resultVisible ? `/student/results/${attemptId}` : '/student/results'} className="btn-primary">{data.resultVisible ? 'View result' : 'My results'}</Link>
        </div>
      </div>
    </div>
  );
}
