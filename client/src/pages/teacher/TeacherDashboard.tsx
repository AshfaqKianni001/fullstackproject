import { ArrowRight, BookOpen, CalendarCheck, LogIn, LogOut } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { DashboardLayout } from '../../components/layout/DashboardLayout.tsx';
import { StatusBadge } from '../../components/ui/StatusBadge.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { useLanguage } from '../../i18n/LanguageContext.tsx';
import { apiRequest } from '../../services/api.ts';
import type { AttendanceStatus, SubjectItem } from '../../types/index.ts';

interface TeacherLog {
  id: string;
  date: string;
  status: AttendanceStatus;
  checkIn: string;
  checkOut: string;
}

export function TeacherDashboard() {
  const { t } = useLanguage();
  const { showToast } = useToast();

  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [logs, setLogs] = useState<TeacherLog[]>([]);
  const [todayDate, setTodayDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const [subRes, attRes] = await Promise.all([
        apiRequest<{ data: SubjectItem[] }>('/api/subjects?limit=100'),
        apiRequest<{ data: TeacherLog[]; today: string }>('/api/attendance/teachers?limit=10'),
      ]);
      setSubjects(subRes.data);
      setLogs(attRes.data);
      setTodayDate(attRes.today);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load dashboard', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const todayRecord = logs.find((l) => l.date === todayDate);

  const handleCheckIn = async () => {
    setChecking(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/attendance/teachers/check-in', {
        method: 'POST',
      });
      showToast(res.message, 'success');
      await loadDashboard();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Check-in failed', 'error');
    } finally {
      setChecking(false);
    }
  };

  const handleCheckOut = async () => {
    setChecking(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/attendance/teachers/check-out', {
        method: 'POST',
      });
      showToast(res.message, 'success');
      await loadDashboard();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Check-out failed', 'error');
    } finally {
      setChecking(false);
    }
  };

  return (
    <DashboardLayout title={t.dashboard}>
      <div className="space-y-6">
        {/* Teacher Check-In / Check-Out Card */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Teacher Attendance · <span className="font-mono">{todayDate || 'Today'}</span>
            </p>
            <h2 className="mt-1 text-lg font-semibold text-slate-900 dark:text-white">
              {todayRecord?.checkIn
                ? `Checked in at ${todayRecord.checkIn}${
                    todayRecord.checkOut ? ` · Checked out at ${todayRecord.checkOut}` : ''
                  }`
                : 'You have not checked in today'}
            </h2>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              disabled={checking || Boolean(todayRecord?.checkIn)}
              onClick={() => void handleCheckIn()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium disabled:opacity-50 whitespace-nowrap"
            >
              <LogIn className="h-4 w-4" />
              <span>{t.checkIn}</span>
            </button>
            <button
              type="button"
              disabled={checking || !todayRecord?.checkIn || Boolean(todayRecord?.checkOut)}
              onClick={() => void handleCheckOut()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-violet-300 dark:border-violet-700 text-violet-700 dark:text-violet-300 hover:bg-violet-50 dark:hover:bg-violet-950/40 text-sm font-medium disabled:opacity-50 whitespace-nowrap"
            >
              <LogOut className="h-4 w-4" />
              <span>{t.checkOut}</span>
            </button>
          </div>
        </div>

        {/* Assigned Classes & Subjects */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Today's Assigned Classes & Subjects
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {subjects.length} assigned
            </span>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-36 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse"
                />
              ))}
            </div>
          ) : subjects.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No classes or subjects have been assigned to your account yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {subjects.map((sub) => (
                <div
                  key={sub.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono font-semibold text-violet-600 dark:text-violet-400">
                        {sub.code}
                      </span>
                      <span>{sub.classInfo?.academicYear || ''}</span>
                    </div>
                    <h3 className="mt-1.5 text-base font-semibold text-slate-900 dark:text-white">
                      {sub.name}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <BookOpen className="h-3.5 w-3.5" />
                      <span>
                        {sub.classInfo
                          ? `${sub.classInfo.name} · Section ${sub.classInfo.section}`
                          : 'Unassigned class'}
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                    <Link
                      to={`/teacher/mark?subjectId=${sub.id}`}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap"
                    >
                      <CalendarCheck className="h-3.5 w-3.5" />
                      <span>{t.markAttendance}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    <Link
                      to={`/teacher/history?subjectId=${sub.id}`}
                      className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 whitespace-nowrap"
                    >
                      {t.classHistory}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Check-In Log */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Recent Check-In History
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
                  <th className="px-4 py-3 text-start text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {t.date}
                  </th>
                  <th className="px-4 py-3 text-start text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {t.status}
                  </th>
                  <th className="px-4 py-3 text-start text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {t.checkIn}
                  </th>
                  <th className="px-4 py-3 text-start text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {t.checkOut}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-xs text-slate-500">
                      No check-in history yet.
                    </td>
                  </tr>
                ) : (
                  logs.map((l) => (
                    <tr key={l.id}>
                      <td className="px-4 py-3 font-mono text-xs">{l.date}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={l.status} />
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">{l.checkIn || '—'}</td>
                      <td className="px-4 py-3 font-mono text-xs">{l.checkOut || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
