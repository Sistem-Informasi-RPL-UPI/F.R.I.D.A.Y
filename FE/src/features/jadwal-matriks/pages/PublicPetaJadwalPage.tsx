import { useState } from 'react';
import {
  type DayName,
  type MataKuliah,
  type TemporaryScheduleOverlay,
} from '../../../shared/jadwal';
import { type MatrixOverlayItem } from '../hooks/useMatrixOverlay';
import { PublicCourseDetailDialog } from '../dialogs/PublicCourseDetailDialog';
import { PublicBookingDetailDialog } from '../dialogs/PublicBookingDetailDialog';
import type { BuildingFilter, OccupiedSlot } from '../types';
import { PublicScheduleTopbar } from '../components/PublicScheduleTopbar';
import { PublicScheduleSummary } from '../components/PublicScheduleSummary';
import { PublicScheduleFilters } from '../components/PublicScheduleFilters';
import { PublicScheduleGrid } from '../components/PublicScheduleGrid';
import { PublicKbkTable } from '../components/PublicKbkTable';
import { usePublicScheduleData } from '../hooks/usePublicScheduleData';
import { usePublicScheduleMatrix } from '../hooks/usePublicScheduleMatrix';
import { PublicScheduleCourseCard } from '../components/PublicScheduleCourseCard';
import { PublicScheduleOverlayCards } from '../components/PublicScheduleOverlayCards';

export function PublicPetaJadwalPage() {
  const {
    rooms,
    pengaturanWaktu,
    scheduledCourses,
    temporaryChanges,
    roomLoans,
    loading,
    loadError,
    lastUpdated,
    fetchPublicSchedule,
  } = usePublicScheduleData();

  const [dayFilter, setDayFilter] = useState<'ALL' | DayName>('ALL');
  const [buildingFilter, setBuildingFilter] = useState<BuildingFilter>('ALL');
  const [prodiFilter, setProdiFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [detailCourse, setDetailCourse] = useState<MataKuliah | null>(null);
  const [detailOverlay, setDetailOverlay] =
    useState<TemporaryScheduleOverlay | null>(null);

  const {
    visibleDays,
    regularRooms,
    visibleRooms,
    normalizedQuery,
    matchedCourseIds,
    prodiScheduledCount,
    slotOccupancy,
    kbkSlotOccupancy,
    kbkScheduledCount,
    kbkNightSlots,
    tempOccupancy,
  } = usePublicScheduleMatrix({
    rooms,
    pengaturanWaktu,
    scheduledCourses,
    temporaryChanges,
    roomLoans,
    dayFilter,
    buildingFilter,
    prodiFilter,
    searchQuery,
  });

  function renderCourseCard(occ: OccupiedSlot) {
    return (
      <PublicScheduleCourseCard
        occ={occ}
        pengaturanWaktu={pengaturanWaktu}
        prodiFilter={prodiFilter}
        hasSearchQuery={Boolean(normalizedQuery)}
        matchedCourseIds={matchedCourseIds}
        onSelect={setDetailCourse}
      />
    );
  }

  function renderOverlayCards(items: MatrixOverlayItem[]) {
    return (
      <PublicScheduleOverlayCards items={items} onSelect={setDetailOverlay} />
    );
  }

  return (
    <div
      className="pub-peta-page"
      style={{
        minHeight: '100vh',
        backgroundColor: 'var(--color-neutral)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <PublicScheduleTopbar
        lastUpdated={lastUpdated}
        loading={loading}
        fetchPublicSchedule={fetchPublicSchedule}
      />

      <main className="mx-page pub-peta-page__main">
        <PublicScheduleSummary
          roomCount={regularRooms.length}
          courseCount={scheduledCourses.length}
          kbkScheduledCount={kbkScheduledCount}
          loadError={loadError}
          onRetry={() => void fetchPublicSchedule()}
        />

        <PublicScheduleFilters
          dayFilter={dayFilter}
          setDayFilter={setDayFilter}
          buildingFilter={buildingFilter}
          setBuildingFilter={setBuildingFilter}
          prodiFilter={prodiFilter}
          setProdiFilter={setProdiFilter}
          prodiScheduledCount={prodiScheduledCount}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          normalizedQuery={normalizedQuery}
          matchedCount={matchedCourseIds.size}
        />

        <PublicScheduleGrid
          visibleDays={visibleDays}
          visibleRooms={visibleRooms}
          pengaturanWaktu={pengaturanWaktu}
          slotOccupancy={slotOccupancy}
          tempOccupancy={tempOccupancy}
          renderCourseCard={renderCourseCard}
          renderOverlayCards={renderOverlayCards}
        />

        <PublicKbkTable
          visibleDays={visibleDays}
          kbkNightSlots={kbkNightSlots}
          kbkSlotOccupancy={kbkSlotOccupancy}
          renderCourseCard={renderCourseCard}
        />
      </main>

      <PublicCourseDetailDialog
        detailCourse={detailCourse}
        onClose={() => setDetailCourse(null)}
      />
      <PublicBookingDetailDialog
        detailOverlay={detailOverlay}
        onClose={() => setDetailOverlay(null)}
      />
    </div>
  );
}
