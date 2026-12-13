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
import { PjMergeInboxPage } from './pages/PjMergeInboxPage';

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

async function selectDropdownOption(label: RegExp | string, optionText: RegExp | string) {
  fireEvent.click(screen.getByLabelText(label));
  const option = await screen.findByRole('option', { name: optionText });
  fireEvent.pointerDown(option, { pointerType: 'mouse' });
  fireEvent.click(option);
}

describe('PJ History & Merge Inbox Pages', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders schedule changes, filters by status/type, and cancels pending request with confirmation', async () => {
    const fetchSpy = vi
      .spyOn(pjApi, 'fetchMyScheduleChanges')
      .mockResolvedValue(pjApi.DEMO_MY_SCHEDULE_CHANGES);
    vi.spyOn(pjApi, 'fetchNotifications').mockResolvedValue(
      pjApi.DEMO_NOTIFICATIONS,
    );
    const cancelSpy = vi
      .spyOn(pjApi, 'cancelScheduleChange')
      .mockResolvedValue({
        ...pjApi.DEMO_MY_SCHEDULE_CHANGES[0],
        status: 'cancelled',
      });

    renderWithQuery(<PjHistoryPage />);

    // Pending (301), Approved (302), Rejected (303), Expired (304) all visible
    await waitFor(() => {
      expect(screen.getByTestId('pj-history-card-301')).toBeTruthy();
    });
    expect(screen.getByTestId('pj-history-card-302')).toBeTruthy();
    expect(screen.getByTestId('pj-history-card-303')).toBeTruthy();

    // Rejection reason displayed on 303
    expect(
      within(screen.getByTestId('pj-history-card-303')).getByText(
        /Kelas 5B sedang melaksanakan kuis terpisah/i,
      ),
    ).toBeTruthy();

    // Batalkan button exists ONLY on pending (301), NOT on approved (302) or rejected (303)
    expect(
      within(screen.getByTestId('pj-history-card-301')).getByRole('button', {
        name: /Batalkan Pengajuan/i,
      }),
    ).toBeTruthy();
    expect(
      within(screen.getByTestId('pj-history-card-302')).queryByRole('button', {
        name: /Batalkan Pengajuan/i,
      }),
    ).toBeNull();

    // Trigger filter via Design System Select
    await selectDropdownOption('Filter Status', /Menunggu ACC/i);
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

    const dialog = await screen.findByRole('dialog');
    fireEvent.click(
      within(dialog).getByRole('button', { name: /Ya, Batalkan Pengajuan/i }),
    );

    await waitFor(() => {
      expect(cancelSpy).toHaveBeenCalledWith(301);
    });
  });

  it('renders merge inbox, validates mandatory rejection reason, and submits approve/reject decisions', async () => {
    vi.spyOn(pjApi, 'fetchMergeRequests').mockResolvedValue(
      pjApi.DEMO_MERGE_REQUESTS,
    );
    vi.spyOn(pjApi, 'fetchNotifications').mockResolvedValue(
      pjApi.DEMO_NOTIFICATIONS,
    );
    const respondSpy = vi
      .spyOn(pjApi, 'respondToMergeRequest')
      .mockResolvedValue({
        ...pjApi.DEMO_MERGE_REQUESTS[0],
        host_pj_status: 'approved',
      });

    renderWithQuery(<PjMergeInboxPage />);

    await waitFor(() => {
      expect(screen.getByTestId('pj-merge-card-401')).toBeTruthy();
    });

    const card401 = screen.getByTestId('pj-merge-card-401');
    expect(within(card401).getByText(/69 \/ 80 kursi/i)).toBeTruthy();

    // Try rejecting without reason -> triggers Zod alert
    fireEvent.click(
      within(card401).getByRole('button', { name: /Tolak Gabung/i }),
    );

    const dialog = await screen.findByRole('dialog');
    fireEvent.click(
      within(dialog).getByRole('button', { name: /Kirim Penolakan/i }),
    );

    await waitFor(() => {
      expect(within(dialog).getByRole('alert').textContent).toContain(
        'minimal 5 karakter',
      );
    });
    expect(respondSpy).not.toHaveBeenCalled();

    // Fill valid reason -> submits rejection
    fireEvent.change(within(dialog).getByLabelText(/Alasan Penolakan/i), {
      target: { value: 'Ruangan sedang dipakai untuk kuis kelas 5A.' },
    });
    fireEvent.click(
      within(dialog).getByRole('button', { name: /Kirim Penolakan/i }),
    );

    await waitFor(() => {
      expect(respondSpy).toHaveBeenCalledWith(
        401,
        'rejected',
        'Ruangan sedang dipakai untuk kuis kelas 5A.',
      );
    });

    // Click Setujui Gabung directly
    fireEvent.click(
      within(card401).getByRole('button', { name: /Setujui Gabung/i }),
    );

    await waitFor(() => {
      expect(respondSpy).toHaveBeenCalledWith(401, 'approved', undefined);
    });
  });
});
