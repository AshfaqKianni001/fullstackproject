import { Edit2, Plus, Trash2 } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { DashboardLayout } from '../../components/layout/DashboardLayout.tsx';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.tsx';
import { DataTable, type ColumnDef } from '../../components/ui/DataTable.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { useLanguage } from '../../i18n/LanguageContext.tsx';
import { apiRequest } from '../../services/api.ts';
import type {
  ClassItem,
  DirectoryUser,
  PaginationInfo,
  UserRole,
  UserStatus,
} from '../../types/index.ts';

export function UsersManagement() {
  const { t } = useLanguage();
  const { showToast } = useToast();

  const [users, setUsers] = useState<DirectoryUser[]>([]);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [pagination, setPagination] = useState<PaginationInfo>({
    total: 0,
    page: 1,
    limit: 15,
    totalPages: 1,
  });
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<DirectoryUser | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<DirectoryUser | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Form fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [rollNo, setRollNo] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<UserRole>('student');
  const [status, setStatus] = useState<UserStatus>('active');
  const [password, setPassword] = useState('');
  const [classId, setClassId] = useState('');

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '15',
      });
      if (roleFilter !== 'all') params.set('role', roleFilter);
      if (search.trim()) params.set('search', search.trim());

      const res = await apiRequest<{ data: DirectoryUser[]; pagination: PaginationInfo }>(
        `/api/users?${params.toString()}`
      );
      setUsers(res.data);
      setPagination(res.pagination);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load users', 'error');
    } finally {
      setLoading(false);
    }
  }, [page, roleFilter, search, showToast]);

  const loadClasses = useCallback(async () => {
    try {
      const res = await apiRequest<{ data: ClassItem[] }>('/api/classes?limit=100');
      setClasses(res.data);
    } catch {
      // Ignore optional classes dropdown failure
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    void loadClasses();
  }, [loadClasses]);

  const openCreateModal = () => {
    setEditingUser(null);
    setName('');
    setEmail('');
    setRollNo('');
    setPhone('');
    setRole(roleFilter === 'teacher' ? 'teacher' : 'student');
    setStatus('active');
    setPassword('');
    setClassId('');
    setModalOpen(true);
  };

  const openEditModal = (u: DirectoryUser) => {
    setEditingUser(u);
    setName(u.name);
    setEmail(u.email);
    setRollNo(u.rollNo || '');
    setPhone(u.phone || '');
    setRole(u.role);
    setStatus(u.status);
    setPassword('');
    setClassId('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingUser) {
        await apiRequest(`/api/users/${editingUser.id}`, {
          method: 'PATCH',
          body: {
            name,
            email,
            rollNo: role === 'student' ? rollNo || null : null,
            phone: phone || null,
            role,
            status,
            ...(password ? { password } : {}),
          },
        });
        showToast('User updated successfully', 'success');
      } else {
        await apiRequest('/api/users', {
          method: 'POST',
          body: {
            name,
            email,
            rollNo: role === 'student' ? rollNo : undefined,
            phone: phone || undefined,
            role,
            status,
            password,
            classId: role === 'student' && classId ? classId : undefined,
          },
        });
        showToast('User created successfully', 'success');
      }
      setModalOpen(false);
      await loadUsers();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save user', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/users/${deleteTarget.id}`, { method: 'DELETE' });
      showToast('User deleted', 'success');
      setDeleteTarget(null);
      await loadUsers();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete user', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const columns: ColumnDef<DirectoryUser>[] = [
    {
      key: 'name',
      header: t.fullName,
      render: (u) => (
        <div>
          <div className="font-medium text-slate-900 dark:text-slate-100">{u.name}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400">{u.email}</div>
        </div>
      ),
    },
    {
      key: 'role',
      header: t.role,
      render: (u) => (
        <span className="text-xs font-medium capitalize text-slate-700 dark:text-slate-300">
          {u.role === 'admin' ? t.admin : u.role === 'teacher' ? t.teacher : t.student}
        </span>
      ),
    },
    {
      key: 'rollOrClass',
      header: `${t.rollNo} / ${t.classLabel}`,
      render: (u) =>
        u.role === 'student' ? (
          <div className="text-xs">
            <span className="font-mono text-slate-700 dark:text-slate-200">
              {u.rollNo || '—'}
            </span>
            {u.classes && u.classes.length > 0 && (
              <div className="text-slate-500 dark:text-slate-400">
                {u.classes.map((c) => `${c.name} (${c.section})`).join(', ')}
              </div>
            )}
          </div>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
    {
      key: 'phone',
      header: t.phone,
      render: (u) => (
        <span className="font-mono text-xs text-slate-600 dark:text-slate-300">
          {u.phone || '—'}
        </span>
      ),
    },
    {
      key: 'status',
      header: t.status,
      render: (u) => (
        <span
          className={`text-xs font-medium ${
            u.status === 'active'
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-slate-400 dark:text-slate-500'
          }`}
        >
          {u.status === 'active' ? t.active : t.inactive}
        </span>
      ),
    },
    {
      key: 'actions',
      header: t.actions,
      align: 'end',
      render: (u) => (
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => openEditModal(u)}
            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            title={t.edit}
            aria-label={`Edit ${u.name}`}
          >
            <Edit2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(u)}
            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50"
            title={t.delete}
            aria-label={`Delete ${u.name}`}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout title={t.users}>
      <div className="space-y-4">
        <DataTable
          columns={columns}
          data={users}
          rowKey={(u) => u.id}
          loading={loading}
          searchValue={search}
          onSearchChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          pagination={pagination}
          onPageChange={setPage}
          toolbarExtra={
            <>
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                {(['all', 'student', 'teacher', 'admin'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      setRoleFilter(tab);
                      setPage(1);
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      roleFilter === tab
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                    }`}
                  >
                    {tab === 'all'
                      ? 'All'
                      : tab === 'student'
                        ? 'Students'
                        : tab === 'teacher'
                          ? 'Teachers'
                          : 'Admins'}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>{t.addNew}</span>
              </button>
            </>
          }
        />
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {editingUser ? `Edit ${editingUser.name}` : 'Create New User'}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  {t.role}
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                >
                  <option value="student">{t.student}</option>
                  <option value="teacher">{t.teacher}</option>
                  <option value="admin">{t.admin}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  {t.status}
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as UserStatus)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                >
                  <option value="active">{t.active}</option>
                  <option value="inactive">{t.inactive}</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {t.fullName}
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  {t.email}
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  {t.phone}
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
            </div>

            {role === 'student' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    {t.rollNo}
                  </label>
                  <input
                    type="text"
                    required
                    value={rollNo}
                    onChange={(e) => setRollNo(e.target.value)}
                    placeholder="BSSE-2026-021"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm font-mono"
                  />
                </div>
                {!editingUser && (
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Initial Class Enrollment
                    </label>
                    <select
                      value={classId}
                      onChange={(e) => setClassId(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                    >
                      <option value="">None</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.section})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {editingUser ? 'New Password (leave blank to keep current)' : t.passwordLabel}
              </label>
              <input
                type="password"
                required={!editingUser}
                minLength={editingUser ? undefined : 6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={editingUser ? 'Optional' : 'Minimum 6 characters'}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium disabled:opacity-60"
              >
                {saving ? t.saving : t.save}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.name || 'user'}?`}
        message="This permanently removes the user account and associated attendance records. This action cannot be undone."
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />
    </DashboardLayout>
  );
}
