import { Check } from 'lucide-react';
import { Badge, PillButton } from '../../../shared/ui';
import type { BasketSubmissionSuccess } from '../hooks/useLoanBasket';

export interface LoanBasketSuccessModalProps {
  success: BasketSubmissionSuccess;
  periodeLabel: string;
  onClose: () => void;
}

export function LoanBasketSuccessModal({
  success,
  periodeLabel,
  onClose,
}: LoanBasketSuccessModalProps) {
  return (
    <div className="ds-modal-backdrop" onClick={onClose}>
      <div
        className="ds-modal mhs-basket-success-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="basket-success-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mhs-basket-success__icon" aria-hidden="true">
          <Check size={28} strokeWidth={2.5} aria-hidden="true" />
        </div>

        <h2 id="basket-success-title" className="mhs-basket-success__title">
          Pengajuan Peminjaman Berhasil
        </h2>

        <p className="mhs-basket-success__message">{success.message}</p>

        <div className="mhs-basket-success__details">
          <div className="mhs-basket-success__items">
            {success.items.map((item) => (
              <Badge key={item.id} tone="primary">
                {item.name} · {item.quantity} unit
              </Badge>
            ))}
          </div>
          <p className="mhs-basket-success__meta">
            {periodeLabel} · {success.jamMulai}–{success.jamSelesai} ·{' '}
            {success.summaryMeta}
          </p>
        </div>

        <div className="mhs-basket-success__actions">
          <PillButton variant="primary" size="md" fullWidth onClick={onClose}>
            Selesai
          </PillButton>
        </div>
      </div>
    </div>
  );
}
