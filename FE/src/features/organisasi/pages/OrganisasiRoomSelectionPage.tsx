import { useQuery, useQueryClient } from '@tanstack/react-query';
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
  MapPin,
  Search,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { shouldUseBackendApi } from '../../../shared/api/client';
import {
  BOOKABLE_BUILDINGS,
  CampusMapSelector,
  FloorPlanViewer,
  SharedRoomScheduleTimeline,
  buildAcademicBlocksForRoom,
  buildBookableRooms,
  computeOccupiedRoomIdsForDate,
  computeRoomSessionCountsForDate,
  fetchBackendScheduledCourses,
  fetchBookableRoomsFromApi,
  formatIsoDateToDayOfWeek,
  getDayNameFromDate,
  getDefaultFloorForBuilding,
  getFloorPlan,
  getTodayIsoDate,
  type AvailabilityTimeSlot,
  type BookableBuildingId,
  type BookableRoom,
  type RoomAvailabilityResponse,
} from '../../../shared/campus-map';
import { useJadwalStore } from '../../../shared/jadwal';
import { Badge, Button, Card, Input } from '../../../shared/ui';
import { useCurrentUser } from '../../auth';
import {
  DEMO_ORGANISASI_USER,
  ORGANISASI_QUERY_KEYS,
  fetchOrgRoomAvailability,
  submitOrganizationRoomLoan,
  type SubmitOrgRoomLoanPayload,
} from '../api/organisasiApi';
import { OrgRoomBreadcrumb } from '../components/OrgRoomBreadcrumb';
import { OrganizationBookingPanel } from '../components/OrganizationBookingPanel';

type SelectionStep = 1 | 2 | 3;

const EMPTY_OCCUPIED_ROOMS = new Set<number>();

