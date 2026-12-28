import {
  getDemoRoomLoansStore,
  setDemoRoomLoansStore,
} from './api/organisasiApi.fixtures';
vi.mock(import('./api/organisasiApi'), async (original) => ({
  ...(await original()),
  ...(await import('./api/organisasiApi.fixtures')),
}));
vi.mock('../auth', async (original) => {
  const { DEMO_ORGANISASI_USER } = await import('./api/organisasiApi.fixtures');
  return {
    ...(await original<typeof import('../auth')>()),
    useCurrentUser: () => ({ data: DEMO_ORGANISASI_USER }),
  };
});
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
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  formatIsoDateId,
  getIndonesianDayNameFromDate,
  getTodayIsoDate,
} from '../../shared/campus-map';
import {
  INITIAL_LOAN_ITEMS,
  STORAGE_KEY,
} from '../../shared/item-loans/demoData';
import { JadwalProvider } from '../../shared/jadwal';
import { MahasiswaSidebar } from '../../shared/ui';
import {
  cancelOrganizationRoomLoan,
  fetchItemAvailability,
  submitOrganizationRoomLoan,
  type RoomLoanItem,
} from './api/organisasiApi';
import { OrganisasiLayout } from './components/OrganisasiLayout';
import { OrganisasiApprovalProofPage } from './pages/OrganisasiApprovalProofPage';
import { OrganisasiLoansPage } from './pages/OrganisasiLoansPage';
import { OrganisasiRoomSelectionPage } from './pages/OrganisasiRoomSelectionPage';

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
    status: 'awaiting_final_document',
    status_label: 'Menunggu Dokumen Final',
    execution_status: 'upcoming',
    is_holding_slot: true,
    is_blocking_slot: true,
    has_items: false,
    all_items_returned: true,
    revision_note: null,
    rejection_reason: null,
    notes: null,
    final_document_submitted_at: null,
    archived_at: null,
    items_returned_at: null,
    expires_at: `${today}T13:00:00Z`,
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
    items: [],
    user: { id: 3, name: 'HIMARPL', email: 'ormawa@upi.edu' },
    reviewer: null,
    archived_by: null,
    documents: [],
    ...overrides,
  };
}

