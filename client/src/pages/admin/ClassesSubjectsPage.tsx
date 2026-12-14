import { Edit2, Plus, Trash2, UserPlus, X } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { DashboardLayout } from '../../components/layout/DashboardLayout.tsx';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.tsx';
import { DataTable, type ColumnDef } from '../../components/ui/DataTable.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { useLanguage } from '../../i18n/LanguageContext.tsx';
import { apiRequest } from '../../services/api.ts';
import type { ClassItem, DirectoryUser, SubjectItem } from '../../types/index.ts';

export function ClassesSubjectsPage() {
  const { t } = useLanguage();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'classes' | 'subjects'>('classes');
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [teachers, setTeachers] = useState<DirectoryUser[]>([]);
  const [allStudents, setAllStudents] = useState<DirectoryUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Class modal
  const [classModalOpen, setClassModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassItem | null>(null);
  const [clsName, setClsName] = useState('');
  const [clsSection, setClsSection] = useState('');
  const [clsYear, setClsYear] = useState('2025-2026');
  const [savingClass, setSavingClass] = useState(false);

  // Subject modal
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<SubjectItem | null>(null);
  const [subName, setSubName] = useState('');
  const [subCode, setSubCode] = useState('');
  const [subClassId, setSubClassId] = useState('');
  const [subTeacherId, setSubTeacherId] = useState('');
  const [savingSubject, setSavingSubject] = useState(false);

  // Enrollment drawer/modal
  const [enrollClass, setEnrollClass] = useState<ClassItem | null>(null);
  const [enrolledStudents, setEnrolledStudents] = useState<DirectoryUser[]>([]);
  const [selectedToEnroll, setSelectedToEnroll] = useState<string[]>([]);
  const [loadingEnroll, setLoadingEnroll] = useState(false);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'class' | 'subject';
    id: string;
    label: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [clsRes, subRes, teachRes, studRes] = await Promise.all([
        apiRequest<{ data: ClassItem[] }>('/api/classes?limit=100'),
        apiRequest<{ data: SubjectItem[] }>('/api/subjects?limit=100'),
        apiRequest<{ data: DirectoryUser[] }>('/api/users?role=teacher&limit=100'),
        apiRequest<{ data: DirectoryUser[] }>('/api/users?role=student&limit=100'),
      ]);
      setClasses(clsRes.data);
      setSubjects(subRes.data);
      setTeachers(teachRes.data);
      setAllStudents(studRes.data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load academic data', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const openClassModal = (cls?: ClassItem) => {
    if (cls) {
      setEditingClass(cls);
      setClsName(cls.name);
      setClsSection(cls.section);
      setClsYear(cls.academicYear);
    } else {
      setEditingClass(null);
      setClsName('');
      setClsSection('A');
      setClsYear('2025-2026');
    }
    setClassModalOpen(true);
  };

  const handleSaveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingClass(true);
    try {
      if (editingClass) {
        await apiRequest(`/api/classes/${editingClass.id}`, {
          method: 'PATCH',
          body: { name: clsName, section: clsSection, academicYear: clsYear },
        });
        showToast('Class updated', 'success');
      } else {
        await apiRequest('/api/classes', {
          method: 'POST',
          body: { name: clsName, section: clsSection, academicYear: clsYear },
        });
        showToast('Class created', 'success');
      }
      setClassModalOpen(false);
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save class', 'error');
    } finally {
      setSavingClass(false);
    }
  };

  const openSubjectModal = (sub?: SubjectItem) => {
    if (sub) {
      setEditingSubject(sub);
      setSubName(sub.name);
      setSubCode(sub.code);
      setSubClassId(sub.classId || '');
      setSubTeacherId(sub.teacherId || '');
    } else {
      setEditingSubject(null);
      setSubName('');
      setSubCode('');
      setSubClassId(classes[0]?.id || '');
      setSubTeacherId(teachers[0]?.id || '');
    }
    setSubjectModalOpen(true);
  };

  const handleSaveSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSubject(true);
    try {
      if (editingSubject) {
        await apiRequest(`/api/subjects/${editingSubject.id}`, {
          method: 'PATCH',
          body: {
            name: subName,
            code: subCode,
            classId: subClassId,
            teacherId: subTeacherId,
          },
        });
        showToast('Subject updated', 'success');
      } else {
        await apiRequest('/api/subjects', {
          method: 'POST',
          body: {
            name: subName,
            code: subCode,
            classId: subClassId,
            teacherId: subTeacherId,
          },
        });
        showToast('Subject created', 'success');
      }
      setSubjectModalOpen(false);
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save subject', 'error');
    } finally {
      setSavingSubject(false);
    }
  };

  const openEnrollmentModal = async (cls: ClassItem) => {
    setEnrollClass(cls);
    setSelectedToEnroll([]);
    setLoadingEnroll(true);
    try {
      const res = await apiRequest<{ data: DirectoryUser[] }>(`/api/classes/${cls.id}/students`);
      setEnrolledStudents(res.data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load enrolled students', 'error');
    } finally {
      setLoadingEnroll(false);
    }
  };

  const handleEnrollSelected = async () => {
    if (!enrollClass || selectedToEnroll.length === 0) return;
    setLoadingEnroll(true);
    try {
      await apiRequest(`/api/classes/${enrollClass.id}/enroll`, {
        method: 'POST',
        body: { studentIds: selectedToEnroll },
      });
      showToast('Students enrolled', 'success');
      setSelectedToEnroll([]);
      const res = await apiRequest<{ data: DirectoryUser[] }>(
        `/api/classes/${enrollClass.id}/students`
      );
      setEnrolledStudents(res.data);
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to enroll students', 'error');
    } finally {
      setLoadingEnroll(false);
    }
  };

  const handleUnenroll = async (studentId: string) => {
    if (!enrollClass) return;
    try {
      await apiRequest(`/api/classes/${enrollClass.id}/enroll/${studentId}`, {
        method: 'DELETE',
      });
      showToast('Student removed from class', 'success');
      setEnrolledStudents((prev) => prev.filter((s) => s.id !== studentId));
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to remove student', 'error');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const url =
        deleteTarget.type === 'class'
          ? `/api/classes/${deleteTarget.id}`
          : `/api/subjects/${deleteTarget.id}`;
      await apiRequest(url, { method: 'DELETE' });
      showToast(`${deleteTarget.type === 'class' ? 'Class' : 'Subject'} deleted`, 'success');
      setDeleteTarget(null);
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const filteredClasses = classes.filter((c) =>
    `${c.name} ${c.section} ${c.academicYear}`.toLowerCase().includes(search.toLowerCase())
  );
  const filteredSubjects = subjects.filter((s) =>
    `${s.name} ${s.code} ${s.classInfo?.name || ''} ${s.teacher?.name || ''}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const classColumns: ColumnDef<ClassItem>[] = [
    {
      key: 'name',
      header: t.classLabel,
      render: (c) => (
        <span className="font-medium text-slate-900 dark:text-slate-100">{c.name}</span>
      ),
    },
    {
      key: 'section',
      header: 'Section',
      render: (c) => <span className="font-mono text-xs">{c.section}</span>,
    },
    {
      key: 'year',
      header: 'Academic Year',
      render: (c) => <span className="font-mono text-xs">{c.academicYear}</span>,
    },
    {
      key: 'counts',
      header: 'Students / Subjects',
      align: 'end',
      render: (c) => (
        <span className="tabular-nums text-xs text-slate-600 dark:text-slate-300">
          {c.studentCount ?? 0} students · {c.subjectCount ?? 0} subjects
        </span>
      ),
    },
    {
      key: 'actions',
      header: t.actions,
      align: 'end',
      render: (c) => (
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void openEnrollmentModal(c)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-violet-200 dark:border-violet-800 text-xs font-medium text-violet-700 dark:text-violet-300 hover:bg-violet-50 dark:hover:bg-violet-950/50 whitespace-nowrap"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Enroll</span>
          </button>
          <button
            type="button"
            onClick={() => openClassModal(c)}
            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label={`Edit ${c.name}`}
          >
            <Edit2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              setDeleteTarget({
                type: 'class',
                id: c.id,
                label: `${c.name} (${c.section})`,
              })
            }
            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50"
            aria-label={`Delete ${c.name}`}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ];

  const subjectColumns: ColumnDef<SubjectItem>[] = [
    {
      key: 'code',
      header: 'Code',
      render: (s) => <span className="font-mono text-xs font-semibold">{s.code}</span>,
    },
    {
      key: 'name',
      header: t.subjectLabel,
      render: (s) => (
        <span className="font-medium text-slate-900 dark:text-slate-100">{s.name}</span>
      ),
    },
    {
      key: 'class',
      header: t.classLabel,
      render: (s) =>
        s.classInfo ? (
          <span className="text-xs text-slate-600 dark:text-slate-300">
            {s.classInfo.name} ({s.classInfo.section}) · {s.classInfo.academicYear}
          </span>
        ) : (
          '—'
        ),
    },
    {
      key: 'teacher',
      header: t.teacher,
      render: (s) => (
        <span className="text-xs text-slate-700 dark:text-slate-200">
          {s.teacher?.name || 'Unassigned'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: t.actions,
      align: 'end',
      render: (s) => (
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => openSubjectModal(s)}
            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label={`Edit ${s.name}`}
          >
            <Edit2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              setDeleteTarget({
                type: 'subject',
                id: s.id,
                label: `${s.code} - ${s.name}`,
              })
            }
            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50"
            aria-label={`Delete ${s.name}`}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ];

  const enrolledIds = new Set(enrolledStudents.map((s) => s.id));
  const availableStudents = allStudents.filter((s) => !enrolledIds.has(s.id));

  return (
    <DashboardLayout title={t.classesSubjects}>
      <div className="space-y-4">
        {tab === 'classes' ? (
          <DataTable
            columns={classColumns}
            data={filteredClasses}
            rowKey={(c) => c.id}
            loading={loading}
            searchValue={search}
            onSearchChange={setSearch}
            toolbarExtra={
              <>
                <TabSwitch tab={tab} onChange={setTab} />
                <button
                  type="button"
                  onClick={() => openClassModal()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Class</span>
                </button>
              </>
            }
          />
        ) : (
          <DataTable
            columns={subjectColumns}
            data={filteredSubjects}
            rowKey={(s) => s.id}
            loading={loading}
            searchValue={search}
            onSearchChange={setSearch}
            toolbarExtra={
              <>
                <TabSwitch tab={tab} onChange={setTab} />
                <button
                  type="button"
                  onClick={() => openSubjectModal()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Subject</span>
                </button>
              </>
            }
          />
        )}
      </div>

      {/* Class Modal */}
      {classModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveClass}
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl space-y-4"
          >
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {editingClass ? 'Edit Class' : 'Create Class / Section'}
            </h3>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Class Name
              </label>
              <input
                type="text"
                required
                value={clsName}
                onChange={(e) => setClsName(e.target.value)}
                placeholder="e.g. BS Software Engineering"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Section
                </label>
                <input
                  type="text"
                  required
                  value={clsSection}
                  onChange={(e) => setClsSection(e.target.value)}
                  placeholder="A"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Academic Year
                </label>
                <input
                  type="text"
                  required
                  value={clsYear}
                  onChange={(e) => setClsYear(e.target.value)}
                  placeholder="2025-2026"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm font-mono"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setClassModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={savingClass}
                className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium"
              >
                {savingClass ? t.saving : t.save}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Subject Modal */}
      {subjectModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveSubject}
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl space-y-4"
          >
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {editingSubject ? 'Edit Subject' : 'Create Subject & Assign Teacher'}
            </h3>
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-1">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Code
                </label>
                <input
                  type="text"
                  required
                  value={subCode}
                  onChange={(e) => setSubCode(e.target.value)}
                  placeholder="SE-301"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Subject Name
                </label>
                <input
                  type="text"
                  required
                  value={subName}
                  onChange={(e) => setSubName(e.target.value)}
                  placeholder="Web Engineering"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {t.classLabel}
              </label>
              <select
                required
                value={subClassId}
                onChange={(e) => setSubClassId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              >
                <option value="">Select class...</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.section}) · {c.academicYear}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Assigned {t.teacher}
              </label>
              <select
                required
                value={subTeacherId}
                onChange={(e) => setSubTeacherId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              >
                <option value="">Select teacher...</option>
                {teachers.map((teach) => (
                  <option key={teach.id} value={teach.id}>
                    {teach.name} ({teach.email})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSubjectModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={savingSubject}
                className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium"
              >
                {savingSubject ? t.saving : t.save}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Enrollment Modal */}
      {enrollClass && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Enrollments · {enrollClass.name} ({enrollClass.section})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {enrolledStudents.length} currently enrolled
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEnrollClass(null)}
                className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {availableStudents.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Add Students to Class
                </p>
                <div className="max-h-40 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                  {availableStudents.map((st) => {
                    const checked = selectedToEnroll.includes(st.id);
                    return (
                      <label
                        key={st.id}
                        className="flex items-center justify-between px-3 py-2 text-sm cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              setSelectedToEnroll((prev) =>
                                e.target.checked
                                  ? [...prev, st.id]
                                  : prev.filter((id) => id !== st.id)
                              );
                            }}
                            className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                          />
                          <span>{st.name}</span>
                        </div>
                        <span className="font-mono text-xs text-slate-500">{st.rollNo}</span>
                      </label>
                    );
                  })}
                </div>
                <button
                  type="button"
                  disabled={selectedToEnroll.length === 0 || loadingEnroll}
                  onClick={() => void handleEnrollSelected()}
                  className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
                >
                  Enroll Selected ({selectedToEnroll.length})
                </button>
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Currently Enrolled Students
              </p>
              <div className="max-h-56 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                {enrolledStudents.length === 0 ? (
                  <p className="p-4 text-center text-xs text-slate-500">
                    No students enrolled yet.
                  </p>
                ) : (
                  enrolledStudents.map((st) => (
                    <div
                      key={st.id}
                      className="flex items-center justify-between px-3 py-2 text-sm"
                    >
                      <div>
                        <span className="font-medium">{st.name}</span>
                        <span className="ms-2 font-mono text-xs text-slate-500">
                          {st.rollNo}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleUnenroll(st.id)}
                        className="text-xs text-rose-600 hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.label || ''}?`}
        message="This action cannot be undone."
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDeleteConfirm()}
      />
    </DashboardLayout>
  );
}

function TabSwitch({
  tab,
  onChange,
}: {
  tab: 'classes' | 'subjects';
  onChange: (next: 'classes' | 'subjects') => void;
}) {
  return (
    <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
      <button
        type="button"
        onClick={() => onChange('classes')}
        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
          tab === 'classes'
            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
            : 'text-slate-600 dark:text-slate-300'
        }`}
      >
        Classes & Sections
      </button>
      <button
        type="button"
        onClick={() => onChange('subjects')}
        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
          tab === 'subjects'
            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
            : 'text-slate-600 dark:text-slate-300'
        }`}
      >
        Subjects
      </button>
    </div>
  );
}
