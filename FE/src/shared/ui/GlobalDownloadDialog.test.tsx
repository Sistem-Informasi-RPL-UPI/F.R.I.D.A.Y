import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  recordDownloadedFileName,
  requestFileDownload,
  suggestDownloadFileName,
} from '../lib/fileDownload';
import { GlobalDownloadDialog } from './GlobalDownloadDialog';

describe('GlobalDownloadDialog & auto-numbering', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    delete (window as { showSaveFilePicker?: unknown }).showSaveFilePicker;
  });

  it('suggests incremental (1), (2) suffixes when filename has already been downloaded on this device', () => {
    expect(suggestDownloadFileName('Laporan.xlsx')).toEqual({
      suggestedFileName: 'Laporan.xlsx',
      baseName: 'Laporan',
      extension: '.xlsx',
      wasAutoNumbered: false,
    });

    recordDownloadedFileName('Laporan.xlsx');
    expect(suggestDownloadFileName('Laporan.xlsx')).toEqual({
      suggestedFileName: 'Laporan (1).xlsx',
      baseName: 'Laporan (1)',
      extension: '.xlsx',
      wasAutoNumbered: true,
    });

    recordDownloadedFileName('Laporan (1).xlsx');
    expect(suggestDownloadFileName('Laporan.xlsx')).toEqual({
      suggestedFileName: 'Laporan (2).xlsx',
      baseName: 'Laporan (2)',
      extension: '.xlsx',
      wasAutoNumbered: true,
    });
  });

  it('opens global rename/save dialog on requestFileDownload and invokes native Save As picker when available', async () => {
    recordDownloadedFileName('Jadwal.csv');

    const writeMock = vi.fn().mockResolvedValue(undefined);
    const closeMock = vi.fn().mockResolvedValue(undefined);
    const showSaveFilePickerMock = vi.fn().mockResolvedValue({
      name: 'Jadwal Custom.csv',
      createWritable: vi.fn().mockResolvedValue({
        write: writeMock,
        close: closeMock,
      }),
    });
    (window as { showSaveFilePicker?: unknown }).showSaveFilePicker =
      showSaveFilePickerMock;

    render(<GlobalDownloadDialog />);

    act(() => {
      requestFileDownload('a;b;c', 'Jadwal.csv', 'text/csv;charset=utf-8;');
    });

    const input = screen.getByLabelText(/Nama File/i) as HTMLInputElement;
    expect(input.value).toBe('Jadwal (1)');
    expect(screen.getByText(/otomatis diberi akhiran angka/i)).toBeTruthy();

    fireEvent.change(input, { target: { value: 'Jadwal Custom' } });
    fireEvent.click(
      screen.getByRole('button', { name: /Pilih Lokasi & Simpan/i }),
    );

    await waitFor(() => {
      expect(showSaveFilePickerMock).toHaveBeenCalledWith(
        expect.objectContaining({
          suggestedName: 'Jadwal Custom.csv',
        }),
      );
      expect(writeMock).toHaveBeenCalledTimes(1);
      expect(closeMock).toHaveBeenCalledTimes(1);
      expect(screen.queryByTestId('global-download-dialog')).toBeNull();
    });
  });

  it('falls back to browser download when showSaveFilePicker is unavailable', async () => {
    const createObjectUrlSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:mock-url');
    const revokeObjectUrlSpy = vi
      .spyOn(URL, 'revokeObjectURL')
      .mockImplementation(() => {});
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    render(<GlobalDownloadDialog />);

    act(() => {
      requestFileDownload('data', 'Rekap.csv', 'text/csv');
    });

    fireEvent.click(screen.getByRole('button', { name: /Unduh File/i }));

    await waitFor(() => {
      expect(createObjectUrlSpy).toHaveBeenCalledTimes(1);
      expect(anchorClickSpy).toHaveBeenCalledTimes(1);
      expect(screen.queryByTestId('global-download-dialog')).toBeNull();
    });

    revokeObjectUrlSpy.mockRestore();
  });
});
