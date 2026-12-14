import { AlertTriangle, BookOpen, CheckCircle2, GraduationCap, Settings, Users } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DashboardLayout } from '../../components/layout/DashboardLayout.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { useLanguage } from '../../i18n/LanguageContext.tsx';
import { apiRequest } from '../../services/api.ts';

interface AdminOverviewData {
  today: string;
  threshold: number;
  instituteName: string;
  totals: {
    students: number;
    teachers: number;
    classes: number;
    subjects: number;
  };
  todayAttendance: {
    present: number;
    absent: number;
    late: number;
    leave: number;
    totalMarked: number;
    percentage: number;
    teachersCheckedIn: number;
  };
  trend: Array<{
    date: string;
    present: number;
    late: number;
    absent: number;
    leave: number;
    total: number;
    percentage: number;
  }>;
  belowThresholdStudents: Array<{
    studentId: string;
    name: string;
    email: string;
    rollNo: string;
    present: number;
    late: number;
    absent: number;
    leave: number;
    totalClasses: number;
    percentage: number;
  }>;
}

export function AdminDashboard() {
  const { t } = useLanguage();
  const { showToast } = useToast();
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [thresholdInput, setThresholdInput] = useState('75');
  const [instituteInput, setInstituteInput] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ data: AdminOverviewData }>('/api/reports/admin-overview');
      setData(res.data);
      setThresholdInput(String(res.data.threshold));
      setInstituteInput(res.data.instituteName);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load overview', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(thresholdInput);
    if (!Number.isFinite(numeric) || numeric < 0 || numeric > 100) {
      showToast('Threshold must be between 0 and 100', 'error');
      return;
    }
    setSavingSettings(true);
    try {
      await apiRequest('/api/settings', {
        method: 'PUT',
        body: {
          minAttendanceThreshold: numeric,
          instituteName: instituteInput.trim() || 'CampusPulse Institute',
        },
      });
      showToast('Threshold settings updated', 'success');
      await loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save settings', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <DashboardLayout title={t.dashboard}>
      <div className="space-y-6">
        {/* Top KPI Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            label={t.totalStudents}
            value={loading ? '—' : String(data?.totals.students ?? 0)}
            meta={loading ? '' : `${data?.belowThresholdStudents.length ?? 0} below threshold`}
            Icon={GraduationCap}
            accent="emerald"
          />
          <StatCard
            label={t.totalTeachers}
            value={loading ? '—' : String(data?.totals.teachers ?? 0)}
            meta={
              loading
                ? ''
                : `${data?.todayAttendance.teachersCheckedIn ?? 0} checked in today`
            }
            Icon={Users}
            accent="violet"
          />
          <StatCard
            label={t.totalClasses}
            value={loading ? '—' : String(data?.totals.classes ?? 0)}
            meta={loading ? '' : `${data?.totals.subjects ?? 0} active subjects`}
            Icon={BookOpen}
            accent="emerald"
          />
          <StatCard
            label={t.todayAttendance}
            value={
              loading
                ? '—'
                : data && data.todayAttendance.totalMarked > 0
                  ? `${data.todayAttendance.percentage}%`
                  : 'N/A'
            }
            meta={
              loading
                ? ''
                : `${data?.todayAttendance.totalMarked ?? 0} marked · ${data?.today ?? ''}`
            }
            Icon={CheckCircle2}
            accent="violet"
          />
        </div>

        {/* Threshold Settings & Quick Actions */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveSettings}
            className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Settings className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {t.settings}
                </h2>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {t.minimumThreshold}: {data?.threshold ?? 75}%
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Institute Name
                </label>
                <input
                  type="text"
                  value={instituteInput}
                  onChange={(e) => setInstituteInput(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  {t.minimumThreshold} (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={thresholdInput}
                  onChange={(e) => setThresholdInput(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingSettings}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                {savingSettings ? t.saving : t.save}
              </button>
            </div>
          </form>

          <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 flex flex-col justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Today's Breakdown
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Summary across all marked classes on {data?.today || 'today'}
              </p>

              <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3">
                  <span className="text-xs text-slate-500 dark:text-slate-400">{t.present}</span>
                  <p className="mt-1 text-lg font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {data?.todayAttendance.present ?? 0}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3">
                  <span className="text-xs text-slate-500 dark:text-slate-400">{t.absent}</span>
                  <p className="mt-1 text-lg font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                    {data?.todayAttendance.absent ?? 0}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3">
                  <span className="text-xs text-slate-500 dark:text-slate-400">{t.late}</span>
                  <p className="mt-1 text-lg font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                    {data?.todayAttendance.late ?? 0}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3">
                  <span className="text-xs text-slate-500 dark:text-slate-400">{t.leave}</span>
                  <p className="mt-1 text-lg font-semibold text-violet-600 dark:text-violet-400 tabular-nums">
                    {data?.todayAttendance.leave ?? 0}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              <Link
                to="/admin/teacher-attendance"
                className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                {t.teacherAttendance}
              </Link>
              <Link
                to="/admin/reports"
                className="px-3.5 py-2 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-medium transition-colors whitespace-nowrap"
              >
                {t.reports}
              </Link>
            </div>
          </div>
        </div>

        {/* 14-Day Attendance Trend Chart */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                14-Day Attendance Trend
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Daily attendance rate compared against the {data?.threshold ?? 75}% target
              </p>
            </div>
            <span className="text-xs font-mono text-violet-600 dark:text-violet-400">
              Threshold: {data?.threshold ?? 75}%
            </span>
          </div>

          {loading ? (
            <div className="h-60 rounded-lg bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
          ) : !data || data.trend.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
              No attendance history recorded yet. Trend chart will appear once classes are marked.
            </div>
          ) : (
            <div className="h-64 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.trend} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                  <defs>
                    <linearGradient id="emeraldTrend" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#16A34A" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#16A34A" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <ReferenceLine
                    y={data.threshold}
                    stroke="#7C3AED"
                    strokeDasharray="4 4"
                  />
                  <Area
                    type="monotone"
                    dataKey="percentage"
                    name="Attendance %"
                    stroke="#16A34A"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#emeraldTrend)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Students Below Threshold Table */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {t.belowThresholdList}
              </h2>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Target ≥ {data?.threshold ?? 75}%
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
                  <th className="px-4 py-3 text-start text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {t.rollNo}
                  </th>
                  <th className="px-4 py-3 text-start text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {t.fullName}
                  </th>
                  <th className="px-4 py-3 text-end text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {t.present} / {t.late}
                  </th>
                  <th className="px-4 py-3 text-end text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {t.absent}
                  </th>
                  <th className="px-4 py-3 text-end text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Total
                  </th>
                  <th className="px-4 py-3 text-end text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {t.percentage}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                      {t.loading}
                    </td>
                  </tr>
                ) : !data || data.belowThresholdStudents.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500 dark:text-slate-400">
                      All students currently meet the {data?.threshold ?? 75}% attendance threshold.
                    </td>
                  </tr>
                ) : (
                  data.belowThresholdStudents.map((st) => (
                    <tr
                      key={st.studentId}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300">
                        {st.rollNo || '—'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {st.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{st.email}</div>
                      </td>
                      <td className="px-4 py-3 text-end tabular-nums">
                        {st.present + st.late}
                      </td>
                      <td className="px-4 py-3 text-end tabular-nums text-rose-600 dark:text-rose-400">
                        {st.absent}
                      </td>
                      <td className="px-4 py-3 text-end tabular-nums">{st.totalClasses}</td>
                      <td className="px-4 py-3 text-end font-mono font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                        {st.percentage}%
                      </td>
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

function StatCard({
  label,
  value,
  meta,
  Icon,
  accent,
}: {
  label: string;
  value: string;
  meta: string;
  Icon: typeof Users;
  accent: 'emerald' | 'violet';
}) {
  const iconStyle =
    accent === 'emerald'
      ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
      : 'bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400';

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
          {label}
        </p>
        <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
          {value}
        </p>
        {meta && (
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">{meta}</p>
        )}
      </div>
      <div className={`h-10 w-10 rounded-lg flex items-center justify-center shrink-0 ${iconStyle}`}>
        <Icon className="h-5 w-5" />
      </div>
    </div>
  );
}
