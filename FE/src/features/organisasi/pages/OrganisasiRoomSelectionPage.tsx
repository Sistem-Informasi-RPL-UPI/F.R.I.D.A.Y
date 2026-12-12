import { useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Calendar,
  Check,
  Clock,
  Layers,
  Loader2,
  MapPin,
  Package,
  Search,
  Users,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { shouldUseBackendApi } from '../../../shared/api/client';
import {
  BOOKABLE_BUILDINGS,
  CampusMapSelector,
  FloorPlanViewer,
  SharedRoomScheduleTimeline,
  buildBookableRooms,
  computeOccupiedRoomIdsForDate,
  computeRoomSessionCountsForDate,
  fetchBackendScheduledCourses,
  fetchBookableRoomsFromApi,
  getDefaultFloorForBuilding,
  getFloorPlan,
  getTodayIsoDate,
  type AvailabilityTimeSlot,
  type BookableBuildingId,
  type BookableRoom,
} from '../../../shared/campus-map';
import { useJadwalStore } from '../../../shared/jadwal';
import { Alert, Badge, Button, Card, Input } from '../../../shared/ui';
import { useCurrentUser } from '../../auth';
import {
  DEMO_ORGANISASI_USER,
  ORGANISASI_QUERY_KEYS,
  fetchOrgRoomAvailability,
  submitOrganizationRoomLoan,
  type SubmitOrgRoomLoanPayload,
} from '../api/organisasiApi';
import { OrgActivityCalendar } from '../components/OrgActivityCalendar';
import { OrganizationBookingModal } from '../components/OrganizationBookingModal';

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
  const [selectedRoom, setSelectedRoom] = useState<BookableRoom | null>(null);
  const [hoveredRoomId, setHoveredRoomId] = useState<string | null>(null);
  const [roomSearch, setRoomSearch] = useState('');
  const [bookingDate, setBookingDate] = useState<string>(getTodayIsoDate());
  const [apiRooms, setApiRooms] = useState<BookableRoom[] | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'room' | 'items_only'>('room');
  const [initialSlotId, setInitialSlotId] = useState<number | null>(null);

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
    enabled: step === 3 && Boolean(selectedRoom && resolvedRoomId),
  });

  function handleSelectBuilding(buildingId: BookableBuildingId) {
    if (buildingId !== selectedBuildingId) {
      const building = BOOKABLE_BUILDINGS.find((b) => b.id === buildingId);
      const roomsForBld = allRooms.filter((r) => r.buildingId === buildingId);
      setSelectedFloor(
        building ? getDefaultFloorForBuilding(building, roomsForBld) : 1,
      );
      setSelectedRoom(null);
      setRoomSearch('');
    }
    setSelectedBuildingId(buildingId);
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
    setSelectedRoom(null);
    setRoomSearch('');
    setStep(2);
  }

  function handleSelectRoom(room: BookableRoom) {
    setSelectedRoom(room);
    setStep(3);
  }

  function handleSelectEmptySlot(slot: AvailabilityTimeSlot) {
    setModalMode('room');
    setInitialSlotId(slot.id);
    setModalOpen(true);
  }

  function handleOpenItemsOnlyModal() {
    setModalMode('items_only');
    setInitialSlotId(null);
    setModalOpen(true);
  }

  async function handleSubmitBooking(payload: SubmitOrgRoomLoanPayload) {
    await submitOrganizationRoomLoan(payload);
    toast.success(
      'Pengajuan berhasil disimpan. Silakan urus dokumen manual lalu unggah dokumen final.',
    );
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ['organisasi', 'calendar'],
      }),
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
  }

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
              <span>Tanggal Kegiatan</span>
            </label>
            <Input
              id="org-context-date"
              type="date"
              min={getTodayIsoDate()}
              value={bookingDate}
              onChange={(e) => setBookingDate(e.target.value)}
            />
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={handleOpenItemsOnlyModal}
          >
            <Package size={14} aria-hidden="true" />
            <span>Ajukan Barang Saja</span>
          </Button>

          <Link to="/organisasi/pengajuan">
            <Button variant="outline" size="sm">
              <span>Status &amp; Dokumen Final</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* Kalender Kegiatan Ormawa */}
      <OrgActivityCalendar
        selectedDate={bookingDate}
        onSelectDate={(nextDate) => setBookingDate(nextDate)}
      />

      {/* Stepper 3 Langkah */}
      <nav
        className="rmb-stepper"
        style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}
        aria-label="Tahapan Pemilihan Ruangan Organisasi"
      >
        <div className="rmb-stepper__item">
          <button
            type="button"
            className={clsx(
              'rmb-stepper__btn',
              step === 1 && 'rmb-stepper__btn--active',
              step > 1 && 'rmb-stepper__btn--completed',
            )}
            aria-current={step === 1 ? 'step' : undefined}
            onClick={() => setStep(1)}
          >
            <span className="rmb-stepper__num">
              {step > 1 ? <Check size={16} aria-hidden="true" /> : '1'}
            </span>
            <span className="rmb-stepper__text">
              <span className="rmb-stepper__label">Pilih Gedung</span>
              <span className="rmb-stepper__sub">
                {activeBuilding ? activeBuilding.name : 'Gedung A, B, atau E'}
              </span>
            </span>
          </button>
        </div>

        <div className="rmb-stepper__item">
          <button
            type="button"
            disabled={!activeBuilding}
            className={clsx(
              'rmb-stepper__btn',
              step === 2 && 'rmb-stepper__btn--active',
              step > 2 && 'rmb-stepper__btn--completed',
              !activeBuilding && 'rmb-stepper__btn--disabled',
            )}
            aria-current={step === 2 ? 'step' : undefined}
            onClick={() => {
              if (activeBuilding) setStep(2);
            }}
          >
            <span className="rmb-stepper__num">
              {step > 2 ? <Check size={16} aria-hidden="true" /> : '2'}
            </span>
            <span className="rmb-stepper__text">
              <span className="rmb-stepper__label">Lantai &amp; Ruangan</span>
              <span className="rmb-stepper__sub">
                {selectedRoom
                  ? `${selectedRoom.shortCode ?? selectedRoom.code} • ${selectedRoom.name}`
                  : activeBuilding
                    ? `${activeBuilding.name} • Lantai ${selectedFloor}`
                    : 'Denah & daftar ruangan'}
              </span>
            </span>
          </button>
        </div>

        <div className="rmb-stepper__item">
          <button
            type="button"
            disabled={!selectedRoom}
            className={clsx(
              'rmb-stepper__btn',
              step === 3 && 'rmb-stepper__btn--active',
              !selectedRoom && 'rmb-stepper__btn--disabled',
            )}
            aria-current={step === 3 ? 'step' : undefined}
            onClick={() => {
              if (selectedRoom) setStep(3);
            }}
          >
            <span className="rmb-stepper__num">3</span>
            <span className="rmb-stepper__text">
              <span className="rmb-stepper__label">Jadwal &amp; Ajukan</span>
              <span className="rmb-stepper__sub">
                {selectedRoom
                  ? `${selectedRoom.shortCode ?? selectedRoom.code}`
                  : 'Cek slot & upload SPM'}
              </span>
            </span>
          </button>
        </div>
      </nav>

      {/* Step Content */}
      <motion.div
        key={step}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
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
                      ? `Lanjut Pilih Lantai & Denah (${activeBuilding.name})`
                      : 'Pilih Gedung Terlebih Dahulu'}
                  </span>
                  <ArrowRight size={16} aria-hidden="true" />
                </Button>
                <p className="rmb-building-panel__note">
                  Setiap pengajuan organisasi langsung menahan slot ruangan
                  hingga verifikasi admin dan proses SIK selesai.
                </p>
              </div>
            </aside>
          </div>
        )}

        {/* STEP 2: LANTAI & RUANGAN */}
        {step === 2 && activeBuilding && (
          <div className="rmb-step-panel">
            <div className="rmb-results-context">
              <div className="rmb-results-context__info">
                <div className="rmb-selected-banner__badges">
                  <Badge tone="primary">{activeBuilding.name}</Badge>
                  <Badge tone="secondary">Lantai {selectedFloor}</Badge>
                </div>
                <h4 className="rmb-results-context__title">
                  Pilih Ruangan — {activeBuilding.name}, Lantai {selectedFloor}
                </h4>
                <p className="rmb-results-context__desc">
                  Klik ruangan pada denah lantai atau pilih tombol &ldquo;Lihat
                  Jadwal &amp; Ajukan&rdquo; pada kartu di bawah.
                </p>
              </div>

              <div className="rmb-results-context__actions">
                <Button variant="outline" size="sm" onClick={() => setStep(1)}>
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
                    {selectedFloor} yang cocok dengan kata kunci pencarian Anda.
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
                            : 'Lihat Jadwal & Ajukan'}
                        </span>
                      </Button>
                    </div>
                  </article>
                ))}
              </div>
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
                      <span>Tanggal Kegiatan (Senin–Minggu)</span>
                    </label>
                    <Input
                      id="org-booking-date"
                      type="date"
                      min={getTodayIsoDate()}
                      value={bookingDate}
                      onChange={(e) => setBookingDate(e.target.value)}
                    />
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setStep(2)}
                  >
                    <ArrowLeft size={14} aria-hidden="true" />
                    <span>Ganti Ruangan</span>
                  </Button>

                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setModalMode('room');
                      setInitialSlotId(null);
                      setModalOpen(true);
                    }}
                  >
                    <Clock size={14} aria-hidden="true" />
                    <span>Ajukan Jam Manual</span>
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
                emptySlotHint="Klik untuk ajukan peminjaman organisasi pada slot ini"
              />
            ) : null}
          </div>
        )}
      </motion.div>

      <OrganizationBookingModal
        open={
          modalOpen && (modalMode === 'items_only' || Boolean(selectedRoom))
        }
        onClose={() => setModalOpen(false)}
        user={currentUser}
        room={modalMode === 'room' ? selectedRoom : null}
        bookingDate={bookingDate}
        timeSlots={
          modalMode === 'room' ? (availabilityQuery.data?.time_slots ?? []) : []
        }
        blocks={
          modalMode === 'room' ? (availabilityQuery.data?.blocks ?? []) : []
        }
        initialSlotId={initialSlotId}
        onSubmitBooking={handleSubmitBooking}
      />
    </div>
  );
}
