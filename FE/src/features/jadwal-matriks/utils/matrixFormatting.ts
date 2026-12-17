export function getLecturerInitials(name: string): string {
  const cleaned = name
    .replace(/^(Dr\.|Drs\.|Prof\.|Ir\.|H\.|Hj\.)\s*/gi, '')
    .replace(/,.*$/, '')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'DS';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase();
}

export function matrixSlotKey(
  day: string,
  room: number,
  position: number | string | null,
) {
  return `${day}|${room}|${position === 0 ? 'BREAK' : position}`;
}
