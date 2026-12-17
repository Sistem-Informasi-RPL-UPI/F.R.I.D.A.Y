import { useEffect, useState } from 'react';
import {
  useJadwalTime,
  useJadwalSync,
  type TemporaryScheduleOverlay,
} from '../../../shared/jadwal';
import { useMatrixFilters } from '../hooks/useMatrixFilters';
import { useMatrixSearch } from '../hooks/useMatrixSearch';
import { useMatrixOccupancy } from '../hooks/useMatrixOccupancy';
import { useMatrixPlacement } from '../hooks/useMatrixPlacement';
import { useMatrixDragDrop } from '../hooks/useMatrixDragDrop';
import { MatrixToolbar } from '../components/MatrixToolbar';
import { MatrixParkingPanel } from '../components/MatrixParkingPanel';
import { MatrixFilters } from '../components/MatrixFilters';
import { MatrixFloatingAlert } from '../components/MatrixFloatingAlert';
import { BreakConfirmationDialog } from '../dialogs/BreakConfirmationDialog';
import { BookingDetailDialog } from '../dialogs/BookingDetailDialog';
import { CourseDetailDialog } from '../dialogs/CourseDetailDialog';
import { MatrixGrid } from '../components/MatrixGrid';
import { MatrixKbkTable } from '../components/MatrixKbkTable';

export function JadwalMatriksPage() {
  const { pengaturanWaktu } = useJadwalTime();
  const { refreshFromBackend } = useJadwalSync();
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshFromBackend();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refreshFromBackend]);

  const filters = useMatrixFilters();
  const search = useMatrixSearch(filters);
  const occupancy = useMatrixOccupancy();
  const [floatingAlert, setFloatingAlert] = useState<string | null>(null);
  const [detailOverlay, setDetailOverlay] =
    useState<TemporaryScheduleOverlay | null>(null);
  const placement = useMatrixPlacement(
    occupancy.slotOccupancy,
    setFloatingAlert,
  );
  const drag = useMatrixDragDrop(placement, floatingAlert, setFloatingAlert);

  const { openCourseDetailModal } = placement;
  const gridProps = {
    filters,
    search,
    occupancy,
    drag,
    openCourseDetailModal,
    setDetailOverlay,
    pengaturanWaktu,
  };
  return (
    <div className="mx-page">
      <MatrixToolbar filters={filters} occupancy={occupancy} />
      <MatrixParkingPanel
        filters={filters}
        drag={drag}
        openCourseDetailModal={openCourseDetailModal}
        floatingAlert={floatingAlert}
        setFloatingAlert={setFloatingAlert}
      />
      <MatrixFilters filters={filters} search={search} />
      <MatrixGrid {...gridProps} />
      <MatrixKbkTable {...gridProps} />
      <MatrixFloatingAlert
        drag={drag}
        floatingAlert={floatingAlert}
        setFloatingAlert={setFloatingAlert}
      />
      <BreakConfirmationDialog placement={placement} />
      <CourseDetailDialog
        filters={filters}
        occupancy={occupancy}
        placement={placement}
      />
      <BookingDetailDialog
        detailOverlay={detailOverlay}
        setDetailOverlay={setDetailOverlay}
      />
    </div>
  );
}
