import { Link } from 'react-router-dom';
import { GraduationCap } from 'lucide-react';

export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-gradient-to-br from-indigo-700 via-indigo-600 to-violet-600 p-12 text-white lg:flex">
        <Link to="/" className="flex items-center gap-2 text-xl font-bold"><GraduationCap className="h-7 w-7" /> ExamHub</Link>
        <div>
          <h2 className="text-3xl font-bold leading-tight">Fair, timed and secure online examinations.</h2>
          <p className="mt-4 max-w-md text-indigo-100">Server-controlled timers, automatic evaluation for objective questions, and a clean workflow for teachers to grade descriptive answers.</p>
        </div>
        <p className="text-sm text-indigo-200">Online Examination &amp; Assessment Platform</p>
      </div>
      <div className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <Link to="/" className="mb-8 flex items-center gap-2 text-lg font-bold text-indigo-700 lg:hidden"><GraduationCap className="h-6 w-6" /> ExamHub</Link>
          <h1 className="text-2xl font-bold">{title}</h1>
          <p className="mb-6 mt-1 text-sm text-slate-500">{subtitle}</p>
          {children}
          {footer && <div className="mt-6 text-center text-sm text-slate-500">{footer}</div>}
        </div>
      </div>
    </div>
  );
}
