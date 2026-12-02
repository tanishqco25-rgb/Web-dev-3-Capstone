import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import QuestionForm from '../components/QuestionForm.jsx';
import { ErrorBox, PageHeader, PageLoader } from '../components/ui.jsx';
import { useToast } from '../context/ToastContext.jsx';
import useFetch from '../hooks/useFetch.js';
import { api, errMsg, fieldErrors } from '../services/api.js';

export default function EditQuestionPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [serverErrors, setServerErrors] = useState({});
  const { data, loading, error, reload } = useFetch(async () => (await api.get(`/questions/${id}`)).data.data, [id]);

  const submit = async (payload) => {
    try {
      await api.put(`/questions/${id}`, payload);
      toast.success('Question updated');
      navigate('/teacher/questions');
    } catch (err) {
      setServerErrors(fieldErrors(err));
      toast.error(errMsg(err));
    }
  };

  return (
    <>
      <Link to="/teacher/questions" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700"><ArrowLeft className="h-4 w-4" /> Question bank</Link>
      <PageHeader title="Edit question" />
      {loading && <PageLoader />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {data && <QuestionForm initial={data} onSubmit={submit} submitLabel="Update question" serverErrors={serverErrors} />}
    </>
  );
}
