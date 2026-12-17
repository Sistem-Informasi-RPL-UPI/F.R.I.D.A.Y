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
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  const fetchPublicSchedule = useCallback(async () => {
    if (import.meta.env.MODE === 'test' || !shouldUseBackendApi()) {
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const res = await apiRequest<PublicJadwalResponse>(
        '/api/v1/public/jadwal',
      );
      if (res.data) {
        setPublicData({
          rooms:
            Array.isArray(res.data.rooms) && res.data.rooms.length > 0
              ? res.data.rooms
              : DEFAULT_RUANGAN,
          pengaturanWaktu: res.data.pengaturanWaktu ?? fallbackPengaturanWaktu,
          courses: Array.isArray(res.data.courses) ? res.data.courses : [],
          temporaryChanges: Array.isArray(res.data.temporaryChanges)
            ? res.data.temporaryChanges
            : [],
          roomLoans: Array.isArray(res.data.roomLoans)
            ? res.data.roomLoans
            : [],
        });
        const now = new Date();
        setLastUpdated(
          now.toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        );
      }
    } catch {
      setLoadError(
        'Gagal memuat peta jadwal terbaru dari server. Menampilkan data terakhir yang tersedia.',
      );
    } finally {
      setLoading(false);
    }
  }, [fallbackPengaturanWaktu]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchPublicSchedule();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchPublicSchedule]);

  const rooms = publicData?.rooms ?? fallbackRooms;
  const pengaturanWaktu =
    publicData?.pengaturanWaktu ?? fallbackPengaturanWaktu;
  const scheduledCourses = useMemo(
    () =>
      (publicData?.courses ?? fallbackScheduledCourses).filter(
        (c) => Array.isArray(c.segments) && c.segments.length > 0,
      ),
    [publicData?.courses, fallbackScheduledCourses],
  );
  const temporaryChanges =
    publicData?.temporaryChanges ?? fallbackTemporaryChanges;
  const roomLoans = publicData?.roomLoans ?? fallbackRoomLoans;

  return {
    rooms,
    pengaturanWaktu,
    scheduledCourses,
    temporaryChanges,
    roomLoans,
    loading,
    loadError,
    lastUpdated,
    fetchPublicSchedule,
  };
}
