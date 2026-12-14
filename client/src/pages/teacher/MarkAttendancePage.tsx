import { CheckCheck, Info, Save } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DashboardLayout } from '../../components/layout/DashboardLayout.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { useLanguage } from '../../i18n/LanguageContext.tsx';
import { apiRequest } from '../../services/api.ts';
import type { AttendanceStatus, SubjectItem } from '../../types/index.ts';

interface SheetStudent {
  studentId: string;
  name: string;
  email: string;
  rollNo: string;
  status: AttendanceStatus | null;
  remarks: string;
  marked: boolean;
}

interface SheetResponse {
  subject: { id: string; name: string; code: string };
  classInfo: { id: string; name: string; section: string; academicYear: string };
  date: string;
  serverToday: string;
  isEditable: boolean;
  students: SheetStudent[];
}

function getTodayStr() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

export function MarkAttendancePage() {
  const { t } = useLanguage();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState(
    searchParams.get('subjectId') || ''
  );
  const [date, setDate] = useState(searchParams.get('date') || getTodayStr());

  const [sheet, setSheet] = useState<SheetResponse | null>(null);
  const [rows, setRows] = useState<SheetStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const loadSubjects = async () => {
      try {
        const res = await apiRequest<{ data: SubjectItem[] }>('/api/subjects?limit=100');
        setSubjects(res.data);
        setSelectedSubjectId((prev) => prev || res.data[0]?.id || '');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to load subjects', 'error');
      }
    };
    void loadSubjects();
  }, [showToast]);

  const loadSheet = useCallback(async () => {
    if (!selectedSubjectId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest<{ data: SheetResponse }>(
        `/api/attendance/sheet?subjectId=${encodeURIComponent(
          selectedSubjectId
        )}&date=${encodeURIComponent(date)}`
      );
      setSheet(res.data);
      setRows(
        res.data.students.map((s) => ({
          ...s,
          status: s.status || 'present',
        }))
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load attendance sheet', 'error');
      setSheet(null);
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [selectedSubjectId, date, showToast]);

  useEffect(() => {
    void loadSheet();
  }, [loadSheet]);

  const setStudentStatus = (studentId: string, status: AttendanceStatus) => {
    setRows((prev) =>
      prev.map((r) => (r.studentId === studentId ? { ...r, status } : r))
    );
  };

  const setStudentRemarks = (studentId: string, remarks: string) => {
    setRows((prev) =>
      prev.map((r) => (r.studentId === studentId ? { ...r, remarks } : r))
    );
  };

  const markAllPresent = () => {
    setRows((prev) => prev.map((r) => ({ ...r, status: 'present' })));
  };

  const handleSave = async () => {
    if (!selectedSubjectId || rows.length === 0) return;
    setSaving(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/attendance/mark', {
        method: 'POST',
        body: {
          subjectId: selectedSubjectId,
          date,
          records: rows.map((r) => ({
            studentId: r.studentId,
            status: r.status || 'present',
            remarks: r.remarks || '',
          })),
        },
      });
      showToast(res.message, 'success');
      await loadSheet();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save attendance', 'error');
    } finally {
      setSaving(false);
    }
  };

  const counts = rows.reduce(
    (acc, r) => {
      const st = r.status || 'present';
      acc[st]++;
      return acc;
    },
    { present: 0, absent: 0, late: 0, leave: 0 }
  );

  const isEditable = sheet?.isEditable ?? true;

  return (
    <DashboardLayout title={t.markAttendance}>
      <div className="space-y-5">
        {/* Controls Toolbar */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1 max-w-2xl">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                {t.subjectLabel}
              </label>
              <select
                value={selectedSubjectId}
                onChange={(e) => {
                  setSelectedSubjectId(e.target.value);
                  setSearchParams({ subjectId: e.target.value, date });
                }}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              >
                {subjects.length === 0 && <option value="">No assigned subjects</option>}
                {subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.code} — {sub.name} (
                    {sub.classInfo ? `${sub.classInfo.name} ${sub.classInfo.section}` : ''})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                {t.date}
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  if (selectedSubjectId) {
                    setSearchParams({ subjectId: selectedSubjectId, date: e.target.value });
                  }
                }}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={!isEditable || rows.length === 0}
              onClick={markAllPresent}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
            >
              <CheckCheck className="h-4 w-4" />
              <span>{t.markAllPresent}</span>
            </button>
            <button
              type="button"
              disabled={!isEditable || saving || rows.length === 0}
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
            >
              <Save className="h-4 w-4" />
              <span>{saving ? t.saving : t.saveAttendance}</span>
            </button>
          </div>
        </div>

        {!isEditable && sheet && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 p-4 text-sm text-amber-800 dark:text-amber-200">
            <Info className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              View-only mode: teachers can only mark or edit attendance for today (
              <span className="font-mono">{sheet.serverToday}</span>). Contact an administrator to update previous dates.
            </span>
          </div>
        )}

        {/* Live Count Strip */}
        {sheet && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-xs text-slate-600 dark:text-slate-300">
            <span>
              {sheet.classInfo.name} ({sheet.classInfo.section}) ·{' '}
              <span className="font-mono">{sheet.subject.code}</span> · {rows.length} students
            </span>
            <div className="flex flex-wrap items-center gap-4 tabular-nums font-medium">
              <span className="text-emerald-600 dark:text-emerald-400">
                {t.present}: {counts.present}
              </span>
              <span className="text-rose-600 dark:text-rose-400">
                {t.absent}: {counts.absent}
              </span>
              <span className="text-amber-600 dark:text-amber-400">
                {t.late}: {counts.late}
              </span>
              <span className="text-violet-600 dark:text-violet-400">
                {t.leave}: {counts.leave}
              </span>
            </div>
          </div>
        )}

        {/* Attendance Table */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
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
                  <th className="px-4 py-3 text-start text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {t.status}
                  </th>
                  <th className="px-4 py-3 text-start text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {t.remarks}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {loading ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-10 text-center text-slate-400">
                      {t.loading}
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-10 text-center text-slate-500">
                      No enrolled students found for this subject.
                    </td>
                  </tr>
                ) : (
                  rows.map((st) => (
                    <tr
                      key={st.studentId}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {st.rollNo || '—'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {st.name}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="inline-flex flex-wrap gap-1.5">
                          {(
                            [
                              {
                                key: 'present',
                                label: t.present,
                                active:
                                  'bg-emerald-600 text-white border-emerald-600',
                              },
                              {
                                key: 'absent',
                                label: t.absent,
                                active: 'bg-rose-600 text-white border-rose-600',
                              },
                              {
                                key: 'late',
                                label: t.late,
                                active: 'bg-amber-600 text-white border-amber-600',
                              },
                              {
                                key: 'leave',
                                label: t.leave,
                                active: 'bg-violet-600 text-white border-violet-600',
                              },
                            ] as const
                          ).map((opt) => {
                            const selected = st.status === opt.key;
                            return (
                              <button
                                key={opt.key}
                                type="button"
                                disabled={!isEditable}
                                onClick={() => setStudentStatus(st.studentId, opt.key)}
                                className={`px-2.5 py-1.5 rounded-md border text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-60 ${
                                  selected
                                    ? opt.active
                                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="text"
                          disabled={!isEditable}
                          value={st.remarks}
                          onChange={(e) => setStudentRemarks(st.studentId, e.target.value)}
                          placeholder="Optional note..."
                          className="w-full min-w-[160px] max-w-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs disabled:opacity-60"
                        />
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
