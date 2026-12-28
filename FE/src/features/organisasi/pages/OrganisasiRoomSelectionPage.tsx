import { EmptyState, ErrorState } from '@/shared/components';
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
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  Info,
  Layers,
  Loader2,
  MapPin,
  Package,
  Plus,
  Search,
  UserCheck,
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
  RoomContactConfirmModal,
  SharedRoomScheduleTimeline,
  buildBookableRooms,
  computeOccupiedRoomIdsForDate,
  computeRoomSessionCountsForDate,
  fetchBackendScheduledCourses,
  fetchBookableRoomsFromApi,
  findBlockConflicts,
  formatIsoDateId,
  getDefaultFloorForBuilding,
  getFloorPlan,
  getIndonesianDayNameFromDate,
  getTodayIsoDate,
  type AvailabilityTimeSlot,
  type BookableBuildingId,
  type BookableRoom,
  type RoomContactProof,
} from '../../../shared/campus-map';
import { useJadwalCourses, useJadwalRooms } from '../../../shared/jadwal';
import {
  Alert,
  Badge,
  BreadcrumbItem,
  BreadcrumbList,
  Button,
  Card,
  FormField,
  DatePicker,
  TimePicker,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../../shared/ui';
import { useCurrentUser, type AuthUser } from '../../auth';
import {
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
  ORG_ROOM_BOOKING_MAX_TIME,
  ORG_ROOM_BOOKING_MIN_TIME,
  createOrganizationBookingSchema,
  type OrganizationBookingFormValues,
} from '../schemas/organisasiRoomLoanSchema';
import { resolveOrgProfileIdentity } from '../utils/orgProfileIdentity';

import { DEFAULT_BOOKING_TIME, getBookingTime } from './bookingTime';

type WizardStep = 1 | 2 | 3;
type FacilityMode = 'room_and_items' | 'room_only' | 'items_only';
type RoomSubStep = 'building' | 'room' | 'schedule';

const EMPTY_ROOMS: BookableRoom[] = [];
const EMPTY_OCCUPIED_ROOMS = new Set<number>();

const FACILITY_MODE_OPTIONS: Record<FacilityMode, string> = {
  room_and_items: 'Ruangan & Barang',
  room_only: 'Ruangan Saja',
  items_only: 'Barang Saja',
};

export function OrganisasiRoomSelectionPage() {
  const live = shouldUseBackendApi();
  const { data } = useCurrentUser(live);
  const user = data;
  return user ? <OrganizationBooking key={user.id} currentUser={user} /> : null;
}

function OrganizationBooking({ currentUser }: { currentUser: AuthUser }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isBackendMode = shouldUseBackendApi();
  const { scheduledCourses } = useJadwalCourses();
  const { rooms: jadwalRooms } = useJadwalRooms();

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
  const [selectedRooms, setSelectedRooms] = useState<BookableRoom[]>([]);
  const [pendingContactRoom, setPendingContactRoom] =
    useState<BookableRoom | null>(null);
  const [contactProofsByRoomId, setContactProofsByRoomId] = useState<
    Record<string, RoomContactProof>
  >({});
  const [isMultiRoomMode, setIsMultiRoomMode] = useState(false);
  const selectedRoom = selectedRooms[0] ?? null;
  const totalSelectedCapacity = useMemo(
    () => selectedRooms.reduce((sum, r) => sum + r.capacity, 0),
    [selectedRooms],
  );
  const selectedRoomIdSet = useMemo(
    () => new Set(selectedRooms.map((r) => r.id)),
    [selectedRooms],
  );
  const [hoveredRoomId, setHoveredRoomId] = useState<string | null>(null);
  const [roomSearch, setRoomSearch] = useState('');
  const [dateSelection, setDateSelection] = useState<string[] | null>(null);
  const today = getTodayIsoDate();
  const bookingDates = useMemo(
    () => dateSelection ?? [today],
    [dateSelection, today],
  );
  const bookingDate = bookingDates[0] ?? '';
  const isMultiDate = bookingDates.length > 1;
  const [activeScheduleDate, setActiveScheduleDate] = useState<string>('');
  const viewedScheduleDate = bookingDates.includes(activeScheduleDate)
    ? activeScheduleDate
    : bookingDate;
  const [perDateCustomMode, setPerDateCustomMode] = useState(false);
  const [perDateTimes, setPerDateTimes] = useState<
    Record<string, { start: string; end: string }>
  >({});

  // Waktu kegiatan & barang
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
    queryKey: ['organisasi', 'bookable-rooms', 'v3', jadwalRooms],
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
      F: allRooms.filter((r) => r.buildingId === 'F').length,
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

  const bookableFloorRooms = useMemo(
    () => floorRooms.filter((r) => !r.learningOnly),
    [floorRooms],
  );

  const allFloorRoomsSelected = useMemo(
    () =>
      bookableFloorRooms.length > 0 &&
      bookableFloorRooms.every((r) => selectedRoomIdSet.has(r.id)),
    [bookableFloorRooms, selectedRoomIdSet],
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

  const floorLabelMap = useMemo(() => {
    const map: Record<string, string> = {};
    if (!activeBuilding) return map;
    for (const f of activeBuilding.floors) {
      const count = buildingRooms.filter(
        (r) => r.floor === f.floorNumber,
      ).length;
      map[String(f.floorNumber)] = `Lantai ${f.floorNumber} (${count} Ruang)`;
    }
    return map;
  }, [activeBuilding, buildingRooms]);

  const occupiedFloorRoomsCount = useMemo(
    () =>
      floorRooms.filter(
        (room) =>
          (roomSessionCountById.get(room.id) ?? 0) > 0 ||
          (room.jadwalRoomId !== undefined &&
            occupiedRoomIds.has(room.jadwalRoomId)),
      ).length,
    [floorRooms, roomSessionCountById, occupiedRoomIds],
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
    Boolean(selectedRoom && resolvedRoomId && viewedScheduleDate);
  const availabilityQuery = useQuery({
    queryKey: ORGANISASI_QUERY_KEYS.roomAvailability(
      resolvedRoomId,
      viewedScheduleDate,
    ),
    queryFn: () => fetchOrgRoomAvailability(roomSummary, viewedScheduleDate),
    enabled: shouldFetchRoomAvailability,
  });
  const otherDatesForAvailability = useMemo(
    () => bookingDates.filter((d) => d !== viewedScheduleDate),
    [bookingDates, viewedScheduleDate],
  );
  const otherDateAvailabilityQuery = useQuery({
    queryKey: [
      'organisasi',
      'room-availability',
      resolvedRoomId,
      'additional-dates',
      ...otherDatesForAvailability,
    ],
    queryFn: () =>
      Promise.all(
        otherDatesForAvailability.map(async (date) => {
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

  const blocks = useMemo(
    () => availabilityQuery.data?.blocks ?? [],
    [availabilityQuery.data],
  );

  const effectiveTimeInputMode = 'manual' as const;

  const effectiveTimeRange = useMemo(
    () => getBookingTime(needsRoom, manualStartTime, manualEndTime),
    [needsRoom, manualStartTime, manualEndTime],
  );

  const hasValidRange = useMemo(() => {
    if (
      bookingDate < getTodayIsoDate() ||
      !/^\d{4}-\d{2}-\d{2}$/.test(bookingDate)
    ) {
      return false;
    }
    const isWithinRoomBounds = (start: string, end: string) =>
      !needsRoom ||
      (start >= ORG_ROOM_BOOKING_MIN_TIME &&
        start <= ORG_ROOM_BOOKING_MAX_TIME &&
        end >= ORG_ROOM_BOOKING_MIN_TIME &&
        end <= ORG_ROOM_BOOKING_MAX_TIME);

    if (isMultiDate && perDateCustomMode) {
      return bookingDates.every((d) => {
        const entry = perDateTimes[d] ?? {
          start: manualStartTime,
          end: manualEndTime,
        };
        return (
          /^\d{2}:\d{2}$/.test(entry.start) &&
          /^\d{2}:\d{2}$/.test(entry.end) &&
          entry.end > entry.start &&
          isWithinRoomBounds(entry.start, entry.end)
        );
      });
    }
    return (
      /^\d{2}:\d{2}$/.test(effectiveTimeRange.start) &&
      /^\d{2}:\d{2}$/.test(effectiveTimeRange.end) &&
      effectiveTimeRange.end > effectiveTimeRange.start &&
      isWithinRoomBounds(effectiveTimeRange.start, effectiveTimeRange.end)
    );
  }, [
    bookingDate,
    bookingDates,
    isMultiDate,
    needsRoom,
    perDateCustomMode,
    perDateTimes,
    manualStartTime,
    manualEndTime,
    effectiveTimeRange.start,
    effectiveTimeRange.end,
  ]);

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
    needsRoom && selectedRooms.length > 0 ? totalSelectedCapacity : null;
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
      time_slot_ids: [],
      start_time: effectiveTimeRange.start || manualStartTime,
      end_time: effectiveTimeRange.end || manualEndTime,
      attendee_count:
        selectedRooms.length > 0 ? Math.min(30, totalSelectedCapacity) : null,
      notes: '',
    },
  });

  useEffect(() => {
    setValue('booking_date', bookingDate);
    setValue('time_input_mode', effectiveTimeInputMode);
    setValue('time_slot_ids', []);
    setValue('start_time', effectiveTimeRange.start || manualStartTime);
    setValue('end_time', effectiveTimeRange.end || manualEndTime);
    if (needsRoom && selectedRooms.length > 0) {
      setValue('attendee_count', Math.min(30, totalSelectedCapacity));
    } else {
      setValue('attendee_count', null);
    }
  }, [
    bookingDate,
    effectiveTimeInputMode,
    effectiveTimeRange.start,
    effectiveTimeRange.end,
    manualStartTime,
    manualEndTime,
    needsRoom,
    selectedRooms.length,
    totalSelectedCapacity,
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
      setRoomSearch('');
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
    setRoomSearch('');
    setRoomSubStep('room');
  }

  function commitSelectRoom(room: BookableRoom) {
    setSelectionError(null);

    if (isMultiRoomMode) {
      setSelectedRooms((prev) =>
        prev.some((r) => r.id === room.id)
          ? prev.filter((r) => r.id !== room.id)
          : [...prev, room],
      );
      return;
    }

    setSelectedRooms((prev) =>
      prev.some((r) => r.id === room.id) ? prev : [...prev, room],
    );
    setRoomSubStep('schedule');
  }

  function handleSelectRoom(room: BookableRoom) {
    if (room.learningOnly) return;
    if (
      room.requiresContactPopup &&
      !selectedRoomIdSet.has(room.id) &&
      !contactProofsByRoomId[room.id]
    ) {
      setPendingContactRoom(room);
      return;
    }
    commitSelectRoom(room);
  }

  function handleMarqueeSelectRooms(rooms: BookableRoom[]) {
    const bookable = rooms.filter((r) => !r.learningOnly);
    if (bookable.length === 0) return;

    setIsMultiRoomMode(true);
    setSelectionError(null);

    const nextAdded = bookable.filter((r) => !selectedRoomIdSet.has(r.id));
    if (nextAdded.length > 0) {
      setSelectedRooms((prev) => {
        const existingIds = new Set(prev.map((r) => r.id));
        const uniqueNew = nextAdded.filter((r) => !existingIds.has(r.id));
        return uniqueNew.length > 0 ? [...prev, ...uniqueNew] : prev;
      });
      toast.success(`${nextAdded.length} ruangan ditambahkan ke pilihan.`);
    }
  }

  function handleToggleBlockFloor() {
    if (bookableFloorRooms.length === 0) return;

    setIsMultiRoomMode(true);
    setSelectionError(null);

    if (allFloorRoomsSelected) {
      const floorIds = new Set(bookableFloorRooms.map((r) => r.id));
      setSelectedRooms((prev) => prev.filter((r) => !floorIds.has(r.id)));
      return;
    }

    const nextAdded = bookableFloorRooms.filter(
      (r) => !selectedRoomIdSet.has(r.id),
    );
    if (nextAdded.length > 0) {
      setSelectedRooms((prev) => {
        const existingIds = new Set(prev.map((r) => r.id));
        const uniqueNew = nextAdded.filter((r) => !existingIds.has(r.id));
        return uniqueNew.length > 0 ? [...prev, ...uniqueNew] : prev;
      });
      toast.success(
        `${nextAdded.length} ruangan di Lantai ${selectedFloor} diblok sekaligus.`,
      );
    }
  }

  function handleRemoveRoomOnFloorPlan(roomId: string) {
    setSelectedRooms((prev) => prev.filter((r) => r.id !== roomId));
  }

  function handleClearSelectedRooms() {
    setSelectedRooms([]);
  }

  function handleRemoveRoom(roomId: string) {
    setSelectedRooms((prev) =>
      prev.length > 1 ? prev.filter((r) => r.id !== roomId) : prev,
    );
  }

  function handleSelectEmptySlot(slot: AvailabilityTimeSlot) {
    const start = slot.start_time.slice(0, 5);
    const end = slot.end_time.slice(0, 5);
    if (isMultiDate && perDateCustomMode) {
      setPerDateTimes((prev) => ({
        ...prev,
        [viewedScheduleDate]: { start, end },
      }));
    } else {
      setManualStartTime(start);
      setManualEndTime(end);
    }
    setSelectionError(null);
    toast.success(
      `Jam ${start}–${end} dipilih${isMultiDate && perDateCustomMode ? ` untuk ${formatIsoDateId(viewedScheduleDate)}` : ''}.`,
    );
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
    if (needsItems && selectedItems.length === 0) {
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

    if (needsItems && selectedItems.length === 0) {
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
      const resolveRoomBackendId = (r: BookableRoom): number | null => {
        if (r.backendRoomId) return r.backendRoomId;
        if (isBackendMode)
          throw new Error(
            'ID ruangan tidak tersedia. Muat ulang daftar ruangan.',
          );
        const idx = fallbackRooms.findIndex((item) => item.id === r.id);
        return idx >= 0 ? idx + 1 : null;
      };
      const resolvedRoomIds = needsRoom
        ? selectedRooms
            .map(resolveRoomBackendId)
            .filter((id): id is number => id !== null)
        : [];
      const roomSummaries = needsRoom
        ? selectedRooms.map((r) => ({
            id: resolveRoomBackendId(r) ?? 1,
            code: r.code,
            short_code: r.shortCode ?? null,
            name: r.name,
            floor: r.floor,
            capacity: r.capacity,
            room_type: r.category,
            building_name: `Gedung ${r.buildingId}`,
          }))
        : [];
      const dateSchedulesPayload =
        isMultiDate && perDateCustomMode
          ? bookingDates.map((d) => {
              const times = perDateTimes[d] ?? {
                start: manualStartTime,
                end: manualEndTime,
              };
              return {
                booking_date: d,
                start_time: times.start,
                end_time: times.end,
              };
            })
          : undefined;

      const created = await submitOrganizationRoomLoan({
        room_id: needsRoom ? resolvedRoomId : null,
        room_ids: resolvedRoomIds.length > 1 ? resolvedRoomIds : undefined,
        event_name: values.event_name,
        organization_name: identity.organizationName,
        pic_name: identity.picName,
        pic_phone: identity.picPhone,
        event_description: values.event_description || undefined,
        booking_date: bookingDate,
        booking_dates: isMultiDate ? bookingDates : undefined,
        date_schedules: dateSchedulesPayload,
        time_input_mode: effectiveTimeInputMode,
        time_slot_ids: undefined,
        start_time:
          dateSchedulesPayload?.[0]?.start_time ?? effectiveTimeRange.start,
        end_time: dateSchedulesPayload?.[0]?.end_time ?? effectiveTimeRange.end,
        attendee_count:
          needsRoom && selectedRoom ? (values.attendee_count ?? 1) : null,
        items: itemsPayload,
        room_summary: roomSummaries[0] ?? null,
        room_summaries: roomSummaries.length > 0 ? roomSummaries : undefined,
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
          queryKey: ['organisasi', 'item-availability'],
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
    (!needsItems || selectedItems.length > 0);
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
            : needsItems && selectedItems.length === 0
              ? 'Pilih minimal 1 barang untuk melanjutkan.'
              : null;
  const facilityStepItems: Array<{
    key: RoomSubStep;
    title: string;
    disabled: boolean;
    active: boolean;
  }> = needsRoom
    ? [
        {
          key: 'building',
          title: 'Gedung',
          disabled: false,
          active: roomSubStep === 'building',
        },
        {
          key: 'room',
          title: 'Ruangan',
          disabled: !selectedBuildingId,
          active: roomSubStep === 'room',
        },
        {
          key: 'schedule',
          title: needsItems ? 'Jam & perlengkapan' : 'Jam ruangan',
          disabled: !selectedRoom,
          active: roomSubStep === 'schedule',
        },
      ]
    : [
        {
          key: 'building',
          title: 'Barang',
          disabled: false,
          active: true,
        },
      ];

  return (
    <div className="org-page org-booking">
      <header className="org-booking-heading">
        <div className="org-page-header__copy">
          <span className="org-page-header__eyebrow">
            Portal Organisasi / Ormawa
          </span>
          <h1 className="org-page-header__title">Ajukan Peminjaman</h1>
          <p className="org-page-header__desc">
            Pesan ruangan dan perlengkapan untuk kegiatan{' '}
            {identity.organizationName}.
          </p>
        </div>
        <div className="org-page-header__actions">
          <Link
            className="org-workflow-nav-pill org-booking-status-link"
            to="/organisasi/pengajuan"
          >
            <ClipboardList size={16} strokeWidth={1.9} aria-hidden="true" />
            <span>Status Pengajuan</span>
            {pendingActionCount > 0 && (
              <Badge tone="warning">{pendingActionCount}</Badge>
            )}
          </Link>
        </div>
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

      <nav
        aria-label="Tahapan Pengajuan Ormawa"
        className="org-booking-steps"
        data-tour="org-stepper"
      >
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
                      {facilityStepItems.map((item, subStep) => (
                        <BreadcrumbItem key={item.title}>
                          {subStep > 0 && (
                            <ChevronRight size={12} aria-hidden="true" />
                          )}
                          <button
                            type="button"
                            className="org-facility-progress__btn"
                            aria-current={item.active ? 'step' : undefined}
                            disabled={item.disabled}
                            onClick={() => {
                              if (!needsRoom || item.disabled || item.active)
                                return;
                              setRoomSubStep(item.key);
                              setSelectionError(null);
                            }}
                          >
                            {item.title}
                          </button>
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
                <ErrorState
                  title="Daftar ruangan gagal dimuat"
                  onRetry={() => void roomCatalogQuery.refetch()}
                  isRetrying={roomCatalogQuery.isFetching}
                />
              ) : roomCatalogQuery.isPending ? (
                <p role="status">Memuat daftar ruangan…</p>
              ) : (
                <EmptyState title="Belum ada ruangan yang dapat dipinjam" />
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
              <div className="pj-occupancy-bar">
                <div className="pj-occupancy-bar__left">
                  <span className="pj-occupancy-bar__icon" aria-hidden="true">
                    <Layers size={16} />
                  </span>
                  <div className="pj-occupancy-bar__text">
                    <span className="pj-occupancy-bar__title">
                      Okupansi {activeBuilding.name} — Lantai {selectedFloor}
                    </span>
                    <span className="pj-occupancy-bar__sub">
                      {floorRooms.length} ruangan pada lantai ini • klik ruangan
                      atau seret area pada denah untuk memblok beberapa ruangan
                    </span>
                  </div>
                </div>
                <div className="rmb-occupancy-panel__badges">
                  <Badge tone="accent">
                    <Clock
                      size={12}
                      style={{ marginRight: '4px' }}
                      aria-hidden="true"
                    />
                    {occupiedFloorRoomsCount} Terpakai
                  </Badge>
                  <Badge tone="success">
                    <CheckCircle2
                      size={12}
                      style={{ marginRight: '4px' }}
                      aria-hidden="true"
                    />
                    {Math.max(0, floorRooms.length - occupiedFloorRoomsCount)}{' '}
                    Bebas
                  </Badge>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setRoomSubStep('building')}
                  >
                    <ArrowLeft size={14} aria-hidden="true" />
                    <span>Ganti Gedung</span>
                  </Button>
                </div>
              </div>

              <div
                className="org-multi-room-toolbar"
                role="region"
                aria-label="Kontrol pilih banyak ruangan"
              >
                <div className="org-multi-room-toolbar__actions">
                  <Button
                    type="button"
                    variant={isMultiRoomMode ? 'primary' : 'outline'}
                    size="sm"
                    aria-pressed={isMultiRoomMode}
                    onClick={() => setIsMultiRoomMode((prev) => !prev)}
                  >
                    <Layers size={14} aria-hidden="true" />
                    <span>Mode Multi-Ruang</span>
                  </Button>
                  <Button
                    type="button"
                    variant={allFloorRoomsSelected ? 'secondary' : 'outline'}
                    size="sm"
                    disabled={bookableFloorRooms.length === 0}
                    onClick={handleToggleBlockFloor}
                  >
                    <CheckCircle2 size={14} aria-hidden="true" />
                    <span>
                      {allFloorRoomsSelected
                        ? `Batal Blok Lantai ${selectedFloor}`
                        : `Blok Semua Lantai ${selectedFloor} (${bookableFloorRooms.length})`}
                    </span>
                  </Button>
                </div>
                <span className="org-multi-room-toolbar__hint">
                  Seret area pada denah untuk memblok beberapa ruangan
                  sekaligus.
                </span>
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
                  selectedRoomIds={selectedRoomIdSet}
                  hoveredRoomId={hoveredRoomId}
                  onHoverRoom={setHoveredRoomId}
                  onSelectRoom={handleSelectRoom}
                  onDeselectRoom={(room) =>
                    handleRemoveRoomOnFloorPlan(room.id)
                  }
                  onOpenBooking={handleSelectRoom}
                  enableMarqueeSelect={true}
                  onMarqueeSelectRooms={handleMarqueeSelectRooms}
                  multiSelectMode={isMultiRoomMode}
                  hideSelectedBar={true}
                  headerControls={
                    <div className="rmb-floorplan-card__controls">
                      <div className="rmb-floorplan-search-wrap">
                        <Search
                          size={15}
                          className="rmb-search-wrap__icon"
                          aria-hidden="true"
                        />
                        <Input
                          aria-label="Cari ruangan organisasi"
                          placeholder="Cari kode atau nama ruang"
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
                            <X size={13} aria-hidden="true" />
                          </button>
                        )}
                        {roomSearch.trim() !== '' && (
                          <div
                            className="rmb-floorplan-search-results"
                            role="listbox"
                            aria-label="Hasil pencarian ruangan"
                          >
                            {filteredFloorRooms.length === 0 ? (
                              <EmptyState
                                title="Ruangan tidak ditemukan"
                                className="py-4"
                              />
                            ) : (
                              filteredFloorRooms.map((room) => (
                                <button
                                  key={room.id}
                                  type="button"
                                  disabled={Boolean(room.learningOnly)}
                                  className="rmb-floorplan-search-result-btn"
                                  onClick={() => handleSelectRoom(room)}
                                >
                                  <span>
                                    <strong className="org-mono">
                                      {room.shortCode ?? room.code}
                                    </strong>{' '}
                                    — {room.name}
                                  </span>
                                  <span className="rmb-floorplan-search-result-meta">
                                    {room.learningOnly
                                      ? 'Khusus Pembelajaran'
                                      : selectedRoomIdSet.has(room.id)
                                        ? `Terpilih • Lt. ${room.floor}`
                                        : `Lt. ${room.floor}`}
                                  </span>
                                </button>
                              ))
                            )}
                          </div>
                        )}
                      </div>

                      <Select
                        items={floorLabelMap}
                        value={String(selectedFloor)}
                        onValueChange={(nextVal) => {
                          if (!nextVal) return;
                          setSelectedFloor(Number(nextVal));
                          setRoomSearch('');
                        }}
                      >
                        <SelectTrigger
                          aria-label="Pilih lantai gedung"
                          className="pj-select-trigger pj-select-trigger--floor"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {activeBuilding.floors.map((f) => {
                            const floorCount = buildingRooms.filter(
                              (r) => r.floor === f.floorNumber,
                            ).length;
                            return (
                              <SelectItem
                                key={f.floorNumber}
                                value={String(f.floorNumber)}
                              >
                                Lantai {f.floorNumber} ({floorCount} Ruang)
                              </SelectItem>
                            );
                          })}
                        </SelectContent>
                      </Select>
                    </div>
                  }
                />
              )}

              {(isMultiRoomMode || selectedRooms.length > 0) && (
                <section
                  className="org-multi-room-tray"
                  role="region"
                  aria-label="Ruangan terpilih"
                >
                  <div className="org-multi-room-tray__head">
                    <div
                      className="org-multi-room-tray__summary"
                      aria-live="polite"
                    >
                      <Badge tone="primary">
                        {selectedRooms.length} Ruangan Terpilih
                      </Badge>
                      <span className="org-muted-text">
                        Total kapasitas {totalSelectedCapacity} kursi
                      </span>
                    </div>
                    <div className="org-multi-room-tray__actions">
                      {selectedRooms.length > 0 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={handleClearSelectedRooms}
                        >
                          <span>Reset Pilihan</span>
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        disabled={selectedRooms.length === 0}
                        onClick={() => {
                          setIsMultiRoomMode(false);
                          setRoomSubStep('schedule');
                        }}
                      >
                        <span>
                          Lanjut Atur Jam ({selectedRooms.length} Ruangan)
                        </span>
                        <ArrowRight size={14} aria-hidden="true" />
                      </Button>
                    </div>
                  </div>

                  {selectedRooms.length > 0 ? (
                    <div className="org-multi-room-chips">
                      {selectedRooms.map((r) => (
                        <span key={r.id} className="org-multi-room-chip">
                          <span className="org-mono">
                            {r.shortCode ?? r.code}
                          </span>{' '}
                          — {r.name}
                          <button
                            type="button"
                            className="org-multi-room-chip__remove"
                            aria-label={`Hapus ${r.name}`}
                            onClick={() => handleRemoveRoomOnFloorPlan(r.id)}
                          >
                            <X size={11} aria-hidden="true" />
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="org-multi-room-tray__empty">
                      Klik ruangan pada denah, seret area untuk memblok beberapa
                      ruangan, atau gunakan tombol Blok Semua Lantai.
                    </p>
                  )}
                </section>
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
                  <div className="org-room-summary-card__top">
                    <div className="org-room-summary-card__left">
                      <span
                        className="org-room-summary-card__icon"
                        aria-hidden="true"
                      >
                        <Building2 size={20} />
                      </span>
                      <div className="org-room-summary-card__info">
                        <div className="org-room-summary-card__badges">
                          <Badge tone="primary">
                            {selectedRooms.length > 1
                              ? `${selectedRooms.length} Ruangan Terpilih`
                              : (selectedRoom.shortCode ?? selectedRoom.code)}
                          </Badge>
                          <Badge tone="secondary">
                            Total kapasitas {totalSelectedCapacity} kursi
                          </Badge>
                        </div>
                        <h4 className="org-room-summary-card__title">
                          {selectedRooms.length > 1
                            ? selectedRooms
                                .map((r) => r.shortCode ?? r.code)
                                .join(', ')
                            : selectedRoom.name}
                        </h4>
                        <span className="org-room-summary-card__sub">
                          {activeBuilding?.name} • Lantai {selectedRoom.floor}
                        </span>
                      </div>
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
                          <DatePicker
                            id="org-booking-date"
                            minDate={getTodayIsoDate()}
                            value={bookingDate}
                            className="pj-date-picker"
                            onChange={(nextDate) => {
                              setDateSelection(nextDate ? [nextDate] : []);
                            }}
                          />
                        </div>
                      )}

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setIsMultiRoomMode(true);
                          setRoomSubStep('room');
                        }}
                      >
                        <Plus size={14} aria-hidden="true" />
                        <span>Tambah / Ganti Ruangan</span>
                      </Button>
                    </div>
                  </div>

                  {selectedRooms.length > 0 && (
                    <div className="org-multi-room-chips">
                      {selectedRooms.map((r) => (
                        <span key={r.id} className="org-multi-room-chip">
                          <span className="org-mono">
                            {r.shortCode ?? r.code}
                          </span>{' '}
                          — {r.name}
                          {selectedRooms.length > 1 && (
                            <button
                              type="button"
                              className="org-multi-room-chip__remove"
                              aria-label={`Hapus ${r.name}`}
                              onClick={() => handleRemoveRoom(r.id)}
                            >
                              <X size={11} aria-hidden="true" />
                            </button>
                          )}
                        </span>
                      ))}
                    </div>
                  )}

                  {selectedRooms.some((r) => Boolean(r.bookingNote)) && (
                    <div style={{ marginTop: 'var(--space-3)' }}>
                      <Alert tone="warning" title="Catatan Peminjaman Ruangan">
                        {selectedRooms
                          .filter((r) => Boolean(r.bookingNote))
                          .map((r) => {
                            const proof = contactProofsByRoomId[r.id];
                            return proof
                              ? `${r.name}: ${r.bookingNote} (Bukti terlampir: ${proof.file.name})`
                              : `${r.name}: ${r.bookingNote}`;
                          })
                          .join(' • ')}
                      </Alert>
                    </div>
                  )}
                </div>
              </Card>

              {isMultiDate && (
                <div className="org-date-switcher">
                  <span className="org-date-switcher__label">
                    Jadwal Tanggal
                  </span>
                  <div className="org-date-switcher__pills">
                    {bookingDates.map((d, idx) => (
                      <button
                        key={d}
                        type="button"
                        className={clsx(
                          'org-date-switcher__pill',
                          viewedScheduleDate === d &&
                            'org-date-switcher__pill--active',
                        )}
                        onClick={() => setActiveScheduleDate(d)}
                      >
                        Hari {idx + 1}: {formatIsoDateId(d)}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {availabilityQuery.isLoading ? (
                <Card>
                  <div className="org-loading-box">
                    <Loader2 size={18} className="pj-spin" aria-hidden="true" />
                    <span>Memuat jadwal efektif ruangan...</span>
                  </div>
                </Card>
              ) : availabilityQuery.isError ? (
                <ErrorState
                  title="Ketersediaan ruangan gagal dimuat"
                  onRetry={() => void availabilityQuery.refetch()}
                  isRetrying={availabilityQuery.isFetching}
                />
              ) : availabilityQuery.data ? (
                <SharedRoomScheduleTimeline
                  availability={availabilityQuery.data}
                  legendTypes={[
                    'permanent',
                    'organization',
                    'organization_pending',
                    'empty',
                  ]}
                  hideSks
                  onSelectEmptySlot={handleSelectEmptySlot}
                  emptySlotHint="Klik untuk memilih rentang waktu kegiatan"
                  leftSlot={
                    <Card className="org-time-picker-card">
                      <div className="org-time-picker-card__head">
                        <div className="org-time-picker-card__title-group">
                          <span
                            className="org-time-picker-card__icon"
                            aria-hidden="true"
                          >
                            <Clock size={18} />
                          </span>
                          <div>
                            <h4 className="org-section-title">
                              {isMultiDate
                                ? `Pilih Waktu untuk ${bookingDates.length} Tanggal`
                                : 'Pilih Waktu Peminjaman'}
                            </h4>
                            <p className="org-muted-text org-time-picker-card__sub">
                              {isMultiDate
                                ? 'Atur jam yang sama atau berbeda untuk setiap hari kegiatan.'
                                : `${formatIsoDateId(bookingDate)} • Tentukan jam mulai & selesai.`}
                            </p>
                          </div>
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
                              ? isMultiDate && perDateCustomMode
                                ? `${bookingDates.length} jadwal kustom`
                                : `${effectiveTimeRange.start} – ${effectiveTimeRange.end} WIB`
                              : 'Jam belum valid'}
                          </span>
                        </span>
                      </div>

                      {isMultiDate && (
                        <div className="pj-type-toggle">
                          <button
                            type="button"
                            className={clsx(
                              'pj-type-toggle__btn',
                              !perDateCustomMode &&
                                'pj-type-toggle__btn--active',
                            )}
                            onClick={() => setPerDateCustomMode(false)}
                          >
                            Jam Sama Semua Tanggal
                          </button>
                          <button
                            type="button"
                            className={clsx(
                              'pj-type-toggle__btn',
                              perDateCustomMode &&
                                'pj-type-toggle__btn--active',
                            )}
                            onClick={() => setPerDateCustomMode(true)}
                          >
                            Jam Berbeda Per Tanggal
                          </button>
                        </div>
                      )}

                      {isMultiDate && perDateCustomMode ? (
                        <div className="org-per-date-times">
                          {bookingDates.map((d, idx) => {
                            const rowTime = perDateTimes[d] ?? {
                              start: manualStartTime,
                              end: manualEndTime,
                            };
                            return (
                              <div key={d} className="org-per-date-row">
                                <span className="org-per-date-row__date">
                                  <Calendar size={14} aria-hidden="true" />
                                  <span>
                                    Hari {idx + 1} • {formatIsoDateId(d)}
                                  </span>
                                </span>
                                <FormField
                                  id={`org-start-${d}`}
                                  label="Jam Mulai (HH:MM)"
                                >
                                  <TimePicker
                                    id={`org-start-${d}`}
                                    ariaLabel={`Jam Mulai ${d}`}
                                    minTime={ORG_ROOM_BOOKING_MIN_TIME}
                                    maxTime={ORG_ROOM_BOOKING_MAX_TIME}
                                    minuteStep={1}
                                    value={rowTime.start}
                                    onChange={(nextStart) => {
                                      setPerDateTimes((prev) => ({
                                        ...prev,
                                        [d]: { ...rowTime, start: nextStart },
                                      }));
                                      setSelectionError(null);
                                    }}
                                  />
                                </FormField>
                                <FormField
                                  id={`org-end-${d}`}
                                  label="Jam Selesai (HH:MM)"
                                >
                                  <TimePicker
                                    id={`org-end-${d}`}
                                    ariaLabel={`Jam Selesai ${d}`}
                                    minTime={ORG_ROOM_BOOKING_MIN_TIME}
                                    maxTime={ORG_ROOM_BOOKING_MAX_TIME}
                                    minuteStep={1}
                                    value={rowTime.end}
                                    onChange={(nextEnd) => {
                                      setPerDateTimes((prev) => ({
                                        ...prev,
                                        [d]: { ...rowTime, end: nextEnd },
                                      }));
                                      setSelectionError(null);
                                    }}
                                  />
                                </FormField>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="org-time-picker-surface">
                          <div className="org-form-grid">
                            <FormField
                              id="org-step2-start-time"
                              label="Jam Mulai (HH:MM)"
                            >
                              <TimePicker
                                id="org-step2-start-time"
                                ariaLabel="Jam Mulai (HH:MM)"
                                minTime={ORG_ROOM_BOOKING_MIN_TIME}
                                maxTime={ORG_ROOM_BOOKING_MAX_TIME}
                                minuteStep={1}
                                value={manualStartTime}
                                onChange={(nextStart) => {
                                  setManualStartTime(nextStart);
                                  setSelectionError(null);
                                }}
                              />
                            </FormField>

                            <FormField
                              id="org-step2-end-time"
                              label="Jam Selesai (HH:MM)"
                            >
                              <TimePicker
                                id="org-step2-end-time"
                                ariaLabel="Jam Selesai (HH:MM)"
                                minTime={ORG_ROOM_BOOKING_MIN_TIME}
                                maxTime={ORG_ROOM_BOOKING_MAX_TIME}
                                minuteStep={1}
                                value={manualEndTime}
                                onChange={(nextEnd) => {
                                  setManualEndTime(nextEnd);
                                  setSelectionError(null);
                                }}
                              />
                            </FormField>
                          </div>
                          <p className="org-time-picker-surface__hint">
                            Waktu peminjaman ruangan dibatasi pukul{' '}
                            {ORG_ROOM_BOOKING_MIN_TIME}–
                            {ORG_ROOM_BOOKING_MAX_TIME} WIB. Bandingkan langsung
                            dengan panel Timeline Jam Nyata di sebelah kanan
                            agar tidak bentrok dengan jadwal terdaftar.
                          </p>
                        </div>
                      )}

                      {effectiveTimeRange.error &&
                        !(isMultiDate && perDateCustomMode) && (
                          <Alert tone="warning">
                            {effectiveTimeRange.error}
                          </Alert>
                        )}

                      {clientConflicts.length > 0 && (
                        <Alert tone="warning">
                          Rentang jam bertabrakan pada{' '}
                          {formatIsoDateId(
                            clientConflicts[0].target_date ?? bookingDate,
                          )}{' '}
                          dengan jadwal{' '}
                          <strong>
                            {clientConflicts[0].organization_booking
                              ?.event_name ??
                              clientConflicts[0].course?.name ??
                              'terdaftar'}
                          </strong>{' '}
                          ({clientConflicts[0].start_time}–
                          {clientConflicts[0].end_time}).
                        </Alert>
                      )}

                      {!needsItems && (
                        <>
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
                              </Button>
                            </div>
                          </div>
                        </>
                      )}
                    </Card>
                  }
                />
              ) : null}

              {isMultiDate && otherDateAvailabilityQuery.isError && (
                <ErrorState
                  title="Jadwal tanggal lainnya gagal dimuat"
                  onRetry={() => void otherDateAvailabilityQuery.refetch()}
                  isRetrying={otherDateAvailabilityQuery.isFetching}
                />
              )}

              {needsItems && (
                <>
                  {selectionError && (
                    <Alert tone="danger">{selectionError}</Alert>
                  )}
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
                    required={true}
                    basketAction={
                      <>
                        <Button
                          type="button"
                          variant="primary"
                          disabled={!canEnterStep3}
                          onClick={handleProceedToConfirmation}
                        >
                          <span>Lanjut Konfirmasi Pengajuan</span>
                          <ArrowRight size={15} aria-hidden="true" />
                        </Button>
                        {!canEnterStep3 && step3BlockerHint && (
                          <span className="org-footer-hint">
                            {step3BlockerHint}
                          </span>
                        )}
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setRoomSubStep('room')}
                        >
                          <ArrowLeft size={14} aria-hidden="true" />
                          <span>Kembali ke Denah Ruangan</span>
                        </Button>
                      </>
                    }
                  />
                </>
              )}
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
                      : (() => {
                          const dayLabel =
                            getIndonesianDayNameFromDate(bookingDate);
                          const formattedDate = formatIsoDateId(bookingDate);
                          return dayLabel
                            ? `${dayLabel}, ${formattedDate}`
                            : formattedDate;
                        })()}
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
                  {needsRoom && selectedRooms.length > 0 ? (
                    <>
                      <span className="org-meta-item__value">
                        {selectedRooms.length > 1
                          ? selectedRooms
                              .map((r) => r.shortCode ?? r.code)
                              .join(', ')
                          : `${selectedRoom?.shortCode ?? selectedRoom?.code} • ${selectedRoom?.name}`}
                      </span>
                      <span className="org-muted-text">
                        {activeBuilding?.name} • Total kapasitas{' '}
                        {totalSelectedCapacity} orang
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

                  {needsRoom && selectedRooms.length > 0 && (
                    <FormField
                      id="org-attendee-count"
                      label={`Jumlah Peserta * (Maks ${totalSelectedCapacity})`}
                      error={errors.attendee_count?.message}
                    >
                      <Input
                        id="org-attendee-count"
                        type="number"
                        min={1}
                        max={totalSelectedCapacity}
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

      <RoomContactConfirmModal
        room={pendingContactRoom}
        onCancel={() => setPendingContactRoom(null)}
        onConfirm={(room, proof) => {
          setContactProofsByRoomId((prev) => ({ ...prev, [room.id]: proof }));
          setPendingContactRoom(null);
          commitSelectRoom(room);
        }}
      />
    </div>
  );
}
