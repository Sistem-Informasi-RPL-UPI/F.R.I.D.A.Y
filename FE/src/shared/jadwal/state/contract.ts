import {
  type ActiveDosenMode,
  type AuditReport,
  type DailyTimeWindow,
  type DayName,
  type Dosen,
  type DosenStatus,
  type KebutuhanRuang,
  type MataKuliah,
  type PengaturanWaktu,
  type RoomLoanOverlay,
  type Ruangan,
  type TemporaryScheduleOverlay,
  type UploadedFileChip,
} from '../types';
import { type ParsedCourseRow, type ParsedDosenRow } from '../xlsxHelper';
import {
  type CandidateSegmentInput,
  type PlacementValidationResult,
} from '../placement';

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
  generateScheduleAsync: (signal: AbortSignal) => Promise<AuditReport>;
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
