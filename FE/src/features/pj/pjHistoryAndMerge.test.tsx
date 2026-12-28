vi.mock(import('./api/pjApi'), async (original) => ({
  ...(await original()),
  ...(await import('./api/pjApi.fixtures')),
}));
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
import * as fixtures from './api/pjApi.fixtures';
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
      ...fixtures.DEMO_MY_SCHEDULE_CHANGES[0],
      id: 301,
      change_type: 'temporary',
      status: 'pending',
      target_date: '2099-12-18',
      expires_at: '2099-12-16T14:00:00+07:00',
    };
    const approvedTempItem: pjApi.ScheduleChangeItem = {
      ...fixtures.DEMO_MY_SCHEDULE_CHANGES[0],
      id: 305,
      change_type: 'temporary',
      status: 'approved',
      target_date: '2099-12-20',
      expires_at: null,
    };
    const mockItems: pjApi.ScheduleChangeItem[] = [
      pendingTempItem,
      approvedTempItem,
      ...fixtures.DEMO_MY_SCHEDULE_CHANGES.slice(1),
    ];

    const fetchSpy = vi
      .spyOn(pjApi, 'fetchMyScheduleChanges')
      .mockResolvedValue(mockItems);
    vi.spyOn(pjApi, 'fetchNotifications').mockResolvedValue(
      fixtures.DEMO_NOTIFICATIONS,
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

  it('shows 3-day offline Akademik warning below notes and automatically marks passed target start time as Kedaluwarsa', async () => {
    // Thursday 2026-12-17 10:00
    vi.spyOn(Date, 'now').mockReturnValue(
      new Date('2026-12-17T10:00:00+07:00').getTime(),
    );

    // 1. Created > 3 days ago, target > 3 days away -> triggers 3-day offline Akademik warning
    const overdueFromCreation: pjApi.ScheduleChangeItem = {
      ...fixtures.DEMO_MY_SCHEDULE_CHANGES[0],
      id: 401,
      status: 'pending',
      notes: 'Mohon segera diproses untuk jadwal kelas.',
      created_at: '2026-12-13T09:00:00+07:00',
      expires_at: '2026-12-25T09:00:00+07:00',
    };

    // 2. Created today, but target start time (Dec 18 07:00) is within 3 days -> triggers 3-day offline Akademik warning
    const withinThreeDaysOfTarget: pjApi.ScheduleChangeItem = {
      ...fixtures.DEMO_MY_SCHEDULE_CHANGES[0],
      id: 402,
      status: 'pending',
      notes: 'Pindah besok pagi.',
      created_at: '2026-12-17T08:00:00+07:00',
      expires_at: '2026-12-18T07:00:00+07:00',
    };

    // 3. Pending on server payload, but target start time (Dec 17 07:00) already passed at Dec 17 10:00 -> effective status Kedaluwarsa
    const passedTargetPending: pjApi.ScheduleChangeItem = {
      ...fixtures.DEMO_MY_SCHEDULE_CHANGES[0],
      id: 403,
      status: 'pending',
      notes: 'Belum di-ACC sampai jam mulai lewat.',
      created_at: '2026-12-14T08:00:00+07:00',
      expires_at: '2026-12-17T07:00:00+07:00',
    };

    // 4. Created today and target > 3 days away -> normal warning only, no offline Akademik danger alert
    const normalPending: pjApi.ScheduleChangeItem = {
      ...fixtures.DEMO_MY_SCHEDULE_CHANGES[0],
      id: 404,
      status: 'pending',
      notes: 'Masih lama.',
      created_at: '2026-12-17T09:00:00+07:00',
      expires_at: '2026-12-24T07:00:00+07:00',
    };

    vi.spyOn(pjApi, 'fetchMyScheduleChanges').mockResolvedValue([
      overdueFromCreation,
      withinThreeDaysOfTarget,
      passedTargetPending,
      normalPending,
    ]);
    vi.spyOn(pjApi, 'fetchNotifications').mockResolvedValue([]);

    renderWithQuery(<PjHistoryPage />);

    const card401 = await screen.findByTestId('pj-history-card-401');
    const card401Alert = within(card401).getByRole('alert');
    expect(card401Alert.className).toContain('bg-warning-soft');
    expect(card401Alert.className).not.toContain('bg-danger-soft');
    expect(card401Alert.textContent).toContain(
      'belum disetujui Admin dalam jangka waktu 3 hari',
    );
    expect(card401Alert.textContent).toContain(
      'segera datang langsung (offline) ke bagian Akademik',
    );

    const card402 = screen.getByTestId('pj-history-card-402');
    expect(within(card402).getByRole('alert').textContent).toContain(
      'segera datang langsung (offline) ke bagian Akademik',
    );

    const card403 = screen.getByTestId('pj-history-card-403');
    expect(card403.textContent).toContain('Kedaluwarsa');
    expect(
      within(card403).queryByRole('button', { name: /Batalkan Pengajuan/i }),
    ).toBeNull();
    expect(within(card403).getByRole('alert').textContent).toContain(
      'telah kedaluwarsa karena belum disetujui Admin hingga melewati tanggal dan jam tujuan',
    );

    const card404 = screen.getByTestId('pj-history-card-404');
    expect(within(card404).queryByRole('alert')).toBeNull();
    expect(card404.textContent).toContain('Tenggat ACC hingga');
  });
});
