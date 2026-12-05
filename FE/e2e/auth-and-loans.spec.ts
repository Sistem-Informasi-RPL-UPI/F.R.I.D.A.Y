import { expect, test } from '@playwright/test';

const studentUser = {
  id: 2,
  name: 'Mahasiswa Uji',
  email: 'mahasiswa@upi.edu',
  role: 'student',
  nim_nip: '2300001',
  phone: null,
  is_active: true,
  email_verified_at: '2026-01-01T00:00:00.000Z',
  activated_at: '2026-01-01T00:00:00.000Z',
  organization: null,
};

test('login page validates empty inputs, toggles password visibility, and shows Google login notice', async ({
  page,
}) => {
  await page.route('**/api/v1/auth/me', async (route) => {
    await route.fulfill({
      status: 401,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'Unauthenticated.' }),
    });
  });

  await page.goto('/login');
  await expect(
    page.getByRole('heading', { name: 'Login Akun UPI' }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Masuk' }).click();
  await expect(
    page.getByText('Masukkan alamat email yang valid.'),
  ).toBeVisible();
  await expect(page.getByText('Kata sandi wajib diisi.')).toBeVisible();

  const passwordInput = page.locator('#login-password');
  await passwordInput.fill('rahasia123');
  await expect(passwordInput).toHaveAttribute('type', 'password');

  await page.getByRole('button', { name: 'Tampilkan kata sandi' }).click();
  await expect(passwordInput).toHaveAttribute('type', 'text');

  await page.getByRole('button', { name: /Login dengan Google/i }).click();
  await expect(
    page.getByText(
      'Login dengan Google belum tersedia. Silakan gunakan email dan kata sandi.',
    ),
  ).toBeVisible();
});

test('student logs in through Sanctum flow and is blocked from admin routes (RBAC)', async ({
  page,
}) => {
  let authenticated = false;

  await page.route('**/sanctum/csrf-cookie', async (route) => {
    await route.fulfill({ status: 204, body: '' });
  });

  await page.route('**/api/v1/auth/login', async (route) => {
    authenticated = true;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: studentUser }),
    });
  });

  await page.route('**/api/v1/auth/me', async (route) => {
    if (!authenticated) {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Unauthenticated.' }),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: studentUser }),
    });
  });

  await page.goto('/login');
  await page.locator('#login-email').fill('mahasiswa@upi.edu');
  await page.locator('#login-password').fill('password123');
  await page.getByRole('button', { name: 'Masuk' }).click();

  await expect(
    page.getByRole('heading', { name: 'FRIDAY', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: /Halo, Alya Rahmadani/i }),
  ).toBeVisible();

  await page.goto('/admin/dosen');
  await expect(
    page.getByRole('heading', { name: 'Akses tidak diizinkan' }),
  ).toBeVisible();
});

test('student navigates 2-step campus map and floor plan tabs in Peminjaman Ruangan', async ({
  page,
}) => {
  await page.route('**/api/v1/auth/me', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: studentUser }),
    });
  });

  await page.route('**/api/v1/facilities/rooms', async (route) => {
    await route.fulfill({
      status: 401,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'Fallback to local reference' }),
    });
  });

  await page.route('**/api/v1/loans/rooms', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: [] }),
    });
  });

  await page.goto('/peminjaman-ruangan');
  await expect(
    page
      .getByRole('main')
      .getByRole('heading', { level: 2, name: 'Peminjaman Ruangan' }),
  ).toBeVisible();

  await expect(page.getByTestId('map-building-A')).toBeVisible();
  await expect(page.getByTestId('map-building-B')).toBeVisible();
  await expect(page.getByTestId('map-building-E')).toBeVisible();

  await page.getByTestId('map-building-B').click();
  await page
    .getByRole('button', { name: /Lihat Ruangan \(Gedung B\)/i })
    .click();

  await expect(
    page.getByRole('heading', {
      name: /Daftar Ruangan — Gedung B, Lantai 2/i,
    }),
  ).toBeVisible();

  await page.getByTestId('floor-tab-3').click();
  await expect(
    page.getByRole('heading', {
      name: /Daftar Ruangan — Gedung B, Lantai 3/i,
    }),
  ).toBeVisible();
});
