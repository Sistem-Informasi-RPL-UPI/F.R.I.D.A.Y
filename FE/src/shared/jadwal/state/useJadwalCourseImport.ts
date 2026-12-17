import { useCallback } from 'react';
import {
  generatePjmkToken,
  isValidPjmkToken,
  matchDosenByCodeOrName,
  normalizeDecimalText,
  normalizeKebutuhanRuang,
  normalizeProdi,
  normalizeSks,
  splitCombinedClasses,
  WORK_DAYS,
} from '../types';
import { type ParsedCourseRow } from '../xlsxHelper';
import { type RawCourseRecord } from '../courseRecords';
import { buildCourseUniqueKey } from '../courseOrdering';
import type { JadwalState } from './useJadwalState';
import type { JadwalSync } from './useJadwalSyncController';

export function useJadwalCourseImport(state: JadwalState, sync: JadwalSync) {
  const {
    rawDosenRef,
    rawCoursesRef,
    pengaturanWaktuRef,
    updateRawDosen,
    updateRawCourses,
    setUploadedFiles,
  } = state;
  const { syncSnapshotToBackend } = sync;

  const importCourseRows = useCallback(
    (rows: ParsedCourseRow[], fileName = 'Berkas_Kaprodi.xlsx') => {
      const currentCourses = rawCoursesRef.current;
      const currentDosen = rawDosenRef.current;
      let nextId =
        currentCourses.reduce((max, c) => Math.max(max, c.id), 0) + 1;
      const existingKeys = new Set(
        currentCourses.map((c) =>
          buildCourseUniqueKey(c.prodi, c.kode, c.nama, c.semester, c.kelas),
        ),
      );

      const nextDosenList = [...currentDosen];
      const usedDosenCodes = new Set(
        nextDosenList.map((d) => d.kode.toUpperCase()),
      );
      let dosenSeq = nextDosenList.length + 1;
      let autoRegisteredDosenCount = 0;

      function resolveOrAutoCreateDosen(
        rawNameOrCode: string,
        explicitCode?: string,
      ): string | null {
        const cleanCode = (explicitCode ?? '').trim().toUpperCase();
        const cleanName = rawNameOrCode.trim();
        if (
          (!cleanCode || cleanCode === '-') &&
          (!cleanName || cleanName === '-')
        ) {
          return null;
        }

        // 1. If explicit code is provided (from Kode Dosen 1 / Kode Dosen 2 column)
        if (cleanCode && cleanCode !== '-') {
          const existingByCode = nextDosenList.find(
            (d) => d.kode.toUpperCase() === cleanCode,
          );
          if (existingByCode) {
            // If existing lecturer only had a placeholder name equal to its code and now we have a full name, enrich it
            if (
              cleanName &&
              cleanName !== '-' &&
              existingByCode.nama.toUpperCase() === existingByCode.kode
            ) {
              existingByCode.nama = cleanName;
            }
            return existingByCode.kode;
          }

          const nama = cleanName && cleanName !== '-' ? cleanName : cleanCode;
          usedDosenCodes.add(cleanCode);
          autoRegisteredDosenCount++;
          nextDosenList.push({
            kode: cleanCode,
            nama,
            status: 'Dosen Tetap',
            ketersediaan: {
              kodeDosen: cleanCode,
              hari: [...WORK_DAYS],
              startTime: '07:00',
              endTime: '18:00',
              isCustom: false,
            },
          });
          return cleanCode;
        }

        // 2. Otherwise match by code or name from single cell (9-column backward compatibility)
        const matched = matchDosenByCodeOrName(cleanName, nextDosenList);
        if (matched) return matched.kode;

        const codePrefixMatch = /^([A-Z]{1,6}\d{1,5})\s*[-–:]\s*(.+)$/i.exec(
          cleanName,
        );
        let kode = codePrefixMatch?.[1]?.toUpperCase() ?? '';
        const nama = codePrefixMatch?.[2]?.trim() || cleanName;

        if (!kode || usedDosenCodes.has(kode)) {
          if (
            /^[A-Z]{2,6}\d{1,5}$/i.test(cleanName) &&
            !usedDosenCodes.has(cleanName.toUpperCase())
          ) {
            kode = cleanName.toUpperCase();
          } else {
            do {
              kode = `DSN${String(dosenSeq++).padStart(3, '0')}`;
            } while (usedDosenCodes.has(kode));
          }
        }

        usedDosenCodes.add(kode);
        autoRegisteredDosenCount++;
        nextDosenList.push({
          kode,
          nama,
          status: 'Dosen Tetap',
          ketersediaan: {
            kodeDosen: kode,
            hari: [...WORK_DAYS],
            startTime: '07:00',
            endTime: '18:00',
            isCustom: false,
          },
        });
        return kode;
      }

      const newRecords: RawCourseRecord[] = [];
      const usedTokens = new Set(
        currentCourses
          .map((c) => c.pjmkToken)
          .filter((t) => isValidPjmkToken(t)),
      );
      let acceptedCount = 0;
      const pendingDosenCount = 0;
      const rejectedReasons: string[] = [];

      for (const row of rows) {
        const prodi = normalizeProdi(row.prodi);
        const kode = row.kode.trim().toUpperCase();
        const nama = row.nama.trim();
        const sks = normalizeSks(row.sks);
        const semester = normalizeDecimalText(row.semester || '1');
        const kebutuhanRuang = normalizeKebutuhanRuang(row.kebutuhanRuang);

        if (!kode || !nama) {
          rejectedReasons.push(
            'Baris dilewati karena Kode atau Nama MK kosong.',
          );
          continue;
        }

        const kodeDosen1 =
          resolveOrAutoCreateDosen(row.dosen1, row.kodeDosen1) ??
          resolveOrAutoCreateDosen('Dosen Pengampu');
        const rawCode2 =
          row.dosen2 || row.kodeDosen2
            ? resolveOrAutoCreateDosen(row.dosen2, row.kodeDosen2)
            : null;
        const kodeDosen2 =
          rawCode2 && rawCode2 !== kodeDosen1 ? rawCode2 : null;

        const splitClasses = splitCombinedClasses(row.kelas);
        for (const kelas of splitClasses) {
          const uniqueKey = buildCourseUniqueKey(
            prodi,
            kode,
            nama,
            semester,
            kelas,
          );
          if (existingKeys.has(uniqueKey)) {
            rejectedReasons.push(
              `Duplikat MK: ${prodi} • ${kode} • Sem ${semester} • Kelas ${kelas}`,
            );
            continue;
          }
          existingKeys.add(uniqueKey);

          let parkedReason: string | null = null;
          if (kebutuhanRuang === 'Online') {
            parkedReason = 'Mata kuliah Online/Daring';
          } else if (sks === 0) {
            parkedReason = 'Mata kuliah 0 SKS';
          }

          const pjmkToken = generatePjmkToken(usedTokens);
          usedTokens.add(pjmkToken);
          const resolvedSourceFile = row.sourceFile || fileName;

          newRecords.push({
            id: nextId++,
            prodi,
            kode,
            nama,
            sks,
            semester,
            kelas,
            kodeDosen1,
            kodeDosen2,
            rawDosen1: null,
            rawDosen2: null,
            kebutuhanRuang,
            statusAntrean: 'ready',
            segments: [],
            parkedReason,
            sourceFile: resolvedSourceFile,
            pjmkToken,
          });

          acceptedCount++;
        }
      }

      const syncedDosen =
        autoRegisteredDosenCount > 0
          ? updateRawDosen(nextDosenList)
          : rawDosenRef.current;

      const syncedCourses =
        newRecords.length > 0
          ? updateRawCourses((prev) => [...prev, ...newRecords])
          : rawCoursesRef.current;

      if (newRecords.length > 0) {
        setUploadedFiles((prev) => [
          ...prev.filter((f) => f.fileName !== fileName),
          { fileName, courseCount: newRecords.length },
        ]);
      }

      if (autoRegisteredDosenCount > 0 || newRecords.length > 0) {
        syncSnapshotToBackend({
          dosen: syncedDosen,
          courses: syncedCourses,
          pengaturanWaktu: pengaturanWaktuRef.current,
        });
      }

      return {
        acceptedCount,
        autoRegisteredDosenCount,
        pendingDosenCount,
        rejectedCount: rejectedReasons.length,
        rejectedReasons,
      };
    },
    [
      pengaturanWaktuRef,
      rawCoursesRef,
      rawDosenRef,
      setUploadedFiles,
      syncSnapshotToBackend,
      updateRawCourses,
      updateRawDosen,
    ],
  );

  return { importCourseRows };
}
