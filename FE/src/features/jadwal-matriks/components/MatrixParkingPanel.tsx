import { useMemo } from 'react';
import { EmptyState } from '@/shared/components';
import {
  formatSemesterKelas,
  getProdiCardClass,
  useJadwalCourses,
  type MataKuliah,
} from '../../../shared/jadwal';
import { Badge, Card, Input } from '../../../shared/ui';
import type { MatrixFilterState } from '../hooks/useMatrixFilters';
import type { MatrixDragDrop } from '../hooks/useMatrixDragDrop';

interface MatrixParkingPanelProps {
  filters: MatrixFilterState;
  drag: MatrixDragDrop;
  openCourseDetailModal: (course: MataKuliah) => void;
  floatingAlert: string | null;
  setFloatingAlert: (message: string | null) => void;
}
export function MatrixParkingPanel({
  filters,
  drag,
  openCourseDetailModal,
  floatingAlert,
  setFloatingAlert,
}: MatrixParkingPanelProps) {
  const { readyCourses, parkedCourses } = useJadwalCourses();
  const {
    handlers: { handleDragStart, handleDragEnd, handleMouseDown },
    handleDropToPark,
    clearHover,
  } = drag;
  const { highlightedCourseId, parkSearch, setParkSearch, filteredParked } =
    filters;
  const cards = useMemo(
    () =>
      filteredParked.map((mk) => (
        <div
          key={mk.id}
          draggable
          onMouseDown={(e) => handleMouseDown(e, mk)}
          onDragStart={(e) => handleDragStart(e, mk.id)}
          onDragEnd={handleDragEnd}
          onClick={() => openCourseDetailModal(mk)}
          className={`ds-course-card ${getProdiCardClass(mk.prodi)} ${
            highlightedCourseId === mk.id ? 'ds-course-card--highlight' : ''
          }`}
        >
          <div className="ds-course-card__header">
            {mk.kode} • {formatSemesterKelas(mk.semester, mk.kelas)} ({mk.sks}{' '}
            SKS)
          </div>
          <div className="ds-course-card__title">{mk.nama}</div>
          <div className="ds-course-card__lecturer">
            {mk.dosen1?.nama ?? mk.dosen1?.display ?? mk.kodeDosen1 ?? '-'}
            {mk.dosen2 ? ` / ${mk.dosen2.nama || mk.dosen2.display}` : ''}
            {mk.kodeDosen2 &&
            mk.activeDosenMode &&
            mk.activeDosenMode !== 'both'
              ? ` • Jadwal: ${
                  mk.activeDosenMode === 'dosen1'
                    ? mk.kodeDosen1
                    : mk.kodeDosen2
                }`
              : ''}
          </div>
          {mk.parkedReason && (
            <div
              className="mx-parking-note"
              style={{
                fontSize: '0.68rem',
                color: 'var(--color-warning)',
                fontWeight: 600,
              }}
            >
              {mk.parkedReason}
            </div>
          )}
          {mk.sks > 0 && (
            <div
              className="mx-parking-note"
              style={{
                fontSize: '0.66rem',
                color: 'var(--color-primary)',
                fontWeight: 700,
                marginTop: '2px',
              }}
            >
              {mk.kebutuhanRuang === 'Online'
                ? 'Seret ke tabel KBK Malam Online atau klik →'
                : 'Klik untuk lihat saran slot →'}
            </div>
          )}
        </div>
      )),
    [
      filteredParked,
      handleDragStart,
      handleDragEnd,
      handleMouseDown,
      highlightedCourseId,
      openCourseDetailModal,
    ],
  );
  return (
    <Card
      data-matrix-parking
      data-tour="matrix-parking"
      onDragOver={(e) => {
        e.preventDefault();
        clearHover();
        if (floatingAlert) {
          setFloatingAlert(null);
        }
      }}
      onDrop={handleDropToPark}
      style={{
        border: '2px dashed var(--color-border-strong)',
        backgroundColor: 'var(--color-surface)',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem',
          marginBottom: '0.75rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <Badge tone="accent">
            {parkedCourses.length} / {readyCourses.length} Diparkir
          </Badge>
          <strong>Panel Parkir Mata Kuliah</strong>
          <span
            style={{
              fontSize: 'var(--text-body-sm-size)',
              color: 'var(--color-ink-muted)',
            }}
          >
            (Seret kartu dari sini ke matriks, atau jatuhkan kartu ke area ini
            untuk memarkir)
          </span>
        </div>

        <div style={{ minWidth: '240px' }}>
          <Input
            aria-label="Cari mata kuliah di panel parkir"
            placeholder="Cari MK di panel parkir..."
            value={parkSearch}
            onChange={(e) => setParkSearch(e.target.value)}
          />
        </div>
      </div>

      {filteredParked.length === 0 ? (
        <EmptyState
          title={
            parkSearch.trim()
              ? 'Tidak ada mata kuliah yang cocok'
              : 'Panel parkir kosong'
          }
          description={
            parkSearch.trim()
              ? 'Ubah kata kunci pencarian.'
              : 'Jatuhkan kartu ke sini untuk memarkir sementara.'
          }
          className="py-4"
        />
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
            gap: '0.6rem',
            maxHeight: '170px',
            overflowY: 'auto',
          }}
        >
          {cards}
        </div>
      )}
    </Card>
  );
}
