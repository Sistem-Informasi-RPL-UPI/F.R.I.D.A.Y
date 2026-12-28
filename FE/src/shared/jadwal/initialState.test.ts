import { expect, it, vi } from 'vitest';

it('starts the live timetable empty even with legacy browser data', async () => {
  const live =
    await vi.importActual<typeof import('./initialState')>('./initialState');
  const key = 'friday_jadwal_v1_3_state';
  localStorage.setItem(
    key,
    JSON.stringify({ courses: [{ id: 1 }], dosen: [{ kode: 'OLD' }] }),
  );
  try {
    expect(live.loadInitialState()).toEqual({
      courses: [],
      dosen: [],
      pengaturanWaktu: live.DEFAULT_SETTINGS,
    });
  } finally {
    localStorage.removeItem(key);
  }
});
