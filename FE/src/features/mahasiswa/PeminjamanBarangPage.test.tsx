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

  it('renders the 3 catalog items and hides the loan form until an item is selected', () => {
    renderPage();

    expect(screen.getByRole('heading', { name: 'Kabel HDMI' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Proyektor' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Speaker' })).toBeTruthy();

    expect(
      screen
        .getByRole('tab', { name: /PJ Mahasiswa/i })
        .getAttribute('aria-selected'),
    ).toBe('true');
    expect(
      screen
        .getByRole('tab', { name: /Organisasi Mahasiswa/i })
        .getAttribute('aria-selected'),
    ).toBe('false');

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens the modal popup when clicking an item and closes via close button or Escape key', () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /Pinjam Kabel HDMI/i }));

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeTruthy();
    expect(
      within(dialog).getByRole('heading', {
        name: /Formulir Peminjaman — Kabel HDMI/i,
      }),
    ).toBeTruthy();
    expect(within(dialog).getByLabelText(/Mata Kuliah/i)).toBeTruthy();
    expect(within(dialog).getByLabelText(/Dosen Pengampu/i)).toBeTruthy();
    expect(within(dialog).getByLabelText(/Ruangan Kuliah/i)).toBeTruthy();

    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Tutup formulir' }),
    );
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Pinjam Proyektor/i }));
    expect(screen.getByRole('dialog')).toBeTruthy();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('switches form fields inside the modal between Kuliah and Kegiatan', () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /Pinjam Kabel HDMI/i }));
    const dialog = screen.getByRole('dialog');

    expect(within(dialog).getByLabelText(/Mata Kuliah/i)).toBeTruthy();
    expect(within(dialog).queryByLabelText(/Nama Organisasi/i)).toBeNull();

    fireEvent.click(
      within(dialog).getByRole('button', {
        name: /Organisasi Mahasiswa \(Kegiatan\)/i,
      }),
    );

    expect(within(dialog).getByLabelText(/Nama Organisasi/i)).toBeTruthy();
    expect(within(dialog).getByLabelText(/Nama Kegiatan/i)).toBeTruthy();
    expect(within(dialog).getByLabelText(/Lokasi Kegiatan/i)).toBeTruthy();
    expect(
      within(dialog).getByLabelText(/Nomor Surat \/ Proposal Kegiatan/i),
    ).toBeTruthy();
    expect(within(dialog).queryByLabelText(/Mata Kuliah/i)).toBeNull();
  });

  it('keeps the modal open and shows validation alerts when submitting incomplete fields', () => {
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

  it('submits a PJ Mahasiswa (Kebutuhan Kuliah) loan from modal, closes popup, and decrements stock', () => {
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

  it('submits an Organisasi Mahasiswa (Kebutuhan Kegiatan) loan from modal and filters table', () => {
    renderPage();

    fireEvent.click(screen.getByRole('tab', { name: /Organisasi Mahasiswa/i }));
    fireEvent.click(screen.getByRole('button', { name: /Pinjam Proyektor/i }));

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

    const table = screen.getByRole('table');
    expect(within(table).getByText(/BEM UPI Cibiru/i)).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: /Kebutuhan Kuliah \(1\)/i }),
    );
    expect(within(table).queryByText(/BEM UPI Cibiru/i)).toBeNull();
    expect(
      within(table).getByText(/Rekayasa Kebutuhan Perangkat Lunak/i),
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: /Kebutuhan Kegiatan \(2\)/i }),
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
