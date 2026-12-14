import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { getHomePathForRole, ProtectedRoute } from './components/layout/ProtectedRoute.tsx';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { ThemeProvider } from './context/ThemeContext.tsx';
import { ToastProvider } from './context/ToastContext.tsx';
import { LanguageProvider } from './i18n/LanguageContext.tsx';
import { AdminDashboard } from './pages/admin/AdminDashboard.tsx';
import { ClassesSubjectsPage } from './pages/admin/ClassesSubjectsPage.tsx';
import { ReportsPage } from './pages/admin/ReportsPage.tsx';
import { TeacherAttendancePage } from './pages/admin/TeacherAttendancePage.tsx';
import { UsersManagement } from './pages/admin/UsersManagement.tsx';
import { LoginPage } from './pages/LoginPage.tsx';
import { StudentDashboard } from './pages/student/StudentDashboard.tsx';
import { ClassHistoryPage } from './pages/teacher/ClassHistoryPage.tsx';
import { MarkAttendancePage } from './pages/teacher/MarkAttendancePage.tsx';
import { TeacherDashboard } from './pages/teacher/TeacherDashboard.tsx';

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="h-8 w-8 rounded-full border-2 border-emerald-600 border-t-transparent animate-spin" />
      </div>
    );
  }
  return <Navigate to={user ? getHomePathForRole(user.role) : '/login'} replace />;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/" element={<RootRedirect />} />

      {/* Admin Routes */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/users"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <UsersManagement />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/academics"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <ClassesSubjectsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/mark-attendance"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <MarkAttendancePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/teacher-attendance"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <TeacherAttendancePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/reports"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <ReportsPage />
          </ProtectedRoute>
        }
      />

      {/* Teacher Routes */}
      <Route
        path="/teacher"
        element={
          <ProtectedRoute allowedRoles={['teacher']}>
            <TeacherDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/teacher/mark"
        element={
          <ProtectedRoute allowedRoles={['teacher']}>
            <MarkAttendancePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/teacher/history"
        element={
          <ProtectedRoute allowedRoles={['teacher']}>
            <ClassHistoryPage />
          </ProtectedRoute>
        }
      />

      {/* Student Routes */}
      <Route
        path="/student"
        element={
          <ProtectedRoute allowedRoles={['student']}>
            <StudentDashboard />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<RootRedirect />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <AppRoutes />
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
