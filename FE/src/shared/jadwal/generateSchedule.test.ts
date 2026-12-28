import { expect, it } from 'vitest';
import { generateSchedulePlan } from './generateSchedule';
import { loadInitialState } from './initialState.fixtures';
import { DEFAULT_RUANGAN } from './types';

it('preserves the undo snapshot and routes TK402 to the robotics lab', () => {
  const initial = loadInitialState();
  const before = structuredClone(initial);
  const { nextCourses, audit } = generateSchedulePlan(
    initial.courses,
    initial.dosen,
    initial.pengaturanWaktu,
    true,
  );
  expect(initial).toEqual(before);
  expect(
    nextCourses.find((course) => course.kode === 'TK402')?.segments,
  ).toMatchObject([{ day: 'RABU', room: 27, pos: 7, len: 5 }]);
  expect(audit.scheduled_count).toBe(
    nextCourses.filter((course) => course.segments.length > 0).length,
  );
});

it('limits regular generation to lecture rooms and routes the extra labs only to RPL practicals', () => {
  const initial = loadInitialState();
  const practical = {
    ...initial.courses[0]!,
    statusAntrean: 'ready' as const,
    prodi: 'RPL',
    kebutuhanRuang: 'Laboratorium Praktikum' as const,
    sks: 2,
  };
  const plan = (
    course: typeof practical,
    rooms: typeof DEFAULT_RUANGAN,
    dedicated: boolean,
  ) =>
    generateSchedulePlan(
      [course],
      initial.dosen,
      initial.pengaturanWaktu,
      dedicated,
      rooms,
    ).nextCourses[0]!.segments;

  const specialRooms = DEFAULT_RUANGAN.filter((room) =>
    [1, 5, 6].includes(room.id),
  );
  const lecture = DEFAULT_RUANGAN.find((room) => room.kode === 'B.02.006')!;
  expect(plan(practical, specialRooms, true)).toEqual([]);
  expect(plan(practical, [...specialRooms, lecture], true)[0]?.room).toBe(
    lecture.id,
  );

  const councilRoom = DEFAULT_RUANGAN.find((room) => room.kode === 'B.02.005')!;
  expect(plan(practical, [councilRoom], true)).toEqual([]);
  expect(
    plan(practical, [{ ...councilRoom, label: 'Ruang Perkuliahan' }], true),
  ).toEqual([]);

  for (const code of ['20.4E.02.005', '20.4E.02.006']) {
    const lab = DEFAULT_RUANGAN.find((room) => room.kode === code)!;
    expect(plan(practical, [lab], true)[0]?.room).toBe(lab.id);
    expect(plan(practical, [lab], false)).toEqual([]);
    expect(plan({ ...practical, prodi: 'PGSD' }, [lab], true)).toEqual([]);
  }
});
