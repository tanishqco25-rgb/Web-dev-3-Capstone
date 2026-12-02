import { Link } from 'react-router-dom';
import { BarChart3, ClipboardCheck, Clock, GraduationCap, HelpCircle, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { ROLE_HOME } from '../utils/format.js';

const FEATURES = [
  [Clock, 'Server-timed exams', 'The deadline lives on the server. Refresh, reconnect or close the tab: your time and saved answers stay intact.'],
  [HelpCircle, 'Flexible question bank', 'MCQ, True/False and short-answer questions with subjects, topics, difficulty and marks.'],
  [ClipboardCheck, 'Automatic + manual grading', 'Objective answers are scored instantly, with optional negative marking. Teachers grade descriptive answers.'],
  [BarChart3, 'Actionable analytics', 'Score distribution, question-wise accuracy, subject-wise performance and downloadable reports.'],
  [ShieldCheck, 'Role-based security', 'JWT authentication, hashed passwords, ownership checks and a full audit trail of important actions.'],
  [GraduationCap, 'Built for classes', 'Admins organise students into classes; teachers assign and schedule exams for them.'],
];

export default function LandingPage() {
  const { user } = useAuth();
  return (
    <div className="min-h-screen bg-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2 text-xl font-bold text-indigo-700"><GraduationCap className="h-6 w-6" /> ExamHub</div>
        <div className="flex gap-2">
          {user ? (
            <Link to={ROLE_HOME[user.role]} className="btn-primary">Go to dashboard</Link>
          ) : (
            <>
              <Link to="/login" className="btn-ghost">Log in</Link>
              <Link to="/register" className="btn-primary">Student sign up</Link>
            </>
          )}
        </div>
      </header>

      <section className="bg-gradient-to-b from-indigo-50 to-white">
        <div className="mx-auto max-w-4xl px-6 py-20 text-center">
          <span className="badge bg-indigo-100 text-indigo-700">Online Examination &amp; Assessment Platform</span>
          <h1 className="mt-5 text-4xl font-extrabold tracking-tight sm:text-5xl">Run exams that are fair, timed and effortless to grade</h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-600">Create question banks, schedule examinations for your classes, let students take them with a reliable countdown, and see results and analytics the moment grading completes.</p>
          <div className="mt-8 flex justify-center gap-3">
            <Link to={user ? ROLE_HOME[user.role] : '/register'} className="btn-primary px-6 py-3">{user ? 'Open dashboard' : 'Get started'}</Link>
            {!user && <Link to="/login" className="btn-secondary px-6 py-3">I already have an account</Link>}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-16">
        <h2 className="mb-10 text-center text-2xl font-bold">Everything an examination needs</h2>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(([Icon, title, text]) => (
            <div key={title} className="card p-6">
              <div className="mb-4 inline-flex rounded-xl bg-indigo-50 p-3 text-indigo-600"><Icon className="h-6 w-6" /></div>
              <h3 className="font-semibold">{title}</h3>
              <p className="mt-2 text-sm text-slate-600">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-t border-slate-100 bg-slate-50">
        <div className="mx-auto grid max-w-6xl gap-6 px-6 py-14 md:grid-cols-3">
          {[
            ['Admins', 'Manage users, roles, classes and monitor every examination and attempt.'],
            ['Teachers', 'Build question banks, design exams, publish them and evaluate answers.'],
            ['Students', 'View assigned exams, take them with a live timer and track performance.'],
          ].map(([role, text]) => (
            <div key={role}>
              <h3 className="font-semibold text-indigo-700">{role}</h3>
              <p className="mt-1 text-sm text-slate-600">{text}</p>
            </div>
          ))}
        </div>
      </section>
      <footer className="py-6 text-center text-sm text-slate-400">ExamHub - College Capstone Project</footer>
    </div>
  );
}
