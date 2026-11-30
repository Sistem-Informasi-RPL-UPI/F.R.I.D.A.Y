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
    it('renders Proyektor, Kabel HDMI, and Terminal Listrik with default quantity 0 and max 1 unit', () => {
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
      expect(screen.getByRole('heading', { name: 'Kabel HDMI' })).toBeTruthy();
      expect(
        screen.getByRole('heading', { name: 'Terminal Listrik' }),
      ).toBeTruthy();
      expect(
        screen.queryByRole('heading', { name: 'Kamera Canon EOS M50' }),
      ).toBeNull();
      expect(
        screen.queryByRole('heading', { name: 'Tripod Aluminium 1,7 m' }),
      ).toBeNull();
      expect(screen.queryByRole('heading', { name: 'Speaker' })).toBeNull();

      expect(screen.getByText('0 barang')).toBeTruthy();
      expect(screen.getByText('0 barang · 0 unit')).toBeTruthy();

      const proyektorGroup = screen.getByRole('group', {
        name: 'Jumlah Proyektor Epson EB-X06',
      });
      expect(within(proyektorGroup).getByText('0')).toBeTruthy();
      expect(
        (
          within(proyektorGroup).getByRole('button', {
            name: 'Kurangi jumlah Proyektor Epson EB-X06',
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(true);

      const lanjutButton = screen.getByRole('button', {
        name: 'Lanjut ke detail peminjaman',
      }) as HTMLButtonElement;
      expect(lanjutButton.disabled).toBe(true);

      expect(
        screen.queryByRole('heading', {
          name: 'Pilih Barang yang Akan Dipinjam',
        }),
      ).toBeNull();
    });

    it('enforces max 1 unit per item and allows returning back to 0 or removing items', () => {
      renderPage('pj_mahasiswa');

      const proyektorGroup = screen.getByRole('group', {
        name: 'Jumlah Proyektor Epson EB-X06',
      });
      const addProyektorBtn = within(proyektorGroup).getByRole('button', {
        name: 'Tambah jumlah Proyektor Epson EB-X06',
      }) as HTMLButtonElement;
      const subtractProyektorBtn = within(proyektorGroup).getByRole('button', {
        name: 'Kurangi jumlah Proyektor Epson EB-X06',
      }) as HTMLButtonElement;

      fireEvent.click(addProyektorBtn);

      expect(within(proyektorGroup).getByText('1')).toBeTruthy();
      expect(addProyektorBtn.disabled).toBe(true);
      expect(subtractProyektorBtn.disabled).toBe(false);
      expect(screen.getByText('1 barang')).toBeTruthy();
      expect(screen.getByText('1 barang · 1 unit')).toBeTruthy();

      const lanjutButton = screen.getByRole('button', {
        name: 'Lanjut ke detail peminjaman',
      }) as HTMLButtonElement;
      expect(lanjutButton.disabled).toBe(false);

      fireEvent.click(subtractProyektorBtn);
      expect(within(proyektorGroup).getByText('0')).toBeTruthy();
      expect(lanjutButton.disabled).toBe(true);

      fireEvent.click(screen.getAllByRole('button', { name: 'Hapus' })[0]);

      expect(
        screen.queryByRole('heading', { name: 'Proyektor Epson EB-X06' }),
      ).toBeNull();
    });

    it('enforces same-day return and updates item availability based on the selected borrow date', () => {
      renderPage('pj_mahasiswa');

      expect(screen.queryByLabelText('Tanggal kembali')).toBeNull();
      expect(
        screen.getByText(/Batas pengembalian: hari yang sama \(02 Des 2026\)/i),
      ).toBeTruthy();

      expect(screen.getByText('Tersedia · 3/5 unit')).toBeTruthy();
      expect(screen.getByText('Tersedia · 6/8 unit')).toBeTruthy();
      expect(screen.getByText('Tersedia · 5/6 unit')).toBeTruthy();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Tambah jumlah Proyektor Epson EB-X06',
        }),
      );
      expect(screen.getByText('1 barang · 1 unit')).toBeTruthy();

      // Pindah ke 03 Des 2026 di mana 5 Proyektor sudah dipesan penuh
      fireEvent.change(screen.getByLabelText('Tanggal pinjam'), {
        target: { value: '2026-12-03' },
      });

      expect(
        screen.getByText(/Batas pengembalian: hari yang sama \(03 Des 2026\)/i),
      ).toBeTruthy();
      expect(
        screen.getByText('Habis pada tanggal ini · 0/5 unit'),
      ).toBeTruthy();
      expect(screen.getByText('Tersedia · 8/8 unit')).toBeTruthy();
      expect(screen.getByText('Tersedia · 6/6 unit')).toBeTruthy();
      expect(screen.getByText('0 barang · 0 unit')).toBeTruthy();
      expect(
        (
          screen.getByRole('button', {
            name: 'Tambah jumlah Proyektor Epson EB-X06',
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(true);

      // Pindah ke tanggal kosong 05 Des 2026 -> seluruh stok penuh kembali
      fireEvent.change(screen.getByLabelText('Tanggal pinjam'), {
        target: { value: '2026-12-05' },
      });

      expect(screen.getByText('Tersedia · 5/5 unit')).toBeTruthy();
      expect(screen.getByText('Tersedia · 8/8 unit')).toBeTruthy();
      expect(screen.getByText('Tersedia · 6/6 unit')).toBeTruthy();
    });

    it('opens the detail step for selected items, validates required fields, submits, and resets quantities to 0', () => {
      renderPage('pj_mahasiswa');

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Tambah jumlah Proyektor Epson EB-X06',
        }),
      );
      fireEvent.click(
        screen.getByRole('button', {
          name: 'Tambah jumlah Kabel HDMI',
        }),
      );

      fireEvent.click(
        screen.getByRole('button', { name: 'Lanjut ke detail peminjaman' }),
      );

      const dialog = screen.getByRole('dialog');
      expect(
        within(dialog).getByRole('heading', { name: 'Detail peminjaman' }),
      ).toBeTruthy();
      expect(
        within(dialog).getByText(/2 barang · 2 unit · 02 Des 2026/),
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
        screen.getByText(/2 pengajuan peminjaman \(2 unit\) berhasil dikirim/i),
      ).toBeTruthy();
      expect(screen.getByText('0 barang · 0 unit')).toBeTruthy();
      expect(screen.getByText('Tersedia · 2/5 unit')).toBeTruthy();
      expect(screen.getByText('Tersedia · 5/8 unit')).toBeTruthy();

      fireEvent.change(screen.getByLabelText('Tanggal pinjam'), {
        target: { value: '2026-12-05' },
      });
      expect(screen.getByText('Tersedia · 5/5 unit')).toBeTruthy();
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
        screen.getByRole('heading', { name: 'Terminal Listrik' }),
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
      expect(itemSelect.options.length).toBe(6);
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