export function OrganisasiRoomSelectionPage() {
  const queryClient = useQueryClient();
  const isBackendMode = shouldUseBackendApi();
  const { rooms: jadwalRooms, scheduledCourses } = useJadwalStore();
  const userQuery = useCurrentUser(isBackendMode);
  const currentUser = userQuery.data ?? DEMO_ORGANISASI_USER;

  const backendScheduledCoursesQuery = useQuery({
    queryKey: ['shared', 'jadwal', 'scheduled-courses'],
    queryFn: fetchBackendScheduledCourses,
    enabled: isBackendMode,
    retry: false,
  });

  const effectiveScheduledCourses =
    backendScheduledCoursesQuery.data ?? scheduledCourses;

  const [step, setStep] = useState<SelectionStep>(1);
  const [selectedBuildingId, setSelectedBuildingId] =
    useState<BookableBuildingId | null>(null);
  const [hoveredBuildingId, setHoveredBuildingId] =
    useState<BookableBuildingId | null>(null);
  const [selectedFloor, setSelectedFloor] = useState<number>(1);
  const [selectedRooms, setSelectedRooms] = useState<BookableRoom[]>([]);
  const [inspectedRoomId, setInspectedRoomId] = useState<string | null>(null);
  const [hoveredRoomId, setHoveredRoomId] = useState<string | null>(null);
  const [roomSearch, setRoomSearch] = useState('');
  const [showOccupiedList, setShowOccupiedList] = useState(false);
  const [bookingDate, setBookingDate] = useState<string>(getTodayIsoDate());
  const [apiRooms, setApiRooms] = useState<BookableRoom[] | null>(null);

  const [selectedSlotId, setSelectedSlotId] = useState<number | null>(null);

  const selectedRoom = useMemo(
    () =>
      selectedRooms.find((r) => r.id === inspectedRoomId) ??
      selectedRooms[0] ??
      null,
    [selectedRooms, inspectedRoomId],
  );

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

  const floorRooms = useMemo(() => {
    return buildingRooms.filter((r) => r.floor === selectedFloor);
  }, [buildingRooms, selectedFloor]);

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

  const targetDayOfWeek = formatIsoDateToDayOfWeek(bookingDate);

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

  const highlightedRoomIds = useMemo(() => {
    if (!roomSearch.trim()) return undefined;
    return new Set(filteredFloorRooms.map((r) => r.id));
  }, [filteredFloorRooms, roomSearch]);

  const resolvedRoomId = useMemo(() => {
    if (!selectedRoom) return null;
    if (selectedRoom.backendRoomId) return selectedRoom.backendRoomId;
    const match = selectedRoom.id.match(/(\d+)$/);
    const parsed = match ? Number(match[1]) : 1;
    return parsed > 0 ? parsed : 1;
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
    enabled: step === 3 && selectedRoom !== null && resolvedRoomId !== null,
  });

  function handleSelectBuilding(buildingId: BookableBuildingId) {
    if (buildingId !== selectedBuildingId) {
      const building = BOOKABLE_BUILDINGS.find((b) => b.id === buildingId);
      const roomsForBld = allRooms.filter((r) => r.buildingId === buildingId);
      setSelectedFloor(
        building ? getDefaultFloorForBuilding(building, roomsForBld) : 1,
      );
      setSelectedRoomIdReset();
      setRoomSearch('');
    }
    setSelectedBuildingId(buildingId);
  }

  function setSelectedRoomIdReset() {
    setSelectedRooms([]);
    setInspectedRoomId(null);
  }

  function handleQuickProceed(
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
    setSelectedRoomIdReset();
    setRoomSearch('');
    setStep(2);
  }

  function handleSelectRoom(room: BookableRoom) {
    if (room.learningOnly) return;
    setSelectedFloor(room.floor);
    setSelectedRooms([room]);
    setInspectedRoomId(room.id);
    setSelectedSlotId(null);
    setRoomSearch('');
    setStep(3);
  }

  function handleAddRoom(room: BookableRoom) {
    setSelectedRooms((prev) =>
      prev.some((item) => item.id === room.id) ? prev : [...prev, room],
    );
    setInspectedRoomId(room.id);
  }

  function handleRemoveRoom(roomId: string) {
    setSelectedRooms((prev) => {
      if (prev.length <= 1) return prev;
      const next = prev.filter((item) => item.id !== roomId);
      if (inspectedRoomId === roomId) {
        setInspectedRoomId(next[0]?.id ?? null);
      }
      return next;
    });
  }

  function handleSelectEmptySlot(slot: AvailabilityTimeSlot) {
    setSelectedSlotId(slot.id);
  }

  async function handleSubmitBooking(payload: SubmitOrgRoomLoanPayload) {
    const created = await submitOrganizationRoomLoan(payload);
    toast.success(
      created.length > 1
        ? `Pengajuan peminjaman ${created.length} ruangan berhasil dikirim dan slot telah ditahan.`
        : 'Pengajuan peminjaman ruangan berhasil dikirim dan slot telah ditahan.',
    );
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ['organisasi', 'room-availability'],
      }),
      queryClient.invalidateQueries({
        queryKey: ['organisasi', 'room-loans'],
      }),
      queryClient.invalidateQueries({
        queryKey: ORGANISASI_QUERY_KEYS.notifications,
      }),
    ]);
  }

  const fallbackAvailability = useMemo<RoomAvailabilityResponse>(
    () => ({
      room: selectedRoom
        ? {
            id: resolvedRoomId ?? 1,
            code: selectedRoom.code,
            short_code: selectedRoom.shortCode ?? null,
            name: selectedRoom.name,
            floor: selectedRoom.floor,
            capacity: selectedRoom.capacity,
            room_type: selectedRoom.category,
          }
        : null,
      mode: 'date',
      date: bookingDate,
      day_of_week: targetDayOfWeek,
      day_name: getDayNameFromDate(bookingDate) ?? 'Senin',
      academic_period: null,
      schedule_run_id: null,
      time_slots: [],
      blocks: [],
    }),
    [selectedRoom, resolvedRoomId, bookingDate, targetDayOfWeek],
  );

  const activeAvailability = availabilityQuery.data ?? fallbackAvailability;

  return (
    <div className="org-page">
      {/* Context Banner Organisasi */}
      <div className="org-context-bar">
        <div className="org-context-bar__identity">
          <div className="org-context-bar__org-row">
            <Badge tone="primary">Organisasi</Badge>
            <span className="org-context-bar__name">{currentUser.name}</span>
            <Badge tone="secondary">
              <span className="org-mono">
                {currentUser.nim_nip ?? 'ORMAWA'}
              </span>
            </Badge>
          </div>
        </div>

        <div className="org-context-bar__controls">
          <div className="org-date-control">
            <label
              htmlFor="org-context-date"
              className="org-date-control__label"
            >
              <Calendar size={14} aria-hidden="true" />
              <span>Tanggal:</span>
            </label>
            <Input
              id="org-context-date"
              type="date"
              min={getTodayIsoDate()}
              value={bookingDate}
              onChange={(e) => setBookingDate(e.target.value)}
            />
          </div>

          <Link to="/organisasi/pengajuan">
            <Button variant="outline" size="sm">
              <span>Status &amp; Upload SIK</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* Pill Breadcrumb Navigasi Tahap + Ringkasan Okupansi Step 2 */}
      <div className="org-toolbar-row">
        <OrgRoomBreadcrumb
          activeStep={step}
          canGoStep2={Boolean(activeBuilding)}
          canGoStep3={Boolean(selectedRoom)}
          onNavigateStep={(target) => setStep(target)}
        />

        {step === 2 && activeBuilding && (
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
              {Math.max(0, floorRooms.length - occupiedFloorRooms.length)} Bebas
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
          {/* STEP 1: PILIH GEDUNG (Denah Kampus + Dual Card Selector) */}
          {step === 1 && (
            <div className="rmb-step1-grid">
              <CampusMapSelector
                buildings={BOOKABLE_BUILDINGS}
                roomCountByBuilding={roomCountByBuilding}
                selectedBuildingId={selectedBuildingId}
                hoveredBuildingId={hoveredBuildingId}
                onHoverBuilding={setHoveredBuildingId}
                onSelectBuilding={handleSelectBuilding}
                onQuickProceed={(id) => handleQuickProceed(id)}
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
                                      handleQuickProceed(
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
                      if (activeBuilding) setStep(2);
                    }}
                  >
                    <span>
                      {activeBuilding
                        ? `Lihat Ruangan (${activeBuilding.name})`
                        : 'Pilih Gedung Terlebih Dahulu'}
                    </span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </Button>
                </div>
              </aside>
            </div>
          )}

          {/* STEP 2: LANTAI & RUANGAN */}
          {step === 2 && activeBuilding && (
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
                            effectiveScheduledCourses,
                            room,
                            targetDayOfWeek,
                          );
                          return (
                            <div key={room.id} className="rmb-occupied-item">
                              <div className="rmb-occupied-item__main">
                                <div className="rmb-occupied-item__title-row">
                                  <Badge tone="primary">
                                    <span className="org-mono">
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
                                disabled={Boolean(room.learningOnly)}
                                onClick={() => handleSelectRoom(room)}
                              >
                                <span>
                                  {room.learningOnly
                                    ? 'Khusus Pembelajaran'
                                    : 'Cek Slot'}
                                </span>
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
                  onSelectRoom={handleSelectRoom}
                  onOpenBooking={handleSelectRoom}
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
                          aria-label="Cari ruangan organisasi"
                          placeholder="Cari kode atau nama ruangan..."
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

                        {roomSearch.trim() && (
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
                                      : `Lt. ${room.floor}`}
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
                          setSelectedRoomIdReset();
                          setRoomSearch('');
                        }}
                      >
                        {activeBuilding.floors.map((f) => {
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

          {/* STEP 3: JADWAL RUANGAN & AJUKAN */}
          {step === 3 && selectedRoom && (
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
                          ? `${availabilityQuery.data.day_name} • ${bookingDate}`
                          : bookingDate}
                      </Badge>
                    </div>
                    <h4
                      className="org-room-summary-card__title"
                      style={{ margin: 0 }}
                    >
                      {selectedRoom.name}
                    </h4>
                  </div>

                  <div className="org-room-summary-card__controls">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setStep(2)}
                    >
                      <ArrowLeft size={15} aria-hidden="true" />
                      <span>Ganti Ruangan</span>
                    </Button>
                  </div>
                </div>
              </Card>

              <SharedRoomScheduleTimeline
                availability={activeAvailability}
                dayStart="00:00"
                dayEnd="24:00"
                isLoading={availabilityQuery.isLoading}
                errorMessage={
                  availabilityQuery.isError
                    ? 'Gagal memuat ketersediaan ruangan. Silakan coba lagi.'
                    : null
                }
                onSelectEmptySlot={handleSelectEmptySlot}
                emptySlotHint="Klik untuk ajukan peminjaman organisasi pada slot ini"
                timelineHeaderExtra={
                  selectedRooms.length > 1 ? (
                    <div
                      className="org-timeline-room-tabs"
                      role="tablist"
                      aria-label="Pilih ruangan untuk melihat timeline"
                    >
                      {selectedRooms.map((r) => {
                        const isActive = r.id === selectedRoom.id;
                        return (
                          <button
                            key={r.id}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            className={clsx(
                              'org-timeline-room-tab',
                              isActive && 'org-timeline-room-tab--active',
                            )}
                            onClick={() => setInspectedRoomId(r.id)}
                          >
                            {r.shortCode ?? r.code}
                          </button>
                        );
                      })}
                    </div>
                  ) : undefined
                }
                leftSlot={
                  <OrganizationBookingPanel
                    user={currentUser}
                    selectedRooms={selectedRooms}
                    allBookableRooms={allRooms}
                    onAddRoom={handleAddRoom}
                    onRemoveRoom={handleRemoveRoom}
                    bookingDate={bookingDate}
                    timeSlots={activeAvailability.time_slots}
                    blocks={activeAvailability.blocks}
                    selectedSlotId={selectedSlotId}
                    onClearSelectedSlot={() => setSelectedSlotId(null)}
                    onSubmitBooking={handleSubmitBooking}
                  />
                }
              />
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
