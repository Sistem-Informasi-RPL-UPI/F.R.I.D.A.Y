import { zodResolver } from '@hookform/resolvers/zod';
import * as Dialog from '@radix-ui/react-dialog';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { AlertTriangle, ArrowLeft, GitMerge, Loader2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { ApiError, shouldUseBackendApi } from '../../../shared/api/client';
import {
  BOOKABLE_BUILDINGS,
  buildAcademicBlocksForRoom,
  getBreakTimeOverlap,
  getTodayIsoDate,
  type BookableBuildingId,
  type BookableRoom,
} from '../../../shared/campus-map';
import { useJadwalStore } from '../../../shared/jadwal';
import {
  Alert,
  Badge,
  Button,
  Card,
  FormField,
  Input,
} from '../../../shared/ui';
import { useCurrentUser } from '../../auth';
import {
  buildDemoRoomAvailability,
  DEMO_PJ_USER,
  fetchMySchedules,
  fetchRoomAvailability,
  PJ_QUERY_KEYS,
  submitMergeRequest,
  submitScheduleChange,
  type MergeCandidate,
  type MyEffectiveScheduleItem,
  type RoomAvailabilityResponse,
  type RoomScheduleBlock,
  type SubmitScheduleChangePayload,
} from '../api/pjApi';
import { PjRoomBreadcrumb } from '../components/PjRoomBreadcrumb';
import {
  scheduleChangeFormSchema,
  type ScheduleChangeFormValues,
} from '../schemas/scheduleChangeSchema';
import {
  DAY_OPTIONS,
  deriveTimeRangeFromSlots,
  findBlockConflicts,
  formatIsoDateToDayOfWeek,
} from '../utils/scheduleSlotHelpers';

export interface PjScheduleChangeFormRouteState {
  scheduleEntryId?: number;
  buildingId: BookableBuildingId;
  floor: number;
  room: BookableRoom;
  targetDate: string;
  initialSlotId?: number | null;
  initialMergeBlock?: RoomScheduleBlock | null;
}

function buildMergeCandidateFromBlock(
  block: RoomScheduleBlock,
  scheduleItem: MyEffectiveScheduleItem,
  roomCapacity: number,
): MergeCandidate {
  const guestCount = scheduleItem.student_class?.student_count ?? 0;
  return {
    host_schedule_entry_id: block.schedule_entry_id ?? 0,
    host_schedule_change_id: block.schedule_change_id,
    host_class_name: block.student_class?.name ?? null,
    course_code: block.course?.code ?? null,
    course_name: block.course?.name ?? null,
    lecturer_name: block.lecturer?.name ?? null,
    lecturer_nip: block.lecturer?.nip ?? null,
    combined_student_count: block.total_student_count + guestCount,
    room_capacity: roomCapacity,
    has_host_pj: true,
    host_pj_name: null,
  };
}

export function PjScheduleChangeFormPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const useBackend = shouldUseBackendApi();

  const routeState =
    (location.state as PjScheduleChangeFormRouteState | null) ?? null;

  const userQuery = useCurrentUser(useBackend);
  const user = useBackend ? (userQuery.data ?? DEMO_PJ_USER) : DEMO_PJ_USER;

  const schedulesQuery = useQuery({
    queryKey: PJ_QUERY_KEYS.mySchedules,
    queryFn: fetchMySchedules,
    retry: false,
  });

  const schedules = useMemo(
    () => schedulesQuery.data ?? [],
    [schedulesQuery.data],
  );

  const routeScheduleEntryId = routeState?.scheduleEntryId;

  const scheduleItem = useMemo(() => {
    if (schedules.length === 0) return null;
    if (routeScheduleEntryId !== undefined) {
      const matched = schedules.find(
        (s) => s.schedule_entry_id === routeScheduleEntryId,
      );
      if (matched) return matched;
    }
    return schedules[0];
  }, [schedules, routeScheduleEntryId]);

  if (!routeState?.room) {
    return (
      <div className="pj-page">
        <PjRoomBreadcrumb
          activeStep={4}
          canGoStep2={false}
          canGoStep3={false}
          onNavigateStep={() => navigate('/pj/ruangan')}
        />
        <Card>
          <Alert tone="info" style={{ marginBottom: 'var(--space-4)' }}>
            Silakan pilih gedung dan ruangan terlebih dahulu sebelum mengisi
            formulir perubahan jadwal.
          </Alert>
          <Link to="/pj/ruangan">
            <Button variant="primary" size="md">
              <ArrowLeft size={16} aria-hidden="true" />
              <span>Kembali ke Pilih Ruangan</span>
            </Button>
          </Link>
        </Card>
      </div>
    );
  }

  if (schedulesQuery.isLoading) {
    return (
      <div className="pj-page">
        <PjRoomBreadcrumb
          activeStep={4}
          canGoStep2={true}
          canGoStep3={true}
          onNavigateStep={(target) =>
            navigate('/pj/ruangan', {
              state: {
                scheduleEntryId: routeState.scheduleEntryId,
                step: target,
                buildingId: routeState.buildingId,
                floor: routeState.floor,
                roomId: routeState.room.id,
                targetDate: routeState.targetDate,
              },
            })
          }
        />
        <Card>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-2)',
            }}
          >
            <Loader2 size={18} className="pj-spin" aria-hidden="true" />
            <span>Memuat data jadwal kelas Anda...</span>
          </div>
        </Card>
      </div>
    );
  }

  if (!scheduleItem) {
    return (
      <div className="pj-page">
        <PjRoomBreadcrumb
          activeStep={4}
          canGoStep2={true}
          canGoStep3={true}
          onNavigateStep={(target) =>
            navigate('/pj/ruangan', {
              state: {
                step: target,
                buildingId: routeState.buildingId,
                floor: routeState.floor,
                roomId: routeState.room.id,
                targetDate: routeState.targetDate,
              },
            })
          }
        />
        <Alert tone="warning">
          Anda belum memiliki jadwal kelas resmi yang ditetapkan oleh admin.
          Silakan hubungi admin untuk penugasan kelas PJ.
        </Alert>
      </div>
    );
  }

  return (
    <PjScheduleChangeFormInner
      routeState={routeState}
      user={user}
      scheduleItem={scheduleItem}
      useBackend={useBackend}
      onBackToStep={(target) =>
        navigate('/pj/ruangan', {
          state: {
            scheduleEntryId: scheduleItem.schedule_entry_id,
            step: target,
            buildingId: routeState.buildingId,
            floor: routeState.floor,
            roomId: routeState.room.id,
            targetDate: routeState.targetDate,
          },
        })
      }
      onSuccess={async (room, mode, value) => {
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: PJ_QUERY_KEYS.roomAvailability(
              room.backendRoomId ?? 0,
              mode,
              value,
            ),
          }),
          queryClient.invalidateQueries({
            queryKey: PJ_QUERY_KEYS.mySchedules,
          }),
          queryClient.invalidateQueries({
            queryKey: PJ_QUERY_KEYS.scheduleChanges,
          }),
        ]);
        navigate('/pj/riwayat');
      }}
    />
  );
}

