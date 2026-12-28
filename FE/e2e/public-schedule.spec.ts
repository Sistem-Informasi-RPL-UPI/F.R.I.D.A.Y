import { expect, test } from '@playwright/test';
import { hydrateCourse } from '../src/shared/jadwal/courseRecords';
import { loadInitialState } from '../src/shared/jadwal/initialState.fixtures';
import {
  DEFAULT_RUANGAN,
  KBK_ONLINE_ROOMS,
  KBK_POS_START,
  type RoomLoanOverlay,
} from '../src/shared/jadwal/types';
import { mockSchedule } from './schedule';

test('public schedule keeps read-only details, filters and latest data after a refresh error', async ({
  page,
}) => {
  const initial = loadInitialState();
  const rooms = [...DEFAULT_RUANGAN, ...KBK_ONLINE_ROOMS];
  const dosenMap = new Map(initial.dosen.map((dosen) => [dosen.kode, dosen]));
  const roomMap = new Map(rooms.map((room) => [room.id, room]));
  const courses = [
    initial.courses[0]!,
    {
      ...initial.courses[1]!,
      segments: [
        {
          day: 'SENIN' as const,
          room: KBK_ONLINE_ROOMS[0]!.id,
          pos: KBK_POS_START,
          len: 2,
        },
      ],
    },
  ].map((course) =>
    hydrateCourse(course, dosenMap, roomMap, initial.pengaturanWaktu),
  );
  const loan: RoomLoanOverlay = {
    id: 'loan-1',
    loanId: 1,
    day: 'SENIN',
    room: 2,
    roomKode: 'B-02',
    pos: 4,
    len: 2,
    bookingDate: '2026-11-02',
    eventName: 'Rapat Ormawa',
    organizationName: 'Ormawa Cibiru',
    picName: 'Panitia',
    status: 'completed',
    timeDisplay: '10:00 – 11:40',
  };
  await mockSchedule(page);
  let refreshFails = false;
  await page.route('**/api/v1/public/jadwal', (route) =>
    refreshFails
      ? route.fulfill({ status: 500, json: {} })
      : route.fulfill({
          json: {
            data: {
              rooms,
              courses,
              roomLoans: [loan],
              pengaturanWaktu: initial.pengaturanWaktu,
            },
          },
        }),
  );
  await page.clock.install({ time: new Date('2026-11-02T08:00:00Z') });

  await page.goto('/peta-jadwal');
  const kbk = page.getByRole('region', {
    name: 'Tabel Khusus Jadwal KBK Malam Hari Online',
  });
  await expect(kbk.getByText(courses[1]!.nama)).toBeVisible();
  await page.getByRole('button', { name: 'SENIN', exact: true }).click();
  await page.getByRole('button', { name: 'Gedung B', exact: true }).click();
  const search = page.getByRole('textbox', {
    name: 'Cari jadwal di peta publik',
  });
  await search.fill('RL301');
  await expect(page.getByText('1 MK ditemukan')).toBeVisible();

  const courseCard = page.getByRole('button', { name: /Kualitas, Verifikasi/ });
  await expect(courseCard).toHaveClass(/ds-course-card--highlight/);
  await courseCard.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: /RL301/ })).toBeVisible();
  await dialog.getByRole('button', { name: 'Tutup', exact: true }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole('button', { name: 'Reset Pencarian' }).click();
  await page.getByRole('button', { name: /Rapat Ormawa/ }).click();
  await expect(
    dialog.getByRole('heading', { name: /Rapat Ormawa/ }),
  ).toBeVisible();
  await dialog.getByRole('button', { name: 'Tutup', exact: true }).click();

  await page.reload();
  await expect(courseCard).toBeVisible();

  refreshFails = true;
  const reload = page.getByRole('button', { name: 'Muat Ulang' });
  const notice = page.getByRole('banner').getByRole('status');
  await reload.click();
  await expect(notice).toHaveText('Jadwal gagal diperbarui');
  await expect(page.getByRole('button', { name: 'Coba lagi' })).toHaveCount(0);
  await expect(courseCard).toBeVisible();

  await page.clock.fastForward(5001);
  await expect(notice).toBeEmpty();

  refreshFails = false;
  const retry = page.waitForResponse('**/api/v1/public/jadwal');
  await reload.click();
  expect((await retry).ok()).toBe(true);
  await expect(reload).toBeEnabled();
  await expect(notice).toBeEmpty();
  await expect(courseCard).toBeVisible();
});
