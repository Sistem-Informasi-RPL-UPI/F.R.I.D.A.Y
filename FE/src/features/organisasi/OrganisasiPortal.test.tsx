import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { getTodayIsoDate } from '../../shared/campus-map';
import { JadwalProvider } from '../../shared/jadwal';
import {
  getDemoRoomLoansStore,
  setDemoRoomLoansStore,
  type RoomLoanItem,
} from './api/organisasiApi';
import { OrganisasiLayout } from './components/OrganisasiLayout';
import { OrganisasiApprovalProofPage } from './pages/OrganisasiApprovalProofPage';
import { OrganisasiLoansPage } from './pages/OrganisasiLoansPage';
import { OrganisasiRoomSelectionPage } from './pages/OrganisasiRoomSelectionPage';
import { MahasiswaSidebar } from '../../shared/ui';

function renderWithProviders(ui: ReactElement, initialEntry = '/') {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <JadwalProvider>
        <MemoryRouter initialEntries={[initialEntry]}>{ui}</MemoryRouter>
      </JadwalProvider>
    </QueryClientProvider>,
  );
}

function makeSampleLoan(overrides: Partial<RoomLoanItem> = {}): RoomLoanItem {
  const today = getTodayIsoDate();
  return {
    id: 900,
    approval_code: null,
    is_approval_valid: false,
    user_id: 3,
    room_id: 14,
    event_name: 'Kegiatan Sample Ormawa',
    organization_name: 'HIMARPL',
    pic_name: 'Nadia Putri',
    pic_phone: '081234567890',
    purpose: 'Kegiatan Sample Ormawa',
    event_description: null,
    booking_date: today,
    day_of_week: 2,
    day_name: 'Selasa',
    start_time: '13:00',
    end_time: '15:00',
    time_input_mode: 'slot',
    start_at: `${today}T13:00:00Z`,
    end_at: `${today}T15:00:00Z`,
    attendee_count: 35,
    status: 'pending_verification',
    status_label: 'Menunggu Verifikasi',
    is_holding_slot: true,
    has_surat_pengantar: false,
    revision_stage: null,
    revision_note: null,
    rejection_reason: null,
    notes: null,
    verified_at: null,
    sik_submitted_at: null,
    sik_verified_at: null,
    sik_deadline_at: null,
    expires_at: new Date(Date.now() + 86400_000).toISOString(),
    reviewed_at: null,
    created_at: new Date().toISOString(),
    room: {
      id: 14,
      building_id: 2,
      building_code: 'GD-B',
      building_name: 'Gedung B',
      code: 'B.03.002',
      short_code: 'B3.002',
      name: 'Smartclass RPL',
      floor: 3,
      capacity: 60,
      room_type: 'kelas',
    },
    user: { id: 3, name: 'HIMARPL', email: 'org.hima@friday.upi.edu' },
    reviewer: null,
    verifier: null,
    sik_verifier: null,
    documents: [
      {
        id: 8001,
        room_loan_id: 900,
        document_type: 'spm',
        document_type_label: 'Surat Permohonan (SPM)',
        version: 1,
        is_current: true,
        original_filename: 'SPM-Sample.pdf',
        mime_type: 'application/pdf',
        size_bytes: 128000,
        download_url: '/api/v1/room-loan-documents/8001/download',
        uploaded_by: { id: 3, name: 'HIMARPL' },
        created_at: new Date().toISOString(),
      },
    ],
    ...overrides,
  };
}

