import {
  ORG_ROOM_BOOKING_MAX_TIME,
  ORG_ROOM_BOOKING_MIN_TIME,
} from '../schemas/organisasiRoomLoanSchema';

export const DEFAULT_BOOKING_TIME = {
  start: '07:00',
  end: '15:00',
  error: null,
};
export function getBookingTime(
  needsRoom: boolean,
  manualStartTime: string,
  manualEndTime: string,
) {
  if (!needsRoom) return DEFAULT_BOOKING_TIME;

  let error: string | null = null;
  if (
    manualStartTime &&
    (manualStartTime < ORG_ROOM_BOOKING_MIN_TIME ||
      manualStartTime > ORG_ROOM_BOOKING_MAX_TIME)
  ) {
    error = `Jam mulai peminjaman ruangan harus antara ${ORG_ROOM_BOOKING_MIN_TIME} hingga ${ORG_ROOM_BOOKING_MAX_TIME} WIB.`;
  } else if (
    manualEndTime &&
    (manualEndTime < ORG_ROOM_BOOKING_MIN_TIME ||
      manualEndTime > ORG_ROOM_BOOKING_MAX_TIME)
  ) {
    error = `Jam selesai peminjaman ruangan harus antara ${ORG_ROOM_BOOKING_MIN_TIME} hingga ${ORG_ROOM_BOOKING_MAX_TIME} WIB.`;
  } else if (
    manualStartTime &&
    manualEndTime &&
    manualEndTime <= manualStartTime
  ) {
    error = 'Jam selesai harus lebih besar dari jam mulai.';
  }

  return {
    start: manualStartTime,
    end: manualEndTime,
    error,
  };
}
