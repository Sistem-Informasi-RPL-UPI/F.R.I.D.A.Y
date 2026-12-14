import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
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
  });

  it('renders monitoring view without approval/merge/deadline tabs and supports sorting', async () => {
    renderPage();

    expect(
      screen.getByRole('heading', {
        name: /Monitoring Perubahan Jadwal Kelas/i,
      }),
    ).toBeTruthy();

    // Removed tabs & approval buttons must not be rendered
    expect(screen.queryByRole('tab', { name: /Klaim PJ/i })).toBeNull();
    expect(
      screen.queryByRole('tab', { name: /Penggabungan Kelas/i }),
    ).toBeNull();
    expect(
      screen.queryByRole('tab', { name: /Pengaturan Batas Hari/i }),
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: /Setujui \(ACC\)/i }),
    ).toBeNull();
    expect(screen.queryByRole('button', { name: /^Tolak$/i })).toBeNull();

    const card501 = await screen.findByTestId('admin-change-card-501');
    expect(card501).toBeTruthy();

    // Select Urutkan -> Perubahan Terlama
    await selectDropdownOption(/Urutkan/i, /Perubahan Terlama/i);
    await waitFor(() => {
      expect(adminApi.fetchAdminScheduleChanges).toHaveBeenCalledWith(
        expect.objectContaining({ is_merge_request: false, sort: 'oldest' }),
      );
    });
  });

  it('switches to Denah & Okupansi Ruangan tab cleanly', async () => {
    renderPage();

    activateTab(/Denah & Okupansi Ruangan/i);

    await waitFor(() => {
      expect(
        screen.getByRole('tabpanel', { name: /Denah & Okupansi Ruangan/i }),
      ).toBeTruthy();
    });
  });
});
