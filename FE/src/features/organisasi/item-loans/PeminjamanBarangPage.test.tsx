import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import type { BorrowerType } from '@/shared/item-loans/demoData';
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
        screen.getByRole('heading', {
          name: 'Detail Peminjaman',
          hidden: true,
        }),
      ).toBeTruthy();
      expect(
        screen.queryByRole('heading', {
          name: 'Katalog Inventaris',
          hidden: true,
        }),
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
    it('shows all 6 catalog items without per-loan limit and allows borrowing up to full available stock', () => {
      renderPage('organisasi_mahasiswa');

      expect(
        screen.getByRole('heading', { name: 'Katalog Inventaris' }),
      ).toBeTruthy();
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
      expect(screen.queryByText(/Batas PJ Mahasiswa/i)).toBeNull();
      expect(screen.queryByText(/Maks\./i)).toBeNull();

      const speakerStockText =
        screen.getByText(/\d+ \/ 4 unit/).textContent ?? '';
      const speakerAvailable = Number(
        speakerStockText.match(/(\d+)\s*\/\s*4/)?.[1] ?? '0',
      );
      expect(speakerAvailable).toBeGreaterThan(2);

      fireEvent.click(screen.getByRole('button', { name: /Pinjam Speaker/i }));

      const plusSpeakerBtn = screen.getByRole('button', {
        name: 'Tambah jumlah Speaker',
      }) as HTMLButtonElement;
      const qtyGroup = screen.getByRole('group', { name: 'Jumlah Speaker' });

      for (let count = 1; count < speakerAvailable; count += 1) {
        expect(plusSpeakerBtn.disabled).toBe(false);
        fireEvent.click(plusSpeakerBtn);
      }

      expect(within(qtyGroup).getByText(String(speakerAvailable))).toBeTruthy();
      expect(plusSpeakerBtn.disabled).toBe(true);
      expect(
        screen.getByText(`1 barang · ${speakerAvailable} unit`),
      ).toBeTruthy();
    });

    it('completes the 3-stage basket flow for Organisasi Mahasiswa with auto-filled account data and decrements stock', () => {
      renderPage('organisasi_mahasiswa');

      const speakerStockText =
        screen.getByText(/\d+ \/ 4 unit/).textContent ?? '';
      const speakerBefore = Number(
        speakerStockText.match(/(\d+)\s*\/\s*4/)?.[1] ?? '0',
      );

      fireEvent.click(screen.getByRole('button', { name: /Pinjam Speaker/i }));
      fireEvent.click(
        screen.getByRole('button', { name: 'Tambah jumlah Speaker' }),
      );

      fireEvent.click(screen.getByRole('button', { name: 'Pengajuan Barang' }));

      expect(
        screen.getByRole('heading', { name: 'Detail Peminjaman' }),
      ).toBeTruthy();
      const tahapNav = screen.getByRole('navigation', {
        name: 'Tahap peminjaman',
      });
      expect(
        within(tahapNav)
          .getByText('Detail Peminjaman')
          .getAttribute('aria-current'),
      ).toBe('step');

      expect(screen.queryByLabelText('Nama Lengkap')).toBeNull();
      const penanggungJawabInput = screen.getByLabelText(
        'Nama Penanggung Jawab *',
      ) as HTMLInputElement;
      const nimInput = screen.getByLabelText('NIM *') as HTMLInputElement;
      const organisasiInput = screen.getByLabelText(
        'Nama Organisasi',
      ) as HTMLInputElement;
      expect(penanggungJawabInput.value).toBe('');
      expect(penanggungJawabInput.readOnly).toBe(false);
      expect(nimInput.value).toBe('');
      expect(nimInput.readOnly).toBe(false);
      expect(organisasiInput.value).toBe('HIMARPL');
      expect(organisasiInput.readOnly).toBe(true);
      expect(screen.queryByLabelText('Program Studi')).toBeNull();

      const startDateTrigger = screen.getByLabelText(
        'Tanggal Mulai Kegiatan *',
      );
      const endDateTrigger = screen.getByLabelText('Tanggal Pengembalian *');
      expect(startDateTrigger.textContent).toContain('Pilih tanggal');
      expect(endDateTrigger.textContent).toContain('Pilih tanggal');

      const summaryAside = screen.getByRole('complementary', {
        name: 'Ringkasan pengajuan',
      });
      expect(
        within(summaryAside).getByText(
          '1 barang · 2 unit · Tanggal belum dipilih',
        ),
      ).toBeTruthy();

      fireEvent.click(screen.getByRole('button', { name: 'Kirim Permintaan' }));
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(
        screen.getByText('Nama penanggung jawab wajib diisi.'),
      ).toBeTruthy();
      expect(screen.getByText('NIM wajib diisi.')).toBeTruthy();
      expect(screen.getByText('Nomor HP / WhatsApp wajib diisi.')).toBeTruthy();
      expect(screen.getByText('Nama kegiatan wajib diisi.')).toBeTruthy();
      expect(screen.getByText('Lokasi kegiatan wajib diisi.')).toBeTruthy();
      expect(
        screen.getByText('Nomor surat / proposal kegiatan wajib diisi.'),
      ).toBeTruthy();
      expect(
        screen.getByText('Dokumen surat peminjaman wajib diunggah.'),
      ).toBeTruthy();
      expect(
        screen.getByText('Tanggal mulai kegiatan wajib dipilih.'),
      ).toBeTruthy();
      expect(
        screen.getByText('Tanggal pengembalian wajib dipilih.'),
      ).toBeTruthy();

      fireEvent.change(penanggungJawabInput, {
        target: { value: 'Rizky Pratama' },
      });
      expect(penanggungJawabInput.value).toBe('Rizky Pratama');

      fireEvent.change(nimInput, {
        target: { value: '2301099' },
      });
      expect(nimInput.value).toBe('2301099');

      fireEvent.change(screen.getByLabelText('No. HP / WhatsApp *'), {
        target: { value: '081999888777' },
      });
      fireEvent.change(screen.getByLabelText('Nama Kegiatan *'), {
        target: { value: 'Workshop UI/UX HIMARPL' },
      });
      fireEvent.change(screen.getByLabelText('Lokasi Kegiatan *'), {
        target: { value: 'Aula Kampus Cibiru' },
      });
      fireEvent.change(
        screen.getByLabelText('Nomor Surat / Proposal Kegiatan *'),
        {
          target: { value: '088/HIMARPL/VI/2025' },
        },
      );

      const dokumenInput = screen.getByLabelText(
        'Dokumen Surat Peminjaman *',
      ) as HTMLInputElement;
      expect(dokumenInput.accept).toBe('.pdf,application/pdf');
      const invalidDoc = new File(['image'], 'surat-foto.png', {
        type: 'image/png',
      });
      fireEvent.change(dokumenInput, {
        target: { files: [invalidDoc] },
      });
      expect(
        screen.getByText('Dokumen surat peminjaman harus berformat PDF.'),
      ).toBeTruthy();
      expect(screen.queryByText('surat-foto.png')).toBeNull();

      const mockDocument = new File(['isi surat'], 'surat-peminjaman.pdf', {
        type: 'application/pdf',
      });
      fireEvent.change(dokumenInput, {
        target: { files: [mockDocument] },
      });
      expect(screen.getByText('surat-peminjaman.pdf')).toBeTruthy();

      // Pilih rentang tanggal (hari ini s/d bulan berikutnya) via DatePicker kustom
      const targetStart = new Date();
      const targetEnd = new Date(
        targetStart.getFullYear(),
        targetStart.getMonth() + 1,
        12,
      );
      const formatShortId = (d: Date) =>
        new Intl.DateTimeFormat('id-ID', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }).format(d);

      fireEvent.click(startDateTrigger);
      const startCalendar = screen.getByRole('dialog', {
        name: 'Pilih tanggal',
      });
      fireEvent.click(
        within(startCalendar).getByRole('button', {
          name: formatShortId(targetStart),
        }),
      );
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(startDateTrigger.textContent).toContain(
        formatShortId(targetStart),
      );

      fireEvent.click(endDateTrigger);
      const endCalendar = screen.getByRole('dialog', { name: 'Pilih tanggal' });
      fireEvent.click(
        within(endCalendar).getByRole('button', { name: 'Bulan berikutnya' }),
      );
      fireEvent.click(
        within(endCalendar).getByRole('button', {
          name: formatShortId(targetEnd),
        }),
      );
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(endDateTrigger.textContent).toContain(formatShortId(targetEnd));

      expect(
        within(summaryAside).getByText(
          `1 barang · 2 unit · ${formatShortId(targetStart)} – ${formatShortId(targetEnd)}`,
        ),
      ).toBeTruthy();

      fireEvent.click(screen.getByRole('button', { name: 'Kirim Permintaan' }));

      expect(
        screen.getByRole('heading', {
          name: 'Detail Peminjaman',
          hidden: true,
        }),
      ).toBeTruthy();
      expect(
        within(tahapNav).getByText('Konfirmasi').getAttribute('aria-current'),
      ).toBe('step');

      const successDialog = screen.getByRole('dialog');
      expect(
        within(successDialog).getByRole('heading', {
          name: 'Pengajuan Peminjaman Berhasil',
        }),
      ).toBeTruthy();
      expect(within(successDialog).getByText('Speaker · 2 unit')).toBeTruthy();
      expect(
        within(successDialog).getByText(
          /Workshop UI\/UX HIMARPL · Aula Kampus Cibiru/i,
        ),
      ).toBeTruthy();

      fireEvent.click(
        within(successDialog).getByRole('button', { name: 'Selesai' }),
      );
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(
        screen.getByRole('heading', { name: 'Katalog Inventaris' }),
      ).toBeTruthy();
      expect(screen.getByText('0 barang · 0 unit')).toBeTruthy();
      expect(screen.getByText(`${speakerBefore - 2} / 4 unit`)).toBeTruthy();
    });
  });
});
