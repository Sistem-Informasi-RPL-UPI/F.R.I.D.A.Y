vi.mock(import('./api/pjApi'), async (original) => ({
  ...(await original()),
  ...(await import('./api/pjApi.fixtures')),
}));
vi.mock('../auth', async (original) => {
  const { DEMO_PJ_USER } = await import('./api/pjApi.fixtures');
  return {
    ...(await original<typeof import('../auth')>()),
    useCurrentUser: () => ({ data: DEMO_PJ_USER }),
  };
});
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
import type { BookableRoom } from '../../shared/campus-map';
import { JadwalProvider } from '../../shared/jadwal';
import { MahasiswaSidebar } from '../../shared/ui';
import { RoleGuard, type AuthUser } from '../auth';
import * as pjApi from './api/pjApi';
import * as fixtures from './api/pjApi.fixtures';
import { type RoomAvailabilityResponse } from './api/pjApi';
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

const TEST_SLOTS = fixtures.DEMO_STANDARD_TIME_SLOTS.map((s) => ({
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

const TEST_SCHEDULE_ITEM = fixtures.DEMO_MY_SCHEDULES[0];

async function selectFormOption(
  label: RegExp | string,
  optionText: RegExp | string,
) {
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

  it('renders Permanen, Sementara, and Kosong markers without merge CTA on RoomScheduleTimeline', () => {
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
        // Slot 1 (07:00-07:50): Permanen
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
          merged_classes: [],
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
      ],
    };

    const onSelectEmpty = vi.fn();

    render(
      <RoomScheduleTimeline
        availability={availability}
        onSelectEmptySlot={onSelectEmpty}
      />,
    );

    const legend = screen.getByRole('list', {
      name: /Legenda penanda slot ruangan/i,
    });
    expect(within(legend).getByText('Permanen')).toBeTruthy();
    expect(within(legend).getByText('Sementara')).toBeTruthy();
    expect(within(legend).getByText('Menunggu')).toBeTruthy();
    expect(within(legend).getByText('Kosong')).toBeTruthy();
    expect(within(legend).queryByText('Gabungan')).toBeNull();

    expect(
      screen.getAllByText(/Pindahan dari Senin 13:00–13:50 \(B3\.002\)/i)
        .length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      within(screen.getByTestId('timeline-bar-temporary-1')).getByText(
        /1 SKS/i,
      ),
    ).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: /Ajukan Gabung Kelas/i }),
    ).toBeNull();

    // Empty slot 5 is clickable
    fireEvent.click(screen.getByTestId('slot-empty-5'));
    expect(onSelectEmpty).toHaveBeenCalledTimes(1);

    // Timeline bars exist for permanent and temporary blocks
    expect(screen.getByTestId('timeline-bar-permanent-0')).toBeTruthy();
    expect(screen.getByTestId('timeline-bar-temporary-1')).toBeTruthy();
  });

  it('displays Sedang dibooking oleh label for pending PJ (permanent/temporary) and pending Ormawa bookings', () => {
    const availability: RoomAvailabilityResponse = {
      room: {
        id: 22,
        code: 'E.01.000',
        short_code: 'E1.000',
        name: 'Ruang Aula Pertemuan',
        floor: 1,
        capacity: 80,
      },
      mode: 'date',
      date: '2026-12-20',
      day_of_week: 2,
      day_name: 'Selasa',
      academic_period: null,
      schedule_run_id: 1,
      time_slots: TEST_SLOTS,
      blocks: [
        {
          slot_type: 'pending',
          status: 'pending',
          change_type: 'permanent',
          schedule_entry_id: 301,
          schedule_change_id: 41,
          schedule_requirement_id: 99,
          start_time: '07:00',
          end_time: '08:40',
          start_time_full: '07:00:00',
          end_time_full: '08:40:00',
          target_date: null,
          origin_label: null,
          requester_name: 'Alya Rahmadani',
          is_merge: false,
          course: TEST_SCHEDULE_ITEM.course,
          lecturer: TEST_SCHEDULE_ITEM.lecturer,
          student_class: { id: 9, name: '5B', student_count: 30 },
          merged_classes: [],
          total_student_count: 30,
        },
        {
          slot_type: 'organization_pending',
          status: 'pending_archive_verification',
          change_type: null,
          schedule_entry_id: null,
          schedule_change_id: null,
          schedule_requirement_id: null,
          room_loan_id: 88,
          start_time: '09:30',
          end_time: '11:10',
          start_time_full: '09:30:00',
          end_time_full: '11:10:00',
          target_date: '2026-12-20',
          origin_label: null,
          is_merge: false,
          course: null,
          lecturer: null,
          student_class: null,
          merged_classes: [],
          total_student_count: 50,
          organization_booking: {
            room_loan_id: 88,
            event_name: 'Rapat Kerja HIMARPL',
            organization_name: 'HIMARPL UPI',
            pic_name: 'Raden',
            attendee_count: 50,
            status: 'pending_archive_verification',
            status_label: 'Menunggu Verifikasi Admin',
          },
        },
      ],
    };

    render(
      <RoomScheduleTimeline
        availability={availability}
        onSelectEmptySlot={vi.fn()}
      />,
    );

    expect(
      screen.getAllByText(
        /Sedang dibooking oleh Alya Rahmadani \(RPL301 • Kelas 5B\) \(Menunggu ACC Permanen\)/i,
      ).length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      screen.getAllByText(/Sedang dibooking oleh HIMARPL UPI \(Menunggu ACC\)/i)
        .length,
    ).toBeGreaterThanOrEqual(1);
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
        fixtures.buildDemoRoomAvailability(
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
      .mockResolvedValue({
        id: 401,
        schedule_entry_id: 101,
        schedule_requirement_id: 1,
        change_type: 'temporary',
        status: 'approved',
        target_date: '2026-12-08',
        target_day_of_week: 2,
        target_day_name: 'Selasa',
        target_start_time: '09:30',
        target_end_time: '12:00',
        time_input_mode: 'manual',
        reason: 'Ujian tengah semester',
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

    // Fix manual time (3 SKS = 150 minutes: 09:30-12:00) -> submits directly without merge offer
    await pickTime('Jam Selesai', '12:00');
    fireEvent.click(screen.getByRole('button', { name: /Kirim Pengajuan/i }));

    await waitFor(() => {
      expect(submitChangeSpy).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByTestId('merge-offer-panel')).toBeNull();
  });

  it('keeps required reason input visible when switching to permanent move in PjScheduleChangeFormPage', async () => {
    vi.spyOn(pjApi, 'fetchMySchedules').mockResolvedValue([TEST_SCHEDULE_ITEM]);
    const routeState: PjScheduleChangeFormRouteState = {
      scheduleEntryId: 101,
      buildingId: 'E',
      floor: 1,
      room: TEST_ROOM,
      targetDate: '2026-12-08',
      initialSlotId: 201,
    };

    render(
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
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
            </Routes>
          </MemoryRouter>
        </JadwalProvider>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByLabelText('Alasan Pengajuan Perubahan'),
    ).toBeTruthy();
    await selectFormOption(/Jenis Pemindahan/i, /Pindah Permanen/i);
    expect(await screen.findByLabelText('Hari Tujuan')).toBeTruthy();
    expect(screen.getByLabelText('Alasan Pengajuan Perubahan')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Kirim Pengajuan/i }));
    expect(
      await screen.findByText(
        'Alasan pengajuan wajib diisi minimal 5 karakter.',
      ),
    ).toBeTruthy();
  });

  it('submits permanent move with required reason in PjScheduleChangeFormPage', async () => {
    vi.spyOn(pjApi, 'fetchMySchedules').mockResolvedValue([TEST_SCHEDULE_ITEM]);
    vi.spyOn(pjApi, 'fetchRoomAvailability').mockImplementation(
      async (_roomId, params) =>
        fixtures.buildDemoRoomAvailability(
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
        reason: 'Penyesuaian jadwal tetap kelas 5A',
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

    expect(await screen.findByLabelText('Hari Tujuan')).toBeTruthy();
    await screen.findByRole('button', { name: /07:00–07:50/i });

    fireEvent.change(screen.getByLabelText('Alasan Pengajuan Perubahan'), {
      target: { value: 'Penyesuaian jadwal tetap kelas 5A' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Kirim Pengajuan/i }));

    await waitFor(() => {
      expect(submitChangeSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          change_type: 'permanent',
          reason: 'Penyesuaian jadwal tetap kelas 5A',
        }),
      );
    });
  });

  it('enforces role separation in RoleGuard for student and organization', () => {
    const orgUser: AuthUser = {
      id: 3,
      name: 'Hima RPL',
      email: 'org@friday.upi.edu',
      role: 'organization',
      nim_nip: 'ORG001',
      phone: null,
      is_active: true,
    };

    const { rerender } = render(
      <MemoryRouter>
        <RoleGuard allowedRoles={['student']} overrideUser={orgUser}>
          <div>Konten PJ</div>
        </RoleGuard>
      </MemoryRouter>,
    );

    expect(screen.getByText('Akses tidak diizinkan')).toBeTruthy();
    expect(screen.queryByText('Konten PJ')).toBeNull();

    rerender(
      <MemoryRouter>
        <RoleGuard
          allowedRoles={['organization']}
          overrideUser={fixtures.DEMO_PJ_USER}
        >
          <div>Konten Organisasi</div>
        </RoleGuard>
      </MemoryRouter>,
    );

    expect(screen.getByText('Akses tidak diizinkan')).toBeTruthy();
    expect(screen.queryByText('Konten Organisasi')).toBeNull();

    rerender(
      <MemoryRouter>
        <RoleGuard
          allowedRoles={['student']}
          overrideUser={fixtures.DEMO_PJ_USER}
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

    // TimePicker restricts PJ hours to 07..18 and offers 1-minute increments (00..59)
    const startTrigger = await screen.findByRole('button', {
      name: /Jam Mulai/i,
    });
    fireEvent.click(startTrigger);
    const hourGroup = screen.getByRole('group', { name: /Pilih jam/i });
    const minuteGroup = screen.getByRole('group', { name: /Pilih menit/i });
    expect(within(hourGroup).queryByRole('button', { name: '06' })).toBeNull();
    expect(within(hourGroup).queryByRole('button', { name: '19' })).toBeNull();
    expect(within(hourGroup).getByRole('button', { name: '07' })).toBeTruthy();
    expect(within(hourGroup).getByRole('button', { name: '18' })).toBeTruthy();
    expect(
      within(minuteGroup).getByRole('button', { name: '01' }),
    ).toBeTruthy();
    expect(
      within(minuteGroup).getByRole('button', { name: '02' }),
    ).toBeTruthy();
    expect(
      within(minuteGroup).getByRole('button', { name: '03' }),
    ).toBeTruthy();
    fireEvent.click(startTrigger);

    fireEvent.change(screen.getByLabelText('Alasan Pengajuan Perubahan'), {
      target: { value: 'Uji batas jam PJ' },
    });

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
        fixtures.buildDemoRoomAvailability(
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

    expect(await screen.findByText(/Kapasitas ruangan tujuan/i)).toBeTruthy();
    expect(
      (
        screen.getByRole('button', {
          name: /Kirim Pengajuan/i,
        }) as HTMLButtonElement
      ).disabled,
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

    fireEvent.click(
      await screen.findByRole('button', { name: /Isi Jam Manual/i }),
    );
    await pickTime(/Jam Mulai/i, '11:30');
    fireEvent.change(screen.getByLabelText('Alasan Pengajuan Perubahan'), {
      target: { value: 'Kuliah pengganti melewati istirahat' },
    });

    // Submitting with Sunday date triggers Senin-Sabtu error
    fireEvent.click(screen.getByRole('button', { name: /Kirim Pengajuan/i }));
    expect(await screen.findByText(/hari Senin sampai Sabtu/i)).toBeTruthy();

    // Switch break option to Lewati Jam Istirahat -> end time adjusts from 14:00 to 15:00 (+60m break)
    const skipBreakOption = screen.getByRole('radio', {
      name: /Lewati Jam Istirahat/i,
    });
    fireEvent.click(skipBreakOption);
    expect(screen.getByLabelText(/Jam Selesai/i).textContent).toContain(
      '15:00',
    );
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

  it('warns when an active or pending temporary move exists on the target date and allows re-submitting after cancellation', async () => {
    vi.spyOn(pjApi, 'fetchMySchedules').mockResolvedValue([TEST_SCHEDULE_ITEM]);
    vi.spyOn(pjApi, 'fetchRoomAvailability').mockImplementation(
      async (_roomId, params) =>
        fixtures.buildDemoRoomAvailability(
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
    const changesSpy = vi
      .spyOn(pjApi, 'fetchMyScheduleChanges')
      .mockResolvedValueOnce([
        {
          ...fixtures.DEMO_MY_SCHEDULE_CHANGES[0],
          id: 901,
          schedule_entry_id: 101,
          change_type: 'temporary',
          status: 'pending',
          target_date: '2099-12-08',
          expires_at: '2099-12-08T07:00:00+07:00',
        },
      ])
      .mockResolvedValueOnce([
        {
          ...fixtures.DEMO_MY_SCHEDULE_CHANGES[0],
          id: 901,
          schedule_entry_id: 101,
          change_type: 'temporary',
          status: 'cancelled',
          target_date: '2099-12-08',
        },
      ]);
    const submitChangeSpy = vi
      .spyOn(pjApi, 'submitScheduleChange')
      .mockResolvedValueOnce({} as never);

    const routeState: PjScheduleChangeFormRouteState = {
      scheduleEntryId: 101,
      buildingId: 'E',
      floor: 1,
      room: TEST_ROOM,
      targetDate: '2099-12-08',
      initialSlotId: 1,
    };

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const { unmount } = render(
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

    expect(
      await screen.findByText(/Anda sudah memiliki pengajuan/i),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Lihat & Batalkan di Riwayat/i }),
    ).toBeTruthy();
    unmount();

    // After cancellation in Riwayat, PJ can re-submit temporary move on the same date
    const cleanClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={cleanClient}>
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

    await screen.findByRole('button', { name: /07:00–07:50/i });
    expect(screen.queryByText(/Anda sudah memiliki pengajuan/i)).toBeNull();
    fireEvent.change(screen.getByLabelText('Alasan Pengajuan Perubahan'), {
      target: { value: 'Ajukan ulang setelah dibatalkan' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Kirim Pengajuan/i }));

    await waitFor(() => {
      expect(submitChangeSpy).toHaveBeenCalledTimes(1);
    });
    expect(changesSpy).toHaveBeenCalled();
  });

  it('counts break slot as 1 SKS when Tetap Pakai Jam Istirahat is active in slot mode and expands when switched to Lewati Jam Istirahat', async () => {
    vi.spyOn(pjApi, 'fetchMySchedules').mockResolvedValue([TEST_SCHEDULE_ITEM]);
    vi.spyOn(pjApi, 'fetchRoomAvailability').mockImplementation(
      async (_roomId, params) =>
        fixtures.buildDemoRoomAvailability(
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
    vi.spyOn(pjApi, 'fetchMyScheduleChanges').mockResolvedValue([]);

    const routeState: PjScheduleChangeFormRouteState = {
      scheduleEntryId: TEST_SCHEDULE_ITEM.schedule_entry_id,
      buildingId: TEST_ROOM.buildingId,
      floor: TEST_ROOM.floor,
      room: TEST_ROOM,
      targetDate: '2026-12-08',
      initialSlotId: 206, // 11:10-12:00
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
            </Routes>
          </MemoryRouter>
        </JadwalProvider>
      </QueryClientProvider>,
    );

    // 3 SKS starting at 11:10 with break counted as 1 SKS -> 11:10 - 13:50
    expect(await screen.findByText(/11:10 – 13:50/i)).toBeTruthy();
    expect(screen.getByText(/Sesuai 3 SKS/i)).toBeTruthy();

    // Switching to Lewati Jam Istirahat expands to 3 non-break slots -> 11:10 - 14:40
    fireEvent.click(
      screen.getByRole('radio', { name: /Lewati Jam Istirahat/i }),
    );
    expect(await screen.findByText(/11:10 – 14:40/i)).toBeTruthy();
    expect(screen.getByText(/Sesuai 3 SKS/i)).toBeTruthy();

    // Switching back to Tetap Pakai Jam Istirahat returns to 11:10 - 13:50
    fireEvent.click(
      screen.getByRole('radio', { name: /Tetap Pakai Jam Istirahat/i }),
    );
    expect(await screen.findByText(/11:10 – 13:50/i)).toBeTruthy();
  });

  it('merges session card across break and hides Jam Istirahat Pilih card when skip_break is false, while keeping break card selectable when skip_break is true', () => {
    const baseAvailability: RoomAvailabilityResponse = {
      room: {
        id: 22,
        code: 'E.01.000',
        short_code: 'E1.000',
        name: 'Ruang Aula Pertemuan',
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
        {
          slot_type: 'temporary',
          status: 'approved',
          change_type: 'temporary',
          schedule_entry_id: 1,
          schedule_change_id: 501,
          schedule_requirement_id: 1,
          start_time: '11:10',
          end_time: '13:50',
          start_time_full: '11:10:00',
          end_time_full: '13:50:00',
          skip_break: false,
          target_date: '2026-12-08',
          origin_label: 'Pindahan dari Rabu 15:30-18:00 (B5.008)',
          is_merge: false,
          course: {
            id: 1,
            code: 'RL214',
            name: 'Probabilitas dan Statistika',
            sks: 3,
            study_program: null,
          },
          lecturer: { id: 1, nip: '19870101', name: 'Dosen Pengampu' },
          student_class: { id: 1, name: '5A', student_count: 30 },
          merged_classes: [],
          total_student_count: 30,
        },
      ],
    };

    const { rerender } = render(
      <RoomScheduleTimeline
        availability={baseAvailability}
        onSelectEmptySlot={() => {}}
      />,
    );

    // Merged into 1 unified session card (not split into 2) with (Istirahat) chip and no selectable break card
    const slotList = screen.getByLabelText('Daftar blok waktu ruangan');
    expect(within(slotList).getAllByText(/RL214 —/i)).toHaveLength(1);
    expect(
      within(slotList).getByText(/12:00–13:00 \(Istirahat\)/i),
    ).toBeTruthy();
    expect(within(slotList).queryByTestId('slot-row-break-7')).toBeNull();
    expect(
      within(slotList).queryByRole('button', { name: /Pilih jam istirahat/i }),
    ).toBeNull();

    // When block has skip_break: true spanning 11:10-14:40, break card stays visible and selectable
    rerender(
      <RoomScheduleTimeline
        availability={{
          ...baseAvailability,
          blocks: [
            {
              ...baseAvailability.blocks[0],
              end_time: '14:40',
              end_time_full: '14:40:00',
              skip_break: true,
            },
          ],
        }}
        onSelectEmptySlot={() => {}}
      />,
    );

    expect(screen.getByTestId('slot-row-break-7')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Pilih jam istirahat 12:00–13:00/i }),
    ).toBeTruthy();
  });

  it('opens confirmation dialog when replacing an upcoming approved temporary move in the same ISO week and sends replace_existing_temporary', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(
      new Date('2026-12-09T08:00:00').getTime(),
    );
    vi.spyOn(pjApi, 'fetchMySchedules').mockResolvedValue([TEST_SCHEDULE_ITEM]);
    vi.spyOn(pjApi, 'fetchRoomAvailability').mockImplementation(
      async (_roomId, params) =>
        fixtures.buildDemoRoomAvailability(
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
    vi.spyOn(pjApi, 'fetchMyScheduleChanges').mockResolvedValue([
      {
        ...fixtures.DEMO_MY_SCHEDULE_CHANGES[0],
        id: 951,
        schedule_entry_id: 101,
        change_type: 'temporary',
        status: 'approved',
        target_date: '2026-12-10',
        target_start_time: '09:30',
        target_end_time: '11:10',
      },
    ]);
    const submitChangeSpy = vi
      .spyOn(pjApi, 'submitScheduleChange')
      .mockResolvedValueOnce({} as never);

    const routeState: PjScheduleChangeFormRouteState = {
      scheduleEntryId: 101,
      buildingId: 'E',
      floor: 1,
      room: TEST_ROOM,
      targetDate: '2026-12-11',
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

    expect(
      await screen.findByText(/dalam minggu yang sama pada tanggal/i),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Lihat & Batalkan di Riwayat/i }),
    ).toBeTruthy();

    await screen.findByRole('button', { name: /07:00–07:50/i });
    fireEvent.change(screen.getByLabelText('Alasan Pengajuan Perubahan'), {
      target: { value: 'Pindah lagi di minggu yang sama ke Jumat' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Kirim Pengajuan/i }));

    const dialog = await screen.findByRole('alertdialog', {
      name: /Konfirmasi Ubah Jadwal Sementara/i,
    });
    expect(dialog.textContent).toContain('2026-12-10');
    expect(dialog.textContent).toContain('dihapus dari Denah dan Mind Mapping');
    expect(submitChangeSpy).not.toHaveBeenCalled();

    fireEvent.click(
      within(dialog).getByRole('button', {
        name: /Ya, Ubah Jadwal Sementara/i,
      }),
    );

    await waitFor(() => {
      expect(submitChangeSpy).toHaveBeenCalledTimes(1);
    });
    expect(submitChangeSpy.mock.calls[0]?.[0]).toMatchObject({
      schedule_entry_id: 101,
      change_type: 'temporary',
      target_date: '2026-12-11',
      replace_existing_temporary: true,
    });
  });

  it('opens confirmation dialog when replacing an upcoming pending temporary move in the same ISO week', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(
      new Date('2026-12-09T08:00:00').getTime(),
    );
    vi.spyOn(pjApi, 'fetchMySchedules').mockResolvedValue([TEST_SCHEDULE_ITEM]);
    vi.spyOn(pjApi, 'fetchRoomAvailability').mockImplementation(
      async (_roomId, params) =>
        fixtures.buildDemoRoomAvailability(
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
    vi.spyOn(pjApi, 'fetchMyScheduleChanges').mockResolvedValue([
      {
        ...fixtures.DEMO_MY_SCHEDULE_CHANGES[0],
        id: 952,
        schedule_entry_id: 101,
        change_type: 'temporary',
        status: 'pending',
        target_date: '2026-12-10',
        target_start_time: '09:30',
        target_end_time: '11:10',
        expires_at: '2099-12-10T07:00:00+07:00',
      },
    ]);
    const submitChangeSpy = vi
      .spyOn(pjApi, 'submitScheduleChange')
      .mockResolvedValueOnce({} as never);

    const routeState: PjScheduleChangeFormRouteState = {
      scheduleEntryId: 101,
      buildingId: 'E',
      floor: 1,
      room: TEST_ROOM,
      targetDate: '2026-12-11',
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

    await screen.findByRole('button', { name: /07:00–07:50/i });
    fireEvent.change(screen.getByLabelText('Alasan Pengajuan Perubahan'), {
      target: { value: 'Ganti pengajuan pending di minggu sama' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Kirim Pengajuan/i }));

    const dialog = await screen.findByRole('alertdialog', {
      name: /Konfirmasi Ubah Jadwal Sementara/i,
    });
    fireEvent.click(
      within(dialog).getByRole('button', {
        name: /Ya, Ubah Jadwal Sementara/i,
      }),
    );

    await waitFor(() => {
      expect(submitChangeSpy).toHaveBeenCalledTimes(1);
    });
    expect(submitChangeSpy.mock.calls[0]?.[0]).toMatchObject({
      target_date: '2026-12-11',
      replace_existing_temporary: true,
    });
  });

  it('does not trigger same-week warning or confirmation dialog for past approved temporary moves', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(
      new Date('2026-12-09T08:00:00').getTime(),
    );
    vi.spyOn(pjApi, 'fetchMySchedules').mockResolvedValue([TEST_SCHEDULE_ITEM]);
    vi.spyOn(pjApi, 'fetchRoomAvailability').mockImplementation(
      async (_roomId, params) =>
        fixtures.buildDemoRoomAvailability(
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
    vi.spyOn(pjApi, 'fetchMyScheduleChanges').mockResolvedValue([
      {
        ...fixtures.DEMO_MY_SCHEDULE_CHANGES[0],
        id: 953,
        schedule_entry_id: 101,
        change_type: 'temporary',
        status: 'approved',
        target_date: '2026-12-07',
        target_start_time: '07:00',
        target_end_time: '08:40',
      },
    ]);
    const submitChangeSpy = vi
      .spyOn(pjApi, 'submitScheduleChange')
      .mockResolvedValueOnce({} as never);

    const routeState: PjScheduleChangeFormRouteState = {
      scheduleEntryId: 101,
      buildingId: 'E',
      floor: 1,
      room: TEST_ROOM,
      targetDate: '2026-12-10',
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

    await screen.findByRole('button', { name: /07:00–07:50/i });
    expect(screen.queryByText(/dalam minggu yang sama/i)).toBeNull();
    fireEvent.change(screen.getByLabelText('Alasan Pengajuan Perubahan'), {
      target: { value: 'Ajukan setelah jadwal Senin berlalu' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Kirim Pengajuan/i }));

    await waitFor(() => {
      expect(submitChangeSpy).toHaveBeenCalledTimes(1);
    });
    expect(
      screen.queryByRole('alertdialog', {
        name: /Konfirmasi Ubah Jadwal Sementara/i,
      }),
    ).toBeNull();
    expect(submitChangeSpy.mock.calls[0]?.[0]).not.toHaveProperty(
      'replace_existing_temporary',
      true,
    );
  });

  it('shows an OK-only confirmation notice and does not submit when target room is not auto-scheduled', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-07T08:00:00+07:00'));

    const nonAutoRoom: BookableRoom = {
      ...TEST_ROOM,
      id: 'api-room-39',
      backendRoomId: 39,
      code: 'B.02.005',
      shortCode: 'B.02.005',
      name: 'Ruang Laboratorium (Lab RPL)',
      buildingId: 'B',
      floor: 2,
      capacity: 60,
      jadwalRoomId: 39,
      isSchedulable: false,
    };

    vi.spyOn(pjApi, 'fetchMySchedules').mockResolvedValue([TEST_SCHEDULE_ITEM]);
    vi.spyOn(pjApi, 'fetchRoomAvailability').mockImplementation(
      async (_roomId, params) =>
        fixtures.buildDemoRoomAvailability(
          {
            id: 39,
            code: nonAutoRoom.code,
            short_code: nonAutoRoom.shortCode ?? null,
            name: nonAutoRoom.name,
            floor: nonAutoRoom.floor,
            capacity: nonAutoRoom.capacity,
            room_type: nonAutoRoom.category,
          },
          params,
        ),
    );
    vi.spyOn(pjApi, 'fetchMyScheduleChanges').mockResolvedValue([]);
    const submitChangeSpy = vi
      .spyOn(pjApi, 'submitScheduleChange')
      .mockResolvedValue({} as never);

    const routeState: PjScheduleChangeFormRouteState = {
      scheduleEntryId: 101,
      buildingId: 'B',
      floor: 2,
      room: nonAutoRoom,
      targetDate: '2026-12-10',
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

    await screen.findByRole('button', { name: /07:00–07:50/i });
    fireEvent.change(screen.getByLabelText('Alasan Pengajuan Perubahan'), {
      target: { value: 'Butuh ruang lab RPL' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Kirim Pengajuan/i }));

    const dialog = await screen.findByRole('alertdialog', {
      name: /Konfirmasi Pihak Terkait Diperlukan/i,
    });
    expect(dialog.textContent).toContain(
      'Harus konfirmasi terlebih dahulu ke pihak terkait atau penanggung jawab ruangan tersebut.',
    );
    expect(within(dialog).getAllByRole('button')).toHaveLength(1);
    expect(within(dialog).getByRole('button', { name: 'OK' })).toBeTruthy();
    expect(submitChangeSpy).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole('button', { name: 'OK' }));
    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).toBeNull();
    });
    expect(submitChangeSpy).not.toHaveBeenCalled();
  });
});