describe('Portal Organisasi (Kalender, Peminjaman Ruangan & Barang, Dokumen Final & Pengembalian)', () => {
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

  it.each(['Ruangan Saja', 'Ruangan & Barang'])(
    'submits %s with the selected room and redirects to tracking',
    async (mode) => {
      renderWithProviders(
        <Routes>
          <Route path="/organisasi" element={<OrganisasiRoomSelectionPage />} />
          <Route
            path="/organisasi/pengajuan"
            element={<OrganisasiLoansPage />}
          />
        </Routes>,
        '/organisasi',
      );

      expect(
        screen.getByRole('heading', { name: /Kalender Kegiatan Ormawa/i }),
      ).toBeTruthy();

      const facilitySelect = screen.getByRole('combobox', {
        name: 'Jenis peminjaman fasilitas',
      });
      fireEvent.click(facilitySelect);
      const modeOption = await screen.findByRole('option', { name: mode });
      fireEvent.pointerDown(modeOption, { pointerType: 'mouse' });
      fireEvent.click(modeOption);
      expect(facilitySelect.textContent).toBe(mode);
      fireEvent.click(
        screen.getByRole('button', { name: /Lanjut Pilih Fasilitas/i }),
      );

      const stages = within(
        screen.getByRole('navigation', { name: 'Tahapan Pengajuan Ormawa' }),
      );
      const progress = within(
        within(
          stages
            .getByText('Pilih fasilitas', { exact: true })
            .closest('[aria-current=step]') as HTMLElement,
        ).getByRole('region', { name: 'Langkah pemilihan fasilitas' }),
      );
      expect(
        progress.getByRole('button', { current: 'step' }).textContent,
      ).toContain('Gedung');

      // Step 2: Select Gedung E -> floor/room -> schedule timeline
      const gedungBtn = await screen.findByTestId('map-building-E');
      fireEvent.click(gedungBtn);

      const nextFloorBtn = await screen.findByRole('button', {
        name: /Lanjut Pilih Lantai & Denah/i,
      });
      fireEvent.click(nextFloorBtn);
      expect(
        progress.getByRole('button', { current: 'step' }).textContent,
      ).toContain('Ruangan');

      expect(screen.getByLabelText(/Pilih lantai gedung/i)).toBeTruthy();
      expect(screen.getByLabelText(/Cari ruangan organisasi/i)).toBeTruthy();
      const roomBtn = await screen.findByTestId('floorplan-room-20.4E.01.000');
      fireEvent.click(roomBtn);
      // Aula Pertemuan requires upfront contact confirmation proof
      fireEvent.change(await screen.findByTestId('room-contact-proof-input'), {
        target: {
          files: [
            new File(['bukti-aula'], 'bukti-aula.png', { type: 'image/png' }),
          ],
        },
      });
      fireEvent.click(
        screen.getByRole('button', { name: /Kirim bukti & lanjutkan/i }),
      );
      expect(
        progress.getByRole('button', { current: 'step' }).textContent,
      ).toContain(
        mode === 'Ruangan Saja' ? 'Jam ruangan' : 'Jam & perlengkapan',
      );

      const legend = await screen.findByRole('list', {
        name: /Legenda penanda slot ruangan/i,
      });
      expect(within(legend).getByText('Acara Ormawa')).toBeTruthy();
      expect(within(legend).getByText('Proses Ormawa')).toBeTruthy();

      expect(await screen.findByText('Timeline Jam Nyata')).toBeTruthy();
      expect(screen.queryByText(/\b\d+\s*SKS\b/i)).toBeNull();
      expect(screen.queryByTestId('slot-empty-3')).toBeNull();
      expect(
        screen.queryByRole('button', { name: /Pilih Blok Slot/i }),
      ).toBeNull();
      expect(screen.getByText(/Jam Mulai \(HH:MM\)/i)).toBeTruthy();
      expect(screen.getByText(/Jam Selesai \(HH:MM\)/i)).toBeTruthy();

      // Default is 07:00-15:00 which overlaps demoClassBlock (07:00-08:40 on Mon-Fri);
      // pick 09:00 and verify 1-minute increments (00, 01, 02, 03) are available
      const startTimeBtn = screen.getByRole('button', {
        name: 'Jam Mulai (HH:MM)',
      });
      fireEvent.click(startTimeBtn);
      const timeDialog = await screen.findByRole('dialog', {
        name: 'Pilih waktu',
      });
      const minuteGroup = within(timeDialog).getByRole('group', {
        name: 'Pilih menit',
      });
      expect(
        within(minuteGroup).getByRole('button', { name: '01' }),
      ).toBeTruthy();
      expect(
        within(minuteGroup).getByRole('button', { name: '02' }),
      ).toBeTruthy();
      expect(
        within(minuteGroup).getByRole('button', { name: '03' }),
      ).toBeTruthy();
      const hourGroup = within(timeDialog).getByRole('group', {
        name: 'Pilih jam',
      });
      fireEvent.click(within(hourGroup).getByRole('button', { name: '09' }));
      fireEvent.click(startTimeBtn);

      if (mode === 'Ruangan & Barang') {
        expect(screen.getByText('Wajib')).toBeTruthy();
        const nextBtnBeforeItem = screen.getByRole('button', {
          name: /Lanjut Konfirmasi Pengajuan/i,
        }) as HTMLButtonElement;
        expect(nextBtnBeforeItem.disabled).toBe(true);

        fireEvent.click(
          await screen.findByRole('button', {
            name: 'Pilih Proyektor Epson LCD',
          }),
        );
        fireEvent.change(screen.getByLabelText('Jumlah Proyektor Epson LCD'), {
          target: { value: '2' },
        });
      }

      fireEvent.click(
        screen.getByRole('button', { name: /Lanjut Konfirmasi Pengajuan/i }),
      );

      // Step 3: Profile identity shown read-only (no manual org/PIC inputs)
      const identityCard = await screen.findByTestId(
        'org-profile-identity-card',
      );
      expect(
        within(identityCard).getByText(/Himpunan Mahasiswa RPL/i),
      ).toBeTruthy();
      expect(within(identityCard).getByText('Alya Rahmadani')).toBeTruthy();
      expect(within(identityCard).getByText('081234567890')).toBeTruthy();
      expect(screen.queryByLabelText(/Nama Organisasi/i)).toBeNull();
      expect(screen.queryByLabelText(/Penanggung Jawab \(PIC\)/i)).toBeNull();

      fireEvent.change(screen.getByLabelText(/Nama Kegiatan/i), {
        target: { value: 'Seminar Teknologi Kampus' },
      });

      fireEvent.click(
        screen.getByRole('button', {
          name: /Simpan & Lanjut ke Proses Dokumen/i,
        }),
      );

      await waitFor(() => {
        const store = getDemoRoomLoansStore();
        expect(store).toHaveLength(1);
        expect(store[0].event_name).toBe('Seminar Teknologi Kampus');
        expect(store[0].organization_name).toBe('Himpunan Mahasiswa RPL');
        expect(store[0].pic_name).toBe('Alya Rahmadani');
        expect(store[0].pic_phone).toBe('081234567890');
        expect(store[0].status).toBe('awaiting_final_document');
        expect(store[0].room_id).toBeGreaterThan(0);
        expect(store[0].room?.id).toBe(store[0].room_id);
        expect(store[0].items).toHaveLength(mode === 'Ruangan Saja' ? 0 : 1);
        if (mode === 'Ruangan & Barang') {
          expect(store[0].items[0].item_id).toBe(101);
          expect(store[0].items[0].quantity).toBe(2);
        }
      });

      expect(
        await screen.findByText(
          /Pengajuan baru tersimpan dan slot\/stok telah ditahan/i,
        ),
      ).toBeTruthy();
    },
  );

  it('supports items-only flow with real-time stock check and profile auto-fill', async () => {
    renderWithProviders(
      <Routes>
        <Route path="/organisasi" element={<OrganisasiRoomSelectionPage />} />
        <Route path="/organisasi/pengajuan" element={<OrganisasiLoansPage />} />
      </Routes>,
      '/organisasi?jenis=barang',
    );

    const [year, month] = getTodayIsoDate().split('-').map(Number);
    const bookingDate = new Date(Date.UTC(year, month, 1))
      .toISOString()
      .slice(0, 10);
    const secondDate = new Date(Date.UTC(year, month, 3))
      .toISOString()
      .slice(0, 10);
    fireEvent.click(screen.getByRole('button', { name: 'Bulan berikutnya' }));
    fireEvent.click(
      screen.getByRole('button', { name: formatIsoDateId(bookingDate) }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: formatIsoDateId(secondDate) }),
    );
    expect(screen.getByText('2 tanggal dipilih')).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: /Lanjut Pilih Fasilitas/i }),
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Katalog Inventaris',
      }),
    ).toBeTruthy();
    expect(screen.queryByLabelText('Tanggal Peminjaman')).toBeNull();
    expect(screen.queryByLabelText('Jam Mulai (HH:MM)')).toBeNull();
    expect(screen.queryByLabelText('Jam Selesai (HH:MM)')).toBeNull();

    fireEvent.click(
      await screen.findByRole('button', { name: 'Pilih Tenda Stand Kegiatan' }),
    );

    fireEvent.click(
      screen.getByRole('button', { name: /Lanjut ke konfirmasi/i }),
    );

    await screen.findByTestId('org-profile-identity-card');
    fireEvent.change(screen.getByLabelText(/Nama Kegiatan/i), {
      target: { value: 'Bazar Kreatif Mahasiswa' },
    });

    fireEvent.click(
      screen.getByRole('button', {
        name: /Simpan & Lanjut ke Proses Dokumen/i,
      }),
    );

    await waitFor(() => {
      const store = getDemoRoomLoansStore();
      expect(store).toHaveLength(1);
      expect(store[0].room_id).toBeNull();
      expect(store[0].room).toBeNull();
      expect(store[0].booking_date).toBe(bookingDate);
      expect(store[0].booking_dates).toEqual([bookingDate, secondDate]);
      expect(store[0].start_time).toBe('07:00');
      expect(store[0].end_time).toBe('15:00');
      expect(store[0].has_items).toBe(true);
      expect(store[0].organization_name).toBe('Himpunan Mahasiswa RPL');
      expect(store[0].pic_name).toBe('Alya Rahmadani');
      expect(store[0].items[0].item_id).toBe(105);
      expect(store[0].items.map((item) => item.booking_date)).toEqual([
        bookingDate,
        secondDate,
      ]);
    });
  });

  it('shows Hari Ini shortcut, disables past dates, displays blocker hint, and transitions inline item stepper', async () => {
    renderWithProviders(
      <Routes>
        <Route path="/organisasi" element={<OrganisasiRoomSelectionPage />} />
      </Routes>,
      '/organisasi?jenis=barang',
    );

    const dropdown = screen.getByRole('combobox', {
      name: 'Jenis peminjaman fasilitas',
    });
    expect(dropdown.textContent).toBe('Barang Saja');
    fireEvent.click(dropdown);
    const listbox = await screen.findByRole('listbox');
    expect(
      within(listbox)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Ruangan & Barang', 'Ruangan Saja', 'Barang Saja']);
    fireEvent.click(
      within(listbox).getByRole('option', { name: 'Barang Saja' }),
    );

    const todayBtn = screen.getByRole('button', { name: /^Hari Ini$/i });
    expect(todayBtn).toBeTruthy();

    // Go to previous month so all calendar day buttons are strictly in the past
    fireEvent.click(screen.getByRole('button', { name: /Bulan sebelumnya/i }));
    const grid = screen.getByRole('grid');
    const pastButtons = within(grid).getAllByRole('button');
    expect(pastButtons.length).toBeGreaterThan(0);
    expect((pastButtons[0] as HTMLButtonElement).disabled).toBe(true);

    // Jump back with Hari Ini shortcut
    fireEvent.click(todayBtn);

    expect(screen.queryByLabelText(/^Tanggal Kegiatan$/i)).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: 'Pilih tanggal kegiatan' }),
    );
    const picker = await screen.findByRole('dialog', {
      name: 'Pilih tanggal kegiatan',
    });
    fireEvent.click(
      within(picker).getByRole('button', {
        name: 'Bulan berikutnya di pemilih tanggal',
      }),
    );
    const firstDate = within(picker).getAllByRole('button', {
      pressed: false,
    })[0];
    const dateLabel = firstDate.getAttribute('aria-label');
    fireEvent.click(firstDate);
    fireEvent.click(within(picker).getByRole('button', { name: 'Tutup' }));
    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: 'Pilih tanggal kegiatan' }),
      ).toBeNull();
    });
    expect(
      within(grid).getByRole('button', {
        name: dateLabel ?? '',
        pressed: true,
      }),
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: /Lanjut Pilih Fasilitas/i }),
    );

    const progress = within(
      screen.getByRole('region', { name: 'Langkah pemilihan fasilitas' }),
    );
    expect(progress.getAllByRole('listitem')).toHaveLength(1);
    expect(
      progress.getByRole('button', { current: 'step' }).textContent,
    ).toContain('Barang');

    const basket = within(
      screen.getByRole('region', { name: 'Keranjang Peminjaman' }),
    );
    expect(basket.getByText('Belum ada barang')).toBeTruthy();
    const proceedBtn = (await basket.findByRole('button', {
      name: /Lanjut ke konfirmasi/i,
    })) as HTMLButtonElement;
    expect(proceedBtn.disabled).toBe(true);
    expect(
      screen.getByText(/Pilih minimal 1 barang untuk melanjutkan/i),
    ).toBeTruthy();

    // Select an item directly from catalog card and verify inline -/+ stepper appears
    fireEvent.click(
      await screen.findByRole('button', { name: 'Pilih Proyektor Epson LCD' }),
    );

    expect(
      await screen.findByRole('button', { name: /^Kurangi Proyektor/i }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /^Tambah Proyektor/i }),
    ).toBeTruthy();
    expect(proceedBtn.disabled).toBe(false);
  });

  it('handles final document upload, revision re-upload, and item return checklist on OrganisasiLoansPage', async () => {
    setDemoRoomLoansStore([
      makeSampleLoan({
        id: 901,
        event_name: 'Acara Menunggu Dokumen Final',
        status: 'awaiting_final_document',
        status_label: 'Menunggu Dokumen Final',
      }),
      makeSampleLoan({
        id: 902,
        event_name: 'Acara Perlu Revisi Arsip',
        status: 'needs_revision',
        status_label: 'Perlu Revisi',
        revision_note: 'Cap Akademik belum terlihat jelas.',
      }),
      makeSampleLoan({
        id: 903,
        event_name: 'Acara Menunggu Pengembalian Barang',
        status: 'awaiting_item_return',
        status_label: 'Menunggu Pengembalian Barang',
        has_items: true,
        all_items_returned: false,
        archived_at: new Date().toISOString(),
        archived_by: { id: 5, name: 'Admin' },
        items: [
          {
            id: 7701,
            item_id: 101,
            item_code: 'PRJ-01',
            item_name: 'Proyektor Epson LCD',
            item_category: 'Elektronik',
            quantity: 1,
            is_returned_checked: false,
            returned_checked_at: null,
            returned_checked_by: null,
            return_condition_note: null,
            status: 'reserved',
          },
        ],
      }),
    ]);

    renderWithProviders(<OrganisasiLoansPage />);

    // 901 uploads final document -> pending_archive_verification
    const card901 = await screen.findByTestId('org-loan-card-901');
    const fileInput901 = within(card901).getByLabelText(
      /Unggah Dokumen Final/i,
    ) as HTMLInputElement;
    const validPdfBody = `%PDF-1.4\n${'A'.repeat(160 * 1024)}\n%%EOF`;

    // Rejects non-PDF, too small (<150 KB), and too large (>1 MB)
    fireEvent.change(fileInput901, {
      target: {
        files: [
          new File(['pngdata'], 'lampiran-901.png', {
            type: 'image/png',
          }),
        ],
      },
    });
    expect(within(card901).getByRole('alert').textContent).toContain('PDF');

    fireEvent.change(fileInput901, {
      target: {
        files: [
          new File(['%PDF-1.4\n%%EOF'], 'terlalu-kecil.pdf', {
            type: 'application/pdf',
          }),
        ],
      },
    });
    expect(within(card901).getByRole('alert').textContent).toContain('150 KB');

    fireEvent.change(fileInput901, {
      target: {
        files: [
          new File(
            [`%PDF-1.4\n${'A'.repeat(1100 * 1024)}\n%%EOF`],
            'terlalu-besar.pdf',
            {
              type: 'application/pdf',
            },
          ),
        ],
      },
    });
    expect(within(card901).getByRole('alert').textContent).toContain('1 MB');

    fireEvent.change(fileInput901, {
      target: {
        files: [
          new File([validPdfBody], 'final-901.pdf', {
            type: 'application/pdf',
          }),
        ],
      },
    });
    // Adding a second PDF across a separate selection appends instead of replacing
    fireEvent.change(fileInput901, {
      target: {
        files: [
          new File([validPdfBody], 'lampiran-901.pdf', {
            type: 'application/pdf',
          }),
        ],
      },
    });
    expect(within(card901).getByText('final-901.pdf')).toBeTruthy();
    expect(within(card901).getByText('lampiran-901.pdf')).toBeTruthy();
    fireEvent.click(
      within(card901).getByRole('button', { name: /Unggah Dokumen Final/i }),
    );

    await waitFor(() => {
      const updated = getDemoRoomLoansStore().find((l) => l.id === 901);
      expect(updated?.status).toBe('pending_archive_verification');
      expect(updated?.documents).toHaveLength(2);
    });

    expect(within(card901).getByText('Dokumen Final (2 file)')).toBeTruthy();

    // 902 displays revision note and allows re-uploading final doc
    const card902 = screen.getByTestId('org-loan-card-902');
    expect(
      within(card902).getByText(/Cap Akademik belum terlihat jelas/i),
    ).toBeTruthy();

    const fileInput902 = within(card902).getByLabelText(
      /Unggah Ulang Dokumen Final/i,
    ) as HTMLInputElement;
    fireEvent.change(fileInput902, {
      target: {
        files: [
          new File([validPdfBody], 'final-902-revisi.pdf', {
            type: 'application/pdf',
          }),
        ],
      },
    });
    fireEvent.click(
      within(card902).getByRole('button', {
        name: /Unggah Ulang Dokumen Final/i,
      }),
    );

    await waitFor(() => {
      const updated = getDemoRoomLoansStore().find((l) => l.id === 902);
      expect(updated?.status).toBe('pending_archive_verification');
    });

    // 903 checks returned item -> completed
    const card903 = screen.getByTestId('org-loan-card-903');
    const checkbox = within(card903).getByRole('checkbox');
    fireEvent.click(checkbox);
    fireEvent.change(
      within(card903).getByLabelText(/Catatan kondisi Proyektor Epson LCD/i),
      { target: { value: 'Kondisi lengkap dan baik' } },
    );
    fireEvent.click(
      within(card903).getByRole('button', {
        name: /Simpan Ceklis Pengembalian/i,
      }),
    );

    await waitFor(() => {
      const updated = getDemoRoomLoansStore().find((l) => l.id === 903);
      expect(updated?.status).toBe('completed');
      expect(updated?.all_items_returned).toBe(true);
    });
  });

  it('allows collapsing and expanding a loan card to show only its header via Tutup and Detail', async () => {
    setDemoRoomLoansStore([
      makeSampleLoan({
        id: 904,
        event_name: 'Pelatihan Kepemimpinan Mahasiswa',
        status: 'awaiting_final_document',
        status_label: 'Menunggu Dokumen Final',
        has_items: true,
        items: [
          {
            id: 7702,
            item_id: 101,
            item_code: 'PRJ-01',
            item_name: 'Proyektor Epson LCD',
            item_category: 'Elektronik',
            quantity: 1,
            is_returned_checked: false,
            returned_checked_at: null,
            returned_checked_by: null,
            return_condition_note: null,
            status: 'reserved',
          },
        ],
      }),
    ]);

    renderWithProviders(<OrganisasiLoansPage />);

    const card = await screen.findByTestId('org-loan-card-904');
    expect(within(card).getByText('Tanggal & Jam')).toBeTruthy();

    // Test table fold/unfold toggle inside expanded card
    expect(within(card).getByRole('table')).toBeTruthy();
    fireEvent.click(within(card).getByRole('button', { name: 'Lipat tabel' }));
    expect(within(card).queryByRole('table')).toBeNull();
    fireEvent.click(within(card).getByRole('button', { name: 'Lihat tabel' }));
    expect(within(card).getByRole('table')).toBeTruthy();

    const collapseBtn = within(card).getByRole('button', {
      name: /^Tutup$/i,
    });
    expect(collapseBtn.getAttribute('aria-expanded')).toBe('true');

    fireEvent.click(collapseBtn);

    expect(
      within(card).getByRole('heading', {
        name: 'Pelatihan Kepemimpinan Mahasiswa',
      }),
    ).toBeTruthy();
    expect(within(card).getByText(/Tahap 2\/5/i)).toBeTruthy();
    expect(
      within(card).queryByRole('button', { name: /^Unggah$/i }),
    ).toBeNull();
    expect(within(card).queryByText('Tanggal & Jam')).toBeNull();
    expect(within(card).queryByLabelText(/Unggah Dokumen Final/i)).toBeNull();

    const expandBtn = within(card).getByRole('button', {
      name: /^Detail$/i,
    });
    expect(expandBtn.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(expandBtn);

    expect(within(card).getByText('Tanggal & Jam')).toBeTruthy();
    expect(
      within(card)
        .getByRole('button', { name: /^Tutup$/i })
        .getAttribute('aria-expanded'),
    ).toBe('true');
  });

  it('shows digital archive receipt only after Arsip verification', async () => {
    setDemoRoomLoansStore([
      makeSampleLoan({
        id: 950,
        event_name: 'Acara Belum Diverifikasi',
        status: 'awaiting_final_document',
        status_label: 'Menunggu Dokumen Final',
      }),
      makeSampleLoan({
        id: 951,
        event_name: 'Acara Resmi Terarsip',
        status: 'completed',
        status_label: 'Selesai',
        archived_at: new Date().toISOString(),
        archived_by: { id: 5, name: 'Admin' },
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
      await screen.findByText(
        /Ringkasan arsip digital hanya tersedia setelah dokumen final diverifikasi Admin/i,
      ),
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

    expect(
      await screen.findByText(/Terarsipkan di Sistem SIPPP/i),
    ).toBeTruthy();
    expect(screen.getByText('Acara Resmi Terarsip')).toBeTruthy();
  });

  it('renders clean linear sidebar for OrganisasiLayout without PJ menus', () => {
    const firstRender = renderWithProviders(
      <MahasiswaSidebar visibleGroups={['pj']} />,
      '/',
    );

    expect(
      screen.queryByRole('button', { name: /Perubahan Jadwal \(PJ\)/i }),
    ).toBeNull();
    expect(
      screen.queryByRole('link', { name: /Ajukan Peminjaman/i }),
    ).toBeNull();
    expect(screen.getByRole('link', { name: /Dashboard/i })).toBeTruthy();
    expect(
      screen.getByRole('link', { name: /Jadwal Kelas Saya/i }),
    ).toBeTruthy();
    expect(
      screen.getByRole('link', { name: /Pilih Ruangan & Ajukan/i }),
    ).toBeTruthy();
    expect(
      screen.getByRole('link', { name: /Riwayat Perubahan Jadwal/i }),
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: /Pengaturan Akun/i })).toBeTruthy();
    expect(
      screen.queryByRole('link', { name: /Riwayat Peminjaman/i }),
    ).toBeNull();
    expect(screen.queryByRole('link', { name: /Log Aktivitas/i })).toBeNull();

    firstRender.unmount();

    renderWithProviders(
      <Routes>
        <Route path="/organisasi" element={<OrganisasiLayout />}>
          <Route index element={<div>Konten Ormawa</div>} />
        </Route>
      </Routes>,
      '/organisasi',
    );

    expect(
      screen.getByRole('link', { name: /^Ajukan Peminjaman$/i }),
    ).toBeTruthy();
    expect(
      screen.getByRole('link', { name: /Status, Dokumen & Arsip/i }),
    ).toBeTruthy();
    expect(
      screen.getByRole('link', { name: /Pengaturan Profil/i }),
    ).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: /Perubahan Jadwal \(PJ\)/i }),
    ).toBeNull();
    expect(
      screen.queryByRole('link', { name: /Riwayat Peminjaman/i }),
    ).toBeNull();
  });

  it('omits OrgWorkflowBanner on OrganisasiLoansPage and filters loans when clicking KPI cards', async () => {
    setDemoRoomLoansStore([
      makeSampleLoan({
        id: 960,
        event_name: 'Menunggu Verifikasi Admin',
        status: 'pending_archive_verification',
        status_label: 'Menunggu Verifikasi Admin',
      }),
      makeSampleLoan({
        id: 961,
        event_name: 'Selesai Diarsipkan',
        status: 'completed',
        status_label: 'Selesai (Arsip Digital)',
      }),
    ]);

    renderWithProviders(<OrganisasiLoansPage />, '/organisasi/pengajuan');
    await screen.findByTestId('org-loan-card-960');
    expect(screen.getByTestId('org-loan-card-961')).toBeTruthy();

    expect(
      screen.queryByRole('region', { name: 'Alur Peminjaman Ormawa' }),
    ).toBeNull();

    const kpiSection = screen.getByRole('region', {
      name: 'Ringkasan Status Pengajuan',
    });
    fireEvent.click(
      within(kpiSection).getByRole('button', {
        name: /Selesai \(Arsip Digital\)/i,
      }),
    );

    expect(screen.queryByTestId('org-loan-card-960')).toBeNull();
    expect(screen.getByTestId('org-loan-card-961')).toBeTruthy();
  });

  it('formats Indonesian day names for all 7 days including weekends without returning null', () => {
    expect(getIndonesianDayNameFromDate('2027-01-23')).toBe('Sabtu');
    expect(getIndonesianDayNameFromDate('2027-01-24')).toBe('Minggu');
    expect(getIndonesianDayNameFromDate('2027-01-25')).toBe('Senin');
  });

  it('allows clicking unlocked Step 2 facility sub-steps while keeping unready steps disabled', async () => {
    renderWithProviders(
      <Routes>
        <Route path="/organisasi" element={<OrganisasiRoomSelectionPage />} />
      </Routes>,
      '/organisasi',
    );

    fireEvent.click(
      screen.getByRole('button', { name: /Lanjut Pilih Fasilitas/i }),
    );

    const progress = within(
      screen.getByRole('region', { name: 'Langkah pemilihan fasilitas' }),
    );
    const buildingStepBtn = progress.getByRole('button', {
      name: 'Gedung',
    }) as HTMLButtonElement;
    const roomStepBtn = progress.getByRole('button', {
      name: 'Ruangan',
    }) as HTMLButtonElement;
    const scheduleStepBtn = progress.getByRole('button', {
      name: 'Jam & perlengkapan',
    }) as HTMLButtonElement;

    expect(buildingStepBtn.getAttribute('aria-current')).toBe('step');
    expect(buildingStepBtn.disabled).toBe(false);
    expect(roomStepBtn.disabled).toBe(true);
    expect(scheduleStepBtn.disabled).toBe(true);

    // Select building and advance to room sub-step
    fireEvent.click(await screen.findByTestId('map-building-E'));
    expect(roomStepBtn.disabled).toBe(false);
    expect(scheduleStepBtn.disabled).toBe(true);

    fireEvent.click(
      await screen.findByRole('button', {
        name: /Lanjut Pilih Lantai & Denah/i,
      }),
    );
    expect(roomStepBtn.getAttribute('aria-current')).toBe('step');
    expect(scheduleStepBtn.disabled).toBe(true);

    // Select room to unlock and enter schedule sub-step
    fireEvent.click(
      await screen.findByTestId('floorplan-room-CBR 1.420.10.01.079'),
    );
    expect(await screen.findByText('Timeline Jam Nyata')).toBeTruthy();
    expect(scheduleStepBtn.disabled).toBe(false);
    expect(scheduleStepBtn.getAttribute('aria-current')).toBe('step');

    // Click Ruangan sub-step to jump back to floor/room selection
    fireEvent.click(roomStepBtn);
    expect(roomStepBtn.getAttribute('aria-current')).toBe('step');
    expect(screen.getByLabelText(/Pilih lantai gedung/i)).toBeTruthy();

    // Click Gedung sub-step to jump back to building map
    fireEvent.click(buildingStepBtn);
    expect(buildingStepBtn.getAttribute('aria-current')).toBe('step');
    expect(await screen.findByTestId('map-building-E')).toBeTruthy();

    // Click Jam & perlengkapan sub-step (still enabled) to return to schedule
    fireEvent.click(scheduleStepBtn);
    expect(scheduleStepBtn.getAttribute('aria-current')).toBe('step');
    expect(await screen.findByText('Timeline Jam Nyata')).toBeTruthy();
  });

  it('allows clicking unlocked Step 2 facility sub-steps while keeping unready steps disabled', async () => {
    renderWithProviders(
      <Routes>
        <Route path="/organisasi" element={<OrganisasiRoomSelectionPage />} />
      </Routes>,
      '/organisasi',
    );

    fireEvent.click(
      screen.getByRole('button', { name: /Lanjut Pilih Fasilitas/i }),
    );

    const progress = within(
      screen.getByRole('region', { name: 'Langkah pemilihan fasilitas' }),
    );
    const buildingStepBtn = progress.getByRole('button', {
      name: 'Gedung',
    }) as HTMLButtonElement;
    const roomStepBtn = progress.getByRole('button', {
      name: 'Ruangan',
    }) as HTMLButtonElement;
    const scheduleStepBtn = progress.getByRole('button', {
      name: 'Jam & perlengkapan',
    }) as HTMLButtonElement;

    expect(buildingStepBtn.getAttribute('aria-current')).toBe('step');
    expect(buildingStepBtn.disabled).toBe(false);
    expect(roomStepBtn.disabled).toBe(true);
    expect(scheduleStepBtn.disabled).toBe(true);

    // Select building and advance to room sub-step
    fireEvent.click(await screen.findByTestId('map-building-E'));
    expect(roomStepBtn.disabled).toBe(false);
    expect(scheduleStepBtn.disabled).toBe(true);

    fireEvent.click(
      await screen.findByRole('button', {
        name: /Lanjut Pilih Lantai & Denah/i,
      }),
    );
    expect(roomStepBtn.getAttribute('aria-current')).toBe('step');
    expect(scheduleStepBtn.disabled).toBe(true);

    // Select room to unlock and enter schedule sub-step
    fireEvent.click(
      await screen.findByTestId('floorplan-room-CBR 1.420.10.01.079'),
    );
    expect(await screen.findByText('Timeline Jam Nyata')).toBeTruthy();
    expect(scheduleStepBtn.disabled).toBe(false);
    expect(scheduleStepBtn.getAttribute('aria-current')).toBe('step');

    // Click Ruangan sub-step to jump back to floor/room selection
    fireEvent.click(roomStepBtn);
    expect(roomStepBtn.getAttribute('aria-current')).toBe('step');
    expect(screen.getByLabelText(/Pilih lantai gedung/i)).toBeTruthy();

    // Click Gedung sub-step to jump back to building map
    fireEvent.click(buildingStepBtn);
    expect(buildingStepBtn.getAttribute('aria-current')).toBe('step');
    expect(await screen.findByTestId('map-building-E')).toBeTruthy();

    // Click Jam & perlengkapan sub-step (still enabled) to return to schedule
    fireEvent.click(scheduleStepBtn);
    expect(scheduleStepBtn.getAttribute('aria-current')).toBe('step');
    expect(await screen.findByText('Timeline Jam Nyata')).toBeTruthy();
  });

  it('saves partial item return checklist immediately and hides already-returned items from pending checklist', async () => {
    setDemoRoomLoansStore([
      makeSampleLoan({
        id: 950,
        event_name: 'Konferensi Mahasiswa RPL',
        status: 'awaiting_item_return',
        status_label: 'Menunggu Pengembalian Barang',
        has_items: true,
        all_items_returned: false,
        items: [
          {
            id: 8801,
            item_id: 101,
            item_code: 'PRJ-01',
            item_name: 'Proyektor Epson LCD',
            item_category: 'Elektronik',
            quantity: 1,
            is_returned_checked: false,
            returned_checked_at: null,
            returned_checked_by: null,
            return_condition_note: null,
            status: 'reserved',
          },
          {
            id: 8802,
            item_id: 102,
            item_code: 'HDMI-01',
            item_name: 'Kabel HDMI',
            item_category: 'Kabel',
            quantity: 1,
            is_returned_checked: false,
            returned_checked_at: null,
            returned_checked_by: null,
            return_condition_note: null,
            status: 'reserved',
          },
        ],
      }),
    ]);

    renderWithProviders(<OrganisasiLoansPage />);

    const card = await screen.findByTestId('org-loan-card-950');
    expect(
      within(card).getByText(/Ceklis Pengembalian Barang \(0\/2\)/i),
    ).toBeTruthy();

    // Check only the first item (Proyektor Epson LCD) and save immediately
    const checkboxes = within(card).getAllByRole('checkbox');
    expect(checkboxes).toHaveLength(2);
    fireEvent.click(checkboxes[0]);
    fireEvent.change(
      within(card).getByLabelText(/Catatan kondisi Proyektor Epson LCD/i),
      { target: { value: 'Baik' } },
    );

    fireEvent.click(
      within(card).getByRole('button', { name: /Simpan Ceklis Pengembalian/i }),
    );

    await waitFor(() => {
      const updated = getDemoRoomLoansStore().find((l) => l.id === 950);
      expect(updated?.status).toBe('awaiting_item_return');
      expect(updated?.items[0].is_returned_checked).toBe(true);
      expect(updated?.items[1].is_returned_checked).toBe(false);
    });

    // Checked item immediately disappears from checklist, only Kabel HDMI remains
    await waitFor(() => {
      expect(within(card).getAllByRole('checkbox')).toHaveLength(1);
    });
    expect(
      within(card).queryByLabelText(/Catatan kondisi Proyektor Epson LCD/i),
    ).toBeNull();
    expect(
      within(card).getByLabelText(/Catatan kondisi Kabel HDMI/i),
    ).toBeTruthy();
    expect(
      within(card).getByText(/Ceklis Pengembalian Barang \(1\/2\)/i),
    ).toBeTruthy();
  });

  it('allows organization to borrow up to full available stock without max_per_loan cap in catalog and basket', async () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        items: [
          ...INITIAL_LOAN_ITEMS,
          {
            id: 'sepeda-test',
            code: 'SPD-03',
            name: 'Sepeda',
            subtitle: 'kendaraan',
            description: 'kendaraan',
            location: 'Ruang Logistik & Lab RPL',
            purposeCategory: 'kegiatan',
            categoryLabel: 'Umum',
            mediaTone: 'sky',
            illustration: 'projector',
            totalStock: 6,
            availableStock: 6,
            condition: 'Baik',
            maxPerLoan: {
              pj_mahasiswa: 1,
              organisasi_mahasiswa: 2,
            },
            iconClass: 'bi bi-box',
          },
        ],
        records: [],
      }),
    );

    try {
      renderWithProviders(
        <Routes>
          <Route path="/organisasi" element={<OrganisasiRoomSelectionPage />} />
        </Routes>,
        '/organisasi?jenis=barang',
      );

      const [year, month] = getTodayIsoDate().split('-').map(Number);
      const bookingDate = new Date(Date.UTC(year, month, 1))
        .toISOString()
        .slice(0, 10);
      fireEvent.click(screen.getByRole('button', { name: 'Bulan berikutnya' }));
      fireEvent.click(
        screen.getByRole('button', { name: formatIsoDateId(bookingDate) }),
      );
      fireEvent.click(
        screen.getByRole('button', { name: /Lanjut Pilih Fasilitas/i }),
      );

      const selectBtn = await screen.findByRole('button', {
        name: 'Pilih Sepeda',
      });
      expect(screen.queryByText(/Maks\. 2\/pengajuan/i)).toBeNull();
      fireEvent.click(selectBtn);

      const plusBtn = screen.getByRole('button', {
        name: 'Tambah Sepeda',
      }) as HTMLButtonElement;
      expect(plusBtn.disabled).toBe(false);
      fireEvent.click(plusBtn);
      fireEvent.click(plusBtn);
      expect(plusBtn.disabled).toBe(false);

      const qtyInput = screen.getByLabelText(
        'Jumlah Sepeda',
      ) as HTMLInputElement;
      expect(qtyInput.value).toBe('3');

      fireEvent.change(qtyInput, { target: { value: '10' } });
      expect(qtyInput.value).toBe('6');
      expect(plusBtn.disabled).toBe(true);
    } finally {
      window.localStorage.clear();
    }
  });

  it('reduces item available stock globally across different dates until returned or cancelled', async () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        items: [
          ...INITIAL_LOAN_ITEMS,
          {
            id: 'sepeda-global',
            code: 'SPD-03',
            name: 'Sepeda',
            subtitle: 'kendaraan',
            description: 'kendaraan',
            location: 'Ruang Logistik & Lab RPL',
            purposeCategory: 'kegiatan',
            categoryLabel: 'Umum',
            mediaTone: 'sky',
            illustration: 'projector',
            totalStock: 6,
            availableStock: 6,
            condition: 'Baik',
            maxPerLoan: {
              pj_mahasiswa: 1,
              organisasi_mahasiswa: 3,
            },
            iconClass: 'bi bi-box',
          },
        ],
        records: [],
      }),
    );

    try {
      const beforeItems = await fetchItemAvailability({
        booking_date: '2026-12-20',
        start_time: '08:00',
        end_time: '10:00',
      });
      const sepedaBefore = beforeItems.find((i) => i.code === 'SPD-03');
      expect(sepedaBefore?.available_quantity).toBe(6);

      const created = await submitOrganizationRoomLoan({
        event_name: 'Acara Sepeda Pertama',
        booking_date: '2026-12-20',
        time_input_mode: 'manual',
        start_time: '08:00',
        end_time: '10:00',
        items: [
          {
            item_id: sepedaBefore!.id,
            item_code: 'SPD-03',
            item_name: 'Sepeda',
            quantity: 3,
          },
        ],
      });

      const otherDateItems = await fetchItemAvailability({
        booking_date: '2026-12-25',
        start_time: '13:00',
        end_time: '15:00',
      });
      const sepedaOnOtherDate = otherDateItems.find((i) => i.code === 'SPD-03');
      expect(sepedaOnOtherDate?.available_quantity).toBe(3);

      await cancelOrganizationRoomLoan(created.id);

      const afterCancelItems = await fetchItemAvailability({
        booking_date: '2026-12-25',
        start_time: '13:00',
        end_time: '15:00',
      });
      expect(
        afterCancelItems.find((i) => i.code === 'SPD-03')?.available_quantity,
      ).toBe(6);
    } finally {
      window.localStorage.clear();
    }
  });

  it('restricts Ormawa room booking time pickers to 06:00–18:00 WIB', async () => {
    renderWithProviders(
      <Routes>
        <Route path="/organisasi" element={<OrganisasiRoomSelectionPage />} />
      </Routes>,
      '/organisasi',
    );

    fireEvent.click(
      screen.getByRole('button', { name: /Lanjut Pilih Fasilitas/i }),
    );
    fireEvent.click(await screen.findByTestId('map-building-E'));
    fireEvent.click(
      await screen.findByRole('button', {
        name: /Lanjut Pilih Lantai & Denah/i,
      }),
    );
    fireEvent.click(
      await screen.findByTestId('floorplan-room-CBR 1.420.10.01.079'),
    );
    expect(await screen.findByText('Timeline Jam Nyata')).toBeTruthy();

    const startTimeBtn = screen.getByRole('button', {
      name: 'Jam Mulai (HH:MM)',
    });
    fireEvent.click(startTimeBtn);
    const startDialog = await screen.findByRole('dialog', {
      name: 'Pilih waktu',
    });
    const hourGroup = within(startDialog).getByRole('group', {
      name: 'Pilih jam',
    });

    expect(within(hourGroup).getByRole('button', { name: '06' })).toBeTruthy();
    expect(within(hourGroup).getByRole('button', { name: '18' })).toBeTruthy();
    expect(within(hourGroup).queryByRole('button', { name: '05' })).toBeNull();
    expect(within(hourGroup).queryByRole('button', { name: '19' })).toBeNull();

    // Selecting 18 restricts minutes to 00 only (max 18:00)
    fireEvent.click(within(hourGroup).getByRole('button', { name: '18' }));
    const minuteGroup = within(startDialog).getByRole('group', {
      name: 'Pilih menit',
    });
    expect(
      within(minuteGroup).getByRole('button', { name: '00' }),
    ).toBeTruthy();
    expect(
      within(minuteGroup).queryByRole('button', { name: '01' }),
    ).toBeNull();
  });

  it('keeps user on floor plan in multi-room mode when clicking Tambah / Ganti Ruangan and proceeds with all selected rooms', async () => {
    renderWithProviders(
      <Routes>
        <Route path="/organisasi" element={<OrganisasiRoomSelectionPage />} />
      </Routes>,
      '/organisasi',
    );

    const facilitySelect = screen.getByRole('combobox', {
      name: 'Jenis peminjaman fasilitas',
    });
    fireEvent.click(facilitySelect);
    const modeOption = await screen.findByRole('option', {
      name: 'Ruangan Saja',
    });
    fireEvent.pointerDown(modeOption, { pointerType: 'mouse' });
    fireEvent.click(modeOption);

    fireEvent.click(
      screen.getByRole('button', { name: /Lanjut Pilih Fasilitas/i }),
    );
    fireEvent.click(await screen.findByTestId('map-building-E'));
    fireEvent.click(
      await screen.findByRole('button', {
        name: /Lanjut Pilih Lantai & Denah/i,
      }),
    );

    // Single-click first room (regular classroom) jumps to schedule
    fireEvent.click(
      await screen.findByTestId('floorplan-room-CBR 1.420.10.01.079'),
    );
    expect(await screen.findByText('Timeline Jam Nyata')).toBeTruthy();

    // Clicking "Tambah / Ganti Ruangan" returns to floor plan with multi-room mode enabled
    fireEvent.click(
      screen.getByRole('button', { name: /Tambah \/ Ganti Ruangan/i }),
    );
    const multiToggle = await screen.findByRole('button', {
      name: /Mode Multi-Ruang/i,
    });
    expect(multiToggle.getAttribute('aria-pressed')).toBe('true');

    // Toggle two additional rooms (each opens contact proof modal first)
    for (const roomTestId of [
      'floorplan-room-20.4E.01.003',
      'floorplan-room-20.4E.01.004',
    ]) {
      fireEvent.click(screen.getByTestId(roomTestId));
      fireEvent.change(await screen.findByTestId('room-contact-proof-input'), {
        target: {
          files: [new File(['bukti'], 'bukti-lab.png', { type: 'image/png' })],
        },
      });
      fireEvent.click(
        screen.getByRole('button', { name: /Kirim bukti & lanjutkan/i }),
      );
    }

    const tray = screen.getByRole('region', { name: 'Ruangan terpilih' });
    expect(within(tray).getByText('3 Ruangan Terpilih')).toBeTruthy();

    fireEvent.click(
      within(tray).getByRole('button', {
        name: /Lanjut Atur Jam \(3 Ruangan\)/i,
      }),
    );
    expect(await screen.findByText('Timeline Jam Nyata')).toBeTruthy();
    expect(screen.getByText('3 Ruangan Terpilih')).toBeTruthy();
  });

  it('blocks and unblocks all bookable rooms on the current floor in one click', async () => {
    renderWithProviders(
      <Routes>
        <Route path="/organisasi" element={<OrganisasiRoomSelectionPage />} />
      </Routes>,
      '/organisasi',
    );

    fireEvent.click(
      screen.getByRole('button', { name: /Lanjut Pilih Fasilitas/i }),
    );
    fireEvent.click(await screen.findByTestId('map-building-E'));
    fireEvent.click(
      await screen.findByRole('button', {
        name: /Lanjut Pilih Lantai & Denah/i,
      }),
    );

    const blockAllBtn = await screen.findByRole('button', {
      name: /Blok Semua Lantai 1 \(4\)/i,
    });
    fireEvent.click(blockAllBtn);

    const tray = await screen.findByRole('region', {
      name: 'Ruangan terpilih',
    });
    expect(within(tray).getByText('4 Ruangan Terpilih')).toBeTruthy();

    const unblockAllBtn = screen.getByRole('button', {
      name: /Batal Blok Lantai 1/i,
    });
    fireEvent.click(unblockAllBtn);

    expect(within(tray).getByText('0 Ruangan Terpilih')).toBeTruthy();
  });

  it('selects multiple bookable rooms via marquee drag, skips learningOnly rooms, and submits multi-room loan', async () => {
    renderWithProviders(
      <Routes>
        <Route path="/organisasi" element={<OrganisasiRoomSelectionPage />} />
        <Route path="/organisasi/pengajuan" element={<OrganisasiLoansPage />} />
      </Routes>,
      '/organisasi',
    );

    // Pick a Sunday in next month so there are no weekday class conflicts
    const [year, month] = getTodayIsoDate().split('-').map(Number);
    const nextMonthFirst = new Date(Date.UTC(year, month, 1));
    const daysUntilSunday = (7 - nextMonthFirst.getUTCDay()) % 7;
    const sundayIso = new Date(Date.UTC(year, month, 1 + daysUntilSunday))
      .toISOString()
      .slice(0, 10);

    fireEvent.click(screen.getByRole('button', { name: 'Bulan berikutnya' }));
    const todayBtnInCal = screen.queryByRole('button', {
      name: formatIsoDateId(getTodayIsoDate()),
      pressed: true,
    });
    if (todayBtnInCal) {
      fireEvent.click(todayBtnInCal);
    }
    fireEvent.click(
      screen.getByRole('button', { name: formatIsoDateId(sundayIso) }),
    );

    const facilitySelect = screen.getByRole('combobox', {
      name: 'Jenis peminjaman fasilitas',
    });
    fireEvent.click(facilitySelect);
    const modeOption = await screen.findByRole('option', {
      name: 'Ruangan Saja',
    });
    fireEvent.pointerDown(modeOption, { pointerType: 'mouse' });
    fireEvent.click(modeOption);

    fireEvent.click(
      screen.getByRole('button', { name: /Lanjut Pilih Fasilitas/i }),
    );

    // Select Gedung B -> Floor 2 (courtyard layout with 4 bookable rooms + 1 learningOnly B.02.009)
    fireEvent.click(await screen.findByTestId('map-building-B'));
    fireEvent.click(screen.getByRole('button', { name: /Lt\. 2/i }));

    const floorSvg = await screen.findByRole('group', {
      name: /Tata letak ruangan Gedung B Lantai 2/i,
    });
    Object.defineProperty(floorSvg, 'getBoundingClientRect', {
      configurable: true,
      value: () => ({
        left: 0,
        top: 0,
        width: 960,
        height: 546,
        right: 960,
        bottom: 546,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }),
    });

    fireEvent.pointerDown(floorSvg, {
      button: 0,
      pointerType: 'mouse',
      clientX: 20,
      clientY: 20,
    });
    fireEvent.pointerMove(window, {
      pointerType: 'mouse',
      clientX: 940,
      clientY: 520,
    });

    expect(await screen.findByTestId('floorplan-marquee-rect')).toBeTruthy();

    fireEvent.pointerUp(window, {
      button: 0,
      pointerType: 'mouse',
      clientX: 940,
      clientY: 520,
    });

    const tray = await screen.findByRole('region', {
      name: 'Ruangan terpilih',
    });
    expect(within(tray).getByText('3 Ruangan Terpilih')).toBeTruthy();
    expect(within(tray).queryByText(/B\.02\.009/i)).toBeNull();
    expect(within(tray).queryByText(/B\.02\.005/i)).toBeNull();
    expect(within(tray).getByText(/B2\.006/i)).toBeTruthy();
    expect(within(tray).getByText(/B2\.002/i)).toBeTruthy();
    expect(within(tray).getByText(/B2\.007/i)).toBeTruthy();

    fireEvent.click(
      within(tray).getByRole('button', {
        name: /Lanjut Atur Jam \(3 Ruangan\)/i,
      }),
    );

    expect(await screen.findByText('Timeline Jam Nyata')).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: /Lanjut Konfirmasi Pengajuan/i }),
    );

    await screen.findByTestId('org-profile-identity-card');
    const attendeeInput = screen.getByLabelText(
      /Jumlah Peserta/i,
    ) as HTMLInputElement;
    expect(Number(attendeeInput.max)).toBeGreaterThanOrEqual(110);
    fireEvent.change(attendeeInput, { target: { value: '110' } });
    fireEvent.change(screen.getByLabelText(/Nama Kegiatan/i), {
      target: { value: 'Festival Ormawa Multi Ruang' },
    });
    fireEvent.click(
      screen.getByRole('button', {
        name: /Simpan & Lanjut ke Proses Dokumen/i,
      }),
    );

    await waitFor(() => {
      const store = getDemoRoomLoansStore();
      expect(store).toHaveLength(3);
      expect(
        store.every((l) => l.event_name === 'Festival Ormawa Multi Ruang'),
      ).toBe(true);
      expect(store[0].attendee_count).toBe(110);
    });
  });
});
