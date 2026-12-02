import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './routes/ProtectedRoute.jsx';
import AppLayout from './layouts/AppLayout.jsx';
import LandingPage from './pages/LandingPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import AdminDashboardPage from './pages/AdminDashboardPage.jsx';
import UserManagementPage from './pages/UserManagementPage.jsx';
import ClassManagementPage from './pages/ClassManagementPage.jsx';
import AuditLogsPage from './pages/AuditLogsPage.jsx';
import AdminAttemptsPage from './pages/AdminAttemptsPage.jsx';
import TeacherDashboardPage from './pages/TeacherDashboardPage.jsx';
import QuestionBankPage from './pages/QuestionBankPage.jsx';
import AddQuestionPage from './pages/AddQuestionPage.jsx';
import EditQuestionPage from './pages/EditQuestionPage.jsx';
import ExamBuilderPage from './pages/ExamBuilderPage.jsx';
import ExamSchedulePage from './pages/ExamSchedulePage.jsx';
import EvaluationPage from './pages/EvaluationPage.jsx';
import EvaluationAttemptPage from './pages/EvaluationAttemptPage.jsx';
import AnalyticsPage from './pages/AnalyticsPage.jsx';
import StudentDashboardPage from './pages/StudentDashboardPage.jsx';
import ExamInstructionsPage from './pages/ExamInstructionsPage.jsx';
import LiveExamPage from './pages/LiveExamPage.jsx';
import SubmissionPage from './pages/SubmissionPage.jsx';
import ResultsPage from './pages/ResultsPage.jsx';
import ResultDetailPage from './pages/ResultDetailPage.jsx';
import StudentAnalyticsPage from './pages/StudentAnalyticsPage.jsx';

// Pages shared by teachers and admins (paths are identical under /teacher and /admin)
const staffPages = (prefix) => [
  <Route key={`${prefix}-exams`} path="exams" element={<ExamSchedulePage />} />,
  <Route key={`${prefix}-exams-new`} path="exams/new" element={<ExamBuilderPage />} />,
  <Route key={`${prefix}-exams-edit`} path="exams/:id/edit" element={<ExamBuilderPage />} />,
  <Route key={`${prefix}-eval`} path="evaluations" element={<EvaluationPage />} />,
  <Route key={`${prefix}-eval-attempt`} path="evaluations/:attemptId" element={<EvaluationAttemptPage />} />,
  <Route key={`${prefix}-analytics`} path="analytics" element={<AnalyticsPage />} />,
  <Route key={`${prefix}-analytics-exam`} path="analytics/:examId" element={<AnalyticsPage />} />,
];

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      {/* Full-screen live examination (no sidebar) */}
      <Route path="/student/attempt/:attemptId" element={<ProtectedRoute roles={['student']}><LiveExamPage /></ProtectedRoute>} />

      <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
        <Route path="/profile" element={<ProfilePage />} />

        <Route path="/admin" element={<ProtectedRoute roles={['admin']} />}>
          <Route index element={<AdminDashboardPage />} />
          <Route path="users" element={<UserManagementPage />} />
          <Route path="classes" element={<ClassManagementPage />} />
          <Route path="attempts" element={<AdminAttemptsPage />} />
          <Route path="audit-logs" element={<AuditLogsPage />} />
          {staffPages('admin')}
        </Route>

        <Route path="/teacher" element={<ProtectedRoute roles={['teacher']} />}>
          <Route index element={<TeacherDashboardPage />} />
          <Route path="questions" element={<QuestionBankPage />} />
          <Route path="questions/new" element={<AddQuestionPage />} />
          <Route path="questions/:id/edit" element={<EditQuestionPage />} />
          {staffPages('teacher')}
        </Route>

        <Route path="/student" element={<ProtectedRoute roles={['student']} />}>
          <Route index element={<StudentDashboardPage />} />
          <Route path="exams/:id/instructions" element={<ExamInstructionsPage />} />
          <Route path="submitted/:attemptId" element={<SubmissionPage />} />
          <Route path="results" element={<ResultsPage />} />
          <Route path="results/:attemptId" element={<ResultDetailPage />} />
          <Route path="analytics" element={<StudentAnalyticsPage />} />
        </Route>
      </Route>

      <Route path="/home" element={<Navigate to="/" replace />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
