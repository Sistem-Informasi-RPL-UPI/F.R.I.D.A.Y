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
