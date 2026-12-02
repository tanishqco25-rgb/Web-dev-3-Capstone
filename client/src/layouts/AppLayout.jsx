import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity, BarChart3, CalendarClock, ClipboardCheck, GraduationCap, HelpCircle, LayoutDashboard, LogOut,
  Menu, School, ScrollText, Trophy, UserCircle, Users, X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { StatusBadge } from '../components/ui.jsx';

const NAV = {
  admin: [
    ['/admin', 'Dashboard', LayoutDashboard, true],
    ['/admin/users', 'Users', Users],
    ['/admin/classes', 'Classes & Groups', School],
    ['/admin/exams', 'Examinations', CalendarClock],
    ['/admin/attempts', 'Attempts', Activity],
    ['/admin/analytics', 'Analytics & Reports', BarChart3],
    ['/admin/audit-logs', 'Audit Logs', ScrollText],
    ['/profile', 'Profile & Settings', UserCircle],
  ],
  teacher: [
    ['/teacher', 'Dashboard', LayoutDashboard, true],
    ['/teacher/questions', 'Question Bank', HelpCircle],
    ['/teacher/exams', 'Exams & Schedule', CalendarClock],
    ['/teacher/evaluations', 'Evaluation', ClipboardCheck],
    ['/teacher/analytics', 'Analytics & Reports', BarChart3],
    ['/profile', 'Profile & Settings', UserCircle],
  ],
  student: [
    ['/student', 'My Exams', LayoutDashboard, true],
    ['/student/results', 'Results', Trophy],
    ['/student/analytics', 'Performance', BarChart3],
    ['/profile', 'Profile & Settings', UserCircle],
  ],
};

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const signOut = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const sidebar = (
    <nav className="flex h-full flex-col bg-slate-900 text-slate-300">
      <div className="flex items-center gap-2 px-5 py-5 text-white">
        <div className="rounded-lg bg-indigo-600 p-1.5"><GraduationCap className="h-5 w-5" /></div>
        <span className="text-lg font-bold tracking-tight">ExamHub</span>
      </div>
      <ul className="flex-1 space-y-1 px-3">
        {NAV[user.role].map(([to, label, Icon, end]) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end}
              onClick={() => setOpen(false)}
              className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-indigo-600 text-white' : 'hover:bg-slate-800 hover:text-white'}`}
            >
              <Icon className="h-4 w-4" /> {label}
            </NavLink>
          </li>
        ))}
      </ul>
      <div className="border-t border-slate-800 p-4">
        <p className="truncate text-sm font-medium text-white">{user.name}</p>
        <p className="mb-3 truncate text-xs text-slate-400">{user.email}</p>
        <button onClick={signOut} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-slate-800 hover:text-white">
          <LogOut className="h-4 w-4" /> Log out
        </button>
      </div>
    </nav>
  );

  return (
    <div className="min-h-screen lg:pl-64">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{sidebar}</aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64">{sidebar}</aside>
          <button className="absolute right-4 top-4 text-white" onClick={() => setOpen(false)} aria-label="Close menu"><X className="h-6 w-6" /></button>
        </div>
      )}

      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur sm:px-8">
        <button className="rounded-lg p-2 hover:bg-slate-100 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="h-5 w-5" /></button>
        <div className="hidden text-sm text-slate-500 lg:block">Online Examination &amp; Assessment Platform</div>
        <div className="flex items-center gap-3 text-sm">
          <StatusBadge status={user.role} />
          <span className="hidden font-medium sm:inline">{user.name}</span>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-8"><Outlet /></main>
    </div>
  );
}
