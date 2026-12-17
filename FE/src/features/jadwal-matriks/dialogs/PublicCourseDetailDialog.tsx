import { type MataKuliah } from '../../../shared/jadwal';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../../shared/ui';

export function PublicCourseDetailDialog({
  detailCourse,
  onClose,
}: {
  detailCourse: MataKuliah | null;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={detailCourse !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      {detailCourse ? (
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <Badge tone="primary">
                {detailCourse.prodi} • Semester {detailCourse.semester} • Kelas{' '}
                {detailCourse.kelas}
              </Badge>
              <Badge tone="success">{detailCourse.sksDisplay} SKS</Badge>
            </div>
            <DialogTitle>
              {detailCourse.kode} — {detailCourse.nama}
            </DialogTitle>
            <DialogDescription>
              Detail jadwal perkuliahan pada peta jadwal kampus.
            </DialogDescription>
          </DialogHeader>

          <div
            style={{
              padding: 'var(--space-3)',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--color-surface-muted)',
              border: '1px solid var(--color-border)',
              fontSize: 'var(--text-body-sm-size)',
              display: 'flex',
              flexDirection: 'column',
              gap: 'var(--space-2)',
            }}
          >
            <div>
              <strong>Hari &amp; Jam:</strong> {detailCourse.hariDisplay},{' '}
              <span style={{ fontFamily: 'var(--font-mono)' }}>
                {detailCourse.timeDisplay}
              </span>
            </div>
            <div>
              <strong>Ruangan:</strong>{' '}
              <span style={{ fontFamily: 'var(--font-mono)' }}>
                {detailCourse.ruangDisplay}
              </span>
            </div>
            <div>
              <strong>Dosen 1:</strong>{' '}
              {detailCourse.dosen1?.nama ?? detailCourse.rawDosen1 ?? '-'}
            </div>
            {detailCourse.dosen2 ? (
              <div>
                <strong>Dosen 2:</strong> {detailCourse.dosen2.nama}
              </div>
            ) : null}
          </div>

          <DialogFooter>
            <Button variant="primary" size="sm" onClick={onClose}>
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      ) : null}
    </Dialog>
  );
}
