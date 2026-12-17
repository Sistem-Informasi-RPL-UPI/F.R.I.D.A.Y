import { type TemporaryScheduleOverlay } from '../../../shared/jadwal';
import {
  Alert,
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../../shared/ui';

export function PublicBookingDetailDialog({
  detailOverlay,
  onClose,
}: {
  detailOverlay: TemporaryScheduleOverlay | null;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={detailOverlay !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      {detailOverlay ? (
        <DialogContent className="max-w-lg">
          {(() => {
            const kind = detailOverlay.bookingKind ?? 'temporary_approved';
            const isPending =
              kind === 'pj_pending' ||
              kind === 'pj_permanent_pending' ||
              kind === 'org_pending';
            const isOrg = kind === 'org_pending' || kind === 'org_approved';
            const bookerLabel =
              detailOverlay.bookedBy ?? detailOverlay.requesterName;

            return (
              <>
                <DialogHeader>
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <Badge
                      tone={
                        isPending ? 'accent' : isOrg ? 'secondary' : 'primary'
                      }
                    >
                      {detailOverlay.statusLabel ??
                        (isPending
                          ? 'Menunggu ACC'
                          : isOrg
                            ? 'Acara Ormawa'
                            : 'Pindah Sementara')}
                    </Badge>
                    {detailOverlay.targetDate ? (
                      <Badge tone="secondary">
                        Tanggal: {detailOverlay.targetDate}
                      </Badge>
                    ) : null}
                  </div>
                  <DialogTitle>
                    {isOrg
                      ? (detailOverlay.eventName ?? detailOverlay.courseName)
                      : `${detailOverlay.courseCode} — ${detailOverlay.courseName}`}
                  </DialogTitle>
                  <DialogDescription>
                    {isOrg
                      ? `Kegiatan organisasi oleh ${detailOverlay.requesterName}`
                      : 'Detail perubahan atau peminjaman sementara pada peta jadwal.'}
                  </DialogDescription>
                </DialogHeader>

                {isPending ? (
                  <Alert tone="info">
                    <strong>Sedang dibooking oleh {bookerLabel}</strong>
                  </Alert>
                ) : null}

                <div
                  style={{
                    marginTop: isPending ? 'var(--space-3)' : undefined,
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
                    <strong>Hari &amp; Jam:</strong> {detailOverlay.day},{' '}
                    <span style={{ fontFamily: 'var(--font-mono)' }}>
                      {detailOverlay.timeDisplay}
                    </span>
                  </div>
                  {detailOverlay.targetDate ? (
                    <div>
                      <strong>Tanggal Berlaku:</strong>{' '}
                      <span style={{ fontFamily: 'var(--font-mono)' }}>
                        {detailOverlay.targetDate}
                      </span>
                    </div>
                  ) : null}
                  <div>
                    <strong>Ruangan:</strong>{' '}
                    <span style={{ fontFamily: 'var(--font-mono)' }}>
                      {detailOverlay.roomKode}
                    </span>
                  </div>
                  <div>
                    <strong>{isOrg ? 'PIC Kegiatan' : 'Dosen'}:</strong>{' '}
                    {detailOverlay.lecturerName}
                  </div>
                  <div>
                    <strong>{isOrg ? 'Organisasi' : 'Pemohon PJ'}:</strong>{' '}
                    {detailOverlay.requesterName}
                  </div>
                </div>

                <DialogFooter>
                  <Button variant="primary" size="sm" onClick={onClose}>
                    Tutup
                  </Button>
                </DialogFooter>
              </>
            );
          })()}
        </DialogContent>
      ) : null}
    </Dialog>
  );
}
