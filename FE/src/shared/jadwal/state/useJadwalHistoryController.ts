import { useCallback, useState } from 'react';
import { type RawCourseRecord } from '../courseRecords';
import type { JadwalState } from './useJadwalState';
import type { JadwalSync } from './useJadwalSyncController';

interface UndoEntry {
  description: string;
  coursesSnapshot: RawCourseRecord[];
}

export function useJadwalHistoryController(
  state: JadwalState,
  sync: JadwalSync,
) {
  const { rawDosenRef, pengaturanWaktuRef, updateRawCourses } = state;
  const { syncSnapshotToBackend } = sync;

  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);
  const [lastUndoMessage, setLastUndoMessage] = useState<string | null>(null);

  const pushUndo = useCallback(
    (description: string, snapshot: RawCourseRecord[]) => {
      setUndoStack((prev) => [
        ...prev.slice(-19),
        {
          description,
          coursesSnapshot: snapshot.map((c) => ({
            ...c,
            segments: c.segments.map((s) => ({ ...s })),
          })),
        },
      ]);
      setLastUndoMessage(description);
    },
    [],
  );

  const undoLastScheduleAction = useCallback((): boolean => {
    if (undoStack.length === 0) return false;
    const last = undoStack[undoStack.length - 1]!;
    setUndoStack((prev) => prev.slice(0, -1));
    const restored = updateRawCourses(last.coursesSnapshot);
    setLastUndoMessage(`Undo berhasil: ${last.description}`);
    syncSnapshotToBackend({
      dosen: rawDosenRef.current,
      courses: restored,
      pengaturanWaktu: pengaturanWaktuRef.current,
    });
    return true;
  }, [
    pengaturanWaktuRef,
    rawDosenRef,
    syncSnapshotToBackend,
    undoStack,
    updateRawCourses,
  ]);

  return { undoStack, lastUndoMessage, pushUndo, undoLastScheduleAction };
}

export type JadwalHistory = ReturnType<typeof useJadwalHistoryController>;
