import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DashboardLayout } from '../../components/layout/DashboardLayout.tsx';
import { DataTable, type ColumnDef } from '../../components/ui/DataTable.tsx';
import { StatusBadge } from '../../components/ui/StatusBadge.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { useLanguage } from '../../i18n/LanguageContext.tsx';
import { apiRequest } from '../../services/api.ts';
import type {
  AttendanceStatus,
  ClassItem,
  DirectoryUser,
  SubjectItem,
} from '../../types/index.ts';
import {
  exportToCsv,
  exportToExcel,
  exportToPdf,
  type ExportColumn,
} from '../../utils/exportReports.ts';

type ReportTab = 'daily' | 'monthly' | 'class' | 'student' | 'teacher';

interface DailyRow {
  id: string;
  date: string;
  studentName: string;
  rollNo: string;
  className: string;
  subjectName: string;
  status: AttendanceStatus;
  remarks: string;
}

interface MonthlyRow {
  studentId: string;
  studentName: string;
  rollNo: string;
  email: string;
  present: number;
  late: number;
  absent: number;
  leave: number;
  totalClasses: number;
  percentage: number;
  belowThreshold: boolean;
}

interface TeacherSummaryRow {
  teacherId: string;
  name: string;
  email: string;
  present: number;
  late: number;
  absent: number;
  leave: number;
  totalDays: number;
  percentage: number;
}

interface StudentSubjectRow {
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
}

function getTodayStr() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

function getCurrentMonthStr() {
  return getTodayStr().slice(0, 7);
}

