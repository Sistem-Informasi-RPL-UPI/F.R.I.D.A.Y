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
  return (
    <SharedRoomScheduleTimeline
      availability={availability}
      onSelectEmptySlot={onSelectEmptySlot}
      allowBreakSelection={true}
      legendTypes={['permanent', 'temporary', 'pending', 'empty']}
    />
  );
}
