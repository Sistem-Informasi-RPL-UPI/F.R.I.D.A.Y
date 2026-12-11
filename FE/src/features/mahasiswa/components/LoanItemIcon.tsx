import {
  Cable,
  Camera,
  PlugZap,
  Projector,
  Speaker,
  Video,
  type LucideIcon,
} from 'lucide-react';
import type { LoanItemId } from '../data/peminjamanBarang';

const ITEM_ICON_MAP: Record<LoanItemId, LucideIcon> = {
  hdmi: Cable,
  proyektor: Projector,
  terminal_listrik: PlugZap,
  kamera: Camera,
  tripod: Video,
  speaker: Speaker,
};

export interface LoanItemIconProps {
  itemId: LoanItemId;
  size?: number;
}

export function LoanItemIcon({ itemId, size = 22 }: LoanItemIconProps) {
  const Icon = ITEM_ICON_MAP[itemId];
  return <Icon size={size} strokeWidth={1.9} aria-hidden="true" />;
}
