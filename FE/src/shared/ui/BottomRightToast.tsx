import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
} from 'lucide-react';
import { useEffect } from 'react';

export type BottomRightToastTone = 'success' | 'info' | 'warning' | 'danger';

export interface BottomRightToastProps {
  open: boolean;
  title: string;
  description?: string;
  tone?: BottomRightToastTone;
  onClose: () => void;
  durationMs?: number;
}

export function BottomRightToast({
  open,
  title,
  description,
  tone = 'success',
  onClose,
  durationMs = 5000,
}: BottomRightToastProps) {
  useEffect(() => {
    if (!open || durationMs <= 0) return;
    const timer = window.setTimeout(() => {
      onClose();
    }, durationMs);
    return () => window.clearTimeout(timer);
  }, [open, durationMs, onClose, title, description]);

  if (!open) return null;

  const Icon =
    tone === 'success'
      ? CheckCircle2
      : tone === 'warning'
        ? AlertTriangle
        : tone === 'danger'
          ? AlertCircle
          : Info;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="bottom-right-toast"
      className={`ds-toast-popup ds-toast-popup--${tone}`}
    >
      <div className="ds-toast-popup__icon" aria-hidden="true">
        <Icon size={18} strokeWidth={2.2} />
      </div>
      <div className="ds-toast-popup__body">
        <strong className="ds-toast-popup__title">{title}</strong>
        {description ? (
          <p className="ds-toast-popup__desc">{description}</p>
        ) : null}
      </div>
      <button
        type="button"
        className="ds-toast-popup__close"
        aria-label="Tutup notifikasi"
        onClick={onClose}
      >
        <X size={15} strokeWidth={2.2} aria-hidden="true" />
      </button>
    </div>
  );
}
