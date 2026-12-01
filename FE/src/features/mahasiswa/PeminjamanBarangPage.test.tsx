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

      const tahapNav = screen.getByRole('navigation', {
        name: 'Tahap peminjaman',
      });
      expect(within(tahapNav).getByText('Katalog Inventaris')).toBeTruthy();
      expect(within(tahapNav).getByText('Detail Peminjaman')).toBeTruthy();
      expect(within(tahapNav).getByText('Konfirmasi')).toBeTruthy();

      expect(
        screen.getByRole('heading', { name: 'Katalog Inventaris' }),
      ).toBeTruthy();
      expect(screen.queryByText('PEMINJAMAN BARANG')).toBeNull();
      expect(
        screen.queryByRole('list', { name: 'Langkah peminjaman' }),
      ).toBeNull();

      expect(
        screen.getByRole('heading', {
          name: 'Pilih Barang Yang Akan Dipinjam',
        }),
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

      expect(screen.queryByText('0 barang')).toBeNull();
      expect(screen.getByText('0 barang · 0 unit')).toBeTruthy();

      expect(
        screen.getByRole('button', { name: /Pinjam Proyektor Epson EB-X06/i }),
      ).toBeTruthy();
      expect(
        screen.getByRole('button', { name: /Pinjam Kabel HDMI/i }),
      ).toBeTruthy();
      expect(
        screen.getByRole('button', { name: /Pinjam Terminal Listrik/i }),
      ).toBeTruthy();
      expect(screen.getAllByText('Pinjam Barang Tersebut').length).toBe(3);
      expect(screen.getAllByText('Maks. 1 unit').length).toBe(3);

      const lanjutButton = screen.getByRole('button', {
        name: 'Pengajuan Barang',
      }) as HTMLButtonElement;
      expect(lanjutButton.disabled).toBe(true);
    });

    it('adds item to cart via Pinjam button (max 1 unit) and allows deleting in cart', () => {
      renderPage('pj_mahasiswa');

      const cartPanel = screen.getByRole('complementary', {
        name: 'Keranjang peminjaman',
      });
      expect(
        within(cartPanel).getByRole('heading', { name: 'Keranjang' }),
      ).toBeTruthy();
      expect(
        within(cartPanel).getByText(/Belum ada barang di keranjang/i),
      ).toBeTruthy();
      expect(
        within(cartPanel).queryByRole('list', {
          name: 'Daftar barang di keranjang',
        }),
      ).toBeNull();
      expect(within(cartPanel).queryByText('Biaya peminjaman')).toBeNull();

      fireEvent.click(
        screen.getByRole('button', { name: /Pinjam Proyektor Epson EB-X06/i }),
      );

      expect(
        screen.queryByRole('button', { name: 'Sudah di Keranjang' }),
      ).toBeNull();

      const qtyGroup = screen.getByRole('group', {
        name: 'Jumlah Proyektor Epson EB-X06',
      });
      expect(within(qtyGroup).getByText('1')).toBeTruthy();
      expect(
        (
          within(qtyGroup).getByRole('button', {
            name: 'Tambah jumlah Proyektor Epson EB-X06',
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(true);
      expect(
        (
          within(qtyGroup).getByRole('button', {
            name: 'Kurangi jumlah Proyektor Epson EB-X06',
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(false);

      expect(screen.queryByText('1 barang')).toBeNull();
      expect(screen.getByText('1 barang · 1 unit')).toBeTruthy();
      const cartItemList = within(cartPanel).getByRole('list', {
        name: 'Daftar barang di keranjang',
      });
      expect(
        within(cartItemList).getByText('Proyektor Epson EB-X06'),
      ).toBeTruthy();
      expect(within(cartItemList).getByText('1 unit')).toBeTruthy();
      expect(within(cartItemList).queryByRole('group')).toBeNull();
      expect(within(cartPanel).getByText('1 Item')).toBeTruthy();

      const lanjutButton = screen.getByRole('button', {
        name: 'Pengajuan Barang',
      }) as HTMLButtonElement;
      expect(lanjutButton.disabled).toBe(false);

      // Kurangi dari 1 -> 0 langsung dari kontrol - pada kartu barang
      fireEvent.click(
        within(qtyGroup).getByRole('button', {
          name: 'Kurangi jumlah Proyektor Epson EB-X06',
        }),
      );
      expect(
        screen.getByRole('button', { name: /Pinjam Proyektor Epson EB-X06/i }),
      ).toBeTruthy();
      expect(
        within(cartPanel).queryByRole('list', {
          name: 'Daftar barang di keranjang',
        }),
      ).toBeNull();
      expect(lanjutButton.disabled).toBe(true);

      // Tambah lagi lalu hapus dari panel keranjang
      fireEvent.click(
        screen.getByRole('button', { name: /Pinjam Proyektor Epson EB-X06/i }),
      );
      fireEvent.click(
        within(cartPanel).getByRole('button', {
          name: 'Hapus Proyektor Epson EB-X06 dari keranjang',
        }),
      );

      expect(
        screen.getByRole('button', { name: /Pinjam Proyektor Epson EB-X06/i }),
      ).toBeTruthy();
      expect(
        within(cartPanel).queryByRole('list', {
          name: 'Daftar barang di keranjang',
        }),
      ).toBeNull();
      expect(lanjutButton.disabled).toBe(true);
    });

    it('uses real-time today date automatically without borrow-date selector or fee rows', () => {
      renderPage('pj_mahasiswa');

      expect(screen.queryByLabelText('Tanggal pinjam')).toBeNull();
      expect(screen.queryByLabelText('Tanggal kembali')).toBeNull();
      expect(
        screen.queryByLabelText('Batas pengembalian hari yang sama'),
      ).toBeNull();
      expect(
        screen.queryByText(/Batas pengembalian: hari yang sama/i),
      ).toBeNull();
      expect(screen.queryByText('Biaya peminjaman')).toBeNull();

      expect(screen.getByText(/\d+ \/ 5 unit/)).toBeTruthy();
      expect(screen.getByText(/\d+ \/ 8 unit/)).toBeTruthy();
      expect(screen.getByText(/\d+ \/ 6 unit/)).toBeTruthy();
    });

    it('opens the detail step for selected items with real-time today date, validates required fields, submits, and resets quantities to 0', () => {
      renderPage('pj_mahasiswa');

      const todayLabel = new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }).format(new Date());

      const proyektorBeforeText =
        screen.getByText(/\d+ \/ 5 unit/).textContent ?? '';
      const hdmiBeforeText =
        screen.getByText(/\d+ \/ 8 unit/).textContent ?? '';
      const proyektorBefore = Number(
        proyektorBeforeText.match(/(\d+)\s*\/\s*5/)?.[1] ?? '0',
      );
      const hdmiBefore = Number(
        hdmiBeforeText.match(/(\d+)\s*\/\s*8/)?.[1] ?? '0',
      );

      const proyektorButton = screen.getByRole('button', {
        name: /Pinjam Proyektor Epson EB-X06/i,
      });
      expect(proyektorButton.className).toContain('ds-btn--pill');
      fireEvent.click(proyektorButton);
      fireEvent.click(
        screen.getByRole('button', { name: /Pinjam Kabel HDMI/i }),
      );

      const submitBasketButton = screen.getByRole('button', {
        name: 'Pengajuan Barang',
      });
      expect(submitBasketButton.className).toContain('ds-btn--pill');
      fireEvent.click(submitBasketButton);

      expect(screen.queryByRole('dialog')).toBeNull();
      expect(
        screen.queryByRole('heading', { name: 'Katalog Inventaris' }),
      ).toBeNull();
      expect(
        screen.getByRole('heading', { name: 'Detail Peminjaman' }),
      ).toBeTruthy();
      expect(
        screen.queryByRole('button', { name: /Kembali ke Katalog/i }),
      ).toBeNull();
      expect(screen.queryByRole('button', { name: 'Kembali' })).toBeNull();

      // Bisa kembali ke Tahap 1 melalui breadcrumb lalu kembali ke Tahap 2
      const tahapNav = screen.getByRole('navigation', {
        name: 'Tahap peminjaman',
      });
      fireEvent.click(
        within(tahapNav).getByRole('button', { name: 'Katalog Inventaris' }),
      );
      expect(
        screen.getByRole('heading', { name: 'Katalog Inventaris' }),
      ).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Pengajuan Barang' }));
      expect(
        screen.getByRole('heading', { name: 'Detail Peminjaman' }),
      ).toBeTruthy();

      const summaryAside = screen.getByRole('complementary', {
        name: 'Ringkasan pengajuan',
      });
      expect(
        within(summaryAside).getByText(`2 barang · 2 unit · ${todayLabel}`),
      ).toBeTruthy();
      expect(screen.queryByText(/Hari yang sama/i)).toBeNull();

      const sendRequestButton = screen.getByRole('button', {
        name: 'Kirim Permintaan',
      });
      expect(sendRequestButton.className).toContain('ds-btn--pill');
      fireEvent.click(sendRequestButton);

      expect(screen.queryByRole('dialog')).toBeNull();
      expect(screen.getByText('Kelas wajib diisi.')).toBeTruthy();
      expect(screen.getByText('Ruangan kuliah wajib diisi.')).toBeTruthy();

      const namaInput = screen.getByLabelText(
        'Nama Lengkap',
      ) as HTMLInputElement;
      const nimInput = screen.getByLabelText('NIM') as HTMLInputElement;
      const prodiInput = screen.getByLabelText(
        'Program Studi',
      ) as HTMLInputElement;
      expect(namaInput.value).toBe('Alya Rahmadani');
      expect(namaInput.readOnly).toBe(true);
      expect(nimInput.value).toBe('2201024');
      expect(nimInput.readOnly).toBe(true);
      expect(prodiInput.value).toBe('RPL');
      expect(prodiInput.readOnly).toBe(true);

      fireEvent.change(screen.getByLabelText('Kelas / Angkatan *'), {
        target: { value: '4B' },
      });
      fireEvent.change(screen.getByLabelText('Ruangan Kuliah *'), {
        target: { value: 'Lab Multimedia (R.12)' },
      });

      // Custom TimePicker menggantikan input time bawaan browser
      const jamSelesaiTrigger = screen.getByLabelText('Jam Selesai *');
      expect(jamSelesaiTrigger.tagName).toBe('BUTTON');
      fireEvent.click(jamSelesaiTrigger);
      const timeDialog = screen.getByRole('dialog', { name: 'Pilih waktu' });
      fireEvent.click(within(timeDialog).getByRole('button', { name: '11' }));
      fireEvent.click(within(timeDialog).getByRole('button', { name: '30' }));
      fireEvent.click(jamSelesaiTrigger);
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(jamSelesaiTrigger.textContent).toContain('11:30');

      // Field catatan tetap berukuran tetap dan maksimal 500 karakter
      const notesField = screen.getByLabelText(
        'Catatan Tambahan (Opsional)',
      ) as HTMLTextAreaElement;
      expect(notesField.maxLength).toBe(500);
      expect(screen.getByText('0 / 500 karakter')).toBeTruthy();
      fireEvent.change(notesField, {
        target: { value: 'a'.repeat(550) },
      });
      expect(notesField.value).toHaveLength(500);
      expect(screen.getByText('500 / 500 karakter')).toBeTruthy();

      fireEvent.click(screen.getByRole('button', { name: 'Kirim Permintaan' }));

      // Saat pop-up konfirmasi terbuka, background tetap di Tahap 2 dan breadcrumb aktif di Tahap 3
      expect(
        screen.getByRole('heading', { name: 'Detail Peminjaman' }),
      ).toBeTruthy();
      expect(
        screen.queryByRole('heading', { name: 'Katalog Inventaris' }),
      ).toBeNull();
      expect(
        within(tahapNav).getByText('Konfirmasi').getAttribute('aria-current'),
      ).toBe('step');
      expect(
        within(tahapNav)
          .getByText('Detail Peminjaman')
          .getAttribute('aria-current'),
      ).toBeNull();

      const successDialog = screen.getByRole('dialog');
      expect(
        within(successDialog).getByRole('heading', {
          name: 'Pengajuan Peminjaman Berhasil',
        }),
      ).toBeTruthy();
      expect(
        within(successDialog).getByText(
          /2 pengajuan peminjaman \(2 unit\) berhasil dikirim/i,
        ),
      ).toBeTruthy();
      expect(
        within(successDialog).getByText('Proyektor Epson EB-X06 · 1 unit'),
      ).toBeTruthy();
      expect(
        within(successDialog).getByText('Kabel HDMI · 1 unit'),
      ).toBeTruthy();
      expect(within(successDialog).queryByText(/Hari yang sama/i)).toBeNull();

      const doneButton = within(successDialog).getByRole('button', {
        name: 'Selesai',
      });
      expect(doneButton.className).toContain('ds-btn--pill');
      fireEvent.click(doneButton);
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(
        screen.queryByRole('heading', { name: 'Detail Peminjaman' }),
      ).toBeNull();
      expect(
        screen.getByRole('heading', { name: 'Katalog Inventaris' }),
      ).toBeTruthy();
      expect(screen.getByText('0 barang · 0 unit')).toBeTruthy();
      expect(screen.getByText(`${proyektorBefore - 1} / 5 unit`)).toBeTruthy();
      expect(screen.getByText(`${hdmiBefore - 1} / 8 unit`)).toBeTruthy();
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
