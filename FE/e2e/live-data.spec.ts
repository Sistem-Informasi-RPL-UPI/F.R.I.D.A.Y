import { expect, test, type Page } from '@playwright/test';
import { dismissTour, mockSchedule } from './schedule';

async function signIn(page: Page, role: string) {
  await dismissTour(page);
  await mockSchedule(page);
  await page.route('**/api/v1/auth/me', (route) =>
    route.fulfill({
      json: {
        data: {
          id: 71,
          name: 'Pengguna Server',
          email: 'server@example.edu',
          role,
          is_active: true,
          profile_completed_at: '2026-01-01T00:00:00Z',
          email_verified_at: '2026-01-01T00:00:00Z',
        },
      },
    }),
  );
  await page.addInitScript(() => {
    localStorage.setItem(
      'friday_peminjaman_barang_v1',
      JSON.stringify({ items: [], records: [{ itemName: 'Transaksi basi' }] }),
    );
  });
}

test('same-origin student history uses the scoped API even when organizer differs', async ({
  page,
}) => {
  await signIn(page, 'student');
  await page.route('**/api/v1/loans/rooms', (route) =>
    route.fulfill({
      json: {
        data: [
          {
            id: 41,
            room_id: 8,
            purpose: 'Diskusi dari server',
            notes: 'Penanggung jawab: Ketua kelas',
            status: 'approved',
            start_at: '2026-12-04 09:00:00',
            end_at: '2026-12-04 11:00:00',
            attendee_count: 12,
            room: {
              code: 'B.03.002',
              name: 'Ruang diskusi',
              floor: 3,
              building: { code: 'GD-B' },
            },
          },
        ],
      },
    }),
  );
  await page.goto('/pj/riwayat-peminjaman');
  await expect(page.getByText('Diskusi dari server')).toBeVisible();
  await expect(page.getByText('Transaksi basi')).toHaveCount(0);
});

test('admin reviews only standalone items and refreshes status from the server', async ({
  page,
}) => {
  await signIn(page, 'super_admin');
  let approved = false;
  await page.route('**/sanctum/csrf-cookie', (route) =>
    route.fulfill({ status: 204 }),
  );
  await page.route('**/api/v1/facilities/items', (route) =>
    route.fulfill({ json: { data: [] } }),
  );
  await page.route('**/api/v1/admin/room-loans', (route) =>
    route.fulfill({
      json: {
        data: [
          {
            id: 87,
            organization_name: 'Unit Seni',
            event_name: 'Pameran',
            booking_date: '2026-12-02',
            status: 'awaiting_final_document',
            status_label: 'Menunggu dokumen',
            documents: [],
            items: [
              {
                id: 57,
                item_id: 9,
                item_code: 'A9',
                item_name: 'Layar pameran',
                quantity: 1,
                status: 'reserved',
              },
            ],
          },
        ],
      },
    }),
  );
  await page.route('**/api/v1/loans/items', (route) =>
    route.fulfill({
      json: {
        data: [
          { id: 57, room_loan_id: 87 },
          {
            id: 82,
            room_loan_id: null,
            item_id: 12,
            item: { code: 'M1', name: 'Mikrofon acara' },
            quantity: 2,
            user: { name: 'Pemohon' },
            status: approved ? 'borrowed' : 'pending',
            purpose: 'Diskusi',
            borrowed_at: '2026-12-02T07:00:00Z',
            due_at: '2026-12-02T09:00:00Z',
            created_at: '2026-12-01T12:00:00Z',
          },
        ],
      },
    }),
  );
  await page.route('**/api/v1/loans/items/82/review', async (route) => {
    expect(route.request().method()).toBe('POST');
    expect(route.request().postDataJSON()).toEqual({ decision: 'approved' });
    approved = true;
    await route.fulfill({ json: { data: { id: 82, status: 'borrowed' } } });
  });
  await page.goto('/admin/peminjaman-barang');
  await expect(page.getByText('Layar pameran')).toHaveCount(1);
  await expect(page.getByText('Transaksi basi')).toHaveCount(0);
  await expect(
    page.getByRole('link', { name: 'Lihat pengajuan' }),
  ).toHaveAttribute('href', /loan=87/);
  await page.getByRole('button', { name: 'Setujui', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Tandai Dikembalikan' }),
  ).toBeVisible();
  expect(approved).toBe(true);
});

test('admin notification errors never create sample notifications', async ({
  page,
}) => {
  await signIn(page, 'super_admin');
  let failed = true;
  await page.route('**/api/v1/notifications', (route) =>
    route.fulfill(
      failed
        ? { status: 503, json: { message: 'Unavailable' } }
        : { json: { data: [] } },
    ),
  );
  await page.goto('/admin/notifikasi');
  await expect(page.getByText('Notifikasi gagal dimuat')).toBeVisible({
    timeout: 15000,
  });
  failed = false;
  await page.getByRole('button', { name: /coba lagi/i }).click();
  await expect(page.getByText('Belum ada notifikasi')).toBeVisible();
});
