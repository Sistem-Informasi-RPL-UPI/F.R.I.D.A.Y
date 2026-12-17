import {
  formatSemesterKelas,
  type TemporaryScheduleOverlay,
} from '../../../shared/jadwal';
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

interface BookingDetailDialogProps {
  detailOverlay: TemporaryScheduleOverlay | null;
  setDetailOverlay: (item: TemporaryScheduleOverlay | null) => void;
}
export function BookingDetailDialog({
  detailOverlay,
  setDetailOverlay,
}: BookingDetailDialogProps) {
  return (
    <Dialog
      open={detailOverlay !== null}
      onOpenChange={(open) => {
        if (!open) setDetailOverlay(null);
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
                    {!isOrg ? (
                      <>
                        {detailOverlay.prodi} • Kelas{' '}
                        <strong>
                          {formatSemesterKelas(
                            detailOverlay.semester,
                            detailOverlay.kelas,
                          )}
                        </strong>{' '}
                        • <strong>{detailOverlay.len} SKS</strong>
                      </>
                    ) : (
                      <>
                        Organisasi:{' '}
                        <strong>{detailOverlay.requesterName}</strong>
                      </>
                    )}
                  </DialogDescription>
                </DialogHeader>

                {isPending ? (
                  <Alert tone="info" className="font-semibold">
                    Sedang dibooking oleh {bookerLabel}
                  </Alert>
                ) : null}

                <div
                  style={{
                    marginTop: '1rem',
                    padding: '0.75rem',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: 'var(--color-surface-muted)',
                    border: '1px solid var(--color-border)',
                    fontSize: 'var(--text-body-sm-size)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.35rem',
                  }}
                >
                  <div>
                    <strong>Hari &amp; Jam:</strong> {detailOverlay.day},{' '}
                    {detailOverlay.timeDisplay}
                  </div>
                  {detailOverlay.targetDate ? (
                    <div>
                      <strong>Tanggal Berlaku:</strong>{' '}
                      {detailOverlay.targetDate}
                    </div>
                  ) : null}
                  <div>
                    <strong>Ruangan:</strong> {detailOverlay.roomKode}
                  </div>
                  <div>
                    <strong>{isOrg ? 'PIC Kegiatan' : 'Dosen'}:</strong>{' '}
                    {detailOverlay.lecturerName}
                  </div>
                  <div>
                    <strong>{isOrg ? 'Organisasi' : 'Pemohon PJ'}:</strong>{' '}
                    {detailOverlay.requesterName}
                  </div>
                  {detailOverlay.reason ? (
                    <div>
                      <strong>{isOrg ? 'Keperluan' : 'Alasan'}:</strong>{' '}
                      {detailOverlay.reason}
                    </div>
                  ) : null}
                </div>

                <DialogFooter>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setDetailOverlay(null)}
                  >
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
