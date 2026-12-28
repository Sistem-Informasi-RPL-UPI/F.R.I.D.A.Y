import { EmptyState, ErrorState } from '@/shared/components';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  Layers,
  Loader2,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { shouldUseBackendApi } from '../../../shared/api/client';
import {
  BOOKABLE_BUILDINGS,
  buildAcademicBlocksForRoom,
  buildBookableRooms,
  CampusMapSelector,
  computeOccupiedRoomIdsForDate,
  computeRoomSessionCountsForDate,
  fetchBackendScheduledCourses,
  fetchBookableRoomsFromApi,
  FloorPlanViewer,
  formatIsoDateToDayOfWeek,
  getDefaultFloorForBuilding,
  getFloorPlan,
  RoomContactConfirmModal,
  type BookableBuildingId,
  type BookableRoom,
  type RoomContactProof,
} from '../../../shared/campus-map';
import { useJadwalCourses, useJadwalRooms } from '../../../shared/jadwal';
import {
  Alert,
  Badge,
  Button,
  Card,
  DatePicker,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../../shared/ui';
import {
  buildDemoRoomAvailability,
  fetchMySchedules,
  fetchRoomAvailability,
  PJ_QUERY_KEYS,
  type AvailabilityTimeSlot,
} from '../api/pjApi';
import { PjRoomBreadcrumb } from '../components/PjRoomBreadcrumb';
import { RoomScheduleTimeline } from '../components/RoomScheduleTimeline';
import { getNextWorkingIsoDate } from '../utils/scheduleSlotHelpers';

type SelectionStep = 1 | 2 | 3;

interface LocationState {
  scheduleEntryId?: number;
  step?: SelectionStep;
  buildingId?: BookableBuildingId;
  floor?: number;
  roomId?: string;
  targetDate?: string;
}

export function PjRoomSelectionPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const routeState = (location.state as LocationState | null) ?? null;
  const { scheduledCourses } = useJadwalCourses();
  const { rooms: jadwalRooms } = useJadwalRooms();
  const useBackend = shouldUseBackendApi();

  const backendScheduledCoursesQuery = useQuery({
    queryKey: ['shared', 'jadwal', 'scheduled-courses'],
    queryFn: fetchBackendScheduledCourses,
    enabled: useBackend,
    retry: false,
  });

  const effectiveScheduledCourses =
    backendScheduledCoursesQuery.data ?? scheduledCourses;

  const schedulesQuery = useQuery({
    queryKey: PJ_QUERY_KEYS.mySchedules,
    queryFn: fetchMySchedules,
    retry: false,
  });

  const schedules = useMemo(
    () => schedulesQuery.data ?? [],
    [schedulesQuery.data],
  );
  const [selectedEntryId, setSelectedEntryId] = useState<number | null>(
    routeState?.scheduleEntryId ?? null,
  );
  const [targetDate, setTargetDate] = useState<string>(
    () => routeState?.targetDate ?? getNextWorkingIsoDate(),
  );

  const selectedSchedule = useMemo(() => {
    if (schedules.length === 0) return null;
    if (selectedEntryId !== null) {
      const matched = schedules.find(
        (s) => s.schedule_entry_id === selectedEntryId,
      );
      if (matched) return matched;
    }
    return schedules[0];
  }, [schedules, selectedEntryId]);

  const [step, setStep] = useState<SelectionStep>(routeState?.step ?? 1);
  const [selectedBuildingId, setSelectedBuildingId] =
    useState<BookableBuildingId | null>(routeState?.buildingId ?? null);
  const [hoveredBuildingId, setHoveredBuildingId] =
    useState<BookableBuildingId | null>(null);
  const [selectedFloor, setSelectedFloor] = useState<number | null>(
    routeState?.floor ?? null,
  );
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(
    routeState?.roomId ?? null,
  );
  const [hoveredRoomId, setHoveredRoomId] = useState<string | null>(null);
  const [pendingContactRoom, setPendingContactRoom] =
    useState<BookableRoom | null>(null);
  const [contactProofsByRoomId, setContactProofsByRoomId] = useState<
    Record<string, RoomContactProof>
  >({});
  const [searchQuery, setSearchQuery] = useState('');
  const [showOccupiedList, setShowOccupiedList] = useState(false);
  const [apiRooms, setApiRooms] = useState<BookableRoom[] | null>(null);

  const fallbackRooms = useMemo(
    () => buildBookableRooms(jadwalRooms),
    [jadwalRooms],
  );

  useEffect(() => {
    if (!useBackend) return;
    let active = true;
    fetchBookableRoomsFromApi(jadwalRooms)
      .then((rooms) => {
        if (active && rooms.length > 0) {
          setApiRooms(rooms);
        }
      })
      .catch(() => {
        // Fallback to static room catalog when backend rooms fail
      });
    return () => {
      active = false;
    };
  }, [useBackend, jadwalRooms]);

  const allRooms = apiRooms ?? fallbackRooms;

  const roomCountByBuilding = useMemo<Record<BookableBuildingId, number>>(
    () => ({
      A: allRooms.filter((r) => r.buildingId === 'A').length,
      B: allRooms.filter((r) => r.buildingId === 'B').length,
      E: allRooms.filter((r) => r.buildingId === 'E').length,
      F: allRooms.filter((r) => r.buildingId === 'F').length,
    }),
    [allRooms],
  );

  const selectedBuilding = useMemo(
    () => BOOKABLE_BUILDINGS.find((b) => b.id === selectedBuildingId) ?? null,
    [selectedBuildingId],
  );

  const buildingRooms = useMemo(
    () =>
      selectedBuildingId
        ? allRooms.filter((r) => r.buildingId === selectedBuildingId)
        : [],
    [allRooms, selectedBuildingId],
  );

  const floorRooms = useMemo(
    () =>
      selectedFloor !== null
        ? buildingRooms.filter((r) => r.floor === selectedFloor)
        : [],
    [buildingRooms, selectedFloor],
  );

  const filteredFloorRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return floorRooms;
    return buildingRooms.filter(
      (r) =>
        r.code.toLowerCase().includes(q) ||
        (r.shortCode?.toLowerCase().includes(q) ?? false) ||
        r.name.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q),
    );
  }, [buildingRooms, floorRooms, searchQuery]);

  const selectedRoom = useMemo(
    () => allRooms.find((r) => r.id === selectedRoomId) ?? null,
    [allRooms, selectedRoomId],
  );

  const floorPlan = useMemo(
    () =>
      selectedBuilding && selectedFloor !== null
        ? getFloorPlan(selectedBuilding.id, selectedFloor)
        : null,
    [selectedBuilding, selectedFloor],
  );

  const occupiedRoomIds = useMemo(
    () => computeOccupiedRoomIdsForDate(effectiveScheduledCourses, targetDate),
    [effectiveScheduledCourses, targetDate],
  );

  const roomSessionCountById = useMemo(
    () =>
      computeRoomSessionCountsForDate(
        effectiveScheduledCourses,
        allRooms,
        targetDate,
      ),
    [effectiveScheduledCourses, allRooms, targetDate],
  );

  const occupiedFloorRooms = useMemo(
    () =>
      floorRooms.filter((room) => {
        const hasSession = (roomSessionCountById.get(room.id) ?? 0) > 0;
        const hasJadwal =
          room.jadwalRoomId !== undefined &&
          occupiedRoomIds.has(room.jadwalRoomId);
        return hasSession || hasJadwal;
      }),
    [floorRooms, roomSessionCountById, occupiedRoomIds],
  );

  const targetDayOfWeek = formatIsoDateToDayOfWeek(targetDate);

  const availabilityQuery = useQuery({
    queryKey: PJ_QUERY_KEYS.roomAvailability(
      selectedRoom?.backendRoomId ?? 0,
      'date',
      targetDate,
    ),
    queryFn: () => {
      if (!selectedRoom) {
        throw new Error('Room not selected');
      }
      if (useBackend && selectedRoom.backendRoomId) {
        return fetchRoomAvailability(selectedRoom.backendRoomId, {
          date: targetDate,
        });
      }
      const academicBlocks = buildAcademicBlocksForRoom(
        effectiveScheduledCourses,
        selectedRoom,
        targetDayOfWeek,
      );
      return buildDemoRoomAvailability(
        {
          id: selectedRoom.backendRoomId ?? 1,
          building_code: `GD-${selectedRoom.buildingId}`,
          building_name:
            selectedBuilding?.name ?? `Gedung ${selectedRoom.buildingId}`,
          code: selectedRoom.code,
          short_code: selectedRoom.shortCode ?? null,
          name: selectedRoom.name,
          floor: selectedRoom.floor,
          capacity: selectedRoom.capacity,
          room_type: selectedRoom.category,
        },
        { date: targetDate },
        academicBlocks,
      );
    },
    enabled: step === 3 && selectedRoom !== null,
  });

  function handleSelectBuilding(buildingId: BookableBuildingId) {
    if (buildingId !== selectedBuildingId) {
      setSelectedFloor(null);
      setSelectedRoomId(null);
    }
    setSelectedBuildingId(buildingId);
  }

  function handleEnterBuilding(
    overrideId?: BookableBuildingId,
    floorOverride?: number,
  ) {
    const targetId = overrideId ?? selectedBuildingId;
    if (!targetId) return;
    const building = BOOKABLE_BUILDINGS.find((b) => b.id === targetId);
    if (!building) return;

    const roomsForBld = allRooms.filter((r) => r.buildingId === targetId);
    const nextFloor =
      floorOverride ??
      (targetId === selectedBuildingId && selectedFloor !== null
        ? selectedFloor
        : getDefaultFloorForBuilding(building, roomsForBld));

    setSelectedBuildingId(targetId);
    setSelectedFloor(nextFloor);
    setStep(2);
  }

  const restrictedRoomIds = useMemo(
    () => new Set(allRooms.filter((r) => r.organizationOnly).map((r) => r.id)),
    [allRooms],
  );

  function commitOpenRoomSchedule(room: BookableRoom) {
    setSelectedFloor(room.floor);
    setSelectedRoomId(room.id);
    setSearchQuery('');
    setStep(3);
  }

  function handleOpenRoomSchedule(room: BookableRoom) {
    if (room.organizationOnly) return;
    if (room.requiresContactPopup && !contactProofsByRoomId[room.id]) {
      setPendingContactRoom(room);
      return;
    }
    commitOpenRoomSchedule(room);
  }

  function navigateToFormPage(initialSlotId: number | null) {
    if (!selectedRoom || !selectedSchedule) return;
    navigate('/pj/ruangan/ajukan', {
      state: {
        scheduleEntryId: selectedSchedule.schedule_entry_id,
        buildingId: selectedRoom.buildingId,
        floor: selectedRoom.floor,
        room: selectedRoom,
        targetDate,
        initialSlotId,
        contactProof: contactProofsByRoomId[selectedRoom.id] ?? null,
      },
    });
  }

  function handleOpenFormWithSlot(slot: AvailabilityTimeSlot) {
    navigateToFormPage(slot.id);
  }

  function handleOpenFormManual() {
    navigateToFormPage(null);
  }

  const scheduleLabelMap = useMemo<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const s of schedules) {
      map[String(s.schedule_entry_id)] =
        `${s.course?.code ?? '-'} (${s.student_class?.name ?? '-'}) — ${s.effective_slot.day_name} ${s.effective_slot.start_time}–${s.effective_slot.end_time}`;
    }
    return map;
  }, [schedules]);

  const floorLabelMap = useMemo<Record<string, string>>(() => {
    if (!selectedBuilding) return {};
    const map: Record<string, string> = {};
    for (const f of selectedBuilding.floors) {
      const count = buildingRooms.filter(
        (r) => r.floor === f.floorNumber,
      ).length;
      map[String(f.floorNumber)] = `Lantai ${f.floorNumber} (${count} Ruang)`;
    }
    return map;
  }, [selectedBuilding, buildingRooms]);

  const highlightedRoomIds = useMemo(() => {
    if (!searchQuery.trim()) return undefined;
    return new Set(filteredFloorRooms.map((r) => r.id));
  }, [filteredFloorRooms, searchQuery]);

  return (
    <div className="pj-page" data-tour="pj-room-map">
      {/* Konteks Jadwal Asal */}
      {schedulesQuery.isLoading ? (
        <p role="status">Memuat jadwal kelas…</p>
      ) : schedulesQuery.isError ? (
        <ErrorState
          title="Jadwal kelas gagal dimuat"
          onRetry={() => void schedulesQuery.refetch()}
          isRetrying={schedulesQuery.isFetching}
        />
      ) : !selectedSchedule ? (
        <EmptyState
          title="Belum ada jadwal kelas"
          description="Hubungi admin untuk penugasan kelas PJ."
        />
      ) : (
        <div className="pj-context-bar">
          <div className="pj-context-bar__main">
            <Badge tone="primary">Jadwal Asal</Badge>
            {schedules.length > 1 ? (
              <Select
                items={scheduleLabelMap}
                value={String(selectedSchedule.schedule_entry_id)}
                onValueChange={(nextVal) => {
                  if (nextVal) setSelectedEntryId(Number(nextVal));
                }}
              >
                <SelectTrigger
                  aria-label="Pilih sesi jadwal kelas"
                  className="pj-select-trigger pj-select-trigger--schedule"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {schedules.map((s) => (
                    <SelectItem
                      key={s.schedule_entry_id}
                      value={String(s.schedule_entry_id)}
                    >
                      {s.course?.code} ({s.student_class?.name}) —{' '}
                      {s.effective_slot.day_name} {s.effective_slot.start_time}–
                      {s.effective_slot.end_time}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <strong style={{ fontSize: '0.9375rem' }}>
                <span className="pj-mono">{selectedSchedule.course?.code}</span>{' '}
                — {selectedSchedule.course?.name} (Kelas{' '}
                {selectedSchedule.student_class?.name})
              </strong>
            )}
            <Badge tone="secondary">
              <span className="pj-mono">
                {selectedSchedule.effective_slot.room?.short_code ??
                  selectedSchedule.effective_slot.room?.code}
              </span>{' '}
              • {selectedSchedule.effective_slot.day_name}{' '}
              {selectedSchedule.effective_slot.start_time}–
              {selectedSchedule.effective_slot.end_time}
            </Badge>
            <Badge tone="primary">
              {selectedSchedule.effective_slot.duration_slots ??
                selectedSchedule.original_slot.duration_slots ??
                selectedSchedule.course?.sks ??
                1}{' '}
              SKS (
              {(selectedSchedule.effective_slot.duration_slots ??
                selectedSchedule.original_slot.duration_slots ??
                selectedSchedule.course?.sks ??
                1) * 50}{' '}
              mnt)
            </Badge>
          </div>
        </div>
      )}

      {/* Breadcrumb Navigasi Tahap + Ringkasan Okupansi Step 2 */}
      <div className="pj-stepper-row">
        <PjRoomBreadcrumb
          activeStep={step}
          canGoStep2={Boolean(selectedBuilding)}
          canGoStep3={Boolean(selectedRoom)}
          onNavigateStep={(target) => setStep(target)}
        />

        {step === 2 && selectedBuilding && selectedFloor !== null && (
          <div className="pj-occupancy-bar">
            <div className="pj-occupancy-bar__left">
              <span className="pj-occupancy-bar__icon" aria-hidden="true">
                <Layers size={16} />
              </span>
              <div className="pj-occupancy-bar__text">
                <span className="pj-occupancy-bar__title">
                  Okupansi {selectedBuilding.name} — Lantai {selectedFloor}
                </span>
                <span className="pj-occupancy-bar__sub">
                  {floorRooms.length} ruangan pada lantai ini • klik ruangan
                  pada denah untuk cek slot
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
                {occupiedFloorRooms.length} Terpakai
              </Badge>
              <Badge tone="success">
                <CheckCircle2
                  size={12}
                  style={{ marginRight: '4px' }}
                  aria-hidden="true"
                />
                {Math.max(0, floorRooms.length - occupiedFloorRooms.length)}{' '}
                Bebas
              </Badge>
              {occupiedFloorRooms.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowOccupiedList((prev) => !prev)}
                >
                  <span>
                    {showOccupiedList ? 'Tutup Terpakai' : 'Lihat Terpakai'}
                  </span>
                  <ChevronDown
                    size={14}
                    style={{
                      transform: showOccupiedList
                        ? 'rotate(180deg)'
                        : 'rotate(0deg)',
                      transition: 'transform var(--transition-fast)',
                    }}
                    aria-hidden="true"
                  />
                </Button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Step Content */}
      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.22 }}
        >
          {step === 1 && (
            <div className="rmb-step1-grid">
              <CampusMapSelector
                buildings={BOOKABLE_BUILDINGS}
                roomCountByBuilding={roomCountByBuilding}
                selectedBuildingId={selectedBuildingId}
                hoveredBuildingId={hoveredBuildingId}
                onHoverBuilding={setHoveredBuildingId}
                onSelectBuilding={handleSelectBuilding}
                onQuickProceed={(id) => handleEnterBuilding(id)}
              />

              <aside
                className="rmb-building-panel"
                aria-label="Daftar gedung kampus"
              >
                <div className="rmb-building-panel__header">
                  <h4 className="rmb-building-panel__title">
                    Pilih Gedung Tujuan
                  </h4>
                  <p className="rmb-building-panel__subtitle">
                    Klik gedung pada denah atau pilih langsung dari kartu di
                    bawah.
                  </p>
                </div>

                <div className="rmb-building-list">
                  {BOOKABLE_BUILDINGS.map((building) => {
                    const isSelected = selectedBuildingId === building.id;
                    const count = roomCountByBuilding[building.id];
                    const roomsOfBuilding = allRooms.filter(
                      (r) => r.buildingId === building.id,
                    );

                    return (
                      <div
                        key={building.id}
                        className={clsx(
                          'rmb-building-card-wrap',
                          isSelected && 'rmb-building-card-wrap--selected',
                        )}
                      >
                        <button
                          type="button"
                          aria-pressed={isSelected}
                          className="rmb-building-card"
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
                                      handleEnterBuilding(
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
                    disabled={!selectedBuilding}
                    onClick={() => handleEnterBuilding()}
                  >
                    <span>
                      {selectedBuilding
                        ? `Lihat Ruangan (${selectedBuilding.name})`
                        : 'Pilih Gedung Terlebih Dahulu'}
                    </span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </Button>
                </div>
              </aside>
            </div>
          )}

          {step === 2 && selectedBuilding && selectedFloor !== null && (
            <div className="rmb-step-panel">
              <AnimatePresence initial={false}>
                {showOccupiedList && occupiedFloorRooms.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2 }}
                    style={{ overflow: 'hidden' }}
                  >
                    <div className="rmb-occupancy-panel">
                      <div className="rmb-occupied-list">
                        {occupiedFloorRooms.map((room) => {
                          const roomBlocks = buildAcademicBlocksForRoom(
                            scheduledCourses,
                            room,
                            targetDayOfWeek,
                          );
                          return (
                            <div key={room.id} className="rmb-occupied-item">
                              <div className="rmb-occupied-item__main">
                                <div className="rmb-occupied-item__title-row">
                                  <Badge tone="primary">
                                    <span className="pj-mono">
                                      {room.shortCode ?? room.code}
                                    </span>
                                  </Badge>
                                  <strong>{room.name}</strong>
                                </div>
                                {roomBlocks.length > 0 && (
                                  <div className="rmb-occupied-item__sessions">
                                    {roomBlocks.map((b, idx) => (
                                      <span
                                        key={`${room.id}-occ-${idx}`}
                                        className="rmb-occupied-session-pill"
                                      >
                                        {b.start_time}–{b.end_time} •{' '}
                                        {b.course?.code} (Kelas{' '}
                                        {b.student_class?.name})
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleOpenRoomSchedule(room)}
                              >
                                <span>Cek Slot</span>
                              </Button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {floorPlan && (
                <FloorPlanViewer
                  building={selectedBuilding}
                  floorNumber={selectedFloor}
                  layout={floorPlan}
                  rooms={floorRooms}
                  occupiedRoomIds={occupiedRoomIds}
                  roomSessionCountById={roomSessionCountById}
                  restrictedRoomIds={restrictedRoomIds}
                  restrictionLabel="Khusus UKM / ORMAWA"
                  selectedRoomId={selectedRoomId}
                  hoveredRoomId={hoveredRoomId}
                  onHoverRoom={setHoveredRoomId}
                  onSelectRoom={handleOpenRoomSchedule}
                  onOpenBooking={handleOpenRoomSchedule}
                  hideSelectedBar={true}
                  highlightedRoomIds={highlightedRoomIds}
                  headerSubtitle="Klik ruangan pada denah untuk melihat jadwal dan slot waktu yang tersedia."
                  headerControls={
                    <div className="rmb-floorplan-card__controls">
                      <div className="rmb-search-wrap">
                        <Search
                          size={16}
                          className="rmb-search-wrap__icon"
                          aria-hidden="true"
                        />
                        <Input
                          aria-label="Cari ruangan tujuan"
                          placeholder="Cari kode atau nama ruangan..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="rmb-search-input"
                        />
                        {searchQuery && (
                          <button
                            type="button"
                            className="rmb-search-clear"
                            aria-label="Hapus pencarian ruangan"
                            onClick={() => setSearchQuery('')}
                          >
                            <X size={14} aria-hidden="true" />
                          </button>
                        )}

                        {searchQuery.trim() && (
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
                                  disabled={Boolean(room.organizationOnly)}
                                  className="rmb-floorplan-search-result-btn"
                                  onClick={() => handleOpenRoomSchedule(room)}
                                >
                                  <span>
                                    <strong className="pj-mono">
                                      {room.shortCode ?? room.code}
                                    </strong>{' '}
                                    — {room.name}
                                  </span>
                                  <span className="rmb-floorplan-search-result-meta">
                                    {room.organizationOnly
                                      ? 'Khusus UKM / ORMAWA'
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
                          setSelectedRoomId(null);
                          setSearchQuery('');
                        }}
                      >
                        <SelectTrigger
                          aria-label="Pilih lantai gedung"
                          className="pj-select-trigger pj-select-trigger--floor"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {selectedBuilding.floors.map((f) => {
                            const count = buildingRooms.filter(
                              (r) => r.floor === f.floorNumber,
                            ).length;
                            return (
                              <SelectItem
                                key={f.floorNumber}
                                value={String(f.floorNumber)}
                              >
                                Lantai {f.floorNumber} ({count} Ruang)
                              </SelectItem>
                            );
                          })}
                        </SelectContent>
                      </Select>

                      <DatePicker
                        id="pj-target-date"
                        value={targetDate}
                        disabledDaysOfWeek={[0]}
                        onChange={(nextDate) => {
                          if (nextDate) setTargetDate(nextDate);
                        }}
                        className="pj-date-picker"
                      />
                    </div>
                  }
                />
              )}
            </div>
          )}

          {step === 3 && selectedRoom && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-4)',
              }}
            >
              <Card>
                <div className="pj-room-summary-card">
                  <div className="pj-room-summary-card__left">
                    <span
                      className="pj-room-summary-card__icon"
                      aria-hidden="true"
                    >
                      <Building2 size={20} />
                    </span>
                    <div>
                      <div className="pj-room-summary-card__badges">
                        <Badge tone="primary">
                          <span className="pj-mono">
                            {selectedRoom.shortCode ?? selectedRoom.code}
                          </span>
                        </Badge>
                        <Badge tone="secondary">
                          Kapasitas {selectedRoom.capacity} kursi
                        </Badge>
                        <Badge tone="accent">
                          <Calendar
                            size={12}
                            style={{ marginRight: '4px' }}
                            aria-hidden="true"
                          />
                          {availabilityQuery.data?.day_name
                            ? `${availabilityQuery.data.day_name} • ${targetDate}`
                            : targetDate}
                        </Badge>
                      </div>
                      <h4 className="pj-room-summary-card__title">
                        {selectedRoom.name}
                      </h4>
                    </div>
                  </div>

                  <div className="pj-room-summary-card__actions">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setStep(2)}
                    >
                      <ArrowLeft size={15} aria-hidden="true" />
                      <span>Ganti Ruangan</span>
                    </Button>
                    {selectedSchedule && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={handleOpenFormManual}
                      >
                        <span>Ajukan Pindah di Ruangan Ini</span>
                      </Button>
                    )}
                  </div>
                </div>

                {selectedRoom.bookingNote && (
                  <div style={{ marginTop: 'var(--space-3)' }}>
                    <Alert tone="warning" title="Catatan Peminjaman Ruangan">
                      {selectedRoom.bookingNote} sebelum menggunakan ruangan ini.
                      {contactProofsByRoomId[selectedRoom.id] && (
                        <>
                          {' '}
                          (Bukti konfirmasi terlampir:{' '}
                          <strong>
                            {contactProofsByRoomId[selectedRoom.id]?.file.name}
                          </strong>
                          )
                        </>
                      )}
                    </Alert>
                  </div>
                )}
              </Card>

              {availabilityQuery.isLoading ? (
                <Card>
                  <div className="pj-loading-inline">
                    <Loader2 size={18} className="pj-spin" aria-hidden="true" />
                    <span>Memuat jadwal ruangan...</span>
                  </div>
                </Card>
              ) : availabilityQuery.isError || !availabilityQuery.data ? (
                <ErrorState
                  title="Ketersediaan ruangan gagal dimuat"
                  onRetry={() => void availabilityQuery.refetch()}
                  isRetrying={availabilityQuery.isFetching}
                />
              ) : (
                <RoomScheduleTimeline
                  availability={availabilityQuery.data}
                  onSelectEmptySlot={handleOpenFormWithSlot}
                />
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      <RoomContactConfirmModal
        room={pendingContactRoom}
        onCancel={() => setPendingContactRoom(null)}
        onConfirm={(room, proof) => {
          setContactProofsByRoomId((prev) => ({ ...prev, [room.id]: proof }));
          setPendingContactRoom(null);
          commitOpenRoomSchedule(room);
        }}
      />
    </div>
  );
}
