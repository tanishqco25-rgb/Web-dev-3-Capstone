import { useEffect, useState } from 'react';
import { Plus, Search, Users } from 'lucide-react';
import { ConfirmDialog, EmptyState, ErrorBox, Field, Modal, PageHeader, PageLoader, Pagination, Spinner, StatusBadge } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import useFetch from '../hooks/useFetch.js';
import { api, errMsg, fieldErrors } from '../services/api.js';
import { fmtDay } from '../utils/format.js';

const NEW_USER = { name: '', email: '', password: '', role: 'teacher', rollNumber: '' };

export default function UserManagementPage() {
  const { user: me } = useAuth();
  const toast = useToast();
  const [filters, setFilters] = useState({ search: '', role: '', isActive: '' });
  const [query, setQuery] = useState(filters);
  const [page, setPage] = useState(1);
  const [confirm, setConfirm] = useState(null); // { kind: 'role'|'status', user, value }
  const [busy, setBusy] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(NEW_USER);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    const t = setTimeout(() => { setQuery(filters); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [filters]);

  const { data, loading, error, reload } = useFetch(async () => {
    const params = Object.fromEntries(Object.entries({ ...query, page, limit: 15 }).filter(([, v]) => v !== ''));
    return (await api.get('/users', { params })).data;
  }, [query, page]);

  const apply = async () => {
    setBusy(true);
    try {
      if (confirm.kind === 'role') await api.patch(`/users/${confirm.user._id}/role`, { role: confirm.value });
      else await api.patch(`/users/${confirm.user._id}/status`, { isActive: confirm.value });
      toast.success('User updated');
      reload();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  };

  const create = async (e) => {
    e.preventDefault();
    const next = {};
    if (form.name.trim().length < 2) next.name = 'Enter a name';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) next.email = 'Enter a valid email';
    if (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/[0-9]/.test(form.password)) next.password = 'At least 8 characters with a letter and a number';
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      const payload = { ...form, name: form.name.trim(), email: form.email.trim() };
      if (!payload.rollNumber.trim()) delete payload.rollNumber;
      await api.post('/users', payload);
      toast.success('User created');
      setCreateOpen(false);
      setForm(NEW_USER);
      reload();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const setF = (k) => (e) => setFilters((f) => ({ ...f, [k]: e.target.value }));
  const cls = (k) => `input ${errors[k] ? 'input-error' : ''}`;

  return (
    <>
      <PageHeader title="User management" subtitle="Create users, assign roles and activate or deactivate accounts." actions={<button className="btn-primary" onClick={() => { setErrors({}); setCreateOpen(true); }}><Plus className="h-4 w-4" /> Add user</button>} />

      <div className="card mb-4 grid gap-3 p-4 sm:grid-cols-3">
        <div className="relative"><Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><input className="input pl-9" placeholder="Search name, email, roll no." value={filters.search} onChange={setF('search')} aria-label="Search users" /></div>
        <select className="input" value={filters.role} onChange={setF('role')} aria-label="Role"><option value="">All roles</option><option value="student">Students</option><option value="teacher">Teachers</option><option value="admin">Admins</option></select>
        <select className="input" value={filters.isActive} onChange={setF('isActive')} aria-label="Status"><option value="">Any status</option><option value="true">Active</option><option value="false">Inactive</option></select>
      </div>

      {error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <PageLoader />}
      {data && data.data.length === 0 && <EmptyState icon={Users} title="No users found" hint="Try different filters." />}
      {data && data.data.length > 0 && (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>User</th><th>Role</th><th>Status</th><th>Joined</th><th className="text-right">Actions</th></tr></thead>
              <tbody>
                {data.data.map((u) => {
                  const self = u._id === me._id;
                  return (
                    <tr key={u._id}>
                      <td><p className="font-medium">{u.name}{self && <span className="text-xs text-slate-400"> (you)</span>}</p><p className="text-xs text-slate-500">{u.email}{u.rollNumber ? ` | ${u.rollNumber}` : ''}</p></td>
                      <td>
                        <select className="input w-32 py-1" value={u.role} disabled={self} aria-label={`Role for ${u.name}`} onChange={(e) => setConfirm({ kind: 'role', user: u, value: e.target.value })}>
                          <option value="student">Student</option><option value="teacher">Teacher</option><option value="admin">Admin</option>
                        </select>
                      </td>
                      <td><StatusBadge status={u.isActive ? 'active' : 'inactive'} /></td>
                      <td className="whitespace-nowrap text-slate-600">{fmtDay(u.createdAt)}</td>
                      <td className="text-right">
                        <button className={u.isActive ? 'btn-secondary btn-sm' : 'btn-success btn-sm'} disabled={self} onClick={() => setConfirm({ kind: 'status', user: u, value: !u.isActive })}>{u.isActive ? 'Deactivate' : 'Activate'}</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} pages={data.pages} onChange={setPage} />
        </>
      )}

      <ConfirmDialog
        open={Boolean(confirm)} busy={busy} danger={confirm?.kind === 'status' && !confirm.value}
        title={confirm?.kind === 'role' ? 'Change role?' : confirm?.value ? 'Activate user?' : 'Deactivate user?'}
        confirmLabel="Confirm"
        message={confirm && (confirm.kind === 'role'
          ? <>Change <strong>{confirm.user.name}</strong> from {confirm.user.role} to <strong>{confirm.value}</strong>? Their permissions change immediately.</>
          : <>{confirm.value ? 'Allow' : 'Block'} <strong>{confirm.user.name}</strong> {confirm.value ? 'to log in again?' : 'from logging in? Existing sessions stop working immediately.'}</>)}
        onConfirm={apply} onCancel={() => setConfirm(null)}
      />

      <Modal open={createOpen} title="Add user" onClose={() => setCreateOpen(false)}>
        <form onSubmit={create} className="space-y-4" noValidate>
          <Field label="Full name" error={errors.name} required><input className={cls('name')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Email" error={errors.email} required><input className={cls('email')} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
          <Field label="Temporary password" error={errors.password} hint="At least 8 characters with a letter and a number" required><input className={cls('password')} type="text" autoComplete="off" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Role"><select className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}><option value="student">Student</option><option value="teacher">Teacher</option><option value="admin">Admin</option></select></Field>
            <Field label="Roll number"><input className="input" value={form.rollNumber} onChange={(e) => setForm({ ...form, rollNumber: e.target.value })} /></Field>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setCreateOpen(false)}>Cancel</button>
            <button className="btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4 text-white" />} Create user</button>
          </div>
        </form>
      </Modal>
    </>
  );
}
