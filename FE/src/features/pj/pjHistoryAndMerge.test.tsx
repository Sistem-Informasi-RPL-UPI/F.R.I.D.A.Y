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
import * as pjApi from './api/pjApi';
import { PjHistoryPage } from './pages/PjHistoryPage';

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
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

describe('PJ History Page', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders schedule changes, filters by status/type, and cancels upcoming temporary move with confirmation', async () => {
    const futureTempItem: pjApi.ScheduleChangeItem = {
      ...pjApi.DEMO_MY_SCHEDULE_CHANGES[0],
      id: 301,
      change_type: 'temporary',
      status: 'approved',
      target_date: '2099-12-18',
      expires_at: null,
    };
    const mockItems: pjApi.ScheduleChangeItem[] = [
      futureTempItem,
      ...pjApi.DEMO_MY_SCHEDULE_CHANGES.slice(1),
    ];

    const fetchSpy = vi
      .spyOn(pjApi, 'fetchMyScheduleChanges')
      .mockResolvedValue(mockItems);
    vi.spyOn(pjApi, 'fetchNotifications').mockResolvedValue(
      pjApi.DEMO_NOTIFICATIONS,
    );
    const cancelSpy = vi
      .spyOn(pjApi, 'cancelScheduleChange')
      .mockResolvedValue({
        ...futureTempItem,
        status: 'cancelled',
      });

    renderWithQuery(<PjHistoryPage />);

    // Approved upcoming temporary (301), Approved permanent (302), Cancelled (303), Expired (304) all visible
    await waitFor(() => {
      expect(screen.getByTestId('pj-history-card-301')).toBeTruthy();
    });
    expect(screen.getByTestId('pj-history-card-302')).toBeTruthy();
    expect(screen.getByTestId('pj-history-card-303')).toBeTruthy();

    // Batalkan Pindah button exists ONLY on upcoming approved temporary (301), NOT on permanent (302) or cancelled (303)
    expect(
      within(screen.getByTestId('pj-history-card-301')).getByRole('button', {
        name: /Batalkan Pindah/i,
      }),
    ).toBeTruthy();
    expect(
      within(screen.getByTestId('pj-history-card-302')).queryByRole('button', {
        name: /Batalkan Pindah/i,
      }),
    ).toBeNull();
    expect(
      within(screen.getByTestId('pj-history-card-303')).queryByRole('button', {
        name: /Batalkan Pindah/i,
      }),
    ).toBeNull();

    // Trigger filter via Design System Select
    await selectDropdownOption('Filter Status', /Aktif \/ Disetujui/i);
    await selectDropdownOption('Filter Tipe Pengajuan', /Pindah Sementara/i);

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith({
        status: 'approved',
        change_type: 'temporary',
      });
    });

    await waitFor(() => {
      expect(screen.getByTestId('pj-history-card-301')).toBeTruthy();
    });

    // Click Batalkan Pindah -> open confirmation dialog -> confirm cancel
    fireEvent.click(
      within(screen.getByTestId('pj-history-card-301')).getByRole('button', {
        name: /Batalkan Pindah/i,
      }),
    );

    const dialog = await screen.findByRole('dialog');
    fireEvent.click(
      within(dialog).getByRole('button', { name: /Ya, Batalkan Pindah/i }),
    );

    await waitFor(() => {
      expect(cancelSpy).toHaveBeenCalledWith(301);
    });
  });
});
