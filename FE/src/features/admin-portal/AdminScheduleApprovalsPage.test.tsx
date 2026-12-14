import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { JadwalProvider } from '../../shared/jadwal';
import * as adminApi from './api/adminScheduleChangesApi';
import { AdminScheduleApprovalsPage } from './pages/AdminScheduleApprovalsPage';

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <JadwalProvider>
        <MemoryRouter>
          <AdminScheduleApprovalsPage />
        </MemoryRouter>
      </JadwalProvider>
    </QueryClientProvider>,
  );
}

function activateTab(tabName: RegExp) {
  const tab = screen.getByRole('tab', { name: tabName });
  fireEvent.mouseDown(tab, { button: 0, ctrlKey: false });
  fireEvent.click(tab);
}

async function selectDropdownOption(
  label: RegExp | string,
  optionText: RegExp | string,
) {
  fireEvent.click(screen.getByLabelText(label));
  const option = await screen.findByRole('option', { name: optionText });
  fireEvent.pointerDown(option, { pointerType: 'mouse' });
  fireEvent.click(option);
}

describe('AdminScheduleApprovalsPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();

    vi.spyOn(adminApi, 'fetchAdminScheduleChanges').mockResolvedValue(
      adminApi.DEMO_ADMIN_SCHEDULE_CHANGES,
    );
    vi.spyOn(adminApi, 'fetchScheduleChangeSettings').mockResolvedValue({
      approval_deadline_business_days: 3,
      updated_at: null,
      updated_by: null,
    });
  });

  it('renders Admin ACC approval view, supports Setujui/Tolak and sorting', async () => {
    const reviewSpy = vi
      .spyOn(adminApi, 'reviewAdminScheduleChange')
      .mockResolvedValue({
        ...adminApi.DEMO_ADMIN_SCHEDULE_CHANGES[0],
        status: 'approved',
      });

    renderPage();

    expect(
      screen.getByRole('heading', {
        name: /Persetujuan Perubahan Jadwal Kelas/i,
      }),
    ).toBeTruthy();

    const card501 = await screen.findByTestId('admin-change-card-501');
    expect(card501).toBeTruthy();

    // Pending card exposes Setujui and Tolak actions
    const approveBtn = within(card501).getByRole('button', {
      name: /Setujui/i,
    });
    const rejectBtn = within(card501).getByRole('button', { name: /^Tolak$/i });

    fireEvent.click(approveBtn);
    await waitFor(() => {
      expect(reviewSpy).toHaveBeenCalledWith(501, 'approved', undefined);
    });

    // Reject flow via dialog with mandatory reason
    fireEvent.click(rejectBtn);
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(
      within(dialog).getByPlaceholderText(/Tuliskan alasan penolakan/i),
      {
        target: { value: 'Ruangan dipakai kegiatan jurusan.' },
      },
    );
    fireEvent.click(
      within(dialog).getByRole('button', { name: /Kirim Penolakan/i }),
    );
    await waitFor(() => {
      expect(reviewSpy).toHaveBeenCalledWith(
        501,
        'rejected',
        'Ruangan dipakai kegiatan jurusan.',
      );
    });

    // Select Urutkan -> Pengajuan Terlama
    await selectDropdownOption(/Urutkan/i, /Pengajuan Terlama/i);
    await waitFor(() => {
      expect(adminApi.fetchAdminScheduleChanges).toHaveBeenCalledWith(
        expect.objectContaining({ is_merge_request: false, sort: 'oldest' }),
      );
    });
  });

  it('switches to Denah & Okupansi Ruangan and Pengaturan Tenggat ACC tabs cleanly', async () => {
    renderPage();

    activateTab(/Denah & Okupansi Ruangan/i);
    await waitFor(() => {
      expect(
        screen.getByRole('tabpanel', { name: /Denah & Okupansi Ruangan/i }),
      ).toBeTruthy();
    });

    activateTab(/Pengaturan Tenggat ACC/i);
    expect(
      await screen.findByLabelText(/Batas Hari Kerja Persetujuan/i),
    ).toBeTruthy();
  });
});
