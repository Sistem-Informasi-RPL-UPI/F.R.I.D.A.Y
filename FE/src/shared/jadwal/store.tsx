import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { apiRequest } from '../api/client';
import {
  ALL_DAYS,
  DEFAULT_RUANGAN,
  generatePjmkToken,
  isValidPjmkToken,
  KBK_ONLINE_ROOMS,
  matchDosenByCodeOrName,
  normalizeDecimalText,
  normalizeKebutuhanRuang,
  normalizeKodeDosen,
  normalizeProdi,
  normalizeSks,
  splitCombinedClasses,
  timeToMinutes,
  WORK_DAYS,
  type ActiveDosenMode,
  type AuditReport,
  type DailyTimeWindow,
  type DayName,
  type Dosen,
  type DosenStatus,
  type KebutuhanRuang,
  type KetersediaanDosen,
  type MataKuliah,
  type PengaturanWaktu,
  type RoomLoanOverlay,
  type Ruangan,
  type TemporaryScheduleOverlay,
  type UploadedFileChip,
} from './types';
import { type ParsedCourseRow, type ParsedDosenRow } from './xlsxHelper';
import {
  type RawCourseRecord,
  type RawDosenRecord,
  hydrateCourse,
} from './courseRecords';
import {
  type CandidateSegmentInput,
  type PlacementValidationResult,
  evaluatePlacementAgainstList,
} from './placement';
import { buildCourseUniqueKey, normalizeWorkDaysOrder } from './courseOrdering';
import {
  STORAGE_KEY,
  DEFAULT_SETTINGS,
  loadInitialState,
} from './initialState';
import { generateSchedulePlan } from './generateSchedule';

interface UndoEntry {
  description: string;
  coursesSnapshot: RawCourseRecord[];
}

interface BackendJadwalStateResponse {
  data?: {
    dosen?: Array<
      Partial<RawDosenRecord> & { ketersediaan?: Partial<KetersediaanDosen> }
    >;
    courses?: Array<Partial<MataKuliah> & { pjmkToken?: string }>;
    pengaturanWaktu?: PengaturanWaktu;
    temporaryChanges?: TemporaryScheduleOverlay[];
    roomLoans?: RoomLoanOverlay[];
  };
}

export interface JadwalStoreContextValue {
  rooms: readonly Ruangan[];
  dosenList: Dosen[];
  courses: MataKuliah[];
  readyCourses: MataKuliah[];
  pendingDosenCourses: MataKuliah[];
  scheduledCourses: MataKuliah[];
  parkedCourses: MataKuliah[];
  temporaryChanges: TemporaryScheduleOverlay[];
  roomLoans: RoomLoanOverlay[];
  pengaturanWaktu: PengaturanWaktu;
  lastAudit: AuditReport | null;
  uploadedFiles: UploadedFileChip[];
  strictConflictValidation: boolean;
  dedicatedLabRouting: boolean;
  canUndo: boolean;
  lastUndoMessage: string | null;
  setStrictConflictValidation: (enabled: boolean) => void;
  setDedicatedLabRouting: (enabled: boolean) => void;
  addDosen: (input: { kode: string; nama: string; status: DosenStatus }) => {
    ok: boolean;
    error?: string;
    warning?: string;
  };
  updateDosen: (
    oldKode: string,
    input: { kode: string; nama: string; status: DosenStatus },
  ) => { ok: boolean; error?: string; warning?: string };
  deleteDosen: (
    kode: string,
    force?: boolean,
  ) => { ok: boolean; requiresConfirm?: boolean; affectedCount: number };
  importDosenRows: (rows: ParsedDosenRow[]) => {
    importedCount: number;
    duplicateCount: number;
    duplicates: string[];
  };
  updateKetersediaanDosen: (
    kodeDosen: string,
    input: {
      hari?: DayName[];
      startTime?: string;
      endTime?: string;
      jamPerHari?: Partial<Record<DayName, DailyTimeWindow>>;
      reset?: boolean;
    },
  ) => { ok: boolean; error?: string };
  importCourseRows: (
    rows: ParsedCourseRow[],
    fileName?: string,
  ) => {
    acceptedCount: number;
    autoRegisteredDosenCount: number;
    pendingDosenCount: number;
    rejectedCount: number;
    rejectedReasons: string[];
  };
  addManualCourse: (input: {
    prodi: string;
    kode: string;
    nama: string;
    sks: number;
    semester: string;
    kelas: string;
    kodeDosen1: string;
    kodeDosen2?: string | null;
    kebutuhanRuang: KebutuhanRuang;
  }) => { ok: boolean; error?: string; createdCount: number };
  mapPendingCourseLecturers: (
    courseId: number,
    input: { kodeDosen1: string; kodeDosen2?: string | null },
  ) => { ok: boolean; error?: string };
  autoRegisterAllPendingLecturers: () => {
    registeredLecturersCount: number;
    resolvedCoursesCount: number;
  };
  deleteCourse: (courseId: number) => void;
  clearAllCourses: () => void;
  generateSchedule: () => AuditReport;
  validatePlacement: (
    courseId: number,
    candidateSegments: CandidateSegmentInput[],
    ignoreCourseIds?: number | number[],
  ) => PlacementValidationResult;
  placeCourse: (
    courseId: number,
    candidateSegments: CandidateSegmentInput[],
    confirmSplit?: boolean,
    displacedCourseIds?: number[],
  ) => PlacementValidationResult;
  relocateAndPlace: (
    courseId: number,
    candidateSegments: CandidateSegmentInput[],
    relocateCourseId: number,
    relocateSegments: CandidateSegmentInput[],
  ) => PlacementValidationResult;
  parkCourse: (courseId: number, reason?: string) => void;
  setCourseActiveDosenMode: (courseId: number, mode: ActiveDosenMode) => void;
  swapCourses: (
    courseIdA: number,
    courseIdB: number,
  ) => { valid: boolean; reason: string | null };
  undoLastScheduleAction: () => boolean;
  updatePengaturanWaktu: (next: Partial<PengaturanWaktu>) => {
    ok: boolean;
    error?: string;
  };
  refreshFromBackend: () => Promise<void>;
}

function shouldSyncWithBackend(): boolean {
  // Only fire network requests to backend when VITE_API_ORIGIN is explicitly configured in environment,
  // and keep Vitest unit/component tests deterministic even when local .env sets VITE_API_ORIGIN.
  if (import.meta.env.MODE === 'test') {
    return false;
  }
  return Boolean(import.meta.env.VITE_API_ORIGIN);
}

const JadwalStoreContext = createContext<JadwalStoreContextValue | null>(null);

