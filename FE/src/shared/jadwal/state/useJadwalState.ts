import { useCallback, useRef, useState } from 'react';
import {
  DEFAULT_RUANGAN,
  type Ruangan,
  type AuditReport,
  type PengaturanWaktu,
  type RoomLoanOverlay,
  type TemporaryScheduleOverlay,
  type UploadedFileChip,
} from '../types';
import { type RawCourseRecord, type RawDosenRecord } from '../courseRecords';
import { loadInitialState } from '../initialState';

export function useJadwalState() {
  const [rooms, setRooms] = useState<readonly Ruangan[]>(DEFAULT_RUANGAN);
  const [initialState] = useState(loadInitialState);
  const [rawDosen, setRawDosen] = useState<RawDosenRecord[]>(
    initialState.dosen,
  );
  const [rawCourses, setRawCourses] = useState<RawCourseRecord[]>(
    initialState.courses,
  );
  const [pengaturanWaktu, setPengaturanWaktu] = useState<PengaturanWaktu>(
    initialState.pengaturanWaktu,
  );

  const rawDosenRef = useRef<RawDosenRecord[]>(initialState.dosen);
  const rawCoursesRef = useRef<RawCourseRecord[]>(initialState.courses);
  const pengaturanWaktuRef = useRef<PengaturanWaktu>(
    initialState.pengaturanWaktu,
  );

  const updateRawDosen = useCallback(
    (
      updater:
        RawDosenRecord[] | ((prev: RawDosenRecord[]) => RawDosenRecord[]),
    ): RawDosenRecord[] => {
      const next =
        typeof updater === 'function' ? updater(rawDosenRef.current) : updater;
      rawDosenRef.current = next;
      setRawDosen(next);
      return next;
    },
    [],
  );

  const updateRawCourses = useCallback(
    (
      updater:
        RawCourseRecord[] | ((prev: RawCourseRecord[]) => RawCourseRecord[]),
    ): RawCourseRecord[] => {
      const next =
        typeof updater === 'function'
          ? updater(rawCoursesRef.current)
          : updater;
      rawCoursesRef.current = next;
      setRawCourses(next);
      return next;
    },
    [],
  );

  const updatePengaturanWaktuState = useCallback(
    (next: PengaturanWaktu): PengaturanWaktu => {
      pengaturanWaktuRef.current = next;
      setPengaturanWaktu(next);
      return next;
    },
    [],
  );

  const [lastAudit, setLastAudit] = useState<AuditReport | null>(null);
  const [temporaryChanges, setTemporaryChanges] = useState<
    TemporaryScheduleOverlay[]
  >([]);
  const [roomLoans, setRoomLoans] = useState<RoomLoanOverlay[]>([]);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFileChip[]>([]);
  const [strictConflictValidation, setStrictConflictValidation] =
    useState<boolean>(true);
  const [dedicatedLabRouting, setDedicatedLabRouting] = useState<boolean>(true);

  return {
    rooms,
    setRooms,
    rawDosen,
    rawCourses,
    pengaturanWaktu,
    rawDosenRef,
    rawCoursesRef,
    pengaturanWaktuRef,
    updateRawDosen,
    updateRawCourses,
    updatePengaturanWaktuState,
    lastAudit,
    setLastAudit,
    temporaryChanges,
    setTemporaryChanges,
    roomLoans,
    setRoomLoans,
    uploadedFiles,
    setUploadedFiles,
    strictConflictValidation,
    setStrictConflictValidation,
    dedicatedLabRouting,
    setDedicatedLabRouting,
  };
}

export type JadwalState = ReturnType<typeof useJadwalState>;
