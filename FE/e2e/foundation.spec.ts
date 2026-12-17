import { mockSchedule } from './schedule';
import { expect, test } from '@playwright/test';

test('the built SPA boots and handles navigation without a backend', async ({
  page,
  baseURL,
}) => {
  const externalRequests: string[] = [];
  if (!baseURL) {
    throw new Error('The Playwright base URL must be configured.');
  }

  await mockSchedule(page);
  await page.route('**/api/v1/jadwal/sync', (route) =>
    route.fulfill({ status: 204 }),
  );
  await page.route('**/sanctum/csrf-cookie', (route) =>
    route.fulfill({ status: 204 }),
  );
  await page.route('**/api/v1/auth/me', async (route) => {
    const referer = route.request().headers().referer ?? '';
    const role = referer.includes('/admin') ? 'super_admin' : 'student';
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          id: 1,
          name: 'Test User',
          email: 'student@example.edu',
          role,
          nim_nip: null,
          phone: null,
          is_active: true,
          email_verified_at: '2026-01-01T00:00:00.000Z',
          activated_at: '2026-01-01T00:00:00.000Z',
          profile_completed_at: '2026-01-01T00:00:00.000Z',
          organization: null,
        },
      }),
    });
  });

  const expectedOrigin = new URL(baseURL).origin;

  page.on('request', (request) => {
    const url = new URL(request.url());

    if (url.protocol.startsWith('http') && url.origin !== expectedOrigin) {
      externalRequests.push(request.url());
    }
  });

  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'FRIDAY', exact: true }),
  ).toBeVisible();

  await page.goto('/unknown');
  await expect(
    page.getByRole('heading', { name: 'Page not found' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Return home' }).click();
  await expect(
    page.getByRole('heading', { name: 'FRIDAY', exact: true }),
  ).toBeVisible();

  // Verify multi-page Admin navigation, conflict floating alert, and break-split dialog (PRD Section 11)
  await page.goto('/admin/dosen');
  await expect(
    page.getByRole('heading', { name: 'Kelola Dosen' }),
  ).toBeVisible();

  await page.getByRole('link', { name: /Penjadwalan & Mind Mapping/i }).click();
  await page.getByRole('link', { name: /Matriks Mind Mapping/i }).click();
  await expect(
    page.getByRole('heading', { name: /Matriks Mind Mapping \(48 Ruangan\)/i }),
  ).toBeVisible();

  // Trigger invalid placement (room conflict on SENIN Room 1 Pos 1) and verify floating rejection alert
  await page
    .getByText('Praktikum Jaringan & Sistem Tertanam', { exact: true })
    .click();
  await page.getByRole('button', { name: 'Tempatkan di Slot Ini' }).click();
  await expect(page.getByTestId('floating-rejection-alert')).toBeVisible();

  // Trigger break split confirmation (5 SKS at SENIN Room 3 Pos 4 -> 3 SKS + 2 SKS) using the still-open modal
  await page.getByLabel('Ruangan (1–48)').click();
  await page.getByRole('option', { name: /^#3 / }).click();
  await page.getByLabel(/Pos Awal/i).click();
  await page.getByRole('option', { name: 'Pos 4', exact: true }).click();
  await page.getByRole('button', { name: 'Tempatkan di Slot Ini' }).click();
  await expect(
    page.getByRole('heading', { name: 'Pilih Penanganan Jam Istirahat' }),
  ).toBeVisible();
  const sync = page.waitForRequest('**/api/v1/jadwal/sync');
  await page.getByRole('button', { name: 'Ya, pecah' }).click();
  await expect(page.getByText('(1/2) Terpisah')).toBeVisible();
  await expect(page.getByText('(2/2) Terpisah')).toBeVisible();

  expect((await sync).postDataJSON()).toMatchObject({
    dosen: expect.any(Array),
    pengaturanWaktu: expect.any(Object),
    courses: expect.arrayContaining([
      expect.objectContaining({
        kode: 'TK402',
        segments: [
          expect.objectContaining({ day: 'SENIN', room: 3, pos: 4, len: 3 }),
          expect.objectContaining({ day: 'SENIN', room: 3, pos: 7, len: 2 }),
        ],
      }),
    ]),
  });

  // Undo the split, then move the same class from parking by drag and drop.
  await page.keyboard.press('Control+z');
  const parked = page.getByText('Praktikum Jaringan & Sistem Tertanam', {
    exact: true,
  });
  await expect(parked).toBeVisible();
  const afternoon = page.getByTestId('slot-SENIN-3-7');
  await page.setViewportSize({ width: 1600, height: 2400 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page
    .locator('[draggable=true]')
    .filter({ has: parked })
    .dragTo(afternoon);
  await expect(afternoon).toContainText('TK402');
  await expect(afternoon).toHaveAttribute('rowspan', '5');
  await page.keyboard.press('Control+z');
  await expect(afternoon).not.toContainText('TK402');
  await expect(parked).toBeVisible();

  expect(externalRequests).toEqual([]);
});
