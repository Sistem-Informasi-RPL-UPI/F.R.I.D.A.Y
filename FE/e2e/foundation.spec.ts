import { dismissTour, mockSchedule } from './schedule';
import { expect, test } from '@playwright/test';
import { loadInitialState } from '../src/shared/jadwal/initialState.fixtures';

test.beforeEach(async ({ page }) => {
  await dismissTour(page);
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
});

test('retired standalone pages show the 404 fallback', async ({ page }) => {
  const retiredRoutes = [
    '/dashboard',
    '/facilities',
    '/loans',
    '/scheduling',
    '/mind-mapping',
    '/design-system',
  ];

  for (const path of retiredRoutes) {
    await page.goto(path);
    await expect(
      page.getByRole('heading', { name: 'Halaman tidak ditemukan' }),
    ).toBeVisible();
    await expect(page.getByRole('banner')).toHaveCount(0);
  }
});

test('admin room loans shows error, retries, then shows empty results', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  let failRequest = true;
  await page.route('**/api/v1/admin/room-loans', (route) =>
    route.fulfill({
      status: failRequest ? 503 : 200,
      json: failRequest
        ? { message: 'Layanan sementara tidak tersedia' }
        : { data: [] },
    }),
  );

  await page.goto('/admin/peminjaman-ruangan');
  const error = page.getByRole('heading', {
    name: 'Peminjaman dan arsip Ormawa gagal dimuat',
  });
  const empty = page.getByRole('heading', {
    name: 'Tidak ada pengajuan yang cocok',
  });
  await expect(error).toBeVisible({ timeout: 12_000 });
  await expect(empty).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: testInfo.outputPath('admin-gagal-muat.png') });

  failRequest = false;
  await page.getByRole('button', { name: 'Coba lagi', exact: true }).click();
  await expect(empty).toBeVisible();
  await expect(error).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('admin-data-kosong.png') });
});

