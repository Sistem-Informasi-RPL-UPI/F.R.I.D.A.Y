import { EmptyState, ErrorState } from '@/shared/components';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowRightLeft,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  GraduationCap,
  Loader2,
  Lock,
  MapPin,
  User,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { type FieldErrors, useForm, useWatch } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { ApiError, shouldUseBackendApi } from '../../../shared/api/client';
import {
  BOOKABLE_BUILDINGS,
  buildAcademicBlocksForRoom,
  findEffectiveBlockConflicts,
  getBreakTimeOverlap,
  getTodayIsoDate,
  timeToMinutes,
  type BookableBuildingId,
  type BookableRoom,
  type RoomContactProof,
} from '../../../shared/campus-map';
import { useJadwalCourses } from '../../../shared/jadwal';
import {
  Alert,
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  Button,
  Card,
  DatePicker,
  FormField,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  TimePicker,
} from '../../../shared/ui';
import { useCurrentUser } from '../../auth';
import {
  buildDemoRoomAvailability,
  DEMO_PJ_USER,
  fetchMyScheduleChanges,
  fetchMySchedules,
  fetchRoomAvailability,
  PJ_QUERY_KEYS,
  submitScheduleChange,
  type MyEffectiveScheduleItem,
  type RoomAvailabilityResponse,
  type SubmitScheduleChangePayload,
} from '../api/pjApi';
import { PjRoomBreadcrumb } from '../components/PjRoomBreadcrumb';
import {
  createScheduleChangeFormSchema,
  type ScheduleChangeFormValues,
} from '../schemas/scheduleChangeSchema';
import {
  DAY_OPTIONS,
  deriveTimeRangeFromSlots,
  formatIsoDateToDayOfWeek,
  getIsoWeekKey,
  getNextWorkingIsoDate,
  isUpcomingTemporaryChange,
} from '../utils/scheduleSlotHelpers';

import {
  MINUTES_PER_SKS,
  addMinutesToHhmm,
  computeManualEndTime,
  pickConsecutiveFreeOrders,
  findFirstConsecutiveFreeWindow,
} from './scheduleFormTime';

export interface PjScheduleChangeFormRouteState {
  scheduleEntryId?: number;
  buildingId: BookableBuildingId;
  floor: number;
  room: BookableRoom;
  targetDate: string;
  initialSlotId?: number | null;
  contactProof?: RoomContactProof | null;
}

const CHANGE_TYPE_LABELS: Record<string, string> = {
  temporary: 'Pindah Sementara',
  permanent: 'Pindah Permanen',
};

const DAY_LABEL_MAP: Record<string, string> = Object.fromEntries(
  DAY_OPTIONS.map((day) => [String(day.value), day.label]),
);

function isAutoScheduledRoomId(roomId: number): boolean {
  return (roomId >= 1 && roomId <= 37) || roomId === 42 || roomId === 43;
}

