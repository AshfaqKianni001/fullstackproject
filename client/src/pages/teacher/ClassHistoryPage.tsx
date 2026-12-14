import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DashboardLayout } from '../../components/layout/DashboardLayout.tsx';
import { DataTable, type ColumnDef } from '../../components/ui/DataTable.tsx';
import { StatusBadge } from '../../components/ui/StatusBadge.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { useLanguage } from '../../i18n/LanguageContext.tsx';
import { apiRequest } from '../../services/api.ts';
import type { AttendanceStatus, PaginationInfo, SubjectItem } from '../../types/index.ts';

interface HistoryRow {
  id: string;
  date: string;
  status: AttendanceStatus;
  remarks: string;
  student: { id: string; name: string; rollNo: string } | null;
  subject: { id: string; name: string; code: string } | null;
}

interface MonthlySummaryRow {
  studentId: string;
  studentName: string;
  rollNo: string;
  present: number;
  late: number;
  absent: number;
  leave: number;
  totalClasses: number;
  percentage: number;
  belowThreshold: boolean;
}

function getCurrentMonthStr() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function ClassHistoryPage() {
  const { t } = useLanguage();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();

  const [view, setView] = useState<'summary' | 'logs'>('summary');
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [subjectId, setSubjectId] = useState(searchParams.get('subjectId') || '');
  const [month, setMonth] = useState(getCurrentMonthStr());

  const [summaryRows, setSummaryRows] = useState<MonthlySummaryRow[]>([]);
  const [threshold, setThreshold] = useState(75);
  const [logs, setLogs] = useState<HistoryRow[]>([]);
  const [pagination, setPagination] = useState<PaginationInfo>({
    total: 0,
    page: 1,
    limit: 20,
    totalPages: 1,
  });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadSubjects = async () => {
      try {
        const res = await apiRequest<{ data: SubjectItem[] }>('/api/subjects?limit=100');
        setSubjects(res.data);
      } catch {
        // Handled cleanly in empty state
      }
    };
    void loadSubjects();
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (view === 'summary') {
        const params = new URLSearchParams({ month });
        if (subjectId) params.set('subjectId', subjectId);
        const res = await apiRequest<{
          data: { threshold: number; rows: MonthlySummaryRow[] };
        }>(`/api/reports/monthly?${params.toString()}`);
        setSummaryRows(res.data.rows);
        setThreshold(res.data.threshold);
      } else {
        const params = new URLSearchParams({
          month,
          page: String(page),
          limit: '20',
        });
        if (subjectId) params.set('subjectId', subjectId);
        const res = await apiRequest<{
          data: HistoryRow[];
          pagination: PaginationInfo;
        }>(`/api/attendance/student/history?${params.toString()}`);
        setLogs(res.data);
        setPagination(res.pagination);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load history', 'error');
    } finally {
      setLoading(false);
    }
  }, [view, month, subjectId, page, showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const summaryColumns: ColumnDef<MonthlySummaryRow>[] = [
    {
      key: 'rollNo',
      header: t.rollNo,
      render: (r) => <span className="font-mono text-xs">{r.rollNo || '—'}</span>,
    },
    {
      key: 'name',
      header: t.fullName,
      render: (r) => <span className="font-medium">{r.studentName}</span>,
    },
    {
      key: 'present',
      header: t.present,
      align: 'end',
      render: (r) => <span className="tabular-nums text-emerald-600 dark:text-emerald-400">{r.present}</span>,
    },
    {
      key: 'late',
      header: t.late,
      align: 'end',
      render: (r) => <span className="tabular-nums text-amber-600 dark:text-amber-400">{r.late}</span>,
    },
    {
      key: 'absent',
      header: t.absent,
      align: 'end',
      render: (r) => <span className="tabular-nums text-rose-600 dark:text-rose-400">{r.absent}</span>,
    },
    {
      key: 'leave',
      header: t.leave,
      align: 'end',
      render: (r) => <span className="tabular-nums text-violet-600 dark:text-violet-400">{r.leave}</span>,
    },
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

  const logColumns: ColumnDef<HistoryRow>[] = [
    {
      key: 'date',
      header: t.date,
      render: (r) => <span className="font-mono text-xs">{r.date}</span>,
    },
    {
      key: 'student',
      header: t.student,
      render: (r) => (
        <div>
          <span className="font-medium">{r.student?.name || '—'}</span>
          {r.student?.rollNo && (
            <span className="ms-2 font-mono text-xs text-slate-500">{r.student.rollNo}</span>
          )}
        </div>
      ),
    },
    {
      key: 'subject',
      header: t.subjectLabel,
      render: (r) => (
        <span className="text-xs">
          {r.subject ? `${r.subject.code} · ${r.subject.name}` : '—'}
        </span>
      ),
    },
    {
      key: 'status',
      header: t.status,
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'remarks',
      header: t.remarks,
      render: (r) => (
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {r.remarks || '—'}
        </span>
      ),
    },
  ];

  return (
    <DashboardLayout title={t.classHistory}>
      <div className="space-y-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={subjectId}
              onChange={(e) => {
                setSubjectId(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            >
              <option value="">All Assigned Subjects</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name}
                </option>
              ))}
            </select>

            <input
              type="month"
              value={month}
              onChange={(e) => {
                setMonth(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm font-mono"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start md:self-auto">
            <button
              type="button"
              onClick={() => setView('summary')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                view === 'summary'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Monthly Summary
            </button>
            <button
              type="button"
              onClick={() => setView('logs')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                view === 'logs'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Daily Logs
            </button>
          </div>
        </div>

        {view === 'summary' ? (
          <DataTable
            columns={summaryColumns}
            data={summaryRows}
            rowKey={(r) => r.studentId}
            loading={loading}
          />
        ) : (
          <DataTable
            columns={logColumns}
            data={logs}
            rowKey={(r) => r.id}
            loading={loading}
            pagination={pagination}
            onPageChange={setPage}
          />
        )}
      </div>
    </DashboardLayout>
  );
}
