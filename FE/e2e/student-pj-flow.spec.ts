import { expect, test } from '@playwright/test';

interface MockUserState {
  authenticated: boolean;
  profileCompletedAt: string | null;
  name: string;
  nimNip: string | null;
  phone: string | null;
  claimedCourse: {
    id: number;
    schedule_requirement_id: number | null;
    mata_kuliah_id: number;
    status: 'approved';
    rejection_reason: null;
    course_code: string;
    course_name: string;
    class_name: string;
    prodi: string;
    sks: number;
    semester: string;
    lecturer_name: null;
    lecturer_nip: null;
  } | null;
  scheduleSegments: Array<{
    id: number;
    day: string;
    timeDisplay: string;
    roomKode: string;
    roomLabel: string;
    gedung: string;
  }>;
}

test('token-gated registration before login, profile completion, and PJ schedule work across desktop and mobile', async ({
  page,
}) => {
  const pageErrors: string[] = [];
  const unexpectedConsoleErrors: string[] = [];

  page.on('pageerror', (error) => {
    pageErrors.push(error.message);
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      if (!/status of (409|422)/.test(text)) {
        unexpectedConsoleErrors.push(text);
      }
    }
  });

  const state: MockUserState = {
    authenticated: false,
    profileCompletedAt: null,
    name: 'budi',
    nimNip: null,
    phone: null,
    claimedCourse: null,
    scheduleSegments: [],
  };

  await page.route('**/sanctum/csrf-cookie', async (route) => {
    await route.fulfill({ status: 204, body: '' });
  });

  await page.route('**/api/v1/auth/register', async (route) => {
    const body = route.request().postDataJSON() as {
      email?: string;
      token?: string;
    };
    const email = (body.email ?? '').toLowerCase();
    const token = (body.token ?? '').toUpperCase();

    if (!email.endsWith('@upi.edu')) {
      await route.fulfill({
        status: 422,
        contentType: 'application/json',
        body: JSON.stringify({
          message: 'Gunakan email universitas yang diizinkan untuk mendaftar.',
          code: 'university_domain_not_allowed',
        }),
      });
      return;
    }

    if (token === 'AAAAAAAA') {
      await route.fulfill({
        status: 422,
        contentType: 'application/json',
        body: JSON.stringify({
          message: 'Token mata kuliah tidak valid.',
          code: 'invalid_course_token',
        }),
      });
      return;
    }

    if (token === 'TAKEN999') {
      await route.fulfill({
        status: 409,
        contentType: 'application/json',
        body: JSON.stringify({
          message: 'Kelas ini sudah memiliki PJ.',
          code: 'requirement_already_assigned',
        }),
      });
      return;
    }

    state.claimedCourse = {
      id: 7,
      schedule_requirement_id: null,
      mata_kuliah_id: 55,
      status: 'approved',
      rejection_reason: null,
      course_code: 'RPL301',
      course_name: 'Verifikasi dan Validasi Perangkat Lunak',
      class_name: '3A',
      prodi: 'RPL',
      sks: 3,
      semester: '5',
      lecturer_name: null,
      lecturer_nip: null,
    };

    await route.fulfill({
      status: 202,
      contentType: 'application/json',
      body: JSON.stringify({
        message: 'Tautan aktivasi telah dikirim ke email universitas Anda.',
        course: {
          id: 55,
          code: 'RPL301',
          name: 'Verifikasi dan Validasi Perangkat Lunak',
          class_name: '3A',
        },
      }),
    });
  });

  await page.route('**/api/v1/auth/me', async (route) => {
    if (!state.authenticated) {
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
      body: JSON.stringify({
        data: {
          id: 10,
          name: state.name,
          email: 'budi@upi.edu',
          role: 'student',
          nim_nip: state.nimNip,
          phone: state.phone,
          is_active: true,
          email_verified_at: '2026-12-11T00:00:00.000Z',
          activated_at: '2026-12-11T00:00:00.000Z',
          profile_completed_at: state.profileCompletedAt,
          organization: null,
          active_pj_assignment: state.claimedCourse,
        },
      }),
    });
  });

  await page.route('**/api/v1/auth/study-programs', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: [
          {
            id: 1,
            code: 'RPL',
            name: 'Rekayasa Perangkat Lunak',
            degree: 'S1',
          },
        ],
      }),
    });
  });

  await page.route('**/api/v1/auth/profile', async (route) => {
    const rawBody = route.request().postData() ?? '';
    let name = state.name;
    let nimNip = state.nimNip;
    let phone = state.phone;

    if (
      route.request().headers()['content-type']?.includes('application/json')
    ) {
      const body = route.request().postDataJSON() as {
        name?: string;
        nim_nip?: string;
        phone?: string | null;
      };
      if (body.name) name = body.name;
      if (body.nim_nip) nimNip = body.nim_nip;
      if (body.phone !== undefined) phone = body.phone;
    } else if (rawBody !== '') {
      const nameMatch = /name="name"\r\n\r\n([^\r\n]+)/.exec(rawBody);
      const nimMatch = /name="nim_nip"\r\n\r\n([^\r\n]+)/.exec(rawBody);
      const phoneMatch = /name="phone"\r\n\r\n([^\r\n]+)/.exec(rawBody);
      if (nameMatch?.[1]) name = nameMatch[1];
      if (nimMatch?.[1]) nimNip = nimMatch[1];
      if (phoneMatch?.[1]) phone = phoneMatch[1];
    }

    state.name = name;
    state.nimNip = nimNip;
    state.phone = phone ?? null;
    state.profileCompletedAt = '2026-12-11T00:05:00.000Z';

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          id: 10,
          name: state.name,
          email: 'budi@upi.edu',
          role: 'student',
          nim_nip: state.nimNip,
          phone: state.phone,
          is_active: true,
          email_verified_at: '2026-12-11T00:00:00.000Z',
          activated_at: '2026-12-11T00:00:00.000Z',
          profile_completed_at: state.profileCompletedAt,
          organization: null,
          active_pj_assignment: state.claimedCourse,
        },
      }),
    });
  });

  await page.route('**/api/v1/pj/claimed-course-schedule', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: state.scheduleSegments }),
    });
  });

  // Flow 1: /login -> /register (token required before account creation)
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/login');
  await page
    .getByRole('link', { name: 'Daftar dengan email universitas' })
    .click();

  await expect(page).toHaveURL(/\/register$/);
  await expect(
    page.getByRole('heading', { name: 'Buat akun mahasiswa' }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Area Admin Jadwal' }),
  ).toHaveCount(0);

  const emailLabelBox = await page
    .locator('label[for="register-email"]')
    .boundingBox();
  const tokenLabelBox = await page
    .locator('label[for="register-token"]')
    .boundingBox();
  expect(emailLabelBox?.width ?? 0).toBeGreaterThan(20);
  expect(tokenLabelBox?.width ?? 0).toBeGreaterThan(20);

  await page.getByRole('button', { name: /Kirim tautan aktivasi/i }).click();
  await expect(page.getByText('Email universitas wajib diisi.')).toBeVisible();
  await expect(page.getByText('Token mata kuliah wajib diisi.')).toBeVisible();

  await page.getByLabel('Email universitas').fill('budi@upi.edu');
  await page.getByLabel('Token mata kuliah').fill('AAAAAAAA');
  await page.getByRole('button', { name: /Kirim tautan aktivasi/i }).click();
  await expect(page.getByText('Token mata kuliah tidak valid.')).toBeVisible();

  await page.getByLabel('Token mata kuliah').fill('TAKEN999');
  await page.getByRole('button', { name: /Kirim tautan aktivasi/i }).click();
  await expect(page.getByText('Kelas ini sudah memiliki PJ.')).toBeVisible();

  await page.getByLabel('Token mata kuliah').fill('a7k9m2p4');
  await page.getByRole('button', { name: /Kirim tautan aktivasi/i }).click();
  await expect(page.getByText('budi@upi.edu')).toBeVisible();
  await expect(page.getByText('PJ Langsung Aktif')).toBeVisible();
  await expect(page.getByText('RPL301')).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Ke Halaman Masuk', exact: true }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Gunakan email lain' }).click();
  await page.getByLabel('Email universitas').fill('budi@gmail.com');
  await page.getByLabel('Token mata kuliah').fill('A7K9M2P4');
  await page.getByRole('button', { name: /Kirim tautan aktivasi/i }).click();
  await expect(
    page.getByText('Gunakan email universitas yang diizinkan untuk mendaftar.'),
  ).toBeVisible();

  await page.getByRole('link', { name: 'Kembali ke halaman masuk' }).click();
  await expect(page).toHaveURL(/\/login$/);

  // Flow 2: Authenticated student enters /pj, sees forced in-app biodata modal, and lands on /pj/jadwal
  state.authenticated = true;
  await page.goto('/pj');
  await expect(page).toHaveURL(/\/pj$/);

  const biodataDialog = page.getByRole('dialog');
  await expect(
    biodataDialog.getByRole('heading', { name: 'Lengkapi Biodata Profil' }),
  ).toBeVisible();
  await expect(biodataDialog.getByText('RPL301')).toBeVisible();

  await biodataDialog.getByLabel(/Nama Lengkap/i).fill('Budi Santoso');
  await biodataDialog.getByLabel(/NIM/i).fill('2301099');
  await biodataDialog.getByLabel(/Nomor Telepon/i).fill('081234567890');
  await biodataDialog
    .getByRole('button', { name: 'Simpan Biodata & Lanjutkan' })
    .click();

  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page).toHaveURL(/\/pj\/jadwal$/);

  // Flow 3: PJ Aktif status visible when schedule empty -> schedule loads when available
  await expect(page.getByText('PJ Aktif').first()).toBeVisible();
  await expect(
    page.getByRole('heading', {
      name: 'Verifikasi dan Validasi Perangkat Lunak',
    }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Jadwal kelas belum tersedia' }),
  ).toBeVisible();

  state.scheduleSegments = [
    {
      id: 1,
      day: 'SENIN',
      timeDisplay: '07:00 - 08:40',
      roomKode: 'B2.002',
      roomLabel: 'Ruang Kelas',
      gedung: 'Gedung B',
    },
  ];
  await page.getByRole('button', { name: 'Periksa Ulang Jadwal' }).click();

  await expect(page.getByText('07:00 - 08:40')).toBeVisible();
  await expect(page.getByText('B2.002')).toBeVisible();
  await expect(page.getByText(/Ruang Kelas \(Gedung B\)/)).toBeVisible();

  // Flow 4: Mobile viewport (375x812) horizontal overflow check
  await page.setViewportSize({ width: 375, height: 812 });
  await page.waitForTimeout(150);
  const jadwalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(jadwalOverflow).toBe(false);

  await page.goto('/register');
  await expect(
    page.getByRole('heading', { name: 'Buat akun mahasiswa' }),
  ).toBeVisible();
  const registerOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(registerOverflow).toBe(false);

  expect(pageErrors).toEqual([]);
  expect(unexpectedConsoleErrors).toEqual([]);
});
