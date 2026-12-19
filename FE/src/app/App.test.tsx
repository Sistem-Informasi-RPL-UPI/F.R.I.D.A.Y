import { fireEvent, render, screen, within } from '@testing-library/react';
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

async function selectBreakSlot() {
  fireEvent.click(screen.getByLabelText(/Ruangan \(1–48\)/i));
  const room = await screen.findByRole('option', { name: /^#3 / });
  fireEvent.pointerDown(room);
  fireEvent.click(room);
  fireEvent.click(screen.getByLabelText(/Pos Awal/i));
  const position = await screen.findByRole('option', { name: /^Pos 4$/ });
  fireEvent.pointerDown(position);
  fireEvent.click(position);
}

describe('application foundation & PRD Mind Mapping Jadwal v1.3 multi-page workflow', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders the home screen without an API connection', () => {
    renderApp('/pj');

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('SIPPP');
  });

  it('handles unknown routes and allows returning home', () => {
    renderApp('/unknown');

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Halaman tidak ditemukan',
    );

    fireEvent.click(screen.getByRole('link', { name: 'Kembali ke beranda' }));

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('SIPPP');
  });

  it('navigates across multi-page /admin/... sidebar routes and auto-collapses on matrix page', async () => {
    renderApp('/admin/dosen', 'super_admin');

    expect(screen.getByText('Master Data & Kelola Dosen')).toBeTruthy();

    fireEvent.click(
      screen.getByRole('link', { name: /Penjadwalan & Mind Mapping/i }),
    );
    expect(
      screen.getByRole('heading', { name: /Integrator & Generator Jadwal/i }),
    ).toBeTruthy();

    const generate = screen.getByRole('button', {
      name: /Generate Jadwal Otomatis/i,
    });
    fireEvent.click(generate);
    expect(generate.hasAttribute('disabled')).toBe(true);
    expect(
      screen.getByText(/Sedang menyusun jadwal perkuliahan/i),
    ).toBeTruthy();
    expect(await screen.findByText(/Laporan Audit Generator/i)).toBeTruthy();
    expect(generate.hasAttribute('disabled')).toBe(false);

    fireEvent.click(
      screen.getByRole('button', {
        name: /Buka Matriks Mind Mapping \(47 Ruangan\)/i,
      }),
    );
    expect(
      screen.getByRole('heading', {
        name: /Matriks Mind Mapping \(47 Ruangan\)/i,
      }),
    ).toBeTruthy();

    // Verify Teknik Komputer + Laboratorium Praktikum (TK402) was generated directly into Room 27 (E1.004 LAB ROBOTIKA)
    const slot27 = screen.getByTestId('slot-RABU-27-7');
    expect(slot27.textContent).toContain('TK402');

    const sidebar = screen.getByRole('complementary', {
      name: /Sidebar Navigasi Admin/i,
    });
    expect(sidebar.className).toContain('ds-sidebar--collapsed');
  });

  it('moves feedback between matrix slots and clears it when dragging ends', () => {
    renderApp('/admin/jadwal/matriks?hari=SENIN', 'super_admin');
    const source = screen.getByText(/Praktikum Jaringan & Sistem Tertanam/i);
    const occupied = screen.getByTestId('slot-SENIN-1-1');
    const split = screen.getByTestId('slot-SENIN-3-4');
    const free = screen.getByTestId('slot-SENIN-3-7');
    fireEvent.dragStart(source, { dataTransfer: { setData() {} } });
    fireEvent.dragOver(occupied);
    expect(occupied.classList.contains('ds-matrix-slot--invalid')).toBe(true);
    expect(screen.getByRole('alert').textContent).toContain('RL301');
    fireEvent.dragOver(split);
    expect(occupied.classList.contains('ds-matrix-slot--invalid')).toBe(false);
    expect(split.classList.contains('ds-matrix-slot--split')).toBe(true);
    expect(screen.queryByTestId('floating-rejection-alert')).toBeNull();
    fireEvent.dragOver(free);
    expect(split.classList.contains('ds-matrix-slot--split')).toBe(false);
    expect(free.classList.contains('ds-matrix-slot--valid')).toBe(true);
    fireEvent.dragEnd(source);
    expect(free.classList.contains('ds-matrix-slot--valid')).toBe(false);
  });

  it('updates card highlights as the matrix search changes and clears', () => {
    renderApp('/admin/jadwal/matriks?hari=SENIN', 'super_admin');
    const search = screen.getByLabelText('Cari di Matriks Mind Mapping');
    const card = screen
      .getByTestId('slot-SENIN-1-1')
      .querySelector('[draggable]');
    fireEvent.change(search, { target: { value: 'RL301' } });
    expect(card?.className).toContain('ds-course-card--highlight');
    fireEvent.change(search, { target: { value: 'GD201' } });
    expect(card?.className).toContain('ds-course-card--dimmed');
    fireEvent.change(search, { target: { value: '' } });
    expect(card?.className).not.toMatch(/--highlight|--dimmed/);
  });

  it('places a parked course in the first suggested slot and restores it on undo', () => {
    renderApp('/admin/jadwal/matriks', 'super_admin');
    const parkedName = /Praktikum Jaringan & Sistem Tertanam/i;
    fireEvent.click(screen.getByText(parkedName));
    const dialog = within(screen.getByRole('dialog'));
    const suggestion = dialog.getAllByRole('button', {
      name: 'Pilih Slot Ini',
    })[0]!;
    fireEvent.click(suggestion);

    const slot = screen.getByTestId('slot-SENIN-1-7');
    expect(slot.textContent).toContain('TK402');
    expect(slot.getAttribute('rowspan')).toBe('5');
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
    expect(screen.getByTestId('slot-SENIN-1-7').textContent).not.toContain(
      'TK402',
    );
    expect(screen.getByText(parkedName)).toBeTruthy();
  });

  it('prompts break split confirmation when 5 SKS course is placed at Pos 4 and splits into 3+2 SKS (FR-S1..FR-S6)', async () => {
    renderApp('/admin/jadwal/matriks', 'super_admin');

    fireEvent.click(screen.getByText(/Praktikum Jaringan & Sistem Tertanam/i));

    await selectBreakSlot();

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

  it('allows crashing break row (1 SKS) as alternative to splitting in confirmation modal', async () => {
    renderApp('/admin/jadwal/matriks', 'super_admin');

    fireEvent.click(screen.getByText(/Praktikum Jaringan & Sistem Tertanam/i));

    await selectBreakSlot();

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

  it('renders role-specific dashboard for sarpras and blocks admin-only routes', () => {
    renderApp('/admin/dashboard', 'sarpras');

    expect(screen.getByText('Dashboard Petugas Sarpras')).toBeTruthy();
    expect(screen.queryByText(/MK Terjadwal di Matriks/i)).toBeNull();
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

  it('renders dedicated Arsip portal (/arsip/*) with Kelola Peminjaman Ruangan & Arsip and blocks /admin routes', () => {
    const arsipDashboard = renderApp('/arsip/dashboard', 'arsip');

    expect(screen.getByText('Dashboard Bagian Arsip')).toBeTruthy();
    expect(
      screen.getAllByText(/Perlu Verifikasi Arsip/i).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getByRole('link', { name: /Kelola Peminjaman Ruangan & Arsip/i }),
    ).toBeTruthy();
    expect(
      screen.getByRole('link', { name: /Rekap & Ekspor Arsip/i }),
    ).toBeTruthy();
    expect(
      screen.queryByRole('link', { name: /Lihat Portal Mahasiswa/i }),
    ).toBeNull();
    expect(
      screen.queryByRole('link', { name: /Penjadwalan & Mind Mapping/i }),
    ).toBeNull();
    arsipDashboard.unmount();

    const arsipLoans = renderApp('/arsip/peminjaman-ruangan', 'arsip');
    expect(
      screen.getByText(/Periksa dokumen final kegiatan Ormawa/i),
    ).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Manajemen Akun' })).toBeNull();
    arsipLoans.unmount();

    const arsipRecap = renderApp('/arsip/rekap-arsip', 'arsip');
    expect(
      screen.getByText(/Telusuri dokumen final kegiatan Ormawa/i),
    ).toBeTruthy();
    arsipRecap.unmount();

    renderApp('/admin/users', 'arsip');
    expect(
      screen.getByRole('heading', { name: 'Akses tidak diizinkan' }),
    ).toBeTruthy();
  });

  it('routes organization (Ormawa) directly into unified single-flow workspace with profile identity', () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    queryClient.setQueryData(authQueryKey, {
      id: 2,
      name: 'Ketua HIMA',
      email: 'hima@upi.edu',
      role: 'organization',
      nim_nip: null,
      phone: '081234567890',
      is_active: true,
      email_verified_at: '2026-01-01T00:00:00.000Z',
      activated_at: '2026-01-01T00:00:00.000Z',
      profile_completed_at: '2026-01-01T00:00:00.000Z',
      organization: {
        id: 10,
        code: 'HIMARPL',
        name: 'HIMA RPL',
        faculty: 'Kampus Cibiru',
        logo_url: null,
        contact_email: 'hima@upi.edu',
        contact_phone: '081234567890',
      },
    } satisfies AuthUser);

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/']}>
          <App />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const sidebar = screen.getByRole('complementary', {
      name: /Sidebar Navigasi Mahasiswa/i,
    });
    expect(
      screen.getByRole('heading', { name: /Kalender Kegiatan Ormawa/i }),
    ).toBeTruthy();
    expect(
      within(sidebar).getByRole('link', { name: /^Ajukan Peminjaman$/i }),
    ).toBeTruthy();
    expect(
      within(sidebar).getByRole('link', { name: /Status, Dokumen & Arsip/i }),
    ).toBeTruthy();
    expect(
      within(sidebar).getByRole('link', { name: /Pengaturan Profil/i }),
    ).toBeTruthy();
    expect(screen.getAllByText('HIMA RPL').length).toBeGreaterThan(0);
    expect(screen.queryByText(/Halo, Alya Rahmadani/i)).toBeNull();
  });

  it('keeps student PJ history isolated and redirects legacy organization history/item routes cleanly', () => {
    const studentRender = renderApp('/pj/riwayat-peminjaman', 'student');

    expect(
      screen.getAllByRole('heading', { name: 'Riwayat Peminjaman' }),
    ).toHaveLength(1);
    expect(
      screen.queryByRole('heading', { name: 'Riwayat Peminjaman Barang' }),
    ).toBeNull();
    expect(
      screen.getByRole('heading', { name: 'Riwayat Peminjaman Ruangan' }),
    ).toBeTruthy();
    studentRender.unmount();

    renderApp('/organisasi/riwayat-peminjaman', 'organization');

    expect(
      screen.getByRole('heading', {
        name: /Status Pengajuan, Dokumen Final & Arsip/i,
      }),
    ).toBeTruthy();
  });

  it('restricts item-loan routes for student PJ and redirects organization item routes to unified flow', () => {
    const pjDashboardRender = renderApp('/pj', 'student');
    expect(
      screen.queryByRole('link', { name: 'Peminjaman Barang' }),
    ).toBeNull();
    expect(screen.queryByText('Pinjam Barang & Alat')).toBeNull();
    expect(
      screen.queryByRole('link', { name: 'Area Admin Jadwal' }),
    ).toBeNull();
    expect(
      screen.queryByRole('link', { name: 'Portal Organisasi' }),
    ).toBeNull();
    pjDashboardRender.unmount();

    const pjRouteRender = renderApp('/pj/peminjaman-barang', 'student');
    expect(
      screen.getByRole('heading', { name: 'Halaman tidak ditemukan' }),
    ).toBeTruthy();
    pjRouteRender.unmount();

    const pjToOrgRouteRender = renderApp(
      '/organisasi/peminjaman-barang',
      'student',
    );
    expect(
      screen.queryByRole('heading', { name: /Kalender Kegiatan Ormawa/i }),
    ).toBeNull();
    expect(
      screen.getByRole('heading', { name: 'Akses tidak diizinkan' }),
    ).toBeTruthy();
    pjToOrgRouteRender.unmount();

    const pjGenericRouteRender = renderApp('/peminjaman-barang', 'student');
    expect(
      screen.getByRole('heading', { name: 'Akses tidak diizinkan' }),
    ).toBeTruthy();
    pjGenericRouteRender.unmount();

    const organizationRender = renderApp(
      '/organisasi/peminjaman-barang',
      'organization',
    );
    expect(
      screen.getByRole('combobox', { name: 'Jenis peminjaman fasilitas' })
        .textContent,
    ).toBe('Barang Saja');
    organizationRender.unmount();

    renderApp('/peminjaman-barang', 'organization');
    expect(
      screen.getByRole('combobox', { name: 'Jenis peminjaman fasilitas' })
        .textContent,
    ).toBe('Barang Saja');
  });

  it.each([
    ['super_admin', 'Admin Utama', 'Dashboard Admin Utama'],
    ['sarpras', 'Petugas Sarpras', 'Dashboard Petugas Sarpras'],
  ] as const)(
    'shows the admin dashboard without a student portal link for %s',
    (role, roleLabel, dashboardTitle) => {
      renderApp('/pj', role);
      expect(
        screen.getByRole('heading', { name: 'Halo, Alya Rahmadani' }),
      ).toBeTruthy();
      expect(screen.getByText(roleLabel)).toBeTruthy();

      fireEvent.click(screen.getByRole('link', { name: 'Area Admin Jadwal' }));
      expect(screen.getByText(dashboardTitle)).toBeTruthy();
      expect(
        screen.queryByRole('link', { name: /Lihat Portal Mahasiswa/i }),
      ).toBeNull();
    },
  );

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

  it('keeps the same MahasiswaSidebar instance mounted across all /pj/* sidebar routes', () => {
    renderApp('/pj', 'student');

    const initialSidebar = screen.getByRole('complementary', {
      name: /Sidebar Navigasi Mahasiswa/i,
    });
    const banner = screen.getByRole('banner');
    expect(within(banner).getByRole('heading', { level: 2 }).textContent).toBe(
      'Dashboard',
    );

    const steps = [
      { linkName: /Jadwal Kelas Saya/i, expectedTitle: 'Jadwal Kelas Saya' },
      {
        linkName: /Pilih Ruangan & Ajukan/i,
        expectedTitle: 'Pemilihan Ruangan & Jadwal',
      },
      {
        linkName: /Riwayat Perubahan Jadwal/i,
        expectedTitle: 'Riwayat Perubahan Jadwal',
      },
      { linkName: /Pengaturan Akun/i, expectedTitle: 'Pengaturan Akun' },
      { linkName: /^Dashboard$/i, expectedTitle: 'Dashboard' },
    ];

    for (const step of steps) {
      const link = within(initialSidebar).getByRole('link', {
        name: step.linkName,
      });
      fireEvent.click(link);

      const currentSidebar = screen.getByRole('complementary', {
        name: /Sidebar Navigasi Mahasiswa/i,
      });
      expect(currentSidebar).toBe(initialSidebar);
      expect(
        within(banner).getByRole('heading', { level: 2 }).textContent,
      ).toBe(step.expectedTitle);
    }
  });

  it('renders public read-only Peta Jadwal at /peta-jadwal without authentication', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/peta-jadwal']}>
          <App />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByRole('heading', {
        name: /Peta Jadwal Perkuliahan & Ruangan/i,
      }),
    ).toBeTruthy();
    expect(screen.queryByText(/FRIDAY/i)).toBeNull();
    expect(screen.queryByText(/CBR 1\.420\.10\.01\.079/i)).toBeNull();
    expect(
      screen.getByAltText(/Universitas Pendidikan Indonesia Kampus Cibiru/i),
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: /Masuk Portal/i })).toBeTruthy();
    expect(screen.getByLabelText(/Cari jadwal di peta publik/i)).toBeTruthy();
  });

  it('requires checking export-confirmation checkbox before Kosongkan Antrean on /admin/integrator', () => {
    renderApp('/admin/integrator', 'super_admin');

    fireEvent.click(screen.getByRole('button', { name: /Kosongkan Antrean/i }));

    expect(
      screen.getByText(
        /Pastikan data jadwal dan daftar mata kuliah terakhir sudah Anda ekspor/i,
      ),
    ).toBeTruthy();

    expect(
      screen.getByRole('button', { name: /Ekspor Matriks \(\.xlsx\)/i }),
    ).toBeTruthy();
    const exportMkBtn = screen.getByRole('button', {
      name: /Ekspor Daftar MK \(\.xlsx\)/i,
    });
    fireEvent.click(exportMkBtn);
    expect(screen.getByTestId('global-download-dialog')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Tutup dialog/i }));
    expect(screen.queryByTestId('global-download-dialog')).toBeNull();

    const confirmBtn = screen.getByRole('button', {
      name: /Ya, Kosongkan Antrean/i,
    }) as HTMLButtonElement;
    expect(confirmBtn.disabled).toBe(true);

    const checkbox = screen.getByRole('checkbox', {
      name: /Saya sudah mengekspor data terakhir/i,
    });
    fireEvent.click(checkbox);
    expect(confirmBtn.disabled).toBe(false);

    fireEvent.click(confirmBtn);
    expect(
      screen.queryByRole('button', { name: /Ya, Kosongkan Antrean/i }),
    ).toBeNull();
  });
});
