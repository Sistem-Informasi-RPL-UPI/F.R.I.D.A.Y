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
  Clock,
  Info,
  Layers,
  Loader2,
  MapPin,
  Minus,
  Package,
  Plus,
  Search,
  Trash2,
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
  Button,
  Card,
  FormField,
  Input,
} from '../../../shared/ui';
import { AUTH_ME_QUERY_KEY, useCurrentUser, type AuthUser } from '../../auth';
import {
  DEMO_ORGANISASI_USER,
  ORGANISASI_QUERY_KEYS,
  fetchItemAvailability,
  fetchMyRoomLoans,
  fetchOrgRoomAvailability,
  submitOrganizationRoomLoan,
  type ItemAvailabilityEntry,
  type SubmitOrgRoomLoanItemInput,
} from '../api/organisasiApi';
import { OrgActivityCalendar } from '../components/OrgActivityCalendar';
import { OrgWorkflowBanner } from '../components/OrgWorkflowBanner';
import {
  createOrganizationBookingSchema,
  type OrganizationBookingFormValues,
} from '../schemas/organisasiRoomLoanSchema';
import { resolveOrgProfileIdentity } from '../utils/orgProfileIdentity';

type WizardStep = 1 | 2 | 3;
type FacilityMode = 'room_and_items' | 'room_only' | 'items_only';
type RoomSubStep = 'building' | 'room' | 'schedule';

interface SelectedLoanItemState {
  item_id: number;
  quantity: number;
}

const EMPTY_OCCUPIED_ROOMS = new Set<number>();