interface InnerProps {
  routeState: PjScheduleChangeFormRouteState;
  user: typeof DEMO_PJ_USER;
  scheduleItem: MyEffectiveScheduleItem;
  useBackend: boolean;
  onBackToStep: (step: 1 | 2 | 3) => void;
  onSuccess: (
    room: BookableRoom,
    mode: 'date' | 'day_of_week',
    value: string | number,
  ) => Promise<void>;
}

function PjScheduleChangeFormInner({
  routeState,
  user,
  scheduleItem,
  useBackend,
  onBackToStep,
  onSuccess,
}: InnerProps) {
  const { room, initialSlotId = null, initialMergeBlock = null } = routeState;
  const { scheduledCourses } = useJadwalStore();
  const initialDate = routeState.targetDate || getTodayIsoDate();
  const initialDayRaw = formatIsoDateToDayOfWeek(initialDate);
  const initialDay =
    initialDayRaw >= 1 && initialDayRaw <= 6 ? initialDayRaw : 1;

  const building = useMemo(
    () => BOOKABLE_BUILDINGS.find((b) => b.id === room.buildingId) ?? null,
    [room.buildingId],
  );

  const [slotError, setSlotError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [mergeOffer, setMergeOffer] = useState<MergeCandidate | null>(() =>
    initialMergeBlock
      ? buildMergeCandidateFromBlock(
          initialMergeBlock,
          scheduleItem,
          room.capacity,
        )
      : null,
  );
  const [isSubmittingMerge, setIsSubmittingMerge] = useState(false);
  const [pendingBreakSubmit, setPendingBreakSubmit] =
    useState<ScheduleChangeFormValues | null>(null);

  const {
    control,
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ScheduleChangeFormValues>({
    resolver: zodResolver(scheduleChangeFormSchema),
    defaultValues: {
      change_type: 'temporary',
      target_date: initialDate,
      target_day_of_week: initialDay,
      time_input_mode: 'slot',
      time_slot_ids: initialSlotId ? [initialSlotId] : [],
      target_start_time: initialMergeBlock?.start_time ?? '07:00',
      target_end_time: initialMergeBlock?.end_time ?? '08:40',
      reason: '',
      notes: '',
    },
  });

  const changeType = useWatch({ control, name: 'change_type' });
  const targetDate = useWatch({ control, name: 'target_date' }) ?? initialDate;
  const targetDayOfWeek =
    useWatch({ control, name: 'target_day_of_week' }) ?? initialDay;
  const timeInputMode = useWatch({ control, name: 'time_input_mode' });
  const startTimeValue = useWatch({ control, name: 'target_start_time' });
  const endTimeValue = useWatch({ control, name: 'target_end_time' });
  const reasonValue = useWatch({ control, name: 'reason' }) ?? '';
  const notesValue = useWatch({ control, name: 'notes' }) ?? '';

  const availabilityQuery = useQuery<RoomAvailabilityResponse>({
    queryKey: PJ_QUERY_KEYS.roomAvailability(
      room.backendRoomId ?? 0,
      changeType === 'temporary' ? 'date' : 'day_of_week',
      changeType === 'temporary' ? targetDate : targetDayOfWeek,
    ),
    queryFn: () => {
      if (useBackend && room.backendRoomId) {
        return fetchRoomAvailability(
          room.backendRoomId,
          changeType === 'temporary'
            ? { date: targetDate }
            : { day_of_week: targetDayOfWeek },
        );
      }
      const queryDay =
        changeType === 'temporary'
          ? formatIsoDateToDayOfWeek(targetDate)
          : targetDayOfWeek;
      const academicBlocks = buildAcademicBlocksForRoom(
        scheduledCourses,
        room,
        queryDay,
      );
      return buildDemoRoomAvailability(
        {
          id: room.backendRoomId ?? 1,
          building_code: `GD-${room.buildingId}`,
          building_name: building?.name ?? `Gedung ${room.buildingId}`,
          code: room.code,
          short_code: room.shortCode ?? null,
          name: room.name,
          floor: room.floor,
          capacity: room.capacity,
          room_type: room.category,
        },
        changeType === 'temporary'
          ? { date: targetDate }
          : { day_of_week: targetDayOfWeek },
        academicBlocks,
      );
    },
  });

  const selectableSlots = useMemo(
    () => availabilityQuery.data?.time_slots ?? [],
    [availabilityQuery.data?.time_slots],
  );
  const blocks = useMemo(
    () => availabilityQuery.data?.blocks ?? [],
    [availabilityQuery.data?.blocks],
  );

  // Track selected slot_order values so switching dates/days seamlessly remaps to that day's slot IDs
  const [selectedSlotOrders, setSelectedSlotOrders] = useState<number[] | null>(
    () => {
      if (initialMergeBlock) return null;
      if (initialSlotId) {
        return [initialSlotId % 100 || initialSlotId];
      }
      return null;
    },
  );

  const selectedSlotIds = useMemo(() => {
    if (selectableSlots.length === 0) {
      return initialSlotId ? [initialSlotId] : [];
    }

    if (selectedSlotOrders !== null) {
      return selectableSlots
        .filter((slot) => selectedSlotOrders.includes(slot.slot_order))
        .map((slot) => slot.id);
    }

    if (initialMergeBlock) {
      return selectableSlots
        .filter(
          (slot) =>
            slot.start_time >= initialMergeBlock.start_time &&
            slot.end_time <= initialMergeBlock.end_time,
        )
        .map((slot) => slot.id);
    }

    const firstEmpty = selectableSlots.find(
      (slot) =>
        !slot.is_break &&
        findBlockConflicts(slot.start_time, slot.end_time, blocks).length === 0,
    );
    return firstEmpty ? [firstEmpty.id] : [];
  }, [
    selectableSlots,
    selectedSlotOrders,
    initialSlotId,
    initialMergeBlock,
    blocks,
  ]);

  useEffect(() => {
    if (selectableSlots.length === 0) return;
    setValue('time_slot_ids', selectedSlotIds, { shouldValidate: false });
    if (timeInputMode === 'slot' && selectedSlotIds.length > 0) {
      const derived = deriveTimeRangeFromSlots(
        selectedSlotIds,
        selectableSlots,
        { allowBreak: true },
      );
      if (derived.valid) {
        setValue('target_start_time', derived.startTime, {
          shouldValidate: false,
        });
        setValue('target_end_time', derived.endTime, {
          shouldValidate: false,
        });
      }
    }
  }, [selectableSlots, selectedSlotIds, timeInputMode, setValue]);

  const effectiveDayOfWeek =
    changeType === 'temporary'
      ? formatIsoDateToDayOfWeek(targetDate)
      : targetDayOfWeek;

  const dayLabel =
    DAY_OPTIONS.find((d) => d.value === effectiveDayOfWeek)?.label ?? 'Senin';

  const breakOverlap = useMemo(
    () =>
      getBreakTimeOverlap(
        startTimeValue,
        endTimeValue,
        availabilityQuery.data?.time_slots ?? [],
      ),
    [startTimeValue, endTimeValue, availabilityQuery.data?.time_slots],
  );

  function handleModeSwitch(mode: 'slot' | 'manual') {
    setValue('time_input_mode', mode, { shouldValidate: true });
    setSlotError(null);
    setServerError(null);
    if (mode === 'slot' && selectedSlotIds.length > 0) {
      const derived = deriveTimeRangeFromSlots(
        selectedSlotIds,
        selectableSlots,
        { allowBreak: true },
      );
      if (derived.valid) {
        setValue('target_start_time', derived.startTime, {
          shouldValidate: true,
        });
        setValue('target_end_time', derived.endTime, { shouldValidate: true });
      }
    }
  }

  function handleToggleSlot(slotOrder: number) {
    const baseOrders =
      selectedSlotOrders ??
      selectableSlots
        .filter((s) => selectedSlotIds.includes(s.id))
        .map((s) => s.slot_order);
    const nextOrders = baseOrders.includes(slotOrder)
      ? baseOrders.filter((order) => order !== slotOrder)
      : [...baseOrders, slotOrder];

    setSelectedSlotOrders(nextOrders);
    const nextIds = selectableSlots
      .filter((s) => nextOrders.includes(s.slot_order))
      .map((s) => s.id);
    setValue('time_slot_ids', nextIds, { shouldValidate: true });
    setServerError(null);

    if (nextIds.length === 0) {
      setSlotError('Pilih minimal 1 blok waktu yang tersedia.');
      return;
    }

    const derived = deriveTimeRangeFromSlots(nextIds, selectableSlots, {
      allowBreak: true,
    });
    if (!derived.valid) {
      setSlotError(derived.error);
      return;
    }

    setSlotError(null);
    setValue('target_start_time', derived.startTime, { shouldValidate: true });
    setValue('target_end_time', derived.endTime, { shouldValidate: true });
  }

  function buildPayload(
    values: ScheduleChangeFormValues,
  ): SubmitScheduleChangePayload {
    const isTemp = values.change_type === 'temporary';
    return {
      schedule_entry_id: scheduleItem.schedule_entry_id,
      change_type: values.change_type,
      target_room_id: room.backendRoomId ?? 1,
      target_date: isTemp ? (values.target_date ?? targetDate) : null,
      target_day_of_week: !isTemp
        ? (values.target_day_of_week ?? targetDayOfWeek)
        : null,
      time_input_mode: values.time_input_mode,
      time_slot_ids:
        values.time_input_mode === 'slot' ? selectedSlotIds : undefined,
      target_start_time: values.target_start_time,
      target_end_time: values.target_end_time,
      reason: isTemp ? (values.reason?.trim() ?? '') : '',
      notes: values.notes?.trim() ? values.notes.trim() : null,
    };
  }

  async function executeSubmit(values: ScheduleChangeFormValues) {
    const payload = buildPayload(values);

    if (initialMergeBlock) {
      await handleMergeSubmit(payload);
      return;
    }

    try {
      await submitScheduleChange(payload);
      toast.success('Pengajuan perubahan jadwal berhasil dikirim.');
      await onSuccess(
        room,
        values.change_type === 'temporary' ? 'date' : 'day_of_week',
        values.change_type === 'temporary'
          ? (values.target_date ?? targetDate)
          : (values.target_day_of_week ?? targetDayOfWeek),
      );
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 409 && err.code === 'merge_available') {
          const candidate = err.details?.merge_candidate as
            | MergeCandidate
            | undefined;
          if (candidate) {
            setMergeOffer(candidate);
          }
          setServerError(err.message);
          return;
        }
        setServerError(err.message);
        toast.error(err.message);
        return;
      }
      setServerError('Gagal mengirim pengajuan ke server.');
      toast.error('Gagal mengirim pengajuan ke server.');
    }
  }

  async function onFormSubmit(values: ScheduleChangeFormValues) {
    setServerError(null);
    if (values.time_input_mode === 'slot') {
      const derived = deriveTimeRangeFromSlots(
        selectedSlotIds,
        selectableSlots,
        { allowBreak: true },
      );
      if (!derived.valid) {
        setSlotError(derived.error);
        return;
      }
    }

    const submitRange =
      values.time_input_mode === 'slot'
        ? deriveTimeRangeFromSlots(selectedSlotIds, selectableSlots, {
            allowBreak: true,
          })
        : {
            valid: true as const,
            startTime: values.target_start_time,
            endTime: values.target_end_time,
          };

    if (submitRange.valid) {
      const overlap = getBreakTimeOverlap(
        submitRange.startTime,
        submitRange.endTime,
        availabilityQuery.data?.time_slots ?? [],
      );
      if (overlap.overlaps) {
        setPendingBreakSubmit(values);
        return;
      }
    }

    await executeSubmit(values);
  }

  async function handleMergeSubmit(
    explicitPayload?: SubmitScheduleChangePayload,
  ) {
    if (changeType === 'temporary' && reasonValue.trim().length < 5) {
      setServerError(
        'Isi alasan perubahan minimal 5 karakter sebelum mengajukan gabung kelas.',
      );
      return;
    }

    const payload: SubmitScheduleChangePayload = explicitPayload ?? {
      schedule_entry_id: scheduleItem.schedule_entry_id,
      change_type: changeType,
      target_room_id: room.backendRoomId ?? 1,
      target_date: changeType === 'temporary' ? targetDate : null,
      target_day_of_week: changeType === 'permanent' ? targetDayOfWeek : null,
      time_input_mode: timeInputMode,
      time_slot_ids: timeInputMode === 'slot' ? selectedSlotIds : undefined,
      target_start_time: startTimeValue,
      target_end_time: endTimeValue,
      reason: changeType === 'temporary' ? reasonValue.trim() : '',
      notes: notesValue.trim() ? notesValue.trim() : null,
    };

    setIsSubmittingMerge(true);
    setServerError(null);
    try {
      await submitMergeRequest(payload);
      toast.success('Pengajuan gabung kelas berhasil dikirim.');
      await onSuccess(
        room,
        changeType === 'temporary' ? 'date' : 'day_of_week',
        changeType === 'temporary' ? targetDate : targetDayOfWeek,
      );
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Gagal mengirim pengajuan gabung kelas.';
      setServerError(msg);
      toast.error(msg);
    } finally {
      setIsSubmittingMerge(false);
    }
  }

  return (
    <div className="pj-page">
      <div className="pj-toolbar-row">
        <PjRoomBreadcrumb
          activeStep={4}
          canGoStep2={true}
          canGoStep3={true}
          onNavigateStep={onBackToStep}
        />

        <div className="pj-page-header__badges">
          <Badge tone="primary">
            {changeType === 'temporary'
              ? 'Pindah Sementara'
              : 'Pindah Permanen'}
          </Badge>
          <Badge tone="secondary">
            <span className="pj-mono">{room.shortCode ?? room.code}</span>
          </Badge>
          {initialMergeBlock && <Badge tone="accent">Gabung Kelas</Badge>}
        </div>
      </div>

      {/* Data Terkunci / Otomatis */}
      <div className="pj-locked-box" aria-label="Data jadwal terkunci">
        <div className="pj-meta-item">
          <span className="pj-meta-item__label">PJ Mata Kuliah</span>
          <span className="pj-meta-item__value">{user.name}</span>
          <span
            className="pj-mono"
            style={{ fontSize: '0.8rem', color: 'var(--color-ink-secondary)' }}
          >
            {user.nim_nip ?? '-'} • {user.study_program?.code ?? '-'}
          </span>
        </div>

        <div className="pj-meta-item">
          <span className="pj-meta-item__label">Mata Kuliah &amp; Kelas</span>
          <span className="pj-meta-item__value">
            <span className="pj-mono">{scheduleItem.course?.code}</span> —{' '}
            {scheduleItem.course?.name}
          </span>
          <span
            style={{ fontSize: '0.8rem', color: 'var(--color-ink-secondary)' }}
          >
            Kelas {scheduleItem.student_class?.name} (
            {scheduleItem.student_class?.student_count ?? 0} mhs)
          </span>
        </div>

        <div className="pj-meta-item">
          <span className="pj-meta-item__label">Dosen &amp; NIP</span>
          <span className="pj-meta-item__value">
            {scheduleItem.lecturer?.name ?? '-'}
          </span>
          <span
            className="pj-mono"
            style={{ fontSize: '0.8rem', color: 'var(--color-ink-secondary)' }}
          >
            NIP: {scheduleItem.lecturer?.nip ?? '-'}
          </span>
        </div>

        <div className="pj-meta-item">
          <span className="pj-meta-item__label">Slot Asal &amp; Tujuan</span>
          <span
            style={{
              fontSize: '0.8125rem',
              color: 'var(--color-ink-primary)',
              fontWeight: 600,
            }}
          >
            Asal:{' '}
            {scheduleItem.effective_slot.room?.short_code ??
              scheduleItem.effective_slot.room?.code}
            , {scheduleItem.effective_slot.day_name}{' '}
            <span className="pj-mono">
              {scheduleItem.effective_slot.start_time}–
              {scheduleItem.effective_slot.end_time}
            </span>
          </span>
          <span
            style={{
              fontSize: '0.8125rem',
              color: 'var(--color-primary)',
              fontWeight: 600,
            }}
          >
            Tujuan: {room.shortCode ?? room.code} ({room.capacity} kursi) •{' '}
            {changeType === 'temporary' ? targetDate : `Setiap ${dayLabel}`}
          </span>
        </div>
      </div>

      {serverError && (
        <Alert tone={mergeOffer ? 'info' : 'danger'}>{serverError}</Alert>
      )}

      {mergeOffer && (
        <div
          data-testid="merge-offer-panel"
          style={{
            padding: 'var(--space-4)',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--color-prodi-pmm-border)',
            background: 'var(--color-prodi-pmm-soft)',
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-2)',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 'var(--space-2)',
            }}
          >
            <strong>
              <GitMerge
                size={16}
                style={{
                  display: 'inline',
                  verticalAlign: '-2px',
                  marginRight: '6px',
                }}
                aria-hidden="true"
              />
              Tersedia Opsi Gabung Kelas ({mergeOffer.course_code})
            </strong>
            <Badge tone="primary">
              {mergeOffer.combined_student_count}/{mergeOffer.room_capacity} mhs
            </Badge>
          </div>
          <p
            style={{
              margin: 0,
              fontSize: '0.875rem',
              color: 'var(--color-ink-secondary)',
            }}
          >
            Kelas penghuni: <strong>{mergeOffer.host_class_name ?? '-'}</strong>{' '}
            • Dosen: {mergeOffer.lecturer_name ?? '-'} (NIP{' '}
            {mergeOffer.lecturer_nip ?? '-'}).{' '}
            {mergeOffer.has_host_pj
              ? `Persetujuan akan diteruskan ke PJ kelas penghuni${mergeOffer.host_pj_name ? ` (${mergeOffer.host_pj_name})` : ''} lalu admin.`
              : 'Kelas penghuni belum memiliki PJ aktif sehingga pengajuan langsung ditinjau admin.'}
          </p>
          {!initialMergeBlock && (
            <div>
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={isSubmittingMerge}
                onClick={() => void handleMergeSubmit()}
              >
                {isSubmittingMerge && (
                  <Loader2 size={15} className="pj-spin" aria-hidden="true" />
                )}
                <span>Ajukan Gabung Kelas</span>
              </Button>
            </div>
          )}
        </div>
      )}

      <Card>
        <form
          onSubmit={handleSubmit(onFormSubmit)}
          noValidate
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-5)',
          }}
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: 'var(--space-4)',
            }}
          >
            <FormField
              id="pj-change-type"
              label="Jenis Pemindahan"
              error={errors.change_type?.message}
            >
              <select
                id="pj-change-type"
                className="pj-select"
                {...register('change_type', {
                  onChange: () => {
                    setServerError(null);
                    setSlotError(null);
                  },
                })}
              >
                <option value="temporary">Pindah Sementara</option>
                <option value="permanent">Pindah Permanen</option>
              </select>
            </FormField>

            <AnimatePresence mode="wait">
              {changeType === 'temporary' ? (
                <motion.div
                  key="field-target-date"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16 }}
                >
                  <FormField
                    id="pj-form-target-date"
                    label="Tanggal Pindah"
                    error={errors.target_date?.message}
                  >
                    <Input
                      id="pj-form-target-date"
                      type="date"
                      hasError={Boolean(errors.target_date)}
                      {...register('target_date')}
                    />
                  </FormField>
                </motion.div>
              ) : (
                <motion.div
                  key="field-target-day"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16 }}
                >
                  <FormField
                    id="pj-form-target-day"
                    label="Hari Tujuan"
                    error={errors.target_day_of_week?.message}
                  >
                    <select
                      id="pj-form-target-day"
                      className="pj-select"
                      value={targetDayOfWeek}
                      onChange={(e) =>
                        setValue('target_day_of_week', Number(e.target.value), {
                          shouldValidate: true,
                        })
                      }
                    >
                      {DAY_OPTIONS.map((d) => (
                        <option key={d.value} value={d.value}>
                          {d.label}
                        </option>
                      ))}
                    </select>
                  </FormField>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 'var(--space-2)',
                flexWrap: 'wrap',
                gap: 'var(--space-2)',
              }}
            >
              <span className="ds-field__label">Mode Input Waktu</span>
              <div
                className="pj-type-toggle"
                role="group"
                aria-label="Pilih mode input waktu"
              >
                <button
                  type="button"
                  className={clsx(
                    'pj-type-toggle__btn',
                    timeInputMode === 'slot' && 'pj-type-toggle__btn--active',
                  )}
                  onClick={() => handleModeSwitch('slot')}
                >
                  {timeInputMode === 'slot' && (
                    <motion.span
                      layoutId="pj-time-mode-pill"
                      className="pj-type-toggle__pill"
                      transition={{
                        type: 'spring',
                        stiffness: 420,
                        damping: 32,
                      }}
                    />
                  )}
                  Pilih Blok Baku
                </button>
                <button
                  type="button"
                  className={clsx(
                    'pj-type-toggle__btn',
                    timeInputMode === 'manual' && 'pj-type-toggle__btn--active',
                  )}
                  onClick={() => handleModeSwitch('manual')}
                >
                  {timeInputMode === 'manual' && (
                    <motion.span
                      layoutId="pj-time-mode-pill"
                      className="pj-type-toggle__pill"
                      transition={{
                        type: 'spring',
                        stiffness: 420,
                        damping: 32,
                      }}
                    />
                  )}
                  Isi Jam Manual
                </button>
              </div>
            </div>

            <AnimatePresence mode="wait">
              {timeInputMode === 'slot' ? (
                <motion.div
                  key="mode-slot"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18 }}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 'var(--space-2)',
                  }}
                >
                  <div className="pj-slot-picker-grid">
                    {selectableSlots.map((slot) => {
                      const isOccupied =
                        !initialMergeBlock &&
                        findBlockConflicts(
                          slot.start_time,
                          slot.end_time,
                          blocks,
                        ).length > 0;
                      const isSelected = selectedSlotIds.includes(slot.id);
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          disabled={isOccupied}
                          aria-pressed={isSelected}
                          className={clsx(
                            'pj-slot-chip',
                            isSelected && 'pj-slot-chip--selected',
                            isOccupied && 'pj-slot-chip--disabled',
                          )}
                          onClick={() => handleToggleSlot(slot.slot_order)}
                        >
                          {slot.start_time}–{slot.end_time}
                          {slot.is_break ? ' (Istirahat)' : ''}
                        </button>
                      );
                    })}
                  </div>
                  {(slotError || errors.time_slot_ids?.message) && (
                    <span className="ds-field__error" role="alert">
                      {slotError ?? errors.time_slot_ids?.message}
                    </span>
                  )}
                  <span
                    style={{
                      fontSize: '0.8125rem',
                      color: 'var(--color-ink-secondary)',
                    }}
                  >
                    Rentang jam terpilih:{' '}
                    <strong className="pj-mono">
                      {startTimeValue} – {endTimeValue}
                    </strong>
                  </span>
                </motion.div>
              ) : (
                <motion.div
                  key="mode-manual"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18 }}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                    gap: 'var(--space-3)',
                  }}
                >
                  <FormField
                    id="pj-manual-start"
                    label="Jam Mulai"
                    error={errors.target_start_time?.message}
                  >
                    <Input
                      id="pj-manual-start"
                      type="time"
                      min="07:00"
                      max="18:00"
                      hasError={Boolean(errors.target_start_time)}
                      {...register('target_start_time')}
                    />
                  </FormField>

                  <FormField
                    id="pj-manual-end"
                    label="Jam Selesai"
                    error={errors.target_end_time?.message}
                  >
                    <Input
                      id="pj-manual-end"
                      type="time"
                      min="07:00"
                      max="18:00"
                      hasError={Boolean(errors.target_end_time)}
                      {...register('target_end_time')}
                    />
                  </FormField>
                </motion.div>
              )}
            </AnimatePresence>

            {breakOverlap.overlaps && (
              <Alert tone="warning" style={{ marginTop: 'var(--space-3)' }}>
                Waktu yang dipilih melewati jam istirahat (
                <strong className="pj-mono">{breakOverlap.breakLabel}</strong>).
                Anda tetap dapat melanjutkan setelah konfirmasi.
              </Alert>
            )}
          </div>

          <AnimatePresence initial={false}>
            {changeType === 'temporary' && (
              <motion.div
                key="reason-field"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2 }}
                style={{ overflow: 'hidden' }}
              >
                <FormField
                  id="pj-change-reason"
                  label="Alasan Pengajuan Perubahan"
                  error={errors.reason?.message}
                >
                  <textarea
                    id="pj-change-reason"
                    className={clsx(
                      'pj-textarea',
                      errors.reason && 'pj-textarea--error',
                    )}
                    placeholder="Contoh: Penyesuaian jadwal UAS / ruangan laboratorium membutuhkan kapasitas lebih besar."
                    {...register('reason')}
                  />
                </FormField>
              </motion.div>
            )}
          </AnimatePresence>

          <FormField
            id="pj-change-notes"
            label="Catatan Tambahan (Opsional)"
            error={errors.notes?.message}
          >
            <Input
              id="pj-change-notes"
              placeholder="Informasi tambahan untuk admin atau PJ kelas terkait"
              hasError={Boolean(errors.notes)}
              {...register('notes')}
            />
          </FormField>

          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: 'var(--space-2)',
              paddingTop: 'var(--space-2)',
            }}
          >
            <Button variant="outline" size="md" onClick={() => onBackToStep(3)}>
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={isSubmitting || isSubmittingMerge}
            >
              {(isSubmitting || isSubmittingMerge) && (
                <Loader2 size={16} className="pj-spin" aria-hidden="true" />
              )}
              <span>
                {initialMergeBlock ? 'Ajukan Gabung Kelas' : 'Kirim Pengajuan'}
              </span>
            </Button>
          </div>
        </form>
      </Card>

      <Dialog.Root
        open={Boolean(pendingBreakSubmit)}
        onOpenChange={(open) => {
          if (!open) setPendingBreakSubmit(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="pj-dialog-overlay" />
          <Dialog.Content
            className="pj-dialog-content"
            style={{ width: 'min(460px, calc(100vw - var(--space-6)))' }}
          >
            <div className="pj-dialog-header">
              <div>
                <Dialog.Title
                  style={{
                    margin: 0,
                    fontSize: '1.125rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 'var(--space-2)',
                  }}
                >
                  <AlertTriangle
                    size={18}
                    style={{ color: 'var(--color-warning)' }}
                    aria-hidden="true"
                  />
                  <span>Konfirmasi Penggunaan Jam Istirahat</span>
                </Dialog.Title>
              </div>
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="pj-dialog-close"
                  aria-label="Tutup dialog"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </Dialog.Close>
            </div>

            <Alert tone="warning" style={{ marginBottom: 'var(--space-4)' }}>
              Rentang waktu yang Anda pilih melewati jam istirahat (
              <strong className="pj-mono">{breakOverlap.breakLabel}</strong>).
              Apakah Anda yakin ingin tetap memakai ruangan pada jam istirahat?
            </Alert>

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: 'var(--space-2)',
              }}
            >
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPendingBreakSubmit(null)}
              >
                Batal
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => {
                  const values = pendingBreakSubmit;
                  setPendingBreakSubmit(null);
                  if (values) {
                    void executeSubmit(values);
                  }
                }}
              >
                Ya, Tetap Ajukan
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
