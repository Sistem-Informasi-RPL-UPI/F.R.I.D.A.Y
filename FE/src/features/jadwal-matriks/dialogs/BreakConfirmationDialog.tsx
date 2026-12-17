import {
  formatSegmentPosLabel,
  getSegmentTimeRange,
  useJadwalStore,
} from '../../../shared/jadwal';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  Button,
} from '../../../shared/ui';
import type { MatrixPlacement } from '../hooks/useMatrixPlacement';

interface BreakConfirmationDialogProps {
  placement: MatrixPlacement;
}
export function BreakConfirmationDialog({
  placement,
}: BreakConfirmationDialogProps) {
  const { pengaturanWaktu } = useJadwalStore();
  const {
    pendingSplit,
    setPendingSplit,
    handleConfirmBreakSplit,
    handleConfirmBreakCrash,
  } = placement;
  return (
    <AlertDialog
      open={pendingSplit !== null}
      onOpenChange={(open) => {
        if (!open) setPendingSplit(null);
      }}
    >
      {pendingSplit ? (
        <AlertDialogContent className="max-w-xl">
          <AlertDialogHeader>
            <Badge tone="accent" className="w-fit">
              Konfirmasi Jam Istirahat (Tabrak vs Pecah)
            </Badge>
            <AlertDialogTitle>Pilih Penanganan Jam Istirahat</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingSplit.message}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0.75rem',
              marginBottom: '1rem',
            }}
          >
            <div
              style={{
                padding: '0.75rem',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--color-surface-muted)',
                border: '1px solid var(--color-border)',
                fontSize: 'var(--text-body-sm-size)',
                opacity: pendingSplit.splitValid ? 1 : 0.7,
              }}
            >
              <div style={{ fontWeight: 700, marginBottom: '0.25rem' }}>
                Opsi 1 — Dipecah / Lompat Setelah Istirahat
              </div>
              {pendingSplit.splitProposal.map((seg, idx) => (
                <div key={`split-opt-${idx}`}>
                  •{' '}
                  {pendingSplit.splitProposal.length > 1
                    ? `Segmen (${idx + 1}/2)`
                    : 'Lompat'}
                  : {seg.day} •{' '}
                  {formatSegmentPosLabel(
                    seg.day,
                    seg.pos,
                    seg.len,
                    false,
                    pengaturanWaktu,
                  )}{' '}
                  (
                  {
                    getSegmentTimeRange(
                      seg.day,
                      seg.pos,
                      seg.len,
                      pengaturanWaktu,
                      false,
                    ).label
                  }
                  )
                </div>
              ))}
              {!pendingSplit.splitValid && pendingSplit.splitReason && (
                <div
                  style={{
                    marginTop: '0.35rem',
                    color: 'var(--color-danger)',
                    fontWeight: 600,
                  }}
                >
                  Tidak tersedia: {pendingSplit.splitReason}
                </div>
              )}
            </div>

            <div
              style={{
                padding: '0.75rem',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: '#FFFBEB',
                border: '1px solid #FCD34D',
                fontSize: 'var(--text-body-sm-size)',
                opacity: pendingSplit.crashValid ? 1 : 0.7,
              }}
            >
              <div style={{ fontWeight: 700, marginBottom: '0.25rem' }}>
                Opsi 2 — Ditabrak (Jam Istirahat = 1 SKS)
              </div>
              <div>
                • {pendingSplit.crashProposal[0].day} •{' '}
                {formatSegmentPosLabel(
                  pendingSplit.crashProposal[0].day,
                  pendingSplit.crashProposal[0].pos,
                  pendingSplit.crashProposal[0].len,
                  true,
                  pengaturanWaktu,
                )}{' '}
                (
                {
                  getSegmentTimeRange(
                    pendingSplit.crashProposal[0].day,
                    pendingSplit.crashProposal[0].pos,
                    pendingSplit.crashProposal[0].len,
                    pengaturanWaktu,
                    true,
                  ).label
                }
                )
              </div>
              {!pendingSplit.crashValid && pendingSplit.crashReason && (
                <div
                  style={{
                    marginTop: '0.35rem',
                    color: 'var(--color-danger)',
                    fontWeight: 600,
                  }}
                >
                  Tidak tersedia: {pendingSplit.crashReason}
                </div>
              )}
            </div>
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setPendingSplit(null)}>
              Batal
            </AlertDialogCancel>
            <Button
              variant="secondary"
              size="sm"
              disabled={!pendingSplit.crashValid}
              onClick={handleConfirmBreakCrash}
            >
              Tabrak istirahat (1 SKS)
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={!pendingSplit.splitValid}
              onClick={handleConfirmBreakSplit}
            >
              {pendingSplit.splitProposal.length > 1
                ? 'Ya, pecah'
                : 'Lompat setelah istirahat'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      ) : null}
    </AlertDialog>
  );
}