export function ReportsPage() {
  const { t } = useLanguage();
  const { showToast } = useToast();

  const [tab, setTab] = useState<ReportTab>('daily');
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [students, setStudents] = useState<DirectoryUser[]>([]);
  const [teachers, setTeachers] = useState<DirectoryUser[]>([]);

  // Filters
  const [date, setDate] = useState(getTodayStr());
  const [month, setMonth] = useState(getCurrentMonthStr());
  const [classId, setClassId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [studentId, setStudentId] = useState('');
  const [teacherId, setTeacherId] = useState('');

  // Report state
  const [loading, setLoading] = useState(true);
  const [threshold, setThreshold] = useState(75);
  const [dailyData, setDailyData] = useState<{
    summary: {
      present: number;
      absent: number;
      late: number;
      leave: number;
      total: number;
      percentage: number;
    };
    rows: DailyRow[];
  } | null>(null);
  const [monthlyRows, setMonthlyRows] = useState<MonthlyRow[]>([]);
  const [classReport, setClassReport] = useState<{
    students: MonthlyRow[];
    subjects: Array<{ name: string; code: string; percentage: number; totalRecords: number }>;
  } | null>(null);
  const [studentReport, setStudentReport] = useState<{
    student: { name: string; rollNo: string };
    overall: { percentage: number; totalClasses: number };
    monthly: { percentage: number; totalClasses: number };
    bySubject: StudentSubjectRow[];
  } | null>(null);
  const [teacherSummary, setTeacherSummary] = useState<TeacherSummaryRow[]>([]);

  useEffect(() => {
    const loadMeta = async () => {
      try {
        const [clsRes, subRes, studRes, teachRes] = await Promise.all([
          apiRequest<{ data: ClassItem[] }>('/api/classes?limit=100'),
          apiRequest<{ data: SubjectItem[] }>('/api/subjects?limit=100'),
          apiRequest<{ data: DirectoryUser[] }>('/api/users?role=student&limit=100'),
          apiRequest<{ data: DirectoryUser[] }>('/api/users?role=teacher&limit=100'),
        ]);
        setClasses(clsRes.data);
        setSubjects(subRes.data);
        setStudents(studRes.data);
        setTeachers(teachRes.data);
        if (clsRes.data.length > 0) setClassId(clsRes.data[0].id);
        if (studRes.data.length > 0) setStudentId(studRes.data[0].id);
      } catch {
        // Handled cleanly
      }
    };
    void loadMeta();
  }, []);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      if (tab === 'daily') {
        const params = new URLSearchParams({ date });
        if (classId) params.set('classId', classId);
        if (subjectId) params.set('subjectId', subjectId);
        const res = await apiRequest<{ data: typeof dailyData }>(
          `/api/reports/daily?${params.toString()}`
        );
        setDailyData(res.data);
      } else if (tab === 'monthly') {
        const params = new URLSearchParams({ month });
        if (classId) params.set('classId', classId);
        if (subjectId) params.set('subjectId', subjectId);
        const res = await apiRequest<{
          data: { threshold: number; rows: MonthlyRow[] };
        }>(`/api/reports/monthly?${params.toString()}`);
        setThreshold(res.data.threshold);
        setMonthlyRows(res.data.rows);
      } else if (tab === 'class') {
        if (!classId) {
          setClassReport(null);
          return;
        }
        const params = new URLSearchParams();
        if (month) params.set('month', month);
        const res = await apiRequest<{
          data: {
            threshold: number;
            students: MonthlyRow[];
            subjects: Array<{
              name: string;
              code: string;
              percentage: number;
              totalRecords: number;
            }>;
          };
        }>(`/api/reports/by-class/${classId}?${params.toString()}`);
        setThreshold(res.data.threshold);
        setClassReport({
          students: res.data.students,
          subjects: res.data.subjects,
        });
      } else if (tab === 'student') {
        if (!studentId) {
          setStudentReport(null);
          return;
        }
        const res = await apiRequest<{
          data: {
            threshold: number;
            student: { name: string; rollNo: string };
            overall: { percentage: number; totalClasses: number };
            monthly: { percentage: number; totalClasses: number };
            bySubject: StudentSubjectRow[];
          };
        }>(`/api/reports/by-student/${studentId}?month=${encodeURIComponent(month)}`);
        setThreshold(res.data.threshold);
        setStudentReport(res.data);
      } else if (tab === 'teacher') {
        const params = new URLSearchParams({ month });
        if (teacherId) params.set('teacherId', teacherId);
        const res = await apiRequest<{
          data: { summary: TeacherSummaryRow[] };
        }>(`/api/reports/by-teacher?${params.toString()}`);
        setTeacherSummary(res.data.summary);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load report', 'error');
    } finally {
      setLoading(false);
    }
  }, [tab, date, month, classId, subjectId, studentId, teacherId, showToast]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const buildExportPayload = (): {
    title: string;
    subtitle: string;
    filename: string;
    columns: ExportColumn[];
    rows: Array<Record<string, string | number>>;
  } => {
    if (tab === 'daily') {
      return {
        title: 'Daily Attendance Report',
        subtitle: `Date: ${date}`,
        filename: `daily-attendance-${date}`,
        columns: [
          { header: 'Roll No', key: 'rollNo' },
          { header: 'Student', key: 'studentName' },
          { header: 'Class', key: 'className' },
          { header: 'Subject', key: 'subjectName' },
          { header: 'Status', key: 'status' },
          { header: 'Remarks', key: 'remarks' },
        ],
        rows: (dailyData?.rows || []).map((r) => ({
          rollNo: r.rollNo,
          studentName: r.studentName,
          className: r.className,
          subjectName: r.subjectName,
          status: r.status,
          remarks: r.remarks,
        })),
      };
    }

    if (tab === 'monthly' || tab === 'class') {
      const source = tab === 'monthly' ? monthlyRows : classReport?.students || [];
      return {
        title: tab === 'monthly' ? 'Monthly Attendance Report' : 'Class Attendance Report',
        subtitle: `Month: ${month} · Threshold: ${threshold}%`,
        filename: `${tab}-attendance-${month}`,
        columns: [
          { header: 'Roll No', key: 'rollNo' },
          { header: 'Student', key: 'studentName' },
          { header: 'Present', key: 'present' },
          { header: 'Late', key: 'late' },
          { header: 'Absent', key: 'absent' },
          { header: 'Leave', key: 'leave' },
          { header: 'Total', key: 'totalClasses' },
          { header: 'Percentage %', key: 'percentage' },
          { header: 'Status', key: 'flag' },
        ],
        rows: source.map((r) => ({
          rollNo: r.rollNo,
          studentName: r.studentName,
          present: r.present,
          late: r.late,
          absent: r.absent,
          leave: r.leave,
          totalClasses: r.totalClasses,
          percentage: `${r.percentage}%`,
          flag: r.belowThreshold ? 'Below Threshold' : 'Satisfactory',
        })),
      };
    }

    if (tab === 'student') {
      return {
        title: `Student Report — ${studentReport?.student.name || ''}`,
        subtitle: `Roll No: ${studentReport?.student.rollNo || ''} · Month: ${month}`,
        filename: `student-report-${studentReport?.student.rollNo || month}`,
        columns: [
          { header: 'Code', key: 'code' },
          { header: 'Subject', key: 'name' },
          { header: 'Present', key: 'present' },
          { header: 'Late', key: 'late' },
          { header: 'Absent', key: 'absent' },
          { header: 'Leave', key: 'leave' },
          { header: 'Total', key: 'totalClasses' },
          { header: 'Percentage %', key: 'percentage' },
        ],
        rows: (studentReport?.bySubject || []).map((s) => ({
          code: s.code,
          name: s.name,
          present: s.present,
          late: s.late,
          absent: s.absent,
          leave: s.leave,
          totalClasses: s.totalClasses,
          percentage: `${s.percentage}%`,
        })),
      };
    }

    return {
      title: 'Teacher Attendance Report',
      subtitle: `Month: ${month}`,
      filename: `teacher-attendance-${month}`,
      columns: [
        { header: 'Teacher', key: 'name' },
        { header: 'Email', key: 'email' },
        { header: 'Present', key: 'present' },
        { header: 'Late', key: 'late' },
        { header: 'Absent', key: 'absent' },
        { header: 'Leave', key: 'leave' },
        { header: 'Total Days', key: 'totalDays' },
        { header: 'Percentage %', key: 'percentage' },
      ],
      rows: teacherSummary.map((r) => ({
        name: r.name,
        email: r.email,
        present: r.present,
        late: r.late,
        absent: r.absent,
        leave: r.leave,
        totalDays: r.totalDays,
        percentage: `${r.percentage}%`,
      })),
    };
  };

  const handleExport = (kind: 'pdf' | 'excel' | 'csv') => {
    const payload = buildExportPayload();
    if (payload.rows.length === 0) {
      showToast('No report rows available to export', 'info');
      return;
    }
    if (kind === 'pdf') exportToPdf(payload);
    if (kind === 'excel') exportToExcel(payload);
    if (kind === 'csv') exportToCsv(payload);
    showToast(`Exported ${kind.toUpperCase()} report`, 'success');
  };

  const dailyColumns: ColumnDef<DailyRow>[] = [
    { key: 'rollNo', header: t.rollNo, render: (r) => <span className="font-mono text-xs">{r.rollNo || '—'}</span> },
    { key: 'studentName', header: t.student, render: (r) => <span className="font-medium">{r.studentName}</span> },
    { key: 'className', header: t.classLabel, render: (r) => <span className="text-xs">{r.className}</span> },
    { key: 'subjectName', header: t.subjectLabel, render: (r) => <span className="text-xs">{r.subjectName}</span> },
    { key: 'status', header: t.status, render: (r) => <StatusBadge status={r.status} /> },
    { key: 'remarks', header: t.remarks, render: (r) => <span className="text-xs text-slate-500">{r.remarks || '—'}</span> },
  ];

  const monthlyColumns: ColumnDef<MonthlyRow>[] = [
    { key: 'rollNo', header: t.rollNo, render: (r) => <span className="font-mono text-xs">{r.rollNo || '—'}</span> },
    { key: 'studentName', header: t.student, render: (r) => <span className="font-medium">{r.studentName}</span> },
    { key: 'present', header: t.present, align: 'end', render: (r) => <span className="tabular-nums text-emerald-600 dark:text-emerald-400">{r.present}</span> },
    { key: 'late', header: t.late, align: 'end', render: (r) => <span className="tabular-nums text-amber-600 dark:text-amber-400">{r.late}</span> },
    { key: 'absent', header: t.absent, align: 'end', render: (r) => <span className="tabular-nums text-rose-600 dark:text-rose-400">{r.absent}</span> },
    { key: 'leave', header: t.leave, align: 'end', render: (r) => <span className="tabular-nums text-violet-600 dark:text-violet-400">{r.leave}</span> },
    { key: 'totalClasses', header: 'Total', align: 'end', render: (r) => <span className="tabular-nums">{r.totalClasses}</span> },
    {
      key: 'percentage',
      header: `${t.percentage} (≥${threshold}%)`,
      align: 'end',
      render: (r) => (
        <span
          className={`font-mono font-semibold tabular-nums ${
            r.belowThreshold
              ? 'text-rose-600 dark:text-rose-400'
              : 'text-emerald-600 dark:text-emerald-400'
          }`}
        >
          {r.percentage}%
        </span>
      ),
    },
  ];

  const studentSubjectColumns: ColumnDef<StudentSubjectRow>[] = [
    { key: 'code', header: 'Code', render: (r) => <span className="font-mono text-xs">{r.code}</span> },
    { key: 'name', header: t.subjectLabel, render: (r) => <span className="font-medium">{r.name}</span> },
    { key: 'present', header: t.present, align: 'end', render: (r) => <span className="tabular-nums">{r.present}</span> },
    { key: 'late', header: t.late, align: 'end', render: (r) => <span className="tabular-nums">{r.late}</span> },
    { key: 'absent', header: t.absent, align: 'end', render: (r) => <span className="tabular-nums">{r.absent}</span> },
    { key: 'totalClasses', header: 'Total', align: 'end', render: (r) => <span className="tabular-nums">{r.totalClasses}</span> },
    {
      key: 'percentage',
      header: t.percentage,
      align: 'end',
      render: (r) => (
        <span
          className={`font-mono font-semibold tabular-nums ${
            r.belowThreshold
              ? 'text-rose-600 dark:text-rose-400'
              : 'text-emerald-600 dark:text-emerald-400'
          }`}
        >
          {r.percentage}%
        </span>
      ),
    },
  ];

  const teacherColumns: ColumnDef<TeacherSummaryRow>[] = [
    { key: 'name', header: t.teacher, render: (r) => <span className="font-medium">{r.name}</span> },
    { key: 'email', header: t.email, render: (r) => <span className="text-xs text-slate-500">{r.email}</span> },
    { key: 'present', header: t.present, align: 'end', render: (r) => <span className="tabular-nums text-emerald-600 dark:text-emerald-400">{r.present}</span> },
    { key: 'late', header: t.late, align: 'end', render: (r) => <span className="tabular-nums text-amber-600 dark:text-amber-400">{r.late}</span> },
    { key: 'absent', header: t.absent, align: 'end', render: (r) => <span className="tabular-nums text-rose-600 dark:text-rose-400">{r.absent}</span> },
    { key: 'leave', header: t.leave, align: 'end', render: (r) => <span className="tabular-nums text-violet-600 dark:text-violet-400">{r.leave}</span> },
    { key: 'totalDays', header: 'Total Days', align: 'end', render: (r) => <span className="tabular-nums">{r.totalDays}</span> },
    { key: 'percentage', header: t.percentage, align: 'end', render: (r) => <span className="font-mono font-semibold tabular-nums">{r.percentage}%</span> },
  ];

  // Chart data derived cleanly from current report tab
  const chartData: Array<{ name: string; value: number }> = (() => {
    if (tab === 'daily' && dailyData) {
      return [
        { name: t.present, value: dailyData.summary.present },
        { name: t.late, value: dailyData.summary.late },
        { name: t.absent, value: dailyData.summary.absent },
        { name: t.leave, value: dailyData.summary.leave },
      ];
    }
    if (tab === 'monthly') {
      return monthlyRows.slice(0, 12).map((r) => ({
        name: r.rollNo || r.studentName.split(' ')[0],
        value: r.percentage,
      }));
    }
    if (tab === 'class' && classReport) {
      return classReport.subjects.map((s) => ({
        name: s.code,
        value: s.percentage,
      }));
    }
    if (tab === 'student' && studentReport) {
      return studentReport.bySubject.map((s) => ({
        name: s.code,
        value: s.percentage,
      }));
    }
    if (tab === 'teacher') {
      return teacherSummary.map((r) => ({
        name: r.name.split(' ')[0],
        value: r.percentage,
      }));
    }
    return [];
  })();

  return (
    <DashboardLayout title={t.reports}>
      <div className="space-y-5">
        {/* Report Type Switcher + Export Actions */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start">
            {(
              [
                { id: 'daily', label: 'Daily' },
                { id: 'monthly', label: 'Monthly' },
                { id: 'class', label: 'Per Class' },
                { id: 'student', label: 'Per Student' },
                { id: 'teacher', label: 'Per Teacher' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  tab === item.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleExport('pdf')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold whitespace-nowrap"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>{t.exportPdf}</span>
            </button>
            <button
              type="button"
              onClick={() => handleExport('excel')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>{t.exportExcel}</span>
            </button>
            <button
              type="button"
              onClick={() => handleExport('csv')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{t.exportCsv}</span>
            </button>
          </div>
        </div>

        {/* Dynamic Filter Controls */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-end gap-4">
          {tab === 'daily' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {t.date}
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-sm font-mono"
              />
            </div>
          )}

          {tab !== 'daily' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {t.month}
              </label>
              <input
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-sm font-mono"
              />
            </div>
          )}

          {(tab === 'daily' || tab === 'monthly' || tab === 'class') && (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {t.classLabel}
              </label>
              <select
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-sm"
              >
                {tab !== 'class' && <option value="">All Classes</option>}
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.section})
                  </option>
                ))}
              </select>
            </div>
          )}

          {(tab === 'daily' || tab === 'monthly') && (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {t.subjectLabel}
              </label>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-sm"
              >
                <option value="">All Subjects</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {tab === 'student' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {t.student}
              </label>
              <select
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-sm"
              >
                {students.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.rollNo ? `${st.rollNo} — ` : ''}
                    {st.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {tab === 'teacher' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {t.teacher}
              </label>
              <select
                value={teacherId}
                onChange={(e) => setTeacherId(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-sm"
              >
                <option value="">All Teachers</option>
                {teachers.map((teach) => (
                  <option key={teach.id} value={teach.id}>
                    {teach.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Analytics Chart */}
        {chartData.length > 0 && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-4">
              {tab === 'daily'
                ? `Attendance Distribution (${date})`
                : tab === 'monthly'
                  ? `Student Attendance % (${month})`
                  : tab === 'class'
                    ? 'Subject-Wise Class Attendance %'
                    : tab === 'student'
                      ? `Subject Breakdown — ${studentReport?.student.name || ''}`
                      : `Teacher Attendance % (${month})`}
            </h2>
            <div className="h-64 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis
                    domain={tab === 'daily' ? [0, 'auto'] : [0, 100]}
                    tick={{ fontSize: 12 }}
                  />
                  <Tooltip />
                  <Legend />
                  {tab !== 'daily' && (
                    <ReferenceLine
                      y={threshold}
                      stroke="#7C3AED"
                      strokeDasharray="4 4"
                      label={{ value: `${threshold}%`, position: 'right', fill: '#7C3AED', fontSize: 11 }}
                    />
                  )}
                  <Bar
                    dataKey="value"
                    name={tab === 'daily' ? 'Students' : 'Attendance %'}
                    fill="#16A34A"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Data Table */}
        {tab === 'daily' && (
          <DataTable
            columns={dailyColumns}
            data={dailyData?.rows || []}
            rowKey={(r) => r.id}
            loading={loading}
          />
        )}
        {tab === 'monthly' && (
          <DataTable
            columns={monthlyColumns}
            data={monthlyRows}
            rowKey={(r) => r.studentId}
            loading={loading}
          />
        )}
        {tab === 'class' && (
          <DataTable
            columns={monthlyColumns}
            data={classReport?.students || []}
            rowKey={(r) => r.studentId}
            loading={loading}
          />
        )}
        {tab === 'student' && (
          <DataTable
            columns={studentSubjectColumns}
            data={studentReport?.bySubject || []}
            rowKey={(r) => r.subjectId}
            loading={loading}
          />
        )}
        {tab === 'teacher' && (
          <DataTable
            columns={teacherColumns}
            data={teacherSummary}
            rowKey={(r) => r.teacherId}
            loading={loading}
          />
        )}
      </div>
    </DashboardLayout>
  );
}
