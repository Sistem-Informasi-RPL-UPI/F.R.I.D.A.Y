import { X } from 'lucide-react';
import {
  formatSegmentPosLabel,
  useJadwalTime,
  useJadwalPlacement,
  type ActiveDosenMode,
} from '../../../shared/jadwal';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
} from '../../../shared/ui';
import type { MatrixFilterState } from '../hooks/useMatrixFilters';
import type { MatrixOccupancy } from '../hooks/useMatrixOccupancy';
import type { MatrixPlacement } from '../hooks/useMatrixPlacement';
import { CoursePlacementForm } from './CoursePlacementForm';
import { PlacementHints } from './PlacementHints';

interface CourseDetailDialogProps {
  filters: MatrixFilterState;
  occupancy: MatrixOccupancy;
  placement: MatrixPlacement;
}
export function CourseDetailDialog({
  filters,
  occupancy,
  placement,
}: CourseDetailDialogProps) {
  const { pengaturanWaktu } = useJadwalTime();
  const { parkCourse, setCourseActiveDosenMode } = useJadwalPlacement();
  const {
    detailCourse,
    setDetailCourse,
    quickDay,
    quickRoom,
    quickPos,
    applyMoveToSlot,
  } = placement;
  return (
    <Dialog
      open={detailCourse !== null}
      onOpenChange={(open) => {
        if (!open) setDetailCourse(null);
      }}
    >
      {detailCourse ? (
        <DialogContent showCloseButton={false} className="mx-detail-modal">
          <div className="mx-detail-modal__top">
            <Badge tone="primary">
              {detailCourse.prodi} • Semester {detailCourse.semester} • Kelas{' '}
              {detailCourse.kelas}
            </Badge>
            <div className="mx-detail-modal__top-right">
              <Badge
                tone={
                  detailCourse.isSplit
                    ? 'accent'
                    : detailCourse.segments.length > 0
                      ? 'success'
                      : 'secondary'
                }
              >
                {detailCourse.status}
              </Badge>
              <button
                type="button"
                className="mx-detail-modal__close"
                aria-label="Tutup detail mata kuliah"
                title="Tutup"
                onClick={() => setDetailCourse(null)}
              >
                <X size={16} strokeWidth={2.2} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="mx-detail-modal__heading">
            <DialogTitle className="mx-detail-modal__title">
              {detailCourse.kode} — {detailCourse.nama}
            </DialogTitle>
            <p className="mx-detail-modal__meta">
              Beban SKS: <strong>{detailCourse.sksDisplay} SKS</strong> •
              Kebutuhan Ruang: <strong>{detailCourse.kebutuhanRuang}</strong>
            </p>
          </div>

          <div className="mx-detail-modal__info">
            <div className="mx-detail-modal__dosen-list">
              <div>
                <strong>Dosen 1:</strong>{' '}
                {detailCourse.dosen1
                  ? `${detailCourse.dosen1.kode} — ${detailCourse.dosen1.nama} (${detailCourse.dosen1.status})`
                  : (detailCourse.kodeDosen1 ?? '-')}
              </div>
              {detailCourse.dosen2 && (
                <div>
                  <strong>Dosen 2:</strong> {detailCourse.dosen2.kode} —{' '}
                  {detailCourse.dosen2.nama} ({detailCourse.dosen2.status})
                </div>
              )}
            </div>

            {detailCourse.kodeDosen1 && detailCourse.kodeDosen2 && (
              <div className="mx-detail-modal__subsection">
                <div className="mx-detail-modal__sublabel">
                  Jadwal Pengampu Aktif (Tim 2 Dosen):
                </div>
                <div className="mx-detail-modal__mode-group">
                  {(
                    [
                      { mode: 'both', label: 'Keduanya (Tim)' },
                      {
                        mode: 'dosen1',
                        label: `Dosen 1 (${detailCourse.kodeDosen1})`,
                      },
                      {
                        mode: 'dosen2',
                        label: `Dosen 2 (${detailCourse.kodeDosen2})`,
                      },
                    ] as Array<{ mode: ActiveDosenMode; label: string }>
                  ).map((opt) => {
                    const currentMode = detailCourse.activeDosenMode ?? 'both';
                    return (
                      <Button
                        key={opt.mode}
                        size="sm"
                        variant={
                          currentMode === opt.mode ? 'primary' : 'outline'
                        }
                        onClick={() =>
                          setCourseActiveDosenMode(detailCourse.id, opt.mode)
                        }
                      >
                        {opt.label}
                      </Button>
                    );
                  })}
                </div>
              </div>
            )}

            {detailCourse.segments.length > 0 && (
              <div className="mx-detail-modal__subsection">
                <div className="mx-detail-modal__sublabel">
                  Segmen Jadwal Aktif:
                </div>
                <div className="mx-detail-modal__segments">
                  {detailCourse.segments.map((seg) => (
                    <div key={seg.segmenKe}>
                      • {seg.badgeLabel ?? 'Segmen 1'}: {seg.day}, Ruang{' '}
                      {seg.roomKode} (#{seg.room}),{' '}
                      {formatSegmentPosLabel(
                        seg.day,
                        seg.pos,
                        seg.len,
                        Boolean(seg.includeBreak),
                        pengaturanWaktu,
                      )}{' '}
                      ({seg.timeDisplay})
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="mx-detail-modal__move-section">
            <h6 className="mx-detail-modal__section-title">
              Pindahkan / Tempatkan ke Slot Matriks
            </h6>
            {detailCourse.segments.length === 0 && detailCourse.sks > 0 && (
              <PlacementHints
                placement={placement}
                detailCourse={detailCourse}
              />
            )}
            <CoursePlacementForm
              filters={filters}
              occupancy={occupancy}
              placement={placement}
            />
          </div>

          <div className="mx-detail-modal__footer">
            {detailCourse.segments.length > 0 ? (
              <Button
                size="sm"
                variant="danger"
                onClick={() => {
                  parkCourse(detailCourse.id, 'Diparkir dari modal detail');
                  setDetailCourse(null);
                }}
              >
                Kembalikan ke Parkir
              </Button>
            ) : (
              <span />
            )}

            <div className="mx-detail-modal__footer-right">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setDetailCourse(null)}
              >
                Tutup
              </Button>
              <Button
                size="sm"
                variant="primary"
                onClick={() =>
                  applyMoveToSlot(
                    detailCourse.id,
                    quickDay,
                    quickRoom,
                    quickPos,
                  )
                }
              >
                Tempatkan di Slot Ini
              </Button>
            </div>
          </div>
        </DialogContent>
      ) : null}
    </Dialog>
  );
}
