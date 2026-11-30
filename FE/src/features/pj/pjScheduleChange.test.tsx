import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../shared/api/client';
import type { BookableRoom } from '../../shared/campus-map';
import { RoleGuard, type AuthUser } from '../auth';
import {
  DEMO_MY_SCHEDULES,
  DEMO_PJ_USER,
  DEMO_STANDARD_TIME_SLOTS,
  type RoomAvailabilityResponse,
} from './api/pjApi';
import { RoomScheduleTimeline } from './components/RoomScheduleTimeline';
import { ScheduleChangeFormModal } from './components/ScheduleChangeFormModal';
import {
  buildTimelineBarPosition,
  deriveTimeRangeFromSlots,
  getSlotVisualMeta,
  timesOverlap,
} from './utils/scheduleSlotHelpers';

const TEST_SLOTS = DEMO_STANDARD_TIME_SLOTS.map((s) => ({
  ...s,
  day_of_week: 2,
}));

const TEST_ROOM: BookableRoom = {
  id: 'api-room-22',
  backendRoomId: 22,
  code: 'E.01.000',
  shortCode: 'E1.000',
  name: 'Ruang Aula Pertemuan',
  buildingId: 'E',
  floor: 1,
  category: 'Aula & Rapat',
  capacity: 80,
  facilities: ['Proyektor', 'AC'],
};

const TEST_SCHEDULE_ITEM = DEMO_MY_SCHEDULES[0];

