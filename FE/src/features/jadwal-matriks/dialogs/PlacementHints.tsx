import {
  formatSegmentPosLabel,
  useJadwalStore,
  type MataKuliah,
} from '../../../shared/jadwal';
import { Button } from '../../../shared/ui';
import type { MatrixPlacement } from '../hooks/useMatrixPlacement';

interface PlacementHintsProps {
  placement: MatrixPlacement;
  detailCourse: MataKuliah;
}
export function PlacementHints({
  placement,
  detailCourse,
}: PlacementHintsProps) {
  const { pengaturanWaktu } = useJadwalStore();
  const { applyPlacementHint, placementHints } = placement;
  return (
    <div
      style={{
        marginBottom: '1rem',
        padding: '0.75rem',
        borderRadius: 'var(--radius-sm)',
        backgroundColor: '#f0fdf4',
        border: '1px solid #bbf7d0',
      }}
    >
      <div
        style={{
          fontWeight: 700,
          fontSize: '0.82rem',
          color: '#14532d',
          marginBottom: '0.45rem',
        }}
      >
        Saran &amp; Hint Slot yang Tersedia ({placementHints.length})
      </div>
      {placementHints.length === 0 ? (
        <div style={{ fontSize: '0.78rem', color: '#475569' }}>
          Tidak ditemukan slot bebas bentrok di seluruh 48 ruangan
          (Senin–Jumat). Kemungkinan jadwal dosen dan kelas mahasiswa tidak
          memiliki irisan waktu kosong sebesar {detailCourse.sks} Pos berurutan
          — coba pecah di jam istirahat (Pos 6→7) atau cek ketersediaan hari
          dosen.
        </div>
      ) : (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.4rem',
          }}
        >
          {placementHints.map((hint, idx) => (
            <div
              key={`${hint.day}-${hint.roomId}-${hint.pos}-${idx}`}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.45rem 0.6rem',
                borderRadius: '6px',
                backgroundColor: '#ffffff',
                border:
                  hint.kind === 'direct'
                    ? '1px solid #86efac'
                    : hint.kind === 'relocate'
                      ? '1px solid #93c5fd'
                      : '1px solid #fcd34d',
                fontSize: '0.78rem',
              }}
            >
              <div>
                <strong>
                  {hint.day} • {hint.roomKode} (#{hint.roomId}) •{' '}
                  {formatSegmentPosLabel(
                    hint.day,
                    hint.pos,
                    detailCourse.sks,
                    false,
                    pengaturanWaktu,
                  )}
                </strong>{' '}
                <span style={{ color: '#475569' }}>({hint.timeLabel})</span>
                {hint.kind === 'relocate' && hint.relocateTarget ? (
                  <div
                    style={{
                      fontSize: '0.72rem',
                      color: '#1d4ed8',
                      fontWeight: 600,
                    }}
                  >
                    Relokasi lanjutan: pindahkan {hint.displacedSummary} →{' '}
                    {hint.relocateTarget.day} • {hint.relocateTarget.roomKode}{' '}
                    (#
                    {hint.relocateTarget.roomId}) • Pos{' '}
                    {hint.relocateTarget.pos}
                    {hint.relocateTarget.len > 1
                      ? `–${hint.relocateTarget.pos + hint.relocateTarget.len - 1}`
                      : ''}{' '}
                    ({hint.relocateTarget.timeLabel})
                  </div>
                ) : hint.displacedSummary ? (
                  <div
                    style={{
                      fontSize: '0.72rem',
                      color: '#b45309',
                      fontWeight: 600,
                    }}
                  >
                    Menggeser {hint.displacedSummary} ke Panel Parkir (belum ada
                    slot kosong langsung untuknya)
                  </div>
                ) : (
                  <div
                    style={{
                      fontSize: '0.72rem',
                      color: '#15803d',
                      fontWeight: 600,
                    }}
                  >
                    Slot kosong langsung bebas bentrok
                  </div>
                )}
              </div>
              <Button
                size="sm"
                variant={
                  hint.kind === 'direct' || hint.kind === 'relocate'
                    ? 'primary'
                    : 'outline'
                }
                onClick={() => applyPlacementHint(hint)}
              >
                {hint.kind === 'relocate'
                  ? 'Terapkan Relokasi'
                  : 'Pilih Slot Ini'}
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
