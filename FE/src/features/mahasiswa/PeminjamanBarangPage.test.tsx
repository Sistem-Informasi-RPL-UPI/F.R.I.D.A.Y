import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import type { BorrowerType } from './data/peminjamanBarang';
import { PeminjamanBarangPage } from './pages/PeminjamanBarangPage';

function renderPage(verifiedRole?: BorrowerType) {
  return render(
    <MemoryRouter>
      <PeminjamanBarangPage verifiedRole={verifiedRole} />
    </MemoryRouter>,
  );
}

describe('PeminjamanBarangPage', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  describe('PJ Mahasiswa keranjang peminjaman', () => {
    it('renders the basket layout with three selected items and the three-step progress', () => {
      renderPage('pj_mahasiswa');

      expect(
        screen.getByRole('heading', { name: 'Keranjang peminjaman' }),
      ).toBeTruthy();
      expect(
        screen.getByRole('list', { name: 'Langkah peminjaman' }),
      ).toBeTruthy();
      expect(screen.getByText('Pilih barang')).toBeTruthy();
      expect(screen.getByText('Detail peminjaman')).toBeTruthy();
      expect(screen.getByText('Konfirmasi')).toBeTruthy();

      expect(
        screen.getByRole('heading', { name: 'Barang pilihan' }),
      ).toBeTruthy();
      expect(
        screen.getByRole('heading', { name: 'Proyektor Epson EB-X06' }),
      ).toBeTruthy();
      expect(
        screen.getByRole('heading', { name: 'Kamera Canon EOS M50' }),
      ).toBeTruthy();
      expect(
        screen.getByRole('heading', { name: 'Tripod Aluminium 1,7 m' }),
      ).toBeTruthy();
      expect(screen.getByText('3 barang')).toBeTruthy();
      expect(screen.getByText('3 barang · 3 unit')).toBeTruthy();

      expect(
        screen.getByRole('complementary', { name: 'Ringkasan peminjaman' }),
      ).toBeTruthy();
      expect(
        screen.getByRole('button', { name: 'Lanjut ke detail peminjaman' }),
      ).toBeTruthy();

      expect(
        screen.queryByRole('heading', {
          name: 'Pilih Barang yang Akan Dipinjam',
        }),
      ).toBeNull();
    });

    it('updates quantities, totals, and removes items from the basket', () => {
      renderPage('pj_mahasiswa');

      const proyektorGroup = screen.getByRole('group', {
        name: 'Jumlah Proyektor Epson EB-X06',
      });
      fireEvent.click(
        within(proyektorGroup).getByRole('button', {
          name: 'Tambah jumlah Proyektor Epson EB-X06',
        }),
      );

      expect(within(proyektorGroup).getByText('2')).toBeTruthy();
      expect(screen.getByText('3 barang · 4 unit')).toBeTruthy();

      fireEvent.click(screen.getAllByRole('button', { name: 'Hapus' })[0]);

      expect(
        screen.queryByRole('heading', { name: 'Proyektor Epson EB-X06' }),
      ).toBeNull();
      expect(screen.getByText('2 barang')).toBeTruthy();
      expect(screen.getByText('2 barang · 2 unit')).toBeTruthy();
    });

    it('recalculates the loan duration when the return date changes', () => {
      renderPage('pj_mahasiswa');

      expect(screen.getByText('Durasi pinjam 2 hari')).toBeTruthy();

      fireEvent.change(screen.getByLabelText('Tanggal kembali'), {
        target: { value: '2026-12-06' },
      });

      expect(screen.getByText('Durasi pinjam 4 hari')).toBeTruthy();
    });

    it('opens the detail step, validates required fields, and submits all basket items', () => {
      renderPage('pj_mahasiswa');

      fireEvent.click(
        screen.getByRole('button', { name: 'Lanjut ke detail peminjaman' }),
      );

      const dialog = screen.getByRole('dialog');
      expect(
        within(dialog).getByRole('heading', { name: 'Detail peminjaman' }),
      ).toBeTruthy();
      expect(
        within(dialog).getByText(/3 barang · 3 unit · 02 Des 2026/),
      ).toBeTruthy();

      fireEvent.click(
        within(dialog).getByRole('button', { name: 'Kirim permintaan' }),
      );

      expect(screen.getByRole('dialog')).toBeTruthy();
      expect(within(dialog).getByText('Kelas wajib diisi.')).toBeTruthy();
      expect(
        within(dialog).getByText('Ruangan kuliah wajib diisi.'),
      ).toBeTruthy();

      fireEvent.change(within(dialog).getByLabelText('Kelas / Angkatan *'), {
        target: { value: '4B' },
      });
      fireEvent.change(within(dialog).getByLabelText('Ruangan Kuliah *'), {
        target: { value: 'Lab Multimedia (R.12)' },
      });

      fireEvent.click(
        within(dialog).getByRole('button', { name: 'Kirim permintaan' }),
      );

      expect(screen.queryByRole('dialog')).toBeNull();
      expect(
        screen.getByText(/3 pengajuan peminjaman \(3 unit\) berhasil dikirim/i),
      ).toBeTruthy();
      expect(
        screen.getByRole('heading', { name: 'Keranjang masih kosong' }),
      ).toBeTruthy();
    });
  });

  describe('Organisasi Mahasiswa catalog flow', () => {
    it('shows the full catalog for verified Organisasi Mahasiswa', () => {
      renderPage('organisasi_mahasiswa');

      expect(screen.getByRole('heading', { name: 'Kabel HDMI' })).toBeTruthy();
      expect(
        screen.getByRole('heading', { name: 'Proyektor Epson EB-X06' }),
      ).toBeTruthy();
      expect(
        screen.getByRole('heading', { name: 'Kamera Canon EOS M50' }),
      ).toBeTruthy();
      expect(
        screen.getByRole('heading', { name: 'Tripod Aluminium 1,7 m' }),
      ).toBeTruthy();
      expect(screen.getByRole('heading', { name: 'Speaker' })).toBeTruthy();
      expect(
        screen.queryByRole('group', { name: /Filter Kategori Barang/i }),
      ).toBeNull();
    });

    it('allows Organisasi Mahasiswa to borrow Proyektor in Kebutuhan Kegiatan mode', () => {
      renderPage('organisasi_mahasiswa');

      fireEvent.click(
        screen.getByRole('button', { name: /Pinjam Proyektor/i }),
      );
      const dialog = screen.getByRole('dialog');

      expect(
        within(dialog).getByRole('heading', {
          name: /Formulir Peminjaman — Proyektor Epson EB-X06/i,
        }),
      ).toBeTruthy();
      expect(
        within(dialog).getByText(/Organisasi Mahasiswa • Kebutuhan Kegiatan/i),
      ).toBeTruthy();
      expect(
        (within(dialog).getByLabelText(/Nama Organisasi/i) as HTMLInputElement)
          .value,
      ).toBe('HIMARPL');
      expect(within(dialog).getByLabelText(/Nama Kegiatan/i)).toBeTruthy();
      expect(within(dialog).getByLabelText(/Lokasi Kegiatan/i)).toBeTruthy();
      expect(
        within(dialog).getByLabelText(/Nomor Surat \/ Proposal Kegiatan/i),
      ).toBeTruthy();
      expect(within(dialog).queryByLabelText(/Mata Kuliah/i)).toBeNull();

      const itemSelect = within(dialog).getByLabelText(
        /Barang yang Dipinjam/i,
      ) as HTMLSelectElement;
      expect(itemSelect.options.length).toBe(5);
    });

    it('submits an Organisasi Mahasiswa loan for Proyektor and decrements stock', () => {
      renderPage('organisasi_mahasiswa');

      fireEvent.click(
        screen.getByRole('button', { name: /Pinjam Proyektor/i }),
      );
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
          /Proyektor Epson EB-X06 \(Organisasi Mahasiswa — Kebutuhan Kegiatan\) berhasil dikirim/i,
        ),
      ).toBeTruthy();
      expect(screen.getByText('2 / 5 unit')).toBeTruthy();

      const table = screen.getByRole('table');
      expect(within(table).getByText(/BEM UPI Cibiru/i)).toBeTruthy();
    });

    it('cancels a pending Organisasi Mahasiswa loan and restores Speaker stock', () => {
      renderPage('organisasi_mahasiswa');

      expect(screen.getByText('2 / 4 unit')).toBeTruthy();

      const cancelButtons = screen.getAllByRole('button', {
        name: 'Batalkan',
      });
      fireEvent.click(cancelButtons[0]);

      expect(screen.getByText('3 / 4 unit')).toBeTruthy();
      expect(screen.getByText('Dibatalkan')).toBeTruthy();
    });
  });
});