describe('PJ Portal — slot helpers, timeline markers, form modal & role guard', () => {
  beforeAll(() => {
    if (typeof window.ResizeObserver === 'undefined') {
      window.ResizeObserver = class ResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    }
  });

  it('maps 5 slot visual types accurately with only empty selectable', () => {
    expect(getSlotVisualMeta('permanent')).toMatchObject({
      label: 'Permanen',
      badgeTone: 'primary',
      selectable: false,
    });
    expect(getSlotVisualMeta('temporary')).toMatchObject({
      label: 'Sementara',
      badgeTone: 'secondary',
      selectable: false,
    });
    expect(getSlotVisualMeta('pending')).toMatchObject({
      label: 'Menunggu',
      badgeTone: 'accent',
      selectable: false,
    });
    expect(getSlotVisualMeta('merged')).toMatchObject({
      label: 'Gabungan',
      badgeTone: 'primary',
      selectable: false,
    });
    expect(getSlotVisualMeta('empty')).toMatchObject({
      label: 'Kosong',
      badgeTone: 'success',
      selectable: true,
    });
  });

  it('validates consecutive block time derivation, overlap checks, and proportional bar geometry', () => {
    // Consecutive blocks 1 & 2 -> 07:00 - 08:40
    expect(deriveTimeRangeFromSlots([1, 2], TEST_SLOTS)).toEqual({
      valid: true,
      startTime: '07:00',
      endTime: '08:40',
    });

    // Non-consecutive blocks 1 & 3 -> error
    const gapResult = deriveTimeRangeFromSlots([1, 3], TEST_SLOTS);
    expect(gapResult.valid).toBe(false);

    // Break block (id 7) -> error
    const breakResult = deriveTimeRangeFromSlots([7], TEST_SLOTS);
    expect(breakResult.valid).toBe(false);

    // Overlap vs adjacent
    expect(timesOverlap('08:30', '10:00', '07:00', '08:40')).toBe(true);
    expect(timesOverlap('08:40', '10:20', '07:00', '08:40')).toBe(false);

    // Manual time proportional bar positioning (07:00-18:00 = 660 minutes)
    const bar = buildTimelineBarPosition('08:15', '09:45');
    expect(bar.topPercent).toBeCloseTo(11.36, 1);
    expect(bar.heightPercent).toBeCloseTo(13.64, 1);
  });

  it('renders all 5 slot markers and merge CTA on RoomScheduleTimeline', () => {
    const availability: RoomAvailabilityResponse = {
      room: {
        id: 22,
        code: 'E.01.000',
        short_code: 'E1.000',
        name: 'Aula Pertemuan',
        floor: 1,
        capacity: 80,
      },
      mode: 'date',
      date: '2026-12-08',
      day_of_week: 2,
      day_name: 'Selasa',
      academic_period: null,
      schedule_run_id: 1,
      time_slots: TEST_SLOTS,
      blocks: [
        // Slot 1 (07:00-07:50): Permanen eligible for merge with DEMO_MY_SCHEDULES[0] (same course id=1, lecturer id=1, diff req=99)
        {
          slot_type: 'permanent',
          status: 'approved',
          change_type: null,
          schedule_entry_id: 201,
          schedule_change_id: null,
          schedule_requirement_id: 99,
          start_time: '07:00',
          end_time: '07:50',
          start_time_full: '07:00:00',
          end_time_full: '07:50:00',
          target_date: null,
          origin_label: null,
          is_merge: false,
          course: TEST_SCHEDULE_ITEM.course,
          lecturer: TEST_SCHEDULE_ITEM.lecturer,
          student_class: { id: 9, name: '5B', student_count: 30 },
          merged_classes: [
            {
              schedule_entry_id: 201,
              schedule_change_id: null,
              course: TEST_SCHEDULE_ITEM.course,
              lecturer: TEST_SCHEDULE_ITEM.lecturer,
              student_class: { id: 9, name: '5B', student_count: 30 },
            },
          ],
          total_student_count: 30,
        },
        // Slot 2 (07:50-08:40): Sementara
        {
          slot_type: 'temporary',
          status: 'approved',
          change_type: 'temporary',
          schedule_entry_id: 202,
          schedule_change_id: 15,
          schedule_requirement_id: 98,
          start_time: '07:50',
          end_time: '08:40',
          start_time_full: '07:50:00',
          end_time_full: '08:40:00',
          target_date: '2026-12-08',
          origin_label: 'Pindahan dari Senin 13:00–13:50 (B3.002)',
          is_merge: false,
          course: {
            id: 2,
            code: 'RPL302',
            name: 'Basis Data',
            sks: 2,
            study_program: null,
          },
          lecturer: { id: 2, nip: '19880101', name: 'Dr. Budi' },
          student_class: { id: 10, name: '5C', student_count: 32 },
          merged_classes: [],
          total_student_count: 32,
        },
        // Slot 3 (08:40-09:30): Menunggu
        {
          slot_type: 'pending',
          status: 'pending',
          change_type: 'temporary',
          schedule_entry_id: 203,
          schedule_change_id: 16,
          schedule_requirement_id: 97,
          start_time: '08:40',
          end_time: '09:30',
          start_time_full: '08:40:00',
          end_time_full: '09:30:00',
          target_date: '2026-12-08',
          origin_label: 'Pindahan dari Rabu 07:00–07:50 (B3.001)',
          is_merge: false,
          course: {
            id: 3,
            code: 'RPL303',
            name: 'Jaringan Komputer',
            sks: 2,
            study_program: null,
          },
          lecturer: { id: 3, nip: '19890101', name: 'Dr. Citra' },
          student_class: { id: 11, name: '5D', student_count: 30 },
          merged_classes: [],
          total_student_count: 30,
        },
        // Slot 4 (09:30-10:20): Gabungan (2 classes)
        {
          slot_type: 'merged',
          status: 'approved',
          change_type: 'temporary',
          schedule_entry_id: 204,
          schedule_change_id: 17,
          schedule_requirement_id: 96,
          start_time: '09:30',
          end_time: '10:20',
          start_time_full: '09:30:00',
          end_time_full: '10:20:00',
          target_date: '2026-12-08',
          origin_label: null,
          is_merge: true,
          course: {
            id: 4,
            code: 'RPL304',
            name: 'Sistem Operasi',
            sks: 2,
            study_program: null,
          },
          lecturer: { id: 4, nip: '19900101', name: 'Dr. Dedi' },
          student_class: { id: 12, name: '5E', student_count: 35 },
          merged_classes: [
            {
              schedule_entry_id: 204,
              schedule_change_id: null,
              course: null,
              lecturer: null,
              student_class: { id: 12, name: '5E', student_count: 35 },
            },
            {
              schedule_entry_id: 205,
              schedule_change_id: 17,
              course: null,
              lecturer: null,
              student_class: { id: 13, name: '5F', student_count: 35 },
            },
          ],
          total_student_count: 70,
        },
      ],
    };

    const onSelectEmpty = vi.fn();
    const onRequestMerge = vi.fn();

    render(
      <RoomScheduleTimeline
        availability={availability}
        selectedSchedule={TEST_SCHEDULE_ITEM}
        roomCapacity={80}
        onSelectEmptySlot={onSelectEmpty}
        onRequestMergeFromBlock={onRequestMerge}
      />,
    );

    expect(
      screen.getAllByText(/Pindahan dari Senin 13:00–13:50 \(B3\.002\)/i)
        .length,
    ).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/Kelas 5E & 5F/i)).toBeTruthy();
    expect(
      screen.getByTestId('slot-occupied-3').getAttribute('aria-disabled'),
    ).toBe('true');

    // Empty slot 5 is clickable
    fireEvent.click(screen.getByTestId('slot-empty-5'));
    expect(onSelectEmpty).toHaveBeenCalledTimes(1);

    // Eligible merge block on slot 1 shows Ajukan Gabung Kelas CTA
    fireEvent.click(
      screen.getByRole('button', { name: /Ajukan Gabung Kelas/i }),
    );
    expect(onRequestMerge).toHaveBeenCalledTimes(1);

    // Timeline bars exist for all 4 blocks
    expect(screen.getByTestId('timeline-bar-permanent-0')).toBeTruthy();
    expect(screen.getByTestId('timeline-bar-temporary-1')).toBeTruthy();
    expect(screen.getByTestId('timeline-bar-pending-2')).toBeTruthy();
    expect(screen.getByTestId('timeline-bar-merged-3')).toBeTruthy();
  });

  it('validates locked fields, slot/manual mode, Zod errors, and 409 merge offer in ScheduleChangeFormModal', async () => {
    const onSubmitChange = vi.fn().mockRejectedValueOnce(
      new ApiError(
        'Slot ditempati kelas lain dengan mata kuliah dan dosen yang sama.',
        409,
        'merge_available',
        undefined,
        {
          merge_candidate: {
            host_schedule_entry_id: 201,
            host_schedule_change_id: null,
            host_class_name: '5B',
            course_code: 'RPL301',
            course_name: 'Verifikasi dan Validasi Perangkat Lunak',
            lecturer_name: 'Dr. Andi Wijaya',
            lecturer_nip: '198701012018011001',
            combined_student_count: 69,
            room_capacity: 80,
            has_host_pj: true,
            host_pj_name: 'Bima',
          },
        },
      ),
    );
    const onSubmitMerge = vi.fn().mockResolvedValue(undefined);

    render(
      <ScheduleChangeFormModal
        open={true}
        onClose={vi.fn()}
        user={DEMO_PJ_USER}
        scheduleItem={TEST_SCHEDULE_ITEM}
        room={TEST_ROOM}
        changeType="temporary"
        targetDate="2026-12-08"
        targetDayOfWeek={2}
        timeSlots={TEST_SLOTS}
        blocks={[]}
        initialSlotId={1}
        onSubmitChange={onSubmitChange}
        onSubmitMerge={onSubmitMerge}
      />,
    );

    const dialog = screen.getByRole('dialog');
    // Locked data rendered
    expect(within(dialog).getByText('Alya Rahmadani')).toBeTruthy();
    expect(within(dialog).getByText(/NIP: 198701012018011001/i)).toBeTruthy();
    expect(within(dialog).getByText(/RPL301/i)).toBeTruthy();

    // Empty reason triggers Zod alert
    fireEvent.click(
      within(dialog).getByRole('button', { name: /Kirim Pengajuan/i }),
    );
    await waitFor(() => {
      expect(within(dialog).getByRole('alert').textContent).toContain(
        'minimal 5 karakter',
      );
    });

    // Switch to manual mode and test end <= start validation
    fireEvent.click(
      within(dialog).getByRole('button', { name: /Isi Jam Manual/i }),
    );
    fireEvent.change(within(dialog).getByLabelText('Jam Mulai'), {
      target: { value: '10:00' },
    });
    fireEvent.change(within(dialog).getByLabelText('Jam Selesai'), {
      target: { value: '09:00' },
    });
    fireEvent.change(
      within(dialog).getByLabelText('Alasan Pengajuan Perubahan'),
      {
        target: { value: 'Ujian tengah semester' },
      },
    );
    fireEvent.click(
      within(dialog).getByRole('button', { name: /Kirim Pengajuan/i }),
    );

    await waitFor(() => {
      expect(within(dialog).getByRole('alert').textContent).toContain(
        'Jam selesai harus lebih akhir',
      );
    });

    // Fix manual time -> triggers 409 merge_available -> offers Ajukan Gabung Kelas
    fireEvent.change(within(dialog).getByLabelText('Jam Selesai'), {
      target: { value: '11:40' },
    });
    fireEvent.click(
      within(dialog).getByRole('button', { name: /Kirim Pengajuan/i }),
    );

    await waitFor(() => {
      expect(within(dialog).getByTestId('merge-offer-panel')).toBeTruthy();
    });

    fireEvent.click(
      within(dialog).getByRole('button', { name: /Ajukan Gabung Kelas/i }),
    );
    await waitFor(() => {
      expect(onSubmitMerge).toHaveBeenCalledTimes(1);
    });
  });

  it('enforces role separation in RoleGuard for pj_mata_kuliah and organisasi', () => {
    const orgUser: AuthUser = {
      id: 3,
      name: 'Hima RPL',
      email: 'org@friday.upi.edu',
      role: 'organisasi',
      nim_nip: 'ORG001',
      phone: null,
      is_active: true,
    };

    const { rerender } = render(
      <MemoryRouter>
        <RoleGuard allowedRoles={['pj_mata_kuliah']} overrideUser={orgUser}>
          <div>Konten PJ</div>
        </RoleGuard>
      </MemoryRouter>,
    );

    expect(screen.getByText(/Akses Ditolak \(403\)/i)).toBeTruthy();
    expect(screen.queryByText('Konten PJ')).toBeNull();

    rerender(
      <MemoryRouter>
        <RoleGuard allowedRoles={['organisasi']} overrideUser={DEMO_PJ_USER}>
          <div>Konten Organisasi</div>
        </RoleGuard>
      </MemoryRouter>,
    );

    expect(screen.getByText(/Akses Ditolak \(403\)/i)).toBeTruthy();
    expect(screen.queryByText('Konten Organisasi')).toBeNull();

    rerender(
      <MemoryRouter>
        <RoleGuard
          allowedRoles={['pj_mata_kuliah']}
          overrideUser={DEMO_PJ_USER}
        >
          <div>Konten PJ</div>
        </RoleGuard>
      </MemoryRouter>,
    );

    expect(screen.getByText('Konten PJ')).toBeTruthy();
  });
});
