import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { JadwalProvider } from '../../shared/jadwal';
import { DaftarMataKuliahPage } from './pages/DaftarMataKuliahPage';

describe('DaftarMataKuliahPage — Hapus Semua Data & Bottom-Right Toast', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('clears all mata kuliah via confirmation modal and shows bottom-right toast notification', () => {
    render(
      <MemoryRouter>
        <JadwalProvider>
          <DaftarMataKuliahPage />
        </JadwalProvider>
      </MemoryRouter>,
    );

    const clearAllButton = screen.getByRole('button', {
      name: /Hapus Semua Data/i,
    });
    expect((clearAllButton as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(clearAllButton);

    expect(
      screen.getByRole('dialog', { name: /Konfirmasi Hapus Semua Data/i }),
    ).toBeTruthy();

    const confirmButton = screen.getByRole('button', {
      name: /Ya, Hapus Semua Data/i,
    }) as HTMLButtonElement;
    expect(confirmButton.disabled).toBe(true);

    const confirmInput = screen.getByPlaceholderText('Hapus data ini');
    fireEvent.change(confirmInput, { target: { value: 'salah' } });
    expect(confirmButton.disabled).toBe(true);

    fireEvent.change(confirmInput, { target: { value: 'Hapus data ini' } });
    expect(confirmButton.disabled).toBe(false);

    fireEvent.click(confirmButton);

    expect(
      screen.queryByRole('dialog', { name: /Konfirmasi Hapus Semua Data/i }),
    ).toBeNull();
    expect(
      screen.getByText(/Belum ada data mata kuliah di antrean jadwal/i),
    ).toBeTruthy();

    const toast = screen.getByTestId('bottom-right-toast');
    expect(toast.textContent).toContain('Data Mata Kuliah Dihapus');
    expect(toast.textContent).toMatch(
      /Seluruh \d+ data mata kuliah berhasil dihapus/i,
    );

    fireEvent.click(screen.getByRole('button', { name: /Tutup notifikasi/i }));
    expect(screen.queryByTestId('bottom-right-toast')).toBeNull();
  });

  it('renders pagination controls with 10-row page size on Daftar Mata Kuliah', () => {
    render(
      <MemoryRouter>
        <JadwalProvider>
          <DaftarMataKuliahPage />
        </JadwalProvider>
      </MemoryRouter>,
    );

    const tbodyRows = document.querySelectorAll('tbody tr');
    expect(tbodyRows.length).toBeLessThanOrEqual(10);
    expect(
      screen.getByRole('navigation', {
        name: /Navigasi halaman daftar mata kuliah/i,
      }),
    ).toBeTruthy();
  });
});
