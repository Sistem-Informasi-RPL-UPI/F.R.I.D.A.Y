vi.mock(import('./api/adminRoomLoansApi'), async (original) => ({
  ...(await original()),
  ...(await import('./api/adminRoomLoansApi.fixtures')),
}));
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
import { authQueryKey, type AuthUser } from '../auth';
import type { RoomLoanItem } from '../organisasi';
import { setDemoRoomLoansStore } from '../organisasi/api/organisasiApi.fixtures';
import * as adminRoomLoansApi from './api/adminRoomLoansApi';
import { resetAdminDemoLoansFlagForTest } from './api/adminRoomLoansApi.fixtures';
import { AdminRoomLoansPage } from './pages/AdminRoomLoansPage';
import * as jadwalExporters from '@/shared/jadwal';

function makeBaseLoans(): RoomLoanItem[] {
  return [
    {
      id: 501,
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
      status: 'pending_archive_verification',
      status_label: 'Menunggu Verifikasi Admin',
      execution_status: 'upcoming',
      is_holding_slot: true,
      is_blocking_slot: true,
      has_items: false,
      all_items_returned: true,
      revision_note: null,
      rejection_reason: null,
      notes: null,
      final_document_submitted_at: '2026-12-01T10:00:00Z',
      archived_at: null,
      items_returned_at: null,
      expires_at: null,
      reviewed_at: null,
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
      items: [],
      user: {
        id: 3,
        name: 'Himpunan Mahasiswa RPL',
        email: 'ormawa@upi.edu',
        nim_nip: 'ORG-HIMA-RPL',
      },
      reviewer: null,
      archived_by: null,
      documents: [
        {
          id: 7001,
          room_loan_id: 501,
          document_type: 'final',
          document_type_label: 'Dokumen Final',
          version: 1,
          is_current: true,
          original_filename: 'Dokumen-Final-Muker-501.pdf',
          mime_type: 'application/pdf',
          size_bytes: 256000,
          download_url: '/api/v1/room-loan-documents/7001/download',
          uploaded_by: { id: 3, name: 'Himpunan Mahasiswa RPL' },
          created_at: '2026-12-01T10:00:00Z',
        },
      ],
    },
  ];
}

