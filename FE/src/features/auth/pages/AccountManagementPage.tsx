import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Globe,
  Loader2,
  RotateCcw,
  Search,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { useMemo, useRef, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/shared/components';
import { isValidUniversityDomain } from '../../../shared/lib/validation';
import {
  ApiError,
  apiRequest,
  ensureCsrfCookie,
} from '../../../shared/api/client';
import {
  Alert,
  Badge,
  Button,
  FormField,
  Input,
  Pagination,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '../../../shared/ui';
import type {
  AccountListResponse,
  AuthActivePjAssignment,
  AuthUser,
  UniversityDomain,
} from '../api/authApi';
import { InviteAccountDialog } from '../components/InviteAccountDialog';
import {
  ACCOUNT_ROLE_OPTIONS,
  getAccountRoleMeta,
  type ManagedAccountRole,
} from '../data/accountRoles';
import { useAuth } from '../hooks/useAuth';
import '../styles/accountManagement.css';

type RoleFilter = 'all' | ManagedAccountRole;

const roleFilterOptions = [
  { value: 'all' as const, label: 'Semua jenis akun' },
  ...ACCOUNT_ROLE_OPTIONS.map(({ role, shortLabel }) => ({
    value: role,
    label: shortLabel,
  })),
];

const PAGE_SIZE = 25;
const accountKey = ['auth', 'accounts'] as const;
const domainKey = ['auth', 'university-domains'] as const;

function getUserPjCourses(user: AuthUser): AuthActivePjAssignment[] {
  if (user.active_pj_assignments && user.active_pj_assignments.length > 0) {
    return user.active_pj_assignments;
  }
  return user.active_pj_assignment ? [user.active_pj_assignment] : [];
}

function getAccountStatus(user: AuthUser): {
  label: string;
  tone: 'success' | 'accent' | 'secondary' | 'danger';
} {
  if (!user.is_active) {
    return { label: 'Nonaktif', tone: 'danger' };
  }
  if (!user.activated_at) {
    return { label: 'Menunggu Aktivasi', tone: 'accent' };
  }
  if (user.profile_completed_at === null) {
    return { label: 'Menunggu Profil', tone: 'secondary' };
  }
  return { label: 'Aktif', tone: 'success' };
}

export function AccountManagementPage() {
  const auth = useAuth();
  const queryClient = useQueryClient();
  const domainFormRef = useRef<HTMLFormElement | null>(null);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [actionError, setActionError] = useState<string | null>(null);
  const [domainError, setDomainError] = useState<string | null>(null);
  const [domainFieldError, setDomainFieldError] = useState<string | null>(null);
  const [resendingUserId, setResendingUserId] = useState<number | null>(null);
  const [accountToDelete, setAccountToDelete] = useState<AuthUser | null>(null);
  const [assignmentToRelease, setAssignmentToRelease] =
    useState<AuthActivePjAssignment | null>(null);

  const accounts = useQuery({
    queryKey: accountKey,
    queryFn: ({ signal }) =>
      apiRequest<AccountListResponse>('/api/v1/auth/users', { signal }),
    retry: false,
  });

  const domains = useQuery({
    queryKey: domainKey,
    queryFn: ({ signal }) =>
      apiRequest<{ data: UniversityDomain[] }>(
        '/api/v1/auth/university-domains',
        { signal },
      ),
    retry: false,
  });

  const addDomainMutation = useMutation({
    mutationFn: async (domain: string) => {
      await ensureCsrfCookie();
      return apiRequest('/api/v1/auth/university-domains', {
        method: 'POST',
        body: JSON.stringify({ domain }),
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: domainKey });
      setDomainError(null);
      setDomainFieldError(null);
      domainFormRef.current?.reset();
      toast.success('Domain universitas berhasil ditambahkan.');
    },
    onError: (error) => {
      const message =
        error instanceof ApiError
          ? error.message
          : 'Domain tidak dapat ditambahkan.';
      setDomainError(message);
    },
  });

  const toggleDomainMutation = useMutation({
    mutationFn: async ({
      domain,
      is_active,
    }: {
      domain: string;
      is_active: boolean;
    }) => {
      await ensureCsrfCookie();
      return apiRequest(
        `/api/v1/auth/university-domains/${encodeURIComponent(domain)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ is_active }),
        },
      );
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: domainKey });
      setDomainError(null);
      toast.success('Status domain berhasil diperbarui.');
    },
    onError: (error) => {
      const message =
        error instanceof ApiError
          ? error.message
          : 'Domain tidak dapat diperbarui.';
      setDomainError(message);
    },
  });

  const statusMutation = useMutation({
    mutationFn: async ({
      userId,
      active,
    }: {
      userId: number;
      active: boolean;
    }) => {
      await ensureCsrfCookie();
      return apiRequest(
        `/api/v1/auth/users/${userId}/${active ? 'activate' : 'deactivate'}`,
        { method: 'POST' },
      );
    },
    onSuccess: async (_, variables) => {
      await queryClient.invalidateQueries({ queryKey: accountKey });
      setActionError(null);
      toast.success(
        variables.active
          ? 'Akun berhasil diaktifkan.'
          : 'Akun berhasil dinonaktifkan.',
      );
    },
    onError: (error) => {
      const message =
        error instanceof ApiError
          ? error.message
          : 'Status akun tidak dapat diperbarui.';
      setActionError(message);
    },
  });

  const resendInviteMutation = useMutation({
    mutationFn: async (userId: number) => {
      setResendingUserId(userId);
      await ensureCsrfCookie();
      return apiRequest(`/api/v1/auth/users/${userId}/resend-invite`, {
        method: 'POST',
      });
    },
    onSuccess: () => {
      setActionError(null);
      toast.success('Tautan aktivasi berhasil dikirim ulang.');
    },
    onError: (error) => {
      const message =
        error instanceof ApiError
          ? error.message
          : 'Tautan aktivasi tidak dapat dikirim ulang.';
      setActionError(message);
    },
    onSettled: () => {
      setResendingUserId(null);
    },
  });

  const deleteAccountMutation = useMutation({
    mutationFn: async (userId: number) => {
      await ensureCsrfCookie();
      await apiRequest(`/api/v1/auth/users/${userId}`, { method: 'DELETE' });
    },
    onSuccess: async () => {
      setAccountToDelete(null);
      setActionError(null);
      await queryClient.invalidateQueries({ queryKey: accountKey });
      toast.success('Akun berhasil dihapus.');
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError ? error.message : 'Akun tidak dapat dihapus.',
      );
    },
  });

  const releaseAssignment = useMutation({
    mutationFn: async (assignmentId: number) => {
      await ensureCsrfCookie();
      await apiRequest<void>(`/api/v1/admin/pj-assignments/${assignmentId}`, {
        method: 'DELETE',
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: accountKey });
      setAssignmentToRelease(null);
      toast.success('Penugasan PJ berhasil dihapus.');
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError
          ? error.message
          : 'Penugasan PJ tidak dapat dihapus.',
      );
    },
  });

  const isAccountMutating =
    statusMutation.isPending ||
    resendInviteMutation.isPending ||
    deleteAccountMutation.isPending ||
    releaseAssignment.isPending;

  const allAccounts = useMemo(() => accounts.data?.data ?? [], [accounts.data]);

  const filteredAccounts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return allAccounts.filter((user) => {
      if (
        roleFilter !== 'all' &&
        getAccountRoleMeta(user.role).role !== roleFilter
      ) {
        return false;
      }
      if (!query) {
        return true;
      }
      const pjCoursesText = getUserPjCourses(user)
        .map(
          (c) =>
            `${c.course_code ?? ''} ${c.course_name ?? ''} ${c.class_name ?? ''}`,
        )
        .join(' ');
      const haystack = [
        user.name,
        user.email,
        user.nim_nip ?? '',
        user.organization?.code ?? '',
        user.organization?.name ?? '',
        pjCoursesText,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [allAccounts, roleFilter, searchQuery]);

  const showPjCourseColumn = roleFilter === 'student';

  const pageCount = Math.max(1, Math.ceil(filteredAccounts.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, pageCount);
  const pagedAccounts = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredAccounts.slice(start, start + PAGE_SIZE);
  }, [filteredAccounts, safePage]);

  const activeDomainList = useMemo(
    () =>
      (domains.data?.data ?? [])
        .filter((item) => item.is_active)
        .map((item) => item.domain),
    [domains.data],
  );

  const isDomainMutating =
    addDomainMutation.isPending || toggleDomainMutation.isPending;

  const hasActiveFilter = roleFilter !== 'all' || searchQuery.trim() !== '';

  function submitDomain(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setDomainError(null);
    setDomainFieldError(null);
    const domain = new FormData(event.currentTarget).get('domain');
    if (typeof domain !== 'string') {
      setDomainFieldError('Nama domain universitas wajib diisi.');
      return;
    }
    const normalized = domain.toLowerCase().trim();
    if (!normalized) {
      setDomainFieldError('Nama domain universitas wajib diisi.');
      return;
    }
    if (/[@/\s]/.test(normalized) || /^https?:\/\//.test(normalized)) {
      setDomainFieldError(
        'Masukkan nama domain saja tanpa @, spasi, atau protokol (contoh: student.upi.edu).',
      );
      return;
    }
    if (!isValidUniversityDomain(normalized)) {
      setDomainFieldError(
        'Format domain tidak valid (contoh: upi.edu atau student.upi.edu).',
      );
      return;
    }
    const isDuplicate = (domains.data?.data ?? []).some(
      (item) => item.domain.toLowerCase() === normalized,
    );
    if (isDuplicate) {
      setDomainFieldError('Domain ini sudah terdaftar dalam whitelist.');
      return;
    }
    addDomainMutation.mutate(normalized);
  }

  function resetFilters(): void {
    setRoleFilter('all');
    setSearchQuery('');
    setCurrentPage(1);
  }

  return (
    <div className="acc-page">
      <header className="acc-header">
        <div className="acc-header__text">
          <span className="acc-header__eyebrow">Administrasi Identitas</span>
          <h2 className="acc-header__title">Manajemen Akun</h2>
          <p className="acc-header__desc">
            Kelola akun terundang untuk PJ Mata Kuliah, Ormawa, Petugas Sarpras,
            dan Admin Utama beserta whitelist domain email universitas.
          </p>
        </div>

        <Button
          type="button"
          variant="primary"
          size="md"
          onClick={() => setInviteOpen(true)}
        >
          <UserPlus size={16} strokeWidth={2} aria-hidden="true" />
          <span>Undang Akun</span>
        </Button>
      </header>

      <Tabs defaultValue="accounts" className="acc-tabs">
        <TabsList className="acc-tabs__list" aria-label="Bagian manajemen akun">
          <TabsTrigger value="accounts" className="acc-tabs__trigger">
            <Users size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Daftar Akun</span>
            {accounts.data ? (
              <span className="acc-tabs__count">{allAccounts.length}</span>
            ) : null}
          </TabsTrigger>
          <TabsTrigger value="domains" className="acc-tabs__trigger">
            <Globe size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Domain Universitas</span>
            {domains.data ? (
              <span className="acc-tabs__count">{activeDomainList.length}</span>
            ) : null}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="accounts" className="acc-card">
          <div className="acc-toolbar">
            <div className="acc-search">
              <Search
                size={16}
                strokeWidth={1.75}
                className="acc-search__icon"
                aria-hidden="true"
              />
              <Input
                type="search"
                aria-label="Cari akun"
                className="acc-search__input"
                placeholder="Cari nama, email, NIM/NIP, atau organisasi"
                value={searchQuery}
                onChange={(event) => {
                  setSearchQuery(event.target.value);
                  setCurrentPage(1);
                }}
              />
            </div>

            <Select<RoleFilter>
              items={roleFilterOptions}
              value={roleFilter}
              onValueChange={(value) => {
                if (value) {
                  setRoleFilter(value);
                  setCurrentPage(1);
                }
              }}
            >
              <SelectTrigger
                className="acc-role-filter"
                aria-label="Filter jenis akun"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {roleFilterOptions.map(({ value, label }) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {actionError ? (
            <Alert tone="danger" role="alert">
              {actionError}
            </Alert>
          ) : null}

          {accounts.isPending ? (
            <div className="acc-skeleton-list" role="status" aria-live="polite">
              <p className="acc-header__desc">Memuat daftar akun…</p>
              <div className="acc-skeleton-row" aria-hidden="true" />
              <div className="acc-skeleton-row" aria-hidden="true" />
              <div className="acc-skeleton-row" aria-hidden="true" />
            </div>
          ) : accounts.isError ? (
            <div className="acc-error-box">
              <Alert tone="danger">
                Daftar akun tidak dapat dimuat. Periksa koneksi lalu coba lagi.
              </Alert>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void accounts.refetch()}
              >
                <RotateCcw size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Coba lagi</span>
              </Button>
            </div>
          ) : allAccounts.length === 0 ? (
            <div className="acc-state">
              <span className="acc-state__icon">
                <Users size={20} strokeWidth={1.75} aria-hidden="true" />
              </span>
              <h3 className="acc-state__title">Belum ada akun terdaftar</h3>
              <p className="acc-state__desc">
                Mulai dengan mengundang PJ Mata Kuliah, Ormawa, atau Petugas
                Sarpras pertama ke sistem.
              </p>
              <Button
                type="button"
                variant="primary"
                size="md"
                onClick={() => setInviteOpen(true)}
              >
                <UserPlus size={16} strokeWidth={2} aria-hidden="true" />
                <span>Undang Akun</span>
              </Button>
            </div>
          ) : filteredAccounts.length === 0 ? (
            <div className="acc-state">
              <span className="acc-state__icon">
                <Search size={20} strokeWidth={1.75} aria-hidden="true" />
              </span>
              <h3 className="acc-state__title">
                Tidak ada akun yang sesuai filter
              </h3>
              <p className="acc-state__desc">
                Ubah kata kunci pencarian atau pilih jenis akun lain untuk
                melihat daftar akun.
              </p>
              {hasActiveFilter ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={resetFilters}
                >
                  <RotateCcw size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>Reset filter</span>
                </Button>
              ) : null}
            </div>
          ) : (
            <>
              <div className="acc-table-wrap">
                <table className="acc-table">
                  <thead>
                    <tr>
                      <th scope="col">Pengguna</th>
                      <th scope="col">Jenis Akun</th>
                      {showPjCourseColumn ? (
                        <th scope="col">Mata Kuliah PJ</th>
                      ) : null}
                      <th scope="col">Status</th>
                      <th scope="col">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedAccounts.map((user) => {
                      const roleMeta = getAccountRoleMeta(user.role);
                      const status = getAccountStatus(user);
                      const isSelf = auth.data?.id === user.id;
                      const pjCourses = getUserPjCourses(user);
                      const canToggleActiveStatus =
                        !user.is_active || Boolean(user.activated_at);

                      return (
                        <tr key={user.id}>
                          <td>
                            <div className="acc-user-cell">
                              <span className="acc-user-cell__name">
                                {user.name}
                              </span>
                              <span className="acc-user-cell__email">
                                {user.email}
                              </span>
                              {user.nim_nip || user.organization ? (
                                <div className="acc-user-cell__meta">
                                  {user.nim_nip ? (
                                    <span className="acc-mono">
                                      {user.role === 'student' ? 'NIM' : 'NIP'}:{' '}
                                      {user.nim_nip}
                                    </span>
                                  ) : null}
                                  {user.organization ? (
                                    <span className="acc-mono">
                                      {user.organization.code} (
                                      {user.organization.name})
                                    </span>
                                  ) : null}
                                </div>
                              ) : null}
                            </div>
                          </td>
                          <td data-label="Jenis Akun">
                            <Badge tone={roleMeta.badgeTone}>
                              {roleMeta.shortLabel}
                            </Badge>
                          </td>
                          {showPjCourseColumn ? (
                            <td data-label="Mata Kuliah PJ">
                              {pjCourses.length > 0 ? (
                                <div className="acc-pj-course-list">
                                  {pjCourses.map((course) => (
                                    <div
                                      key={course.id}
                                      className="acc-pj-course-item"
                                    >
                                      {course.course_code ? (
                                        <span className="acc-mono">
                                          {course.course_code}
                                        </span>
                                      ) : null}
                                      <span className="acc-pj-course-name">
                                        {course.course_name ?? 'Mata Kuliah'}
                                        {course.class_name
                                          ? ` (${course.class_name})`
                                          : ''}
                                      </span>
                                      {course.status === 'approved' ? (
                                        <Button
                                          type="button"
                                          variant="ghost"
                                          size="icon"
                                          className="text-danger hover:text-danger"
                                          title="Hapus PJ"
                                          aria-label={`Hapus PJ untuk ${course.course_name ?? 'mata kuliah'}${course.class_name ? ` kelas ${course.class_name}` : ''} dari akun ${user.name}`}
                                          disabled={isAccountMutating}
                                          onClick={() =>
                                            setAssignmentToRelease(course)
                                          }
                                        >
                                          <Trash2
                                            size={16}
                                            aria-hidden="true"
                                          />
                                        </Button>
                                      ) : null}
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <span className="acc-pj-course-empty">
                                  Belum klaim MK
                                </span>
                              )}
                            </td>
                          ) : null}
                          <td data-label="Status">
                            <Badge tone={status.tone}>{status.label}</Badge>
                          </td>
                          <td>
                            {isSelf ? (
                              <span className="acc-self-label">Akun Anda</span>
                            ) : (
                              <div className="acc-table__actions flex flex-wrap items-center justify-end gap-2">
                                {user.is_active && !user.activated_at ? (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    isLoading={resendingUserId === user.id}
                                    disabled={isAccountMutating}
                                    onClick={() =>
                                      resendInviteMutation.mutate(user.id)
                                    }
                                  >
                                    Kirim Ulang Tautan
                                  </Button>
                                ) : null}
                                {canToggleActiveStatus ? (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant={
                                      user.is_active ? 'danger' : 'primary'
                                    }
                                    disabled={isAccountMutating}
                                    onClick={() =>
                                      statusMutation.mutate({
                                        userId: user.id,
                                        active: !user.is_active,
                                      })
                                    }
                                  >
                                    {user.is_active
                                      ? 'Nonaktifkan'
                                      : 'Aktifkan'}
                                  </Button>
                                ) : null}
                                <Button
                                  size="sm"
                                  variant="outline"
                                  aria-label={`Hapus akun ${user.email}`}
                                  disabled={isAccountMutating}
                                  onClick={() => setAccountToDelete(user)}
                                >
                                  Hapus
                                </Button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {filteredAccounts.length > PAGE_SIZE ? (
                <Pagination
                  currentPage={safePage}
                  totalItems={filteredAccounts.length}
                  pageSize={PAGE_SIZE}
                  onPageChange={setCurrentPage}
                  ariaLabel="Navigasi halaman daftar akun"
                  itemLabel="akun"
                />
              ) : null}
            </>
          )}
        </TabsContent>

        <TabsContent value="domains" className="acc-card">
          <div className="acc-domain-header">
            <h3 className="acc-domain-header__title">
              Whitelist Domain Universitas
            </h3>
            <p className="acc-domain-header__desc">
              Email akun PJ Mata Kuliah yang diundang harus menggunakan salah
              satu domain universitas yang aktif di bawah ini.
            </p>
          </div>

          {domainError ? (
            <Alert tone="danger" role="alert">
              {domainError}
            </Alert>
          ) : null}

          <form
            ref={domainFormRef}
            onSubmit={submitDomain}
            className="acc-domain-form"
            noValidate
          >
            <div className="acc-domain-form__field">
              <FormField
                id="university-domain"
                label="Domain email"
                error={domainFieldError ?? undefined}
              >
                <Input
                  id="university-domain"
                  name="domain"
                  className="acc-input-mono"
                  placeholder="student.upi.edu"
                  maxLength={253}
                  hasError={Boolean(domainFieldError)}
                  disabled={isDomainMutating}
                  onChange={() => {
                    if (domainFieldError) {
                      setDomainFieldError(null);
                    }
                  }}
                />
              </FormField>
            </div>
            <Button type="submit" disabled={isDomainMutating}>
              {addDomainMutation.isPending ? (
                <Loader2 size={16} className="acc-spin" aria-hidden="true" />
              ) : null}
              <span>
                {addDomainMutation.isPending
                  ? 'Menyimpan…'
                  : 'Tambahkan domain'}
              </span>
            </Button>
          </form>

          {domains.isPending ? (
            <div className="acc-skeleton-list" role="status" aria-live="polite">
              <p className="acc-header__desc">Memuat daftar domain…</p>
              <div className="acc-skeleton-row" aria-hidden="true" />
              <div className="acc-skeleton-row" aria-hidden="true" />
            </div>
          ) : domains.isError ? (
            <div className="acc-error-box">
              <Alert tone="danger">
                Daftar domain tidak dapat dimuat. Periksa koneksi lalu coba
                lagi.
              </Alert>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void domains.refetch()}
              >
                <RotateCcw size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Coba lagi</span>
              </Button>
            </div>
          ) : domains.data.data.length === 0 ? (
            <div className="acc-state">
              <span className="acc-state__icon">
                <Globe size={20} strokeWidth={1.75} aria-hidden="true" />
              </span>
              <h4 className="acc-state__title">
                Belum ada domain universitas terdaftar
              </h4>
              <p className="acc-state__desc">
                Tambahkan domain email kampus agar admin dapat mengundang akun
                PJ Mata Kuliah.
              </p>
            </div>
          ) : (
            <ul className="acc-domain-list">
              {domains.data.data.map((domain) => (
                <li key={domain.domain} className="acc-domain-item">
                  <div className="acc-domain-item__info">
                    <span className="acc-domain-item__name">
                      {domain.domain}
                    </span>
                    <Badge tone={domain.is_active ? 'success' : 'danger'}>
                      {domain.is_active ? 'Diizinkan' : 'Dinonaktifkan'}
                    </Badge>
                    <span className="acc-domain-item__source">
                      (
                      {domain.source === 'environment'
                        ? 'bawaan sistem'
                        : 'database'}
                      )
                    </span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isDomainMutating}
                    onClick={() =>
                      toggleDomainMutation.mutate({
                        domain: domain.domain,
                        is_active: !domain.is_active,
                      })
                    }
                  >
                    {domain.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        open={accountToDelete !== null}
        onOpenChange={(open) => {
          if (!open && !deleteAccountMutation.isPending) {
            setAccountToDelete(null);
          }
        }}
        title="Hapus akun?"
        description={
          accountToDelete
            ? `Akun ${accountToDelete.name} (${accountToDelete.email}) akan kehilangan akses. Riwayat aktivitasnya tetap tersimpan.`
            : undefined
        }
        tone="destructive"
        confirmLabel="Hapus akun"
        isLoading={deleteAccountMutation.isPending}
        onConfirm={() => {
          if (accountToDelete) {
            deleteAccountMutation.mutate(accountToDelete.id);
          }
        }}
      />

      <ConfirmDialog
        open={assignmentToRelease !== null}
        onOpenChange={(open) => {
          if (!open && !releaseAssignment.isPending) {
            setAssignmentToRelease(null);
          }
        }}
        title="Hapus penugasan PJ?"
        description={
          assignmentToRelease
            ? `Penugasan PJ untuk ${assignmentToRelease.course_name ?? 'mata kuliah ini'}${assignmentToRelease.class_name ? ` (kelas ${assignmentToRelease.class_name})` : ''} akan dilepas.${assignmentToRelease.mata_kuliah_id ? ' Token kelas ini bisa dipakai oleh PJ lain.' : ''}`
            : undefined
        }
        tone="destructive"
        confirmLabel="Hapus PJ"
        isLoading={releaseAssignment.isPending}
        onConfirm={() => {
          if (assignmentToRelease) {
            releaseAssignment.mutate(assignmentToRelease.id);
          }
        }}
      />

      <InviteAccountDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        activeDomains={activeDomainList}
        onCreated={() =>
          queryClient.invalidateQueries({ queryKey: accountKey })
        }
      />
    </div>
  );
}
