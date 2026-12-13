import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../shared/api/client';
import type { BookableRoom } from '../../shared/campus-map';
import { JadwalProvider } from '../../shared/jadwal';
import { MahasiswaSidebar } from '../../shared/ui';
import { RoleGuard, type AuthUser } from '../auth';
import * as pjApi from './api/pjApi';
import {
  DEMO_MY_SCHEDULES,
  DEMO_PJ_USER,
  DEMO_STANDARD_TIME_SLOTS,
  type RoomAvailabilityResponse,
} from './api/pjApi';
import { RoomScheduleTimeline } from './components/RoomScheduleTimeline';
import { PjMySchedulesPage } from './pages/PjMySchedulesPage';
import {
  PjScheduleChangeFormPage,
  type PjScheduleChangeFormRouteState,
} from './pages/PjScheduleChangeFormPage';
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

async function selectFormOption(label: RegExp | string, optionText: RegExp | string) {
  fireEvent.click(screen.getByLabelText(label));
  const option = await screen.findByRole('option', { name: optionText });
  fireEvent.pointerDown(option, { pointerType: 'mouse' });
  fireEvent.click(option);
}

async function pickTime(label: RegExp | string, hhmm: string) {
  const [hour, minute] = hhmm.split(':');
  const trigger = await screen.findByLabelText(label);
  fireEvent.click(trigger);
  const dialog = await screen.findByRole('dialog', { name: /Pilih waktu/i });
  const hourGroup = within(dialog).getByRole('group', { name: /Pilih jam/i });
  const minuteGroup = within(dialog).getByRole('group', {
    name: /Pilih menit/i,
  });
  fireEvent.click(within(hourGroup).getByRole('button', { name: hour }));
  fireEvent.click(within(minuteGroup).getByRole('button', { name: minute }));
  fireEvent.click(trigger);
}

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

  beforeEach(() => {
    vi.restoreAllMocks();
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

    // Break block (id 7) -> error unless allowBreak is enabled
    const breakResult = deriveTimeRangeFromSlots([7], TEST_SLOTS);
    expect(breakResult.valid).toBe(false);
    expect(
      deriveTimeRangeFromSlots([7], TEST_SLOTS, { allowBreak: true }),
    ).toEqual({
      valid: true,
      startTime: '12:00',
      endTime: '13:00',
    });
    expect(TEST_SLOTS[TEST_SLOTS.length - 1]).toMatchObject({
      start_time: '17:10',
      end_time: '18:00',
    });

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

  it('renders single Ajukan Pemindahan Kelas button and omits Klaim & Status PJ in sidebar', async () => {
    vi.spyOn(pjApi, 'fetchMySchedules').mockResolvedValue([TEST_SCHEDULE_ITEM]);
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/pj/jadwal']}>
          <MahasiswaSidebar visibleGroups={['pj']} />
          <PjMySchedulesPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByRole('button', { name: /Ajukan Pemindahan Kelas/i }),
    ).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: /Ajukan Pindah Sementara/i }),
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: /Ajukan Pindah Permanen/i }),
    ).toBeNull();
    expect(screen.queryByText(/Klaim & Status PJ/i)).toBeNull();
  });

  it('validates locked fields, dropdown move type, conditional reason, manual mode, and 409 merge offer in PjScheduleChangeFormPage', async () => {
    vi.spyOn(pjApi, 'fetchMySchedules').mockResolvedValue([TEST_SCHEDULE_ITEM]);
    vi.spyOn(pjApi, 'fetchRoomAvailability').mockImplementation(
      async (_roomId, params) =>
        pjApi.buildDemoRoomAvailability(
          {
            id: 22,
            code: TEST_ROOM.code,
            short_code: TEST_ROOM.shortCode ?? null,
            name: TEST_ROOM.name,
            floor: TEST_ROOM.floor,
            capacity: TEST_ROOM.capacity,
            room_type: TEST_ROOM.category,
          },
          params,
        ),
    );
    const submitChangeSpy = vi
      .spyOn(pjApi, 'submitScheduleChange')
      .mockRejectedValueOnce(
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
    const submitMergeSpy = vi
      .spyOn(pjApi, 'submitMergeRequest')
      .mockResolvedValue({
        id: 401,
        schedule_entry_id: 101,
        schedule_requirement_id: 1,
        change_type: 'temporary',
        status: 'pending',
        target_date: '2026-12-08',
        target_day_of_week: 2,
        target_day_name: 'Selasa',
        target_start_time: '10:00',
        target_end_time: '11:40',
        time_input_mode: 'manual',
        reason: 'Ujian tengah semester',
        notes: null,
        is_merge_request: true,
        merge_target_entry_id: 201,
        merge_target_change_id: null,
        host_pj_user_id: 5,
        host_pj_status: 'pending',
        host_pj_responded_at: null,
        host_pj_rejection_reason: null,
        effective_from: null,
        effective_until: null,
        rejection_reason: null,
        expires_at: null,
        midpoint_reminded_at: null,
        reviewed_at: null,
        created_at: null,
        is_from_archived_run: false,
        requester: null,
        host_pj: null,
        target_room: null,
        original_slot: null,
        course: null,
        lecturer: null,
        student_class: null,
        host_class: null,
        reviewer: null,
      });

    const routeState: PjScheduleChangeFormRouteState = {
      scheduleEntryId: 101,
      buildingId: 'E',
      floor: 1,
      room: TEST_ROOM,
      targetDate: '2026-12-08',
      initialSlotId: 201,
    };

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={client}>
        <JadwalProvider>
          <MemoryRouter
            initialEntries={[
              { pathname: '/pj/ruangan/ajukan', state: routeState },
            ]}
          >
            <Routes>
              <Route
                path="/pj/ruangan/ajukan"
                element={<PjScheduleChangeFormPage />}
              />
              <Route path="/pj/riwayat" element={<div>Halaman Riwayat</div>} />
            </Routes>
          </MemoryRouter>
        </JadwalProvider>
      </QueryClientProvider>,
    );

    // Locked data rendered
    expect(await screen.findByText('Alya Rahmadani')).toBeTruthy();
    expect(screen.getByText(/NIP: 198701012018011001/i)).toBeTruthy();
    expect(screen.getByText(/RPL301/i)).toBeTruthy();

    // Dropdown Jenis Pemindahan defaults to temporary, showing Alasan Pengajuan Perubahan
    const moveTypeTrigger = screen.getByLabelText(/Jenis Pemindahan/i);
    expect(moveTypeTrigger.textContent).toContain('Pindah Sementara');
    expect(screen.getByLabelText('Alasan Pengajuan Perubahan')).toBeTruthy();

    // Empty reason triggers Zod alert for temporary move
    fireEvent.click(screen.getByRole('button', { name: /Kirim Pengajuan/i }));
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain(
        'minimal 5 karakter',
      );
    });

    // Switch to manual mode and test end <= start validation
    fireEvent.click(screen.getByRole('button', { name: /Isi Jam Manual/i }));
    await pickTime('Jam Mulai', '09:30');
    await pickTime('Jam Selesai', '09:00');
    fireEvent.change(screen.getByLabelText('Alasan Pengajuan Perubahan'), {
      target: { value: 'Ujian tengah semester' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Kirim Pengajuan/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain(
        'Jam selesai harus lebih akhir',
      );
    });

    // Fix manual time (3 SKS = 150 minutes: 09:30-12:00) -> triggers 409 merge_available -> offers Ajukan Gabung Kelas
    await pickTime('Jam Selesai', '12:00');
    fireEvent.click(screen.getByRole('button', { name: /Kirim Pengajuan/i }));

    await waitFor(() => {
      expect(screen.getByTestId('merge-offer-panel')).toBeTruthy();
    });

    // Test switching to permanent move: reason field disappears and submit succeeds without reason
    await selectFormOption(/Jenis Pemindahan/i, /Pindah Permanen/i);
    await waitFor(() => {
      expect(screen.queryByLabelText('Alasan Pengajuan Perubahan')).toBeNull();
    });
    expect(await screen.findByLabelText('Hari Tujuan')).toBeTruthy();

    submitChangeSpy.mockResolvedValueOnce({
      id: 402,
      schedule_entry_id: 101,
      schedule_requirement_id: 1,
      change_type: 'permanent',
      status: 'pending',
      target_date: null,
      target_day_of_week: 2,
      target_day_name: 'Selasa',
      target_start_time: '10:00',
      target_end_time: '11:40',
      time_input_mode: 'manual',
      reason: '',
      notes: null,
      is_merge_request: false,
      merge_target_entry_id: null,
      merge_target_change_id: null,
      host_pj_user_id: null,
      host_pj_status: 'not_required',
      host_pj_responded_at: null,
      host_pj_rejection_reason: null,
      effective_from: null,
      effective_until: null,
      rejection_reason: null,
      expires_at: null,
      midpoint_reminded_at: null,
      reviewed_at: null,
      created_at: null,
      is_from_archived_run: false,
      requester: null,
      host_pj: null,
      target_room: null,
      original_slot: null,
      course: null,
      lecturer: null,
      student_class: null,
      host_class: null,
      reviewer: null,
    });

    // Switch back to temporary to also verify merge submit works, or test permanent submit first:
    // Actually click Ajukan Gabung Kelas while on permanent or temporary:
    fireEvent.click(
      screen.getByRole('button', { name: /Ajukan Gabung Kelas/i }),
    );
    await waitFor(() => {
      expect(submitMergeSpy).toHaveBeenCalledTimes(1);
    });
  });

  it('allows submitting permanent move without reason in PjScheduleChangeFormPage', async () => {
    vi.spyOn(pjApi, 'fetchMySchedules').mockResolvedValue([TEST_SCHEDULE_ITEM]);
    vi.spyOn(pjApi, 'fetchRoomAvailability').mockImplementation(
      async (_roomId, params) =>
        pjApi.buildDemoRoomAvailability(
          {
            id: 22,
            code: TEST_ROOM.code,
            short_code: TEST_ROOM.shortCode ?? null,
            name: TEST_ROOM.name,
            floor: TEST_ROOM.floor,
            capacity: TEST_ROOM.capacity,
            room_type: TEST_ROOM.category,
          },
          params,
        ),
    );
    const submitChangeSpy = vi
      .spyOn(pjApi, 'submitScheduleChange')
      .mockResolvedValueOnce({
        id: 403,
        schedule_entry_id: 101,
        schedule_requirement_id: 1,
        change_type: 'permanent',
        status: 'pending',
        target_date: null,
        target_day_of_week: 2,
        target_day_name: 'Selasa',
        target_start_time: '07:00',
        target_end_time: '07:50',
        time_input_mode: 'slot',
        reason: '',
        notes: null,
        is_merge_request: false,
        merge_target_entry_id: null,
        merge_target_change_id: null,
        host_pj_user_id: null,
        host_pj_status: 'not_required',
        host_pj_responded_at: null,
        host_pj_rejection_reason: null,
        effective_from: null,
        effective_until: null,
        rejection_reason: null,
        expires_at: null,
        midpoint_reminded_at: null,
        reviewed_at: null,
        created_at: null,
        is_from_archived_run: false,
        requester: null,
        host_pj: null,
        target_room: null,
        original_slot: null,
        course: null,
        lecturer: null,
        student_class: null,
        host_class: null,
        reviewer: null,
      });

    const routeState: PjScheduleChangeFormRouteState = {
      scheduleEntryId: 101,
      buildingId: 'E',
      floor: 1,
      room: TEST_ROOM,
      targetDate: '2026-12-08',
      initialSlotId: 201,
    };

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={client}>
        <JadwalProvider>
          <MemoryRouter
            initialEntries={[
              { pathname: '/pj/ruangan/ajukan', state: routeState },
            ]}
          >
            <Routes>
              <Route
                path="/pj/ruangan/ajukan"
                element={<PjScheduleChangeFormPage />}
              />
              <Route path="/pj/riwayat" element={<div>Halaman Riwayat</div>} />
            </Routes>
          </MemoryRouter>
        </JadwalProvider>
      </QueryClientProvider>,
    );

    await screen.findByLabelText(/Jenis Pemindahan/i);
    await selectFormOption(/Jenis Pemindahan/i, /Pindah Permanen/i);

    await waitFor(() => {
      expect(screen.queryByLabelText('Alasan Pengajuan Perubahan')).toBeNull();
    });
    expect(await screen.findByLabelText('Hari Tujuan')).toBeTruthy();
    await screen.findByRole('button', { name: /07:00–07:50/i });

    fireEvent.click(screen.getByRole('button', { name: /Kirim Pengajuan/i }));

    await waitFor(() => {
      expect(submitChangeSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          change_type: 'permanent',
          reason: '',
        }),
      );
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

  it('validates PJ 07:00-18:00 limits and confirms before submitting break time', async () => {
    vi.spyOn(pjApi, 'fetchMySchedules').mockResolvedValueOnce([
      TEST_SCHEDULE_ITEM,
    ]);
    vi.spyOn(pjApi, 'fetchRoomAvailability').mockResolvedValue({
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
      blocks: [],
    });
    const submitChangeSpy = vi
      .spyOn(pjApi, 'submitScheduleChange')
      .mockResolvedValueOnce({} as never);

    const routeState: PjScheduleChangeFormRouteState = {
      scheduleEntryId: 101,
      buildingId: 'E',
      floor: 1,
      room: TEST_ROOM,
      targetDate: '2026-12-08',
      initialSlotId: 1,
    };

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={client}>
        <JadwalProvider>
          <MemoryRouter
            initialEntries={[
              { pathname: '/pj/ruangan/ajukan', state: routeState },
            ]}
          >
            <Routes>
              <Route
                path="/pj/ruangan/ajukan"
                element={<PjScheduleChangeFormPage />}
              />
              <Route path="/pj/riwayat" element={<div>Halaman Riwayat</div>} />
            </Routes>
          </MemoryRouter>
        </JadwalProvider>
      </QueryClientProvider>,
    );

    await screen.findByRole('button', { name: /17:10–18:00/i });

    fireEvent.click(screen.getByRole('button', { name: /Isi Jam Manual/i }));
    await pickTime(/Jam Mulai/i, '06:30');
    await pickTime(/Jam Selesai/i, '19:00');
    fireEvent.change(screen.getByLabelText('Alasan Pengajuan Perubahan'), {
      target: { value: 'Uji batas jam PJ' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Kirim Pengajuan/i }));

    expect(
      await screen.findByText(/Jam mulai perubahan jadwal PJ minimal pukul 07:00/i),
    ).toBeTruthy();
    expect(
      await screen.findByText(
        /Jam selesai perubahan jadwal PJ maksimal pukul 18:00/i,
      ),
    ).toBeTruthy();

    await pickTime(/Jam Mulai/i, '11:30');
    await pickTime(/Jam Selesai/i, '14:00');
    expect(await screen.findByText(/melewati jam istirahat/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Kirim Pengajuan/i }));
    expect(
      await screen.findByText(/Konfirmasi Penggunaan Jam Istirahat/i),
    ).toBeTruthy();
    expect(submitChangeSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Ya, Tetap Ajukan/i }));
    await waitFor(() => {
      expect(submitChangeSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          target_start_time: '11:30',
          target_end_time: '14:00',
        }),
      );
    });
  });

  it('enforces exact SKS duration (1 SKS = 50 minutes) in both slot and manual modes', async () => {
    vi.spyOn(pjApi, 'fetchMySchedules').mockResolvedValueOnce([
      TEST_SCHEDULE_ITEM,
    ]);
    vi.spyOn(pjApi, 'fetchRoomAvailability').mockResolvedValue({
      room: {
        id: 22,
        code: TEST_ROOM.code,
        short_code: TEST_ROOM.shortCode ?? null,
        name: TEST_ROOM.name,
        floor: TEST_ROOM.floor,
        capacity: TEST_ROOM.capacity,
        room_type: TEST_ROOM.category,
      },
      mode: 'date',
      date: '2026-12-08',
      day_of_week: 2,
      day_name: 'Selasa',
      academic_period: null,
      schedule_run_id: 1,
      time_slots: TEST_SLOTS,
      blocks: [],
    });
    const submitChangeSpy = vi
      .spyOn(pjApi, 'submitScheduleChange')
      .mockResolvedValue({} as never);

    const routeState: PjScheduleChangeFormRouteState = {
      scheduleEntryId: 101,
      buildingId: 'E',
      floor: 1,
      room: TEST_ROOM,
      targetDate: '2026-12-08',
      initialSlotId: 1,
    };

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={client}>
        <JadwalProvider>
          <MemoryRouter
            initialEntries={[
              { pathname: '/pj/ruangan/ajukan', state: routeState },
            ]}
          >
            <Routes>
              <Route
                path="/pj/ruangan/ajukan"
                element={<PjScheduleChangeFormPage />}
              />
              <Route path="/pj/riwayat" element={<div>Halaman Riwayat</div>} />
            </Routes>
          </MemoryRouter>
        </JadwalProvider>
      </QueryClientProvider>,
    );

    // 3-SKS course auto-selects 3 consecutive slots (07:00-07:50, 07:50-08:40, 08:40-09:30)
    const slot1 = await screen.findByRole('button', { name: /07:00–07:50/i });
    const slot2 = screen.getByRole('button', { name: /07:50–08:40/i });
    const slot3 = screen.getByRole('button', { name: /08:40–09:30/i });
    expect(slot1.getAttribute('aria-pressed')).toBe('true');
    expect(slot2.getAttribute('aria-pressed')).toBe('true');
    expect(slot3.getAttribute('aria-pressed')).toBe('true');

    // Deselecting 1 slot (leaving 2 SKS instead of 3 SKS) triggers SKS error and blocks submit
    fireEvent.click(slot3);
    expect(await screen.findByText(/Pilih tepat 3 blok waktu/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Alasan Pengajuan Perubahan'), {
      target: { value: 'Uji validasi durasi SKS' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Kirim Pengajuan/i }));
    expect(submitChangeSpy).not.toHaveBeenCalled();

    // Switch to manual mode and test mismatching duration (50 min instead of 150 min)
    fireEvent.click(screen.getByRole('button', { name: /Isi Jam Manual/i }));
    await pickTime(/Jam Mulai/i, '07:00');
    await pickTime(/Jam Selesai/i, '07:50');
    fireEvent.click(screen.getByRole('button', { name: /Kirim Pengajuan/i }));

    expect(
      await screen.findByText(/Durasi wajib tepat 3 SKS \(150 menit/i),
    ).toBeTruthy();
    expect(submitChangeSpy).not.toHaveBeenCalled();
  });

  it('rejects Sunday dates, warns & blocks undersized rooms, and supports Lewati Jam Istirahat option', async () => {
    vi.spyOn(pjApi, 'fetchMySchedules').mockResolvedValue([TEST_SCHEDULE_ITEM]);
    vi.spyOn(pjApi, 'fetchRoomAvailability').mockImplementation(
      async (_roomId, params) =>
        pjApi.buildDemoRoomAvailability(
          {
            id: 22,
            code: TEST_ROOM.code,
            short_code: TEST_ROOM.shortCode ?? null,
            name: TEST_ROOM.name,
            floor: TEST_ROOM.floor,
            capacity: TEST_ROOM.capacity,
            room_type: TEST_ROOM.category,
          },
          params,
        ),
    );
    const submitChangeSpy = vi
      .spyOn(pjApi, 'submitScheduleChange')
      .mockResolvedValueOnce({} as never);

    const smallRoom: BookableRoom = {
      ...TEST_ROOM,
      id: 'api-room-small',
      code: 'A.01.001',
      shortCode: 'A1.001',
      name: 'Ruang Mini',
      capacity: 15,
    };

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const { unmount } = render(
      <QueryClientProvider client={client}>
        <JadwalProvider>
          <MemoryRouter
            initialEntries={[
              {
                pathname: '/pj/ruangan/ajukan',
                state: {
                  scheduleEntryId: 101,
                  buildingId: 'A',
                  floor: 1,
                  room: smallRoom,
                  targetDate: '2026-12-13',
                  initialSlotId: 1,
                } satisfies PjScheduleChangeFormRouteState,
              },
            ]}
          >
            <Routes>
              <Route
                path="/pj/ruangan/ajukan"
                element={<PjScheduleChangeFormPage />}
              />
              <Route path="/pj/riwayat" element={<div>Halaman Riwayat</div>} />
            </Routes>
          </MemoryRouter>
        </JadwalProvider>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByText(/Kapasitas ruangan tujuan/i),
    ).toBeTruthy();
    expect(
      (screen.getByRole('button', { name: /Kirim Pengajuan/i }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    unmount();

    render(
      <QueryClientProvider client={client}>
        <JadwalProvider>
          <MemoryRouter
            initialEntries={[
              {
                pathname: '/pj/ruangan/ajukan',
                state: {
                  scheduleEntryId: 101,
                  buildingId: 'E',
                  floor: 1,
                  room: TEST_ROOM,
                  targetDate: '2026-12-13',
                  initialSlotId: 1,
                } satisfies PjScheduleChangeFormRouteState,
              },
            ]}
          >
            <Routes>
              <Route
                path="/pj/ruangan/ajukan"
                element={<PjScheduleChangeFormPage />}
              />
              <Route path="/pj/riwayat" element={<div>Halaman Riwayat</div>} />
            </Routes>
          </MemoryRouter>
        </JadwalProvider>
      </QueryClientProvider>,
    );

    fireEvent.click(await screen.findByRole('button', { name: /Isi Jam Manual/i }));
    await pickTime(/Jam Mulai/i, '11:30');
    fireEvent.change(screen.getByLabelText('Alasan Pengajuan Perubahan'), {
      target: { value: 'Kuliah pengganti melewati istirahat' },
    });

    // Submitting with Sunday date triggers Senin-Sabtu error
    fireEvent.click(screen.getByRole('button', { name: /Kirim Pengajuan/i }));
    expect(
      await screen.findByText(/hari Senin sampai Sabtu/i),
    ).toBeTruthy();

    // Switch break option to Lewati Jam Istirahat -> end time adjusts from 14:00 to 15:00 (+60m break)
    const skipBreakOption = screen.getByRole('radio', {
      name: /Lewati Jam Istirahat/i,
    });
    fireEvent.click(skipBreakOption);
    expect(screen.getByLabelText(/Jam Selesai/i).textContent).toContain('15:00');
    expect(screen.getByText(/Sesuai 3 SKS/i)).toBeTruthy();

    // Pick a Tuesday (2026-12-08) via DatePicker or switch to permanent move and submit without break confirmation modal
    await selectFormOption(/Jenis Pemindahan/i, /Pindah Permanen/i);
    fireEvent.click(screen.getByRole('button', { name: /Kirim Pengajuan/i }));

    await waitFor(() => {
      expect(submitChangeSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          target_start_time: '11:30',
          target_end_time: '15:00',
          skip_break: true,
        }),
      );
    });
    expect(
      screen.queryByText(/Konfirmasi Penggunaan Jam Istirahat/i),
    ).toBeNull();
  });
});
