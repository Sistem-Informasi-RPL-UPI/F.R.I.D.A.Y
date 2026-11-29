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

  it('renders the 3 catalog items (Kabel HDMI, Proyektor, Speaker) and both borrower categories', () => {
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
  });

  it('switches form fields between PJ Mahasiswa (Kebutuhan Kuliah) and Organisasi Mahasiswa (Kebutuhan Kegiatan)', () => {
    renderPage();

    expect(screen.getByLabelText(/Mata Kuliah/i)).toBeTruthy();
    expect(screen.getByLabelText(/Dosen Pengampu/i)).toBeTruthy();
    expect(screen.getByLabelText(/Ruangan Kuliah/i)).toBeTruthy();
    expect(screen.queryByLabelText(/Nama Organisasi/i)).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: /Organisasi Mahasiswa/i }));

    expect(screen.getByLabelText(/Nama Organisasi/i)).toBeTruthy();
    expect(screen.getByLabelText(/Nama Kegiatan/i)).toBeTruthy();
    expect(screen.getByLabelText(/Lokasi Kegiatan/i)).toBeTruthy();
    expect(
      screen.getByLabelText(/Nomor Surat \/ Proposal Kegiatan/i),
    ).toBeTruthy();
    expect(screen.queryByLabelText(/Mata Kuliah/i)).toBeNull();
  });

  it('shows validation alerts when submitting incomplete required fields', () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /Ajukan Peminjaman/i }));

    const alerts = screen.getAllByRole('alert');
    expect(alerts.length).toBeGreaterThan(0);
    expect(screen.getByText(/Nomor HP \/ WhatsApp wajib diisi/i)).toBeTruthy();
    expect(screen.getByText(/Nama mata kuliah wajib diisi/i)).toBeTruthy();
  });

  it('submits a PJ Mahasiswa (Kebutuhan Kuliah) loan for Kabel HDMI and decrements available stock', () => {
    renderPage();

    fireEvent.click(
      screen.getByRole('button', { name: /Pilih Kabel HDMI|Barang Dipilih/i }),
    );
    fireEvent.change(screen.getByLabelText(/No\. HP \/ WhatsApp/i), {
      target: { value: '081234567899' },
    });
    fireEvent.change(screen.getByLabelText(/Kelas \/ Angkatan/i), {
      target: { value: '4B' },
    });
    fireEvent.change(screen.getByLabelText(/Mata Kuliah/i), {
      target: { value: 'Pemrograman Web Lanjut' },
    });
    fireEvent.change(screen.getByLabelText(/Dosen Pengampu/i), {
      target: { value: 'Ibu Sari Dewi' },
    });
    fireEvent.change(screen.getByLabelText(/Ruangan Kuliah/i), {
      target: { value: 'R.205' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Ajukan Peminjaman/i }));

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

  it('submits an Organisasi Mahasiswa (Kebutuhan Kegiatan) loan and filters records by purpose', () => {
    renderPage();

    fireEvent.click(screen.getByRole('tab', { name: /Organisasi Mahasiswa/i }));
    fireEvent.click(screen.getByRole('button', { name: /Pilih Proyektor/i }));

    fireEvent.change(screen.getByLabelText(/No\. HP \/ WhatsApp/i), {
      target: { value: '081999888777' },
    });
    fireEvent.change(screen.getByLabelText(/Nama Organisasi/i), {
      target: { value: 'BEM UPI Cibiru' },
    });
    fireEvent.change(screen.getByLabelText(/Nama Kegiatan/i), {
      target: { value: 'Masa Orientasi Mahasiswa Baru' },
    });
    fireEvent.change(screen.getByLabelText(/Lokasi Kegiatan/i), {
      target: { value: 'Lapangan Utama' },
    });
    fireEvent.change(
      screen.getByLabelText(/Nomor Surat \/ Proposal Kegiatan/i),
      {
        target: { value: '088/BEM/VI/2025' },
      },
    );

    fireEvent.click(screen.getByRole('button', { name: /Ajukan Peminjaman/i }));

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
