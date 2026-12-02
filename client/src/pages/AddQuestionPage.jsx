import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import QuestionForm from '../components/QuestionForm.jsx';
import { PageHeader } from '../components/ui.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api, errMsg, fieldErrors } from '../services/api.js';

export default function AddQuestionPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [serverErrors, setServerErrors] = useState({});

  const submit = async (payload) => {
    try {
      await api.post('/questions', payload);
      toast.success('Question added to the bank');
      navigate('/teacher/questions');
    } catch (err) {
      setServerErrors(fieldErrors(err));
      toast.error(errMsg(err));
    }
  };

  return (
    <>
      <Link to="/teacher/questions" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700"><ArrowLeft className="h-4 w-4" /> Question bank</Link>
      <PageHeader title="Add question" subtitle="Create a new question for your bank." />
      <QuestionForm onSubmit={submit} submitLabel="Save question" serverErrors={serverErrors} />
    </>
  );
}
