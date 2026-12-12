import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Calendar,
  Check,
  ChevronRight,
  ClipboardList,
  Clock,
  Info,
  Layers,
  Loader2,
  MapPin,
  Package,
  Search,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { ApiError, shouldUseBackendApi } from '../../../shared/api/client';
import {
  BOOKABLE_BUILDINGS,
  CampusMapSelector,
  FloorPlanViewer,
  SharedRoomScheduleTimeline,
  buildBookableRooms,
  computeOccupiedRoomIdsForDate,
  computeRoomSessionCountsForDate,
  deriveTimeRangeFromSlots,
  fetchBackendScheduledCourses,
  fetchBookableRoomsFromApi,
  findBlockConflicts,
  formatIsoDateId,
  getDayNameFromDate,
  getDefaultFloorForBuilding,
  getFloorPlan,
  getTodayIsoDate,
  type AvailabilityTimeSlot,
  type BookableBuildingId,
  type BookableRoom,
} from '../../../shared/campus-map';
import { useJadwalStore } from '../../../shared/jadwal';
import {
  Alert,
  Badge,
  BreadcrumbItem,
  BreadcrumbList,
  Button,
  Card,
  FormField,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../../shared/ui';
import { AUTH_ME_QUERY_KEY, useCurrentUser, type AuthUser } from '../../auth';
import {
  DEMO_ORGANISASI_USER,
  MAX_ORG_BOOKING_DATES,
  ORGANISASI_QUERY_KEYS,
  fetchItemAvailability,
  fetchMyRoomLoans,
  fetchOrgRoomAvailability,
  submitOrganizationRoomLoan,
  type ItemAvailabilityEntry,
  type SubmitOrgRoomLoanItemInput,
} from '../api/organisasiApi';
import { OrgActivityCalendar } from '../components/OrgActivityCalendar';
import {
  ItemSelectionSection,
  type SelectedLoanItemState,
} from '../item-loans/components/ItemSelectionSection';
import {
  createOrganizationBookingSchema,
  type OrganizationBookingFormValues,
} from '../schemas/organisasiRoomLoanSchema';
import { resolveOrgProfileIdentity } from '../utils/orgProfileIdentity';

type WizardStep = 1 | 2 | 3;
type FacilityMode = 'room_and_items' | 'room_only' | 'items_only';
type RoomSubStep = 'building' | 'room' | 'schedule';

const DEFAULT_BOOKING_TIME = { start: '09:00', end: '11:00', error: null };
const EMPTY_ROOMS: BookableRoom[] = [];
const EMPTY_OCCUPIED_ROOMS = new Set<number>();

const FACILITY_MODE_OPTIONS: Record<FacilityMode, string> = {
  room_and_items: 'Ruangan & Barang',
  room_only: 'Ruangan Saja',
  items_only: 'Barang Saja',
};

export function OrganisasiRoomSelectionPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isBackendMode = shouldUseBackendApi();
  const { rooms: jadwalRooms, scheduledCourses } = useJadwalStore();

  const cachedAuthUser = queryClient.getQueryData<AuthUser | null>(
    AUTH_ME_QUERY_KEY,
  );
  const userQuery = useCurrentUser(isBackendMode);
  const currentUser = userQuery.data ?? cachedAuthUser ?? DEMO_ORGANISASI_USER;
  const identity = useMemo(
    () => resolveOrgProfileIdentity(currentUser),
    [currentUser],
  );

  const initialModeParam = searchParams.get('jenis');
  const [facilityMode, setFacilityMode] = useState<FacilityMode>(
    initialModeParam === 'barang' ? 'items_only' : 'room_and_items',
  );
  const [wizardStep, setWizardStep] = useState<WizardStep>(1);
  const [roomSubStep, setRoomSubStep] = useState<RoomSubStep>('building');
  const [prevJenisParam, setPrevJenisParam] = useState(initialModeParam);

  if (initialModeParam !== prevJenisParam) {
    setPrevJenisParam(initialModeParam);
    if (initialModeParam === 'barang') {
      setFacilityMode('items_only');
    }
  }

  const backendScheduledCoursesQuery = useQuery({
    queryKey: ['shared', 'jadwal', 'scheduled-courses'],
    queryFn: fetchBackendScheduledCourses,
    enabled: isBackendMode,
    retry: false,
  });

  const myLoansQuery = useQuery({
    queryKey: ORGANISASI_QUERY_KEYS.myLoans('all'),
    queryFn: () => fetchMyRoomLoans('all'),
  });

  const pendingActionCount = useMemo(
    () =>
      (myLoansQuery.data ?? []).filter(
        (loan) =>
          loan.status === 'awaiting_final_document' ||
          loan.status === 'needs_revision' ||
          loan.status === 'awaiting_item_return',
      ).length,
    [myLoansQuery.data],
  );

  const effectiveScheduledCourses =
    backendScheduledCoursesQuery.data ?? scheduledCourses;

  const [selectedBuildingId, setSelectedBuildingId] =
    useState<BookableBuildingId | null>(null);
  const [hoveredBuildingId, setHoveredBuildingId] =
    useState<BookableBuildingId | null>(null);
  const [selectedFloor, setSelectedFloor] = useState<number>(1);
  const [selectedRoom, setSelectedRoom] = useState<BookableRoom | null>(null);
  const [hoveredRoomId, setHoveredRoomId] = useState<string | null>(null);
  const [roomSearch, setRoomSearch] = useState('');
  const [dateSelection, setDateSelection] = useState<string[] | null>(null);
  const bookingDates = dateSelection ?? [getTodayIsoDate()];
  const bookingDate = bookingDates[0] ?? '';
  const isMultiDate = bookingDates.length > 1;

  // Waktu kegiatan & barang
  const [timeInputMode, setTimeInputMode] = useState<'slot' | 'manual'>('slot');
  const [selectedSlotIds, setSelectedSlotIds] = useState<number[]>([]);
  const [manualStartTime, setManualStartTime] = useState(
    DEFAULT_BOOKING_TIME.start,
  );
  const [manualEndTime, setManualEndTime] = useState(DEFAULT_BOOKING_TIME.end);

  const [selectedItems, setSelectedItems] = useState<SelectedLoanItemState[]>(
    [],
  );
  const [itemSearch, setItemSearch] = useState<string>('');
  const [selectionError, setSelectionError] = useState<string | null>(null);
  const [submitServerError, setSubmitServerError] = useState<string | null>(
    null,
  );

  const needsRoom = facilityMode !== 'items_only';
  const needsItems = facilityMode !== 'room_only';

  const fallbackRooms = useMemo(
    () => buildBookableRooms(jadwalRooms),
    [jadwalRooms],
  );

  const roomCatalogQuery = useQuery({
    queryKey: ['organisasi', 'bookable-rooms', jadwalRooms],
    queryFn: () => fetchBookableRoomsFromApi(jadwalRooms),
    enabled: isBackendMode && needsRoom,
  });
  const allRooms = isBackendMode
    ? (roomCatalogQuery.data ?? EMPTY_ROOMS)
    : fallbackRooms;

  const roomCountByBuilding = useMemo<Record<BookableBuildingId, number>>(
    () => ({
      A: allRooms.filter((r) => r.buildingId === 'A').length,
      B: allRooms.filter((r) => r.buildingId === 'B').length,
      E: allRooms.filter((r) => r.buildingId === 'E').length,
    }),
    [allRooms],
  );

  const activeBuilding = useMemo(
    () => BOOKABLE_BUILDINGS.find((b) => b.id === selectedBuildingId) ?? null,
    [selectedBuildingId],
  );

  const buildingRooms = useMemo(() => {
    if (!selectedBuildingId) return [];
    return allRooms.filter((r) => r.buildingId === selectedBuildingId);
  }, [allRooms, selectedBuildingId]);

  const floorRooms = useMemo(
    () => buildingRooms.filter((r) => r.floor === selectedFloor),
    [buildingRooms, selectedFloor],
  );

  const filteredFloorRooms = useMemo(() => {
    const keyword = roomSearch.trim().toLowerCase();
    if (!keyword) return floorRooms;
    return buildingRooms.filter(
      (r) =>
        r.name.toLowerCase().includes(keyword) ||
        (r.shortCode?.toLowerCase().includes(keyword) ?? false) ||
        r.code.toLowerCase().includes(keyword) ||
        r.category.toLowerCase().includes(keyword),
    );
  }, [buildingRooms, floorRooms, roomSearch]);

  const floorPlan = useMemo(
    () =>
      selectedBuildingId
        ? getFloorPlan(selectedBuildingId, selectedFloor)
        : null,
    [selectedBuildingId, selectedFloor],
  );

  const occupiedRoomIds = useMemo(
    () =>
      effectiveScheduledCourses.length > 0
        ? computeOccupiedRoomIdsForDate(effectiveScheduledCourses, bookingDate)
        : EMPTY_OCCUPIED_ROOMS,
    [effectiveScheduledCourses, bookingDate],
  );

  const roomSessionCountById = useMemo(
    () =>
      computeRoomSessionCountsForDate(
        effectiveScheduledCourses,
        allRooms,
        bookingDate,
      ),
    [effectiveScheduledCourses, allRooms, bookingDate],
  );

  const restrictedRoomIds = useMemo(
    () => new Set(allRooms.filter((r) => r.learningOnly).map((r) => r.id)),
    [allRooms],
  );

  const demoRoomIndex =
    selectedRoom && !isBackendMode
      ? fallbackRooms.findIndex((room) => room.id === selectedRoom.id)
      : -1;
  const resolvedRoomId =
    selectedRoom?.backendRoomId ??
    (demoRoomIndex >= 0 ? demoRoomIndex + 1 : null);

  const roomSummary = {
    id: resolvedRoomId ?? 1,
    code: selectedRoom?.code ?? '',
    short_code: selectedRoom?.shortCode ?? null,
    name: selectedRoom?.name ?? '',
    floor: selectedRoom?.floor ?? 1,
    capacity: selectedRoom?.capacity,
    room_type: selectedRoom?.category,
  };
  const shouldFetchRoomAvailability =
    needsRoom &&
    wizardStep >= 2 &&
    roomSubStep === 'schedule' &&
    Boolean(selectedRoom && resolvedRoomId && bookingDate);
  const availabilityQuery = useQuery({
    queryKey: ORGANISASI_QUERY_KEYS.roomAvailability(
      resolvedRoomId,
      bookingDate,
    ),
    queryFn: () => fetchOrgRoomAvailability(roomSummary, bookingDate),
    enabled: shouldFetchRoomAvailability,
  });
  const otherDateAvailabilityQuery = useQuery({
    queryKey: [
      'organisasi',
      'room-availability',
      resolvedRoomId,
      'additional-dates',
      ...bookingDates.slice(1),
    ],
    queryFn: () =>
      Promise.all(
        bookingDates.slice(1).map(async (date) => {
          const availability = await fetchOrgRoomAvailability(
            roomSummary,
            date,
          );
          return availability.blocks.map((block) => ({
            ...block,
            target_date: date,
          }));
        }),
      ),
    enabled: shouldFetchRoomAvailability && isMultiDate,
  });

  const timeSlots = useMemo(
    () => availabilityQuery.data?.time_slots ?? [],
    [availabilityQuery.data],
  );
  const blocks = useMemo(
    () => availabilityQuery.data?.blocks ?? [],
    [availabilityQuery.data],
  );

  const selectableSlots = useMemo(
    () => timeSlots.filter((s) => !s.is_break),
    [timeSlots],
  );

  const occupiedSlotIds = useMemo(() => {
    const taken = new Set<number>();
    for (const slot of selectableSlots) {
      if (
        findBlockConflicts(slot.start_time, slot.end_time, blocks).length > 0
      ) {
        taken.add(slot.id);
      }
    }
    return taken;
  }, [selectableSlots, blocks]);

  const effectiveTimeInputMode: 'slot' | 'manual' =
    needsRoom && !isMultiDate ? timeInputMode : 'manual';

  const effectiveTimeRange = useMemo(() => {
    if (!needsRoom) return DEFAULT_BOOKING_TIME;

    if (effectiveTimeInputMode === 'slot') {
      const derived = deriveTimeRangeFromSlots(selectedSlotIds, timeSlots);
      return derived.valid
        ? { start: derived.startTime, end: derived.endTime, error: null }
        : { start: '', end: '', error: derived.error };
    }
    return {
      start: manualStartTime,
      end: manualEndTime,
      error:
        manualStartTime && manualEndTime && manualEndTime <= manualStartTime
          ? 'Jam selesai harus lebih besar dari jam mulai.'
          : null,
    };
  }, [
    needsRoom,
    effectiveTimeInputMode,
    selectedSlotIds,
    timeSlots,
    manualStartTime,
    manualEndTime,
  ]);

  const hasValidRange =
    bookingDate >= getTodayIsoDate() &&
    /^\d{4}-\d{2}-\d{2}$/.test(bookingDate) &&
    /^\d{2}:\d{2}$/.test(effectiveTimeRange.start) &&
    /^\d{2}:\d{2}$/.test(effectiveTimeRange.end) &&
    effectiveTimeRange.end > effectiveTimeRange.start;

  const clientConflicts = useMemo(() => {
    if (!needsRoom || !selectedRoom || !hasValidRange) {
      return [];
    }
    return findBlockConflicts(
      effectiveTimeRange.start,
      effectiveTimeRange.end,
      [
        ...blocks.map((block) => ({ ...block, target_date: bookingDate })),
        ...(otherDateAvailabilityQuery.data ?? []).flat(),
      ],
    );
  }, [
    needsRoom,
    selectedRoom,
    hasValidRange,
    effectiveTimeRange,
    blocks,
    bookingDate,
    otherDateAvailabilityQuery.data,
  ]);

  const itemAvailabilityQuery = useQuery({
    queryKey: [
      ...ORGANISASI_QUERY_KEYS.itemAvailability(
        bookingDate,
        effectiveTimeRange.start,
        effectiveTimeRange.end,
      ),
      ...bookingDates.slice(1),
    ],
    queryFn: async () => {
      const [first, ...others] = await Promise.all(
        bookingDates.map((date) =>
          fetchItemAvailability({
            booking_date: date,
            start_time: effectiveTimeRange.start,
            end_time: effectiveTimeRange.end,
          }),
        ),
      );
      if (!first || others.length === 0) return first ?? [];

      const availabilityByDate = others.map(
        (items) =>
          new Map(items.map((item) => [item.id, item.available_quantity])),
      );
      return first.map((item) => {
        const available = Math.min(
          item.available_quantity,
          ...availabilityByDate.map((stock) => stock.get(item.id) ?? 0),
        );
        return {
          ...item,
          available_quantity: available,
          reserved_quantity: item.total_stock - available,
        };
      });
    },
    enabled: needsItems && wizardStep >= 2 && hasValidRange,
  });

  const multiDateAvailabilityPending =
    isMultiDate &&
    ((needsRoom &&
      (availabilityQuery.isPending || otherDateAvailabilityQuery.isPending)) ||
      (needsItems && itemAvailabilityQuery.isPending));
  const multiDateAvailabilityError =
    isMultiDate &&
    ((needsRoom &&
      (availabilityQuery.isError || otherDateAvailabilityQuery.isError)) ||
      (needsItems && itemAvailabilityQuery.isError));

  const itemAvailabilityMap = useMemo(() => {
    const map = new Map<number, ItemAvailabilityEntry>();
    for (const entry of itemAvailabilityQuery.data ?? []) {
      map.set(entry.id, entry);
    }
    return map;
  }, [itemAvailabilityQuery.data]);

  const filteredItemOptions = useMemo(() => {
    const keyword = itemSearch.trim().toLowerCase();
    return (itemAvailabilityQuery.data ?? []).filter((entry) => {
      if (!keyword) return true;
      return (
        entry.name.toLowerCase().includes(keyword) ||
        entry.code.toLowerCase().includes(keyword) ||
        entry.category.toLowerCase().includes(keyword)
      );
    });
  }, [itemAvailabilityQuery.data, itemSearch]);

  const roomCapacityForForm =
    needsRoom && selectedRoom ? selectedRoom.capacity : null;
  const bookingSchema = useMemo(
    () => createOrganizationBookingSchema(roomCapacityForForm),
    [roomCapacityForForm],
  );

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<OrganizationBookingFormValues>({
    resolver: zodResolver(bookingSchema),
    defaultValues: {
      event_name: '',
      organization_name: identity.organizationName,
      pic_name: identity.picName,
      pic_phone: identity.picPhone,
      event_description: '',
      booking_date: bookingDate,
      time_input_mode: effectiveTimeInputMode,
      time_slot_ids: selectedSlotIds,
      start_time: effectiveTimeRange.start || manualStartTime,
      end_time: effectiveTimeRange.end || manualEndTime,
      attendee_count: selectedRoom ? Math.min(30, selectedRoom.capacity) : null,
      notes: '',
    },
  });

  useEffect(() => {
    setValue('booking_date', bookingDate);
    setValue('time_input_mode', effectiveTimeInputMode);
    setValue('time_slot_ids', selectedSlotIds);
    setValue('start_time', effectiveTimeRange.start || manualStartTime);
    setValue('end_time', effectiveTimeRange.end || manualEndTime);
    if (needsRoom && selectedRoom) {
      setValue('attendee_count', Math.min(30, selectedRoom.capacity));
    } else {
      setValue('attendee_count', null);
    }
  }, [
    bookingDate,
    effectiveTimeInputMode,
    selectedSlotIds,
    effectiveTimeRange.start,
    effectiveTimeRange.end,
    manualStartTime,
    manualEndTime,
    needsRoom,
    selectedRoom,
    setValue,
  ]);

  function handleSelectFacilityMode(nextMode: FacilityMode) {
    setFacilityMode(nextMode);
    setSelectionError(null);
    if (nextMode === 'room_only') {
      setSelectedItems([]);
    }
  }

  function handleSelectBuilding(buildingId: BookableBuildingId) {
    if (buildingId !== selectedBuildingId) {
      const building = BOOKABLE_BUILDINGS.find((b) => b.id === buildingId);
      const roomsForBld = allRooms.filter((r) => r.buildingId === buildingId);
      setSelectedFloor(
        building ? getDefaultFloorForBuilding(building, roomsForBld) : 1,
      );
      setSelectedRoom(null);
      setRoomSearch('');
      setSelectedSlotIds([]);
    }
    setSelectedBuildingId(buildingId);
  }

  function handleQuickProceedBuilding(
    buildingId: BookableBuildingId,
    floorOverride?: number,
  ) {
    const building = BOOKABLE_BUILDINGS.find((b) => b.id === buildingId);
    const roomsForBld = allRooms.filter((r) => r.buildingId === buildingId);
    const nextFloor =
      floorOverride ??
      (building ? getDefaultFloorForBuilding(building, roomsForBld) : 1);

    setSelectedBuildingId(buildingId);
    setSelectedFloor(nextFloor);
    setSelectedRoom(null);
    setRoomSearch('');
    setSelectedSlotIds([]);
    setRoomSubStep('room');
  }

  function handleSelectRoom(room: BookableRoom) {
    setSelectedRoom(room);
    setSelectedSlotIds([]);
    setSelectionError(null);
    setRoomSubStep('schedule');
  }

  function handleSelectEmptySlot(slot: AvailabilityTimeSlot) {
    setTimeInputMode('slot');
    setSelectedSlotIds((prev) =>
      prev.includes(slot.id) ? prev : [...prev, slot.id],
    );
    setSelectionError(null);
  }

  function toggleSlotId(slotId: number) {
    setSelectedSlotIds((prev) =>
      prev.includes(slotId)
        ? prev.filter((id) => id !== slotId)
        : [...prev, slotId],
    );
    setSelectionError(null);
  }

  function handleAddItem(itemId: number) {
    const entry = itemAvailabilityMap.get(itemId);
    if (!entry || entry.available_quantity < 1) return;

    setSelectedItems((prev) => {
      if (prev.some((item) => item.item_id === itemId)) return prev;
      return [...prev, { item_id: itemId, quantity: 1 }];
    });
    setSelectionError(null);
  }

  function handleUpdateItemQty(itemId: number, qty: number) {
    const entry = itemAvailabilityMap.get(itemId);
    const maxAvail = entry ? entry.available_quantity : 999;
    const clamped = Math.max(1, Math.min(qty || 1, Math.max(1, maxAvail)));
    setSelectedItems((prev) =>
      prev.map((item) =>
        item.item_id === itemId ? { ...item, quantity: clamped } : item,
      ),
    );
    setSelectionError(null);
  }

  function handleRemoveItem(itemId: number) {
    setSelectedItems((prev) => prev.filter((item) => item.item_id !== itemId));
    setSelectionError(null);
  }

  function toggleBookingDate(date: string) {
    setDateSelection((selected) => {
      if (selected === null) return date === bookingDate ? [] : [date];
      if (selected.includes(date))
        return selected.filter((value) => value !== date);
      return selected.length >= MAX_ORG_BOOKING_DATES
        ? selected
        : [...selected, date].sort();
    });
    setSelectedSlotIds([]);
    setSelectionError(null);
  }

  function handleProceedToConfirmation() {
    setSelectionError(null);
    if (!hasValidRange) {
      setSelectionError(
        effectiveTimeRange.error ||
          'Pilih tanggal dan rentang waktu kegiatan yang valid terlebih dahulu.',
      );
      return;
    }
    if (multiDateAvailabilityPending || multiDateAvailabilityError) {
      setSelectionError(
        'Tunggu hingga ketersediaan semua tanggal berhasil diperiksa.',
      );
      return;
    }
    if (needsRoom) {
      if (!selectedRoom) {
        setSelectionError('Pilih ruangan kegiatan terlebih dahulu.');
        return;
      }
      if (clientConflicts.length > 0) {
        setSelectionError(
          'Rentang waktu ruangan bertabrakan dengan jadwal yang sudah terisi.',
        );
        return;
      }
    }
    if (facilityMode === 'items_only' && selectedItems.length === 0) {
      setSelectionError(
        'Pilih minimal satu barang pada daftar ketersediaan sebelum melanjutkan.',
      );
      return;
    }
    for (const sel of selectedItems) {
      const avail = itemAvailabilityMap.get(sel.item_id);
      if (avail && sel.quantity > avail.available_quantity) {
        setSelectionError(
          `Jumlah "${avail.name}" (${sel.quantity}) melebihi stok tersedia (${avail.available_quantity} unit).`,
        );
        return;
      }
    }

    setSubmitServerError(null);
    setWizardStep(3);
  }

  async function onSubmitFinalBooking(values: OrganizationBookingFormValues) {
    setSubmitServerError(null);

    if (multiDateAvailabilityPending || multiDateAvailabilityError) {
      setSubmitServerError(
        'Ketersediaan semua tanggal belum berhasil diperiksa.',
      );
      return;
    }

    if (!identity.isCompleteForBooking) {
      setSubmitServerError(
        'Lengkapi nama penanggung jawab dan nomor WhatsApp di Pengaturan Profil terlebih dahulu.',
      );
      return;
    }

    if (needsRoom && (!selectedRoom || resolvedRoomId === null)) {
      setSubmitServerError('Ruangan kegiatan belum dipilih.');
      return;
    }

    if (facilityMode === 'items_only' && selectedItems.length === 0) {
      setSubmitServerError('Pilih minimal satu barang untuk diajukan.');
      return;
    }

    const itemsPayload: SubmitOrgRoomLoanItemInput[] = needsItems
      ? selectedItems.map((sel) => {
          const meta = itemAvailabilityMap.get(sel.item_id);
          return {
            item_id: sel.item_id,
            quantity: sel.quantity,
            item_code: meta?.code,
            item_name: meta?.name,
            item_category: meta?.category,
          };
        })
      : [];

    try {
      const created = await submitOrganizationRoomLoan({
        room_id: needsRoom ? resolvedRoomId : null,
        event_name: values.event_name,
        organization_name: identity.organizationName,
        pic_name: identity.picName,
        pic_phone: identity.picPhone,
        event_description: values.event_description || undefined,
        booking_date: bookingDate,
        booking_dates: isMultiDate ? bookingDates : undefined,
        time_input_mode: effectiveTimeInputMode,
        time_slot_ids:
          effectiveTimeInputMode === 'slot' ? selectedSlotIds : undefined,
        start_time:
          effectiveTimeInputMode === 'manual'
            ? effectiveTimeRange.start
            : undefined,
        end_time:
          effectiveTimeInputMode === 'manual'
            ? effectiveTimeRange.end
            : undefined,
        attendee_count:
          needsRoom && selectedRoom ? (values.attendee_count ?? 1) : null,
        items: itemsPayload,
        room_summary:
          needsRoom && selectedRoom && resolvedRoomId !== null
            ? {
                id: resolvedRoomId,
                code: selectedRoom.code,
                short_code: selectedRoom.shortCode ?? null,
                name: selectedRoom.name,
                floor: selectedRoom.floor,
                capacity: selectedRoom.capacity,
                room_type: selectedRoom.category,
                building_name: `Gedung ${selectedRoom.buildingId}`,
              }
            : null,
      });

      toast.success(
        'Pengajuan berhasil disimpan. Lanjutkan pengurusan dokumen manual lalu unggah dokumen final.',
      );

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['organisasi', 'calendar'] }),
        queryClient.invalidateQueries({
          queryKey: ['organisasi', 'room-availability', resolvedRoomId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['organisasi', 'room-loans'],
        }),
        queryClient.invalidateQueries({
          queryKey: ORGANISASI_QUERY_KEYS.notifications,
        }),
      ]);

      navigate(`/organisasi/pengajuan?highlight=${created.id}`);
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : 'Terjadi kesalahan saat menyimpan pengajuan peminjaman.';
      setSubmitServerError(message);
      toast.error(message);
    }
  }

  const canEnterStep2 = bookingDate >= getTodayIsoDate();
  const canEnterStep3 =
    hasValidRange &&
    !multiDateAvailabilityPending &&
    !multiDateAvailabilityError &&
    (!needsRoom || (Boolean(selectedRoom) && clientConflicts.length === 0)) &&
    (facilityMode !== 'items_only' || selectedItems.length > 0);
  const step3BlockerHint = !hasValidRange
    ? 'Pilih rentang jam kegiatan yang valid terlebih dahulu.'
    : multiDateAvailabilityPending
      ? 'Memeriksa ketersediaan pada semua tanggal…'
      : multiDateAvailabilityError
        ? 'Ketersediaan pada semua tanggal belum berhasil diperiksa.'
        : needsRoom && !selectedRoom
          ? 'Pilih ruangan kegiatan terlebih dahulu.'
          : needsRoom && clientConflicts.length > 0
            ? 'Sesuaikan jam karena masih bentrok dengan jadwal lain.'
            : facilityMode === 'items_only' && selectedItems.length === 0
              ? 'Pilih minimal 1 barang untuk melanjutkan.'
              : null;
  const facilitySteps = needsRoom
    ? ['Gedung', 'Ruangan', needsItems ? 'Jam & perlengkapan' : 'Jam ruangan']
    : ['Barang'];
  const activeFacilityStep = needsRoom
    ? (['building', 'room', 'schedule'] as const).indexOf(roomSubStep)
    : 0;

  return (
    <div className="org-page org-booking">
      <header className="org-booking-heading">
        <div>
          <h1>Ajukan Peminjaman</h1>
          <p>
            Pesan ruangan dan perlengkapan untuk kegiatan{' '}
            {identity.organizationName}.
          </p>
        </div>
        <Link className="org-workflow-nav-pill" to="/organisasi/pengajuan">
          <ClipboardList size={16} aria-hidden="true" />
          Status pengajuan
          {pendingActionCount > 0 && (
            <Badge tone="warning">{pendingActionCount}</Badge>
          )}
        </Link>
      </header>

      {!identity.isCompleteForBooking && (
        <Alert tone="warning">
          <div className="org-inline-banner-row">
            <span>
              Nomor WhatsApp PIC pada profil organisasi Anda belum lengkap.
              Lengkapi agar data peminjam terisi otomatis saat mengajukan.
            </span>
            <Link to="/organisasi/pengaturan-akun">
              <Button variant="outline" size="sm">
                Lengkapi Profil Sekarang
              </Button>
            </Link>
          </div>
        </Alert>
      )}

      <nav aria-label="Tahapan Pengajuan Ormawa" className="org-booking-steps">
        {(
          [
            ['Tanggal & kebutuhan', 'Atur tanggal dan jenis peminjaman'],
            ['Pilih fasilitas', 'Pilih ruangan atau perlengkapan'],
            ['Konfirmasi', 'Tinjau sebelum mengajukan'],
          ] as const
        ).map(([label, description], index) => {
          const step = (index + 1) as WizardStep;
          if (step === 2 && wizardStep === 2) {
            return (
              <div
                key={label}
                className="org-booking-steps__item"
                aria-current="step"
              >
                <span className="org-booking-steps__number">{step}</span>
                <div className="org-booking-steps__label">
                  <span>{label}</span>
                  <div role="region" aria-label="Langkah pemilihan fasilitas">
                    <BreadcrumbList className="org-facility-progress">
                      {facilitySteps.map((title, subStep) => (
                        <BreadcrumbItem
                          key={title}
                          aria-current={
                            subStep === activeFacilityStep ? 'step' : undefined
                          }
                        >
                          {subStep > 0 && (
                            <ChevronRight size={12} aria-hidden="true" />
                          )}
                          <span>{title}</span>
                        </BreadcrumbItem>
                      ))}
                    </BreadcrumbList>
                  </div>
                </div>
              </div>
            );
          }

          return (
            <button
              key={label}
              className="org-booking-steps__item"
              data-completed={wizardStep > step || undefined}
              type="button"
              aria-current={wizardStep === step ? 'step' : undefined}
              disabled={
                (step === 2 && !canEnterStep2) || (step === 3 && !canEnterStep3)
              }
              onClick={() =>
                step === 3 ? handleProceedToConfirmation() : setWizardStep(step)
              }
            >
              <span className="org-booking-steps__number">
                {wizardStep > step ? (
                  <Check size={16} aria-label="Selesai" />
                ) : (
                  step
                )}
              </span>
              <span className="org-booking-steps__label">
                {label}
                <span className="org-booking-steps__description">
                  {description}
                </span>
              </span>
            </button>
          );
        })}
      </nav>

      <motion.div
        key={wizardStep}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
      >
        {/* STEP 1: PILIH JENIS KEBUTUHAN & CEK KALENDER */}
        {wizardStep === 1 && (
          <div className="org-booking-setup">
            <OrgActivityCalendar
              selectedDates={bookingDates}
              onSelectDate={toggleBookingDate}
              facilityField={
                <FormField
                  id="org-facility-mode"
                  label="Jenis peminjaman fasilitas"
                >
                  <Select<FacilityMode>
                    items={FACILITY_MODE_OPTIONS}
                    value={facilityMode}
                    onValueChange={(mode) => {
                      if (mode) handleSelectFacilityMode(mode);
                    }}
                  >
                    <SelectTrigger id="org-facility-mode">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(FACILITY_MODE_OPTIONS).map(
                        ([mode, title]) => (
                          <SelectItem key={mode} value={mode}>
                            {title}
                          </SelectItem>
                        ),
                      )}
                    </SelectContent>
                  </Select>
                </FormField>
              }
              continueAction={
                <Button
                  type="button"
                  variant="primary"
                  disabled={!canEnterStep2}
                  onClick={() => {
                    setSelectionError(null);
                    setWizardStep(2);
                  }}
                >
                  Lanjut Pilih Fasilitas
                  <ArrowRight size={16} aria-hidden="true" />
                </Button>
              }
            />
          </div>
        )}

        {/* STEP 2: PILIH RUANGAN DAN/ATAU BARANG */}
        {wizardStep === 2 &&
          needsRoom &&
          isBackendMode &&
          allRooms.length === 0 && (
            <Card>
              {roomCatalogQuery.isError ? (
                <Alert tone="danger">
                  Daftar ruangan gagal dimuat.{' '}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void roomCatalogQuery.refetch()}
                  >
                    Coba lagi
                  </Button>
                </Alert>
              ) : (
                <p role="status">
                  {roomCatalogQuery.isPending
                    ? 'Memuat daftar ruangan…'
                    : 'Belum ada ruangan yang dapat dipinjam.'}
                </p>
              )}
            </Card>
          )}

        {wizardStep === 2 &&
          needsRoom &&
          allRooms.length > 0 &&
          roomSubStep === 'building' && (
            <div className="rmb-step1-grid">
              <CampusMapSelector
                buildings={BOOKABLE_BUILDINGS}
                roomCountByBuilding={roomCountByBuilding}
                selectedBuildingId={selectedBuildingId}
                hoveredBuildingId={hoveredBuildingId}
                onHoverBuilding={setHoveredBuildingId}
                onSelectBuilding={handleSelectBuilding}
                onQuickProceed={(id) => handleQuickProceedBuilding(id)}
              />

              <aside
                className="rmb-building-panel"
                aria-label="Daftar gedung kampus"
              >
                <div className="rmb-building-panel__header">
                  <h4 className="rmb-building-panel__title">
                    Pilih Gedung Kegiatan
                  </h4>
                  <p className="rmb-building-panel__subtitle">
                    Klik gedung pada denah atau pilih langsung dari kartu di
                    bawah.
                  </p>
                </div>

                <div className="rmb-building-list">
                  {BOOKABLE_BUILDINGS.map((building) => {
                    const isSelected = selectedBuildingId === building.id;
                    const isHovered = hoveredBuildingId === building.id;
                    const count = roomCountByBuilding[building.id];
                    const roomsOfBuilding = allRooms.filter(
                      (r) => r.buildingId === building.id,
                    );

                    return (
                      <div
                        key={building.id}
                        className={clsx(
                          'rmb-building-card-wrap',
                          isHovered && 'rmb-building-card-wrap--hovered',
                          isSelected && 'rmb-building-card-wrap--selected',
                        )}
                      >
                        <button
                          type="button"
                          aria-pressed={isSelected}
                          className="rmb-building-card"
                          onMouseEnter={() => setHoveredBuildingId(building.id)}
                          onMouseLeave={() => setHoveredBuildingId(null)}
                          onClick={() => handleSelectBuilding(building.id)}
                        >
                          <div className="rmb-building-card__top">
                            <span className="rmb-building-emblem">
                              {building.shortLabel}
                            </span>
                            <div className="rmb-building-card__heading">
                              <span className="rmb-building-card__name">
                                {building.name}
                              </span>
                              <span className="rmb-building-card__zone">
                                <MapPin
                                  size={12}
                                  style={{
                                    display: 'inline',
                                    verticalAlign: '-1px',
                                    marginRight: '4px',
                                  }}
                                  aria-hidden="true"
                                />
                                {building.zoneLabel}
                              </span>
                            </div>
                            <Badge tone={isSelected ? 'primary' : 'secondary'}>
                              {isSelected ? 'Terpilih' : building.code}
                            </Badge>
                          </div>

                          <p className="rmb-building-card__tagline">
                            {building.description}
                          </p>

                          <div className="rmb-building-card__stats">
                            <span>
                              <Layers
                                size={13}
                                style={{
                                  display: 'inline',
                                  verticalAlign: '-2px',
                                  marginRight: '4px',
                                }}
                                aria-hidden="true"
                              />
                              {building.floors.length} Lantai
                            </span>
                            <span>
                              <Building2
                                size={13}
                                style={{
                                  display: 'inline',
                                  verticalAlign: '-2px',
                                  marginRight: '4px',
                                }}
                                aria-hidden="true"
                              />
                              {count} Ruangan
                            </span>
                          </div>
                        </button>

                        {isSelected && (
                          <div className="rmb-building-card__floors">
                            <span className="rmb-building-card__floors-label">
                              Langsung ke lantai:
                            </span>
                            <div className="rmb-building-card__floors-list">
                              {building.floors.map((floor) => {
                                const floorCount = roomsOfBuilding.filter(
                                  (r) => r.floor === floor.floorNumber,
                                ).length;
                                return (
                                  <button
                                    key={floor.floorNumber}
                                    type="button"
                                    className="rmb-floor-shortcut"
                                    onClick={() =>
                                      handleQuickProceedBuilding(
                                        building.id,
                                        floor.floorNumber,
                                      )
                                    }
                                  >
                                    <span>Lt. {floor.floorNumber}</span>
                                    <span className="rmb-floor-shortcut__count">
                                      {floorCount}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="rmb-building-panel__footer">
                  <Button
                    variant="primary"
                    size="md"
                    disabled={!activeBuilding}
                    onClick={() => {
                      if (activeBuilding) setRoomSubStep('room');
                    }}
                  >
                    <span>
                      {activeBuilding
                        ? `Lanjut Pilih Lantai & Denah (${activeBuilding.name})`
                        : 'Pilih Gedung Terlebih Dahulu'}
                    </span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setWizardStep(1)}
                  >
                    <ArrowLeft size={14} aria-hidden="true" />
                    <span>Kembali ke Kalender</span>
                  </Button>
                </div>
              </aside>
            </div>
          )}

        {wizardStep === 2 &&
          needsRoom &&
          roomSubStep === 'room' &&
          activeBuilding && (
            <div className="rmb-step-panel">
              <div className="rmb-results-context">
                <div className="rmb-results-context__info">
                  <div className="rmb-selected-banner__badges">
                    <Badge tone="primary">{activeBuilding.name}</Badge>
                    <Badge tone="secondary">Lantai {selectedFloor}</Badge>
                  </div>
                  <h4 className="rmb-results-context__title">
                    Pilih Ruangan, {activeBuilding.name}, Lantai {selectedFloor}
                  </h4>
                  <p className="rmb-results-context__desc">
                    Klik ruangan pada denah lantai atau pilih tombol
                    &ldquo;Lihat Jadwal &amp; Pilih&rdquo; pada kartu di bawah.
                  </p>
                </div>

                <div className="rmb-results-context__actions">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setRoomSubStep('building')}
                  >
                    <ArrowLeft size={16} aria-hidden="true" />
                    <span>Ganti Gedung</span>
                  </Button>
                </div>
              </div>

              <div className="rmb-floor-search-row">
                <div className="rmb-search-wrap">
                  <Search
                    size={16}
                    className="rmb-search-wrap__icon"
                    aria-hidden="true"
                  />
                  <Input
                    aria-label="Cari ruangan organisasi"
                    placeholder="Cari kode, nama, atau jenis ruangan..."
                    value={roomSearch}
                    onChange={(e) => setRoomSearch(e.target.value)}
                    className="rmb-search-input"
                  />
                  {roomSearch && (
                    <button
                      type="button"
                      className="rmb-search-clear"
                      aria-label="Hapus pencarian ruangan"
                      onClick={() => setRoomSearch('')}
                    >
                      <X size={14} aria-hidden="true" />
                    </button>
                  )}
                </div>

                <div className="rmb-floor-switcher__pills" role="tablist">
                  {activeBuilding.floors.map((f) => {
                    const floorCount = allRooms.filter(
                      (r) =>
                        r.buildingId === activeBuilding.id &&
                        r.floor === f.floorNumber,
                    ).length;
                    const isActive = selectedFloor === f.floorNumber;

                    return (
                      <button
                        key={f.floorNumber}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        className={clsx(
                          'rmb-floor-tab',
                          isActive && 'rmb-floor-tab--active',
                        )}
                        onClick={() => {
                          setSelectedFloor(f.floorNumber);
                          setSelectedRoom(null);
                          setRoomSearch('');
                        }}
                      >
                        <span>{f.label}</span>
                        <span className="rmb-floor-tab__badge">
                          {floorCount} Ruang
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {floorPlan && (
                <FloorPlanViewer
                  building={activeBuilding}
                  floorNumber={selectedFloor}
                  layout={floorPlan}
                  rooms={floorRooms}
                  occupiedRoomIds={occupiedRoomIds}
                  roomSessionCountById={roomSessionCountById}
                  restrictedRoomIds={restrictedRoomIds}
                  restrictionLabel="Khusus Pembelajaran"
                  selectedRoomId={selectedRoom?.id ?? null}
                  hoveredRoomId={hoveredRoomId}
                  onHoverRoom={setHoveredRoomId}
                  onSelectRoom={setSelectedRoom}
                  onOpenBooking={handleSelectRoom}
                />
              )}

              {filteredFloorRooms.length === 0 ? (
                <Card>
                  <div className="org-empty-state">
                    <Search size={28} aria-hidden="true" />
                    <h4 className="org-empty-state__title">
                      Ruangan Tidak Ditemukan
                    </h4>
                    <p className="org-empty-state__desc">
                      Tidak ada ruangan di {activeBuilding.name} Lantai{' '}
                      {selectedFloor} yang cocok dengan kata kunci pencarian
                      Anda.
                    </p>
                    {roomSearch && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setRoomSearch('')}
                      >
                        Reset Pencarian
                      </Button>
                    )}
                  </div>
                </Card>
              ) : (
                <div className="rmb-room-grid">
                  {filteredFloorRooms.map((room) => (
                    <article
                      key={room.id}
                      className={clsx(
                        'rmb-room-card',
                        selectedRoom?.id === room.id &&
                          'rmb-room-card--highlighted',
                      )}
                    >
                      <div className="rmb-room-card__top">
                        <div className="rmb-room-card__code-group">
                          <span className="rmb-room-code">{room.code}</span>
                          {room.shortCode && (
                            <span className="rmb-room-short-code">
                              {room.shortCode}
                            </span>
                          )}
                        </div>
                        <div
                          style={{
                            display: 'flex',
                            gap: '4px',
                            flexWrap: 'wrap',
                          }}
                        >
                          {room.learningOnly && (
                            <Badge tone="accent">Khusus Pembelajaran</Badge>
                          )}
                          <Badge tone="secondary">{room.category}</Badge>
                        </div>
                      </div>

                      <div className="rmb-room-card__title-row">
                        <h5 className="rmb-room-card__name">{room.name}</h5>
                      </div>

                      <div className="rmb-room-card__meta">
                        <span>
                          <Users size={15} aria-hidden="true" />
                          <span>Kapasitas {room.capacity} orang</span>
                        </span>
                        <span>
                          <MapPin size={15} aria-hidden="true" />
                          <span>Lantai {room.floor}</span>
                        </span>
                      </div>

                      <div className="rmb-room-card__footer">
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={Boolean(room.learningOnly)}
                          onClick={() => handleSelectRoom(room)}
                        >
                          <Clock size={14} aria-hidden="true" />
                          <span>
                            {room.learningOnly
                              ? 'Khusus Pembelajaran'
                              : 'Lihat Jadwal & Pilih'}
                          </span>
                        </Button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

        {wizardStep === 2 &&
          needsRoom &&
          roomSubStep === 'schedule' &&
          selectedRoom && (
            <div className="rmb-step-panel">
              <Card>
                <div className="org-room-summary-card">
                  <div>
                    <div className="org-room-summary-card__badges">
                      <Badge tone="primary">
                        <span className="org-mono">
                          {selectedRoom.shortCode ?? selectedRoom.code}
                        </span>
                      </Badge>
                      <Badge tone="secondary">{selectedRoom.category}</Badge>
                      <Badge tone="secondary">
                        Kapasitas {selectedRoom.capacity} kursi
                      </Badge>
                    </div>
                    <h4 className="org-room-summary-card__title">
                      {selectedRoom.name}
                    </h4>
                    <span className="org-room-summary-card__sub">
                      {activeBuilding?.name} • Lantai {selectedRoom.floor}
                    </span>
                  </div>

                  <div className="org-room-summary-card__controls">
                    {isMultiDate ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setWizardStep(1)}
                      >
                        <Calendar size={14} aria-hidden="true" />
                        Ubah {bookingDates.length} tanggal
                      </Button>
                    ) : (
                      <div className="org-date-control">
                        <label
                          htmlFor="org-booking-date"
                          className="org-date-control__label"
                        >
                          <Calendar size={13} aria-hidden="true" />
                          <span>Tanggal Kegiatan</span>
                        </label>
                        <Input
                          id="org-booking-date"
                          type="date"
                          min={getTodayIsoDate()}
                          value={bookingDate}
                          onChange={(e) => {
                            setDateSelection(
                              e.target.value ? [e.target.value] : [],
                            );
                            setSelectedSlotIds([]);
                          }}
                        />
                      </div>
                    )}

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setRoomSubStep('room')}
                    >
                      <ArrowLeft size={14} aria-hidden="true" />
                      <span>Ganti Ruangan</span>
                    </Button>
                  </div>
                </div>
              </Card>

              {availabilityQuery.isLoading ? (
                <Card>
                  <div className="org-loading-box">
                    <Loader2 size={18} className="pj-spin" aria-hidden="true" />
                    <span>Memuat jadwal efektif ruangan...</span>
                  </div>
                </Card>
              ) : availabilityQuery.isError ? (
                <Alert tone="danger">
                  Gagal memuat ketersediaan ruangan. Silakan coba lagi.
                </Alert>
              ) : availabilityQuery.data ? (
                <SharedRoomScheduleTimeline
                  availability={availabilityQuery.data}
                  onSelectEmptySlot={
                    isMultiDate
                      ? (slot) => {
                          setManualStartTime(slot.start_time.slice(0, 5));
                          setManualEndTime(slot.end_time.slice(0, 5));
                          setSelectionError(null);
                        }
                      : handleSelectEmptySlot
                  }
                  emptySlotHint="Klik untuk memilih slot waktu kegiatan"
                />
              ) : null}

              {isMultiDate && otherDateAvailabilityQuery.isError && (
                <Alert tone="danger">
                  Jadwal tanggal lainnya gagal dimuat.{' '}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void otherDateAvailabilityQuery.refetch()}
                  >
                    Coba lagi
                  </Button>
                </Alert>
              )}

              <Card>
                <div className="org-step2-time-and-items">
                  <div className="org-time-head">
                    <div>
                      <h4 className="org-section-title">
                        {isMultiDate
                          ? `Pilih waktu untuk ${bookingDates.length} tanggal`
                          : `Pilih Waktu Kegiatan (${formatIsoDateId(bookingDate)})`}
                      </h4>
                    </div>
                    <span
                      className={clsx(
                        'org-time-summary-pill',
                        hasValidRange && 'org-time-summary-pill--ready',
                      )}
                    >
                      <Clock size={14} aria-hidden="true" />
                      <span>
                        {hasValidRange
                          ? `${effectiveTimeRange.start} – ${effectiveTimeRange.end}`
                          : 'Jam belum dipilih'}
                      </span>
                    </span>
                  </div>

                  {isMultiDate ? (
                    <p className="org-muted-text">
                      Gunakan jam yang sama untuk semua tanggal. Denah jadwal di
                      atas menampilkan {formatIsoDateId(bookingDate)}.
                    </p>
                  ) : (
                    <div className="pj-type-toggle">
                      <button
                        type="button"
                        className={clsx(
                          'pj-type-toggle__btn',
                          timeInputMode === 'slot' &&
                            'pj-type-toggle__btn--active',
                        )}
                        onClick={() => {
                          setTimeInputMode('slot');
                          setSelectionError(null);
                        }}
                      >
                        Pilih Blok Slot
                      </button>
                      <button
                        type="button"
                        className={clsx(
                          'pj-type-toggle__btn',
                          timeInputMode === 'manual' &&
                            'pj-type-toggle__btn--active',
                        )}
                        onClick={() => {
                          setTimeInputMode('manual');
                          setSelectionError(null);
                        }}
                      >
                        Input Jam Manual
                      </button>
                    </div>
                  )}

                  {effectiveTimeInputMode === 'slot' ? (
                    selectableSlots.length === 0 ? (
                      <Alert tone="info">
                        Tidak ada blok waktu kuliah pada hari ini. Gunakan mode{' '}
                        <strong>Input Jam Manual</strong> untuk memilih jam
                        kegiatan.
                      </Alert>
                    ) : (
                      <>
                        <div className="org-slot-legend" aria-hidden="true">
                          <span className="org-slot-legend__item">
                            <span className="org-slot-legend__dot org-slot-legend__dot--free" />
                            Tersedia
                          </span>
                          <span className="org-slot-legend__item">
                            <span className="org-slot-legend__dot org-slot-legend__dot--selected" />
                            Dipilih
                          </span>
                          <span className="org-slot-legend__item">
                            <span className="org-slot-legend__dot org-slot-legend__dot--taken" />
                            Terisi
                          </span>
                        </div>
                        <div className="pj-slot-picker-grid">
                          {selectableSlots.map((slot) => {
                            const isTaken = occupiedSlotIds.has(slot.id);
                            const isSelected = selectedSlotIds.includes(
                              slot.id,
                            );
                            return (
                              <button
                                key={slot.id}
                                type="button"
                                disabled={isTaken}
                                className={clsx(
                                  'pj-slot-chip',
                                  isSelected && 'pj-slot-chip--selected',
                                  isTaken && 'pj-slot-chip--disabled',
                                )}
                                onClick={() => toggleSlotId(slot.id)}
                              >
                                {slot.start_time} – {slot.end_time}
                              </button>
                            );
                          })}
                        </div>
                      </>
                    )
                  ) : (
                    <div className="org-form-grid">
                      <FormField
                        id="org-step2-start-time"
                        label="Jam Mulai (HH:MM)"
                      >
                        <Input
                          id="org-step2-start-time"
                          type="time"
                          value={manualStartTime}
                          onChange={(e) => {
                            setManualStartTime(e.target.value);
                            setSelectionError(null);
                          }}
                        />
                      </FormField>

                      <FormField
                        id="org-step2-end-time"
                        label="Jam Selesai (HH:MM)"
                      >
                        <Input
                          id="org-step2-end-time"
                          type="time"
                          value={manualEndTime}
                          onChange={(e) => {
                            setManualEndTime(e.target.value);
                            setSelectionError(null);
                          }}
                        />
                      </FormField>
                    </div>
                  )}

                  {effectiveTimeRange.error && selectedSlotIds.length > 0 && (
                    <Alert tone="warning">{effectiveTimeRange.error}</Alert>
                  )}

                  {clientConflicts.length > 0 && (
                    <Alert tone="warning">
                      Rentang jam bertabrakan pada{' '}
                      {formatIsoDateId(
                        clientConflicts[0].target_date ?? bookingDate,
                      )}{' '}
                      dengan jadwal{' '}
                      <strong>
                        {clientConflicts[0].organization_booking?.event_name ??
                          clientConflicts[0].course?.name ??
                          'terdaftar'}
                      </strong>{' '}
                      ({clientConflicts[0].start_time}–
                      {clientConflicts[0].end_time}).
                    </Alert>
                  )}

                  {needsItems && (
                    <ItemSelectionSection
                      hasValidRange={hasValidRange}
                      isLoading={itemAvailabilityQuery.isLoading}
                      isError={itemAvailabilityQuery.isError}
                      onRetry={() => void itemAvailabilityQuery.refetch()}
                      itemSearch={itemSearch}
                      onItemSearchChange={setItemSearch}
                      filteredOptions={filteredItemOptions}
                      itemAvailabilityMap={itemAvailabilityMap}
                      selectedItems={selectedItems}
                      onAddItem={handleAddItem}
                      onUpdateQty={handleUpdateItemQty}
                      onRemoveItem={handleRemoveItem}
                      required={false}
                    />
                  )}

                  {selectionError && (
                    <Alert tone="danger">{selectionError}</Alert>
                  )}

                  <div className="org-action-box__footer org-action-box__footer--split">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setRoomSubStep('room')}
                    >
                      <ArrowLeft size={14} aria-hidden="true" />
                      <span>Kembali ke Denah Ruangan</span>
                    </Button>
                    <div className="org-action-box__footer-right">
                      {!canEnterStep3 && step3BlockerHint && (
                        <span className="org-footer-hint">
                          {step3BlockerHint}
                        </span>
                      )}
                      <Button
                        type="button"
                        variant="primary"
                        disabled={!canEnterStep3}
                        onClick={handleProceedToConfirmation}
                      >
                        <span>Lanjut Konfirmasi Pengajuan</span>
                        <ArrowRight size={15} aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            </div>
          )}

        {/* STEP 2 (MODE BARANG SAJA) */}
        {wizardStep === 2 && !needsRoom && (
          <ItemSelectionSection
            hasValidRange={hasValidRange}
            isLoading={itemAvailabilityQuery.isLoading}
            isError={itemAvailabilityQuery.isError}
            onRetry={() => void itemAvailabilityQuery.refetch()}
            itemSearch={itemSearch}
            onItemSearchChange={setItemSearch}
            filteredOptions={filteredItemOptions}
            itemAvailabilityMap={itemAvailabilityMap}
            selectedItems={selectedItems}
            onAddItem={handleAddItem}
            onUpdateQty={handleUpdateItemQty}
            onRemoveItem={handleRemoveItem}
            required
            basketAction={
              <>
                <Button
                  type="button"
                  variant="primary"
                  disabled={
                    !canEnterStep3 ||
                    itemAvailabilityQuery.isLoading ||
                    itemAvailabilityQuery.isError
                  }
                  onClick={handleProceedToConfirmation}
                >
                  Lanjut ke konfirmasi
                  <ArrowRight size={15} aria-hidden="true" />
                </Button>
                {!canEnterStep3 && step3BlockerHint && (
                  <span className="org-footer-hint">{step3BlockerHint}</span>
                )}
                {selectionError && (
                  <Alert tone="danger">{selectionError}</Alert>
                )}
              </>
            }
          />
        )}

        {/* STEP 3: DETAIL KEGIATAN, DATA OTOMATIS PROFIL & SIMPAN */}
        {wizardStep === 3 && (
          <Card>
            <form
              onSubmit={handleSubmit(onSubmitFinalBooking)}
              className="org-step3-form"
            >
              <div className="rmb-results-context">
                <div className="rmb-results-context__info">
                  <Badge tone="primary">Langkah Terakhir Pengajuan</Badge>
                  <h4 className="rmb-results-context__title">
                    Konfirmasi Data Profil &amp; Detail Kegiatan
                  </h4>
                  <p className="rmb-results-context__desc">
                    Identitas organisasi dan penanggung jawab diambil langsung
                    dari profil akun Anda.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setWizardStep(2)}
                >
                  <ArrowLeft size={14} aria-hidden="true" />
                  <span>Ubah Fasilitas / Jam</span>
                </Button>
              </div>

              {/* 1. Ringkasan Jadwal & Fasilitas */}
              <div className="org-summary-strip">
                <div className="org-summary-tile">
                  <div className="org-summary-tile__head">
                    <Calendar size={14} aria-hidden="true" />
                    <span className="org-meta-item__label">
                      Tanggal &amp; Jam
                    </span>
                  </div>
                  <span className="org-meta-item__value">
                    {isMultiDate
                      ? bookingDates.map(formatIsoDateId).join(' · ')
                      : `${getDayNameFromDate(bookingDate)}, ${formatIsoDateId(bookingDate)}`}
                  </span>
                  <span className="org-muted-text">
                    {effectiveTimeRange.start} – {effectiveTimeRange.end}
                  </span>
                </div>

                <div className="org-summary-tile">
                  <div className="org-summary-tile__head">
                    <Building2 size={14} aria-hidden="true" />
                    <span className="org-meta-item__label">Ruangan</span>
                  </div>
                  {needsRoom && selectedRoom ? (
                    <>
                      <span className="org-meta-item__value">
                        <span className="org-mono">
                          {selectedRoom.shortCode ?? selectedRoom.code}
                        </span>{' '}
                        • {selectedRoom.name}
                      </span>
                      <span className="org-muted-text">
                        {activeBuilding?.name} • Kapasitas{' '}
                        {selectedRoom.capacity} orang
                      </span>
                    </>
                  ) : (
                    <span className="org-meta-item__value">
                      Barang Saja (Tanpa Ruangan)
                    </span>
                  )}
                </div>

                <div className="org-summary-tile">
                  <div className="org-summary-tile__head">
                    <Package size={14} aria-hidden="true" />
                    <span className="org-meta-item__label">
                      Barang Dipinjam ({selectedItems.length})
                    </span>
                  </div>
                  {selectedItems.length === 0 ? (
                    <span className="org-muted-text">
                      Tidak menyertakan barang
                    </span>
                  ) : (
                    <span className="org-meta-item__value">
                      {selectedItems
                        .map((sel) => {
                          const meta = itemAvailabilityMap.get(sel.item_id);
                          return `${meta?.name ?? `Barang #${sel.item_id}`} (${sel.quantity} unit)`;
                        })
                        .join(', ')}
                    </span>
                  )}
                </div>
              </div>

              {/* 2. Form Khusus Data Kegiatan */}
              <div className="org-step3-section">
                <h4 className="org-section-title">Detail Kegiatan</h4>
                <div className="org-form-grid">
                  <FormField
                    id="org-event-name"
                    label="Nama Kegiatan *"
                    error={errors.event_name?.message}
                  >
                    <Input
                      id="org-event-name"
                      placeholder="Contoh: Musyawarah Kerja HIMARPL"
                      {...register('event_name')}
                    />
                  </FormField>

                  {needsRoom && selectedRoom && (
                    <FormField
                      id="org-attendee-count"
                      label={`Jumlah Peserta * (Maks ${selectedRoom.capacity})`}
                      error={errors.attendee_count?.message}
                    >
                      <Input
                        id="org-attendee-count"
                        type="number"
                        min={1}
                        max={selectedRoom.capacity}
                        {...register('attendee_count', { valueAsNumber: true })}
                      />
                    </FormField>
                  )}
                </div>

                <FormField
                  id="org-event-description"
                  label="Deskripsi / Keterangan Acara (Opsional)"
                  error={errors.event_description?.message}
                >
                  <textarea
                    id="org-event-description"
                    className={clsx(
                      'pj-textarea',
                      errors.event_description && 'pj-textarea--error',
                    )}
                    placeholder="Jelaskan susunan singkat atau kebutuhan tambahan kegiatan..."
                    {...register('event_description')}
                  />
                </FormField>
              </div>

              {/* 3. Identitas Otomatis dari Profil (Read-Only) */}
              <div
                className="org-profile-identity-card"
                data-testid="org-profile-identity-card"
              >
                <div className="org-profile-identity-card__head">
                  <span className="org-profile-identity-card__title">
                    <UserCheck size={16} aria-hidden="true" />
                    <span>Identitas Peminjam (Otomatis dari Profil)</span>
                  </span>
                  <Link
                    to="/organisasi/pengaturan-akun"
                    className="org-profile-identity-card__link"
                  >
                    Ubah di Pengaturan Profil
                  </Link>
                </div>

                <div className="org-profile-identity-grid">
                  <div>
                    <span className="org-meta-item__label">
                      Nama Organisasi
                    </span>
                    <div className="org-meta-item__value">
                      {identity.organizationName} ({identity.organizationCode})
                    </div>
                  </div>
                  <div>
                    <span className="org-meta-item__label">
                      Penanggung Jawab (PIC)
                    </span>
                    <div className="org-meta-item__value">
                      {identity.picName}
                    </div>
                  </div>
                  <div>
                    <span className="org-meta-item__label">
                      No. WhatsApp PIC
                    </span>
                    <div className="org-meta-item__value">
                      {identity.picPhone || 'Belum diisi di profil'}
                    </div>
                  </div>
                  <div>
                    <span className="org-meta-item__label">Email Kontak</span>
                    <div className="org-meta-item__value">
                      {identity.contactEmail}
                    </div>
                  </div>
                </div>

                {!identity.isCompleteForBooking && (
                  <Alert tone="warning">
                    <div className="org-inline-banner-row">
                      <span>
                        <AlertTriangle
                          size={14}
                          style={{
                            display: 'inline',
                            verticalAlign: '-2px',
                            marginRight: '6px',
                          }}
                          aria-hidden="true"
                        />
                        Nomor telepon/WhatsApp PIC wajib terisi di Pengaturan
                        Profil sebelum menyimpan pengajuan.
                      </span>
                      <Link to="/organisasi/pengaturan-akun">
                        <Button variant="outline" size="sm">
                          Lengkapi Profil
                        </Button>
                      </Link>
                    </div>
                  </Alert>
                )}
              </div>

              <Alert tone="info">
                <div
                  style={{
                    display: 'flex',
                    gap: '8px',
                    alignItems: 'flex-start',
                  }}
                >
                  <Info size={16} className="shrink-0" aria-hidden="true" />
                  <span>
                    Setelah disimpan, slot ruangan dan stok barang langsung
                    ditahan. Selanjutnya Anda akan diarahkan untuk mengurus
                    dokumen manual (proposal, surat, tanda tangan basah, SIK,
                    dan cap Akademik) lalu mengunggah dokumen final.
                  </span>
                </div>
              </Alert>

              {submitServerError && (
                <Alert tone="danger">{submitServerError}</Alert>
              )}

              <div className="org-action-box__footer org-action-box__footer--split">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSubmitting}
                  onClick={() => setWizardStep(2)}
                >
                  <ArrowLeft size={14} aria-hidden="true" />
                  <span>Kembali</span>
                </Button>
                <div className="org-action-box__footer-right">
                  {!identity.isCompleteForBooking && (
                    <span className="org-footer-hint">
                      Lengkapi No. WhatsApp PIC di Pengaturan Profil.
                    </span>
                  )}
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={isSubmitting || !identity.isCompleteForBooking}
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2
                          size={15}
                          className="pj-spin"
                          aria-hidden="true"
                        />
                        <span>Menyimpan Pengajuan...</span>
                      </>
                    ) : (
                      <>
                        <span>Simpan &amp; Lanjut ke Proses Dokumen</span>
                        <ArrowRight size={15} aria-hidden="true" />
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </form>
          </Card>
        )}
      </motion.div>
    </div>
  );
}
