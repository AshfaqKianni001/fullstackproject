import { Check, Clock, FileText, X } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext.tsx';
import type { AttendanceStatus } from '../../types/index.ts';

export function StatusBadge({ status }: { status: AttendanceStatus | null }) {
  const { t } = useLanguage();

  if (!status) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 dark:text-slate-500">
        —
      </span>
    );
  }

  const config: Record<
    AttendanceStatus,
    { label: string; classes: string; Icon: typeof Check }
  > = {
    present: {
      label: t.present,
      classes:
        'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/80',
      Icon: Check,
    },
    absent: {
      label: t.absent,
      classes:
        'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/80',
      Icon: X,
    },
    late: {
      label: t.late,
      classes:
        'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/80',
      Icon: Clock,
    },
    leave: {
      label: t.leave,
      classes:
        'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800/80',
      Icon: FileText,
    },
  };

  const { label, classes, Icon } = config[status];

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${classes}`}
    >
      <Icon className="h-3 w-3 shrink-0" />
      <span>{label}</span>
    </span>
  );
}
