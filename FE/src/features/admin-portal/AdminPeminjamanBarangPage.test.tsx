import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  INITIAL_LOAN_ITEMS,
  STORAGE_KEY,
  type ItemLoanRecord,
} from '../mahasiswa/data/peminjamanBarang';
import { AdminPeminjamanBarangPage } from './pages/AdminPeminjamanBarangPage';

describe('AdminPeminjamanBarangPage', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('shows Dokumen Surat column only in the Organisasi table and opens full detail via Lihat Selengkapnya', () => {
    render(<AdminPeminjamanBarangPage />);

    const pjTable = screen.getByRole('table', {
      name: 'Peminjaman dari PJ Mahasiswa',
    });
    const orgTable = screen.getByRole('table', {
      name: 'Peminjaman dari Organisasi',
    });

    expect(within(pjTable).queryByText('Dokumen Surat')).toBeNull();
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

  it('displays PJ Mahasiswa academic metadata inside Lihat Selengkapnya modal', () => {
    render(<AdminPeminjamanBarangPage />);

    const pjTable = screen.getByRole('table', {
      name: 'Peminjaman dari PJ Mahasiswa',
    });
    const detailButtons = within(pjTable).getAllByRole('button', {
      name: 'Lihat Selengkapnya',
    });
    fireEvent.click(detailButtons[0]);

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Program Studi')).toBeTruthy();
    expect(within(dialog).getByText('Kelas / Angkatan')).toBeTruthy();
    expect(within(dialog).getByText('Ruangan Kuliah')).toBeTruthy();
    expect(within(dialog).queryByText('Dokumen Surat Peminjaman')).toBeNull();
  });

  it('caps each card table to 5 items per page with independent pagination', () => {
    const pjSeedRecords: ItemLoanRecord[] = Array.from(
      { length: 7 },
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

    render(<AdminPeminjamanBarangPage />);

    const pjTable = screen.getByRole('table', {
      name: 'Peminjaman dari PJ Mahasiswa',
    });
    const orgTable = screen.getByRole('table', {
      name: 'Peminjaman dari Organisasi',
    });

    expect(
      within(pjTable.querySelector('tbody') as HTMLElement).getAllByRole('row'),
    ).toHaveLength(5);
    expect(
      within(orgTable.querySelector('tbody') as HTMLElement).getAllByRole(
        'row',
      ),
    ).toHaveLength(5);
    expect(screen.getByText('Menampilkan 1–5 dari 7 pengajuan')).toBeTruthy();
    expect(screen.getByText('Menampilkan 1–5 dari 6 pengajuan')).toBeTruthy();

    const pjNav = screen.getByRole('navigation', {
      name: 'Navigasi halaman Peminjaman dari PJ Mahasiswa',
    });
    fireEvent.click(within(pjNav).getByRole('button', { name: 'Halaman 2' }));

    expect(
      within(pjTable.querySelector('tbody') as HTMLElement).getAllByRole('row'),
    ).toHaveLength(2);
    expect(within(pjTable).getByText('Mahasiswa PJ 6')).toBeTruthy();
    expect(within(pjTable).getByText('Mahasiswa PJ 7')).toBeTruthy();
    expect(screen.getByText('Menampilkan 6–7 dari 7 pengajuan')).toBeTruthy();
    expect(
      within(orgTable.querySelector('tbody') as HTMLElement).getAllByRole(
        'row',
      ),
    ).toHaveLength(5);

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
      { target: { value: 'Mahasiswa PJ 1' } },
    );
    expect(screen.getByText('Menampilkan 1–1 dari 1 pengajuan')).toBeTruthy();
    expect(within(pjTable).getByText('Mahasiswa PJ 1')).toBeTruthy();
  });
});
