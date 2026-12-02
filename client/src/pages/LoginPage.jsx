import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import AuthShell from '../components/AuthShell.jsx';
import { Field, Spinner } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { errMsg } from '../services/api.js';
import { ROLE_HOME } from '../utils/format.js';

const DEMO = [
  ['Admin', 'admin@exam.com', 'Admin@123'],
  ['Teacher', 'teacher1@exam.com', 'Teacher@123'],
  ['Student', 'student1@exam.com', 'Student@123'],
];

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={ROLE_HOME[user.role]} replace />;

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!/^\S+@\S+\.\S+$/.test(form.email)) next.email = 'Enter a valid email address';
    if (!form.password) next.password = 'Password is required';
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      const u = await login(form.email.trim(), form.password);
      const from = location.state?.from;
      navigate(from && from.startsWith(`/${u.role}`) ? from : ROLE_HOME[u.role], { replace: true });
    } catch (err) {
      toast.error(errMsg(err, 'Login failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in to your account to continue."
      footer={<>New student? <Link to="/register" className="font-medium text-indigo-600 hover:underline">Create an account</Link></>}
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Email" error={errors.email} required>
          <input className={`input ${errors.email ? 'input-error' : ''}`} type="email" autoComplete="username" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </Field>
        <Field label="Password" error={errors.password} required>
          <input className={`input ${errors.password ? 'input-error' : ''}`} type="password" autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </Field>
        <button className="btn-primary w-full" disabled={busy}>{busy && <Spinner className="h-4 w-4 text-white" />} Log in</button>
      </form>

      <div className="mt-8 rounded-xl border border-dashed border-slate-300 p-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Demo accounts (after seeding)</p>
        <div className="flex flex-wrap gap-2">
          {DEMO.map(([role, email, password]) => (
            <button key={role} type="button" className="btn-secondary btn-sm" onClick={() => setForm({ email, password })}>{role}</button>
          ))}
        </div>
      </div>
    </AuthShell>
  );
}
