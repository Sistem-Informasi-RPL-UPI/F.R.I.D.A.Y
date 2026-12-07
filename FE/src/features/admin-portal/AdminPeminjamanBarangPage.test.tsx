import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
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
});