describe('Portal Organisasi (Pemilihan Ruangan, Status/SIK, & Bukti Persetujuan)', () => {
  beforeAll(() => {
    if (typeof window.ResizeObserver === 'undefined') {
      window.ResizeObserver = class ResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    }
  });

  beforeEach(() => {
    vi.stubEnv('VITE_API_ORIGIN', '');
    setDemoRoomLoansStore([]);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('navigates building -> floor -> room -> timeline and submits booking with SPM upload', async () => {
    renderWithProviders(<OrganisasiRoomSelectionPage />);

    // Pill breadcrumb appears with 4 steps
    const breadcrumb = screen.getByRole('navigation', {
      name: /Tahapan pemilihan ruangan organisasi/i,
    });
    expect(within(breadcrumb).getByText('Pilih Gedung')).toBeTruthy();
    expect(within(breadcrumb).getByText('Lantai & Ruangan')).toBeTruthy();
    expect(within(breadcrumb).getByText('Jadwal Ruangan')).toBeTruthy();
    expect(within(breadcrumb).getByText('Ajukan Peminjaman')).toBeTruthy();

    // Step 1: Select Gedung E on CampusMapSelector (dual selector present)
    const gedungBtn = screen.getByTestId('map-building-E');
    fireEvent.click(gedungBtn);

    const nextFloorBtn = await screen.findByRole('button', {
      name: /Lihat Ruangan \(Gedung E\)/i,
    });
    fireEvent.click(nextFloorBtn);

    // Step 2: Embedded floor dropdown & search, without redundant context heading
    expect(
      await screen.findByText(/Denah Gedung E — Lantai 1/i),
    ).toBeTruthy();
    expect(screen.queryByText(/Pilih Ruangan — Gedung E/i)).toBeNull();
    expect(screen.getByLabelText(/Pilih lantai gedung/i)).toBeTruthy();
    expect(screen.getByLabelText(/Cari ruangan organisasi/i)).toBeTruthy();

    // Direct click on floor plan room opens Step 3 timeline
    fireEvent.click(await screen.findByTestId('floorplan-room-20.4E.01.000'));

    // Step 3: Inline booking form renders right beside 24-hour Timeline Jam Nyata
    expect(
      await screen.findByRole('heading', {
        name: /Ajukan Peminjaman Ruangan Organisasi/i,
      }),
    ).toBeTruthy();

    const timelineTrack = screen.getByLabelText(
      /Timeline proporsional jadwal ruangan/i,
    );
    expect(within(timelineTrack).getByText('00:00')).toBeTruthy();
    expect(within(timelineTrack).getByText('23:00')).toBeTruthy();

    // Multi-room: add another room in the same booking
    const addRoomSelect = screen.getByLabelText(
      /Tambah ruangan lain untuk pengajuan/i,
    ) as HTMLSelectElement;
    const secondRoomOption = Array.from(addRoomSelect.options).find(
      (opt) => opt.value && !opt.value.includes('20-4e-01-000'),
    );
    expect(secondRoomOption).toBeTruthy();
    fireEvent.change(addRoomSelect, {
      target: { value: secondRoomOption!.value },
    });

    // Switch to manual mode and test 24-hour range (20:00 - 22:00)
    fireEvent.click(
      screen.getByRole('button', { name: /Input Jam Manual/i }),
    );
    fireEvent.change(screen.getByLabelText(/Jam Mulai/i), {
      target: { value: '20:00' },
    });
    fireEvent.change(screen.getByLabelText(/Jam Selesai/i), {
      target: { value: '22:00' },
    });

    fireEvent.change(screen.getByLabelText(/Nama Kegiatan/i), {
      target: { value: 'Seminar Teknologi Kampus' },
    });
    fireEvent.change(screen.getByLabelText(/Penanggung Jawab Kegiatan/i), {
      target: { value: 'Dina Amelia' },
    });
    fireEvent.change(screen.getByLabelText(/No\. WhatsApp/i), {
      target: { value: '081234567899' },
    });

    const spmInput = screen.getByLabelText(
      /Upload Surat Permohonan \/ SPM/i,
    ) as HTMLInputElement;
    const validPdf = new File(['%PDF-1.4\n%%EOF'], 'spm-seminar.pdf', {
      type: 'application/pdf',
    });
    fireEvent.change(spmInput, { target: { files: [validPdf] } });

    const submitBtn = screen.getByRole('button', {
      name: /Ajukan Peminjaman \(2 Ruangan\)/i,
    });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      const store = getDemoRoomLoansStore();
      expect(store).toHaveLength(2);
      expect(store[0].event_name).toBe('Seminar Teknologi Kampus');
      expect(store[0].pic_name).toBe('Dina Amelia');
      expect(store[0].start_time).toBe('20:00');
      expect(store[0].end_time).toBe('22:00');
      expect(store[0].status).toBe('pending_verification');
      expect(store[0].approval_code).toBeNull();
    });
  });

  it('warns and asks for confirmation before submitting during break time', async () => {
    renderWithProviders(<OrganisasiRoomSelectionPage />);

    fireEvent.click(screen.getByTestId('map-building-E'));
    fireEvent.click(
      await screen.findByRole('button', {
        name: /Lihat Ruangan \(Gedung E\)/i,
      }),
    );
    fireEvent.click(await screen.findByTestId('floorplan-room-20.4E.01.000'));

    await screen.findByRole('heading', {
      name: /Ajukan Peminjaman Ruangan Organisasi/i,
    });

    fireEvent.click(
      screen.getByRole('button', { name: /Input Jam Manual/i }),
    );
    fireEvent.change(screen.getByLabelText(/Jam Mulai/i), {
      target: { value: '11:30' },
    });
    fireEvent.change(screen.getByLabelText(/Jam Selesai/i), {
      target: { value: '13:30' },
    });

    expect(
      await screen.findByText(/melewati jam istirahat/i),
    ).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Nama Kegiatan/i), {
      target: { value: 'Rapat Panitia Siang' },
    });
    fireEvent.change(screen.getByLabelText(/Penanggung Jawab Kegiatan/i), {
      target: { value: 'Dina Amelia' },
    });
    fireEvent.change(screen.getByLabelText(/No\. WhatsApp/i), {
      target: { value: '081234567899' },
    });
    const spmInput = screen.getByLabelText(
      /Upload Surat Permohonan \/ SPM/i,
    ) as HTMLInputElement;
    fireEvent.change(spmInput, {
      target: {
        files: [
          new File(['%PDF-1.4\n%%EOF'], 'spm-siang.pdf', {
            type: 'application/pdf',
          }),
        ],
      },
    });

    fireEvent.click(
      screen.getByRole('button', { name: /Ajukan Peminjaman/i }),
    );

    expect(
      await screen.findByText(/Konfirmasi Penggunaan Jam Istirahat/i),
    ).toBeTruthy();
    expect(getDemoRoomLoansStore()).toHaveLength(0);

    fireEvent.click(screen.getByRole('button', { name: /Ya, Tetap Ajukan/i }));

    await waitFor(() => {
      expect(getDemoRoomLoansStore()).toHaveLength(1);
    });
  });

  it('displays stepper, hides surat pengantar until awaiting_sik, supports revision & SIK upload', async () => {
    setDemoRoomLoansStore([
      makeSampleLoan({
        id: 901,
        event_name: 'Menunggu Verifikasi Awal',
        status: 'pending_verification',
        status_label: 'Menunggu Verifikasi',
        has_surat_pengantar: false,
      }),
      makeSampleLoan({
        id: 902,
        event_name: 'Perlu Revisi Berkas SPM',
        status: 'needs_revision',
        status_label: 'Perlu Revisi',
        revision_stage: 'initial',
        revision_note: 'Mohon lampirkan tanda tangan ketua.',
      }),
      makeSampleLoan({
        id: 903,
        event_name: 'Menunggu Upload SIK',
        status: 'awaiting_sik',
        status_label: 'Menunggu SIK',
        has_surat_pengantar: true,
        verified_at: new Date().toISOString(),
        documents: [
          {
            id: 8010,
            room_loan_id: 903,
            document_type: 'surat_pengantar',
            document_type_label: 'Surat Pengantar',
            version: 1,
            is_current: true,
            original_filename: 'Surat-Pengantar-903.pdf',
            mime_type: 'application/pdf',
            size_bytes: 150000,
            download_url: '/api/v1/room-loan-documents/8010/download',
            uploaded_by: { id: 1, name: 'Admin Sarpras' },
            created_at: new Date().toISOString(),
          },
        ],
      }),
    ]);

    renderWithProviders(<OrganisasiLoansPage />);

    const card901 = await screen.findByTestId('org-loan-card-901');
    expect(within(card901).queryByText('Surat Pengantar (v1)')).toBeNull();

    const card902 = screen.getByTestId('org-loan-card-902');
    expect(
      within(card902).getByText(/Mohon lampirkan tanda tangan ketua/i),
    ).toBeTruthy();

    const revInput = within(card902).getByLabelText(
      /Unggah Ulang File SPM/i,
    ) as HTMLInputElement;
    fireEvent.change(revInput, {
      target: {
        files: [
          new File(['%PDF-1.4\n%%EOF'], 'spm-revisi.pdf', {
            type: 'application/pdf',
          }),
        ],
      },
    });
    fireEvent.click(
      within(card902).getByRole('button', { name: /Kirim Perbaikan/i }),
    );

    await waitFor(() => {
      const updated = getDemoRoomLoansStore().find((l) => l.id === 902);
      expect(updated?.status).toBe('pending_verification');
    });

    const card903 = screen.getByTestId('org-loan-card-903');
    expect(within(card903).getByText('Surat-Pengantar-903.pdf')).toBeTruthy();

    const sikInput = within(card903).getByLabelText(
      /Upload Scan SIK/i,
    ) as HTMLInputElement;
    fireEvent.change(sikInput, {
      target: {
        files: [
          new File(['%PDF-1.4\n%%EOF'], 'sik-resmi.pdf', {
            type: 'application/pdf',
          }),
        ],
      },
    });
    fireEvent.click(
      within(card903).getByRole('button', { name: /Kirim Scan SIK/i }),
    );

    await waitFor(() => {
      const updated = getDemoRoomLoansStore().find((l) => l.id === 903);
      expect(updated?.status).toBe('verifying_sik');
    });
  });

  it('shows official approval proof only when server status is approved', async () => {
    setDemoRoomLoansStore([
      makeSampleLoan({
        id: 950,
        event_name: 'Acara Belum Disetujui',
        status: 'pending_verification',
        status_label: 'Menunggu Verifikasi',
        approval_code: null,
        is_approval_valid: false,
      }),
      makeSampleLoan({
        id: 951,
        event_name: 'Acara Resmi Disetujui',
        status: 'approved',
        status_label: 'Disetujui',
        approval_code: 'ORG/RNG/2026/00951-X9K2',
        is_approval_valid: true,
        sik_verified_at: new Date().toISOString(),
      }),
    ]);

    renderWithProviders(
      <Routes>
        <Route
          path="/organisasi/pengajuan/:loanId/bukti"
          element={<OrganisasiApprovalProofPage />}
        />
      </Routes>,
      '/organisasi/pengajuan/950/bukti',
    );

    expect(
      await screen.findByText(/Bukti Persetujuan Tidak Berlaku/i),
    ).toBeTruthy();

    renderWithProviders(
      <Routes>
        <Route
          path="/organisasi/pengajuan/:loanId/bukti"
          element={<OrganisasiApprovalProofPage />}
        />
      </Routes>,
      '/organisasi/pengajuan/951/bukti',
    );

    expect(await screen.findByText('ORG/RNG/2026/00951-X9K2')).toBeTruthy();
    expect(screen.getByText('Acara Resmi Disetujui')).toBeTruthy();
  });

  it('renders isolated portal dropdowns in MahasiswaSidebar and back-to-home link', () => {
    const firstRender = renderWithProviders(
      <MahasiswaSidebar visibleGroups={['pj']} />,
      '/',
    );

    const pjTrigger = screen.getByRole('button', {
      name: /Perubahan Jadwal \(PJ\)/i,
    });
    expect(
      screen.queryByRole('button', { name: /Peminjaman Organisasi/i }),
    ).toBeNull();

    expect(pjTrigger.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(pjTrigger);
    expect(pjTrigger.getAttribute('aria-expanded')).toBe('true');
    expect(
      screen.getByRole('link', { name: /Jadwal Kelas Saya/i }),
    ).toBeTruthy();

    firstRender.unmount();

    renderWithProviders(
      <Routes>
        <Route path="/organisasi" element={<OrganisasiLayout />}>
          <Route path="ruangan" element={<div>Konten Ruangan</div>} />
        </Route>
      </Routes>,
      '/organisasi/ruangan',
    );

    const orgTrigger = screen.getByRole('button', {
      name: /Peminjaman Organisasi/i,
    });
    expect(orgTrigger.getAttribute('aria-expanded')).toBe('true');
    expect(
      screen.queryByRole('button', { name: /Perubahan Jadwal \(PJ\)/i }),
    ).toBeNull();
    expect(
      screen.getByRole('link', { name: /Status & Unggah SIK/i }),
    ).toBeTruthy();
    expect(
      screen.getByRole('link', { name: /Kembali ke Beranda/i }),
    ).toBeTruthy();
  });
});
