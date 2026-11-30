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
import * as adminApi from './api/adminScheduleChangesApi';
import { AdminScheduleApprovalsPage } from './pages/AdminScheduleApprovalsPage';

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <AdminScheduleApprovalsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function activateTab(tabName: RegExp) {
  const tab = screen.getByRole('tab', { name: tabName });
  fireEvent.mouseDown(tab, { button: 0, ctrlKey: false });
  fireEvent.click(tab);
}

describe('AdminScheduleApprovalsPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();

    vi.spyOn(adminApi, 'fetchAdminPjAssignments').mockResolvedValue(
      adminApi.DEMO_ADMIN_PJ_ASSIGNMENTS,
    );
    vi.spyOn(adminApi, 'fetchAdminScheduleChanges').mockImplementation(
      async (filters) => {
        if (filters?.is_merge_request) {
          return adminApi.DEMO_ADMIN_MERGE_REQUESTS;
        }
        return adminApi.DEMO_ADMIN_SCHEDULE_CHANGES;
      },
    );
    vi.spyOn(adminApi, 'fetchScheduleChangeSettings').mockResolvedValue(
      adminApi.DEMO_ADMIN_DEADLINE_SETTING,
    );
  });

  it('approves and rejects PJ assignment claims with mandatory rejection reason', async () => {
    const reviewPjSpy = vi
      .spyOn(adminApi, 'reviewAdminPjAssignment')
      .mockResolvedValue({
        ...adminApi.DEMO_ADMIN_PJ_ASSIGNMENTS[0],
        status: 'approved',
      });

    renderPage();

    await waitFor(() => {
      expect(screen.getByTestId('admin-pj-card-101')).toBeTruthy();
    });

    const card101 = screen.getByTestId('admin-pj-card-101');
    fireEvent.click(
      within(card101).getByRole('button', { name: /Setujui PJ/i }),
    );

    await waitFor(() => {
      expect(reviewPjSpy).toHaveBeenCalledWith(101, 'approved', undefined);
    });

    // Reject requires reason >= 5 chars
    fireEvent.click(within(card101).getByRole('button', { name: /Tolak/i }));
    const dialog = await screen.findByRole('dialog');

    fireEvent.click(
      within(dialog).getByRole('button', { name: /Kirim Penolakan/i }),
    );
    await waitFor(() => {
      expect(within(dialog).getByRole('alert').textContent).toContain(
        'minimal 5 karakter',
      );
    });

    fireEvent.change(within(dialog).getByLabelText(/Alasan Penolakan/i), {
      target: { value: 'Mahasiswa bukan anggota kelas 5B.' },
    });
    fireEvent.click(
      within(dialog).getByRole('button', { name: /Kirim Penolakan/i }),
    );

    await waitFor(() => {
      expect(reviewPjSpy).toHaveBeenCalledWith(
        101,
        'rejected',
        'Mahasiswa bukan anggota kelas 5B.',
      );
    });
  });

  it('approves normal schedule change and blocks merge approve while host_pj_status is pending', async () => {
    const reviewChangeSpy = vi
      .spyOn(adminApi, 'reviewAdminScheduleChange')
      .mockResolvedValue({
        ...adminApi.DEMO_ADMIN_SCHEDULE_CHANGES[0],
        status: 'approved',
      });

    renderPage();

    // Switch to Perubahan Jadwal tab
    await waitFor(() => {
      expect(screen.getByTestId('admin-pj-card-101')).toBeTruthy();
    });
    activateTab(/Perubahan Jadwal/i);

    const card501 = await screen.findByTestId('admin-change-card-501');
    fireEvent.click(
      within(card501).getByRole('button', { name: /Setujui \(ACC\)/i }),
    );
    await waitFor(() => {
      expect(reviewChangeSpy).toHaveBeenCalledWith(501, 'approved', undefined);
    });

    // Switch to Penggabungan Kelas tab
    activateTab(/Penggabungan Kelas/i);

    const pendingHostCard = await screen.findByTestId('admin-change-card-601');
    expect(
      within(pendingHostCard).getByText(
        /Menunggu persetujuan PJ kelas penghuni terlebih dahulu/i,
      ),
    ).toBeTruthy();
    expect(
      (
        within(pendingHostCard).getByRole('button', {
          name: /Setujui Gabung/i,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);

    const readyMergeCard = screen.getByTestId('admin-change-card-602');
    const approveReadyBtn = within(readyMergeCard).getByRole('button', {
      name: /Setujui Gabung/i,
    }) as HTMLButtonElement;
    expect(approveReadyBtn.disabled).toBe(false);

    fireEvent.click(approveReadyBtn);
    await waitFor(() => {
      expect(reviewChangeSpy).toHaveBeenCalledWith(602, 'approved', undefined);
    });
  });

  it('validates deadline business days (1-30) with Zod before calling PATCH settings', async () => {
    const updateSettingsSpy = vi
      .spyOn(adminApi, 'updateScheduleChangeSettings')
      .mockResolvedValue({
        approval_deadline_business_days: 5,
        updated_at: '2026-11-30T15:00:00+07:00',
        updated_by: { id: 1, name: 'Admin Akademik' },
      });

    renderPage();

    await waitFor(() => {
      expect(screen.getByText(/3 Hari Kerja/i)).toBeTruthy();
    });

    activateTab(/Pengaturan Batas Hari/i);

    const daysInput = await screen.findByLabelText(
      /Batas Hari Kerja Persetujuan/i,
    );

    // Invalid > 30
    fireEvent.change(daysInput, { target: { value: '35' } });
    fireEvent.click(
      screen.getByRole('button', { name: /Simpan Pengaturan Batas Hari/i }),
    );

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toMatch(
        /maksimal 30 hari kerja/i,
      );
    });
    expect(updateSettingsSpy).not.toHaveBeenCalled();

    // Valid value 5
    fireEvent.change(daysInput, { target: { value: '5' } });
    fireEvent.click(
      screen.getByRole('button', { name: /Simpan Pengaturan Batas Hari/i }),
    );

    await waitFor(() => {
      expect(updateSettingsSpy).toHaveBeenCalledWith(5);
    });
  });
});
