import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { PeminjamanBarangPage } from './pages/PeminjamanBarangPage';

function renderPage() {
  return render(
    <MemoryRouter>
      <PeminjamanBarangPage />
    </MemoryRouter>,
  );
}

describe('PeminjamanBarangPage', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders 2 catalog sections (Kuliah: HDMI & Proyektor, Kegiatan: Speaker) with no role selector or open modal', () => {
    renderPage();

    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();

    const kuliahHeading = screen.getByRole('heading', {
      name: 'Barang Kebutuhan Kuliah',
    });
    const kegiatanHeading = screen.getByRole('heading', {
      name: 'Barang Kebutuhan Kegiatan',
    });

    expect(kuliahHeading).toBeTruthy();
    expect(kegiatanHeading).toBeTruthy();

    const kuliahSection = kuliahHeading.closest('.mhs-loan-catalog-group');
    const kegiatanSection = kegiatanHeading.closest('.mhs-loan-catalog-group');

    expect(kuliahSection).toBeTruthy();
    expect(kegiatanSection).toBeTruthy();

    if (kuliahSection instanceof HTMLElement) {
      expect(
        within(kuliahSection).getByRole('heading', { name: 'Kabel HDMI' }),
      ).toBeTruthy();
      expect(
        within(kuliahSection).getByRole('heading', { name: 'Proyektor' }),
      ).toBeTruthy();
      expect(
        within(kuliahSection).queryByRole('heading', { name: 'Speaker' }),
      ).toBeNull();
    }

    if (kegiatanSection instanceof HTMLElement) {
      expect(
        within(kegiatanSection).getByRole('heading', { name: 'Speaker' }),
      ).toBeTruthy();
      expect(
        within(kegiatanSection).queryByRole('heading', { name: 'Kabel HDMI' }),
      ).toBeNull();
      expect(
        within(kegiatanSection).queryByRole('heading', { name: 'Proyektor' }),
      ).toBeNull();
    }
  });

  it('filters catalog sections between Kebutuhan Kuliah, Kebutuhan Kegiatan, and Semua', () => {
    renderPage();

    const filterGroup = screen.getByRole('group', {
      name: /Filter Kategori Barang/i,
    });

    fireEvent.click(
      within(filterGroup).getByRole('button', {
        name: /Kebutuhan Kuliah \(2\)/i,
      }),
    );

    expect(
      screen.getByRole('heading', { name: 'Barang Kebutuhan Kuliah' }),
    ).toBeTruthy();
    expect(
      screen.queryByRole('heading', { name: 'Barang Kebutuhan Kegiatan' }),
    ).toBeNull();

    fireEvent.click(
      within(filterGroup).getByRole('button', {
        name: /Kebutuhan Kegiatan \(1\)/i,
      }),
    );

    expect(
      screen.queryByRole('heading', { name: 'Barang Kebutuhan Kuliah' }),
    ).toBeNull();
    expect(
      screen.getByRole('heading', { name: 'Barang Kebutuhan Kegiatan' }),
    ).toBeTruthy();

    fireEvent.click(
      within(filterGroup).getByRole('button', { name: /Semua \(3\)/i }),
    );

    expect(
      screen.getByRole('heading', { name: 'Barang Kebutuhan Kuliah' }),
    ).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: 'Barang Kebutuhan Kegiatan' }),
    ).toBeTruthy();
  });

  it('opens Kuliah modal for Kabel HDMI and closes via button or Escape', () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /Pinjam Kabel HDMI/i }));

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeTruthy();
    expect(
      within(dialog).getByRole('heading', {
        name: /Formulir Peminjaman — Kabel HDMI/i,
      }),
    ).toBeTruthy();
    expect(
      within(dialog).getByText(/PJ Mahasiswa • Kebutuhan Kuliah/i),
    ).toBeTruthy();
    expect(within(dialog).getByLabelText(/Mata Kuliah/i)).toBeTruthy();
    expect(within(dialog).queryByLabelText(/Nama Organisasi/i)).toBeNull();

    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Tutup formulir' }),
    );
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Pinjam Proyektor/i }));
    expect(screen.getByRole('dialog')).toBeTruthy();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens Kegiatan modal when clicking Speaker', () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /Pinjam Speaker/i }));

    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog).getByRole('heading', {
        name: /Formulir Peminjaman — Speaker/i,
      }),
    ).toBeTruthy();
    expect(
      within(dialog).getByText(/Organisasi Mahasiswa • Kebutuhan Kegiatan/i),
    ).toBeTruthy();
    expect(within(dialog).getByLabelText(/Nama Organisasi/i)).toBeTruthy();
    expect(within(dialog).getByLabelText(/Nama Kegiatan/i)).toBeTruthy();
    expect(within(dialog).getByLabelText(/Lokasi Kegiatan/i)).toBeTruthy();
    expect(
      within(dialog).getByLabelText(/Nomor Surat \/ Proposal Kegiatan/i),
    ).toBeTruthy();
    expect(within(dialog).queryByLabelText(/Mata Kuliah/i)).toBeNull();
  });

  it('keeps the modal open and shows validation alerts on incomplete submit', () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /Pinjam Kabel HDMI/i }));
    const dialog = screen.getByRole('dialog');

    fireEvent.click(
      within(dialog).getByRole('button', { name: /Ajukan Peminjaman/i }),
    );

    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(within(dialog).getAllByRole('alert').length).toBeGreaterThan(0);
    expect(
      within(dialog).getByText(/Nomor HP \/ WhatsApp wajib diisi/i),
    ).toBeTruthy();
    expect(
      within(dialog).getByText(/Nama mata kuliah wajib diisi/i),
    ).toBeTruthy();
  });

  it('submits a Kabel HDMI (Kebutuhan Kuliah) loan, closes modal, and decrements stock', () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /Pinjam Kabel HDMI/i }));
    const dialog = screen.getByRole('dialog');

    fireEvent.change(within(dialog).getByLabelText(/No\. HP \/ WhatsApp/i), {
      target: { value: '081234567899' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Kelas \/ Angkatan/i), {
      target: { value: '4B' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Mata Kuliah/i), {
      target: { value: 'Pemrograman Web Lanjut' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Dosen Pengampu/i), {
      target: { value: 'Ibu Sari Dewi' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Ruangan Kuliah/i), {
      target: { value: 'R.205' },
    });

    fireEvent.click(
      within(dialog).getByRole('button', { name: /Ajukan Peminjaman/i }),
    );

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(
      screen.getByText(
        /Pengajuan RPL\/PJM\/2025\/0103 untuk 1 unit Kabel HDMI \(PJ Mahasiswa — Kebutuhan Kuliah\) berhasil dikirim/i,
      ),
    ).toBeTruthy();

    const table = screen.getByRole('table');
    expect(within(table).getByText(/Pemrograman Web Lanjut/i)).toBeTruthy();
    expect(within(table).getByText('RPL/PJM/2025/0103')).toBeTruthy();
    expect(screen.getByText('5 / 8 unit')).toBeTruthy();
  });

  it('submits a Speaker (Kebutuhan Kegiatan) loan, decrements stock, and filters table rows', () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /Pinjam Speaker/i }));
    const dialog = screen.getByRole('dialog');

    fireEvent.change(within(dialog).getByLabelText(/No\. HP \/ WhatsApp/i), {
      target: { value: '081999888777' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Nama Organisasi/i), {
      target: { value: 'BEM UPI Cibiru' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Nama Kegiatan/i), {
      target: { value: 'Masa Orientasi Mahasiswa Baru' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Lokasi Kegiatan/i), {
      target: { value: 'Lapangan Utama' },
    });
    fireEvent.change(
      within(dialog).getByLabelText(/Nomor Surat \/ Proposal Kegiatan/i),
      {
        target: { value: '088/BEM/VI/2025' },
      },
    );

    fireEvent.click(
      within(dialog).getByRole('button', { name: /Ajukan Peminjaman/i }),
    );

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(
      screen.getByText(
        /Organisasi Mahasiswa — Kebutuhan Kegiatan\) berhasil dikirim/i,
      ),
    ).toBeTruthy();
    expect(screen.getByText('1 / 4 unit')).toBeTruthy();

    const table = screen.getByRole('table');
    expect(within(table).getByText(/BEM UPI Cibiru/i)).toBeTruthy();

    const tableFilters = screen.getByRole('group', {
      name: /Filter Keperluan Peminjaman/i,
    });
    fireEvent.click(
      within(tableFilters).getByRole('button', {
        name: /Kebutuhan Kuliah \(1\)/i,
      }),
    );
    expect(within(table).queryByText(/BEM UPI Cibiru/i)).toBeNull();
    expect(
      within(table).getByText(/Rekayasa Kebutuhan Perangkat Lunak/i),
    ).toBeTruthy();

    fireEvent.click(
      within(tableFilters).getByRole('button', {
        name: /Kebutuhan Kegiatan \(2\)/i,
      }),
    );
    expect(within(table).getByText(/BEM UPI Cibiru/i)).toBeTruthy();
  });

  it('cancels a pending loan and restores item stock', () => {
    renderPage();

    expect(screen.getByText('2 / 4 unit')).toBeTruthy();

    const cancelButtons = screen.getAllByRole('button', { name: 'Batalkan' });
    fireEvent.click(cancelButtons[0]);

    expect(screen.getByText('3 / 4 unit')).toBeTruthy();
    expect(screen.getByText('Dibatalkan')).toBeTruthy();
  });
});
