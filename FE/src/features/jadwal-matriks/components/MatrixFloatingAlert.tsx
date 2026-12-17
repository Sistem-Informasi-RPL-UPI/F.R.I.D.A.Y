import { AlertCircle, X } from 'lucide-react';
import { Button } from '../../../shared/ui';
import type { MatrixDragDrop } from '../hooks/useMatrixDragDrop';

interface MatrixFloatingAlertProps {
  drag: MatrixDragDrop;
  floatingAlert: string | null;
  setFloatingAlert: (message: string | null) => void;
}
export function MatrixFloatingAlert({
  drag,
  floatingAlert,
  setFloatingAlert,
}: MatrixFloatingAlertProps) {
  const { draggedCourseId, floatingAlertRef } = drag;
  if (!floatingAlert) return null;
  return (
    <div
      ref={floatingAlertRef}
      role="alert"
      data-testid="floating-rejection-alert"
      className={`ds-floating-alert ${
        draggedCourseId !== null ? 'ds-floating-alert--dragging' : ''
      }`.trim()}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: '0.65rem',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.5rem',
          }}
        >
          <AlertCircle
            size={16}
            strokeWidth={2.2}
            style={{
              color: 'var(--color-danger)',
              flexShrink: 0,
              marginTop: '2px',
            }}
            aria-hidden="true"
          />
          <div>
            <strong
              style={{
                color: 'var(--color-danger)',
                fontSize: '0.84rem',
                display: 'block',
                lineHeight: 1.25,
              }}
            >
              Validasi Jadwal Ditolak
            </strong>
            <div
              style={{
                marginTop: '3px',
                fontSize: '0.8rem',
                lineHeight: 1.4,
              }}
            >
              {floatingAlert}
            </div>
          </div>
        </div>
        <Button
          size="sm"
          variant="outline"
          aria-label="Tutup peringatan"
          onClick={() => setFloatingAlert(null)}
        >
          <X size={15} strokeWidth={2.2} aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
