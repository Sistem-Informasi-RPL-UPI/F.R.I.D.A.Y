import type { ReactNode } from 'react';
import { Badge, type BadgeTone } from '@/shared/ui';

export type SemanticStatus =
  | 'approved'
  | 'rejected'
  | 'pending'
  | 'info'
  | 'scheduled'
  | 'active'
  | 'cancelled';

const STATUS_MAP: Record<
  SemanticStatus,
  { tone: BadgeTone; defaultLabel: string }
> = {
  approved: { tone: 'success', defaultLabel: 'Disetujui' },
  rejected: { tone: 'danger', defaultLabel: 'Ditolak' },
  pending: { tone: 'warning', defaultLabel: 'Menunggu' },
  info: { tone: 'info', defaultLabel: 'Informasi' },
  scheduled: { tone: 'primary', defaultLabel: 'Terjadwal' },
  active: { tone: 'secondary', defaultLabel: 'Dipinjam' },
  cancelled: { tone: 'outline', defaultLabel: 'Dibatalkan' },
};

export interface StatusBadgeProps {
  status: SemanticStatus;
  label?: ReactNode;
  className?: string;
}

export function StatusBadge({ status, label, className }: StatusBadgeProps) {
  const config = STATUS_MAP[status];
  return (
    <Badge tone={config.tone} className={className}>
      {label ?? config.defaultLabel}
    </Badge>
  );
}
