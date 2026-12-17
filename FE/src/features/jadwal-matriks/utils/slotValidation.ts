import { matrixSlotKey } from './matrixFormatting';
import type { DayName, JadwalStoreContextValue } from '../../../shared/jadwal';
import type { SlotOccupancy } from '../types';

export function validateSlotTarget(
  {
    readyCourses,
    rooms,
    validatePlacement,
  }: Pick<
    JadwalStoreContextValue,
    'readyCourses' | 'rooms' | 'validatePlacement'
  >,
  slotOccupancy: SlotOccupancy,
  sourceCourseId: number,
  day: DayName,
  roomId: number,
  pos: number,
) {
  const sourceCourse = readyCourses.find((c) => c.id === sourceCourseId);
  if (!sourceCourse) {
    return {
      mode: 'invalid' as const,
      reason: 'Mata kuliah tidak ditemukan.',
    };
  }

  const occKey = matrixSlotKey(day, roomId, pos);
  const existing = slotOccupancy.get(occKey);
  if (existing && existing.course.id !== sourceCourseId) {
    // Evaluating a SWAP
    if (sourceCourse.isSplit || existing.course.isSplit) {
      return {
        mode: 'invalid' as const,
        reason:
          'Swap dengan mata kuliah terpecah (di jam istirahat) tidak diizinkan.',
      };
    }
    const sourceSeg = sourceCourse.segments[0];
    if (!sourceSeg) {
      return {
        mode: 'invalid' as const,
        reason: `Slot ${day} ${pos === 0 ? 'Jam Istirahat' : `Pos ${pos}`} di ${rooms.find((r) => r.id === roomId)?.kode ?? roomId} sudah terisi oleh MK ${existing.course.kode}.`,
      };
    }
    if (
      existing.segment.includeBreak ||
      existing.segment.pos === 0 ||
      sourceSeg.includeBreak ||
      sourceSeg.pos === 0
    ) {
      return {
        mode: 'invalid' as const,
        reason:
          'Swap langsung pada mata kuliah yang menabrak jam istirahat tidak diizinkan. Pindahkan salah satu kartu terlebih dahulu.',
      };
    }
    const checkA = validatePlacement(
      sourceCourse.id,
      [
        {
          day,
          room: roomId,
          pos: existing.segment.pos,
          len: Math.max(1, sourceCourse.sks),
        },
      ],
      existing.course.id,
    );
    if (!checkA.valid) {
      return { mode: 'invalid' as const, reason: checkA.reason };
    }
    const checkB = validatePlacement(
      existing.course.id,
      [
        {
          day: sourceSeg.day,
          room: sourceSeg.room,
          pos: sourceSeg.pos,
          len: Math.max(1, existing.course.sks),
        },
      ],
      sourceCourse.id,
    );
    if (!checkB.valid) {
      return { mode: 'invalid' as const, reason: checkB.reason };
    }
    return {
      mode: 'valid' as const,
      reason: null,
      swapTargetId: existing.course.id,
    };
  }

  // Evaluating normal drop into empty slot (or moving split course back into single/new slot)
  const len = Math.max(1, sourceCourse.sks);
  const check = validatePlacement(sourceCourse.id, [
    { day, room: roomId, pos, len },
  ]);
  if (check.valid) {
    return { mode: 'valid' as const, reason: null };
  }
  if (check.requiresSplitConfirm && check.crashProposal) {
    return {
      mode: 'split' as const,
      reason: check.reason,
      splitProposal: check.splitProposal ?? [],
      splitValid: Boolean(check.splitValid),
      splitReason: check.splitReason ?? null,
      crashProposal: check.crashProposal,
      crashValid: Boolean(check.crashValid),
      crashReason: check.crashReason ?? null,
      splitMessage: check.splitMessage ?? check.reason ?? '',
    };
  }
  return { mode: 'invalid' as const, reason: check.reason };
}
