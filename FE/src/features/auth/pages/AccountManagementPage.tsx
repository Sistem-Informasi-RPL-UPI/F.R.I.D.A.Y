import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import {
  ApiError,
  apiRequest,
  ensureCsrfCookie,
} from '../../../shared/api/client';
import { Alert, Button, Card, FormField, Input } from '../../../shared/ui';
import type { AuthUser } from '../api/authApi';

interface UniversityDomain {
  id: number | null;
  domain: string;
  is_active: boolean;
  source: 'environment' | 'database';
}

interface AccountInput {
  name: string;
  email: string;
  role: AuthUser['role'];
  phone?: string;
  organization?: {
    code: string;
    name: string;
    faculty?: string;
    logo_url?: string;
    contact_email?: string;
    contact_phone?: string;
  };
}

const accountKey = ['auth', 'accounts'] as const;
const domainKey = ['auth', 'university-domains'] as const;

export function AccountManagementPage() {
  const queryClient = useQueryClient();
  const accountFormRef = useRef<HTMLFormElement | null>(null);
  const domainFormRef = useRef<HTMLFormElement | null>(null);
  const [role, setRole] =
    useState<Exclude<AuthUser['role'], null>>('organization');
  const [formError, setFormError] = useState<string | null>(null);
  const accounts = useQuery({
    queryKey: accountKey,
    queryFn: ({ signal }) =>
      apiRequest<{ data: AuthUser[] }>('/api/v1/auth/users', { signal }),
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
  const createAccount = useMutation({
    mutationFn: async (input: AccountInput) => {
      await ensureCsrfCookie();
      return apiRequest('/api/v1/auth/users', {
        method: 'POST',
        body: JSON.stringify(input),
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: accountKey });
      setFormError(null);
      accountFormRef.current?.reset();
      toast.success(
        'Akun berhasil dibuat dan instruksi aktivasi telah dikirim.',
      );
    },
    onError: (error) =>
      setFormError(
        error instanceof ApiError ? error.message : 'Akun tidak dapat dibuat.',
      ),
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
      setFormError(null);
      domainFormRef.current?.reset();
      toast.success('Domain universitas berhasil ditambahkan.');
    },
    onError: (error) =>
      setFormError(
        error instanceof ApiError
          ? error.message
          : 'Domain tidak dapat ditambahkan.',
      ),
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
      setFormError(null);
      toast.success('Status domain berhasil diperbarui.');
    },
    onError: (error) =>
      setFormError(
        error instanceof ApiError
          ? error.message
          : 'Domain tidak dapat diperbarui.',
      ),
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
      setFormError(null);
      toast.success(
        variables.active
          ? 'Akun berhasil diaktifkan.'
          : 'Akun berhasil dinonaktifkan.',
      );
    },
    onError: (error) =>
      setFormError(
        error instanceof ApiError
          ? error.message
          : 'Status akun tidak dapat diperbarui.',
      ),
  });

  function submitAccount(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const input: AccountInput = {
      name: String(formData.get('name') ?? ''),
      email: String(formData.get('email') ?? ''),
      role,
      phone: String(formData.get('phone') ?? '') || undefined,
    };
    if (role === 'organization') {
      input.organization = {
        code: String(formData.get('organization_code') ?? ''),
        name: String(formData.get('organization_name') ?? ''),
        faculty: String(formData.get('faculty') ?? '') || undefined,
        logo_url: String(formData.get('logo_url') ?? '') || undefined,
        contact_email: String(formData.get('contact_email') ?? '') || undefined,
        contact_phone: String(formData.get('contact_phone') ?? '') || undefined,
      };
    }
    createAccount.mutate(input);
  }

  function submitDomain(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const domain = new FormData(event.currentTarget).get('domain');
    if (typeof domain === 'string') {
      addDomainMutation.mutate(domain.toLowerCase().trim());
    }
  }

  const isDomainMutating =
    addDomainMutation.isPending || toggleDomainMutation.isPending;

  return (
    <main style={{ display: 'grid', gap: '1.5rem' }}>
      <section>
        <h1>Manajemen akun</h1>
        <p>
          Buat akun terkelola, atur akses, dan kelola domain email universitas.
        </p>
      </section>
      {formError ? (
        <Alert tone="danger" role="alert">
          {formError}
        </Alert>
      ) : null}
      <Card>
        <h2>Buat akun</h2>
        <form
          ref={accountFormRef}
          onSubmit={submitAccount}
          style={{ display: 'grid', gap: '1rem' }}
        >
          <FormField id="account-name" label="Nama">
            <Input
              id="account-name"
              name="name"
              required
              maxLength={255}
              disabled={createAccount.isPending}
            />
          </FormField>
          <FormField id="account-email" label="Email">
            <Input
              id="account-email"
              name="email"
              type="email"
              required
              maxLength={255}
              disabled={createAccount.isPending}
            />
          </FormField>
          <FormField id="account-role" label="Jenis akun">
            <select
              id="account-role"
              value={role}
              onChange={(event) =>
                setRole(event.target.value as Exclude<AuthUser['role'], null>)
              }
              disabled={createAccount.isPending}
            >
              <option value="student">Mahasiswa</option>
              <option value="organization">Ormawa</option>
              <option value="sarpras">Sarpras</option>
              <option value="super_admin">Admin Utama</option>
            </select>
          </FormField>
          <FormField id="account-phone" label="Nomor kontak">
            <Input
              id="account-phone"
              name="phone"
              type="tel"
              maxLength={24}
              disabled={createAccount.isPending}
            />
          </FormField>
          {role === 'organization' ? (
            <fieldset style={{ display: 'grid', gap: '1rem' }}>
              <legend>Profil organisasi</legend>
              <FormField id="organization-code" label="Kode organisasi">
                <Input
                  id="organization-code"
                  name="organization_code"
                  required
                  maxLength={64}
                  disabled={createAccount.isPending}
                />
              </FormField>
              <FormField id="organization-name" label="Nama organisasi">
                <Input
                  id="organization-name"
                  name="organization_name"
                  required
                  maxLength={255}
                  disabled={createAccount.isPending}
                />
              </FormField>
              <FormField id="organization-faculty" label="Fakultas">
                <Input
                  id="organization-faculty"
                  name="faculty"
                  maxLength={255}
                  disabled={createAccount.isPending}
                />
              </FormField>
              <FormField id="organization-logo" label="URL logo">
                <Input
                  id="organization-logo"
                  name="logo_url"
                  type="url"
                  maxLength={2048}
                  disabled={createAccount.isPending}
                />
              </FormField>
              <FormField id="organization-contact-email" label="Email kontak">
                <Input
                  id="organization-contact-email"
                  name="contact_email"
                  type="email"
                  maxLength={255}
                  disabled={createAccount.isPending}
                />
              </FormField>
              <FormField id="organization-contact-phone" label="Telepon kontak">
                <Input
                  id="organization-contact-phone"
                  name="contact_phone"
                  type="tel"
                  maxLength={24}
                  disabled={createAccount.isPending}
                />
              </FormField>
            </fieldset>
          ) : null}
          <Button type="submit" disabled={createAccount.isPending}>
            {createAccount.isPending
              ? 'Membuat akun…'
              : 'Buat akun dan kirim instruksi'}
          </Button>
        </form>
      </Card>
      <Card>
        <h2>Akun terdaftar</h2>
        {accounts.isPending ? <p role="status">Memuat akun…</p> : null}
        {accounts.isError ? (
          <Alert tone="danger">Daftar akun tidak dapat dimuat.</Alert>
        ) : null}
        {accounts.data ? (
          <div style={{ overflowX: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>Nama</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {accounts.data.data.map((user) => (
                  <tr key={user.id}>
                    <td>{user.name}</td>
                    <td>{user.email}</td>
                    <td>{user.role}</td>
                    <td>
                      {user.is_active
                        ? user.activated_at
                          ? 'Aktif'
                          : 'Menunggu pengaturan password'
                        : 'Dinonaktifkan'}
                    </td>
                    <td>
                      <Button
                        type="button"
                        size="sm"
                        variant={user.is_active ? 'danger' : 'primary'}
                        disabled={statusMutation.isPending}
                        onClick={() =>
                          statusMutation.mutate({
                            userId: user.id,
                            active: !user.is_active,
                          })
                        }
                      >
                        {user.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </Card>
      <Card>
        <h2>Whitelist domain universitas</h2>
        <form
          ref={domainFormRef}
          onSubmit={submitDomain}
          style={{
            display: 'flex',
            gap: '0.75rem',
            flexWrap: 'wrap',
            alignItems: 'end',
          }}
        >
          <FormField id="university-domain" label="Domain email">
            <Input
              id="university-domain"
              name="domain"
              placeholder="domain.universitas"
              required
              maxLength={253}
              disabled={isDomainMutating}
            />
          </FormField>
          <Button type="submit" disabled={isDomainMutating}>
            {addDomainMutation.isPending ? 'Menyimpan…' : 'Tambahkan domain'}
          </Button>
        </form>
        {domains.isPending ? <p role="status">Memuat domain…</p> : null}
        {domains.isError ? (
          <Alert tone="danger">Daftar domain tidak dapat dimuat.</Alert>
        ) : null}
        {domains.data ? (
          <ul>
            {domains.data.data.map((domain) => (
              <li
                key={domain.domain}
                style={{
                  display: 'flex',
                  gap: '1rem',
                  alignItems: 'center',
                  marginBlock: '0.5rem',
                }}
              >
                <span>
                  {domain.domain} —{' '}
                  {domain.is_active ? 'Diizinkan' : 'Dinonaktifkan'} (
                  {domain.source === 'environment' ? 'environment' : 'database'}
                  )
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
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
        ) : null}
      </Card>
    </main>
  );
}
