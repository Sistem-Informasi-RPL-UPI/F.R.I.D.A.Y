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
  fetchBookableRoomsFromApi,
  FloorPlanViewer,
  formatIsoDateToDayOfWeek,
  getDefaultFloorForBuilding,
  getFloorPlan,
  getTodayIsoDate,
  type BookableBuildingId,
  type BookableRoom,
} from '../../../shared/campus-map';
import { useJadwalStore } from '../../../shared/jadwal';
import { Alert, Badge, Button, Card, Input } from '../../../shared/ui';
import {
  buildDemoRoomAvailability,
  fetchMySchedules,
  fetchRoomAvailability,
  PJ_QUERY_KEYS,
  type AvailabilityTimeSlot,
  type RoomScheduleBlock,
} from '../api/pjApi';
import { PjRoomBreadcrumb } from '../components/PjRoomBreadcrumb';
import { RoomScheduleTimeline } from '../components/RoomScheduleTimeline';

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
  const { rooms: jadwalRooms, scheduledCourses } = useJadwalStore();
  const useBackend = shouldUseBackendApi();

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
    () => routeState?.targetDate ?? getTodayIsoDate(),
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
    () => computeOccupiedRoomIdsForDate(scheduledCourses, targetDate),
    [scheduledCourses, targetDate],
  );

  const roomSessionCountById = useMemo(
    () =>
      computeRoomSessionCountsForDate(scheduledCourses, allRooms, targetDate),
    [scheduledCourses, allRooms, targetDate],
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
        scheduledCourses,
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

  function handleOpenRoomSchedule(room: BookableRoom) {
    setSelectedFloor(room.floor);
    setSelectedRoomId(room.id);
    setSearchQuery('');
    setStep(3);
  }

  function navigateToFormPage(
    initialSlotId: number | null,
    initialMergeBlock: RoomScheduleBlock | null,
  ) {
    if (!selectedRoom || !selectedSchedule) return;
    navigate('/pj/ruangan/ajukan', {
      state: {
        scheduleEntryId: selectedSchedule.schedule_entry_id,
        buildingId: selectedRoom.buildingId,
        floor: selectedRoom.floor,
        room: selectedRoom,
        targetDate,
        initialSlotId,
        initialMergeBlock,
      },
    });
  }

  function handleOpenFormWithSlot(slot: AvailabilityTimeSlot) {
    navigateToFormPage(slot.id, null);
  }

  function handleOpenFormWithMerge(block: RoomScheduleBlock) {
    navigateToFormPage(null, block);
  }

  function handleOpenFormManual() {
    navigateToFormPage(null, null);
  }

  const highlightedRoomIds = useMemo(() => {
    if (!searchQuery.trim()) return undefined;
    return new Set(filteredFloorRooms.map((r) => r.id));
  }, [filteredFloorRooms, searchQuery]);

  return (
    <div className="pj-page">
      <header className="pj-page-header">
        <div>
          <span className="pj-page-header__eyebrow">
            PENGAJUAN PINDAH RUANGAN / JAM
          </span>
          <h3 className="pj-page-header__title">
            Pilih Ruangan &amp; Cek Jadwal
          </h3>
          <p className="pj-page-header__desc">
            Pilih gedung, lantai, dan ruangan untuk melihat jadwal ruangan
            secara real-time, lalu pilih slot kosong atau ajukan gabung kelas.
          </p>
        </div>

        <div className="pj-page-header__badges">
          <Badge tone="primary">3 Gedung Aktif (A, B, E)</Badge>
        </div>
      </header>

      {/* Konteks Jadwal Asal + Tanggal Cek Jadwal */}
      {!selectedSchedule ? (
        <Alert tone="warning">
          Anda belum memiliki jadwal kelas resmi yang ditetapkan oleh admin.
          Silakan hubungi admin untuk penugasan kelas PJ.
        </Alert>
      ) : (
        <div className="pj-context-bar">
          <div>
            <span className="pj-meta-item__label">Jadwal Kelas Asal</span>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 'var(--space-2)',
                flexWrap: 'wrap',
              }}
            >
              {schedules.length > 1 ? (
                <select
                  aria-label="Pilih sesi jadwal kelas"
                  className="pj-select"
                  value={selectedSchedule.schedule_entry_id}
                  onChange={(e) => setSelectedEntryId(Number(e.target.value))}
                >
                  {schedules.map((s) => (
                    <option
                      key={s.schedule_entry_id}
                      value={s.schedule_entry_id}
                    >
                      {s.course?.code} ({s.student_class?.name}) —{' '}
                      {s.effective_slot.day_name} {s.effective_slot.start_time}–
                      {s.effective_slot.end_time}
                    </option>
                  ))}
                </select>
              ) : (
                <strong>
                  <span className="pj-mono">
                    {selectedSchedule.course?.code}
                  </span>{' '}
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
            </div>
          </div>

          <div className="pj-context-bar__controls">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 'var(--space-2)',
              }}
            >
              <label
                htmlFor="pj-target-date"
                style={{ fontSize: '0.85rem', fontWeight: 600 }}
              >
                Tanggal:
              </label>
              <Input
                id="pj-target-date"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
              />
            </div>
          </div>
        </div>
      )}

      {/* Breadcrumb Navigasi Tahap (seragam dengan Peminjaman Barang) */}
      <PjRoomBreadcrumb
        activeStep={step}
        canGoStep2={Boolean(selectedBuilding)}
        canGoStep3={Boolean(selectedRoom)}
        onNavigateStep={(target) => setStep(target)}
      />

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
              <div className="rmb-occupancy-panel">
                <div className="rmb-occupancy-panel__top">
                  <div className="rmb-occupancy-panel__badges">
                    <Badge tone="accent">
                      <Clock
                        size={12}
                        style={{ marginRight: '4px' }}
                        aria-hidden="true"
                      />
                      {occupiedFloorRooms.length} Ruangan Terpakai
                    </Badge>
                    <Badge tone="success">
                      <CheckCircle2
                        size={12}
                        style={{ marginRight: '4px' }}
                        aria-hidden="true"
                      />
                      {Math.max(
                        0,
                        floorRooms.length - occupiedFloorRooms.length,
                      )}{' '}
                      Bebas Jadwal Kuliah
                    </Badge>
                  </div>
                  {occupiedFloorRooms.length > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowOccupiedList((prev) => !prev)}
                    >
                      <span>
                        {showOccupiedList
                          ? 'Tutup Daftar Terpakai'
                          : 'Lihat Ruangan Terpakai'}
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

                <AnimatePresence initial={false}>
                  {showOccupiedList && occupiedFloorRooms.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2 }}
                      style={{ overflow: 'hidden' }}
                    >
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
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {floorPlan && (
                <FloorPlanViewer
                  building={selectedBuilding}
                  floorNumber={selectedFloor}
                  layout={floorPlan}
                  rooms={floorRooms}
                  occupiedRoomIds={occupiedRoomIds}
                  roomSessionCountById={roomSessionCountById}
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
                              <div className="rmb-floorplan-search-empty">
                                Ruangan tidak ditemukan
                              </div>
                            ) : (
                              filteredFloorRooms.map((room) => (
                                <button
                                  key={room.id}
                                  type="button"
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
                                    Lt. {room.floor}
                                  </span>
                                </button>
                              ))
                            )}
                          </div>
                        )}
                      </div>

                      <select
                        aria-label="Pilih lantai gedung"
                        className="rmb-floorplan-floor-select"
                        value={selectedFloor}
                        onChange={(e) => {
                          setSelectedFloor(Number(e.target.value));
                          setSelectedRoomId(null);
                          setSearchQuery('');
                        }}
                      >
                        {selectedBuilding.floors.map((f) => {
                          const count = buildingRooms.filter(
                            (r) => r.floor === f.floorNumber,
                          ).length;
                          return (
                            <option key={f.floorNumber} value={f.floorNumber}>
                              Lantai {f.floorNumber} ({count} Ruang)
                            </option>
                          );
                        })}
                      </select>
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
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 'var(--space-4)',
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        gap: 'var(--space-2)',
                        marginBottom: 'var(--space-2)',
                        flexWrap: 'wrap',
                      }}
                    >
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
                    <h4 style={{ margin: 0 }}>{selectedRoom.name}</h4>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      gap: 'var(--space-2)',
                      flexWrap: 'wrap',
                    }}
                  >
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
              </Card>

              {availabilityQuery.isLoading ? (
                <Card>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 'var(--space-2)',
                    }}
                  >
                    <Loader2 size={18} className="pj-spin" aria-hidden="true" />
                    <span>Memuat jadwal ruangan...</span>
                  </div>
                </Card>
              ) : availabilityQuery.isError || !availabilityQuery.data ? (
                <Alert tone="danger">
                  Gagal memuat ketersediaan jadwal ruangan dari server.
                </Alert>
              ) : (
                <RoomScheduleTimeline
                  availability={availabilityQuery.data}
                  selectedSchedule={selectedSchedule}
                  roomCapacity={selectedRoom.capacity}
                  onSelectEmptySlot={handleOpenFormWithSlot}
                  onRequestMergeFromBlock={handleOpenFormWithMerge}
                />
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
