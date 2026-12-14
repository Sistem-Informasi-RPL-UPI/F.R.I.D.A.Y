import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { JadwalProvider } from '../../shared/jadwal';
import { authQueryKey, type AuthUser } from '../auth';
import * as roomLoansApi from './api/adminRoomLoansApi';
import * as adminApi from './api/adminScheduleChangesApi';
import { AdminScheduleApprovalsPage } from './pages/AdminScheduleApprovalsPage';

function renderPage(user?: AuthUser) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  if (user) {
    client.setQueryData(authQueryKey, user);
  }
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

  it('displays Monitoring Jadwal Ormawa for sarpras role instead of PJ class schedules', async () => {
    const fetchChangesSpy = vi.spyOn(adminApi, 'fetchAdminScheduleChanges');
    const fetchLoansSpy = vi
      .spyOn(roomLoansApi, 'fetchAdminRoomLoans')
      .mockResolvedValue([
        {
          id: 501,
          user_id: 30,
          room_id: 2,
          event_name: 'Musyawarah Besar HIMARPL 2026',
          organization_name: 'HIMARPL UPI',
          pic_name: 'Alya Putri',
          pic_phone: '081234567890',
          purpose: 'Musyawarah tahunan himpunan',
          event_description: null,
          booking_date: '2026-12-20',
          booking_dates: ['2026-12-20'],
          day_of_week: 7,
          day_name: 'Minggu',
          start_time: '08:00',
          end_time: '12:00',
          time_input_mode: 'manual',
          start_at: '2026-12-20T08:00:00+07:00',
          end_at: '2026-12-20T12:00:00+07:00',
          attendee_count: 80,
          status: 'awaiting_item_return',
          status_label: 'Menunggu Pengembalian',
          execution_status: 'upcoming',
          is_holding_slot: true,
          has_items: true,
          all_items_returned: false,
          revision_note: null,
          rejection_reason: null,
          notes: null,
          final_document_submitted_at: null,
          archived_at: null,
          items_returned_at: null,
          expires_at: null,
          reviewed_at: null,
          created_at: '2026-12-10T08:00:00+07:00',
          room: {
            id: 2,
            code: 'AUD-1',
            short_code: 'AUD.01',
            name: 'Auditorium UPI',
            building_name: 'Gedung Utama',
            floor: 1,
            capacity: 150,
            room_type: 'auditorium',
          },
          items: [],
          user: { id: 30, name: 'HIMARPL UPI' },
          reviewer: null,
          archived_by: null,
          documents: [],
        },
      ]);

    const sarprasUser: AuthUser = {
      id: 9,
      name: 'Admin Sarpras',
      email: 'sarpras@friday.upi.edu',
      role: 'sarpras',
      nim_nip: '198001012010121001',
      phone: null,
      is_active: true,
      profile_completed_at: '2026-01-01T00:00:00Z',
      organization: null,
      active_pj_assignment: null,
      active_pj_assignments: [],
    };

    renderPage(sarprasUser);

    expect(
      screen.getByRole('heading', { name: /Monitoring Jadwal Ormawa/i }),
    ).toBeTruthy();
    expect(
      await screen.findByText('Musyawarah Besar HIMARPL 2026'),
    ).toBeTruthy();
    expect(screen.getByText('HIMARPL UPI')).toBeTruthy();
    expect(fetchLoansSpy).toHaveBeenCalledTimes(1);
    expect(fetchChangesSpy).not.toHaveBeenCalled();

    activateTab(/Denah & Okupansi Ruangan/i);
    await waitFor(() => {
      expect(
        screen.getByRole('tabpanel', { name: /Denah & Okupansi Ruangan/i }),
      ).toBeTruthy();
    });
  });
});
