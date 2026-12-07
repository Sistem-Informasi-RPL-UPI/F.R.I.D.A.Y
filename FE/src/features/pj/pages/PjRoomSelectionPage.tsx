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
  Search,
  Users,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { shouldUseBackendApi } from '../../../shared/api/client';
import {
  BOOKABLE_BUILDINGS,
  buildBookableRooms,
  CampusMapSelector,
  fetchBookableRoomsFromApi,
  FloorPlanViewer,
  getDefaultFloorForBuilding,
  getFloorPlan,
  getTodayIsoDate,
  type BookableBuildingId,
  type BookableRoom,
} from '../../../shared/campus-map';
import { useJadwalStore } from '../../../shared/jadwal';
import { Alert, Badge, Button, Card, Input } from '../../../shared/ui';
import { useCurrentUser } from '../../auth';
import {
  buildDemoRoomAvailability,
  DEMO_PJ_USER,
  fetchMySchedules,
  fetchRoomAvailability,
  PJ_QUERY_KEYS,
  submitMergeRequest,
  submitScheduleChange,
  type AvailabilityTimeSlot,
  type RoomScheduleBlock,
  type SubmitScheduleChangePayload,
} from '../api/pjApi';
import { RoomScheduleTimeline } from '../components/RoomScheduleTimeline';
import { ScheduleChangeFormModal } from '../components/ScheduleChangeFormModal';
import {
  DAY_OPTIONS,
  formatIsoDateToDayOfWeek,
} from '../utils/scheduleSlotHelpers';

type SelectionStep = 1 | 2 | 3;

interface LocationState {
  scheduleEntryId?: number;
  changeType?: 'temporary' | 'permanent';
}

