import { useCallback, useEffect, useRef } from 'react';
import { apiRequest } from '../../api/client';
import {
  generatePjmkToken,
  isValidPjmkToken,
  normalizeKodeDosen,
  type AuditReport,
  type DosenStatus,
  type KetersediaanDosen,
  type MataKuliah,
  type PengaturanWaktu,
  type RoomLoanOverlay,
  type Ruangan,
  type TemporaryScheduleOverlay,
} from '../types';
import { type RawCourseRecord, type RawDosenRecord } from '../courseRecords';
import { normalizeWorkDaysOrder } from '../courseOrdering';
import { DEFAULT_SETTINGS } from '../initialState';
import type { JadwalState } from './useJadwalState';
import { shouldSyncWithBackend } from './backend';

interface BackendJadwalStateResponse {
  data?: {
    dosen?: Array<
      Partial<RawDosenRecord> & { ketersediaan?: Partial<KetersediaanDosen> }
    >;
    rooms?: Ruangan[];
    courses?: Array<Partial<MataKuliah> & { pjmkToken?: string }>;
    scheduled_courses?: MataKuliah[];
    pengaturanWaktu?: PengaturanWaktu;
    temporaryChanges?: TemporaryScheduleOverlay[];
    roomLoans?: RoomLoanOverlay[];
  };
}

export function useJadwalSyncController(
  state: JadwalState,
  refreshOnEnter: boolean,
) {
  const {
    rawCoursesRef,
    updateRawDosen,
    updateRawCourses,
    updatePengaturanWaktuState,
    setTemporaryChanges,
    setRooms,
    setRoomLoans,
  } = state;

  const pendingSync = useRef(Promise.resolve());

  const saveSnapshotToBackend = useCallback(
    (snapshot: {
      dosen: RawDosenRecord[];
      courses: RawCourseRecord[];
      pengaturanWaktu: PengaturanWaktu;
      lastAudit?: AuditReport | null;
    }) => {
      if (!shouldSyncWithBackend()) return Promise.resolve();
      const save = pendingSync.current.then(async () => {
        const response = await apiRequest<BackendJadwalStateResponse>(
          '/api/v1/jadwal/sync',
          { method: 'POST', body: JSON.stringify(snapshot) },
        );
        const scheduled = response?.data?.scheduled_courses;
        if (
          !Array.isArray(scheduled) ||
          (scheduled.length === 0 &&
            (snapshot.lastAudit?.scheduled_count ?? 0) > 0)
        ) {
          throw new Error('Server tidak mengonfirmasi hasil jadwal.');
        }
      });
      pendingSync.current = save.catch(() => {});
      return save;
    },
    [],
  );

  const syncSnapshotToBackend = useCallback(
    (snapshot: Parameters<typeof saveSnapshotToBackend>[0]) => {
      void saveSnapshotToBackend(snapshot);
    },
    [saveSnapshotToBackend],
  );

  const refreshFromBackend = useCallback(async () => {
    if (!shouldSyncWithBackend()) return;
    try {
      const res =
        await apiRequest<BackendJadwalStateResponse>('/api/v1/jadwal');

      if (Array.isArray(res.data?.rooms)) setRooms(res.data.rooms);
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

      if (Array.isArray(remoteDosen)) {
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
        if (mappedDosen.length > 0 || remoteDosen.length === 0) {
          updateRawDosen(mappedDosen);
        }
      }

      const remoteCourses = res.data?.courses;
      if (Array.isArray(remoteCourses)) {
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
  }, [
    rawCoursesRef,
    setRooms,
    setRoomLoans,
    setTemporaryChanges,
    updatePengaturanWaktuState,
    updateRawCourses,
    updateRawDosen,
  ]);

  // A direct visit to a route that requests fresh data also counts as startup.
  const started = useRef(false);
  useEffect(() => {
    if (started.current && !refreshOnEnter) return;
    const timer = window.setTimeout(() => {
      started.current = true;
      void refreshFromBackend();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refreshFromBackend, refreshOnEnter]);

  useEffect(() => {
    if (import.meta.env.MODE === 'test' && !import.meta.env.PROD) {
      const { rawDosen: dosen, rawCourses: courses, pengaturanWaktu } = state;
      window.localStorage.setItem(
        'friday_jadwal_v1_3_state',
        JSON.stringify({ dosen, courses, pengaturanWaktu }),
      );
    }
  }, [state]);

  return { saveSnapshotToBackend, syncSnapshotToBackend, refreshFromBackend };
}

export type JadwalSync = ReturnType<typeof useJadwalSyncController>;
