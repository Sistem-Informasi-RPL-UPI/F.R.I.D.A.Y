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

  it('renders schedule changes, filters by status/type, and cancels only pending requests with confirmation', async () => {
    const pendingTempItem: pjApi.ScheduleChangeItem = {
      ...pjApi.DEMO_MY_SCHEDULE_CHANGES[0],
      id: 301,
      change_type: 'temporary',
      status: 'pending',
      target_date: '2099-12-18',
      expires_at: '2099-12-16T14:00:00+07:00',
    };
    const approvedTempItem: pjApi.ScheduleChangeItem = {
      ...pjApi.DEMO_MY_SCHEDULE_CHANGES[0],
      id: 305,
      change_type: 'temporary',
      status: 'approved',
      target_date: '2099-12-20',
      expires_at: null,
    };
    const mockItems: pjApi.ScheduleChangeItem[] = [
      pendingTempItem,
      approvedTempItem,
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
        ...pendingTempItem,
        status: 'cancelled',
      });

    renderWithQuery(<PjHistoryPage />);

    // Pending temporary (301), Approved temporary (305), Approved permanent (302), Cancelled (303) all visible
    await waitFor(() => {
      expect(screen.getByTestId('pj-history-card-301')).toBeTruthy();
    });
    expect(screen.getByTestId('pj-history-card-305')).toBeTruthy();
    expect(screen.getByTestId('pj-history-card-302')).toBeTruthy();
    expect(screen.getByTestId('pj-history-card-303')).toBeTruthy();

    // Batalkan Pengajuan button exists ONLY on pending request (301), NOT on approved temporary (305), approved permanent (302), or cancelled (303)
    expect(
      within(screen.getByTestId('pj-history-card-301')).getByRole('button', {
        name: /Batalkan Pengajuan/i,
      }),
    ).toBeTruthy();
    expect(
      within(screen.getByTestId('pj-history-card-305')).queryByRole('button', {
        name: /Batalkan/i,
      }),
    ).toBeNull();
    expect(
      within(screen.getByTestId('pj-history-card-302')).queryByRole('button', {
        name: /Batalkan/i,
      }),
    ).toBeNull();
    expect(
      within(screen.getByTestId('pj-history-card-303')).queryByRole('button', {
        name: /Batalkan/i,
      }),
    ).toBeNull();

    // Trigger filter via Design System Select
    await selectDropdownOption('Filter Status', /^Menunggu ACC$/i);
    await selectDropdownOption('Filter Tipe Pengajuan', /Pindah Sementara/i);

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith({
        status: 'pending',
        change_type: 'temporary',
      });
    });

    await waitFor(() => {
      expect(screen.getByTestId('pj-history-card-301')).toBeTruthy();
    });

    // Click Batalkan Pengajuan -> open confirmation dialog -> confirm cancel
    fireEvent.click(
      within(screen.getByTestId('pj-history-card-301')).getByRole('button', {
        name: /Batalkan Pengajuan/i,
      }),
    );

    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(
      within(dialog).getByRole('button', { name: /Ya, Batalkan Pengajuan/i }),
    );

    await waitFor(() => {
      expect(cancelSpy).toHaveBeenCalledWith(301);
    });
  });
});
