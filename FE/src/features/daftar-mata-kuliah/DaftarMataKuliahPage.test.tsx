import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { JadwalProvider } from '../../shared/jadwal';
import { Toaster } from '../../shared/ui';
import { DaftarMataKuliahPage } from './pages/DaftarMataKuliahPage';

describe('DaftarMataKuliahPage — Hapus Semua Data & Sonner Toast', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    toast.dismiss();
    cleanup();
  });

  it('clears all mata kuliah via AlertDialog confirmation and shows Sonner toast notification', async () => {
    render(
      <MemoryRouter>
        <JadwalProvider>
          <DaftarMataKuliahPage />
          <Toaster />
        </JadwalProvider>
      </MemoryRouter>,
    );

    const clearAllButton = screen.getByRole('button', {
      name: /Hapus Semua Data/i,
    });
    expect((clearAllButton as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(clearAllButton);

    expect(
      screen.getByRole('alertdialog', {
        name: /Konfirmasi Hapus Semua Data/i,
      }),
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
      screen.queryByRole('alertdialog', {
        name: /Konfirmasi Hapus Semua Data/i,
      }),
    ).toBeNull();
    expect(
      screen.getByText(/Belum ada data mata kuliah di antrean jadwal/i),
    ).toBeTruthy();

    expect(await screen.findByText('Data Mata Kuliah Dihapus')).toBeTruthy();
    expect(
      await screen.findByText(/Seluruh \d+ data mata kuliah berhasil dihapus/i),
    ).toBeTruthy();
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