const FACILITY_MODE_OPTIONS: ReadonlyArray<{
  id: FacilityMode;
  title: string;
  desc: string;
  Icon: typeof Building2;
}> = [
  {
    id: 'room_and_items',
    title: 'Ruangan & Barang',
    desc: 'Pinjam ruangan kegiatan sekaligus tambahkan peralatan atau logistik pada jadwal yang sama.',
    Icon: Building2,
  },
  {
    id: 'room_only',
    title: 'Ruangan Saja',
    desc: 'Pinjam ruang kelas, aula, atau ruang pertemuan kampus tanpa peminjaman barang.',
    Icon: MapPin,
  },
  {
    id: 'items_only',
    title: 'Barang Saja',
    desc: 'Pinjam proyektor, audio, kursi, atau tenda kegiatan tanpa memesan ruangan.',
    Icon: Package,
  },
];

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
  const [bookingDate, setBookingDate] = useState<string>(getTodayIsoDate());
  const [apiRooms, setApiRooms] = useState<BookableRoom[] | null>(null);

  // Waktu kegiatan & barang
  const [timeInputMode, setTimeInputMode] = useState<'slot' | 'manual'>('slot');
  const [selectedSlotIds, setSelectedSlotIds] = useState<number[]>([]);
  const [manualStartTime, setManualStartTime] = useState<string>('09:00');
  const [manualEndTime, setManualEndTime] = useState<string>('11:00');

  const [selectedItems, setSelectedItems] = useState<SelectedLoanItemState[]>(
    [],
  );
  const [itemSearch, setItemSearch] = useState<string>('');
  const [pickerItemId, setPickerItemId] = useState<string>('');
  const [pickerQty, setPickerQty] = useState<number>(1);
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

  useEffect(() => {
    if (!isBackendMode) return;
    let active = true;
    fetchBookableRoomsFromApi(jadwalRooms)
      .then((rooms) => {
        if (active && rooms.length > 0) {
          setApiRooms(rooms);
        }
      })
      .catch(() => {
        // Fallback ke katalog statis bila gagal memuat ruangan dari backend
      });
    return () => {
      active = false;
    };
  }, [isBackendMode, jadwalRooms]);

  const allRooms = apiRooms ?? fallbackRooms;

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

  const resolvedRoomId = useMemo(() => {
    if (!selectedRoom) return null;
    if (selectedRoom.backendRoomId) return selectedRoom.backendRoomId;
    const match = selectedRoom.id.match(/(\d+)$/);
    return match ? Number(match[1]) : 1;
  }, [selectedRoom]);

  const availabilityQuery = useQuery({
    queryKey: ORGANISASI_QUERY_KEYS.roomAvailability(
      resolvedRoomId,
      bookingDate,
    ),
    queryFn: () =>
      fetchOrgRoomAvailability(
        {
          id: resolvedRoomId ?? 1,
          code: selectedRoom?.code ?? '',
          short_code: selectedRoom?.shortCode ?? null,
          name: selectedRoom?.name ?? '',
          floor: selectedRoom?.floor ?? 1,
          capacity: selectedRoom?.capacity,
          room_type: selectedRoom?.category,
        },
        bookingDate,
      ),
    enabled:
      needsRoom &&
      wizardStep >= 2 &&
      roomSubStep === 'schedule' &&
      Boolean(selectedRoom && resolvedRoomId),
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

  const effectiveTimeInputMode: 'slot' | 'manual' = needsRoom
    ? timeInputMode
    : 'manual';

  const effectiveTimeRange = useMemo(() => {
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
    effectiveTimeInputMode,
    selectedSlotIds,
    timeSlots,
    manualStartTime,
    manualEndTime,
  ]);

  const hasValidRange =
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
      blocks,
    );
  }, [needsRoom, selectedRoom, hasValidRange, effectiveTimeRange, blocks]);

  const itemAvailabilityQuery = useQuery({
    queryKey: ORGANISASI_QUERY_KEYS.itemAvailability(
      bookingDate,
      effectiveTimeRange.start,
      effectiveTimeRange.end,
    ),
    queryFn: () =>
      fetchItemAvailability({
        booking_date: bookingDate,
        start_time: effectiveTimeRange.start,
        end_time: effectiveTimeRange.end,
      }),
    enabled: needsItems && wizardStep >= 2 && hasValidRange,
  });

  const itemAvailabilityMap = useMemo(() => {
    const map = new Map<number, ItemAvailabilityEntry>();
    for (const entry of itemAvailabilityQuery.data ?? []) {
      map.set(entry.id, entry);
    }
    return map;
  }, [itemAvailabilityQuery.data]);

  const filteredItemOptions = useMemo(() => {
    const chosenIds = new Set(selectedItems.map((i) => i.item_id));
    const keyword = itemSearch.trim().toLowerCase();
    return (itemAvailabilityQuery.data ?? []).filter((entry) => {
      if (chosenIds.has(entry.id)) return false;
      if (!keyword) return true;
      return (
        entry.name.toLowerCase().includes(keyword) ||
        entry.code.toLowerCase().includes(keyword) ||
        entry.category.toLowerCase().includes(keyword)
      );
    });
  }, [itemAvailabilityQuery.data, selectedItems, itemSearch]);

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
    if (nextMode === 'items_only') {
      setTimeInputMode('manual');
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

  function handleAddItem(itemIdToAdd?: number, qtyToAdd?: number) {
    const id = itemIdToAdd ?? Number(pickerItemId);
    if (!id) return;
    const entry = itemAvailabilityMap.get(id);
    const maxAvail = entry ? entry.available_quantity : 99;
    if (maxAvail < 1) {
      setSelectionError(
        `Stok "${entry?.name ?? 'Barang'}" pada rentang waktu ini sedang kosong.`,
      );
      return;
    }
    const clampedQty = Math.max(
      1,
      Math.min(qtyToAdd ?? (pickerQty || 1), maxAvail),
    );
    setSelectedItems((prev) => {
      if (prev.some((p) => p.item_id === id)) return prev;
      return [...prev, { item_id: id, quantity: clampedQty }];
    });
    setPickerItemId('');
    setPickerQty(1);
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

  function handleProceedToConfirmation() {
    setSelectionError(null);
    if (!hasValidRange) {
      setSelectionError(
        effectiveTimeRange.error ||
          'Pilih tanggal dan rentang waktu kegiatan yang valid terlebih dahulu.',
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

    if (!identity.isCompleteForBooking) {
      setSubmitServerError(
        'Lengkapi nama penanggung jawab dan nomor WhatsApp di Pengaturan Profil terlebih dahulu.',
      );
      return;
    }

    if (needsRoom && !selectedRoom) {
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
        room_id:
          needsRoom && selectedRoom
            ? (selectedRoom.backendRoomId ?? Number(selectedRoom.id))
            : null,
        event_name: values.event_name,
        organization_name: identity.organizationName,
        pic_name: identity.picName,
        pic_phone: identity.picPhone,
        event_description: values.event_description || undefined,
        booking_date: bookingDate,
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
          needsRoom && selectedRoom
            ? {
                id: selectedRoom.backendRoomId ?? Number(selectedRoom.id),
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
          queryKey: ORGANISASI_QUERY_KEYS.roomAvailability(
            resolvedRoomId,
            bookingDate,
          ),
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

  const canEnterStep2 = Boolean(bookingDate);
  const canEnterStep3 =
    hasValidRange &&
    (!needsRoom || (Boolean(selectedRoom) && clientConflicts.length === 0)) &&
    (facilityMode !== 'items_only' || selectedItems.length > 0);
  const step3BlockerHint = !hasValidRange
    ? 'Pilih rentang jam kegiatan yang valid terlebih dahulu.'
    : needsRoom && !selectedRoom
      ? 'Pilih ruangan kegiatan terlebih dahulu.'
      : needsRoom && clientConflicts.length > 0
        ? 'Sesuaikan jam karena masih bentrok dengan jadwal lain.'
        : facilityMode === 'items_only' && selectedItems.length === 0
          ? 'Pilih minimal 1 barang untuk melanjutkan.'
          : null;
  const selectedModeTitle =
    FACILITY_MODE_OPTIONS.find((m) => m.id === facilityMode)?.title ??
    'Ruangan & Barang';

  return (
    <div className="org-page">
      <OrgWorkflowBanner
        activePhase="booking"
        bookingStep={wizardStep}
        pendingActionCount={pendingActionCount}
      />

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

      {/* Header Ringkas Profil & Tanggal */}
      <div className="org-wizard-header">
        <div className="org-wizard-header__identity">
          <Badge tone="primary">{identity.organizationCode}</Badge>
          <span className="org-context-bar__name">
            {identity.organizationName}
          </span>
          <Badge tone="secondary">PIC: {identity.picName}</Badge>
        </div>

        <div className="org-wizard-header__date">
          <label htmlFor="org-context-date" className="org-date-control__label">
            <Calendar size={14} aria-hidden="true" />
            <span>Tanggal Kegiatan</span>
          </label>
          <Input
            id="org-context-date"
            type="date"
            min={getTodayIsoDate()}
            value={bookingDate}
            onChange={(e) => {
              setBookingDate(e.target.value);
              setSelectedSlotIds([]);
            }}
          />
        </div>
      </div>

      {/* Stepper 3 Langkah Pengajuan */}
      <nav
        className="rmb-stepper"
        style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}
        aria-label="Tahapan Pengajuan Ormawa"
      >
        <div className="rmb-stepper__item">
          <button
            type="button"
            className={clsx(
              'rmb-stepper__btn',
              wizardStep === 1 && 'rmb-stepper__btn--active',
              wizardStep > 1 && 'rmb-stepper__btn--completed',
            )}
            aria-current={wizardStep === 1 ? 'step' : undefined}
            onClick={() => setWizardStep(1)}
          >
            <span className="rmb-stepper__num">
              {wizardStep > 1 ? <Check size={16} aria-hidden="true" /> : '1'}
            </span>
            <span className="rmb-stepper__text">
              <span className="rmb-stepper__label">
                Cek Kalender &amp; Kebutuhan
              </span>
              <span className="rmb-stepper__sub">
                {formatIsoDateId(bookingDate)} •{' '}
                {
                  FACILITY_MODE_OPTIONS.find((m) => m.id === facilityMode)
                    ?.title
                }
              </span>
            </span>
          </button>
        </div>

        <div className="rmb-stepper__item">
          <button
            type="button"
            disabled={!canEnterStep2}
            className={clsx(
              'rmb-stepper__btn',
              wizardStep === 2 && 'rmb-stepper__btn--active',
              wizardStep > 2 && 'rmb-stepper__btn--completed',
              !canEnterStep2 && 'rmb-stepper__btn--disabled',
            )}
            aria-current={wizardStep === 2 ? 'step' : undefined}
            onClick={() => {
              if (canEnterStep2) setWizardStep(2);
            }}
          >
            <span className="rmb-stepper__num">
              {wizardStep > 2 ? <Check size={16} aria-hidden="true" /> : '2'}
            </span>
            <span className="rmb-stepper__text">
              <span className="rmb-stepper__label">Pilih Ruangan / Barang</span>
              <span className="rmb-stepper__sub">
                {needsRoom
                  ? selectedRoom
                    ? `${selectedRoom.shortCode ?? selectedRoom.code}${selectedItems.length > 0 ? ` + ${selectedItems.length} barang` : ''}`
                    : 'Gedung, ruang & cek stok'
                  : selectedItems.length > 0
                    ? `${selectedItems.length} jenis barang dipilih`
                    : 'Cek ketersediaan stok barang'}
              </span>
            </span>
          </button>
        </div>

        <div className="rmb-stepper__item">
          <button
            type="button"
            disabled={!canEnterStep3}
            className={clsx(
              'rmb-stepper__btn',
              wizardStep === 3 && 'rmb-stepper__btn--active',
              !canEnterStep3 && 'rmb-stepper__btn--disabled',
            )}
            aria-current={wizardStep === 3 ? 'step' : undefined}
            onClick={() => {
              if (canEnterStep3) setWizardStep(3);
            }}
          >
            <span className="rmb-stepper__num">3</span>
            <span className="rmb-stepper__text">
              <span className="rmb-stepper__label">
                Konfirmasi &amp; Profil
              </span>
              <span className="rmb-stepper__sub">
                Data otomatis dari profil
              </span>
            </span>
          </button>
        </div>
      </nav>

      <motion.div
        key={`${wizardStep}-${facilityMode}`}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
      >
        {/* STEP 1: PILIH JENIS KEBUTUHAN & CEK KALENDER */}
        {wizardStep === 1 && (
          <div className="rmb-step-panel">
            <Card>
              <div className="org-step1-mode-section">
                <div>
                  <h3 className="org-section-title">
                    Pilih Jenis Peminjaman Fasilitas
                  </h3>
                  <p className="org-muted-text">
                    Pilih jenis kebutuhan untuk{' '}
                    <strong>
                      {getDayNameFromDate(bookingDate)},{' '}
                      {formatIsoDateId(bookingDate)}
                    </strong>{' '}
                    lalu lanjutkan ke ketersediaan.
                  </p>
                </div>

                <div
                  className="org-mode-grid"
                  role="radiogroup"
                  aria-label="Jenis peminjaman fasilitas"
                >
                  {FACILITY_MODE_OPTIONS.map((opt) => {
                    const isSelected = facilityMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        className={clsx(
                          'org-mode-card',
                          isSelected && 'org-mode-card--selected',
                        )}
                        onClick={() => handleSelectFacilityMode(opt.id)}
                      >
                        <div className="org-mode-card__top">
                          <span
                            className="org-mode-card__icon"
                            aria-hidden="true"
                          >
                            <opt.Icon size={18} />
                          </span>
                          <span
                            className={clsx(
                              'org-mode-card__check',
                              isSelected && 'org-mode-card__check--selected',
                            )}
                            aria-hidden="true"
                          >
                            {isSelected ? (
                              <Check size={14} strokeWidth={2.5} />
                            ) : null}
                          </span>
                        </div>
                        <span className="org-mode-card__title">
                          {opt.title}
                        </span>
                        <span className="org-mode-card__desc">{opt.desc}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="org-step1-footer">
                  <span className="org-step1-summary-pill">
                    <Calendar size={14} aria-hidden="true" />
                    <span>
                      {getDayNameFromDate(bookingDate)},{' '}
                      {formatIsoDateId(bookingDate)} • {selectedModeTitle}
                    </span>
                  </span>
                  <Button
                    type="button"
                    variant="primary"
                    size="md"
                    disabled={!canEnterStep2}
                    onClick={() => {
                      setSelectionError(null);
                      setWizardStep(2);
                    }}
                  >
                    <span>Lanjut Pilih Fasilitas</span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </Card>

            <OrgActivityCalendar
              selectedDate={bookingDate}
              onSelectDate={(nextDate) => {
                setBookingDate(nextDate);
                setSelectedSlotIds([]);
              }}
            />
          </div>
        )}

        {/* STEP 2: PILIH RUANGAN DAN/ATAU BARANG */}
        {wizardStep === 2 && needsRoom && roomSubStep === 'building' && (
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
                          setBookingDate(e.target.value);
                          setSelectedSlotIds([]);
                        }}
                      />
                    </div>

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
                  onSelectEmptySlot={handleSelectEmptySlot}
                  emptySlotHint="Klik untuk memilih slot waktu kegiatan"
                />
              ) : null}

              <Card>
                <div className="org-step2-time-and-items">
                  <div className="org-time-head">
                    <div>
                      <h4 className="org-section-title">
                        Pilih Waktu Kegiatan ({formatIsoDateId(bookingDate)})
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

                  {timeInputMode === 'slot' ? (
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
                      Rentang jam yang dipilih bertabrakan dengan jadwal{' '}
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
                      itemSearch={itemSearch}
                      onItemSearchChange={setItemSearch}
                      filteredOptions={filteredItemOptions}
                      itemAvailabilityMap={itemAvailabilityMap}
                      pickerItemId={pickerItemId}
                      onPickerItemChange={(val) => {
                        setPickerItemId(val);
                        setPickerQty(1);
                      }}
                      pickerQty={pickerQty}
                      onPickerQtyChange={setPickerQty}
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
          <Card>
            <div className="org-step2-time-and-items">
              <div className="rmb-results-context">
                <div className="rmb-results-context__info">
                  <Badge tone="primary">Peminjaman Barang Saja</Badge>
                  <h4 className="rmb-results-context__title">
                    Cek Ketersediaan Barang &amp; Tentukan Waktu
                  </h4>
                  <p className="rmb-results-context__desc">
                    Tentukan tanggal dan jam pemakaian untuk mengecek sisa stok
                    inventaris secara real-time.
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setWizardStep(1)}
                >
                  <ArrowLeft size={14} aria-hidden="true" />
                  <span>Ganti Jenis Peminjaman</span>
                </Button>
              </div>

              <div className="org-time-head">
                <span className="org-section-title">
                  Jadwal Pemakaian Barang
                </span>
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

              <div className="org-form-grid org-form-grid--3">
                <FormField id="org-items-date" label="Tanggal Peminjaman">
                  <Input
                    id="org-items-date"
                    type="date"
                    min={getTodayIsoDate()}
                    value={bookingDate}
                    onChange={(e) => setBookingDate(e.target.value)}
                  />
                </FormField>

                <FormField id="org-items-start" label="Jam Mulai (HH:MM)">
                  <Input
                    id="org-items-start"
                    type="time"
                    value={manualStartTime}
                    onChange={(e) => {
                      setManualStartTime(e.target.value);
                      setSelectionError(null);
                    }}
                  />
                </FormField>

                <FormField id="org-items-end" label="Jam Selesai (HH:MM)">
                  <Input
                    id="org-items-end"
                    type="time"
                    value={manualEndTime}
                    onChange={(e) => {
                      setManualEndTime(e.target.value);
                      setSelectionError(null);
                    }}
                  />
                </FormField>
              </div>

              {effectiveTimeRange.error && (
                <Alert tone="warning">{effectiveTimeRange.error}</Alert>
              )}

              <ItemSelectionSection
                hasValidRange={hasValidRange}
                isLoading={itemAvailabilityQuery.isLoading}
                itemSearch={itemSearch}
                onItemSearchChange={setItemSearch}
                filteredOptions={filteredItemOptions}
                itemAvailabilityMap={itemAvailabilityMap}
                pickerItemId={pickerItemId}
                onPickerItemChange={(val) => {
                  setPickerItemId(val);
                  setPickerQty(1);
                }}
                pickerQty={pickerQty}
                onPickerQtyChange={setPickerQty}
                selectedItems={selectedItems}
                onAddItem={handleAddItem}
                onUpdateQty={handleUpdateItemQty}
                onRemoveItem={handleRemoveItem}
                required
              />

              {selectionError && <Alert tone="danger">{selectionError}</Alert>}

              <div className="org-action-box__footer org-action-box__footer--split">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setWizardStep(1)}
                >
                  <ArrowLeft size={14} aria-hidden="true" />
                  <span>Kembali ke Kalender</span>
                </Button>
                <div className="org-action-box__footer-right">
                  {!canEnterStep3 && step3BlockerHint && (
                    <span className="org-footer-hint">{step3BlockerHint}</span>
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
                    {getDayNameFromDate(bookingDate)},{' '}
                    {formatIsoDateId(bookingDate)}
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

interface ItemSelectionSectionProps {
  hasValidRange: boolean;
  isLoading: boolean;
  itemSearch: string;
  onItemSearchChange: (val: string) => void;
  filteredOptions: ItemAvailabilityEntry[];
  itemAvailabilityMap: Map<number, ItemAvailabilityEntry>;
  pickerItemId: string;
  onPickerItemChange: (val: string) => void;
  pickerQty: number;
  onPickerQtyChange: (qty: number) => void;
  selectedItems: SelectedLoanItemState[];
  onAddItem: (itemId?: number, qty?: number) => void;
  onUpdateQty: (itemId: number, qty: number) => void;
  onRemoveItem: (itemId: number) => void;
  required: boolean;
}

function ItemSelectionSection({
  hasValidRange,
  isLoading,
  itemSearch,
  onItemSearchChange,
  filteredOptions,
  itemAvailabilityMap,
  pickerItemId,
  onPickerItemChange,
  pickerQty,
  onPickerQtyChange,
  selectedItems,
  onAddItem,
  onUpdateQty,
  onRemoveItem,
  required,
}: ItemSelectionSectionProps) {
  const selectedQtyMap = new Map(
    selectedItems.map((item) => [item.item_id, item.quantity]),
  );
  const totalUnits = selectedItems.reduce(
    (sum, item) => sum + item.quantity,
    0,
  );

  return (
    <section
      className="org-item-picker-box"
      aria-label="Pemilihan Barang dan Cek Ketersediaan"
    >
      <div className="org-item-picker-box__head">
        <span className="org-item-picker-box__title">
          <Package size={16} aria-hidden="true" />
          <span>
            Barang yang Dipinjam {required ? '(Wajib min. 1)' : '(Opsional)'}
          </span>
        </span>
        {hasValidRange && isLoading && (
          <span className="org-muted-text">Mengecek stok waktu ini...</span>
        )}
      </div>

      {!hasValidRange ? (
        <p className="org-muted-text">
          Pilih tanggal dan rentang jam yang valid terlebih dahulu untuk melihat
          ketersediaan stok barang.
        </p>
      ) : (
        <>
          <div className="org-item-picker-controls">
            <div
              className="rmb-search-wrap"
              style={{ minWidth: '200px', flex: '1 1 220px' }}
            >
              <Search
                size={15}
                className="rmb-search-wrap__icon"
                aria-hidden="true"
              />
              <Input
                aria-label="Cari barang tersedia"
                placeholder="Cari nama atau kode barang..."
                value={itemSearch}
                onChange={(e) => onItemSearchChange(e.target.value)}
                className="rmb-search-input"
              />
            </div>

            <select
              aria-label="Pilih barang"
              className="org-select-input"
              value={pickerItemId}
              onChange={(e) => onPickerItemChange(e.target.value)}
            >
              <option value="">-- Pilih barang tersedia --</option>
              {filteredOptions.map((entry) => (
                <option
                  key={entry.id}
                  value={entry.id}
                  disabled={entry.available_quantity < 1}
                >
                  {entry.name} ({entry.code}) • Tersedia:{' '}
                  {entry.available_quantity}/{entry.total_stock}
                </option>
              ))}
            </select>

            <Input
              type="number"
              aria-label="Jumlah barang"
              min={1}
              max={
                pickerItemId
                  ? Math.max(
                      1,
                      itemAvailabilityMap.get(Number(pickerItemId))
                        ?.available_quantity ?? 1,
                    )
                  : 100
              }
              value={pickerQty}
              onChange={(e) => onPickerQtyChange(Number(e.target.value))}
              style={{ width: '92px' }}
            />

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!pickerItemId}
              onClick={() => onAddItem()}
            >
              <Plus size={14} aria-hidden="true" />
              <span>Tambah</span>
            </Button>
          </div>

          {filteredOptions.length > 0 && (
            <div className="org-item-catalog-grid">
              {filteredOptions.map((entry) => {
                const selectedQty = selectedQtyMap.get(entry.id) ?? 0;
                const isSelected = selectedQty > 0;
                return (
                  <div
                    key={entry.id}
                    className={clsx(
                      'org-item-catalog-card',
                      isSelected && 'org-item-catalog-card--selected',
                    )}
                  >
                    <div className="org-item-catalog-card__info">
                      <strong>{entry.name}</strong>
                      <span className="org-muted-text">
                        <span className="org-mono">{entry.code}</span> •{' '}
                        {entry.category}
                      </span>
                    </div>
                    <div className="org-item-catalog-card__actions">
                      <Badge
                        tone={
                          entry.available_quantity > 0 ? 'success' : 'secondary'
                        }
                      >
                        Sisa {entry.available_quantity}/{entry.total_stock}
                      </Badge>
                      {isSelected ? (
                        <div
                          className="org-inline-qty"
                          role="group"
                          aria-label={`Atur jumlah ${entry.name}`}
                        >
                          <button
                            type="button"
                            className="org-inline-qty__btn"
                            aria-label={`Kurangi ${entry.name}`}
                            onClick={() =>
                              selectedQty <= 1
                                ? onRemoveItem(entry.id)
                                : onUpdateQty(entry.id, selectedQty - 1)
                            }
                          >
                            <Minus size={13} aria-hidden="true" />
                          </button>
                          <span className="org-inline-qty__val">
                            {selectedQty}
                          </span>
                          <button
                            type="button"
                            className="org-inline-qty__btn"
                            aria-label={`Tambah ${entry.name}`}
                            disabled={selectedQty >= entry.available_quantity}
                            onClick={() =>
                              onUpdateQty(entry.id, selectedQty + 1)
                            }
                          >
                            <Plus size={13} aria-hidden="true" />
                          </button>
                        </div>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={entry.available_quantity < 1}
                          onClick={() => onAddItem(entry.id, 1)}
                        >
                          <Plus size={13} aria-hidden="true" />
                          <span>Pilih</span>
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {selectedItems.length > 0 && (
            <div className="org-selected-items-box">
              <div className="org-selected-items-box__head">
                <strong>Barang Dipilih</strong>
                <Badge tone="primary">
                  {selectedItems.length} jenis · {totalUnits} unit
                </Badge>
              </div>
              <div className="org-selected-items-list">
                {selectedItems.map((sel) => {
                  const meta = itemAvailabilityMap.get(sel.item_id);
                  const availQty = meta?.available_quantity ?? sel.quantity;
                  return (
                    <div key={sel.item_id} className="org-selected-item-row">
                      <div className="org-selected-item-row__info">
                        <strong>
                          {meta?.name ?? `Barang #${sel.item_id}`}
                        </strong>
                        <span className="org-muted-text">
                          Stok waktu ini: {availQty} unit
                        </span>
                      </div>
                      <div className="org-selected-item-row__actions">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          aria-label={`Kurangi jumlah ${meta?.name ?? 'barang'}`}
                          onClick={() =>
                            sel.quantity <= 1
                              ? onRemoveItem(sel.item_id)
                              : onUpdateQty(sel.item_id, sel.quantity - 1)
                          }
                        >
                          <Minus size={13} aria-hidden="true" />
                        </Button>
                        <Input
                          type="number"
                          aria-label={`Jumlah ${meta?.name ?? 'barang'}`}
                          min={1}
                          max={Math.max(1, availQty)}
                          value={sel.quantity}
                          onChange={(e) =>
                            onUpdateQty(sel.item_id, Number(e.target.value))
                          }
                          style={{ width: '76px' }}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          aria-label={`Tambah jumlah ${meta?.name ?? 'barang'}`}
                          disabled={sel.quantity >= availQty}
                          onClick={() =>
                            onUpdateQty(sel.item_id, sel.quantity + 1)
                          }
                        >
                          <Plus size={13} aria-hidden="true" />
                        </Button>
                        <Badge
                          tone={sel.quantity <= availQty ? 'success' : 'danger'}
                        >
                          {sel.quantity} unit
                        </Badge>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          aria-label={`Hapus ${meta?.name ?? 'barang'}`}
                          onClick={() => onRemoveItem(sel.item_id)}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
