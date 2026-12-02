import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import AuthShell from '../components/AuthShell.jsx';
import { Field, Spinner } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { errMsg, fieldErrors } from '../services/api.js';
import { ROLE_HOME } from '../utils/format.js';

export default function RegisterPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState({ name: '', email: '', rollNumber: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={ROLE_HOME[user.role]} replace />;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (form.name.trim().length < 2) next.name = 'Enter your full name';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) next.email = 'Enter a valid email address';
    if (form.password.length < 8) next.password = 'At least 8 characters';
    else if (!/[A-Za-z]/.test(form.password) || !/[0-9]/.test(form.password)) next.password = 'Must contain a letter and a number';
    if (form.confirm !== form.password) next.confirm = 'Passwords do not match';
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      const payload = { name: form.name.trim(), email: form.email.trim(), password: form.password };
      if (form.rollNumber.trim()) payload.rollNumber = form.rollNumber.trim();
      const u = await register(payload);
      toast.success('Account created. Ask your administrator to add you to a class to see exams.');
      navigate(ROLE_HOME[u.role], { replace: true });
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const cls = (k) => `input ${errors[k] ? 'input-error' : ''}`;
  return (
    <AuthShell
      title="Create your student account"
      subtitle="Teachers and administrators are added by an admin."
      footer={<>Already registered? <Link to="/login" className="font-medium text-indigo-600 hover:underline">Log in</Link></>}
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Full name" error={errors.name} required><input className={cls('name')} value={form.name} onChange={set('name')} autoComplete="name" /></Field>
        <Field label="Email" error={errors.email} required><input className={cls('email')} type="email" value={form.email} onChange={set('email')} autoComplete="email" /></Field>
        <Field label="Roll number" error={errors.rollNumber} hint="Optional"><input className={cls('rollNumber')} value={form.rollNumber} onChange={set('rollNumber')} /></Field>
        <Field label="Password" error={errors.password} hint="At least 8 characters with a letter and a number" required><input className={cls('password')} type="password" value={form.password} onChange={set('password')} autoComplete="new-password" /></Field>
        <Field label="Confirm password" error={errors.confirm} required><input className={cls('confirm')} type="password" value={form.confirm} onChange={set('confirm')} autoComplete="new-password" /></Field>
        <button className="btn-primary w-full" disabled={busy}>{busy && <Spinner className="h-4 w-4 text-white" />} Create account</button>
      </form>
    </AuthShell>
  );
}
