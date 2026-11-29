import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import type { BorrowerType } from './data/peminjamanBarang';
import { PeminjamanBarangPage } from './pages/PeminjamanBarangPage';

function renderPage(initialVerifiedRole?: BorrowerType) {
  return render(
    <MemoryRouter>
      <PeminjamanBarangPage initialVerifiedRole={initialVerifiedRole} />
    </MemoryRouter>,
  );
}

describe('PeminjamanBarangPage', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('shows only Kebutuhan Kuliah items (Kabel HDMI & Proyektor) for verified PJ Mahasiswa and hides Speaker', () => {
    renderPage();

    expect(screen.getByText(/Terverifikasi: PJ Mahasiswa/i)).toBeTruthy();
    expect(screen.getByText('HDMI, Proyektor')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Kabel HDMI' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Proyektor' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Speaker' })).toBeNull();
    expect(
      screen.queryByRole('group', { name: /Filter Kategori Barang/i }),
    ).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens PJ Mahasiswa Kuliah modal with only HDMI & Proyektor options and closes via button or Escape', () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /Pinjam Kabel HDMI/i }));

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeTruthy();
    expect(
      within(dialog).getByText(/PJ Mahasiswa • Kebutuhan Kuliah/i),
    ).toBeTruthy();
    expect(within(dialog).getByLabelText(/Mata Kuliah/i)).toBeTruthy();
    expect(within(dialog).getByLabelText(/Dosen Pengampu/i)).toBeTruthy();
    expect(within(dialog).getByLabelText(/Ruangan Kuliah/i)).toBeTruthy();
    expect(within(dialog).queryByLabelText(/Nama Organisasi/i)).toBeNull();

    const itemSelect = within(dialog).getByLabelText(
      /Barang yang Dipinjam/i,
    ) as HTMLSelectElement;
    expect(itemSelect.options.length).toBe(2);

    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Tutup formulir' }),
    );
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Pinjam Proyektor/i }));
    expect(screen.getByRole('dialog')).toBeTruthy();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows all 3 items (HDMI, Proyektor, Speaker) with category filters for verified Organisasi Mahasiswa', () => {
    renderPage();

    fireEvent.click(
      screen.getByRole('button', { name: 'Akun Organisasi Mahasiswa' }),
    );

    expect(
      screen.getByText(/Terverifikasi: Organisasi Mahasiswa/i),
    ).toBeTruthy();
    expect(screen.getByText('HDMI, Proyektor, Speaker')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Kabel HDMI' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Proyektor' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Speaker' })).toBeTruthy();

    const filterGroup = screen.getByRole('group', {
      name: /Filter Kategori Barang/i,
    });

    fireEvent.click(
      within(filterGroup).getByRole('button', {
        name: /Perangkat Kuliah \/ Presentasi \(2\)/i,
      }),
    );
    expect(screen.getByRole('heading', { name: 'Kabel HDMI' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Speaker' })).toBeNull();

    fireEvent.click(
      within(filterGroup).getByRole('button', {
        name: /Perangkat Kegiatan \(1\)/i,
      }),
    );
    expect(screen.queryByRole('heading', { name: 'Kabel HDMI' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Speaker' })).toBeTruthy();

    fireEvent.click(
      within(filterGroup).getByRole('button', { name: /Semua \(3\)/i }),
    );
    expect(screen.getByRole('heading', { name: 'Kabel HDMI' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Speaker' })).toBeTruthy();
  });

  it('allows Organisasi Mahasiswa to borrow Kabel HDMI or Proyektor in Kebutuhan Kegiatan mode', () => {
    renderPage('organisasi_mahasiswa');

    fireEvent.click(screen.getByRole('button', { name: /Pinjam Kabel HDMI/i }));
    const dialog = screen.getByRole('dialog');

    expect(
      within(dialog).getByRole('heading', {
        name: /Formulir Peminjaman — Kabel HDMI/i,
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
    expect(itemSelect.options.length).toBe(3);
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

  it('submits a PJ Mahasiswa loan for Kabel HDMI, closes modal, and decrements stock', () => {
    renderPage('pj_mahasiswa');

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

  it('submits an Organisasi Mahasiswa loan for Proyektor in Kebutuhan Kegiatan mode and decrements stock', () => {
    renderPage('organisasi_mahasiswa');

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
        /Proyektor \(Organisasi Mahasiswa — Kebutuhan Kegiatan\) berhasil dikirim/i,
      ),
    ).toBeTruthy();
    expect(screen.getByText('2 / 5 unit')).toBeTruthy();

    const table = screen.getByRole('table');
    expect(within(table).getByText(/BEM UPI Cibiru/i)).toBeTruthy();
  });

  it('cancels a pending Organisasi Mahasiswa loan and restores Speaker stock', () => {
    renderPage('organisasi_mahasiswa');

    expect(screen.getByText('2 / 4 unit')).toBeTruthy();

    const cancelButtons = screen.getAllByRole('button', { name: 'Batalkan' });
    fireEvent.click(cancelButtons[0]);

    expect(screen.getByText('3 / 4 unit')).toBeTruthy();
    expect(screen.getByText('Dibatalkan')).toBeTruthy();
  });
});