export function PjRoomSelectionPage() {
  const location = useLocation();
  const routeState = (location.state as LocationState | null) ?? null;
  const queryClient = useQueryClient();
  const { rooms: jadwalRooms } = useJadwalStore();
  const useBackend = shouldUseBackendApi();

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
  const [selectedEntryId, setSelectedEntryId] = useState<number | null>(
    routeState?.scheduleEntryId ?? null,
  );
  const [changeType, setChangeType] = useState<'temporary' | 'permanent'>(
    routeState?.changeType ?? 'temporary',
  );
  const [targetDate, setTargetDate] = useState<string>(() => getTodayIsoDate());
  const [targetDayOfWeek, setTargetDayOfWeek] = useState<number>(1);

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

  const [step, setStep] = useState<SelectionStep>(1);
  const [selectedBuildingId, setSelectedBuildingId] =
    useState<BookableBuildingId | null>(null);
  const [hoveredBuildingId, setHoveredBuildingId] =
    useState<BookableBuildingId | null>(null);
  const [selectedFloor, setSelectedFloor] = useState<number | null>(null);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [hoveredRoomId, setHoveredRoomId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [apiRooms, setApiRooms] = useState<BookableRoom[] | null>(null);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [initialSlotId, setInitialSlotId] = useState<number | null>(null);
  const [initialMergeBlock, setInitialMergeBlock] =
    useState<RoomScheduleBlock | null>(null);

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

  const effectiveDayOfWeek =
    changeType === 'temporary'
      ? formatIsoDateToDayOfWeek(targetDate)
      : targetDayOfWeek;

  const availabilityQuery = useQuery({
    queryKey: PJ_QUERY_KEYS.roomAvailability(
      selectedRoom?.backendRoomId ?? 0,
      changeType === 'temporary' ? 'date' : 'day_of_week',
      changeType === 'temporary' ? targetDate : targetDayOfWeek,
    ),
    queryFn: () => {
      if (!selectedRoom) {
        throw new Error('Room not selected');
      }
      if (useBackend && selectedRoom.backendRoomId) {
        return fetchRoomAvailability(
          selectedRoom.backendRoomId,
          changeType === 'temporary'
            ? { date: targetDate }
            : { day_of_week: targetDayOfWeek },
        );
      }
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
        changeType === 'temporary'
          ? { date: targetDate }
          : { day_of_week: targetDayOfWeek },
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
    setSelectedRoomId(room.id);
    setStep(3);
  }

  function handleOpenModalWithSlot(slot: AvailabilityTimeSlot) {
    setInitialSlotId(slot.id);
    setInitialMergeBlock(null);
    setModalOpen(true);
  }

  function handleOpenModalWithMerge(block: RoomScheduleBlock) {
    setInitialSlotId(null);
    setInitialMergeBlock(block);
    setModalOpen(true);
  }

  function handleOpenModalManual() {
    setInitialSlotId(null);
    setInitialMergeBlock(null);
    setModalOpen(true);
  }

  async function handleSubmitChange(payload: SubmitScheduleChangePayload) {
    await submitScheduleChange(payload);
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: PJ_QUERY_KEYS.roomAvailability(
          selectedRoom?.backendRoomId ?? 0,
          changeType === 'temporary' ? 'date' : 'day_of_week',
          changeType === 'temporary' ? targetDate : targetDayOfWeek,
        ),
      }),
      queryClient.invalidateQueries({ queryKey: PJ_QUERY_KEYS.mySchedules }),
      queryClient.invalidateQueries({
        queryKey: PJ_QUERY_KEYS.scheduleChanges,
      }),
    ]);
  }

  async function handleSubmitMerge(payload: SubmitScheduleChangePayload) {
    await submitMergeRequest(payload);
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: PJ_QUERY_KEYS.roomAvailability(
          selectedRoom?.backendRoomId ?? 0,
          changeType === 'temporary' ? 'date' : 'day_of_week',
          changeType === 'temporary' ? targetDate : targetDayOfWeek,
        ),
      }),
      queryClient.invalidateQueries({ queryKey: PJ_QUERY_KEYS.mySchedules }),
      queryClient.invalidateQueries({
        queryKey: PJ_QUERY_KEYS.scheduleChanges,
      }),
    ]);
  }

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

      {/* Konteks Jadwal Asal + Tipe Perubahan */}
      {!selectedSchedule ? (
        <Alert tone="warning">
          Anda belum memiliki jadwal kelas resmi yang disetujui admin.{' '}
          <Link to="/pj/klaim">Buka halaman Klaim PJ</Link>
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
              className="pj-type-toggle"
              role="group"
              aria-label="Tipe perpindahan"
            >
              <button
                type="button"
                className={clsx(
                  'pj-type-toggle__btn',
                  changeType === 'temporary' && 'pj-type-toggle__btn--active',
                )}
                onClick={() => setChangeType('temporary')}
              >
                Pindah Sementara
              </button>
              <button
                type="button"
                className={clsx(
                  'pj-type-toggle__btn',
                  changeType === 'permanent' && 'pj-type-toggle__btn--active',
                )}
                onClick={() => setChangeType('permanent')}
              >
                Pindah Permanen
              </button>
            </div>

            {changeType === 'temporary' ? (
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
            ) : (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 'var(--space-2)',
                }}
              >
                <label
                  htmlFor="pj-target-day"
                  style={{ fontSize: '0.85rem', fontWeight: 600 }}
                >
                  Hari:
                </label>
                <select
                  id="pj-target-day"
                  className="pj-select"
                  value={targetDayOfWeek}
                  onChange={(e) => setTargetDayOfWeek(Number(e.target.value))}
                >
                  {DAY_OPTIONS.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Stepper 3 Langkah */}
      <nav className="rmb-stepper" aria-label="Tahapan pemilihan ruangan PJ">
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
                {selectedBuilding
                  ? selectedBuilding.name
                  : 'Gedung A, B, atau E'}
              </span>
            </span>
          </button>
        </div>

        <div className="rmb-stepper__item">
          <button
            type="button"
            disabled={!selectedBuilding}
            className={clsx(
              'rmb-stepper__btn',
              step === 2 && 'rmb-stepper__btn--active',
              step > 2 && 'rmb-stepper__btn--completed',
              !selectedBuilding && 'rmb-stepper__btn--disabled',
            )}
            aria-current={step === 2 ? 'step' : undefined}
            onClick={() => (selectedBuilding ? setStep(2) : undefined)}
          >
            <span className="rmb-stepper__num">
              {step > 2 ? <Check size={16} aria-hidden="true" /> : '2'}
            </span>
            <span className="rmb-stepper__text">
              <span className="rmb-stepper__label">Lantai &amp; Ruangan</span>
              <span className="rmb-stepper__sub">
                {selectedBuilding && selectedFloor !== null
                  ? `${selectedBuilding.name} • Lantai ${selectedFloor}`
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
            onClick={() => (selectedRoom ? setStep(3) : undefined)}
          >
            <span className="rmb-stepper__num">3</span>
            <span className="rmb-stepper__text">
              <span className="rmb-stepper__label">Jadwal &amp; Ajukan</span>
              <span className="rmb-stepper__sub">
                {selectedRoom
                  ? `${selectedRoom.shortCode ?? selectedRoom.code}`
                  : 'Slot & formulir perubahan'}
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
            <div className="rmb-results-context">
              <div className="rmb-results-context__info">
                <div className="rmb-selected-banner__badges">
                  <Badge tone="primary">{selectedBuilding.name}</Badge>
                  <Badge tone="secondary">Lantai {selectedFloor}</Badge>
                </div>
                <h4 className="rmb-results-context__title">
                  Pilih Ruangan — {selectedBuilding.name}, Lantai{' '}
                  {selectedFloor}
                </h4>
                <p className="rmb-results-context__desc">
                  Klik ruangan pada denah atau tombol &ldquo;Lihat Jadwal
                  Ruangan&rdquo; pada kartu di bawah.
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={() => setStep(1)}>
                <ArrowLeft size={16} aria-hidden="true" />
                <span>Ganti Gedung</span>
              </Button>
            </div>

            <div className="rmb-floor-search-row">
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
              </div>

              <div className="rmb-floor-switcher__pills">
                {selectedBuilding.floors.map((f) => {
                  const count = buildingRooms.filter(
                    (r) => r.floor === f.floorNumber,
                  ).length;
                  return (
                    <button
                      key={f.floorNumber}
                      type="button"
                      aria-pressed={f.floorNumber === selectedFloor}
                      className={clsx(
                        'rmb-floor-tab',
                        f.floorNumber === selectedFloor &&
                          'rmb-floor-tab--active',
                      )}
                      onClick={() => {
                        setSelectedFloor(f.floorNumber);
                        setSelectedRoomId(null);
                        setSearchQuery('');
                      }}
                    >
                      <span>Lantai {f.floorNumber}</span>
                      <span className="rmb-floor-tab__badge">
                        {count} Ruang
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {floorPlan && (
              <FloorPlanViewer
                building={selectedBuilding}
                floorNumber={selectedFloor}
                layout={floorPlan}
                rooms={floorRooms}
                occupiedRoomIds={new Set<number>()}
                selectedRoomId={selectedRoomId}
                hoveredRoomId={hoveredRoomId}
                onHoverRoom={setHoveredRoomId}
                onSelectRoom={(room) => setSelectedRoomId(room.id)}
                onOpenBooking={handleOpenRoomSchedule}
              />
            )}

            <div className="rmb-room-grid">
              {filteredFloorRooms.map((room) => (
                <article
                  key={room.id}
                  data-testid={`pj-room-card-${room.code}`}
                  className={clsx(
                    'rmb-room-card',
                    selectedRoomId === room.id && 'rmb-room-card--highlighted',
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
                    <Badge tone="secondary">{room.category}</Badge>
                  </div>

                  <div className="rmb-room-card__title-row">
                    <h4 className="rmb-room-card__name">{room.name}</h4>
                  </div>

                  <div className="rmb-room-card__meta">
                    <span>
                      <Users size={15} aria-hidden="true" />
                      <span>Kapasitas {room.capacity} orang</span>
                    </span>
                    <span>
                      <Layers size={15} aria-hidden="true" />
                      <span>Lantai {room.floor}</span>
                    </span>
                  </div>

                  <div className="rmb-room-card__footer">
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => handleOpenRoomSchedule(room)}
                    >
                      <Clock size={15} aria-hidden="true" />
                      <span>Lihat Jadwal Ruangan</span>
                    </Button>
                  </div>
                </article>
              ))}
            </div>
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
                      {changeType === 'temporary'
                        ? `Sementara • ${targetDate}`
                        : `Permanen • Setiap ${DAY_OPTIONS.find((d) => d.value === targetDayOfWeek)?.label ?? 'Senin'}`}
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
                      onClick={handleOpenModalManual}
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
                onSelectEmptySlot={handleOpenModalWithSlot}
                onRequestMergeFromBlock={handleOpenModalWithMerge}
              />
            )}
          </div>
        )}
      </motion.div>

      {selectedRoom && selectedSchedule && availabilityQuery.data && (
        <ScheduleChangeFormModal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          user={user}
          scheduleItem={selectedSchedule}
          room={selectedRoom}
          changeType={changeType}
          targetDate={targetDate}
          targetDayOfWeek={effectiveDayOfWeek}
          timeSlots={availabilityQuery.data.time_slots}
          blocks={availabilityQuery.data.blocks}
          initialSlotId={initialSlotId}
          initialMergeBlock={initialMergeBlock}
          onSubmitChange={handleSubmitChange}
          onSubmitMerge={handleSubmitMerge}
        />
      )}
    </div>
  );
}
