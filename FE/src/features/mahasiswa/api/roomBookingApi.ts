import { apiRequest, ensureCsrfCookie } from '../../../shared/api/client';
import {
  mapBuildingCodeToId,
  type ApiRoom,
} from '../../../shared/campus-map/campusRoomsApi';
export {
  fetchBookableRoomsFromApi,
  type ApiRoom,
  type ApiBuilding,
} from '../../../shared/campus-map/campusRoomsApi';
import type { BookableBuildingId } from '../../../shared/campus-map/campusBuildings';

export type RoomBookingStatus =
  'Menunggu Persetujuan' | 'Disetujui' | 'Ditolak' | 'Dibatalkan';

export interface RoomBookingRecord {
  id: string;
  roomCode: string;
  roomName: string;
  buildingId: BookableBuildingId;
  floor: number;
  date: string;
  startTime: string;
  endTime: string;
  attendeeCount: number;
  purpose: string;
  organizer: string;
  status: RoomBookingStatus;
  submittedAt: string;
}

export interface ApiRoomLoan {
  id: number;
  room_id: number;
  purpose: string;
  start_at: string;
  end_at: string;
  attendee_count: number;
  status: string;
  notes: string | null;
  created_at?: string;
  room?: ApiRoom;
}

export interface SubmitRoomLoanInput {
  roomId: number;
  date: string;
  startTime: string;
  endTime: string;
  attendeeCount: number;
  organizer: string;
  purpose: string;
}

export function shouldUseBackendApi(): boolean {
  return Boolean(import.meta.env.VITE_API_ORIGIN);
}

function mapLoanStatus(status: string): RoomBookingStatus {
  switch (status.trim().toLowerCase()) {
    case 'approved':
      return 'Disetujui';
    case 'rejected':
      return 'Ditolak';
    case 'cancelled':
      return 'Dibatalkan';
    case 'pending':
    default:
      return 'Menunggu Persetujuan';
  }
}

function extractTimeParts(isoOrSqlDateTime: string): {
  date: string;
  time: string;
} {
  const normalized = isoOrSqlDateTime.trim().replace('T', ' ');
  const [datePart = '', timePart = ''] = normalized.split(' ');
  return {
    date: datePart.slice(0, 10),
    time: timePart.slice(0, 5),
  };
}

function mapApiLoanToRecord(loan: ApiRoomLoan): RoomBookingRecord | null {
  const room = loan.room;
  if (!room) return null;

  const buildingId = mapBuildingCodeToId(room.building?.code, room.code);
  if (!buildingId) return null;

  const start = extractTimeParts(loan.start_at);
  const end = extractTimeParts(loan.end_at);
  const organizer = loan.notes?.startsWith('Penanggung jawab: ')
    ? loan.notes.replace('Penanggung jawab: ', '')
    : (loan.notes ?? 'Mahasiswa');

  return {
    id: `BE-${loan.id}`,
    roomCode: room.code,
    roomName: room.name,
    buildingId,
    floor: room.floor,
    date: start.date,
    startTime: start.time,
    endTime: end.time,
    attendeeCount: loan.attendee_count,
    purpose: loan.purpose,
    organizer,
    status: mapLoanStatus(loan.status),
    submittedAt: loan.created_at
      ? extractTimeParts(loan.created_at).time
      : start.time,
  };
}

export async function fetchRoomLoansFromApi(): Promise<RoomBookingRecord[]> {
  const response = await apiRequest<{ data: ApiRoomLoan[] }>(
    '/api/v1/loans/rooms',
  );
  return response.data
    .map(mapApiLoanToRecord)
    .filter((item): item is RoomBookingRecord => item !== null);
}

export async function submitRoomLoanToApi(
  input: SubmitRoomLoanInput,
): Promise<RoomBookingRecord> {
  await ensureCsrfCookie();

  const response = await apiRequest<{ data: ApiRoomLoan }>(
    '/api/v1/loans/rooms',
    {
      method: 'POST',
      body: JSON.stringify({
        room_id: input.roomId,
        purpose: input.purpose,
        start_at: `${input.date} ${input.startTime}:00`,
        end_at: `${input.date} ${input.endTime}:00`,
        attendee_count: input.attendeeCount,
        notes: `Penanggung jawab: ${input.organizer}`,
      }),
    },
  );

  const mapped = mapApiLoanToRecord(response.data);
  if (!mapped) {
    throw new Error('Data peminjaman ruangan dari server tidak lengkap.');
  }
  return mapped;
}
