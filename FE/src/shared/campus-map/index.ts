import './campusMap.css';

export {
  CampusMapSelector,
  type CampusMapSelectorProps,
} from './CampusMapSelector';
export { FloorPlanViewer, type FloorPlanViewerProps } from './FloorPlanViewer';
export {
  BOOKABLE_BUILDINGS,
  buildBookableRooms,
  getDayNameFromDate,
  getDefaultFloorForBuilding,
  getFloorPlan,
  getTodayIsoDate,
  type BookableBuildingId,
  type BookableRoom,
  type BuildingConfig,
  type CourtyardFloorPlanLayout,
  type CourtyardSlot,
  type FloorConfig,
  type FloorPlanLayout,
  type FloorPlanUtilitySlot,
  type RoomCategory,
  type SingleWingFloorPlanLayout,
} from './campusBuildings';
export {
  fetchBookableRoomsFromApi,
  type ApiBuilding,
  type ApiRoom,
} from './campusRoomsApi';
export {
  DAY_OPTIONS,
  STANDARD_DEMO_TIME_SLOTS,
  buildTimelineBarPosition,
  deriveTimeRangeFromSlots,
  fetchSharedRoomAvailability,
  findBlockConflicts,
  formatIsoDateId,
  formatIsoDateTimeId,
  formatIsoDateToDayOfWeek,
  getSlotVisualMeta,
  minutesToTime,
  timeToMinutes,
  timesOverlap,
  type AcademicPeriodSummary,
  type AvailabilityTimeSlot,
  type BlockSlotType,
  type CourseSummary,
  type DeriveSlotsResult,
  type LecturerSummary,
  type MergedClassItem,
  type OrganizationBookingSummary,
  type RoomAvailabilityResponse,
  type RoomScheduleBlock,
  type RoomSummary,
  type SlotVisualMeta,
  type SlotVisualType,
  type StudentClassSummary,
  type StudyProgramSummary,
} from './roomAvailability';
export {
  SharedRoomScheduleTimeline,
  type SharedRoomScheduleTimelineProps,
} from './SharedRoomScheduleTimeline';
