import { expect, it } from 'vitest';
import { generateSchedulePlan } from './generateSchedule';
import { loadInitialState } from './initialState.fixtures';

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
