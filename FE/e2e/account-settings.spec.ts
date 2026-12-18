import { expect, test } from '@playwright/test';
import { mockSchedule } from './schedule';

test.beforeEach(async ({ page }) => {
  await mockSchedule(page);
});

const accountRoles = [
  { role: 'student', portal: 'pj', home: '/pj', field: 'Program Studi' },
  {
    role: 'pj_mata_kuliah',
    portal: 'pj',
    home: '/pj/jadwal',
    field: 'Program Studi',
  },
  {
    role: 'organization',
    portal: 'organisasi',
    home: '/organisasi',
    field: 'Kode Organisasi',
  },
  {
    role: 'organisasi',
    portal: 'organisasi',
    home: '/organisasi',
    field: 'Kode Organisasi',
  },
  {
    role: 'sarpras',
    portal: 'admin',
    home: '/admin/dashboard',
    field: 'NIP (Opsional)',
  },
  {
    role: 'arsip',
    portal: 'arsip',
    home: '/arsip/dashboard',
    field: 'NIP (Opsional)',
  },
  {
    role: 'admin',
    portal: 'admin',
    home: '/admin/dashboard',
    field: 'NIP (Opsional)',
  },
] as const;

for (const { role, portal, home, field } of accountRoles) {
  test(`${role} opens the correct home and shared account settings`, async ({
    page,
  }) => {
    await page.route('**/api/v1/auth/me', (route) =>
      route.fulfill({
        json: {
          data: {
            id: 1,
            name: 'Test User',
            email: 'user@example.edu',
            nim_nip: null,
            phone: null,
            role,
            is_active: true,
            email_verified_at: '2026-01-01T00:00:00.000Z',
            profile_completed_at: '2026-01-01T00:00:00.000Z',
          },
        },
      }),
    );
    await page.route('**/api/v1/auth/study-programs', (route) =>
      route.fulfill({ json: { data: [] } }),
    );

    await page.goto('/');
    await expect(page).toHaveURL(home);

    await page.goto('/pengaturan-akun');
    await expect(page).toHaveURL(new RegExp(`/${portal}/pengaturan-akun$`));
    await expect(
      page.getByRole('complementary', { name: /Sidebar Navigasi/ }),
    ).toBeVisible();

    const biodata = page.getByRole('tab', { name: 'Biodata profil' });
    const security = page.getByRole('tab', { name: 'Keamanan kata sandi' });
    await expect(biodata).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByLabel(field, { exact: false })).toBeVisible();
    await security.click();
    await expect(
      page.getByRole('heading', { name: 'Ubah Kata Sandi' }),
    ).toBeVisible();

    await page.goto(`/${portal}/ubah-kata-sandi`);
    await expect(page).toHaveURL(
      new RegExp(`/${portal}/pengaturan-akun\\?tab=keamanan$`),
    );
    await expect(security).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('button', { name: 'Batal' }).click();
    await expect(biodata).toHaveAttribute('aria-selected', 'true');
  });
}

test('admin account settings save biodata and open security from the legacy route', async ({
  page,
}) => {
  const profile = {
    id: 1,
    name: 'Admin Utama FRIDAY',
    email: 'admin@example.edu',
    role: 'super_admin',
    phone: '081234567890',
    is_active: true,
    profile_completed_at: '2026-01-01T00:00:00.000Z',
  };
  const newPassword = 'newPassword12';

  await page.route('**/api/v1/auth/me', (route) =>
    route.fulfill({ json: { data: profile } }),
  );
  await page.route('**/sanctum/csrf-cookie', (route) =>
    route.fulfill({ status: 204 }),
  );
  await page.route('**/api/v1/auth/profile', async (route) => {
    expect(route.request().method()).toBe('PATCH');
    expect(route.request().postDataJSON()).toMatchObject({
      name: 'Admin FRIDAY',
    });
    profile.name = 'Admin FRIDAY';
    await route.fulfill({ json: { data: profile } });
  });
  await page.route('**/api/v1/auth/password/change', async (route) => {
    expect(route.request().method()).toBe('POST');
    expect(route.request().postDataJSON()).toEqual({
      current_password: 'old-password',
      password: newPassword,
      password_confirmation: newPassword,
    });
    await route.fulfill({ status: 204 });
  });

  await page.setViewportSize({ width: 1440, height: 1036 });
  await page.goto('/');
  await expect(page).toHaveURL('/admin/dashboard');
  await page.goto('/user');
  await expect(page).toHaveURL('/admin/dashboard');

  await page.goto('/admin/pengaturan-akun');
  const sidebar = page.getByRole('complementary', {
    name: 'Sidebar Navigasi Admin',
  });
  const settingsLink = sidebar.getByRole('link', { name: 'Pengaturan akun' });
  await expect(sidebar).toBeVisible();
  await expect(settingsLink).toHaveAttribute('aria-current', 'page');
  const biodataTab = page.getByRole('tab', { name: 'Biodata profil' });
  const securityTab = page.getByRole('tab', { name: 'Keamanan kata sandi' });
  await expect(biodataTab).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByLabel('Email Akun')).toHaveAttribute('readonly');
  await page.getByLabel('Nama Lengkap').fill('Admin FRIDAY');
  await securityTab.click();
  await expect(settingsLink).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('tabpanel')).toHaveCount(1);
  await page.getByRole('button', { name: 'Batal' }).click();
  await expect(biodataTab).toBeFocused();
  await expect(page.getByLabel('Nama Lengkap')).toHaveValue('Admin FRIDAY');
  await page.getByRole('button', { name: 'Simpan Perubahan' }).click();
  await expect(
    page.getByText('Biodata profil berhasil diperbarui.'),
  ).toBeVisible();
  await expect(page.getByText('Admin FRIDAY', { exact: true })).toBeVisible();

  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/admin/ubah-kata-sandi');
  await expect(page).toHaveURL(/\/admin\/pengaturan-akun\?tab=keamanan$/);
  await expect(securityTab).toHaveAttribute('aria-selected', 'true');
  const currentPassword = page.getByLabel(/^Kata Sandi Saat Ini/);
  const password = page.getByLabel(/^Kata Sandi Baru/);
  const confirmation = page.getByLabel(/^Konfirmasi Kata Sandi Baru/);
  await currentPassword.fill('old-password');
  await password.fill(newPassword);
  await page
    .getByRole('button', { name: 'Tampilkan kata sandi baru', exact: true })
    .click();
  await expect(password).toHaveAttribute('type', 'text');
  await confirmation.fill('different-password');
  const savePassword = page.getByRole('button', { name: 'Simpan Kata Sandi' });
  await savePassword.click();
  await expect(
    page.getByText('Konfirmasi kata sandi tidak sama.'),
  ).toBeVisible();
  await confirmation.fill(newPassword);
  await savePassword.click();
  await expect(page.getByText('Kata sandi berhasil diperbarui.')).toBeVisible();
  await expect(password).toHaveValue('');
  await expect(password).toHaveAttribute('type', 'password');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375,
  );

  await biodataTab.click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375,
  );
});
