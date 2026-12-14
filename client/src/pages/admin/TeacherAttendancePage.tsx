import { Save } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { DashboardLayout } from '../../components/layout/DashboardLayout.tsx';
import { StatusBadge } from '../../components/ui/StatusBadge.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { useLanguage } from '../../i18n/LanguageContext.tsx';
import { apiRequest } from '../../services/api.ts';
import type { AttendanceStatus } from '../../types/index.ts';

interface TeacherDailyRow {
  teacherId: string;
  name: string;
  email: string;
  phone: string;
  date: string;
  status: AttendanceStatus | null;
  checkIn: string;
  checkOut: string;
  remarks: string;
}

function getTodayStr() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

export function TeacherAttendancePage() {
  const { t } = useLanguage();
  const { showToast } = useToast();

  const [date, setDate] = useState(getTodayStr());
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState<TeacherDailyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);

  const loadDaily = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ date });
      if (search.trim()) params.set('search', search.trim());
      const res = await apiRequest<{ data: TeacherDailyRow[] }>(
        `/api/attendance/teachers/daily?${params.toString()}`
      );
      setRows(res.data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load teacher roster', 'error');
    } finally {
      setLoading(false);
    }
  }, [date, search, showToast]);

  useEffect(() => {
    void loadDaily();
  }, [loadDaily]);

  const updateRow = (
    teacherId: string,
    patch: Partial<Pick<TeacherDailyRow, 'status' | 'checkIn' | 'checkOut' | 'remarks'>>
  ) => {
    setRows((prev) =>
      prev.map((r) => (r.teacherId === teacherId ? { ...r, ...patch } : r))
    );
  };

  const saveTeacherRow = async (row: TeacherDailyRow) => {
    const status = row.status || 'present';
    setSavingId(row.teacherId);
    try {
      await apiRequest('/api/attendance/teachers', {
        method: 'PUT',
        body: {
          teacherId: row.teacherId,
          date,
          status,
          checkIn: row.checkIn,
          checkOut: row.checkOut,
          remarks: row.remarks,
        },
      });
      updateRow(row.teacherId, { status });
      showToast(`Saved attendance for ${row.name}`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save', 'error');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <DashboardLayout title={t.teacherAttendance}>
      <div className="space-y-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {t.date}
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-sm font-mono"
            />
          </div>

          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter teacher by name or email..."
            className="w-full sm:w-72 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-sm"
          />
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
                  <th className="px-4 py-3 text-start text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {t.teacher}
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
                  <th className="px-4 py-3 text-start text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {t.remarks}
                  </th>
                  <th className="px-4 py-3 text-end text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {t.actions}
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
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      {t.noRecords}
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => (
                    <tr
                      key={row.teacherId}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {row.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {row.email}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <select
                            value={row.status || 'present'}
                            onChange={(e) =>
                              updateRow(row.teacherId, {
                                status: e.target.value as AttendanceStatus,
                              })
                            }
                            className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs"
                          >
                            <option value="present">{t.present}</option>
                            <option value="absent">{t.absent}</option>
                            <option value="late">{t.late}</option>
                            <option value="leave">{t.leave}</option>
                          </select>
                          <StatusBadge status={row.status} />
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="time"
                          value={row.checkIn}
                          onChange={(e) =>
                            updateRow(row.teacherId, { checkIn: e.target.value })
                          }
                          className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-xs font-mono"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="time"
                          value={row.checkOut}
                          onChange={(e) =>
                            updateRow(row.teacherId, { checkOut: e.target.value })
                          }
                          className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-xs font-mono"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="text"
                          value={row.remarks}
                          onChange={(e) =>
                            updateRow(row.teacherId, { remarks: e.target.value })
                          }
                          placeholder="Optional note..."
                          className="w-40 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-xs"
                        />
                      </td>
                      <td className="px-4 py-3 text-end">
                        <button
                          type="button"
                          disabled={savingId === row.teacherId}
                          onClick={() => void saveTeacherRow(row)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium disabled:opacity-60 whitespace-nowrap"
                        >
                          <Save className="h-3.5 w-3.5" />
                          <span>{savingId === row.teacherId ? t.saving : t.save}</span>
                        </button>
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
