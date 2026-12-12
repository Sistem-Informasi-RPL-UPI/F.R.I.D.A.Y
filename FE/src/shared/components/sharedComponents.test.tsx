import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '@/shared/ui';
import {
  ConfirmDialog,
  DataTable,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  StatusBadge,
  createDataTableColumnHelper,
} from './index';

interface TestItem {
  code: string;
  name: string;
  capacity: number;
}

const helper = createDataTableColumnHelper<TestItem>();
const TEST_COLUMNS = [
  helper.accessor('code', { header: 'Kode' }),
  helper.accessor('name', { header: 'Nama' }),
  helper.accessor('capacity', { header: 'Kapasitas' }),
];

const TEST_DATA: TestItem[] = [
  { code: 'B3.001', name: 'Lab RPL', capacity: 40 },
  { code: 'A1.002', name: 'Aula Kampus', capacity: 250 },
  { code: 'E2.005', name: 'Ruang Kuliah 5', capacity: 50 },
];

describe('Layer 2 Shared Components', () => {
  it('renders PageHeader with breadcrumbs (no nested anchors), title, description, and actions', () => {
    const { container } = render(
      <MemoryRouter>
        <PageHeader
          title="Manajemen Ruangan"
          description="Kelola daftar ruangan kampus."
          breadcrumbs={[{ label: 'Beranda', to: '/' }, { label: 'Ruangan' }]}
          actions={<Button size="sm">Tambah</Button>}
        />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole('heading', { name: 'Manajemen Ruangan' }),
    ).toBeTruthy();
    expect(screen.getByText('Kelola daftar ruangan kampus.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Beranda' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tambah' })).toBeTruthy();
    expect(container.querySelectorAll('a a').length).toBe(0);
  });

  it('renders EmptyState, LoadingState, ErrorState with retry, and semantic StatusBadge', () => {
    const onRetry = vi.fn();

    render(
      <div>
        <EmptyState
          title="Data kosong"
          description="Belum ada pengajuan."
          action={<Button size="sm">Buat Baru</Button>}
        />
        <LoadingState variant="spinner" label="Memuat jadwal..." />
        <LoadingState variant="skeleton" rows={2} label="Loading skeleton" />
        <ErrorState
          title="Gagal memuat"
          description="Server sedang sibuk."
          onRetry={onRetry}
        />
        <StatusBadge status="approved" />
        <StatusBadge status="rejected" />
        <StatusBadge status="pending" />
      </div>,
    );

    expect(screen.getByText('Data kosong')).toBeTruthy();
    expect(screen.getByText('Memuat jadwal...')).toBeTruthy();
    expect(screen.getByText('Loading skeleton')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Coba Lagi' }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    const approvedBadge = screen.getByText('Disetujui');
    expect(approvedBadge.className).toContain('ds-badge--success');
    expect(screen.getByText('Ditolak').className).toContain('ds-badge--danger');
    expect(screen.getByText('Menunggu').className).toContain(
      'ds-badge--accent',
    );
  });

  it('triggers onConfirm from ConfirmDialog', () => {
    const onConfirm = vi.fn();

    render(
      <ConfirmDialog
        trigger={<Button variant="destructive">Batalkan</Button>}
        title="Konfirmasi Pembatalan"
        description="Yakin ingin membatalkan?"
        confirmLabel="Ya, Lanjutkan"
        tone="destructive"
        onConfirm={onConfirm}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Batalkan' }));
    expect(
      screen.getByRole('heading', { name: 'Konfirmasi Pembatalan' }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Ya, Lanjutkan' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('renders DataTable with search filtering, sorting, and loading/empty/error states', () => {
    const { rerender } = render(
      <DataTable
        data={TEST_DATA}
        columns={TEST_COLUMNS}
        pageSize={5}
        searchPlaceholder="Cari ruangan..."
      />,
    );

    expect(screen.getByText('Lab RPL')).toBeTruthy();
    expect(screen.getByText('Aula Kampus')).toBeTruthy();

    const searchInput = screen.getByPlaceholderText('Cari ruangan...');
    fireEvent.change(searchInput, { target: { value: 'Aula' } });
    expect(screen.getByText('Aula Kampus')).toBeTruthy();
    expect(screen.queryByText('Lab RPL')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Hapus pencarian' }));
    expect(screen.getByText('Lab RPL')).toBeTruthy();

    // Sort by Kode ascending -> A1.002 should appear in the first body row
    fireEvent.click(screen.getByRole('button', { name: 'Kode' }));
    const rows = screen.getAllByRole('row');
    expect(rows[1]?.textContent).toContain('A1.002');

    // Loading state
    rerender(<DataTable data={TEST_DATA} columns={TEST_COLUMNS} isLoading />);
    expect(screen.getByRole('status')).toBeTruthy();

    // Error state
    rerender(
      <DataTable
        data={TEST_DATA}
        columns={TEST_COLUMNS}
        error="Koneksi gagal"
      />,
    );
    expect(screen.getByRole('alert').textContent).toContain('Koneksi gagal');

    // Empty state
    rerender(
      <DataTable data={[]} columns={TEST_COLUMNS} emptyTitle="Kosong" />,
    );
    expect(screen.getByText('Kosong')).toBeTruthy();
  });
});