test('matrix shows loading until generation completes and allows undo', async ({
  page,
}) => {
  await mockSchedule(page);
  let releaseSave!: () => void;
  const saveGate = new Promise<void>((resolve) => {
    releaseSave = resolve;
  });
  await page.route('**/api/v1/jadwal/sync', async (route) => {
    const { courses } = route.request().postDataJSON();
    await saveGate;
    await route.fulfill({ json: { data: { scheduled_courses: courses } } });
  });
  await page.route('**/sanctum/csrf-cookie', (route) =>
    route.fulfill({ status: 204 }),
  );
  let releaseWorker!: () => void;
  const gate = new Promise<void>((resolve) => {
    releaseWorker = resolve;
  });
  await page.route('**/generateSchedule.worker-*.js', async (route) => {
    await gate;
    await route.continue();
  });
  await page.goto('/admin/jadwal/matriks');
  const generate = page.getByRole('button', {
    name: 'Generate Jadwal Otomatis',
  });
  await expect(page.getByTestId('slot-SENIN-1-1')).toContainText('RL301');
  const saveRequest = page.waitForRequest('**/api/v1/jadwal/sync');
  await generate.click();
  const spinner = page.getByText('Sedang menyusun jadwal perkuliahan…');
  try {
    await expect(spinner).toBeVisible();
    await expect(page.locator('button[aria-busy="true"]')).toBeDisabled();
  } finally {
    releaseWorker();
  }
  try {
    await saveRequest;
    await expect(spinner).toBeVisible();
    await expect(page.getByText('Generate Jadwal Selesai')).toHaveCount(0);
  } finally {
    releaseSave();
  }
  await expect(page.getByTestId('slot-RABU-27-7')).toContainText('TK402');
  await expect(spinner).toHaveCount(0);
  await expect(page.getByText('Generate Jadwal Selesai')).toBeVisible();
  await expect(generate).toBeEnabled();
  await page.getByRole('button', { name: 'Undo (Ctrl+Z)' }).click();
  await expect(page.getByTestId('slot-RABU-27-7')).not.toContainText('TK402');
});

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
  const expectedOrigin = new URL(baseURL).origin;

  page.on('request', (request) => {
    const url = new URL(request.url());

    if (url.protocol.startsWith('http') && url.origin !== expectedOrigin) {
      externalRequests.push(request.url());
    }
  });

  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'SIPPP', exact: true }),
  ).toBeVisible();

  await page.goto('/unknown');
  await expect(
    page.getByRole('heading', { name: 'Halaman tidak ditemukan' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Kembali ke beranda' }).click();
  await expect(
    page.getByRole('heading', { name: 'SIPPP', exact: true }),
  ).toBeVisible();

  // Verify multi-page Admin navigation, conflict floating alert, and break-split dialog (PRD Section 11)
  await page.goto('/admin/dosen');
  await expect(
    page.getByText('Master Data & Kelola Dosen', { exact: true }),
  ).toBeVisible();

  await page.getByRole('link', { name: /Penjadwalan & Mind Mapping/i }).click();
  await page.getByRole('link', { name: /Matriks Mind Mapping/i }).click();
  await expect(
    page.getByRole('heading', { name: /Matriks Mind Mapping \(47 Ruangan\)/i }),
  ).toBeVisible();

  // Trigger invalid placement (room conflict on SENIN Room 1 Pos 1) and verify floating rejection alert
  await page
    .getByText('Praktikum Jaringan & Sistem Tertanam', { exact: true })
    .click();
  await page.getByRole('button', { name: 'Tempatkan di Slot Ini' }).click();
  await expect(page.getByTestId('floating-rejection-alert')).toBeVisible();

  // Trigger break split confirmation (5 SKS at SENIN Room 3 Pos 4 -> 3 SKS + 2 SKS) using the still-open modal
  await page.getByLabel('Ruangan (1–48)').click();
  await page.getByRole('option', { name: /B\.02\.007/ }).click();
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
  const fiveSks = afternoon.locator('[draggable]');
  const original = (await fiveSks.boundingBox())!;
  await fiveSks.hover();
  await page.mouse.down();
  await page.mouse.move(original.x + original.width + 60, original.y + 40);
  const preview = page.locator('.mx-drag-preview');
  await expect(preview).toContainText('5 SKS');
  expect(await preview.boundingBox()).toMatchObject({
    width: original.width,
    height: original.height,
  });
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await page.keyboard.press('Control+z');
  await expect(afternoon).not.toContainText('TK402');
  await expect(parked).toBeVisible();

  expect(externalRequests).toEqual([]);
});

test('matrix loads once and keeps headers aligned when jumping across the grid', async ({
  page,
}) => {
  const data = loadInitialState();
  data.courses = data.courses.map((course) =>
    course.kode === 'GD201'
      ? { ...course, segments: [{ day: 'JUMAT', room: 25, pos: 7, len: 3 }] }
      : course,
  );
  let loads = 0;
  await page.route('**/api/v1/jadwal', (route) => {
    loads++;
    return route.fulfill({ json: { data } });
  });
  await page.goto('/admin/jadwal/matriks');
  const grid = page.locator('.mx-main-grid');
  const target = page.getByTestId('slot-JUMAT-25-7');
  await expect(target).toContainText('GD201');
  await expect(target).not.toBeInViewport();
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await grid.evaluate((el) => el.scrollTo(0, 0));
    const input = page.getByLabel('Cari di Matriks Mind Mapping');
    await input.fill('GD201');
    await input.press('Enter');
    await expect(target).toBeInViewport({ ratio: 0.8 });
    await expect
      .poll(() =>
        target.evaluate((cell) => {
          const table = cell.closest('table')!;
          const container = table.parentElement!.getBoundingClientRect();
          const header = table.tHead!.getBoundingClientRect();
          const rail = cell
            .parentElement!.querySelector('th')!
            .getBoundingClientRect();
          const slot = cell.getBoundingClientRect();
          return (
            Math.abs(header.top - container.top) < 2 &&
            Math.abs(rail.left - container.left) < 2 &&
            slot.top >= header.bottom &&
            slot.left >= rail.right - 1
          );
        }),
      )
      .toBe(true);
  }
  expect(loads).toBe(1);
});

