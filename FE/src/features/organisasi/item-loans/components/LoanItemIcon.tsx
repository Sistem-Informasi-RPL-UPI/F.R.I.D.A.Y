import {
  Cable,
  Camera,
  Package,
  PlugZap,
  Projector,
  Speaker,
  Video,
  type LucideIcon,
} from 'lucide-react';
import type { LoanItemId } from '@/shared/item-loans/demoData';

const ITEM_ICON_MAP: Record<LoanItemId, LucideIcon> = {
  hdmi: Cable,
  proyektor: Projector,
  terminal_listrik: PlugZap,
  kamera: Camera,
  tripod: Video,
  speaker: Speaker,
};

export interface LoanItemIconProps {
  itemId?: LoanItemId;
  size?: number;
}

export function LoanItemIcon({ itemId, size = 22 }: LoanItemIconProps) {
  const Icon = (itemId && ITEM_ICON_MAP[itemId]) || Package;
  return <Icon size={size} strokeWidth={1.9} aria-hidden="true" />;
}
