import { apiRequest } from '../api/client';
import type { Ruangan } from '../jadwal';
import {
  getRoomPolicyMeta,
  type BookableBuildingId,
  type BookableRoom,
  type RoomCategory,
} from './campusBuildings';

export interface ApiBuilding {
  id: number;
  code: string;
  name: string;
  floor_count: number;
  description: string | null;
  is_active: boolean;
}

export interface ApiRoom {
  id: number;
  building_id: number;
  code: string;
  short_code: string | null;
  name: string;
  floor: number;
  room_number: number | null;
  capacity: number;
  room_type: string;
  facilities: string[] | null;
  is_bookable: boolean;
  is_schedulable: boolean;
  is_active: boolean;
  building?: ApiBuilding;
}

export function mapBuildingCodeToId(
  buildingCode: string | undefined,
  roomCode: string,
): BookableBuildingId | null {
  const normalized = (buildingCode ?? '').trim().toUpperCase();
  if (normalized === 'GD-A' || normalized === 'A') return 'A';
  if (normalized === 'GD-B' || normalized === 'B') return 'B';
  if (normalized === 'GD-E' || normalized === 'E') return 'E';
  if (normalized === 'GD-F' || normalized === 'F') return 'F';

  const upperRoom = roomCode.trim().toUpperCase();
  if (upperRoom.startsWith('A')) return 'A';
  if (upperRoom.startsWith('B')) return 'B';
  if (upperRoom.includes('F.') || upperRoom.startsWith('F')) return 'F';
  if (upperRoom.includes('E.') || upperRoom.startsWith('CBR')) return 'E';

  return null;
}

function mapRoomTypeToCategory(roomType: string): RoomCategory {
  switch (roomType.trim().toLowerCase()) {
    case 'lab':
      return 'Laboratorium';
    case 'aula':
    case 'rapat':
      return 'Aula & Rapat';
    case 'studio':
      return 'Studio & Media';
    case 'kelas':
    default:
      return 'Ruang Kelas';
  }
}

export async function fetchBookableRoomsFromApi(
  jadwalRooms: readonly Ruangan[],
): Promise<BookableRoom[]> {
  const response = await apiRequest<{ data: ApiRoom[] }>(
    '/api/v1/facilities/rooms?bookable_only=1',
  );

  const jadwalByCode = new Map<string, number>();
  for (const r of jadwalRooms) {
    jadwalByCode.set(r.kode.trim().toUpperCase(), r.urutan);
  }

  const mapped: BookableRoom[] = [];
  for (const item of response.data) {
    const buildingId = mapBuildingCodeToId(item.building?.code, item.code);
    if (!buildingId) continue;

    const jadwalRoomId =
      jadwalByCode.get(item.code.trim().toUpperCase()) ??
      (item.short_code
        ? jadwalByCode.get(item.short_code.trim().toUpperCase())
        : undefined);
    const policy = getRoomPolicyMeta(item.code, item.short_code);

    mapped.push({
      id: `api-room-${item.id}`,
      backendRoomId: item.id,
      code: item.code,
      shortCode: item.short_code ?? undefined,
      roomNumber: item.room_number ?? undefined,
      name: item.name,
      buildingId,
      floor: item.floor,
      category: mapRoomTypeToCategory(item.room_type),
      capacity: item.capacity,
      facilities: item.facilities ?? [],
      jadwalRoomId,
      isSchedulable: item.is_schedulable,
      learningOnly: policy.learningOnly,
      organizationOnly: policy.organizationOnly,
      bookingNote: policy.bookingNote,
      requiresContactPopup: policy.requiresContactPopup,
    });
  }

  return mapped.sort((a, b) => {
    if (a.buildingId !== b.buildingId) {
      return a.buildingId.localeCompare(b.buildingId);
    }
    if (a.floor !== b.floor) {
      return a.floor - b.floor;
    }
    if (a.roomNumber !== undefined && b.roomNumber !== undefined) {
      return a.roomNumber - b.roomNumber;
    }
    return a.code.localeCompare(b.code);
  });
}