test('shows the parked card alongside a conflict warning during a drag', async ({
  page,
}) => {
  await mockSchedule(page);
  await page.setViewportSize({ width: 1440, height: 1600 });
  await page.goto('/admin/jadwal/matriks');
  const parked = page
    .locator('[data-matrix-parking] [draggable]')
    .filter({ hasText: 'TK402' });
  await parked.hover();
  const original = (await parked.boundingBox())!;
  await page.mouse.down();
  await page.getByTestId('slot-SENIN-1-1').hover();
  const preview = page.locator('.mx-drag-preview');
  await expect(preview).toContainText('Praktikum Jaringan & Sistem Tertanam');
  await expect(preview).toContainText('5B (5 SKS)');
  await expect(preview).toContainText('Budi Santoso');
  const alert = page.getByTestId('floating-rejection-alert');
  await expect(alert).toBeVisible();
  const card = (await preview.boundingBox())!;
  expect(card).toMatchObject({
    width: original.width,
    height: original.height,
  });
  const warning = (await alert.boundingBox())!;
  expect(
    card.x + card.width <= warning.x ||
      warning.x + warning.width <= card.x ||
      card.y + card.height <= warning.y ||
      warning.y + warning.height <= card.y,
  ).toBe(true);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(preview).toHaveCount(0);
});

test('keeps a course in hand while scrolling to a distant room', async ({
  page,
}) => {
  await mockSchedule(page);
  await page.route('**/api/v1/jadwal/sync', (route) =>
    route.fulfill({ status: 204 }),
  );
  await page.route('**/sanctum/csrf-cookie', (route) =>
    route.fulfill({ status: 204 }),
  );
  await page.goto('/admin/jadwal/matriks');
  const grid = page.locator('.mx-main-grid');
  const source = page.getByTestId('slot-SENIN-1-1').locator('[draggable]');
  await expect(source).toContainText('RL301');
  await grid.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const box = (await grid.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const left = () => grid.evaluate((el) => el.scrollLeft);
  const top = () => grid.evaluate((el) => el.scrollTop);
  await source.hover({ position: { x: 38, y: 52 } });
  const original = (await source.boundingBox())!;
  await page.mouse.down();
  await page.mouse.move(x, y, { steps: 4 });
  const preview = page.locator('.mx-drag-preview');
  await expect(preview).toContainText(
    'Kualitas, Verifikasi, dan Validasi Perangkat Lunak',
  );
  await expect(preview).toContainText('RL301 • 5A (3 SKS)');
  await expect(preview).toContainText('Siti Rahmawati');
  await expect(preview).toHaveCSS('pointer-events', 'none');
  await expect
    .poll(async () => {
      const card = (await preview.boundingBox())!;
      return Math.max(Math.abs(x - card.x - 38), Math.abs(y - card.y - 52));
    })
    .toBeLessThan(2);
  await page.mouse.wheel(0, 160);
  await expect.poll(top).toBeGreaterThan(100);
  await page.keyboard.down('Shift');
  await page.mouse.wheel(0, 400);
  await page.keyboard.up('Shift');
  await expect.poll(left).toBeGreaterThan(300);
  await page.mouse.move(box.x + box.width + 4, y);
  await expect.poll(left).toBeGreaterThan(1200);
  await expect(preview).toBeInViewport({ ratio: 1 });
  expect(await preview.boundingBox()).toMatchObject({
    width: original.width,
    height: original.height,
  });
  await page.mouse.move(x, box.y + box.height - 18);
  await expect.poll(top).toBeGreaterThan(300);
  await page.mouse.move(x, box.y + 10);
  await expect.poll(top).toBe(0);
  await page.mouse.move(x, y);
  const target = page.getByTestId('slot-SENIN-12-1');
  const targetBox = (await target.boundingBox())!;
  await page.keyboard.down('Shift');
  await page.mouse.wheel(0, Math.round(targetBox.x + targetBox.width / 2 - x));
  await page.keyboard.up('Shift');
  await expect(target).toBeInViewport({ ratio: 1 });
  const dest = (await target.boundingBox())!;
  await page.mouse.move(dest.x + dest.width / 2, dest.y + dest.height / 2);
  await expect(target).toHaveClass(/ds-matrix-slot--valid/);
  await expect(preview).toHaveAttribute(
    'data-destination',
    'Tujuan · SENIN · B.05.001 · Pos 1',
  );
  await page.mouse.up();
  await expect(target).toContainText('RL301');
  await expect(page.locator('.mx-drag-preview')).toHaveCount(0);
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.mouse.down();
  await page.mouse.move(box.x + 10, y);
  const before = await left();
  await expect.poll(left).toBeLessThan(before - 150);
  await page.keyboard.press('Escape');
  await expect(page.locator('.mx-drag-preview')).toHaveCount(0);
  const stopped = await left();
  await page.mouse.up();
  await expect(target).toContainText('RL301');
  await expect(grid.locator('.ds-matrix-slot--valid')).toHaveCount(0);
  expect(await left()).toBe(stopped);
});
