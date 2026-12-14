import { useMemo } from 'react';
import {
  SharedRoomScheduleTimeline,
  type AvailabilityTimeSlot,
  type RoomAvailabilityResponse,
} from '../../../shared/campus-map';

export interface RoomScheduleTimelineProps {
  availability: RoomAvailabilityResponse;
  onSelectEmptySlot: (slot: AvailabilityTimeSlot) => void;
}

export function RoomScheduleTimeline({
  availability,
  onSelectEmptySlot,
}: RoomScheduleTimelineProps) {
  const academicAvailability = useMemo<RoomAvailabilityResponse>(
    () => ({
      ...availability,
      blocks: availability.blocks.filter(
        (block) =>
          block.slot_type !== 'organization' &&
          block.slot_type !== 'organization_pending',
      ),
    }),
    [availability],
  );

  return (
    <SharedRoomScheduleTimeline
      availability={academicAvailability}
      onSelectEmptySlot={onSelectEmptySlot}
      allowBreakSelection={true}
      legendTypes={['permanent', 'temporary', 'pending', 'empty']}
    />
  );
}
