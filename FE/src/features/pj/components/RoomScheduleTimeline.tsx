import { GitMerge } from 'lucide-react';
import {
  SharedRoomScheduleTimeline,
  type AvailabilityTimeSlot,
  type RoomAvailabilityResponse,
  type RoomScheduleBlock,
} from '../../../shared/campus-map';
import { Button } from '../../../shared/ui';
import type { MyEffectiveScheduleItem } from '../api/pjApi';
import { detectClientMergeCandidate } from '../utils/scheduleSlotHelpers';

export interface RoomScheduleTimelineProps {
  availability: RoomAvailabilityResponse;
  selectedSchedule: MyEffectiveScheduleItem | null;
  roomCapacity: number;
  onSelectEmptySlot: (slot: AvailabilityTimeSlot) => void;
  onRequestMergeFromBlock: (block: RoomScheduleBlock) => void;
}

export function RoomScheduleTimeline({
  availability,
  selectedSchedule,
  roomCapacity,
  onSelectEmptySlot,
  onRequestMergeFromBlock,
}: RoomScheduleTimelineProps) {
  return (
    <SharedRoomScheduleTimeline
      availability={availability}
      onSelectEmptySlot={onSelectEmptySlot}
      allowBreakSelection={true}
      emptySlotHint="Klik untuk pilih blok waktu ini"
      legendTypes={[
        'permanent',
        'temporary',
        'pending',
        'merged',
        'organization',
        'organization_pending',
        'empty',
      ]}
      renderOccupiedAction={(primaryBlock) => {
        const mergeOffer = detectClientMergeCandidate(
          selectedSchedule,
          roomCapacity,
          primaryBlock.start_time,
          primaryBlock.end_time,
          availability.blocks,
        );
        if (!mergeOffer) {
          return null;
        }

        return (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => onRequestMergeFromBlock(mergeOffer.block)}
          >
            <GitMerge size={14} aria-hidden="true" />
            <span>Ajukan Gabung Kelas</span>
          </Button>
        );
      }}
    />
  );
}
