import { useEffect, useRef, useState } from 'react';
import {
  buildFullMatrixCsv,
  buildFullMatrixXlsx,
  buildOfflineHtmlDocument,
  triggerBlobDownload,
  useJadwalDosen,
  useJadwalCourses,
  useJadwalTime,
} from '../../../shared/jadwal';
import type { MatrixFilterState } from './useMatrixFilters';

export function useMatrixExport(matrixRooms: MatrixFilterState['matrixRooms']) {
  const { dosenList } = useJadwalDosen();
  const { readyCourses } = useJadwalCourses();
  const { pengaturanWaktu } = useJadwalTime();
  const [exportMenuOpen, setExportMenuOpen] = useState(false);

  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!exportMenuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(event.target as Node)
      ) {
        setExportMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [exportMenuOpen]);

  function handleExportXlsx() {
    const bytes = buildFullMatrixXlsx(
      matrixRooms,
      readyCourses,
      pengaturanWaktu,
    );
    const blob = new Blob([bytes.buffer as ArrayBuffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    triggerBlobDownload(blob, 'Matriks_Jadwal_Perkuliahan_2023_2024.xlsx');
  }

  function handleExportCsv() {
    const csv = buildFullMatrixCsv(matrixRooms, readyCourses, pengaturanWaktu);
    triggerBlobDownload(
      csv,
      'Matriks_Jadwal_Perkuliahan_2023_2024.csv',
      'text/csv;charset=utf-8;',
    );
  }

  function handleExportOfflineHtml() {
    const html = buildOfflineHtmlDocument(
      matrixRooms,
      readyCourses,
      dosenList,
      pengaturanWaktu,
    );
    triggerBlobDownload(
      html,
      'Jadwal_Perkuliahan_2023_2024_Offline.html',
      'text/html;charset=utf-8;',
    );
  }

  return {
    exportMenuOpen,
    setExportMenuOpen,
    exportMenuRef,
    handleExportXlsx,
    handleExportCsv,
    handleExportOfflineHtml,
  };
}
