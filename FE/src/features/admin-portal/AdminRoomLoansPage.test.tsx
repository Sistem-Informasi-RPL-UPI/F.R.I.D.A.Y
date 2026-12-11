import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { Toaster } from 'sonner';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  setDemoRoomLoanSettingsStore,
  setDemoRoomLoansStore,
  type RoomLoanItem,
} from '../organisasi';
import { resetAdminDemoLoansFlagForTest } from './api/adminRoomLoansApi';
import { AdminRoomLoansPage } from './pages/AdminRoomLoansPage';

function makeBaseLoans(): RoomLoanItem[] {
  return [
    {
      id: 501,
      approval_code: null,
      is_approval_valid: false,
      user_id: 3,
      room_id: 14,
      event_name: 'Musyawarah Kerja Himpunan RPL',
      organization_name: 'Himpunan Mahasiswa RPL',
      pic_name: 'Salsaabila Azzahra',
      pic_phone: '081234567890',
      purpose: 'Musyawarah Kerja Himpunan RPL',
      event_description: 'Rapat kerja tahunan pengurus.',
      booking_date: '2026-12-12',
      day_of_week: 6,
      day_name: 'Sabtu',
      start_time: '08:00',
      end_time: '12:00',
      time_input_mode: 'manual',
      start_at: '2026-12-12T08:00:00Z',
      end_at: '2026-12-12T12:00:00Z',
      attendee_count: 45,
      status: 'awaiting_sik',
      status_label: 'Menunggu SIK',
      is_holding_slot: true,
      has_surat_pengantar: true,
      revision_stage: null,
      revision_note: null,
      rejection_reason: null,
      notes: null,
      verified_at: '2026-11-29T10:00:00Z',
      sik_submitted_at: null,
      sik_verified_at: null,
      sik_deadline_at: '2026-12-08T17:00:00Z',
      expires_at: '2026-12-08T17:00:00Z',
      reviewed_at: '2026-11-29T10:00:00Z',
      created_at: '2026-11-28T10:00:00Z',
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
      user: {
        id: 3,
        name: 'Himpunan Mahasiswa RPL',
        email: 'org.hima@friday.upi.edu',
        nim_nip: 'ORG-HIMA-RPL',
      },
      reviewer: { id: 1, name: 'Admin Sarpras' },
      verifier: { id: 1, name: 'Admin Sarpras' },
      sik_verifier: null,
      documents: [],
    },
  ];
}

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <AdminRoomLoansPage />
        <Toaster />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('AdminRoomLoansPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.stubEnv('VITE_API_ORIGIN', '');
    resetAdminDemoLoansFlagForTest();
    setDemoRoomLoansStore(makeBaseLoans());
    setDemoRoomLoanSettingsStore({
      admin_review_deadline_business_days: 3,
      revision_deadline_business_days: 3,
      sik_upload_deadline_business_days: 7,
      updated_at: null,
      updated_by: null,
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('requires Surat Pengantar file to approve initial verification and moves loan to awaiting_sik', async () => {
    renderPage();

    const card = await screen.findByTestId('admin-room-loan-card-503');
    expect(card.textContent).toContain('Seminar Nasional Teknologi Pendidikan');

    // Open Approve & Upload Surat Pengantar panel
    fireEvent.click(
      within(card).getByRole('button', {
        name: /Setujui & Unggah Surat Pengantar/i,
      }),
    );

    // Submitting without file should show validation alert
    fireEvent.click(
      within(card).getByRole('button', { name: /Kirim Persetujuan Awal/i }),
    );
    await waitFor(() => {
      expect(within(card).getByRole('alert').textContent).toContain(
        'Surat Pengantar wajib diunggah',
      );
    });

    // Attach valid PDF and approve
    const fileInput = within(card).getByLabelText(/File Surat Pengantar/i);
    const pdfFile = new File(['%PDF-1.4 surat'], 'Surat-Pengantar-503.pdf', {
      type: 'application/pdf',
    });
    fireEvent.change(fileInput, { target: { files: [pdfFile] } });

    fireEvent.click(
      within(card).getByRole('button', { name: /Kirim Persetujuan Awal/i }),
    );

    // Card leaves Perlu Verifikasi Awal and moves to Menunggu SIK & Revisi
    await waitFor(() => {
      expect(screen.queryByTestId('admin-room-loan-card-503')).toBeNull();
    });

    fireEvent.click(
      screen.getByRole('tab', { name: /Menunggu SIK & Revisi/i }),
    );
    const movedCard = await screen.findByTestId('admin-room-loan-card-503');
    expect(movedCard.textContent).toContain('Menunggu SIK');
    expect(movedCard.textContent).toContain('Surat-Pengantar-503.pdf');
  });

  it('validates mandatory revision note and rejection reason on initial verification', async () => {
    renderPage();

    const card = await screen.findByTestId('admin-room-loan-card-503');

    // Test needs_revision validation
    fireEvent.click(
      within(card).getByRole('button', { name: /Minta Revisi/i }),
    );
    fireEvent.click(
      within(card).getByRole('button', { name: /Kirim Permintaan Revisi/i }),
    );
    await waitFor(() => {
      expect(within(card).getByRole('alert').textContent).toContain(
        'Catatan revisi wajib diisi',
      );
    });

    // Test reject validation then valid rejection
    fireEvent.click(within(card).getByRole('button', { name: /Tolak/i }));
    fireEvent.click(
      within(card).getByRole('button', { name: /Konfirmasi Penolakan/i }),
    );
    await waitFor(() => {
      expect(within(card).getByRole('alert').textContent).toContain(
        'Alasan penolakan wajib diisi',
      );
    });

    fireEvent.change(within(card).getByLabelText(/Alasan Penolakan/i), {
      target: { value: 'Jadwal berbenturan dengan agenda rektorat.' },
    });
    fireEvent.click(
      within(card).getByRole('button', { name: /Konfirmasi Penolakan/i }),
    );

    await waitFor(() => {
      expect(screen.queryByTestId('admin-room-loan-card-503')).toBeNull();
    });

    fireEvent.click(screen.getByRole('tab', { name: /Riwayat/i }));
    const rejectedCard = await screen.findByTestId('admin-room-loan-card-503');
    expect(rejectedCard.textContent).toContain('Ditolak');
    expect(rejectedCard.textContent).toContain(
      'Jadwal berbenturan dengan agenda rektorat.',
    );
  });

  it('approves SIK verification (issuing approval_code) and supports uploading final document', async () => {
    renderPage();

    fireEvent.click(screen.getByRole('tab', { name: /Verifikasi SIK/i }));
    const sikCard = await screen.findByTestId('admin-room-loan-card-504');
    expect(sikCard.textContent).toContain(
      'Latihan Kepemimpinan Manajemen Mahasiswa',
    );

    fireEvent.click(
      within(sikCard).getByRole('button', {
        name: /Setujui SIK & Terbitkan Kode/i,
      }),
    );
    fireEvent.click(
      within(sikCard).getByRole('button', { name: /Setujui SIK Sekarang/i }),
    );

    await waitFor(() => {
      expect(screen.queryByTestId('admin-room-loan-card-504')).toBeNull();
    });

    fireEvent.click(screen.getByRole('tab', { name: /Disetujui/i }));
    const approvedCard = await screen.findByTestId('admin-room-loan-card-504');
    expect(approvedCard.textContent).toMatch(/ORG\/RNG\/\d{4}\/00504-/);

    // Upload final archive document
    const finalInput = within(approvedCard).getByLabelText(
      /Unggah \/ Perbarui Dokumen Final/i,
    );
    const finalPdf = new File(['%PDF-1.4 final'], 'Arsip-Final-504.pdf', {
      type: 'application/pdf',
    });
    fireEvent.change(finalInput, { target: { files: [finalPdf] } });
    fireEvent.click(
      within(approvedCard).getByRole('button', {
        name: /Unggah Dokumen Final/i,
      }),
    );

    await waitFor(() => {
      expect(approvedCard.textContent).toContain('Arsip-Final-504.pdf');
    });
  });

  it('loads and updates room loan business-day deadline settings', async () => {
    renderPage();

    fireEvent.click(
      screen.getByRole('tab', { name: /Pengaturan Batas Hari/i }),
    );

    const adminDaysInput = (await screen.findByLabelText(
      /Batas Verifikasi Admin/i,
    )) as HTMLInputElement;
    const revDaysInput = screen.getByLabelText(
      /Batas Perbaikan Revisi Organisasi/i,
    ) as HTMLInputElement;
    const sikDaysInput = screen.getByLabelText(
      /Batas Unggah Scan SIK/i,
    ) as HTMLInputElement;

    expect(adminDaysInput.value).toBe('3');
    expect(revDaysInput.value).toBe('3');
    expect(sikDaysInput.value).toBe('7');

    fireEvent.change(adminDaysInput, { target: { value: '4' } });
    fireEvent.change(revDaysInput, { target: { value: '5' } });
    fireEvent.change(sikDaysInput, { target: { value: '10' } });

    fireEvent.click(screen.getByRole('button', { name: /Simpan Pengaturan/i }));

    await waitFor(() => {
      expect(
        screen.getByText(
          /Pengaturan batas hari kerja peminjaman ruangan disimpan/i,
        ),
      ).toBeTruthy();
    });

    expect(adminDaysInput.value).toBe('4');
    expect(revDaysInput.value).toBe('5');
    expect(sikDaysInput.value).toBe('10');
  });
});
