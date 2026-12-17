import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import {
  JadwalProvider,
  useJadwalCourses,
  useJadwalHistory,
  useJadwalPlacement,
} from './index';

it('keeps 20 undo snapshots and restores the persisted course after remount', () => {
  localStorage.clear();
  const mount = () =>
    renderHook(
      () => ({
        ...useJadwalCourses(),
        ...useJadwalHistory(),
        ...useJadwalPlacement(),
      }),
      { wrapper: JadwalProvider },
    );
  const first = mount();
  const { result } = first;
  const course = result.current.scheduledCourses[0]!;
  act(() => {
    for (let i = 0; i < 21; i++)
      result.current.parkCourse(course.id, 'park-' + i);
  });
  for (let i = 0; i < 20; i++)
    act(() => {
      expect(result.current.undoLastScheduleAction()).toBe(true);
    });
  expect(result.current.canUndo).toBe(false);
  expect(result.current.undoLastScheduleAction()).toBe(false);
  first.unmount();
  const restored = mount().result.current.parkedCourses.find(
    (c) => c.id === course.id,
  );
  expect(restored?.parkedReason).toBe('park-0');
  expect(restored?.pjmkToken).toBe(course.pjmkToken);
  localStorage.clear();
});
