import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { JadwalProvider } from '../../shared/jadwal';
import { KelolaDosenPage } from './pages/KelolaDosenPage';

describe('KelolaDosenPage — Bottom-Right Toast & Typed Delete Confirmation', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('shows bottom-right toast when adding a lecturer and requires typing "Hapus data ini" to delete', () => {
    render(
      <JadwalProvider>
        <KelolaDosenPage />
      </JadwalProvider>,
    );

    fireEvent.change(screen.getByLabelText(/Kode Dosen/i), {
      target: { value: 'DS99' },
    });
    fireEvent.change(screen.getByLabelText(/Nama Lengkap/i), {
      target: { value: 'Dr. Uji Coba, M.T.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Tambah Dosen/i }));

    const addToast = screen.getByTestId('bottom-right-toast');
    expect(addToast.textContent).toContain('Data Dosen Ditambahkan');
    expect(addToast.textContent).toContain('DS99');

    const deleteButtons = screen.getAllByRole('button', { name: /^Hapus$/i });
    fireEvent.click(deleteButtons[deleteButtons.length - 1]!);

    expect(
      screen.getByRole('dialog', { name: /Konfirmasi Hapus Dosen/i }),
    ).toBeTruthy();

    const confirmDeleteBtn = screen.getByRole('button', {
      name: /Hapus Dosen|Hapus & Kosongkan Dosen MK/i,
    }) as HTMLButtonElement;
    expect(confirmDeleteBtn.disabled).toBe(true);

    const input = screen.getByPlaceholderText('Hapus data ini');
    fireEvent.change(input, { target: { value: 'Hapus data ini' } });
    expect(confirmDeleteBtn.disabled).toBe(false);

    fireEvent.click(confirmDeleteBtn);

    expect(
      screen.queryByRole('dialog', { name: /Konfirmasi Hapus Dosen/i }),
    ).toBeNull();
    const deleteToast = screen.getByTestId('bottom-right-toast');
    expect(deleteToast.textContent).toContain('Data Dosen Dihapus');
  });

  it('paginates daftar dosen at 10 rows per page and navigates to next page', () => {
    render(
      <JadwalProvider>
        <KelolaDosenPage />
      </JadwalProvider>,
    );

    // Seed has fewer than 10 lecturers, so add lecturers until > 10
    for (let i = 1; i <= 10; i += 1) {
      fireEvent.change(screen.getByLabelText(/Kode Dosen/i), {
        target: { value: `PG${String(i).padStart(2, '0')}` },
      });
      fireEvent.change(screen.getByLabelText(/Nama Lengkap/i), {
        target: { value: `Dosen Halaman ${i}` },
      });
      fireEvent.click(screen.getByRole('button', { name: /Tambah Dosen/i }));
    }

    const tbodyRowsPage1 = document.querySelectorAll('tbody tr');
    expect(tbodyRowsPage1).toHaveLength(10);
    expect(screen.getByText(/Menampilkan 1–10 dari/i)).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: /Halaman berikutnya/i }),
    );

    expect(screen.getByText(/Menampilkan 11–/i)).toBeTruthy();
  });
});