export function JadwalProvider({ children }: { children: ReactNode }) {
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
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);
  const [lastUndoMessage, setLastUndoMessage] = useState<string | null>(null);

  const syncSnapshotToBackend = useCallback(
    (snapshot: {
      dosen: RawDosenRecord[];
      courses: RawCourseRecord[];
      pengaturanWaktu: PengaturanWaktu;
      lastAudit?: AuditReport | null;
    }) => {
      if (!shouldSyncWithBackend()) return;
      void apiRequest('/api/v1/jadwal/sync', {
        method: 'POST',
        body: JSON.stringify(snapshot),
      }).catch(() => {});
    },
    [],
  );

  const refreshFromBackend = useCallback(async () => {
    if (!shouldSyncWithBackend()) return;
    try {
      const res =
        await apiRequest<BackendJadwalStateResponse>('/api/v1/jadwal');

      let remoteDosen = res.data?.dosen;
      if (!Array.isArray(remoteDosen) || remoteDosen.length === 0) {
        try {
          const dosenRes = await apiRequest<{
            data?: Array<
              Partial<RawDosenRecord> & {
                ketersediaan?: Partial<KetersediaanDosen>;
              }
            >;
          }>('/api/v1/dosen');
          if (Array.isArray(dosenRes.data) && dosenRes.data.length > 0) {
            remoteDosen = dosenRes.data;
          }
        } catch {
          // Ignore fallback errors if /api/v1/dosen is unavailable
        }
      }

      if (Array.isArray(remoteDosen) && remoteDosen.length > 0) {
        const mappedDosen: RawDosenRecord[] = [];
        for (const d of remoteDosen) {
          const kode = normalizeKodeDosen(d.kode ?? '');
          if (!kode || kode === '-') continue;
          const nama = (d.nama ?? '').trim() || kode;
          const status: DosenStatus =
            d.status === 'Dosen Luar' ? 'Dosen Luar' : 'Dosen Tetap';
          const isCustom = Boolean(d.ketersediaan?.isCustom);
          const rawEnd = d.ketersediaan?.endTime?.trim() || '18:00';
          const endTime = !isCustom && rawEnd === '17:00' ? '18:00' : rawEnd;
          mappedDosen.push({
            kode,
            nama,
            status,
            ketersediaan: {
              kodeDosen: kode,
              hari: normalizeWorkDaysOrder(
                d.ketersediaan?.hari as string[] | undefined,
                true,
              ),
              startTime: d.ketersediaan?.startTime?.trim() || '07:00',
              endTime,
              jamPerHari: d.ketersediaan?.jamPerHari,
              isCustom,
            },
          });
        }
        if (mappedDosen.length > 0) {
          updateRawDosen(mappedDosen);
        }
      }

      const remoteCourses = res.data?.courses;
      if (Array.isArray(remoteCourses) && remoteCourses.length > 0) {
        const existingTokensById = new Map(
          rawCoursesRef.current.map((c) => [c.id, c.pjmkToken]),
        );
        const usedTokens = new Set<string>();
        const mapped: RawCourseRecord[] = remoteCourses.map((c, idx) => {
          const id = typeof c.id === 'number' ? c.id : idx + 1;
          const candidateToken = c.pjmkToken ?? existingTokensById.get(id);
          const pjmkToken =
            isValidPjmkToken(candidateToken) && !usedTokens.has(candidateToken!)
              ? candidateToken!
              : generatePjmkToken(usedTokens);
          usedTokens.add(pjmkToken);

          return {
            id,
            prodi: c.prodi ?? 'RPL',
            kode: c.kode ?? '',
            nama: c.nama ?? '',
            sks: typeof c.sks === 'number' ? c.sks : 0,
            semester: c.semester ?? '1',
            kelas: c.kelas ?? 'A',
            kodeDosen1: c.kodeDosen1 ?? null,
            kodeDosen2: c.kodeDosen2 ?? null,
            activeDosenMode: c.activeDosenMode,
            rawDosen1: c.rawDosen1 ?? null,
            rawDosen2: c.rawDosen2 ?? null,
            kebutuhanRuang: c.kebutuhanRuang ?? 'Ruang Kelas Biasa',
            statusAntrean: c.statusAntrean ?? 'ready',
            segments: Array.isArray(c.segments)
              ? c.segments.map((s) => ({
                  day: s.day,
                  room: s.room,
                  pos: s.pos,
                  len: s.len,
                  includeBreak: Boolean(s.includeBreak),
                }))
              : [],
            parkedReason: c.parkedReason ?? null,
            sourceFile: c.sourceFile ?? null,
            pjmkToken,
          };
        });
        updateRawCourses(mapped);
      }

      if (res.data?.pengaturanWaktu) {
        updatePengaturanWaktuState({
          ...DEFAULT_SETTINGS,
          ...res.data.pengaturanWaktu,
        });
      }

      if (Array.isArray(res.data?.temporaryChanges)) {
        setTemporaryChanges(res.data.temporaryChanges);
      }
      if (Array.isArray(res.data?.roomLoans)) {
        setRoomLoans(res.data.roomLoans);
      }
    } catch {
      // Ignore network/auth errors when backend jadwal state is unavailable
    }
  }, [updatePengaturanWaktuState, updateRawCourses, updateRawDosen]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshFromBackend();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refreshFromBackend]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          dosen: rawDosen,
          courses: rawCourses,
          pengaturanWaktu,
        }),
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [rawDosen, rawCourses, pengaturanWaktu]);

  const rooms = DEFAULT_RUANGAN;
  const roomsMap = useMemo(
    () => new Map([...rooms, ...KBK_ONLINE_ROOMS].map((r) => [r.id, r])),
    [rooms],
  );
  const dosenMap = useMemo(
    () => new Map(rawDosen.map((d) => [d.kode, d])),
    [rawDosen],
  );

  const courses = useMemo(
    () =>
      rawCourses.map((c) =>
        hydrateCourse(c, dosenMap, roomsMap, pengaturanWaktu),
      ),
    [rawCourses, dosenMap, roomsMap, pengaturanWaktu],
  );

  const readyCourses = useMemo(
    () => courses.filter((c) => c.statusAntrean === 'ready'),
    [courses],
  );

  const pendingDosenCourses = useMemo(
    () => courses.filter((c) => c.statusAntrean === 'pending_dosen'),
    [courses],
  );

  const scheduledCourses = useMemo(
    () => readyCourses.filter((c) => c.segments.length > 0),
    [readyCourses],
  );

  const parkedCourses = useMemo(
    () => readyCourses.filter((c) => c.segments.length === 0),
    [readyCourses],
  );

  const dosenList: Dosen[] = useMemo(() => {
    return rawDosen.map((d) => {
      const myCourses = courses.filter(
        (mk) => mk.kodeDosen1 === d.kode || mk.kodeDosen2 === d.kode,
      );
      return {
        kode: d.kode,
        nama: d.nama,
        status: d.status,
        jumlahMk: myCourses.length,
        totalSks: myCourses.reduce((acc, c) => acc + c.sks, 0),
        mataKuliah: myCourses.map((c) => ({
          id: c.id,
          kode: c.kode,
          nama: c.nama,
          prodi: c.prodi,
          semester: c.semester,
          kelas: c.kelas,
          sks: c.sks,
        })),
        ketersediaan: d.ketersediaan,
      };
    });
  }, [rawDosen, courses]);

  const resolvePendingCoursesWithDosen = useCallback(
    (nextDosenList: RawDosenRecord[], currentCourses: RawCourseRecord[]) => {
      return currentCourses.map((mk) => {
        if (mk.statusAntrean !== 'pending_dosen') return mk;
        let kode1 = mk.kodeDosen1;
        let kode2 = mk.kodeDosen2;
        if (!kode1 && mk.rawDosen1) {
          const matched1 = matchDosenByCodeOrName(mk.rawDosen1, nextDosenList);
          if (matched1) kode1 = matched1.kode;
        }
        if (!kode2 && mk.rawDosen2) {
          const matched2 = matchDosenByCodeOrName(mk.rawDosen2, nextDosenList);
          if (matched2) kode2 = matched2.kode;
        }
        const d1Ok = Boolean(kode1);
        const d2Ok = Boolean(kode2) || !mk.rawDosen2;
        if (d1Ok && d2Ok) {
          return {
            ...mk,
            kodeDosen1: kode1,
            kodeDosen2: kode2,
            rawDosen1: null,
            rawDosen2: null,
            statusAntrean: 'ready' as const,
          };
        }
        return {
          ...mk,
          kodeDosen1: kode1,
          kodeDosen2: kode2,
        };
      });
    },
    [],
  );

  const addDosen = useCallback(
    (input: { kode: string; nama: string; status: DosenStatus }) => {
      const kode = normalizeKodeDosen(input.kode);
      const nama = input.nama.trim();
      if (!kode || !nama) {
        return { ok: false, error: 'Kode Dosen dan Nama Dosen wajib diisi.' };
      }
      const currentDosen = rawDosenRef.current;
      if (currentDosen.some((d) => d.kode === kode)) {
        return {
          ok: false,
          error: `Kode dosen ${kode} sudah terdaftar. Gunakan kode unik yang lain.`,
        };
      }
      const duplicateName = currentDosen.some(
        (d) => d.nama.trim().toLowerCase() === nama.toLowerCase(),
      );
      const newRecord: RawDosenRecord = {
        kode,
        nama,
        status: input.status,
        ketersediaan: {
          kodeDosen: kode,
          hari: [...WORK_DAYS],
          startTime: '07:00',
          endTime: '18:00',
          isCustom: false,
        },
      };
      const nextDosen = updateRawDosen((prev) => [...prev, newRecord]);
      updateRawCourses((prev) =>
        resolvePendingCoursesWithDosen(nextDosen, prev),
      );

      if (shouldSyncWithBackend()) {
        void apiRequest('/api/v1/dosen', {
          method: 'POST',
          body: JSON.stringify({ kode, nama, status: input.status }),
        }).catch(() => {});
      }

      return {
        ok: true,
        warning: duplicateName
          ? `Peringatan: Nama dosen "${nama}" sudah pernah terdaftar dengan kode lain.`
          : undefined,
      };
    },
    [resolvePendingCoursesWithDosen, updateRawCourses, updateRawDosen],
  );

  const updateDosen = useCallback(
    (
      oldKode: string,
      input: { kode: string; nama: string; status: DosenStatus },
    ) => {
      const normOld = normalizeKodeDosen(oldKode);
      const newKode = normalizeKodeDosen(input.kode);
      const nama = input.nama.trim();
      if (!newKode || !nama) {
        return { ok: false, error: 'Kode Dosen dan Nama Dosen wajib diisi.' };
      }
      const currentDosen = rawDosenRef.current;
      if (newKode !== normOld && currentDosen.some((d) => d.kode === newKode)) {
        return {
          ok: false,
          error: `Kode dosen ${newKode} sudah digunakan oleh dosen lain.`,
        };
      }
      const duplicateName = currentDosen.some(
        (d) =>
          d.kode !== normOld &&
          d.nama.trim().toLowerCase() === nama.toLowerCase(),
      );

      updateRawDosen((prev) =>
        prev.map((d) =>
          d.kode === normOld
            ? {
                ...d,
                kode: newKode,
                nama,
                status: input.status,
                ketersediaan: { ...d.ketersediaan, kodeDosen: newKode },
              }
            : d,
        ),
      );
      updateRawCourses((prev) =>
        prev.map((mk) => ({
          ...mk,
          kodeDosen1: mk.kodeDosen1 === normOld ? newKode : mk.kodeDosen1,
          kodeDosen2: mk.kodeDosen2 === normOld ? newKode : mk.kodeDosen2,
        })),
      );

      if (shouldSyncWithBackend()) {
        void apiRequest(`/api/v1/dosen/${encodeURIComponent(normOld)}`, {
          method: 'PUT',
          body: JSON.stringify({ kode: newKode, nama, status: input.status }),
        }).catch(() => {});
      }

      return {
        ok: true,
        warning: duplicateName
          ? `Peringatan: Nama dosen "${nama}" juga dimiliki oleh kode dosen lain.`
          : undefined,
      };
    },
    [updateRawCourses, updateRawDosen],
  );

  const deleteDosen = useCallback(
    (kode: string, force = false) => {
      const target = normalizeKodeDosen(kode);
      const affected = rawCoursesRef.current.filter(
        (mk) => mk.kodeDosen1 === target || mk.kodeDosen2 === target,
      );
      if (affected.length > 0 && !force) {
        return {
          ok: false,
          requiresConfirm: true,
          affectedCount: affected.length,
        };
      }

      updateRawDosen((prev) => prev.filter((d) => d.kode !== target));
      if (affected.length > 0) {
        updateRawCourses((prev) =>
          prev.map((mk) => {
            if (mk.kodeDosen1 !== target && mk.kodeDosen2 !== target) {
              return mk;
            }
            const nextD1 = mk.kodeDosen1 === target ? null : mk.kodeDosen1;
            const nextD2 = mk.kodeDosen2 === target ? null : mk.kodeDosen2;
            return {
              ...mk,
              kodeDosen1: nextD1,
              kodeDosen2: nextD2,
              rawDosen1:
                nextD1 === null ? 'Dosen kosong (dihapus)' : mk.rawDosen1,
              statusAntrean:
                nextD1 === null ? 'pending_dosen' : mk.statusAntrean,
            };
          }),
        );
      }

      if (shouldSyncWithBackend()) {
        void apiRequest(
          `/api/v1/dosen/${encodeURIComponent(target)}?force=${force ? '1' : '0'}`,
          { method: 'DELETE' },
        ).catch(() => {});
      }

      return { ok: true, affectedCount: affected.length };
    },
    [updateRawCourses, updateRawDosen],
  );

  const importDosenRows = useCallback(
    (rows: ParsedDosenRow[]) => {
      const existingCodes = new Set(rawDosenRef.current.map((d) => d.kode));
      const added: RawDosenRecord[] = [];
      const duplicates: string[] = [];

      for (const row of rows) {
        const kode = normalizeKodeDosen(row.kode);
        const nama = row.nama.trim();
        if (!kode || !nama) continue;
        if (existingCodes.has(kode)) {
          duplicates.push(`${kode} (${nama})`);
          continue;
        }
        existingCodes.add(kode);
        added.push({
          kode,
          nama,
          status: row.status,
          ketersediaan: {
            kodeDosen: kode,
            hari: [...WORK_DAYS],
            startTime: '07:00',
            endTime: '18:00',
            isCustom: false,
          },
        });
      }

      if (added.length > 0) {
        const nextDosen = updateRawDosen((prev) => [...prev, ...added]);
        updateRawCourses((prev) =>
          resolvePendingCoursesWithDosen(nextDosen, prev),
        );
      }

      if (shouldSyncWithBackend()) {
        void apiRequest('/api/v1/dosen/impor', {
          method: 'POST',
          body: JSON.stringify({ rows }),
        }).catch(() => {});
      }

      return {
        importedCount: added.length,
        duplicateCount: duplicates.length,
        duplicates,
      };
    },
    [resolvePendingCoursesWithDosen, updateRawCourses, updateRawDosen],
  );

  const updateKetersediaanDosen = useCallback(
    (
      kodeDosen: string,
      input: {
        hari?: DayName[];
        startTime?: string;
        endTime?: string;
        jamPerHari?: Partial<Record<DayName, DailyTimeWindow>>;
        reset?: boolean;
      },
    ) => {
      const target = normalizeKodeDosen(kodeDosen);
      if (input.reset) {
        updateRawDosen((prev) =>
          prev.map((d) =>
            d.kode === target
              ? {
                  ...d,
                  ketersediaan: {
                    kodeDosen: target,
                    hari: [...WORK_DAYS],
                    startTime: '07:00',
                    endTime: '18:00',
                    isCustom: false,
                  },
                }
              : d,
          ),
        );
        if (shouldSyncWithBackend()) {
          void apiRequest(
            `/api/v1/dosen/${encodeURIComponent(target)}/ketersediaan`,
            {
              method: 'PUT',
              body: JSON.stringify({ reset: true }),
            },
          ).catch(() => {});
        }
        return { ok: true };
      }

      const rawHari = input.hari ?? [...WORK_DAYS];
      const hari = ALL_DAYS.filter((d) => rawHari.includes(d));
      if (hari.length === 0) {
        return {
          ok: false,
          error: 'Pilih minimal satu hari mengajar yang diizinkan.',
        };
      }

      const fallbackStart = input.startTime ?? '07:00';
      const fallbackEnd = input.endTime ?? '18:00';
      const jamPerHari: Partial<Record<DayName, DailyTimeWindow>> = {};
      let minStartMin = 24 * 60;
      let maxEndMin = 0;
      let summaryStart = fallbackStart;
      let summaryEnd = fallbackEnd;

      for (const day of hari) {
        const custom = input.jamPerHari?.[day];
        const dayStart = custom?.startTime || fallbackStart;
        const dayEnd = custom?.endTime || fallbackEnd;
        const sMin = timeToMinutes(dayStart);
        const eMin = timeToMinutes(dayEnd);
        if (sMin >= eMin) {
          return {
            ok: false,
            error: `Jam mulai mengajar hari ${day} harus lebih awal daripada jam selesai.`,
          };
        }
        jamPerHari[day] = { startTime: dayStart, endTime: dayEnd };
        if (sMin < minStartMin) {
          minStartMin = sMin;
          summaryStart = dayStart;
        }
        if (eMin > maxEndMin) {
          maxEndMin = eMin;
          summaryEnd = dayEnd;
        }
      }

      const isDefault =
        hari.length === WORK_DAYS.length &&
        WORK_DAYS.every((wd) => hari.includes(wd)) &&
        hari.every((wd) => {
          const dw = jamPerHari[wd];
          return dw?.startTime === '07:00' && dw?.endTime === '18:00';
        });

      updateRawDosen((prev) =>
        prev.map((d) =>
          d.kode === target
            ? {
                ...d,
                ketersediaan: {
                  kodeDosen: target,
                  hari,
                  startTime: summaryStart,
                  endTime: summaryEnd,
                  jamPerHari,
                  isCustom: !isDefault,
                },
              }
            : d,
        ),
      );

      if (shouldSyncWithBackend()) {
        void apiRequest(
          `/api/v1/dosen/${encodeURIComponent(target)}/ketersediaan`,
          {
            method: 'PUT',
            body: JSON.stringify({
              hari,
              startTime: summaryStart,
              endTime: summaryEnd,
              jamPerHari,
            }),
          },
        ).catch(() => {});
      }

      return { ok: true };
    },
    [updateRawDosen],
  );

  const importCourseRows = useCallback(
    (rows: ParsedCourseRow[], fileName = 'Berkas_Kaprodi.xlsx') => {
      const currentCourses = rawCoursesRef.current;
      const currentDosen = rawDosenRef.current;
      let nextId =
        currentCourses.reduce((max, c) => Math.max(max, c.id), 0) + 1;
      const existingKeys = new Set(
        currentCourses.map((c) =>
          buildCourseUniqueKey(c.prodi, c.kode, c.nama, c.semester, c.kelas),
        ),
      );

      const nextDosenList = [...currentDosen];
      const usedDosenCodes = new Set(
        nextDosenList.map((d) => d.kode.toUpperCase()),
      );
      let dosenSeq = nextDosenList.length + 1;
      let autoRegisteredDosenCount = 0;

      function resolveOrAutoCreateDosen(
        rawNameOrCode: string,
        explicitCode?: string,
      ): string | null {
        const cleanCode = (explicitCode ?? '').trim().toUpperCase();
        const cleanName = rawNameOrCode.trim();
        if (
          (!cleanCode || cleanCode === '-') &&
          (!cleanName || cleanName === '-')
        ) {
          return null;
        }

        // 1. If explicit code is provided (from Kode Dosen 1 / Kode Dosen 2 column)
        if (cleanCode && cleanCode !== '-') {
          const existingByCode = nextDosenList.find(
            (d) => d.kode.toUpperCase() === cleanCode,
          );
          if (existingByCode) {
            // If existing lecturer only had a placeholder name equal to its code and now we have a full name, enrich it
            if (
              cleanName &&
              cleanName !== '-' &&
              existingByCode.nama.toUpperCase() === existingByCode.kode
            ) {
              existingByCode.nama = cleanName;
            }
            return existingByCode.kode;
          }

          const nama = cleanName && cleanName !== '-' ? cleanName : cleanCode;
          usedDosenCodes.add(cleanCode);
          autoRegisteredDosenCount++;
          nextDosenList.push({
            kode: cleanCode,
            nama,
            status: 'Dosen Tetap',
            ketersediaan: {
              kodeDosen: cleanCode,
              hari: [...WORK_DAYS],
              startTime: '07:00',
              endTime: '18:00',
              isCustom: false,
            },
          });
          return cleanCode;
        }

        // 2. Otherwise match by code or name from single cell (9-column backward compatibility)
        const matched = matchDosenByCodeOrName(cleanName, nextDosenList);
        if (matched) return matched.kode;

        const codePrefixMatch = /^([A-Z]{1,6}\d{1,5})\s*[-–:]\s*(.+)$/i.exec(
          cleanName,
        );
        let kode = codePrefixMatch?.[1]?.toUpperCase() ?? '';
        const nama = codePrefixMatch?.[2]?.trim() || cleanName;

        if (!kode || usedDosenCodes.has(kode)) {
          if (
            /^[A-Z]{2,6}\d{1,5}$/i.test(cleanName) &&
            !usedDosenCodes.has(cleanName.toUpperCase())
          ) {
            kode = cleanName.toUpperCase();
          } else {
            do {
              kode = `DSN${String(dosenSeq++).padStart(3, '0')}`;
            } while (usedDosenCodes.has(kode));
          }
        }

        usedDosenCodes.add(kode);
        autoRegisteredDosenCount++;
        nextDosenList.push({
          kode,
          nama,
          status: 'Dosen Tetap',
          ketersediaan: {
            kodeDosen: kode,
            hari: [...WORK_DAYS],
            startTime: '07:00',
            endTime: '18:00',
            isCustom: false,
          },
        });
        return kode;
      }

      const newRecords: RawCourseRecord[] = [];
      const usedTokens = new Set(
        currentCourses
          .map((c) => c.pjmkToken)
          .filter((t) => isValidPjmkToken(t)),
      );
      let acceptedCount = 0;
      const pendingDosenCount = 0;
      const rejectedReasons: string[] = [];

      for (const row of rows) {
        const prodi = normalizeProdi(row.prodi);
        const kode = row.kode.trim().toUpperCase();
        const nama = row.nama.trim();
        const sks = normalizeSks(row.sks);
        const semester = normalizeDecimalText(row.semester || '1');
        const kebutuhanRuang = normalizeKebutuhanRuang(row.kebutuhanRuang);

        if (!kode || !nama) {
          rejectedReasons.push(
            'Baris dilewati karena Kode atau Nama MK kosong.',
          );
          continue;
        }

        const kodeDosen1 =
          resolveOrAutoCreateDosen(row.dosen1, row.kodeDosen1) ??
          resolveOrAutoCreateDosen('Dosen Pengampu');
        const rawCode2 =
          row.dosen2 || row.kodeDosen2
            ? resolveOrAutoCreateDosen(row.dosen2, row.kodeDosen2)
            : null;
        const kodeDosen2 =
          rawCode2 && rawCode2 !== kodeDosen1 ? rawCode2 : null;

        const splitClasses = splitCombinedClasses(row.kelas);
        for (const kelas of splitClasses) {
          const uniqueKey = buildCourseUniqueKey(
            prodi,
            kode,
            nama,
            semester,
            kelas,
          );
          if (existingKeys.has(uniqueKey)) {
            rejectedReasons.push(
              `Duplikat MK: ${prodi} • ${kode} • Sem ${semester} • Kelas ${kelas}`,
            );
            continue;
          }
          existingKeys.add(uniqueKey);

          let parkedReason: string | null = null;
          if (kebutuhanRuang === 'Online') {
            parkedReason = 'Mata kuliah Online/Daring';
          } else if (sks === 0) {
            parkedReason = 'Mata kuliah 0 SKS';
          }

          const pjmkToken = generatePjmkToken(usedTokens);
          usedTokens.add(pjmkToken);
          const resolvedSourceFile = row.sourceFile || fileName;

          newRecords.push({
            id: nextId++,
            prodi,
            kode,
            nama,
            sks,
            semester,
            kelas,
            kodeDosen1,
            kodeDosen2,
            rawDosen1: null,
            rawDosen2: null,
            kebutuhanRuang,
            statusAntrean: 'ready',
            segments: [],
            parkedReason,
            sourceFile: resolvedSourceFile,
            pjmkToken,
          });

          acceptedCount++;
        }
      }

      const syncedDosen =
        autoRegisteredDosenCount > 0
          ? updateRawDosen(nextDosenList)
          : rawDosenRef.current;

      const syncedCourses =
        newRecords.length > 0
          ? updateRawCourses((prev) => [...prev, ...newRecords])
          : rawCoursesRef.current;

      if (newRecords.length > 0) {
        setUploadedFiles((prev) => [
          ...prev.filter((f) => f.fileName !== fileName),
          { fileName, courseCount: newRecords.length },
        ]);
      }

      if (autoRegisteredDosenCount > 0 || newRecords.length > 0) {
        syncSnapshotToBackend({
          dosen: syncedDosen,
          courses: syncedCourses,
          pengaturanWaktu: pengaturanWaktuRef.current,
        });
      }

      return {
        acceptedCount,
        autoRegisteredDosenCount,
        pendingDosenCount,
        rejectedCount: rejectedReasons.length,
        rejectedReasons,
      };
    },
    [syncSnapshotToBackend, updateRawCourses, updateRawDosen],
  );

  const addManualCourse = useCallback(
    (input: {
      prodi: string;
      kode: string;
      nama: string;
      sks: number;
      semester: string;
      kelas: string;
      kodeDosen1: string;
      kodeDosen2?: string | null;
      kebutuhanRuang: KebutuhanRuang;
    }) => {
      const prodi = normalizeProdi(input.prodi);
      const kode = input.kode.trim().toUpperCase();
      const nama = input.nama.trim();
      const sks = normalizeSks(input.sks);
      const semester = normalizeDecimalText(input.semester || '1');
      const kodeDosen1 = normalizeKodeDosen(input.kodeDosen1);
      const kodeDosen2 = input.kodeDosen2?.trim()
        ? normalizeKodeDosen(input.kodeDosen2)
        : null;

      if (!kode || !nama || !semester || !kodeDosen1) {
        return {
          ok: false,
          error: 'Semua field wajib (termasuk Dosen 1) harus diisi.',
          createdCount: 0,
        };
      }
      if (kodeDosen2 && kodeDosen1 === kodeDosen2) {
        return {
          ok: false,
          error: 'Dosen 1 dan Dosen 2 tidak boleh sama.',
          createdCount: 0,
        };
      }
      const currentDosen = rawDosenRef.current;
      const currentCourses = rawCoursesRef.current;
      if (!currentDosen.some((d) => d.kode === kodeDosen1)) {
        return {
          ok: false,
          error: `Kode dosen ${kodeDosen1} tidak ditemukan di Data Dosen.`,
          createdCount: 0,
        };
      }
      if (kodeDosen2 && !currentDosen.some((d) => d.kode === kodeDosen2)) {
        return {
          ok: false,
          error: `Kode dosen ${kodeDosen2} tidak ditemukan di Data Dosen.`,
          createdCount: 0,
        };
      }

      const splitClasses = splitCombinedClasses(input.kelas);
      let nextId =
        currentCourses.reduce((max, c) => Math.max(max, c.id), 0) + 1;
      const usedTokens = new Set(
        currentCourses
          .map((c) => c.pjmkToken)
          .filter((t) => isValidPjmkToken(t)),
      );
      const toAdd: RawCourseRecord[] = [];

      for (const kelas of splitClasses) {
        const dup = currentCourses.some(
          (c) =>
            c.prodi.toUpperCase() === prodi.toUpperCase() &&
            c.kode.toUpperCase() === kode &&
            c.semester === semester &&
            c.kelas.toUpperCase() === kelas.toUpperCase(),
        );
        if (dup) {
          return {
            ok: false,
            error: `Mata kuliah ${kode} (${prodi} Semester ${semester} Kelas ${kelas}) sudah ada di antrean.`,
            createdCount: 0,
          };
        }

        let parkedReason: string | null = null;
        if (input.kebutuhanRuang === 'Online') {
          parkedReason = 'Mata kuliah Online/Daring';
        } else if (sks === 0) {
          parkedReason = 'Mata kuliah 0 SKS';
        }

        const pjmkToken = generatePjmkToken(usedTokens);
        usedTokens.add(pjmkToken);

        toAdd.push({
          id: nextId++,
          prodi,
          kode,
          nama,
          sks,
          semester,
          kelas,
          kodeDosen1,
          kodeDosen2,
          rawDosen1: null,
          rawDosen2: null,
          kebutuhanRuang: input.kebutuhanRuang,
          statusAntrean: 'ready',
          segments: [],
          parkedReason,
          sourceFile: 'Input Manual',
          pjmkToken,
        });
      }

      const nextCourses = updateRawCourses((prev) => [...prev, ...toAdd]);
      syncSnapshotToBackend({
        dosen: rawDosenRef.current,
        courses: nextCourses,
        pengaturanWaktu: pengaturanWaktuRef.current,
      });
      return { ok: true, createdCount: toAdd.length };
    },
    [syncSnapshotToBackend, updateRawCourses],
  );

  const mapPendingCourseLecturers = useCallback(
    (
      courseId: number,
      input: { kodeDosen1: string; kodeDosen2?: string | null },
    ) => {
      const d1 = normalizeKodeDosen(input.kodeDosen1);
      const d2 = input.kodeDosen2?.trim()
        ? normalizeKodeDosen(input.kodeDosen2)
        : null;

      const currentDosen = rawDosenRef.current;
      if (!d1 || !currentDosen.some((d) => d.kode === d1)) {
        return { ok: false, error: 'Pilih Dosen 1 yang terdaftar.' };
      }
      if (d2 && d1 === d2) {
        return { ok: false, error: 'Dosen 1 dan Dosen 2 tidak boleh sama.' };
      }
      if (d2 && !currentDosen.some((d) => d.kode === d2)) {
        return { ok: false, error: 'Pilih Dosen 2 yang terdaftar.' };
      }

      const nextCourses = updateRawCourses((prev) =>
        prev.map((mk) =>
          mk.id === courseId
            ? {
                ...mk,
                kodeDosen1: d1,
                kodeDosen2: d2,
                rawDosen1: null,
                rawDosen2: null,
                statusAntrean: 'ready' as const,
              }
            : mk,
        ),
      );
      syncSnapshotToBackend({
        dosen: rawDosenRef.current,
        courses: nextCourses,
        pengaturanWaktu: pengaturanWaktuRef.current,
      });
      return { ok: true };
    },
    [syncSnapshotToBackend, updateRawCourses],
  );

  const autoRegisterAllPendingLecturers = useCallback(() => {
    const nextDosen = [...rawDosenRef.current];
    const usedCodes = new Set(nextDosen.map((d) => d.kode.toUpperCase()));
    let seq = nextDosen.length + 1;
    let registeredLecturersCount = 0;

    function ensureLecturerRegistered(rawText: string | null): string | null {
      const clean = (rawText ?? '').trim();
      if (!clean || clean === '-' || clean === 'Dosen 1 kosong') return null;

      const existing = matchDosenByCodeOrName(clean, nextDosen);
      if (existing) return existing.kode;

      // Check if rawText starts with a code like "DSN015 - Nama" or "D015 Nama"
      const codePrefixMatch = /^([A-Z]{1,6}\d{1,5})\s*[-–:]?\s*(.+)$/i.exec(
        clean,
      );
      let kode = codePrefixMatch?.[1]?.toUpperCase() ?? '';
      const nama = codePrefixMatch?.[2]?.trim() || clean;

      if (!kode || usedCodes.has(kode)) {
        do {
          kode = `DSN${String(seq++).padStart(3, '0')}`;
        } while (usedCodes.has(kode));
      }

      usedCodes.add(kode);
      registeredLecturersCount++;
      nextDosen.push({
        kode,
        nama,
        status: 'Dosen Tetap',
        ketersediaan: {
          kodeDosen: kode,
          hari: [...WORK_DAYS],
          startTime: '07:00',
          endTime: '18:00',
          isCustom: false,
        },
      });
      return kode;
    }

    let resolvedCoursesCount = 0;
    const syncedDosen = updateRawDosen(nextDosen);
    const nextCourses = updateRawCourses((prev) =>
      prev.map((mk) => {
        if (mk.statusAntrean !== 'pending_dosen') return mk;
        const kode1 =
          mk.kodeDosen1 ??
          ensureLecturerRegistered(mk.rawDosen1) ??
          nextDosen[0]?.kode ??
          null;
        const kode2 =
          mk.kodeDosen2 ??
          (mk.rawDosen2 ? ensureLecturerRegistered(mk.rawDosen2) : null);

        if (kode1) {
          resolvedCoursesCount++;
          return {
            ...mk,
            kodeDosen1: kode1,
            kodeDosen2: kode2 && kode2 !== kode1 ? kode2 : null,
            rawDosen1: null,
            rawDosen2: null,
            statusAntrean: 'ready' as const,
          };
        }
        return mk;
      }),
    );

    if (registeredLecturersCount > 0) {
      updateRawDosen(nextDosen);
    }

    syncSnapshotToBackend({
      dosen: registeredLecturersCount > 0 ? nextDosen : syncedDosen,
      courses: nextCourses,
      pengaturanWaktu: pengaturanWaktuRef.current,
    });

    return {
      registeredLecturersCount,
      resolvedCoursesCount,
    };
  }, [syncSnapshotToBackend, updateRawCourses, updateRawDosen]);

  const deleteCourse = useCallback(
    (courseId: number) => {
      const nextCourses = updateRawCourses((prev) =>
        prev.filter((c) => c.id !== courseId),
      );
      syncSnapshotToBackend({
        dosen: rawDosenRef.current,
        courses: nextCourses,
        pengaturanWaktu: pengaturanWaktuRef.current,
      });
    },
    [syncSnapshotToBackend, updateRawCourses],
  );

  const clearAllCourses = useCallback(() => {
    updateRawCourses([]);
    setUploadedFiles([]);
    setLastAudit(null);
    syncSnapshotToBackend({
      dosen: rawDosenRef.current,
      courses: [],
      pengaturanWaktu: pengaturanWaktuRef.current,
      lastAudit: null,
    });
  }, [syncSnapshotToBackend, updateRawCourses]);

  const validatePlacementAgainstList = useCallback(
    (
      targetCourse: RawCourseRecord,
      candidateSegments: CandidateSegmentInput[],
      allCoursesList: RawCourseRecord[],
      strict: boolean,
      ignoreCourseIds?: number | number[],
    ): PlacementValidationResult => {
      const currentDosenMap = new Map(
        rawDosenRef.current.map((d) => [d.kode, d]),
      );
      return evaluatePlacementAgainstList(
        targetCourse,
        candidateSegments,
        allCoursesList,
        strict,
        currentDosenMap,
        roomsMap,
        pengaturanWaktuRef.current,
        ignoreCourseIds,
      );
    },
    [roomsMap],
  );

  const validatePlacement = useCallback(
    (
      courseId: number,
      candidateSegments: CandidateSegmentInput[],
      ignoreCourseIds?: number | number[],
    ): PlacementValidationResult => {
      const currentCourses = rawCoursesRef.current;
      const target = currentCourses.find((c) => c.id === courseId);
      if (!target) {
        return { valid: false, reason: 'Mata kuliah tidak ditemukan.' };
      }
      return validatePlacementAgainstList(
        target,
        candidateSegments,
        currentCourses,
        strictConflictValidation,
        ignoreCourseIds,
      );
    },
    [strictConflictValidation, validatePlacementAgainstList],
  );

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

  const placeCourse = useCallback(
    (
      courseId: number,
      candidateSegments: CandidateSegmentInput[],
      confirmSplit = false,
      displacedCourseIds: number[] = [],
    ): PlacementValidationResult => {
      const currentCourses = rawCoursesRef.current;
      const target = currentCourses.find((c) => c.id === courseId);
      if (!target) {
        return { valid: false, reason: 'Mata kuliah tidak ditemukan.' };
      }

      const check = validatePlacementAgainstList(
        target,
        candidateSegments,
        currentCourses,
        strictConflictValidation,
        displacedCourseIds,
      );

      let finalSegments = candidateSegments;
      if (!check.valid) {
        if (
          check.requiresSplitConfirm &&
          confirmSplit &&
          check.splitValid &&
          check.splitProposal
        ) {
          finalSegments = check.splitProposal;
        } else {
          return check;
        }
      }

      const displacedSet = new Set(displacedCourseIds);
      pushUndo(
        `Memindahkan MK ${target.kode} (${target.kelas})`,
        currentCourses,
      );
      const nextCourses = updateRawCourses((prev) =>
        prev.map((c) => {
          if (c.id === courseId) {
            return {
              ...c,
              segments: finalSegments.map((s) => ({ ...s })),
              parkedReason: null,
            };
          }
          if (displacedSet.has(c.id)) {
            return {
              ...c,
              segments: [],
              parkedReason: `Digantikan oleh MK ${target.kode} (${target.kelas})`,
            };
          }
          return c;
        }),
      );
      syncSnapshotToBackend({
        dosen: rawDosenRef.current,
        courses: nextCourses,
        pengaturanWaktu: pengaturanWaktuRef.current,
      });

      return { valid: true, reason: null };
    },
    [
      pushUndo,
      strictConflictValidation,
      syncSnapshotToBackend,
      updateRawCourses,
      validatePlacementAgainstList,
    ],
  );

  const relocateAndPlace = useCallback(
    (
      courseId: number,
      candidateSegments: CandidateSegmentInput[],
      relocateCourseId: number,
      relocateSegments: CandidateSegmentInput[],
    ): PlacementValidationResult => {
      const currentCourses = rawCoursesRef.current;
      const target = currentCourses.find((c) => c.id === courseId);
      const relocateTarget = currentCourses.find(
        (c) => c.id === relocateCourseId,
      );
      if (!target || !relocateTarget) {
        return { valid: false, reason: 'Mata kuliah tidak ditemukan.' };
      }

      const checkPrimary = validatePlacementAgainstList(
        target,
        candidateSegments,
        currentCourses,
        strictConflictValidation,
        [relocateCourseId],
      );
      if (!checkPrimary.valid) {
        return checkPrimary;
      }

      const simulatedList = currentCourses.map((c) =>
        c.id === courseId
          ? {
              ...c,
              segments: candidateSegments.map((s) => ({ ...s })),
              parkedReason: null,
            }
          : c,
      );
      const checkRelocate = validatePlacementAgainstList(
        relocateTarget,
        relocateSegments,
        simulatedList,
        strictConflictValidation,
      );
      if (!checkRelocate.valid) {
        return checkRelocate;
      }

      pushUndo(
        `Relokasi MK ${relocateTarget.kode} & tempatkan MK ${target.kode}`,
        currentCourses,
      );
      const nextCourses = updateRawCourses((prev) =>
        prev.map((c) => {
          if (c.id === courseId) {
            return {
              ...c,
              segments: candidateSegments.map((s) => ({ ...s })),
              parkedReason: null,
            };
          }
          if (c.id === relocateCourseId) {
            return {
              ...c,
              segments: relocateSegments.map((s) => ({ ...s })),
              parkedReason: null,
            };
          }
          return c;
        }),
      );
      syncSnapshotToBackend({
        dosen: rawDosenRef.current,
        courses: nextCourses,
        pengaturanWaktu: pengaturanWaktuRef.current,
      });

      return { valid: true, reason: null };
    },
    [
      pushUndo,
      strictConflictValidation,
      syncSnapshotToBackend,
      updateRawCourses,
      validatePlacementAgainstList,
    ],
  );

  const parkCourse = useCallback(
    (courseId: number, reason = 'Diparkir manual oleh Admin') => {
      const currentCourses = rawCoursesRef.current;
      const target = currentCourses.find((c) => c.id === courseId);
      if (!target) return;
      pushUndo(`Memarkir MK ${target.kode} (${target.kelas})`, currentCourses);
      const nextCourses = updateRawCourses((prev) =>
        prev.map((c) =>
          c.id === courseId
            ? {
                ...c,
                segments: [],
                parkedReason: reason,
              }
            : c,
        ),
      );
      syncSnapshotToBackend({
        dosen: rawDosenRef.current,
        courses: nextCourses,
        pengaturanWaktu: pengaturanWaktuRef.current,
      });
    },
    [pushUndo, syncSnapshotToBackend, updateRawCourses],
  );

  const swapCourses = useCallback(
    (
      courseIdA: number,
      courseIdB: number,
    ): { valid: boolean; reason: string | null } => {
      const currentCourses = rawCoursesRef.current;
      const courseA = currentCourses.find((c) => c.id === courseIdA);
      const courseB = currentCourses.find((c) => c.id === courseIdB);
      if (!courseA || !courseB) {
        return { valid: false, reason: 'Mata kuliah tidak ditemukan.' };
      }
      if (courseA.segments.length > 1 || courseB.segments.length > 1) {
        return {
          valid: false,
          reason:
            'Swap dengan mata kuliah terpecah (di jam istirahat) tidak diizinkan.',
        };
      }
      const segA = courseA.segments[0];
      const segB = courseB.segments[0];
      if (!segA || !segB) {
        return {
          valid: false,
          reason:
            'Kedua mata kuliah harus berada di matriks ruangan untuk ditukar.',
        };
      }
      if (
        segA.pos === 0 ||
        segB.pos === 0 ||
        segA.includeBreak ||
        segB.includeBreak
      ) {
        return {
          valid: false,
          reason:
            'Swap langsung pada mata kuliah yang menabrak jam istirahat tidak diizinkan. Pindahkan salah satu kartu terlebih dahulu.',
        };
      }

      const nextForA: CandidateSegmentInput[] = [
        {
          day: segB.day,
          room: segB.room,
          pos: segB.pos,
          len: Math.max(1, courseA.sks),
        },
      ];
      const nextForB: CandidateSegmentInput[] = [
        {
          day: segA.day,
          room: segA.room,
          pos: segA.pos,
          len: Math.max(1, courseB.sks),
        },
      ];

      const checkA = validatePlacementAgainstList(
        courseA,
        nextForA,
        currentCourses,
        strictConflictValidation,
        courseB.id,
      );
      if (!checkA.valid) {
        return {
          valid: false,
          reason: `Swap ditolak untuk MK ${courseA.kode}: ${checkA.reason ?? 'Konflik jadwal.'}`,
        };
      }

      const checkB = validatePlacementAgainstList(
        courseB,
        nextForB,
        currentCourses,
        strictConflictValidation,
        courseA.id,
      );
      if (!checkB.valid) {
        return {
          valid: false,
          reason: `Swap ditolak untuk MK ${courseB.kode}: ${checkB.reason ?? 'Konflik jadwal.'}`,
        };
      }

      pushUndo(
        `Menukar jadwal MK ${courseA.kode} dengan ${courseB.kode}`,
        currentCourses,
      );

      const nextCourses = updateRawCourses((prev) =>
        prev.map((c) => {
          if (c.id === courseA.id) {
            return { ...c, segments: nextForA, parkedReason: null };
          }
          if (c.id === courseB.id) {
            return { ...c, segments: nextForB, parkedReason: null };
          }
          return c;
        }),
      );
      syncSnapshotToBackend({
        dosen: rawDosenRef.current,
        courses: nextCourses,
        pengaturanWaktu: pengaturanWaktuRef.current,
      });

      return { valid: true, reason: null };
    },
    [
      pushUndo,
      strictConflictValidation,
      syncSnapshotToBackend,
      updateRawCourses,
      validatePlacementAgainstList,
    ],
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
  }, [syncSnapshotToBackend, undoStack, updateRawCourses]);

  const setCourseActiveDosenMode = useCallback(
    (courseId: number, mode: ActiveDosenMode) => {
      const nextCourses = updateRawCourses((prev) =>
        prev.map((c) => {
          if (c.id !== courseId) return c;
          const nextReason =
            mode !== 'both' &&
            c.segments.length === 0 &&
            c.parkedReason?.includes('Irisan hari/jam')
              ? 'Belum terjadwal'
              : c.parkedReason;
          return {
            ...c,
            activeDosenMode: mode,
            parkedReason: nextReason,
          };
        }),
      );
      syncSnapshotToBackend({
        dosen: rawDosenRef.current,
        courses: nextCourses,
        pengaturanWaktu: pengaturanWaktuRef.current,
      });
    },
    [syncSnapshotToBackend, updateRawCourses],
  );

  /**
   * PRD Section 6.4 (FR-G1..FR-G11):
   * Stage 1: Ruang Kelas Biasa -> Rooms 1..22
   * Stage 2: Laboratorium Praktikum -> Remaining slots in Rooms 1..22
   * Rooms 23..37 left empty. Online & 0 SKS parked. Never splits across break.
   * Soft constraints: daily SKS balancing per lecturer (target diff <= 2 SKS), matrix daily SKS balance, room variety per lecturer.
   */
  const generateSchedule = useCallback((): AuditReport => {
    const currentCourses = rawCoursesRef.current;
    const currentDosen = rawDosenRef.current;
    const currentSettings = pengaturanWaktuRef.current;
    pushUndo('Menjalankan Generator Jadwal Otomatis', currentCourses);
    const { nextCourses, audit } = generateSchedulePlan(
      currentCourses,
      currentDosen,
      currentSettings,
      dedicatedLabRouting,
    );
    updateRawCourses(nextCourses);

    setLastAudit(audit);

    syncSnapshotToBackend({
      dosen: currentDosen,
      courses: nextCourses,
      pengaturanWaktu: currentSettings,
      lastAudit: audit,
    });

    return audit;
  }, [dedicatedLabRouting, pushUndo, syncSnapshotToBackend, updateRawCourses]);

  const updatePengaturanWaktu = useCallback(
    (next: Partial<PengaturanWaktu>) => {
      const merged: PengaturanWaktu = {
        ...pengaturanWaktuRef.current,
        ...next,
      };
      if (merged.durasiSks < 15 || merged.durasiSks > 120) {
        return {
          ok: false,
          error: 'Durasi per SKS harus berada di antara 15 sampai 120 menit.',
        };
      }
      if (merged.istirahatMulai && merged.istirahatSelesai) {
        const startMin = timeToMinutes(merged.mulaiPagi);
        const bStart = timeToMinutes(merged.istirahatMulai);
        const bEnd = timeToMinutes(merged.istirahatSelesai);
        if (bStart < startMin + merged.durasiSks) {
          return {
            ok: false,
            error:
              'Jam mulai istirahat harus memberi ruang minimal 1 SKS setelah jam mulai pagi.',
          };
        }
        if (bEnd <= bStart) {
          return {
            ok: false,
            error:
              'Jam selesai istirahat harus lebih akhir dari jam mulai istirahat.',
          };
        }
        const breakMins = bEnd - bStart;
        if (breakMins < 15 || breakMins > 240) {
          return {
            ok: false,
            error:
              'Durasi istirahat harus berada di antara 15 sampai 240 menit.',
          };
        }
        merged.istirahat = breakMins;
      } else if (merged.istirahat < 15 || merged.istirahat > 240) {
        return {
          ok: false,
          error: 'Durasi istirahat harus berada di antara 15 sampai 240 menit.',
        };
      }

      if (merged.istirahatMulaiJumat && merged.mulaiSiangJumat) {
        const fStart = timeToMinutes(merged.mulaiPagiJumat);
        const fbStart = timeToMinutes(merged.istirahatMulaiJumat);
        const fbEnd = timeToMinutes(merged.mulaiSiangJumat);
        if (fbStart < fStart + merged.durasiSks) {
          return {
            ok: false,
            error:
              'Jam mulai istirahat Jumat harus memberi ruang minimal 1 SKS setelah jam mulai pagi Jumat.',
          };
        }
        if (fbEnd <= fbStart || fbEnd - fbStart < 15 || fbEnd - fbStart > 240) {
          return {
            ok: false,
            error:
              'Rentang jam istirahat Jumat harus valid dengan durasi 15 sampai 240 menit.',
          };
        }
      }

      updatePengaturanWaktuState(merged);

      syncSnapshotToBackend({
        dosen: rawDosenRef.current,
        courses: rawCoursesRef.current,
        pengaturanWaktu: merged,
      });

      return { ok: true };
    },
    [syncSnapshotToBackend, updatePengaturanWaktuState],
  );

  const value: JadwalStoreContextValue = {
    rooms,
    dosenList,
    courses,
    readyCourses,
    pendingDosenCourses,
    scheduledCourses,
    parkedCourses,
    temporaryChanges,
    roomLoans,
    pengaturanWaktu,
    lastAudit,
    uploadedFiles,
    strictConflictValidation,
    dedicatedLabRouting,
    canUndo: undoStack.length > 0,
    lastUndoMessage,
    setStrictConflictValidation,
    setDedicatedLabRouting,
    addDosen,
    updateDosen,
    deleteDosen,
    importDosenRows,
    updateKetersediaanDosen,
    importCourseRows,
    addManualCourse,
    mapPendingCourseLecturers,
    autoRegisterAllPendingLecturers,
    deleteCourse,
    clearAllCourses,
    generateSchedule,
    validatePlacement,
    placeCourse,
    relocateAndPlace,
    parkCourse,
    setCourseActiveDosenMode,
    swapCourses,
    undoLastScheduleAction,
    updatePengaturanWaktu,
    refreshFromBackend,
  };

  return (
    <JadwalStoreContext.Provider value={value}>
      {children}
    </JadwalStoreContext.Provider>
  );
}

export function useOptionalJadwalStore(): JadwalStoreContextValue | null {
  return useContext(JadwalStoreContext);
}

export function useJadwalStore(): JadwalStoreContextValue {
  const ctx = useContext(JadwalStoreContext);
  if (!ctx) {
    throw new Error('useJadwalStore must be used inside a JadwalProvider');
  }
  return ctx;
}

export type {
  CandidateSegmentInput,
  PlacementValidationResult,
} from './placement';