function renderPage(role: AuthUser['role'] = 'akademik') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  client.setQueryData(authQueryKey, {
    id: 5,
    name: role === 'sarpras' ? 'Petugas Sarpras' : 'Petugas Akademik',
    email: `${role}@upi.edu`,
    role,
    nim_nip: null,
    phone: null,
    is_active: true,
  } satisfies AuthUser);

  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <AdminRoomLoansPage />
        <Toaster />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('AdminRoomLoansPage (Verifikasi Admin & Monitoring)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.stubEnv('VITE_API_ORIGIN', '');
    resetAdminDemoLoansFlagForTest();
    setDemoRoomLoansStore(makeBaseLoans());
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('starts collapsed and toggles each loan independently', async () => {
    renderPage('super_admin');
    const first = await screen.findByTestId('admin-room-loan-card-501');
    const second = await screen.findByTestId('admin-room-loan-card-504');
    expect(first.textContent).not.toContain('Dokumen-Final-Muker-501.pdf');
    fireEvent.click(
      within(first).getByRole('button', { name: 'Detail', expanded: false }),
    );
    expect(first.textContent).toContain('Dokumen-Final-Muker-501.pdf');
    expect(screen.getByText(/1 Terbuka, 1 Terlipat/)).toBeTruthy();
    fireEvent.click(within(second).getByRole('button', { name: 'Detail' }));
    fireEvent.click(
      within(first).getByRole('button', { name: 'Tutup', expanded: true }),
    );
    expect(first.textContent).not.toContain('Dokumen-Final-Muker-501.pdf');
    expect(second.textContent).toContain('Proyektor Epson LCD');
  });

  it('allows Akademik to approve room-only submission directly into Arsip Digital (completed)', async () => {
    renderPage('akademik');

    const card = await screen.findByTestId('admin-room-loan-card-501');
    fireEvent.click(within(card).getByRole('button', { name: 'Detail' }));
    expect(card.textContent).toContain('Musyawarah Kerja Himpunan RPL');
    expect(card.textContent).toContain('Dokumen-Final-Muker-501.pdf');

    fireEvent.click(
      within(card).getByRole('button', { name: /Setujui Dokumen/i }),
    );

    await waitFor(() => {
      expect(screen.queryByTestId('admin-room-loan-card-501')).toBeNull();
    });

    fireEvent.click(screen.getByRole('tab', { name: /Arsip Digital/i }));
    const archivedCard = await screen.findByTestId('admin-room-loan-card-501');
    expect(archivedCard.textContent).toContain('Selesai (Arsip Digital)');
  });

  it('moves loan with unreturned items to awaiting_item_return upon Akademik approval', async () => {
    renderPage('akademik');

    const cardWithItems = await screen.findByTestId('admin-room-loan-card-504');
    fireEvent.click(
      within(cardWithItems).getByRole('button', { name: 'Detail' }),
    );
    expect(cardWithItems.textContent).toContain('Proyektor Epson LCD');

    fireEvent.click(
      within(cardWithItems).getByRole('button', {
        name: /Setujui Dokumen/i,
      }),
    );

    await waitFor(() => {
      expect(screen.queryByTestId('admin-room-loan-card-504')).toBeNull();
    });

    fireEvent.click(
      screen.getByRole('tab', { name: /Menunggu Pengembalian Barang/i }),
    );
    const awaitingCard = await screen.findByTestId('admin-room-loan-card-504');
    fireEvent.click(
      within(awaitingCard).getByRole('button', { name: 'Detail' }),
    );
    expect(awaitingCard.textContent).toContain('Menunggu Pengembalian Barang');
  });

  it('validates mandatory revision note when Akademik requests revision', async () => {
    renderPage('akademik');

    const card = await screen.findByTestId('admin-room-loan-card-501');
    fireEvent.click(within(card).getByRole('button', { name: 'Detail' }));
    fireEvent.click(
      within(card).getByRole('button', { name: /Minta Revisi/i }),
    );
    fireEvent.click(
      within(card).getByRole('button', { name: /Kirim Catatan Revisi/i }),
    );

    expect(
      await within(card).findByText(/Catatan revisi wajib diisi/i),
    ).toBeTruthy();

    fireEvent.change(within(card).getByLabelText(/Catatan Revisi \(Wajib\)/i), {
      target: { value: 'Cap Akademik kurang jelas.' },
    });
    fireEvent.click(
      within(card).getByRole('button', { name: /Kirim Catatan Revisi/i }),
    );

    await waitFor(() => {
      expect(screen.queryByTestId('admin-room-loan-card-501')).toBeNull();
    });

    fireEvent.click(
      screen.getByRole('tab', { name: /Menunggu Dokumen \/ Revisi/i }),
    );
    const revisedCard = await screen.findByTestId('admin-room-loan-card-501');
    fireEvent.click(
      within(revisedCard).getByRole('button', { name: 'Detail' }),
    );
    expect(revisedCard.textContent).toContain('Cap Akademik kurang jelas.');
  });

  it('shows read-only monitoring mode for Sarpras and hides archive verification buttons', async () => {
    renderPage('sarpras');

    const card = await screen.findByTestId('admin-room-loan-card-501');
    fireEvent.click(within(card).getByRole('button', { name: 'Detail' }));
    expect(screen.getByText(/Mode Petugas Sarpras/i)).toBeTruthy();
    expect(
      within(card).queryByRole('button', { name: /Setujui Dokumen/i }),
    ).toBeNull();
    expect(
      within(card).queryByRole('button', { name: /Minta Revisi/i }),
    ).toBeNull();
  });

  it('sorts Arsip Digital newest-first by default, supports switching to Terlama, and displays all uploaded final files', async () => {
    const base = makeBaseLoans()[0];
    setDemoRoomLoansStore([
      {
        ...base,
        id: 601,
        event_name: 'Arsip Lama Oktober',
        status: 'completed',
        status_label: 'Selesai (Arsip Digital)',
        archived_at: '2026-10-10T08:00:00Z',
        created_at: '2026-10-01T08:00:00Z',
        documents: [
          {
            ...base.documents[0],
            id: 7101,
            room_loan_id: 601,
            original_filename: 'file-satu.pdf',
          },
          {
            ...base.documents[0],
            id: 7102,
            room_loan_id: 601,
            original_filename: 'file-dua.png',
          },
        ],
      },
      {
        ...base,
        id: 602,
        event_name: 'Arsip Terbaru Desember',
        status: 'completed',
        status_label: 'Selesai (Arsip Digital)',
        archived_at: '2026-12-10T08:00:00Z',
        created_at: '2026-12-01T08:00:00Z',
        documents: [],
      },
    ]);

    renderPage('akademik');

    fireEvent.click(screen.getByRole('tab', { name: /Arsip Digital/i }));
    await screen.findByTestId('admin-room-loan-card-602');

    const cardsNewestFirst = screen.getAllByTestId(/^admin-room-loan-card-/);
    expect(cardsNewestFirst[0].getAttribute('data-testid')).toBe(
      'admin-room-loan-card-602',
    );
    expect(cardsNewestFirst[1].getAttribute('data-testid')).toBe(
      'admin-room-loan-card-601',
    );
    fireEvent.click(
      within(cardsNewestFirst[1]).getByRole('button', { name: 'Detail' }),
    );
    expect(cardsNewestFirst[1].textContent).toContain('file-satu.pdf');
    expect(cardsNewestFirst[1].textContent).toContain('file-dua.png');
    expect(cardsNewestFirst[1].textContent).toContain('2 file');

    // Switch sort to Terlama
    const sortTrigger = screen.getByRole('combobox', {
      name: /Urutkan daftar/i,
    });
    fireEvent.click(sortTrigger);
    const oldestOption = await screen.findByRole('option', { name: 'Terlama' });
    fireEvent.pointerDown(oldestOption, { pointerType: 'mouse' });
    fireEvent.click(oldestOption);

    const cardsOldestFirst = screen.getAllByTestId(/^admin-room-loan-card-/);
    expect(cardsOldestFirst[0].getAttribute('data-testid')).toBe(
      'admin-room-loan-card-601',
    );
    expect(cardsOldestFirst[1].getAttribute('data-testid')).toBe(
      'admin-room-loan-card-602',
    );
  });

  it('labels revised documents as Dokumen Hasil Revisi, deduplicates version history, and hides version history on awaiting_item_return tab', async () => {
    const base = makeBaseLoans()[0];
    const currentRevDocs = [
      {
        ...base.documents[0],
        id: 8003,
        room_loan_id: 701,
        version: 3,
        original_filename: 'revisi-proposal-v3.pdf',
      },
      {
        ...base.documents[0],
        id: 8004,
        room_loan_id: 701,
        version: 4,
        original_filename: 'revisi-lampiran-v4.pdf',
      },
    ];
    const olderDocs = [
      {
        ...base.documents[0],
        id: 8002,
        room_loan_id: 701,
        version: 2,
        is_current: false,
        original_filename: 'awal-lampiran-v2.pdf',
      },
      {
        ...base.documents[0],
        id: 8001,
        room_loan_id: 701,
        version: 1,
        is_current: false,
        original_filename: 'awal-proposal-v1.pdf',
      },
    ];

    setDemoRoomLoansStore([
      {
        ...base,
        id: 701,
        event_name: 'Seminar Hasil Revisi',
        status: 'pending_archive_verification',
        revision_note: 'Cap kurang jelas',
        documents: currentRevDocs,
      },
      {
        ...base,
        id: 702,
        event_name: 'Kegiatan Menunggu Barang',
        status: 'awaiting_item_return',
        status_label: 'Menunggu Pengembalian Barang',
        revision_note: 'Cap sudah diperbaiki',
        has_items: true,
        all_items_returned: false,
        documents: [
          {
            ...base.documents[0],
            id: 8102,
            room_loan_id: 702,
            version: 2,
            original_filename: 'final-revisi-702.pdf',
          },
        ],
      },
    ]);

    vi.spyOn(adminRoomLoansApi, 'fetchAdminRoomLoanDetail').mockResolvedValue({
      ...base,
      id: 701,
      documents: currentRevDocs,
      document_versions: [...currentRevDocs, ...olderDocs],
    });

    renderPage('akademik');

    const revCard = await screen.findByTestId('admin-room-loan-card-701');
    fireEvent.click(within(revCard).getByRole('button', { name: 'Detail' }));
    expect(
      within(revCard).getByText('Dokumen Hasil Revisi (2 file)'),
    ).toBeTruthy();
    expect(within(revCard).getAllByText('Dokumen Hasil Revisi')).toHaveLength(
      2,
    );

    fireEvent.click(
      within(revCard).getByRole('button', { name: /Riwayat Versi/i }),
    );

    expect(
      await within(revCard).findByText(
        /Riwayat Dokumen Sebelumnya \(2 file\)/i,
      ),
    ).toBeTruthy();
    expect(
      within(revCard).getAllByText('Dokumen Final (Versi Sebelumnya)'),
    ).toHaveLength(2);
    expect(within(revCard).getAllByText('revisi-proposal-v3.pdf')).toHaveLength(
      1,
    );
    expect(within(revCard).getAllByText('revisi-lampiran-v4.pdf')).toHaveLength(
      1,
    );

    fireEvent.click(
      screen.getByRole('tab', { name: /Menunggu Pengembalian Barang/i }),
    );
    const awaitingCard = await screen.findByTestId('admin-room-loan-card-702');
    fireEvent.click(
      within(awaitingCard).getByRole('button', { name: 'Detail' }),
    );
    expect(
      within(awaitingCard).getByText('Dokumen Hasil Revisi (1 file)'),
    ).toBeTruthy();
    expect(
      within(awaitingCard).queryByRole('button', { name: /Riwayat Versi/i }),
    ).toBeNull();
  });

  it('exports weekly and monthly CSV reports from AdminRoomLoansPage', async () => {
    const today = new Date();
    const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const downloadSpy = vi
      .spyOn(jadwalExporters, 'triggerBlobDownload')
      .mockImplementation(() => {});

    setDemoRoomLoansStore([
      {
        ...makeBaseLoans()[0],
        id: 801,
        booking_date: todayIso,
        event_name: 'Rapat Koordinasi Mingguan',
      },
    ]);

    renderPage('super_admin');
    await screen.findByTestId('admin-room-loan-card-801');

    const exportBtn = screen.getByRole('button', {
      name: /Export Report Peminjaman Ruangan & Arsip/i,
    });
    fireEvent.click(exportBtn);

    const weeklyItem = await screen.findByRole('menuitem', {
      name: /Report Mingguan/i,
    });
    expect(
      screen.getByRole('menuitem', { name: /Report Bulanan/i }),
    ).toBeTruthy();

    fireEvent.click(weeklyItem);
    expect(downloadSpy).toHaveBeenCalledTimes(1);
    const [csvContent, fileName] = downloadSpy.mock.calls[0]!;
    expect(String(csvContent)).toContain('Rapat Koordinasi Mingguan');
    expect(String(fileName)).toMatch(
      /^report-peminjaman-ruangan-arsip-mingguan-.*\.csv$/,
    );

    fireEvent.click(exportBtn);
    const monthlyItem = await screen.findByRole('menuitem', {
      name: /Report Bulanan/i,
    });
    fireEvent.click(monthlyItem);
    expect(downloadSpy).toHaveBeenCalledTimes(2);
    expect(String(downloadSpy.mock.calls[1]![1])).toMatch(
      /^report-peminjaman-ruangan-arsip-bulanan-.*\.csv$/,
    );

    downloadSpy.mockRestore();
  });
});
