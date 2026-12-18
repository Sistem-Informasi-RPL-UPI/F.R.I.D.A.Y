import { createContext, useContext } from 'react';
import type { JadwalStoreContextValue } from './contract';

const JadwalStoreContext = createContext<JadwalStoreContextValue | null>(null);

export { JadwalStoreContext };

function useRequiredContext() {
  const value = useContext(JadwalStoreContext);
  if (!value)
    throw new Error('Jadwal hooks must be used inside a JadwalProvider');
  return value;
}

export function useOptionalJadwalRefresh() {
  return useContext(JadwalStoreContext)?.refreshFromBackend;
}

export function useJadwalDosen() {
  const {
    dosenList,
    addDosen,
    updateDosen,
    deleteDosen,
    importDosenRows,
    updateKetersediaanDosen,
  } = useRequiredContext();
  return {
    dosenList,
    addDosen,
    updateDosen,
    deleteDosen,
    importDosenRows,
    updateKetersediaanDosen,
  };
}

export function useJadwalCourses() {
  const {
    courses,
    readyCourses,
    scheduledCourses,
    parkedCourses,
    pendingDosenCourses,
  } = useRequiredContext();
  return {
    courses,
    readyCourses,
    scheduledCourses,
    parkedCourses,
    pendingDosenCourses,
  };
}

export function useJadwalCourseActions() {
  const {
    uploadedFiles,
    importCourseRows,
    addManualCourse,
    mapPendingCourseLecturers,
    autoRegisterAllPendingLecturers,
    deleteCourse,
    clearAllCourses,
  } = useRequiredContext();
  return {
    uploadedFiles,
    importCourseRows,
    addManualCourse,
    mapPendingCourseLecturers,
    autoRegisterAllPendingLecturers,
    deleteCourse,
    clearAllCourses,
  };
}

export function useJadwalRooms() {
  const { rooms, temporaryChanges, roomLoans } = useRequiredContext();
  return { rooms, temporaryChanges, roomLoans };
}

export function useJadwalTime() {
  const { pengaturanWaktu, updatePengaturanWaktu } = useRequiredContext();
  return { pengaturanWaktu, updatePengaturanWaktu };
}

export function useJadwalHistory() {
  const { canUndo, lastUndoMessage, undoLastScheduleAction } =
    useRequiredContext();
  return { canUndo, lastUndoMessage, undoLastScheduleAction };
}

export function useJadwalPlacement() {
  const {
    validatePlacement,
    placeCourse,
    relocateAndPlace,
    parkCourse,
    setCourseActiveDosenMode,
    swapCourses,
  } = useRequiredContext();
  return {
    validatePlacement,
    placeCourse,
    relocateAndPlace,
    parkCourse,
    setCourseActiveDosenMode,
    swapCourses,
  };
}

export function useJadwalGenerator() {
  const {
    lastAudit,
    strictConflictValidation,
    dedicatedLabRouting,
    setStrictConflictValidation,
    setDedicatedLabRouting,
    generateSchedule,
    generateScheduleAsync,
  } = useRequiredContext();
  return {
    lastAudit,
    strictConflictValidation,
    dedicatedLabRouting,
    setStrictConflictValidation,
    setDedicatedLabRouting,
    generateSchedule,
    generateScheduleAsync,
  };
}

export function useJadwalSync() {
  const { refreshFromBackend } = useRequiredContext();
  return { refreshFromBackend };
}
