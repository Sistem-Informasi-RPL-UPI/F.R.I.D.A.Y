import {
  type CandidateSegmentInput,
  type JadwalSegmen,
  type MataKuliah,
} from '../../shared/jadwal';

export type BuildingFilter =
  'ALL' | 'Gedung B' | 'Gedung E' | 'Smart Class & Lab' | 'Ruang Peminjaman';

export interface PendingSplitConfirmation {
  course: MataKuliah;
  splitProposal: CandidateSegmentInput[];
  splitValid: boolean;
  splitReason: string | null;
  crashProposal: [CandidateSegmentInput];
  crashValid: boolean;
  crashReason: string | null;
  message: string;
}

export interface OccupiedSlot {
  course: MataKuliah;
  segment: JadwalSegmen;
  isStart: boolean;
}
export type SlotOccupancy = Map<string, OccupiedSlot>;
