import { useState } from 'react';
import { Field, PageHeader, Spinner, StatusBadge } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import useFetch from '../hooks/useFetch.js';
import { api, errMsg, fieldErrors } from '../services/api.js';
import { fmtDay } from '../utils/format.js';

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const toast = useToast();
  const [profile, setProfile] = useState({ name: user.name, rollNumber: user.rollNumber || '' });
  const [pwd, setPwd] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [pErr, setPErr] = useState({});
  const [wErr, setWErr] = useState({});
  const [busy, setBusy] = useState('');
  const classes = useFetch(async () => (user.role === 'student' ? (await api.get('/student/classes')).data.data : []), [user.role]);

  const saveProfile = async (e) => {
    e.preventDefault();
    if (profile.name.trim().length < 2) { setPErr({ name: 'Enter your name' }); return; }
    setPErr({});
    setBusy('profile');
    try {
      const body = { name: profile.name.trim() };
      if (user.role === 'student' && profile.rollNumber.trim()) body.rollNumber = profile.rollNumber.trim();
      const res = await api.put('/auth/profile', body);
      updateUser(res.data.user);
      toast.success('Profile updated');
    } catch (err) { setPErr(fieldErrors(err)); toast.error(errMsg(err)); } finally { setBusy(''); }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    const next = {};
    if (!pwd.currentPassword) next.currentPassword = 'Enter your current password';
    if (pwd.newPassword.length < 8 || !/[A-Za-z]/.test(pwd.newPassword) || !/[0-9]/.test(pwd.newPassword)) next.newPassword = 'At least 8 characters with a letter and a number';
    if (pwd.confirm !== pwd.newPassword) next.confirm = 'Passwords do not match';
    setWErr(next);
    if (Object.keys(next).length) return;
    setBusy('password');
    try {
      await api.put('/auth/change-password', { currentPassword: pwd.currentPassword, newPassword: pwd.newPassword });
      toast.success('Password changed');
      setPwd({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (err) { setWErr(fieldErrors(err)); toast.error(errMsg(err)); } finally { setBusy(''); }
  };

  return (
    <>
      <PageHeader title="Profile & settings" />
      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={saveProfile} className="card space-y-4 p-6" noValidate>
          <div className="flex items-center justify-between"><h2 className="font-semibold">Profile</h2><StatusBadge status={user.role} /></div>
          <Field label="Email"><input className="input" value={user.email} disabled /></Field>
          <Field label="Full name" error={pErr.name} required><input className={`input ${pErr.name ? 'input-error' : ''}`} value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} /></Field>
          {user.role === 'student' && <Field label="Roll number" error={pErr.rollNumber}><input className="input" value={profile.rollNumber} onChange={(e) => setProfile({ ...profile, rollNumber: e.target.value })} /></Field>}
          <p className="text-xs text-slate-500">Member since {fmtDay(user.createdAt)}</p>
          {user.role === 'student' && (
            <div><p className="mb-1 text-sm font-medium text-slate-700">My classes</p>
              {classes.data?.length ? <div className="flex flex-wrap gap-2">{classes.data.map((c) => <span key={c._id} className="badge bg-indigo-100 text-indigo-800">{c.name}</span>)}</div> : <p className="text-sm text-slate-500">You are not in any class yet.</p>}
            </div>
          )}
          <button className="btn-primary" disabled={busy === 'profile'}>{busy === 'profile' && <Spinner className="h-4 w-4 text-white" />} Save profile</button>
        </form>

        <form onSubmit={changePassword} className="card h-fit space-y-4 p-6" noValidate>
          <h2 className="font-semibold">Change password</h2>
          <Field label="Current password" error={wErr.currentPassword} required><input className={`input ${wErr.currentPassword ? 'input-error' : ''}`} type="password" autoComplete="current-password" value={pwd.currentPassword} onChange={(e) => setPwd({ ...pwd, currentPassword: e.target.value })} /></Field>
          <Field label="New password" error={wErr.newPassword} required><input className={`input ${wErr.newPassword ? 'input-error' : ''}`} type="password" autoComplete="new-password" value={pwd.newPassword} onChange={(e) => setPwd({ ...pwd, newPassword: e.target.value })} /></Field>
          <Field label="Confirm new password" error={wErr.confirm} required><input className={`input ${wErr.confirm ? 'input-error' : ''}`} type="password" autoComplete="new-password" value={pwd.confirm} onChange={(e) => setPwd({ ...pwd, confirm: e.target.value })} /></Field>
          <button className="btn-primary" disabled={busy === 'password'}>{busy === 'password' && <Spinner className="h-4 w-4 text-white" />} Update password</button>
        </form>
      </div>
    </>
  );
}
