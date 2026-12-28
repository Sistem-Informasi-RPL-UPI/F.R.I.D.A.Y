vi.mock(import('../organisasi/api/organisasiApi'), async (original) => ({
  ...(await original()),
  ...(await import('../organisasi/api/organisasiApi.fixtures')),
}));
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchItemAvailability } from '@/features/organisasi/api/organisasiApi';
import {
  loadLoanState,
  saveLoanState,
  type ItemLoanStatus,
  INITIAL_LOAN_ITEMS,
  STORAGE_KEY,
  notifyItemStockChanged,
  type ItemLoanRecord,
} from '@/shared/item-loans/demoData';
import { AdminPeminjamanBarangPage } from './pages/AdminPeminjamanBarangPage';
import * as jadwalExporters from '@/shared/jadwal';

const store = {
  load: loadLoanState,
  save: saveLoanState,
  review(targetRecord: ItemLoanRecord, nextStatus: ItemLoanStatus) {
    const { items, records } = loadLoanState();
    const recordId = targetRecord.id;
    const wasActive =
      targetRecord.status === 'menunggu' || targetRecord.status === 'disetujui';
    const shouldRestoreStock =
      wasActive && (nextStatus === 'ditolak' || nextStatus === 'dikembalikan');

    const targetCodeNorm = targetRecord.itemCode.trim().toLowerCase();
    const nextItems = shouldRestoreStock
      ? items.map((item) =>
          item.id === targetRecord.itemId ||
          item.code.trim().toLowerCase() === targetCodeNorm
            ? {
                ...item,
                availableStock: Math.min(
                  item.totalStock,
                  item.availableStock + targetRecord.quantity,
                ),
              }
            : item,
        )
      : items;

    const nextRecords = records.map((record) =>
      record.id === recordId ? { ...record, status: nextStatus } : record,
    );

    saveLoanState(nextItems, nextRecords);
  },
};
describe('AdminPeminjamanBarangPage', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_API_ORIGIN', '');
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('shows only Organisasi table with Dokumen Surat column and opens full detail via Lihat Selengkapnya', () => {
    render(<AdminPeminjamanBarangPage store={store} />);

    expect(
      screen.queryByRole('table', {
        name: 'Peminjaman dari PJ Mahasiswa',
      }),
    ).toBeNull();
    const orgTable = screen.getByRole('table', {
      name: 'Peminjaman dari Organisasi',
    });

    expect(within(orgTable).getByText('Dokumen Surat')).toBeTruthy();
    expect(
      within(orgTable).getByRole('button', {
        name: 'surat-peminjaman-himarpl-024.pdf',
      }),
    ).toBeTruthy();

    const detailButtons = within(orgTable).getAllByRole('button', {
      name: 'Lihat Selengkapnya',
    });
    expect(detailButtons[0].textContent).toBe('');
    expect(detailButtons[0].getAttribute('title')).toBe('Lihat Selengkapnya');

    const tableApproveButton = within(orgTable).getByRole('button', {
      name: 'Setujui',
    });
    const tableRejectButton = within(orgTable).getByRole('button', {
      name: 'Tolak',
    });
    expect(tableApproveButton.textContent).toBe('');
    expect(tableRejectButton.textContent).toBe('');
    expect(tableApproveButton.getAttribute('title')).toBe('Setujui');
    expect(tableRejectButton.getAttribute('title')).toBe('Tolak');

    fireEvent.click(detailButtons[0]);

    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog).getByRole('heading', {
        name: 'Detail Pengajuan Peminjaman Barang',
      }),
    ).toBeTruthy();
    expect(within(dialog).getByText('HIMARPL')).toBeTruthy();
    expect(within(dialog).getByText('Naufal Pratama')).toBeTruthy();
    expect(within(dialog).getByText('081398765432')).toBeTruthy();
    expect(within(dialog).getByText('024/SU/HIMARPL/VI/2025')).toBeTruthy();
    expect(
      within(dialog).getByText('surat-peminjaman-himarpl-024.pdf'),
    ).toBeTruthy();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Setujui' }));
    expect(within(dialog).getByText('Disetujui')).toBeTruthy();

    const returnButton = within(dialog).getByRole('button', {
      name: 'Tandai Dikembalikan',
    });
    expect(returnButton.textContent).toBe('');
    expect(returnButton.getAttribute('title')).toBe('Tandai Dikembalikan');
    fireEvent.click(returnButton);
    expect(within(dialog).getByText('Dikembalikan')).toBeTruthy();

    const closeButton = within(dialog).getByRole('button', { name: 'Tutup' });
    expect(closeButton.textContent).toBe('');
    fireEvent.click(closeButton);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('caps the Organisasi table to 5 items per page with pagination and search', () => {
    const pjSeedRecords: ItemLoanRecord[] = Array.from(
      { length: 2 },
      (_, index) => ({
        id: `pj-page-${index + 1}`,
        referenceNo: `RPL/PJ/2026/${String(index + 1).padStart(3, '0')}`,
        borrowerType: 'pj_mahasiswa',
        purposeCategory: 'kuliah',
        itemId: 'proyektor',
        itemCode: 'AV-PRJ-014',
        itemName: 'Proyektor Epson EB-X06',
        quantity: 1,
        borrowerName: `Mahasiswa PJ ${index + 1}`,
        borrowerNim: `22011${String(index + 1).padStart(2, '0')}`,
        contactPhone: '',
        prodi: 'RPL',
        kelas: '4A',
        ruangan: `R.${index + 1}`,
        tanggalPinjam: '2026-12-07',
        jamMulai: '08:00',
        tanggalKembali: '2026-12-07',
        jamSelesai: '10:00',
        notes: '',
        status: 'menunggu',
        createdAt: '2026-12-07T08:00:00.000Z',
      }),
    );

    const orgSeedRecords: ItemLoanRecord[] = Array.from(
      { length: 6 },
      (_, index) => ({
        id: `org-page-${index + 1}`,
        referenceNo: `RPL/ORG/2026/${String(index + 1).padStart(3, '0')}`,
        borrowerType: 'organisasi_mahasiswa',
        purposeCategory: 'kegiatan',
        itemId: 'speaker',
        itemCode: 'INV-SPK-01',
        itemName: 'Speaker',
        quantity: 1,
        borrowerName: `PJ Organisasi ${index + 1}`,
        borrowerNim: `23011${String(index + 1).padStart(2, '0')}`,
        contactPhone: '081200000000',
        namaOrganisasi: 'HIMARPL',
        namaKegiatan: `Kegiatan ${index + 1}`,
        lokasiKegiatan: 'Aula',
        nomorSurat: `00${index + 1}/HIMA`,
        dokumenSuratName: `surat-${index + 1}.pdf`,
        tanggalPinjam: '2026-12-08',
        jamMulai: '09:00',
        tanggalKembali: '2026-12-08',
        jamSelesai: '12:00',
        notes: '',
        status: 'menunggu',
        createdAt: '2026-12-07T08:00:00.000Z',
      }),
    );

    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        items: INITIAL_LOAN_ITEMS,
        records: [...pjSeedRecords, ...orgSeedRecords],
      }),
    );

    render(<AdminPeminjamanBarangPage store={store} />);

    expect(
      screen.queryByRole('table', {
        name: 'Peminjaman dari PJ Mahasiswa',
      }),
    ).toBeNull();
    const orgTable = screen.getByRole('table', {
      name: 'Peminjaman dari Organisasi',
    });

    expect(
      within(orgTable.querySelector('tbody') as HTMLElement).getAllByRole(
        'row',
      ),
    ).toHaveLength(5);
    expect(screen.getByText('Menampilkan 1–5 dari 6 pengajuan')).toBeTruthy();

    const orgNav = screen.getByRole('navigation', {
      name: 'Navigasi halaman Peminjaman dari Organisasi',
    });
    fireEvent.click(
      within(orgNav).getByRole('button', { name: 'Halaman berikutnya' }),
    );
    expect(
      within(orgTable.querySelector('tbody') as HTMLElement).getAllByRole(
        'row',
      ),
    ).toHaveLength(1);
    expect(within(orgTable).getByText('surat-6.pdf')).toBeTruthy();
    expect(screen.getByText('Menampilkan 6–6 dari 6 pengajuan')).toBeTruthy();

    fireEvent.change(
      screen.getByPlaceholderText(
        'Cari peminjam, organisasi, barang, atau dokumen...',
      ),
      { target: { value: 'Kegiatan 6' } },
    );
    expect(screen.getByText('Menampilkan 1–1 dari 1 pengajuan')).toBeTruthy();
    expect(within(orgTable).getByText('surat-6.pdf')).toBeTruthy();
  });

  it('shows item catalog card for sarpras with add button and item management', () => {
    render(<AdminPeminjamanBarangPage store={store} />);

    // Check the item catalog card is visible
    expect(
      screen.getByRole('heading', { name: /barang peminjaman & alat lab/i }),
    ).toBeTruthy();
    expect(
      screen.getByText(/kelola barang yang dapat dipinjamkan/i),
    ).toBeTruthy();

    // Check "Tambah Barang" button exists
    const addButton = screen.getByRole('button', { name: /tambah barang/i });
    expect(addButton).toBeTruthy();

    // Check catalog table includes the Lokasi column
    const catalogTable = screen.getByRole('table', {
      name: 'Daftar Barang Dapat Dipinjam',
    });
    expect(
      within(catalogTable).getByRole('columnheader', { name: 'Lokasi' }),
    ).toBeTruthy();

    // Check inventory KPIs are displayed
    expect(screen.getByText('Jenis Barang')).toBeTruthy();
    expect(screen.getByText('Tersedia untuk Dipinjam')).toBeTruthy();
  });

  it('allows adding a new item through the catalog dialog', async () => {
    render(<AdminPeminjamanBarangPage store={store} />);

    const addButton = screen.getByRole('button', { name: /tambah barang/i });
    fireEvent.click(addButton);

    // Form fields in the dialog
    await screen.findByLabelText(/nama barang/i);
    const nameInput = screen.getByLabelText(/nama barang/i);
    const codeInput = screen.getByLabelText(/kode inventaris/i);
    const locationInput = screen.getByLabelText(/lokasi penyimpanan/i);
    const stockInput = screen.getByLabelText(/total stok/i);

    fireEvent.change(nameInput, { target: { value: 'Kabel VGA' } });
    fireEvent.change(codeInput, { target: { value: 'INV-VGA-99' } });
    fireEvent.change(locationInput, {
      target: { value: 'Gudang Gedung B Lt. 1' },
    });
    fireEvent.change(stockInput, { target: { value: '3' } });

    const saveButton = screen.getByRole('button', {
      name: /simpan barang baru/i,
    });
    fireEvent.click(saveButton);

    // The new item and its location should appear in the catalog table
    expect(screen.getByText('Kabel VGA')).toBeTruthy();
    expect(screen.getByText(/INV-VGA-99/)).toBeTruthy();
    expect(screen.getByText('Gudang Gedung B Lt. 1')).toBeTruthy();
  });

  it('prevents duplicate item codes when adding', async () => {
    render(<AdminPeminjamanBarangPage store={store} />);

    const addButton = screen.getByRole('button', { name: /tambah barang/i });
    fireEvent.click(addButton);

    const nameInput = screen.getByLabelText(/nama barang/i);
    fireEvent.change(nameInput, { target: { value: 'Test Item' } });

    const codeInput = screen.getByLabelText(/kode inventaris/i);
    fireEvent.change(codeInput, { target: { value: 'INV-HDMI-01' } }); // existing code

    fireEvent.change(screen.getByLabelText(/total stok/i), {
      target: { value: '2' },
    });

    const saveButton = screen.getByRole('button', {
      name: /simpan barang baru/i,
    });
    fireEvent.click(saveButton);

    // Should show validation error for duplicate code
    expect(screen.getByText(/kode inventaris sudah digunakan/i)).toBeTruthy();
  });

  it('allows editing an existing item', async () => {
    render(<AdminPeminjamanBarangPage store={store} />);

    // Find edit button for the first item (HDMI)
    const editButtons = screen.getAllByRole('button', {
      name: /^ubah /i,
    });
    fireEvent.click(editButtons[0]);

    // Form should show item name
    expect(screen.getByText(/ubah barang:/i)).toBeTruthy();

    const nameInput = screen.getByLabelText(/nama barang/i);
    fireEvent.change(nameInput, { target: { value: 'Kabel HDMI 4K Baru' } });
    fireEvent.change(screen.getByLabelText(/lokasi penyimpanan/i), {
      target: { value: 'Lemari Sapras Gedung E' },
    });

    const saveButton = screen.getByRole('button', {
      name: /simpan perubahan/i,
    });
    fireEvent.click(saveButton);

    expect(screen.getByText('Kabel HDMI 4K Baru')).toBeTruthy();
    expect(screen.getByText('Lemari Sapras Gedung E')).toBeTruthy();
  });

  it('allows deleting an item with confirmation', async () => {
    render(<AdminPeminjamanBarangPage store={store} />);

    const deleteButtons = screen.getAllByRole('button', {
      name: /^hapus /i,
    });
    fireEvent.click(deleteButtons[0]);

    const alertDialog = screen.getByRole('alertdialog');
    expect(
      within(alertDialog).getByRole('heading', {
        name: 'Hapus Barang dari Inventaris?',
      }),
    ).toBeTruthy();

    fireEvent.click(
      within(alertDialog).getByRole('button', { name: 'Ya, Hapus Barang' }),
    );

    expect(screen.queryByRole('alertdialog')).toBeNull();
    // Item should be removed from inventory
    expect(screen.queryByText('Kabel HDMI')).toBeNull();
  });

  it('omits borrowing limit fields in item dialog and syncs newly added item to Organisasi catalog', async () => {
    render(<AdminPeminjamanBarangPage store={store} />);

    fireEvent.click(screen.getByRole('button', { name: /tambah barang/i }));

    await screen.findByLabelText(/nama barang/i);
    expect(screen.queryByLabelText(/PJ Mahasiswa/i)).toBeNull();
    expect(screen.queryByLabelText(/Organisasi \(maks\. unit\)/i)).toBeNull();
    expect(screen.queryByText(/Batas Pinjam Organisasi/i)).toBeNull();

    fireEvent.change(screen.getByLabelText(/nama barang/i), {
      target: { value: 'Sepeda' },
    });
    fireEvent.change(screen.getByLabelText(/kode inventaris/i), {
      target: { value: 'SPD-03' },
    });
    fireEvent.change(screen.getByLabelText(/lokasi penyimpanan/i), {
      target: { value: 'Gudang B' },
    });
    fireEvent.change(screen.getByLabelText(/total stok/i), {
      target: { value: '6' },
    });

    fireEvent.click(
      screen.getByRole('button', { name: /simpan barang baru/i }),
    );

    expect(screen.getByText('Sepeda')).toBeTruthy();

    const orgItems = await fetchItemAvailability({
      booking_date: '2026-12-20',
      start_time: '08:00',
      end_time: '10:00',
    });
    const sepeda = orgItems.find((item) => item.code === 'SPD-03');
    expect(sepeda).toBeTruthy();
    expect(sepeda?.name).toBe('Sepeda');
    expect(sepeda?.total_stock).toBe(6);
    expect(sepeda?.available_quantity).toBe(6);
    expect(sepeda?.max_per_loan).toBeNull();
  });

  it('shows out-of-stock status badge', () => {
    // Create state with one item out of stock
    const itemsWithZeroStock = [
      { ...INITIAL_LOAN_ITEMS[0], availableStock: 0 },
      ...INITIAL_LOAN_ITEMS.slice(1),
    ];

    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ items: itemsWithZeroStock, records: [] }),
    );

    render(<AdminPeminjamanBarangPage store={store} />);

    // Should show "Stok Habis" for the HDMI item
    expect(screen.getByText('Stok Habis')).toBeTruthy();
  });

  it('exports weekly and monthly CSV reports from AdminPeminjamanBarangPage', async () => {
    const today = new Date();
    const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const downloadSpy = vi
      .spyOn(jadwalExporters, 'triggerBlobDownload')
      .mockImplementation(() => {});

    const sampleRecord: ItemLoanRecord = {
      id: 'org-report-1',
      referenceNo: 'PB-ORG-901',
      itemId: INITIAL_LOAN_ITEMS[0].id,
      itemCode: INITIAL_LOAN_ITEMS[0].code,
      itemName: INITIAL_LOAN_ITEMS[0].name,
      quantity: 2,
      borrowerType: 'organisasi_mahasiswa',
      purposeCategory: 'kegiatan',
      borrowerName: 'Raka Pratama',
      borrowerNim: '2301234',
      contactPhone: '081234567890',
      namaOrganisasi: 'HIMARPL',
      namaKegiatan: 'Workshop Desain UI',
      lokasiKegiatan: 'Aula Kampus',
      nomorSurat: '050/SU/HIMARPL/XII/2026',
      dokumenSuratName: 'surat-workshop.pdf',
      tanggalPinjam: todayIso,
      tanggalKembali: todayIso,
      jamMulai: '08:00',
      jamSelesai: '12:00',
      notes: '',
      status: 'disetujui',
      createdAt: `${todayIso}T07:00:00Z`,
    };

    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ items: INITIAL_LOAN_ITEMS, records: [sampleRecord] }),
    );

    render(<AdminPeminjamanBarangPage store={store} />);

    const exportBtn = screen.getByRole('button', {
      name: /Export Report Peminjaman Barang/i,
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
    expect(String(csvContent)).toContain('Workshop Desain UI');
    expect(String(csvContent)).toContain('Raka Pratama');
    expect(String(csvContent)).toContain('2301234');
    expect(String(csvContent)).toContain('081234567890');
    expect(String(fileName)).toMatch(
      /^report-peminjaman-barang-mingguan-.*\.csv$/,
    );

    fireEvent.click(exportBtn);
    const monthlyItem = await screen.findByRole('menuitem', {
      name: /Report Bulanan/i,
    });
    fireEvent.click(monthlyItem);
    expect(downloadSpy).toHaveBeenCalledTimes(2);
    expect(String(downloadSpy.mock.calls[1]![1])).toMatch(
      /^report-peminjaman-barang-bulanan-.*\.csv$/,
    );

    downloadSpy.mockRestore();
  });

  it('restores item available stock according to borrowed quantity after admin marks loan returned', () => {
    const baseItem = {
      ...INITIAL_LOAN_ITEMS[0],
      totalStock: 10,
      availableStock: 7,
    };
    const activeLoan: ItemLoanRecord = {
      id: 'org-stock-restore-1',
      referenceNo: 'PB-ORG-777',
      itemId: baseItem.id,
      itemCode: baseItem.code,
      itemName: baseItem.name,
      quantity: 3,
      borrowerType: 'organisasi_mahasiswa',
      purposeCategory: 'kegiatan',
      borrowerName: 'Dina Larasati',
      borrowerNim: '2309988',
      contactPhone: '081234567890',
      namaOrganisasi: 'HIMARPL',
      namaKegiatan: 'Pelatihan React',
      lokasiKegiatan: 'Lab RPL',
      nomorSurat: '077/SU/HIMARPL/XII/2026',
      dokumenSuratName: 'surat-pelatihan.pdf',
      tanggalPinjam: '2026-12-17',
      tanggalKembali: '2026-12-17',
      jamMulai: '08:00',
      jamSelesai: '12:00',
      notes: '',
      status: 'disetujui',
      createdAt: '2026-12-17T07:00:00Z',
    };

    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        items: [baseItem],
        records: [activeLoan],
      }),
    );

    render(<AdminPeminjamanBarangPage store={store} />);

    const catalogTable = screen.getByRole('table', {
      name: 'Daftar Barang Dapat Dipinjam',
    });
    expect(within(catalogTable).getByText('7 / 10 unit')).toBeTruthy();

    const orgTable = screen.getByRole('table', {
      name: 'Peminjaman dari Organisasi',
    });
    fireEvent.click(
      within(orgTable).getByRole('button', { name: 'Tandai Dikembalikan' }),
    );

    expect(within(catalogTable).getByText('10 / 10 unit')).toBeTruthy();
  });

  it('auto-refreshes item stock when external stock changes occur', () => {
    const baseItem = {
      ...INITIAL_LOAN_ITEMS[0],
      totalStock: 10,
      availableStock: 10,
    };

    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ items: [baseItem], records: [] }),
    );

    render(<AdminPeminjamanBarangPage store={store} />);

    const catalogTable = screen.getByRole('table', {
      name: 'Daftar Barang Dapat Dipinjam',
    });
    expect(within(catalogTable).getByText('10 / 10 unit')).toBeTruthy();

    // Simulate another tab/page updating stock in storage and firing stock-change event
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        items: [{ ...baseItem, availableStock: 6 }],
        records: [],
      }),
    );
    fireEvent(window, new Event('focus'));
    expect(within(catalogTable).getByText('6 / 10 unit')).toBeTruthy();

    // Simulate stock restored and notified via custom event
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        items: [{ ...baseItem, availableStock: 9 }],
        records: [],
      }),
    );
    act(() => {
      notifyItemStockChanged();
    });
    expect(within(catalogTable).getByText('9 / 10 unit')).toBeTruthy();
  });
});
