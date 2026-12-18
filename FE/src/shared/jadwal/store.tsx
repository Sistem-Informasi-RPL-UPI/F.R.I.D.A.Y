import type { ReactNode } from 'react';
import type { JadwalStoreContextValue } from './state/contract';
import { useJadwalState } from './state/useJadwalState';
import { useJadwalSyncController } from './state/useJadwalSyncController';
import { useJadwalSelectors } from './state/useJadwalSelectors';
import { useJadwalHistoryController } from './state/useJadwalHistoryController';
import { useJadwalDosenController } from './state/useJadwalDosenController';
import { useJadwalAvailability } from './state/useJadwalAvailability';
import { useJadwalCourseImport } from './state/useJadwalCourseImport';
import { useJadwalManualCourse } from './state/useJadwalManualCourse';
import { useJadwalCourseActionsController } from './state/useJadwalCourseActionsController';
import { useJadwalValidation } from './state/useJadwalValidation';
import { useJadwalPlacementController } from './state/useJadwalPlacementController';
import { useJadwalSwap } from './state/useJadwalSwap';
import { useJadwalGeneration } from './state/useJadwalGeneration';
import { useJadwalTimeSettings } from './state/useJadwalTimeSettings';
import { JadwalStoreContext } from './state/context';

export function JadwalProvider({
  children,
  refreshOnEnter = false,
}: {
  children: ReactNode;
  refreshOnEnter?: boolean;
}) {
  const state = useJadwalState();
  const sync = useJadwalSyncController(state, refreshOnEnter);
  const selectors = useJadwalSelectors(state);
  const history = useJadwalHistoryController(state, sync);
  const dosen = useJadwalDosenController(state);
  const availability = useJadwalAvailability(state);
  const courseImport = useJadwalCourseImport(state, sync);
  const manualCourse = useJadwalManualCourse(state, sync);
  const courseActions = useJadwalCourseActionsController(state, sync);
  const validation = useJadwalValidation(state, selectors);
  const placement = useJadwalPlacementController(
    state,
    sync,
    history,
    validation,
  );
  const swap = useJadwalSwap(state, sync, history, validation);
  const generation = useJadwalGeneration(state, sync, history);
  const timeSettings = useJadwalTimeSettings(state, sync);
  const value: JadwalStoreContextValue = {
    rooms: selectors.rooms,
    dosenList: selectors.dosenList,
    courses: selectors.courses,
    readyCourses: selectors.readyCourses,
    pendingDosenCourses: selectors.pendingDosenCourses,
    scheduledCourses: selectors.scheduledCourses,
    parkedCourses: selectors.parkedCourses,
    temporaryChanges: state.temporaryChanges,
    roomLoans: state.roomLoans,
    pengaturanWaktu: state.pengaturanWaktu,
    lastAudit: state.lastAudit,
    uploadedFiles: state.uploadedFiles,
    strictConflictValidation: state.strictConflictValidation,
    dedicatedLabRouting: state.dedicatedLabRouting,
    canUndo: history.undoStack.length > 0,
    lastUndoMessage: history.lastUndoMessage,
    setStrictConflictValidation: state.setStrictConflictValidation,
    setDedicatedLabRouting: state.setDedicatedLabRouting,
    addDosen: dosen.addDosen,
    updateDosen: dosen.updateDosen,
    deleteDosen: dosen.deleteDosen,
    importDosenRows: dosen.importDosenRows,
    updateKetersediaanDosen: availability.updateKetersediaanDosen,
    importCourseRows: courseImport.importCourseRows,
    addManualCourse: manualCourse.addManualCourse,
    mapPendingCourseLecturers: courseActions.mapPendingCourseLecturers,
    autoRegisterAllPendingLecturers:
      courseActions.autoRegisterAllPendingLecturers,
    deleteCourse: courseActions.deleteCourse,
    clearAllCourses: courseActions.clearAllCourses,
    generateSchedule: generation.generateSchedule,
    generateScheduleAsync: generation.generateScheduleAsync,
    validatePlacement: validation.validatePlacement,
    placeCourse: placement.placeCourse,
    relocateAndPlace: placement.relocateAndPlace,
    parkCourse: placement.parkCourse,
    setCourseActiveDosenMode: generation.setCourseActiveDosenMode,
    swapCourses: swap.swapCourses,
    undoLastScheduleAction: history.undoLastScheduleAction,
    updatePengaturanWaktu: timeSettings.updatePengaturanWaktu,
    refreshFromBackend: sync.refreshFromBackend,
  };

  return (
    <JadwalStoreContext.Provider value={value}>
      {children}
    </JadwalStoreContext.Provider>
  );
}

export type { JadwalStoreContextValue } from './state/contract';
export type {
  CandidateSegmentInput,
  PlacementValidationResult,
} from './placement';
