import { Check } from 'lucide-react';
import {
  Badge,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  PillButton,
} from '@/shared/ui';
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
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        aria-labelledby="basket-success-title"
        className="mhs-basket-success-modal"
      >
        <div className="mhs-basket-success__icon" aria-hidden="true">
          <Check size={28} strokeWidth={2.5} aria-hidden="true" />
        </div>

        <DialogTitle
          id="basket-success-title"
          className="mhs-basket-success__title"
        >
          Pengajuan Peminjaman Berhasil
        </DialogTitle>

        <DialogDescription className="mhs-basket-success__message">
          {success.message}
        </DialogDescription>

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
      </DialogContent>
    </Dialog>
  );
}
