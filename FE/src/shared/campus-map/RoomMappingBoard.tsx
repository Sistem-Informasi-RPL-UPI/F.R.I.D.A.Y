import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import {
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Layers,
  Search,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { shouldUseBackendApi } from '../api/client';
import { EmptyState } from '../components/empty-state/EmptyState';
import { ErrorState } from '../components/error-state/ErrorState';
import { useJadwalCourses, useJadwalRooms } from '../jadwal';
import {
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
} from '../ui';
import {
  BOOKABLE_BUILDINGS,
  buildBookableRooms,
  getDefaultFloorForBuilding,
  getFloorPlan,
  getTodayIsoDate,
  type BookableBuildingId,
  type BookableRoom,
} from './campusBuildings';
import { fetchBookableRoomsFromApi } from './campusRoomsApi';
import { FloorPlanViewer } from './FloorPlanViewer';
import {
  STANDARD_DEMO_TIME_SLOTS,
  buildAcademicBlocksForRoom,
  computeOccupiedRoomIdsForDate,
  computeRoomSessionCountsForDate,
  fetchBackendScheduledCourses,
  fetchSharedRoomAvailability,
  formatIsoDateToDayOfWeek,
  type RoomAvailabilityResponse,
} from './roomAvailability';
import { SharedRoomScheduleTimeline } from './SharedRoomScheduleTimeline';

export interface RoomMappingBoardProps {
  title?: string;
  description?: string;
}

const DAY_NAMES: Record<number, string> = {
  1: 'Senin',
  2: 'Selasa',
  3: 'Rabu',
  4: 'Kamis',
  5: 'Jumat',
  6: 'Sabtu',
  7: 'Minggu',
};

export function RoomMappingBoard({
  title = 'Pemetaan Visual & Okupansi Ruangan Kampus',
  description = 'Pantau denah interaktif Gedung A, B, E, dan F beserta ruangan yang sedang dipakai jadwal perkuliahan maupun masih tersedia.',
}: RoomMappingBoardProps) {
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

  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getTodayIsoDate(),
  );
  const [selectedBuildingId, setSelectedBuildingId] =
    useState<BookableBuildingId>('B');
  const [selectedFloor, setSelectedFloor] = useState<number>(1);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [hoveredRoomId, setHoveredRoomId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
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
        // Fallback ke daftar lokal
      });
    return () => {
      active = false;
    };
  }, [useBackend, jadwalRooms]);

  const allRooms = apiRooms ?? fallbackRooms;

  const selectedBuilding = useMemo(
    () =>
      BOOKABLE_BUILDINGS.find((b) => b.id === selectedBuildingId) ??
      BOOKABLE_BUILDINGS[1],
    [selectedBuildingId],
  );

  const buildingRooms = useMemo(
    () => allRooms.filter((r) => r.buildingId === selectedBuilding.id),
    [allRooms, selectedBuilding.id],
  );

  const floorRooms = useMemo(
    () => buildingRooms.filter((r) => r.floor === selectedFloor),
    [buildingRooms, selectedFloor],
  );

  const searchMatches = useMemo(() => {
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

  const occupiedRoomIds = useMemo(
    () =>
      computeOccupiedRoomIdsForDate(effectiveScheduledCourses, selectedDate),
    [effectiveScheduledCourses, selectedDate],
  );

  const roomSessionCountById = useMemo(
    () =>
      computeRoomSessionCountsForDate(
        effectiveScheduledCourses,
        allRooms,
        selectedDate,
      ),
    [effectiveScheduledCourses, allRooms, selectedDate],
  );

  const selectedRoom = useMemo(
    () => allRooms.find((r) => r.id === selectedRoomId) ?? null,
    [allRooms, selectedRoomId],
  );

  const floorPlan = useMemo(
    () => getFloorPlan(selectedBuilding.id, selectedFloor),
    [selectedBuilding.id, selectedFloor],
  );

  const dayOfWeek = formatIsoDateToDayOfWeek(selectedDate);

  const availabilityQuery = useQuery<RoomAvailabilityResponse>({
    queryKey: [
      'mapping-board',
      'room-availability',
      selectedRoom?.id ?? 'none',
      selectedDate,
    ],
    queryFn: async () => {
      if (!selectedRoom) {
        throw new Error('Room not selected');
      }
      if (useBackend && selectedRoom.backendRoomId) {
        return fetchSharedRoomAvailability(selectedRoom.backendRoomId, {
          date: selectedDate,
        });
      }
      const blocks = buildAcademicBlocksForRoom(
        effectiveScheduledCourses,
        selectedRoom,
        dayOfWeek,
      );
      return {
        room: {
          id: selectedRoom.backendRoomId ?? 1,
          building_code: `GD-${selectedRoom.buildingId}`,
          building_name: selectedBuilding.name,
          code: selectedRoom.code,
          short_code: selectedRoom.shortCode ?? null,
          name: selectedRoom.name,
          floor: selectedRoom.floor,
          capacity: selectedRoom.capacity,
          room_type: selectedRoom.category,
        },
        mode: 'date',
        date: selectedDate,
        day_of_week: dayOfWeek,
        day_name: DAY_NAMES[dayOfWeek] ?? 'Senin',
        academic_period: null,
        schedule_run_id: null,
        time_slots: STANDARD_DEMO_TIME_SLOTS.map((slot) => ({
          ...slot,
          id: dayOfWeek * 100 + slot.slot_order,
          day_of_week: dayOfWeek,
        })),
        blocks,
      };
    },
    enabled: selectedRoom !== null,
  });

  const occupiedBuildingRooms = useMemo(
    () =>
      buildingRooms.filter((r) => {
        const count = roomSessionCountById.get(r.id) ?? 0;
        const hasJadwal =
          r.jadwalRoomId !== undefined && occupiedRoomIds.has(r.jadwalRoomId);
        return count > 0 || hasJadwal;
      }),
    [buildingRooms, roomSessionCountById, occupiedRoomIds],
  );

  const floorOccupiedCount = useMemo(
    () =>
      floorRooms.filter((r) => {
        const count = roomSessionCountById.get(r.id) ?? 0;
        const hasJadwal =
          r.jadwalRoomId !== undefined && occupiedRoomIds.has(r.jadwalRoomId);
        return count > 0 || hasJadwal;
      }).length,
    [floorRooms, roomSessionCountById, occupiedRoomIds],
  );

  function handleChangeBuilding(id: BookableBuildingId) {
    const bld =
      BOOKABLE_BUILDINGS.find((b) => b.id === id) ?? BOOKABLE_BUILDINGS[0];
    const roomsOfBld = allRooms.filter((r) => r.buildingId === id);
    const defaultFloor = getDefaultFloorForBuilding(bld, roomsOfBld);
    setSelectedBuildingId(id);
    setSelectedFloor(defaultFloor);
    setSelectedRoomId(null);
    setSearchQuery('');
  }

  const highlightedRoomIds = useMemo(() => {
    if (!searchQuery.trim()) return undefined;
    return new Set(searchMatches.map((r) => r.id));
  }, [searchMatches, searchQuery]);

  return (
    <div className="rmb-mapping-board">
      <Card>
        <div className="rmb-mapping-board__head">
          <div>
            <span className="rmb-floorplan-card__eyebrow">
              PEMETAAN RUANGAN TERPADU
            </span>
            <h4 className="rmb-floorplan-card__title">{title}</h4>
            <p className="rmb-floorplan-card__subtitle">{description}</p>
          </div>

          <div className="rmb-mapping-board__controls">
            <div className="rmb-date-filter">
              <label
                htmlFor="mapping-board-date"
                className="rmb-date-filter__label"
              >
                <Calendar size={14} aria-hidden="true" />
                <span>Tanggal:</span>
              </label>
              <DatePicker
                id="mapping-board-date"
                value={selectedDate}
                onChange={(nextDate) => {
                  if (nextDate) setSelectedDate(nextDate);
                }}
                className="rmb-date-picker"
              />
            </div>

            <div
              className="rmb-building-tabs"
              role="tablist"
              aria-label="Pilih gedung kampus"
            >
              {BOOKABLE_BUILDINGS.map((bld) => {
                const isActive = bld.id === selectedBuilding.id;
                return (
                  <button
                    key={bld.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={clsx(
                      'rmb-pill-btn',
                      isActive && 'rmb-pill-btn--active',
                    )}
                    onClick={() => handleChangeBuilding(bld.id)}
                  >
                    <Building2 size={14} aria-hidden="true" />
                    <span>{bld.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="rmb-occupancy-strip">
          <Badge tone="primary">
            <Layers
              size={12}
              style={{ marginRight: '4px' }}
              aria-hidden="true"
            />
            {selectedBuilding.name} • Lantai {selectedFloor} (
            {floorRooms.length} Ruang)
          </Badge>
          <Badge tone="accent">
            <Clock
              size={12}
              style={{ marginRight: '4px' }}
              aria-hidden="true"
            />
            {floorOccupiedCount} Ruangan Terpakai di Lantai Ini
          </Badge>
          <Badge tone="success">
            <CheckCircle2
              size={12}
              style={{ marginRight: '4px' }}
              aria-hidden="true"
            />
            {Math.max(0, floorRooms.length - floorOccupiedCount)} Bebas Jadwal
          </Badge>
          <Badge tone="secondary">
            Total Terpakai {selectedBuilding.name}:{' '}
            {occupiedBuildingRooms.length} / {buildingRooms.length}
          </Badge>
        </div>
      </Card>

      {floorPlan ? (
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
          onSelectRoom={(room) => setSelectedRoomId(room.id)}
          onDeselectRoom={() => setSelectedRoomId(null)}
          onOpenBooking={(room) => setSelectedRoomId(room.id)}
          hideSelectedBar={true}
          highlightedRoomIds={highlightedRoomIds}
          headerSubtitle="Klik ruangan pada denah untuk melihat detail jadwal kuliah & pemakaian ruangan."
          headerControls={
            <div className="rmb-floorplan-card__controls">
              <div className="rmb-search-wrap">
                <Search
                  size={16}
                  className="rmb-search-wrap__icon"
                  aria-hidden="true"
                />
                <Input
                  aria-label="Cari ruangan di pemetaan"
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
                    aria-label="Hasil pencarian ruangan pemetaan"
                  >
                    {searchMatches.length === 0 ? (
                      <EmptyState
                        title="Ruangan tidak ditemukan"
                        className="py-4"
                      />
                    ) : (
                      searchMatches.map((room) => (
                        <button
                          key={room.id}
                          type="button"
                          className="rmb-floorplan-search-result-btn"
                          onClick={() => {
                            setSelectedFloor(room.floor);
                            setSelectedRoomId(room.id);
                            setSearchQuery('');
                          }}
                        >
                          <span>
                            <strong>{room.shortCode ?? room.code}</strong> —{' '}
                            {room.name}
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

              <Select
                value={String(selectedFloor)}
                onValueChange={(val) => {
                  if (!val) return;
                  setSelectedFloor(Number(val));
                  setSelectedRoomId(null);
                  setSearchQuery('');
                }}
              >
                <SelectTrigger
                  aria-label="Pilih lantai pemetaan"
                  className="min-h-9 w-auto min-w-[180px] text-[length:var(--text-body-sm-size)]"
                >
                  <SelectValue>
                    {(val: string | null) => {
                      const floorNum = Number(val);
                      const count = buildingRooms.filter(
                        (r) => r.floor === floorNum,
                      ).length;
                      return `Lantai ${floorNum} (${count} Ruang)`;
                    }}
                  </SelectValue>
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
            </div>
          }
        />
      ) : (
        <Card>
          <p className="rmb-floorplan-card__subtitle" style={{ margin: 0 }}>
            Denah vektor detail belum tersedia untuk {selectedBuilding.name}{' '}
            Lantai {selectedFloor}. Gunakan daftar ruangan di bawah untuk
            melihat pemakaian.
          </p>
        </Card>
      )}

      <AnimatePresence mode="wait">
        {selectedRoom && (
          <motion.div
            key={selectedRoom.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
          >
            <Card>
              <div className="rmb-mapping-detail-head">
                <div>
                  <div className="rmb-selected-banner__badges">
                    <Badge tone="primary">
                      {selectedRoom.shortCode ?? selectedRoom.code}
                    </Badge>
                    <Badge tone="secondary">
                      <Users
                        size={12}
                        style={{ marginRight: '4px' }}
                        aria-hidden="true"
                      />
                      Kapasitas {selectedRoom.capacity} kursi
                    </Badge>
                    <Badge tone="accent">
                      Lantai {selectedRoom.floor} •{' '}
                      {DAY_NAMES[dayOfWeek] ?? 'Senin'}, {selectedDate}
                    </Badge>
                    {selectedRoom.bookingNote && (
                      <Badge tone="warning">{selectedRoom.bookingNote}</Badge>
                    )}
                  </div>
                  <h4 style={{ margin: 0 }}>{selectedRoom.name}</h4>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedRoomId(null)}
                >
                  <X size={14} aria-hidden="true" />
                  <span>Tutup Detail</span>
                </Button>
              </div>

              {availabilityQuery.isError ? (
                <ErrorState
                  title="Jadwal ruangan gagal dimuat"
                  onRetry={() => void availabilityQuery.refetch()}
                  isRetrying={availabilityQuery.isFetching}
                />
              ) : availabilityQuery.data ? (
                <div style={{ marginTop: 'var(--space-4)' }}>
                  <SharedRoomScheduleTimeline
                    availability={availabilityQuery.data}
                    onSelectEmptySlot={() => undefined}
                    emptySlotHint="Slot kosong tersedia"
                  />
                </div>
              ) : (
                <p className="rmb-floorplan-card__subtitle">
                  Memuat jadwal ruangan...
                </p>
              )}
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Daftar Ruangan yang Sedang Dipakai pada Tanggal Terpilih */}
      <Card>
        <div className="rmb-mapping-detail-head">
          <div>
            <h5 style={{ margin: 0 }}>
              Ruangan yang Sudah Dipakai — {selectedBuilding.name} (
              {DAY_NAMES[dayOfWeek] ?? 'Senin'}, {selectedDate})
            </h5>
            <p className="rmb-floorplan-card__subtitle">
              Menampilkan ruangan yang memiliki jadwal perkuliahan aktif pada
              tanggal terpilih.
            </p>
          </div>
          <Badge tone={occupiedBuildingRooms.length > 0 ? 'accent' : 'success'}>
            {occupiedBuildingRooms.length} Ruangan Terpakai
          </Badge>
        </div>

        {occupiedBuildingRooms.length === 0 ? (
          <EmptyState
            title="Belum ada ruangan terjadwal"
            description={`Pilih tanggal lain untuk melihat jadwal di ${selectedBuilding.name}.`}
          />
        ) : (
          <div className="rmb-occupied-list">
            {occupiedBuildingRooms.map((room) => {
              const roomBlocks = buildAcademicBlocksForRoom(
                scheduledCourses,
                room,
                dayOfWeek,
              );
              const sessionCount =
                roomSessionCountById.get(room.id) ?? roomBlocks.length;
              return (
                <div key={room.id} className="rmb-occupied-item">
                  <div className="rmb-occupied-item__main">
                    <div className="rmb-occupied-item__title-row">
                      <Badge tone="primary">
                        {room.shortCode ?? room.code}
                      </Badge>
                      <strong>{room.name}</strong>
                      <Badge tone="secondary">Lt. {room.floor}</Badge>
                      <Badge tone="accent">{sessionCount} Sesi</Badge>
                    </div>
                    {roomBlocks.length > 0 && (
                      <div className="rmb-occupied-item__sessions">
                        {roomBlocks.map((b, idx) => (
                          <span
                            key={`${room.id}-blk-${idx}`}
                            className="rmb-occupied-session-pill"
                          >
                            {b.start_time}–{b.end_time} • {b.course?.code}{' '}
                            (Kelas {b.student_class?.name})
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSelectedFloor(room.floor);
                      setSelectedRoomId(room.id);
                    }}
                  >
                    <span>Lihat di Denah</span>
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