function requiresRoomConfirmationBeforeMove(room: BookableRoom): boolean {
  if (room.requiresContactPopup) {
    return false;
  }
  if (room.isSchedulable !== undefined) {
    return !room.isSchedulable;
  }
  if (room.jadwalRoomId !== undefined) {
    return !isAutoScheduledRoomId(room.jadwalRoomId);
  }
  return false;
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
        {schedulesQuery.isError ? (
          <ErrorState
            title="Jadwal kelas gagal dimuat"
            onRetry={() => void schedulesQuery.refetch()}
            isRetrying={schedulesQuery.isFetching}
          />
        ) : (
          <EmptyState
            title="Jadwal kelas tidak ditemukan"
            description="Pilih kembali jadwal asal atau hubungi admin untuk penugasan kelas PJ."
          />
        )}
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
          queryClient.invalidateQueries({
            queryKey: ['pj', 'room-availability'],
          }),
          queryClient.invalidateQueries({
            queryKey: ['mapping-board'],
          }),
          queryClient.invalidateQueries({
            queryKey: ['shared', 'jadwal', 'scheduled-courses'],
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
  const { room, initialSlotId = null } = routeState;
  const { scheduledCourses } = useJadwalCourses();
  const initialDate = routeState.targetDate || getNextWorkingIsoDate();
  const initialDayRaw = formatIsoDateToDayOfWeek(initialDate);
  const initialDay =
    initialDayRaw >= 1 && initialDayRaw <= 6 ? initialDayRaw : 1;

  const building = useMemo(
    () => BOOKABLE_BUILDINGS.find((b) => b.id === room.buildingId) ?? null,
    [room.buildingId],
  );

  const requiredSks = Math.max(
    1,
    scheduleItem.effective_slot.duration_slots ??
      scheduleItem.original_slot.duration_slots ??
      scheduleItem.course?.sks ??
      1,
  );
  const requiredMinutes = requiredSks * MINUTES_PER_SKS;
  const formSchema = useMemo(
    () => createScheduleChangeFormSchema(requiredSks, MINUTES_PER_SKS),
    [requiredSks],
  );

  const [slotError, setSlotError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pendingBreakSubmit, setPendingBreakSubmit] =
    useState<ScheduleChangeFormValues | null>(null);
  const [pendingReplaceSubmit, setPendingReplaceSubmit] =
    useState<ScheduleChangeFormValues | null>(null);
  const [showRoomConfirmNotice, setShowRoomConfirmNotice] = useState(false);
  const [nowMs] = useState(() => Date.now());

  const {
    control,
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ScheduleChangeFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      change_type: 'temporary',
      target_date: initialDate,
      target_day_of_week: initialDay,
      time_input_mode: 'slot',
      time_slot_ids: initialSlotId ? [initialSlotId] : [],
      target_start_time: '07:00',
      target_end_time: addMinutesToHhmm('07:00', requiredMinutes),
      reason: '',
      notes: '',
      skip_break: false,
    },
  });

  const changeType = useWatch({ control, name: 'change_type' });
  const targetDate = useWatch({ control, name: 'target_date' }) ?? initialDate;
  const targetDayOfWeek =
    useWatch({ control, name: 'target_day_of_week' }) ?? initialDay;
  const timeInputMode = useWatch({ control, name: 'time_input_mode' });
  const startTimeValue = useWatch({ control, name: 'target_start_time' });
  const endTimeValue = useWatch({ control, name: 'target_end_time' });
  const skipBreak = Boolean(useWatch({ control, name: 'skip_break' }));

  const myScheduleChangesQuery = useQuery({
    queryKey: PJ_QUERY_KEYS.scheduleChanges,
    queryFn: () => fetchMyScheduleChanges(),
    retry: false,
  });

  const { blockingPermanentChange, sameWeekTempChange } = useMemo(() => {
    const list = myScheduleChangesQuery.data ?? [];
    const targetWeekKey =
      changeType === 'temporary' ? getIsoWeekKey(targetDate) : '';

    let permanentMatch = null;
    let tempMatch = null;

    for (const item of list) {
      if (item.schedule_entry_id !== scheduleItem.schedule_entry_id) {
        continue;
      }
      const isUnexpiredPending =
        item.status === 'pending' &&
        (!item.expires_at || new Date(item.expires_at).getTime() > nowMs);

      if (
        changeType === 'permanent' &&
        item.change_type === 'permanent' &&
        isUnexpiredPending &&
        !permanentMatch
      ) {
        permanentMatch = item;
      }

      if (
        changeType === 'temporary' &&
        targetWeekKey &&
        item.change_type === 'temporary' &&
        item.target_date &&
        getIsoWeekKey(item.target_date) === targetWeekKey &&
        (item.status === 'approved' || isUnexpiredPending) &&
        isUpcomingTemporaryChange(item, nowMs)
      ) {
        if (!tempMatch || item.status === 'approved') {
          tempMatch = item;
        }
      }
    }

    return {
      blockingPermanentChange: permanentMatch,
      sameWeekTempChange: tempMatch,
    };
  }, [
    myScheduleChangesQuery.data,
    scheduleItem.schedule_entry_id,
    changeType,
    targetDate,
    nowMs,
  ]);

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
    null,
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

    if (initialSlotId) {
      const startOrder = initialSlotId % 100 || initialSlotId;
      const snapped = pickConsecutiveFreeOrders(
        selectableSlots,
        blocks,
        startOrder,
        requiredSks,
        !skipBreak,
      );
      if (snapped.length > 0) {
        return selectableSlots
          .filter((slot) => snapped.includes(slot.slot_order))
          .map((slot) => slot.id);
      }
    }

    const firstWindow = findFirstConsecutiveFreeWindow(
      selectableSlots,
      blocks,
      requiredSks,
    );
    return selectableSlots
      .filter((slot) => firstWindow.includes(slot.slot_order))
      .map((slot) => slot.id);
  }, [
    selectableSlots,
    selectedSlotOrders,
    initialSlotId,
    blocks,
    requiredSks,
    skipBreak,
  ]);

  const selectedNonBreakCount = useMemo(
    () =>
      selectableSlots.filter(
        (slot) => selectedSlotIds.includes(slot.id) && !slot.is_break,
      ).length,
    [selectableSlots, selectedSlotIds],
  );

  const selectedSlotSksCount = skipBreak
    ? selectedNonBreakCount
    : selectedSlotIds.length;

  const manualDurationMinutes = useMemo(() => {
    if (
      !/^\d{2}:\d{2}$/.test(startTimeValue) ||
      !/^\d{2}:\d{2}$/.test(endTimeValue)
    ) {
      return 0;
    }
    return Math.max(
      0,
      timeToMinutes(endTimeValue) - timeToMinutes(startTimeValue),
    );
  }, [startTimeValue, endTimeValue]);

  const breakOverlap = useMemo(
    () =>
      getBreakTimeOverlap(
        startTimeValue,
        endTimeValue,
        availabilityQuery.data?.time_slots ?? [],
      ),
    [startTimeValue, endTimeValue, availabilityQuery.data?.time_slots],
  );

  const effectiveManualMinutes = useMemo(() => {
    if (skipBreak && breakOverlap.overlaps) {
      return Math.max(0, manualDurationMinutes - breakOverlap.overlapMinutes);
    }
    return manualDurationMinutes;
  }, [
    skipBreak,
    breakOverlap.overlaps,
    breakOverlap.overlapMinutes,
    manualDurationMinutes,
  ]);

  const isDurationMatched =
    timeInputMode === 'slot'
      ? selectedSlotSksCount === requiredSks
      : effectiveManualMinutes === requiredMinutes;

  const classStudentCount = scheduleItem.student_class?.student_count ?? 0;
  const isCapacityExceeded =
    room.capacity > 0 && classStudentCount > room.capacity;

  useEffect(() => {
    if (selectableSlots.length === 0) return;
    setValue('time_slot_ids', selectedSlotIds, { shouldValidate: false });
    if (timeInputMode === 'slot' && selectedSlotIds.length > 0) {
      const derived = deriveTimeRangeFromSlots(
        selectedSlotIds,
        selectableSlots,
        { allowBreak: true, allowBreakGap: true },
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

  function handleModeSwitch(mode: 'slot' | 'manual') {
    setValue('time_input_mode', mode, { shouldValidate: true });
    setSlotError(null);
    setServerError(null);
    if (mode === 'slot' && selectedSlotIds.length > 0) {
      const derived = deriveTimeRangeFromSlots(
        selectedSlotIds,
        selectableSlots,
        { allowBreak: true, allowBreakGap: true },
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

    const isAdjacentSkippingBreak = (
      order: number,
      current: number[],
    ): boolean => {
      if (current.length === 0) return false;
      const minOrder = Math.min(...current);
      const maxOrder = Math.max(...current);
      if (order === minOrder - 1 || order === maxOrder + 1) return true;
      const startGap = order < minOrder ? order + 1 : maxOrder + 1;
      const endGap = order < minOrder ? minOrder - 1 : order - 1;
      if (startGap > endGap) return false;
      const gapSlots = selectableSlots.filter(
        (s) => s.slot_order >= startGap && s.slot_order <= endGap,
      );
      return (
        gapSlots.length === endGap - startGap + 1 &&
        gapSlots.length > 0 &&
        gapSlots.every((s) => s.is_break)
      );
    };

    const clickedSlot = selectableSlots.find((s) => s.slot_order === slotOrder);
    let nextSkipBreak = skipBreak;
    if (clickedSlot?.is_break && !baseOrders.includes(slotOrder) && skipBreak) {
      nextSkipBreak = false;
      setValue('skip_break', false, { shouldValidate: false });
    }

    let nextOrders: number[];
    if (baseOrders.includes(slotOrder)) {
      nextOrders = baseOrders.filter((order) => order !== slotOrder);
    } else {
      const currentNonBreakCount = selectableSlots.filter(
        (s) => baseOrders.includes(s.slot_order) && !s.is_break,
      ).length;
      const currentSksCount = nextSkipBreak
        ? currentNonBreakCount
        : baseOrders.length;

      if (
        currentSksCount >= requiredSks ||
        !isAdjacentSkippingBreak(slotOrder, baseOrders)
      ) {
        const snapped = pickConsecutiveFreeOrders(
          selectableSlots,
          blocks,
          slotOrder,
          requiredSks,
          !nextSkipBreak,
        );
        nextOrders = snapped.length > 0 ? snapped : [slotOrder];
      } else {
        nextOrders = [...baseOrders, slotOrder];
      }
    }

    setSelectedSlotOrders(nextOrders);
    const nextSlots = selectableSlots.filter((s) =>
      nextOrders.includes(s.slot_order),
    );
    const nextIds = nextSlots.map((s) => s.id);
    setValue('time_slot_ids', nextIds, { shouldValidate: true });
    setServerError(null);

    if (nextIds.length === 0) {
      setSlotError(
        `Pilih tepat ${requiredSks} blok waktu (${requiredSks} SKS = ${requiredMinutes} menit).`,
      );
      return;
    }

    const derived = deriveTimeRangeFromSlots(nextIds, selectableSlots, {
      allowBreak: true,
      allowBreakGap: true,
    });
    if (!derived.valid) {
      setSlotError(derived.error);
      return;
    }

    const nonBreakCount = nextSlots.filter((s) => !s.is_break).length;
    const effectiveSlotCount = nextSkipBreak ? nonBreakCount : nextSlots.length;
    if (effectiveSlotCount !== requiredSks) {
      setSlotError(
        `Pilih tepat ${requiredSks} blok waktu (${requiredSks} SKS = ${requiredMinutes} menit). Saat ini terpilih ${effectiveSlotCount} blok (${effectiveSlotCount * MINUTES_PER_SKS} menit).`,
      );
      setValue('target_start_time', derived.startTime, {
        shouldValidate: false,
      });
      setValue('target_end_time', derived.endTime, { shouldValidate: false });
      return;
    }

    setSlotError(null);
    setValue('target_start_time', derived.startTime, { shouldValidate: true });
    setValue('target_end_time', derived.endTime, { shouldValidate: true });
  }

  function handleSelectSkipBreak(shouldSkip: boolean) {
    setValue('skip_break', shouldSkip, { shouldValidate: false });
    if (timeInputMode === 'manual') {
      if (
        /^\d{2}:\d{2}$/.test(startTimeValue) &&
        startTimeValue >= '07:00' &&
        startTimeValue <= '18:00'
      ) {
        setValue(
          'target_end_time',
          computeManualEndTime(
            startTimeValue,
            requiredMinutes,
            shouldSkip,
            selectableSlots,
          ),
          { shouldValidate: true },
        );
      }
    } else {
      const currentOrders =
        selectedSlotOrders ??
        selectableSlots
          .filter((s) => selectedSlotIds.includes(s.id))
          .map((s) => s.slot_order);
      const firstOrder =
        currentOrders.length > 0 ? Math.min(...currentOrders) : null;
      if (firstOrder !== null) {
        const resnapped = pickConsecutiveFreeOrders(
          selectableSlots,
          blocks,
          firstOrder,
          requiredSks,
          !shouldSkip,
        );
        const nextOrders = resnapped.length > 0 ? resnapped : currentOrders;
        const nextSlots = selectableSlots.filter((s) =>
          nextOrders.includes(s.slot_order),
        );
        const nextIds = nextSlots.map((s) => s.id);
        setSelectedSlotOrders(nextOrders);
        setValue('time_slot_ids', nextIds, { shouldValidate: true });
        const derived = deriveTimeRangeFromSlots(nextIds, selectableSlots, {
          allowBreak: true,
          allowBreakGap: true,
        });
        if (derived.valid) {
          setValue('target_start_time', derived.startTime, {
            shouldValidate: true,
          });
          setValue('target_end_time', derived.endTime, {
            shouldValidate: true,
          });
          const count = shouldSkip
            ? nextSlots.filter((s) => !s.is_break).length
            : nextSlots.length;
          if (count === requiredSks) {
            setSlotError(null);
          } else {
            setSlotError(
              `Pilih tepat ${requiredSks} blok waktu (${requiredSks} SKS = ${requiredMinutes} menit). Saat ini terpilih ${count} blok (${count * MINUTES_PER_SKS} menit).`,
            );
          }
        }
      }
    }
  }

  function buildPayload(
    values: ScheduleChangeFormValues,
    replaceExistingTemporary = false,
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
      reason: values.reason?.trim() ?? '',
      notes: values.notes?.trim() ? values.notes.trim() : null,
      confirmation_proof: routeState?.contactProof?.file ?? null,
      confirmation_proof_note: routeState?.contactProof?.note
        ? routeState.contactProof.note
        : null,
      skip_break: Boolean(values.skip_break),
      ...(replaceExistingTemporary ? { replace_existing_temporary: true } : {}),
    };
  }

  async function executeSubmit(
    values: ScheduleChangeFormValues,
    replaceExistingTemporary = false,
  ) {
    const payload = buildPayload(values, replaceExistingTemporary);

    try {
      await submitScheduleChange(payload);
      toast.success(
        replaceExistingTemporary
          ? 'Jadwal sementara sebelumnya dibatalkan dan pengajuan pindah sementara baru berhasil dikirim untuk menunggu ACC admin.'
          : 'Pengajuan perubahan jadwal berhasil dikirim dan menunggu ACC admin.',
      );
      await onSuccess(
        room,
        values.change_type === 'temporary' ? 'date' : 'day_of_week',
        values.change_type === 'temporary'
          ? (values.target_date ?? targetDate)
          : (values.target_day_of_week ?? targetDayOfWeek),
      );
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
        toast.error(err.message);
        return;
      }
      setServerError('Gagal mengirim perubahan jadwal ke server.');
      toast.error('Gagal mengirim perubahan jadwal ke server.');
    }
  }

  async function onFormSubmit(values: ScheduleChangeFormValues) {
    setServerError(null);
    if (requiresRoomConfirmationBeforeMove(room)) {
      setShowRoomConfirmNotice(true);
      return;
    }
    if (isCapacityExceeded) {
      const msg = `Kapasitas ruangan (${room.capacity} kursi) lebih kecil dari jumlah mahasiswa kelas (${classStudentCount} mhs).`;
      setServerError(msg);
      toast.error(msg);
      return;
    }
    if (blockingPermanentChange) {
      const msg =
        'Masih ada pengajuan pindah permanen yang menunggu ACC admin untuk jadwal ini. Batalkan pengajuan sebelumnya terlebih dahulu.';
      setServerError(msg);
      toast.error(msg);
      return;
    }
    if (values.time_input_mode === 'slot') {
      const derived = deriveTimeRangeFromSlots(
        selectedSlotIds,
        selectableSlots,
        { allowBreak: true, allowBreakGap: true },
      );
      if (!derived.valid) {
        setSlotError(derived.error);
        return;
      }
      if (selectedSlotSksCount !== requiredSks) {
        setSlotError(
          `Pilih tepat ${requiredSks} blok waktu (${requiredSks} SKS = ${requiredMinutes} menit). Saat ini terpilih ${selectedSlotSksCount} blok (${selectedSlotSksCount * MINUTES_PER_SKS} menit).`,
        );
        return;
      }
    }

    const submitRange =
      values.time_input_mode === 'slot'
        ? deriveTimeRangeFromSlots(selectedSlotIds, selectableSlots, {
            allowBreak: true,
            allowBreakGap: true,
          })
        : {
            valid: true as const,
            startTime: values.target_start_time,
            endTime: values.target_end_time,
          };

    if (submitRange.valid && !values.skip_break) {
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

    if (values.change_type === 'temporary' && sameWeekTempChange) {
      setPendingReplaceSubmit(values);
      return;
    }

    await executeSubmit(values, false);
  }

  function onFormInvalid(formErrors: FieldErrors<ScheduleChangeFormValues>) {
    const firstMsg =
      formErrors.target_date?.message ??
      formErrors.target_day_of_week?.message ??
      formErrors.time_slot_ids?.message ??
      formErrors.target_start_time?.message ??
      formErrors.target_end_time?.message ??
      formErrors.reason?.message ??
      formErrors.notes?.message ??
      'Periksa kembali isian formulir perubahan jadwal.';
    toast.error(firstMsg);
  }

  return (
    <div className="pj-page">
      <div className="pj-stepper-row">
        <PjRoomBreadcrumb
          activeStep={4}
          canGoStep2={true}
          canGoStep3={true}
          onNavigateStep={onBackToStep}
        />

        <div className="pj-form-context-bar">
          <div className="pj-form-context-bar__left">
            <span className="pj-form-context-bar__icon" aria-hidden="true">
              <ArrowRightLeft size={16} />
            </span>
            <div className="pj-form-context-bar__text">
              <span className="pj-form-context-bar__title">
                Formulir Perubahan Jadwal
              </span>
              <span className="pj-form-context-bar__sub">
                {room.name} (
                <span className="pj-mono">{room.shortCode ?? room.code}</span>)
                • Kapasitas {room.capacity} kursi
              </span>
            </div>
          </div>
          <div className="pj-page-header__badges">
            <Badge tone={changeType === 'permanent' ? 'primary' : 'secondary'}>
              {changeType === 'temporary'
                ? 'Pindah Sementara'
                : 'Pindah Permanen'}
            </Badge>
            <Badge tone="secondary">
              <span className="pj-mono">{room.shortCode ?? room.code}</span>
            </Badge>
          </div>
        </div>
      </div>

      {/* Data Terkunci / Otomatis */}
      <section className="pj-locked-box" aria-label="Data jadwal terkunci">
        <div className="pj-locked-box__head">
          <span className="pj-locked-box__heading">
            <Lock size={13} aria-hidden="true" />
            <span>Ringkasan Jadwal Terkunci</span>
          </span>
          <span className="pj-locked-box__sks pj-mono">
            {requiredSks} SKS ({requiredMinutes} mnt)
          </span>
        </div>

        <div className="pj-locked-box__grid">
          <div className="pj-locked-cell">
            <span className="pj-locked-cell__label">
              <User size={12} aria-hidden="true" />
              <span>PJ Mata Kuliah</span>
            </span>
            <span className="pj-locked-cell__value">{user.name}</span>
            <span className="pj-locked-cell__sub pj-mono">
              {user.nim_nip ?? '-'} • {user.study_program?.code ?? '-'}
            </span>
          </div>

          <div className="pj-locked-cell">
            <span className="pj-locked-cell__label">
              <BookOpen size={12} aria-hidden="true" />
              <span>Mata Kuliah &amp; Kelas</span>
            </span>
            <span className="pj-locked-cell__value">
              <span className="pj-mono">{scheduleItem.course?.code}</span> —{' '}
              {scheduleItem.course?.name}
            </span>
            <span className="pj-locked-cell__sub">
              Kelas {scheduleItem.student_class?.name} (
              {scheduleItem.student_class?.student_count ?? 0} mhs)
            </span>
          </div>

          <div className="pj-locked-cell">
            <span className="pj-locked-cell__label">
              <GraduationCap size={12} aria-hidden="true" />
              <span>Dosen &amp; NIP</span>
            </span>
            <span className="pj-locked-cell__value">
              {scheduleItem.lecturer?.name ?? '-'}
            </span>
            <span className="pj-locked-cell__sub pj-mono">
              NIP: {scheduleItem.lecturer?.nip ?? '-'}
            </span>
          </div>

          <div className="pj-locked-cell">
            <span className="pj-locked-cell__label">
              <MapPin size={12} aria-hidden="true" />
              <span>Slot Asal &amp; Tujuan</span>
            </span>
            <div className="pj-locked-slot-pills">
              <span className="pj-locked-slot-pill">
                Asal:{' '}
                {scheduleItem.effective_slot.room?.short_code ??
                  scheduleItem.effective_slot.room?.code}
                , {scheduleItem.effective_slot.day_name}{' '}
                <span className="pj-mono">
                  {scheduleItem.effective_slot.start_time}–
                  {scheduleItem.effective_slot.end_time}
                </span>
              </span>
              <span className="pj-locked-slot-pill pj-locked-slot-pill--target">
                Tujuan: {room.shortCode ?? room.code} ({room.capacity} kursi) •{' '}
                {changeType === 'temporary' ? targetDate : `Setiap ${dayLabel}`}
              </span>
            </div>
          </div>
        </div>
      </section>

      {isCapacityExceeded && (
        <Alert tone="danger" role="alert">
          Kapasitas ruangan tujuan (<strong>{room.capacity} kursi</strong>)
          lebih kecil dari jumlah mahasiswa kelas (
          <strong>{classStudentCount} mhs</strong>). Silakan kembali dan pilih
          ruangan dengan kapasitas yang mencukupi.
        </Alert>
      )}

      {(blockingPermanentChange || sameWeekTempChange) && (
        <Alert tone="warning" role="alert">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 'var(--space-3)',
              flexWrap: 'wrap',
            }}
          >
            <span>
              {sameWeekTempChange ? (
                <>
                  Anda sudah memiliki pengajuan{' '}
                  <strong>pindah sementara</strong> (
                  {sameWeekTempChange.status === 'pending'
                    ? 'Menunggu ACC Admin'
                    : 'Sudah Disetujui Admin'}
                  ) dalam minggu yang sama pada tanggal{' '}
                  <strong className="pj-mono">
                    {sameWeekTempChange.target_date}
                  </strong>{' '}
                  (
                  {sameWeekTempChange.target_room?.short_code ??
                    sameWeekTempChange.target_room?.code ??
                    'Ruangan'}{' '}
                  • {sameWeekTempChange.target_start_time}–
                  {sameWeekTempChange.target_end_time} WIB). Anda dapat
                  membatalkannya lewat <strong>Riwayat Perubahan Jadwal</strong>{' '}
                  atau langsung kirim pengajuan ini untuk menggantinya lewat
                  konfirmasi.
                </>
              ) : (
                <>
                  Masih ada pengajuan <strong>pindah permanen</strong> yang
                  menunggu ACC admin untuk mata kuliah ini. Batalkan pengajuan
                  sebelumnya terlebih dahulu di{' '}
                  <strong>Riwayat Perubahan Jadwal</strong> jika ingin mengubah.
                </>
              )}
            </span>
            <Link to="/pj/riwayat">
              <Button variant="outline" size="sm">
                Lihat &amp; Batalkan di Riwayat
              </Button>
            </Link>
          </div>
        </Alert>
      )}

      {serverError && <Alert tone="danger">{serverError}</Alert>}

      <Card>
        <form
          onSubmit={handleSubmit(onFormSubmit, onFormInvalid)}
          noValidate
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-6)',
          }}
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: 'var(--space-4)',
              alignItems: 'start',
            }}
          >
            <FormField
              id="pj-change-type"
              label="Jenis Pemindahan"
              error={errors.change_type?.message}
            >
              <Select
                items={CHANGE_TYPE_LABELS}
                value={changeType}
                onValueChange={(nextVal) => {
                  if (nextVal !== 'temporary' && nextVal !== 'permanent')
                    return;
                  setValue('change_type', nextVal, { shouldValidate: true });
                  setServerError(null);
                  setSlotError(null);
                }}
              >
                <SelectTrigger
                  id="pj-change-type"
                  aria-label="Jenis Pemindahan"
                  className="pj-select-trigger pj-form-control"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="temporary">Pindah Sementara</SelectItem>
                  <SelectItem value="permanent">Pindah Permanen</SelectItem>
                </SelectContent>
              </Select>
            </FormField>

            <AnimatePresence mode="wait" initial={false}>
              {changeType === 'temporary' ? (
                <motion.div
                  key="field-target-date"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                >
                  <FormField
                    id="pj-form-target-date"
                    label="Tanggal Pindah"
                    error={errors.target_date?.message}
                  >
                    <DatePicker
                      id="pj-form-target-date"
                      value={targetDate}
                      minDate={getTodayIsoDate()}
                      disabledDaysOfWeek={[0]}
                      hasError={Boolean(errors.target_date)}
                      className="pj-form-control"
                      onChange={(nextDate) =>
                        setValue('target_date', nextDate, {
                          shouldValidate: true,
                        })
                      }
                    />
                  </FormField>
                </motion.div>
              ) : (
                <motion.div
                  key="field-target-day"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                >
                  <FormField
                    id="pj-form-target-day"
                    label="Hari Tujuan"
                    error={errors.target_day_of_week?.message}
                  >
                    <Select
                      items={DAY_LABEL_MAP}
                      value={String(targetDayOfWeek)}
                      onValueChange={(nextVal) => {
                        if (!nextVal) return;
                        setValue('target_day_of_week', Number(nextVal), {
                          shouldValidate: true,
                        });
                      }}
                    >
                      <SelectTrigger
                        id="pj-form-target-day"
                        aria-label="Hari Tujuan"
                        className="pj-select-trigger pj-form-control"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {DAY_OPTIONS.map((d) => (
                          <SelectItem key={d.value} value={String(d.value)}>
                            {d.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormField>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="pj-time-mode-section">
            <div className="pj-time-mode-header">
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
                        stiffness: 380,
                        damping: 30,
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
                        stiffness: 380,
                        damping: 30,
                      }}
                    />
                  )}
                  Isi Jam Manual
                </button>
              </div>
            </div>

            <div className="pj-sks-banner">
              <div className="pj-sks-banner__info">
                <Clock size={15} aria-hidden="true" />
                <span>
                  Beban Mata Kuliah: <strong>{requiredSks} SKS</strong> (
                  <span className="pj-mono">{requiredMinutes} menit</span> · 1
                  SKS = {MINUTES_PER_SKS} menit)
                </span>
              </div>
              <Badge tone={isDurationMatched ? 'success' : 'accent'}>
                {isDurationMatched ? (
                  <>
                    <CheckCircle2 size={12} aria-hidden="true" />
                    <span>Sesuai {requiredSks} SKS</span>
                  </>
                ) : timeInputMode === 'slot' ? (
                  <span>
                    {selectedSlotSksCount}/{requiredSks} blok terpilih
                  </span>
                ) : (
                  <span>
                    {effectiveManualMinutes}/{requiredMinutes} menit
                  </span>
                )}
              </Badge>
            </div>

            {availabilityQuery.isError && (
              <ErrorState
                title="Jadwal ruangan gagal dimuat"
                onRetry={() => void availabilityQuery.refetch()}
                isRetrying={availabilityQuery.isFetching}
              />
            )}
            <motion.div
              layout
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="pj-time-mode-stage"
            >
              <AnimatePresence mode="wait" initial={false}>
                {timeInputMode === 'slot' ? (
                  <motion.div
                    key="mode-slot"
                    initial={{ opacity: 0, y: 8, scale: 0.99 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.99 }}
                    transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                    className="pj-time-mode-pane"
                  >
                    {selectableSlots.length === 0 &&
                      !availabilityQuery.isFetching &&
                      !availabilityQuery.isError && (
                        <EmptyState
                          title="Belum ada blok waktu yang dapat dipilih"
                          description="Pilih mode jam manual untuk mengisi rentang waktu."
                          className="py-4"
                        />
                      )}
                    <div className="pj-slot-picker-grid">
                      {selectableSlots.map((slot) => {
                        const isOccupied =
                          findEffectiveBlockConflicts(
                            slot.start_time,
                            slot.end_time,
                            blocks,
                            slot.is_break,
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
                              slot.is_break && 'pj-slot-chip--break',
                              isSelected && 'pj-slot-chip--selected',
                              isOccupied && 'pj-slot-chip--disabled',
                            )}
                            onClick={() => handleToggleSlot(slot.slot_order)}
                          >
                            <span className="pj-slot-chip__top">
                              <span className="pj-slot-chip__time">
                                {slot.start_time}–{slot.end_time}
                              </span>
                              <span
                                className="pj-slot-chip__indicator"
                                aria-hidden="true"
                              >
                                {isOccupied ? (
                                  <Lock size={12} />
                                ) : isSelected ? (
                                  <Check size={12} strokeWidth={2.5} />
                                ) : (
                                  <span className="pj-slot-chip__dot" />
                                )}
                              </span>
                            </span>
                            <span className="pj-slot-chip__meta">
                              {isOccupied
                                ? 'Terisi'
                                : slot.is_break
                                  ? skipBreak
                                    ? 'Istirahat'
                                    : 'Istirahat · 1 SKS'
                                  : `1 SKS · ${MINUTES_PER_SKS} mnt`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    {(slotError ||
                      errors.time_slot_ids?.message ||
                      errors.target_start_time?.message ||
                      errors.target_end_time?.message) && (
                      <span className="ds-field__error" role="alert">
                        {slotError ??
                          errors.time_slot_ids?.message ??
                          errors.target_start_time?.message ??
                          errors.target_end_time?.message}
                      </span>
                    )}
                    <div className="pj-slot-summary-bar">
                      <Clock size={14} aria-hidden="true" />
                      <span>
                        Rentang jam terpilih:{' '}
                        <strong className="pj-mono">
                          {startTimeValue} – {endTimeValue}
                        </strong>{' '}
                        ({selectedSlotSksCount} SKS /{' '}
                        {selectedSlotSksCount * MINUTES_PER_SKS} menit)
                      </span>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="mode-manual"
                    initial={{ opacity: 0, y: 8, scale: 0.99 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.99 }}
                    transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                    className="pj-time-mode-pane"
                  >
                    <div className="pj-manual-time-panel">
                      <div className="pj-manual-time-panel__grid">
                        <FormField
                          id="pj-manual-start"
                          label="Jam Mulai"
                          error={errors.target_start_time?.message}
                        >
                          <TimePicker
                            id="pj-manual-start"
                            ariaLabel="Jam Mulai"
                            value={startTimeValue || '07:00'}
                            minHour={7}
                            maxHour={18}
                            minTime="07:00"
                            maxTime="18:00"
                            minuteStep={1}
                            hasError={Boolean(errors.target_start_time)}
                            onChange={(nextStart) => {
                              setValue('target_start_time', nextStart, {
                                shouldValidate: true,
                              });
                              if (
                                /^\d{2}:\d{2}$/.test(nextStart) &&
                                nextStart >= '07:00' &&
                                nextStart <= '18:00'
                              ) {
                                setValue(
                                  'target_end_time',
                                  computeManualEndTime(
                                    nextStart,
                                    requiredMinutes,
                                    skipBreak,
                                    selectableSlots,
                                  ),
                                  { shouldValidate: true },
                                );
                              }
                            }}
                          />
                        </FormField>

                        <div
                          className="pj-manual-time-panel__arrow"
                          aria-hidden="true"
                        >
                          <ArrowRight size={16} />
                        </div>

                        <FormField
                          id="pj-manual-end"
                          label="Jam Selesai"
                          error={errors.target_end_time?.message}
                        >
                          <TimePicker
                            id="pj-manual-end"
                            ariaLabel="Jam Selesai"
                            value={endTimeValue || '07:50'}
                            minHour={7}
                            maxHour={18}
                            minTime="07:00"
                            maxTime="18:00"
                            minuteStep={1}
                            hasError={Boolean(errors.target_end_time)}
                            onChange={(nextEnd) => {
                              setValue('target_end_time', nextEnd, {
                                shouldValidate: true,
                              });
                            }}
                          />
                        </FormField>
                      </div>

                      <div className="pj-manual-time-panel__hint">
                        <Clock size={14} aria-hidden="true" />
                        <span>
                          Jam selesai otomatis dihitung{' '}
                          <strong className="pj-mono">
                            +{requiredMinutes} menit
                          </strong>{' '}
                          ({requiredSks} SKS) saat memilih jam mulai antara{' '}
                          <span className="pj-mono">07:00–18:00</span>.
                        </span>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>

            {breakOverlap.overlaps && (
              <div
                className="pj-break-choice-card"
                role="region"
                aria-label="Opsi jam istirahat"
              >
                <div className="pj-break-choice-card__head">
                  <AlertTriangle size={16} aria-hidden="true" />
                  <span>
                    Rentang waktu melewati jam istirahat (
                    <strong className="pj-mono">
                      {breakOverlap.breakLabel}
                    </strong>
                    ). Pilih perlakuan jam istirahat:
                  </span>
                </div>

                <div
                  className="pj-break-choice-grid"
                  role="radiogroup"
                  aria-label="Perlakuan jam istirahat"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={skipBreak}
                    className={clsx(
                      'pj-break-choice-btn',
                      skipBreak && 'pj-break-choice-btn--active',
                    )}
                    onClick={() => handleSelectSkipBreak(true)}
                  >
                    <span className="pj-break-choice-btn__top">
                      <span className="pj-break-choice-btn__title">
                        Lewati Jam Istirahat (Jeda {breakOverlap.breakLabel})
                      </span>
                      <span
                        className="pj-break-choice-btn__radio"
                        aria-hidden="true"
                      />
                    </span>
                    <span className="pj-break-choice-btn__desc">
                      Jam istirahat tidak dihitung SKS; waktu selesai otomatis
                      menyesuaikan jeda (+{breakOverlap.overlapMinutes} menit).
                    </span>
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={!skipBreak}
                    className={clsx(
                      'pj-break-choice-btn',
                      !skipBreak && 'pj-break-choice-btn--active',
                    )}
                    onClick={() => handleSelectSkipBreak(false)}
                  >
                    <span className="pj-break-choice-btn__top">
                      <span className="pj-break-choice-btn__title">
                        Tetap Pakai Jam Istirahat
                      </span>
                      <span
                        className="pj-break-choice-btn__radio"
                        aria-hidden="true"
                      />
                    </span>
                    <span className="pj-break-choice-btn__desc">
                      Kuliah berjalan terus pada {breakOverlap.breakLabel}{' '}
                      (dihitung 1 SKS; perlu konfirmasi sebelum pengajuan
                      dikirim).
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>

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
              disabled={isSubmitting || isCapacityExceeded}
            >
              {isSubmitting && (
                <Loader2 size={16} className="pj-spin" aria-hidden="true" />
              )}
              <span>Kirim Pengajuan</span>
            </Button>
          </div>
        </form>
      </Card>

      <AlertDialog
        open={Boolean(pendingBreakSubmit)}
        onOpenChange={(open) => {
          if (!open) setPendingBreakSubmit(null);
        }}
      >
        <AlertDialogContent className="pj-break-dialog">
          <AlertDialogHeader className="pj-break-dialog__header">
            <div className="pj-break-dialog__icon" aria-hidden="true">
              <AlertTriangle size={22} />
            </div>
            <div className="pj-break-dialog__titles">
              <AlertDialogTitle>
                Konfirmasi Penggunaan Jam Istirahat
              </AlertDialogTitle>
              <AlertDialogDescription>
                Rentang waktu yang Anda pilih melewati jam istirahat kampus.
              </AlertDialogDescription>
            </div>
          </AlertDialogHeader>

          <div className="pj-break-dialog__body">
            <div className="pj-break-dialog__summary">
              <div className="pj-break-dialog__row">
                <span className="pj-break-dialog__label">Jam Istirahat</span>
                <span className="pj-break-dialog__pill pj-mono">
                  {breakOverlap.breakLabel} WIB
                </span>
              </div>
              <div className="pj-break-dialog__row">
                <span className="pj-break-dialog__label">Jadwal Dipilih</span>
                <span className="pj-break-dialog__value">
                  <span className="pj-mono">
                    {startTimeValue}–{endTimeValue} WIB
                  </span>{' '}
                  • Ruang{' '}
                  <strong className="pj-mono">
                    {room.shortCode ?? room.code}
                  </strong>
                </span>
              </div>
            </div>

            <p className="pj-break-dialog__question">
              Apakah Anda yakin ingin tetap menggunakan ruangan pada jam
              istirahat?
            </p>
          </div>

          <AlertDialogFooter className="pj-break-dialog__footer">
            <AlertDialogCancel onClick={() => setPendingBreakSubmit(null)}>
              Batal
            </AlertDialogCancel>
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => {
                const values = pendingBreakSubmit;
                setPendingBreakSubmit(null);
                if (values) {
                  if (
                    values.change_type === 'temporary' &&
                    sameWeekTempChange
                  ) {
                    setPendingReplaceSubmit(values);
                  } else {
                    void executeSubmit(values, false);
                  }
                }
              }}
            >
              Ya, Tetap Ajukan
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={Boolean(pendingReplaceSubmit)}
        onOpenChange={(open) => {
          if (!open) setPendingReplaceSubmit(null);
        }}
      >
        <AlertDialogContent className="pj-break-dialog">
          <AlertDialogHeader className="pj-break-dialog__header">
            <div className="pj-break-dialog__icon" aria-hidden="true">
              <AlertTriangle size={22} />
            </div>
            <div className="pj-break-dialog__titles">
              <AlertDialogTitle>
                Konfirmasi Ubah Jadwal Sementara
              </AlertDialogTitle>
              <AlertDialogDescription>
                {sameWeekTempChange?.status === 'approved'
                  ? 'Mata kuliah ini sudah memiliki jadwal pindah sementara yang disetujui admin pada minggu yang sama.'
                  : 'Mata kuliah ini sudah memiliki pengajuan pindah sementara yang menunggu ACC admin pada minggu yang sama.'}
              </AlertDialogDescription>
            </div>
          </AlertDialogHeader>

          <div className="pj-break-dialog__body">
            {sameWeekTempChange ? (
              <div className="pj-break-dialog__summary">
                <div className="pj-break-dialog__row">
                  <span className="pj-break-dialog__label">
                    Jadwal Sementara Sebelumnya (
                    {sameWeekTempChange.status === 'approved'
                      ? 'Disetujui Admin'
                      : 'Menunggu ACC'}
                    )
                  </span>
                  <span className="pj-break-dialog__value">
                    <span className="pj-mono">
                      {sameWeekTempChange.target_date} •{' '}
                      {sameWeekTempChange.target_start_time}–
                      {sameWeekTempChange.target_end_time} WIB
                    </span>{' '}
                    • Ruang{' '}
                    <strong className="pj-mono">
                      {sameWeekTempChange.target_room?.short_code ??
                        sameWeekTempChange.target_room?.code ??
                        '-'}
                    </strong>
                  </span>
                </div>
                <div className="pj-break-dialog__row">
                  <span className="pj-break-dialog__label">Pengajuan Baru</span>
                  <span className="pj-break-dialog__value">
                    <span className="pj-mono">
                      {pendingReplaceSubmit?.target_date ?? targetDate} •{' '}
                      {pendingReplaceSubmit?.target_start_time ??
                        startTimeValue}
                      –{pendingReplaceSubmit?.target_end_time ?? endTimeValue}{' '}
                      WIB
                    </span>{' '}
                    • Ruang{' '}
                    <strong className="pj-mono">
                      {room.shortCode ?? room.code}
                    </strong>
                  </span>
                </div>
              </div>
            ) : null}

            <p className="pj-break-dialog__question">
              {sameWeekTempChange?.status === 'approved'
                ? 'Jika Anda melanjutkan, jadwal pindah sementara sebelumnya akan dihapus dari Denah dan Mind Mapping, lalu digantikan oleh pengajuan baru yang harus menunggu ACC admin kembali. Apakah Anda yakin ingin mengubahnya?'
                : 'Jika Anda melanjutkan, pengajuan pindah sementara sebelumnya akan dibatalkan dan digantikan oleh pengajuan baru yang menunggu ACC admin. Apakah Anda yakin ingin mengubahnya?'}
            </p>
          </div>

          <AlertDialogFooter className="pj-break-dialog__footer">
            <AlertDialogCancel onClick={() => setPendingReplaceSubmit(null)}>
              Batal
            </AlertDialogCancel>
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => {
                const values = pendingReplaceSubmit;
                setPendingReplaceSubmit(null);
                if (values) {
                  void executeSubmit(values, true);
                }
              }}
            >
              Ya, Ubah Jadwal Sementara
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={showRoomConfirmNotice}
        onOpenChange={(open) => {
          if (!open) setShowRoomConfirmNotice(false);
        }}
      >
        <AlertDialogContent className="pj-break-dialog">
          <AlertDialogHeader className="pj-break-dialog__header">
            <div className="pj-break-dialog__icon" aria-hidden="true">
              <AlertTriangle size={22} />
            </div>
            <div className="pj-break-dialog__titles">
              <AlertDialogTitle>
                Konfirmasi Pihak Terkait Diperlukan
              </AlertDialogTitle>
              <AlertDialogDescription>
                Harus konfirmasi terlebih dahulu ke pihak terkait atau
                penanggung jawab ruangan tersebut.
              </AlertDialogDescription>
            </div>
          </AlertDialogHeader>

          <AlertDialogFooter className="pj-break-dialog__footer">
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => setShowRoomConfirmNotice(false)}
            >
              OK
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
