import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest, shouldUseBackendApi } from '../../../shared/api/client';
import {
  DEFAULT_RUANGAN,
  useJadwalCourses,
  useJadwalRooms,
  useJadwalTime,
  type MataKuliah,
  type PengaturanWaktu,
  type RoomLoanOverlay,
  type Ruangan,
  type TemporaryScheduleOverlay,
} from '../../../shared/jadwal';

interface PublicJadwalResponse {
  data?: {
    rooms?: Ruangan[];
    pengaturanWaktu?: PengaturanWaktu;
    courses?: MataKuliah[];
    temporaryChanges?: TemporaryScheduleOverlay[];
    roomLoans?: RoomLoanOverlay[];
  };
}

export function usePublicScheduleData() {
  const useServer =
    import.meta.env.MODE !== 'test' &&
    (import.meta.env.PROD || shouldUseBackendApi());
  const { scheduledCourses: fallbackScheduledCourses } = useJadwalCourses();
  const {
    roomLoans: fallbackRoomLoans,
    rooms: fallbackRooms,
    temporaryChanges: fallbackTemporaryChanges,
  } = useJadwalRooms();
  const { pengaturanWaktu: fallbackPengaturanWaktu } = useJadwalTime();

  const [publicData, setPublicData] = useState<{
    rooms: readonly Ruangan[];
    pengaturanWaktu: PengaturanWaktu;
    courses: MataKuliah[];
    temporaryChanges: TemporaryScheduleOverlay[];
    roomLoans: RoomLoanOverlay[];
  } | null>(null);
  const [loading, setLoading] = useState(useServer);
  const [loadFailed, setLoadFailed] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  const fetchPublicSchedule = useCallback(async () => {
    if (!useServer) {
      return;
    }
    setLoading(true);
    setLoadFailed(false);
    try {
      const res = await apiRequest<PublicJadwalResponse>(
        '/api/v1/public/jadwal',
      );
      if (!Array.isArray(res?.data?.courses)) {
        throw new Error('Respons jadwal publik tidak valid.');
      }

      setPublicData({
        rooms:
          Array.isArray(res.data.rooms) && res.data.rooms.length > 0
            ? res.data.rooms
            : DEFAULT_RUANGAN,
        pengaturanWaktu: res.data.pengaturanWaktu ?? fallbackPengaturanWaktu,
        courses: res.data.courses,
        temporaryChanges: Array.isArray(res.data.temporaryChanges)
          ? res.data.temporaryChanges
          : [],
        roomLoans: Array.isArray(res.data.roomLoans) ? res.data.roomLoans : [],
      });
      const now = new Date();
      setLastUpdated(
        now.toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      );
    } catch {
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, [fallbackPengaturanWaktu, useServer]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchPublicSchedule();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchPublicSchedule]);

  useEffect(() => {
    if (!loadFailed) return;

    const timer = window.setTimeout(() => setLoadFailed(false), 5000);
    return () => window.clearTimeout(timer);
  }, [loadFailed]);

  const rooms =
    publicData?.rooms ?? (useServer ? DEFAULT_RUANGAN : fallbackRooms);
  const pengaturanWaktu =
    publicData?.pengaturanWaktu ?? fallbackPengaturanWaktu;
  const scheduledCourses = useMemo(
    () =>
      (
        publicData?.courses ?? (useServer ? [] : fallbackScheduledCourses)
      ).filter((c) => Array.isArray(c.segments) && c.segments.length > 0),
    [publicData?.courses, fallbackScheduledCourses, useServer],
  );
  const temporaryChanges =
    publicData?.temporaryChanges ?? (useServer ? [] : fallbackTemporaryChanges);
  const roomLoans =
    publicData?.roomLoans ?? (useServer ? [] : fallbackRoomLoans);

  return {
    rooms,
    pengaturanWaktu,
    scheduledCourses,
    temporaryChanges,
    roomLoans,
    loading,
    loadFailed,
    lastUpdated,
    fetchPublicSchedule,
  };
}
