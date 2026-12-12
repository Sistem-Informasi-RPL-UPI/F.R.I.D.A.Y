import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { authQueryKey, type AuthUser } from '../features/auth/api/authApi';
import { App } from './App';

function renderApp(path: string, role: AuthUser['role'] = 'student') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  queryClient.setQueryData(authQueryKey, {
    id: 1,
    name: 'Test User',
    email: 'student@example.edu',
    role,
    nim_nip: null,
    phone: null,
    is_active: true,
    email_verified_at: '2026-01-01T00:00:00.000Z',
    activated_at: '2026-01-01T00:00:00.000Z',
    organization: null,
  } satisfies AuthUser);

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('application foundation & PRD Mind Mapping Jadwal v1.3 multi-page workflow', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders the home screen without an API connection', () => {
    renderApp('/pj');

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'FRIDAY',
    );
  });

  it('handles unknown routes and allows returning home', () => {
    renderApp('/unknown');

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Page not found',
    );

    fireEvent.click(screen.getByRole('link', { name: 'Return home' }));

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'FRIDAY',
    );
  });

  it('navigates across multi-page /admin/... sidebar routes and auto-collapses on matrix page', () => {
    renderApp('/admin/dosen', 'super_admin');

    expect(screen.getByRole('heading', { name: 'Kelola Dosen' })).toBeTruthy();

    fireEvent.click(
      screen.getByRole('link', { name: /Penjadwalan & Mind Mapping/i }),
    );
    expect(
      screen.getByRole('heading', { name: /Integrator & Generator Jadwal/i }),
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: /Generate Jadwal Otomatis/i }),
    );
    expect(screen.getByText(/Laporan Audit Generator/i)).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', {
        name: /Buka Matriks Mind Mapping \(37 Ruangan\)/i,
      }),
    );
    expect(
      screen.getByRole('heading', {
        name: /Matriks Mind Mapping \(37 Ruangan\)/i,
      }),
    ).toBeTruthy();

    // Verify Teknik Komputer + Laboratorium Praktikum (TK402) was generated directly into Room 27 (E1.004 LAB ROBOTIKA)
    const slot27 = screen.getByTestId('slot-RABU-27-1');
    expect(slot27.textContent).toContain('TK402');

    const sidebar = screen.getByRole('complementary', {
      name: /Sidebar Navigasi Admin/i,
    });
    expect(sidebar.className).toContain('ds-sidebar--collapsed');
  });

  it('prompts break split confirmation when 5 SKS course is placed at Pos 4 and splits into 3+2 SKS (FR-S1..FR-S6)', () => {
    renderApp('/admin/jadwal/matriks', 'super_admin');

    fireEvent.click(screen.getByText(/Praktikum Jaringan & Sistem Tertanam/i));

    fireEvent.change(screen.getByLabelText(/Ruangan \(1–37\)/i), {
      target: { value: '3' },
    });
    fireEvent.change(screen.getByLabelText(/Pos Awal/i), {
      target: { value: '4' },
    });

    fireEvent.click(
      screen.getByRole('button', { name: /Tempatkan di Slot Ini/i }),
    );

    expect(
      screen.getByText(
        /Mata kuliah ini \(5 SKS\) akan menabrak jam istirahat\. Pecah menjadi 3 SKS sebelum istirahat dan 2 SKS sesudah istirahat\?/i,
      ),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Ya, pecah/i }));

    expect(screen.getByText(/\(1\/2\) Terpisah/i)).toBeTruthy();
    expect(screen.getByText(/\(2\/2\) Terpisah/i)).toBeTruthy();
  });

  it('allows crashing break row (1 SKS) as alternative to splitting in confirmation modal', () => {
    renderApp('/admin/jadwal/matriks', 'super_admin');

    fireEvent.click(screen.getByText(/Praktikum Jaringan & Sistem Tertanam/i));

    fireEvent.change(screen.getByLabelText(/Ruangan \(1–37\)/i), {
      target: { value: '3' },
    });
    fireEvent.change(screen.getByLabelText(/Pos Awal/i), {
      target: { value: '4' },
    });

    fireEvent.click(
      screen.getByRole('button', { name: /Tempatkan di Slot Ini/i }),
    );

    const crashBtn = screen.getByRole('button', {
      name: /Tabrak istirahat \(1 SKS\)/i,
    });
    expect(crashBtn).toBeTruthy();
    fireEvent.click(crashBtn);

    const slot = screen.getByTestId('slot-SENIN-3-4');
    expect(slot.getAttribute('rowspan')).toBe('5');
    expect(slot.textContent).toContain('Tabrak Istirahat');
    expect(screen.queryByText(/\(1\/2\) Terpisah/i)).toBeNull();
  });

  it('restricts sarpras from /admin/users and scheduling menus while allowing super_admin', () => {
    renderApp('/admin/dashboard', 'sarpras');

    expect(screen.queryByRole('link', { name: 'Manajemen Akun' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Kelola Dosen' })).toBeNull();
    expect(
      screen.getByRole('link', { name: /Kelola Peminjaman Ruangan/i }),
    ).toBeTruthy();

    renderApp('/admin/users', 'sarpras');
    expect(
      screen.getByRole('heading', { name: 'Akses tidak diizinkan' }),
    ).toBeTruthy();
    expect(
      screen
        .getByRole('link', { name: 'Kembali ke beranda' })
        .getAttribute('href'),
    ).toBe('/admin/dashboard');
  });

  it('restricts arsip to dashboard and archive verification while blocking super_admin routes', () => {
    renderApp('/admin/peminjaman-ruangan', 'arsip');

    expect(
      screen.getByRole('link', { name: /Verifikasi & Arsip Ormawa/i }),
    ).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Manajemen Akun' })).toBeNull();
    expect(
      screen.queryByRole('link', { name: /Kelola Peminjaman Barang/i }),
    ).toBeNull();

    renderApp('/admin/users', 'arsip');
    expect(
      screen.getByRole('heading', { name: 'Akses tidak diizinkan' }),
    ).toBeTruthy();
  });

  it('allows organization (Ormawa) on borrower workspace and displays Ormawa label', () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    queryClient.setQueryData(authQueryKey, {
      id: 2,
      name: 'Ketua HIMA',
      email: 'hima@upi.edu',
      role: 'organization',
      nim_nip: null,
      phone: null,
      is_active: true,
      email_verified_at: '2026-01-01T00:00:00.000Z',
      activated_at: '2026-01-01T00:00:00.000Z',
      organization: {
        id: 10,
        code: 'HIMARPL',
        name: 'HIMA RPL',
        faculty: 'Kampus Cibiru',
        logo_url: null,
        contact_email: null,
        contact_phone: null,
      },
    } satisfies AuthUser);

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/']}>
          <App />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getByText('Ormawa • HIMA RPL')).toBeTruthy();
    expect(screen.getByText('Pinjam Barang & Alat')).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Peminjaman Barang' }),
    ).toBeTruthy();
  });

  it('hides item-loan history for student PJ and shows both item and room history for organization', () => {
    const studentRender = renderApp('/pj/riwayat-peminjaman', 'student');

    expect(
      screen.getAllByRole('heading', { name: 'Riwayat Peminjaman' }),
    ).toHaveLength(2);
    expect(
      screen.queryByRole('heading', { name: 'Riwayat Peminjaman Barang' }),
    ).toBeNull();
    expect(
      screen.getByRole('heading', { name: 'Riwayat Peminjaman Ruangan' }),
    ).toBeTruthy();
    studentRender.unmount();

    renderApp('/organisasi/riwayat-peminjaman', 'organization');

    expect(
      screen.getByRole('heading', { name: 'Riwayat Peminjaman Barang' }),
    ).toBeTruthy();
    expect(screen.getAllByText('Organisasi · HIMARPL')).toHaveLength(2);
  });

  it('restricts item-loan navigation, routes, and catalog strictly to organization accounts', () => {
    const pjDashboardRender = renderApp('/pj', 'student');
    expect(
      screen.queryByRole('link', { name: 'Peminjaman Barang' }),
    ).toBeNull();
    expect(screen.queryByText('Pinjam Barang & Alat')).toBeNull();
    pjDashboardRender.unmount();

    const pjRouteRender = renderApp('/pj/peminjaman-barang', 'student');
    expect(
      screen.getByRole('heading', { name: 'Page not found' }),
    ).toBeTruthy();
    pjRouteRender.unmount();

    const pjToOrgRouteRender = renderApp(
      '/organisasi/peminjaman-barang',
      'student',
    );
    expect(
      screen.queryByRole('heading', { name: 'Peminjaman Barang Kegiatan' }),
    ).toBeNull();
    expect(
      screen.getByRole('heading', { name: 'Akses tidak diizinkan' }),
    ).toBeTruthy();
    pjToOrgRouteRender.unmount();

    const pjGenericRouteRender = renderApp('/peminjaman-barang', 'student');
    expect(
      screen.queryByRole('heading', { name: 'Peminjaman Barang Kegiatan' }),
    ).toBeNull();
    expect(
      screen.getByRole('heading', { name: 'Akses tidak diizinkan' }),
    ).toBeTruthy();
    pjGenericRouteRender.unmount();

    const organizationRender = renderApp(
      '/organisasi/peminjaman-barang',
      'organization',
    );

    expect(
      screen.getByRole('heading', {
        name: 'Peminjaman Barang Kegiatan',
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Peminjaman Barang' }),
    ).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Kabel HDMI' })).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: 'Proyektor Epson EB-X06' }),
    ).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Speaker' })).toBeTruthy();
    organizationRender.unmount();

    renderApp('/peminjaman-barang', 'organization');

    expect(
      screen.getByRole('heading', { name: 'Peminjaman Barang Kegiatan' }),
    ).toBeTruthy();
  });

  it('allows super_admin and sarpras to switch between admin portal and Portal Mahasiswa', () => {
    const superAdminRender = renderApp('/admin/dashboard', 'super_admin');
    expect(screen.getByText('Dashboard Admin Akademik')).toBeTruthy();
    expect(
      screen
        .getByRole('link', { name: /Lihat Portal Mahasiswa/i })
        .getAttribute('href'),
    ).toBe('/pj');

    fireEvent.click(
      screen.getByRole('link', { name: /Lihat Portal Mahasiswa/i }),
    );

    expect(
      screen.getByRole('heading', { name: 'Halo, Alya Rahmadani' }),
    ).toBeTruthy();
    expect(screen.getByText('Admin Utama')).toBeTruthy();

    fireEvent.click(screen.getByRole('link', { name: 'Area Admin Jadwal' }));
    expect(screen.getByText('Dashboard Admin Akademik')).toBeTruthy();
    superAdminRender.unmount();

    renderApp('/admin/dashboard', 'sarpras');
    expect(screen.getByText('Dashboard Admin Akademik')).toBeTruthy();

    fireEvent.click(
      screen.getByRole('link', { name: /Lihat Portal Mahasiswa/i }),
    );

    expect(
      screen.getByRole('heading', { name: 'Halo, Alya Rahmadani' }),
    ).toBeTruthy();
    expect(screen.getByText('Petugas Sarpras')).toBeTruthy();

    fireEvent.click(screen.getByRole('link', { name: 'Area Admin Jadwal' }));
    expect(screen.getByText('Dashboard Admin Akademik')).toBeTruthy();
  });

  it('renders /register with standalone AuthLayout without global Navbar', () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/register']}>
          <App />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(
      screen.getByRole('heading', { name: 'Buat akun mahasiswa' }),
    ).toBeTruthy();
    expect(
      screen.queryByRole('link', { name: 'Area Admin Jadwal' }),
    ).toBeNull();
  });
});
