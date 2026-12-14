import { AlertTriangle, BookOpen, Calendar, CheckCircle2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { DashboardLayout } from '../../components/layout/DashboardLayout.tsx';
import { StatusBadge } from '../../components/ui/StatusBadge.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { useLanguage } from '../../i18n/LanguageContext.tsx';
import { apiRequest } from '../../services/api.ts';
import type { AttendanceStatus } from '../../types/index.ts';

interface StudentReportData {
  student: { id: string; name: string; email: string; rollNo: string };
  classes: Array<{ id: string; name: string; section: string; academicYear: string }>;
  month: string;
  threshold: number;
  instituteName: string;
  isBelowThreshold: boolean;
  overall: {
    present: number;
    late: number;
    absent: number;
    leave: number;
    totalClasses: number;
    percentage: number;
  };
  monthly: {
    present: number;
    late: number;
    absent: number;
    leave: number;
    totalClasses: number;
    percentage: number;
  };
  bySubject: Array<{
    subjectId: string;
    name: string;
    code: string;
    present: number;
    late: number;
    absent: number;
    leave: number;
    totalClasses: number;
    percentage: number;
    belowThreshold: boolean;
  }>;
  calendar: Array<{
    id: string;
    date: string;
    status: AttendanceStatus;
    remarks: string;
    subjectName: string;
    subjectCode: string;
  }>;
}

function getCurrentMonthStr() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function StudentDashboard() {
  const { t } = useLanguage();
  const { showToast } = useToast();

  const [month, setMonth] = useState(getCurrentMonthStr());
  const [report, setReport] = useState<StudentReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ data: StudentReportData }>(
        `/api/reports/by-student/me?month=${encodeURIComponent(month)}`
      );
      setReport(res.data);
      setSelectedDay(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load attendance report', 'error');
    } finally {
      setLoading(false);
    }
  }, [month, showToast]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  // Build calendar cells for selected YYYY-MM
  const calendarDays = useMemo(() => {
    const [yStr, mStr] = month.split('-');
    const year = Number(yStr);
    const mon = Number(mStr);
    if (!year || !mon) return [];

    const firstWeekday = new Date(year, mon - 1, 1).getDay(); // 0=Sun
    const daysInMonth = new Date(year, mon, 0).getDate();

    const byDate = new Map<string, StudentReportData['calendar']>();
    for (const entry of report?.calendar || []) {
      const list = byDate.get(entry.date) || [];
      list.push(entry);
      byDate.set(entry.date, list);
    }

    const cells: Array<{
      day: number | null;
      dateStr: string | null;
      records: StudentReportData['calendar'];
    }> = [];

    for (let i = 0; i < firstWeekday; i++) {
      cells.push({ day: null, dateStr: null, records: [] });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${yStr}-${mStr}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, dateStr, records: byDate.get(dateStr) || [] });
    }
    return cells;
  }, [month, report]);

  const selectedDayRecords = useMemo(() => {
    if (!selectedDay || !report) return [];
    return report.calendar.filter((c) => c.date === selectedDay);
  }, [selectedDay, report]);

  const getCellStyle = (records: StudentReportData['calendar']) => {
    if (records.length === 0) {
      return 'border-slate-100 dark:border-slate-800/80 bg-slate-50/40 dark:bg-slate-800/20 text-slate-500 dark:text-slate-400';
    }
    const hasAbsent = records.some((r) => r.status === 'absent');
    const hasLate = records.some((r) => r.status === 'late');
    const hasLeave = records.some((r) => r.status === 'leave');

    if (hasAbsent) {
      return 'border-rose-200 dark:border-rose-800/80 bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200';
    }
    if (hasLate) {
      return 'border-amber-200 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200';
    }
    if (hasLeave) {
      return 'border-violet-200 dark:border-violet-800/80 bg-violet-50 dark:bg-violet-950/50 text-violet-800 dark:text-violet-200';
    }
    return 'border-emerald-200 dark:border-emerald-800/80 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200';
  };

  return (
    <DashboardLayout title={t.myAttendance}>
      <div className="space-y-6">
        {/* Header Summary */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              {report?.student.name || t.myAttendance}
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {report?.student.rollNo ? (
                <span className="font-mono">{report.student.rollNo}</span>
              ) : null}
              {report?.classes && report.classes.length > 0 && (
                <>
                  <span className="mx-1.5" aria-hidden="true">
                    ·
                  </span>
                  <span>
                    {report.classes.map((c) => `${c.name} (${c.section})`).join(', ')}
                  </span>
                </>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.month}
            </label>
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm font-mono"
            />
          </div>
        </div>

        {/* Below Threshold Warning Banner */}
        {report?.isBelowThreshold && (
          <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 p-4 sm:p-5 flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-rose-900 dark:text-rose-100">
                {t.thresholdWarningTitle}
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-rose-700 dark:text-rose-300">
                {t.thresholdWarningBody} Current overall attendance:{' '}
                <span className="font-mono font-semibold">
                  {report.overall.percentage}%
                </span>{' '}
                (Required: <span className="font-mono">{report.threshold}%</span>).
              </p>
            </div>
          </div>
        )}

        {/* KPI Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t.overallAttendance}
              </span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <p
              className={`mt-2 text-2xl font-bold tabular-nums font-mono ${
                report?.isBelowThreshold
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {loading
                ? '—'
                : report && report.overall.totalClasses > 0
                  ? `${report.overall.percentage}%`
                  : 'N/A'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Target ≥ {report?.threshold ?? 75}% · {report?.overall.totalClasses ?? 0} total classes
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t.monthlyAttendance} ({month})
              </span>
              <Calendar className="h-4 w-4 text-violet-600 dark:text-violet-400" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white tabular-nums font-mono">
              {loading
                ? '—'
                : report && report.monthly.totalClasses > 0
                  ? `${report.monthly.percentage}%`
                  : 'N/A'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {report?.monthly.present ?? 0} {t.present} · {report?.monthly.absent ?? 0} {t.absent}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Enrolled Subjects
              </span>
              <BookOpen className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white tabular-nums font-mono">
              {loading ? '—' : String(report?.bySubject.length ?? 0)}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {report?.overall.late ?? 0} {t.late} · {report?.overall.leave ?? 0} {t.leave}
            </p>
          </div>
        </div>

        {/* Calendar + Subject Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Color-Coded Attendance Calendar */}
          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                {t.calendarTitle}
              </h2>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                  {t.present}
                </span>
                <span className="text-amber-600 dark:text-amber-400 font-medium">{t.late}</span>
                <span className="text-violet-600 dark:text-violet-400 font-medium">{t.leave}</span>
                <span className="text-rose-600 dark:text-rose-400 font-medium">{t.absent}</span>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-medium text-slate-400">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {calendarDays.map((cell, idx) =>
                cell.day === null ? (
                  <div key={`empty-${idx}`} className="h-12 sm:h-14" />
                ) : (
                  <button
                    key={cell.dateStr}
                    type="button"
                    onClick={() => setSelectedDay(cell.dateStr)}
                    className={`h-12 sm:h-14 rounded-lg border p-1.5 flex flex-col items-start justify-between text-start transition-transform hover:scale-[1.02] ${getCellStyle(
                      cell.records
                    )} ${
                      selectedDay === cell.dateStr
                        ? 'ring-2 ring-emerald-600 dark:ring-emerald-400'
                        : ''
                    }`}
                  >
                    <span className="font-mono text-xs font-semibold tabular-nums">
                      {cell.day}
                    </span>
                    {cell.records.length > 0 && (
                      <span className="text-[10px] leading-none font-medium truncate w-full">
                        {cell.records.length === 1
                          ? cell.records[0].status
                          : `${cell.records.length} cls`}
                      </span>
                    )}
                  </button>
                )
              )}
            </div>

            {selectedDay && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 font-mono">
                  {selectedDay}
                </p>
                {selectedDayRecords.length === 0 ? (
                  <p className="text-xs text-slate-500">No classes marked on this date.</p>
                ) : (
                  <div className="space-y-1.5">
                    {selectedDayRecords.map((rec) => (
                      <div
                        key={rec.id}
                        className="flex items-center justify-between gap-2 text-xs py-1"
                      >
                        <div>
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            {rec.subjectCode} · {rec.subjectName}
                          </span>
                          {rec.remarks && (
                            <span className="ms-2 text-slate-500">({rec.remarks})</span>
                          )}
                        </div>
                        <StatusBadge status={rec.status} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Subject-Wise Breakdown */}
          <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              {t.subjectWise}
            </h2>

            {loading ? (
              <p className="text-sm text-slate-400">{t.loading}</p>
            ) : !report || report.bySubject.length === 0 ? (
              <p className="text-sm text-slate-500">{t.noRecords}</p>
            ) : (
              <div className="space-y-4">
                {report.bySubject.map((sub) => (
                  <div
                    key={sub.subjectId}
                    className="space-y-1.5 pb-3 border-b border-slate-100 dark:border-slate-800 last:border-b-0 last:pb-0"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {sub.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                          {sub.code} · {sub.present + sub.late}/{sub.totalClasses} attended
                        </p>
                      </div>
                      <span
                        className={`font-mono text-sm font-semibold tabular-nums shrink-0 ${
                          sub.belowThreshold
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {sub.totalClasses > 0 ? `${sub.percentage}%` : 'N/A'}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          sub.belowThreshold ? 'bg-rose-500' : 'bg-emerald-600'
                        }`}
                        style={{
                          width: `${
                            sub.totalClasses > 0 ? Math.min(100, sub.percentage) : 0
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
