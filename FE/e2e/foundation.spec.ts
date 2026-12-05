import { expect, test } from '@playwright/test';

test('the built SPA boots and handles navigation without a backend', async ({
  page,
  baseURL,
}) => {
  const externalRequests: string[] = [];
  if (!baseURL) {
    throw new Error('The Playwright base URL must be configured.');
  }

  await page.route('**/api/v1/auth/me', async (route) => {
    const pagePathname = new URL(page.url()).pathname;
    const role = pagePathname.startsWith('/admin') ? 'super_admin' : 'student';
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
          organization: null,
        },
      }),
    });
  });

  const expectedOrigin = new URL(baseURL).origin;
  const localApiOrigin = 'http://localhost:8000';

  page.on('request', (request) => {
    const url = new URL(request.url());
    const isAllowedLocalApi =
      url.origin === localApiOrigin &&
      (url.pathname.startsWith('/api/') ||
        url.pathname.startsWith('/sanctum/'));

    if (
      url.protocol.startsWith('http') &&
      url.origin !== expectedOrigin &&
      !isAllowedLocalApi
    ) {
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
    page.getByRole('heading', { name: /Matriks Mind Mapping \(37 Ruangan\)/i }),
  ).toBeVisible();

  // Trigger invalid placement (room conflict on SENIN Room 1 Pos 1) and verify floating rejection alert
  await page
    .getByText('Praktikum Jaringan & Sistem Tertanam', { exact: true })
    .click();
  await page.getByRole('button', { name: 'Tempatkan di Slot Ini' }).click();
  await expect(page.getByTestId('floating-rejection-alert')).toBeVisible();

  // Trigger break split confirmation (5 SKS at SENIN Room 3 Pos 4 -> 3 SKS + 2 SKS) using the still-open modal
  await page.getByLabel('Ruangan (1–37)').selectOption('3');
  await page.getByLabel(/Pos Awal/i).selectOption('4');
  await page.getByRole('button', { name: 'Tempatkan di Slot Ini' }).click();
  await expect(
    page.getByRole('heading', { name: 'Pilih Penanganan Jam Istirahat' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Ya, pecah' }).click();
  await expect(page.getByText('(1/2) Terpisah')).toBeVisible();
  await expect(page.getByText('(2/2) Terpisah')).toBeVisible();

  expect(externalRequests).toEqual([]);
});
