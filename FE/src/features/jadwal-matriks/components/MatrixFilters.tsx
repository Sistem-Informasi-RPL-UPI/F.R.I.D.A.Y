import { SlidersHorizontal } from 'lucide-react';
import { ALL_DAYS, useJadwalGenerator } from '../../../shared/jadwal';
import { Badge, Button, Card, Input } from '../../../shared/ui';
import type { MatrixFilterState } from '../hooks/useMatrixFilters';
import type { MatrixSearch } from '../hooks/useMatrixSearch';
import { PRODI_LEGEND_BY_KEY } from './ProdiColorLegend';

interface MatrixFiltersProps {
  filters: MatrixFilterState;
  search: MatrixSearch;
}
export function MatrixFilters({ filters, search }: MatrixFiltersProps) {
  const {
    strictConflictValidation,
    dedicatedLabRouting,
    setStrictConflictValidation,
    setDedicatedLabRouting,
  } = useJadwalGenerator();
  const {
    matrixSearch,
    setMatrixSearch,
    matchCursor,
    setMatchCursor,
    normalizedMatrixQuery,
    matrixMatchedCourses,
    jumpToMatrixMatch,
  } = search;
  const {
    dayFilter,
    setDayFilter,
    buildingFilter,
    setBuildingFilter,
    prodiFilter,
    setProdiFilter,
    showFilterOptions,
    setShowFilterOptions,
    prodiScheduledCount,
  } = filters;
  return (
    <Card style={{ padding: '1rem 1.25rem' }} data-tour="matrix-filters">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
          <Button
            size="sm"
            variant={dayFilter === 'ALL' ? 'primary' : 'outline'}
            onClick={() => setDayFilter('ALL')}
          >
            Semua Hari
          </Button>
          {ALL_DAYS.map((day) => (
            <Button
              key={day}
              size="sm"
              variant={dayFilter === day ? 'primary' : 'outline'}
              onClick={() => setDayFilter(day)}
            >
              {day}
            </Button>
          ))}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
          {(
            [
              ['ALL', `Semua ${filters.matrixRooms.length}`],
              ['Gedung B', 'Gedung B (1–18)'],
              ['Gedung E', 'Gedung E (19–22)'],
              ['Smart Class & Lab', 'Smart Class & Lab (23–37)'],
              [
                'Ruang Peminjaman',
                `Ruang Peminjaman (38–${filters.matrixRooms.length})`,
              ],
            ] as const
          ).map(([val, label]) => (
            <Button
              key={val}
              size="sm"
              variant={buildingFilter === val ? 'primary' : 'outline'}
              onClick={() => setBuildingFilter(val)}
            >
              {label}
            </Button>
          ))}
        </div>

        <button
          type="button"
          className={`mx-filter-options-toggle ${
            showFilterOptions ? 'mx-filter-options-toggle--open' : ''
          }`}
          aria-expanded={showFilterOptions}
          onClick={() => setShowFilterOptions((prev) => !prev)}
        >
          <SlidersHorizontal size={14} strokeWidth={2} aria-hidden="true" />
          <span>Opsi Validasi</span>
          {(strictConflictValidation || dedicatedLabRouting) && (
            <span className="int-toggle-dot" aria-hidden="true" />
          )}
        </button>
      </div>

      {showFilterOptions && (
        <div className="mx-filter-options-panel">
          <label className="mx-filter-option-item">
            <input
              type="checkbox"
              checked={strictConflictValidation}
              onChange={(e) => setStrictConflictValidation(e.target.checked)}
            />
            <span>Validasi Konflik Ketat (Dosen &amp; Semester+Kelas)</span>
          </label>

          <label className="mx-filter-option-item">
            <input
              type="checkbox"
              checked={dedicatedLabRouting}
              onChange={(e) => setDedicatedLabRouting(e.target.checked)}
            />
            <span>
              Generate Lab Khusus (RPL → Ruang Lab IMAC RPL, TEKKOM → Ruang Lab Robotika)
            </span>
          </label>
        </div>
      )}

      {/* Filter Prodi */}
      <div className="mx-prodi-filter-row">
        <div
          className="mx-prodi-tabs"
          role="group"
          aria-label="Filter Program Studi di Matriks"
        >
          {['ALL', 'PGSD', 'PGPAUD', 'TEKKOM', 'RPL', 'PMM', 'MKDU'].map(
            (p) => {
              const legendEntry = PRODI_LEGEND_BY_KEY.get(p);
              return (
                <button
                  key={p}
                  type="button"
                  className={`mx-prodi-tab ${
                    prodiFilter === p ? 'mx-prodi-tab--active' : ''
                  }`}
                  onClick={() => setProdiFilter(p)}
                >
                  {legendEntry && (
                    <span
                      className="mx-prodi-tab__dot"
                      style={{
                        backgroundColor: legendEntry.bgVar,
                        borderColor: legendEntry.textVar,
                      }}
                      aria-hidden="true"
                    />
                  )}
                  <span>{p === 'ALL' ? 'Semua Prodi' : p}</span>
                </button>
              );
            },
          )}
        </div>

        {prodiFilter !== 'ALL' && (
          <span className="mx-prodi-count-pill">
            {prodiScheduledCount} MK {prodiFilter} terjadwal
          </span>
        )}
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.6rem',
          marginTop: '0.75rem',
          paddingTop: '0.75rem',
          borderTop: '1px solid var(--color-border)',
        }}
      >
        <div style={{ flex: '1 1 280px', maxWidth: '420px' }}>
          <Input
            aria-label="Cari di Matriks Mind Mapping"
            placeholder="Cari MK, kode, dosen, kelas, atau ruang di matriks..."
            value={matrixSearch}
            onChange={(e) => {
              setMatrixSearch(e.target.value);
              setMatchCursor(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                jumpToMatrixMatch(matchCursor + 1);
              }
            }}
          />
        </div>
        {normalizedMatrixQuery && (
          <>
            <Badge
              tone={matrixMatchedCourses.length > 0 ? 'primary' : 'danger'}
            >
              {matrixMatchedCourses.length} MK ditemukan
            </Badge>
            {matrixMatchedCourses.length > 0 && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => jumpToMatrixMatch(matchCursor + 1)}
              >
                Lompat ke Hasil (
                {(matchCursor % matrixMatchedCourses.length) + 1}/
                {matrixMatchedCourses.length})
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setMatrixSearch('');
                setMatchCursor(0);
              }}
            >
              Reset Pencarian
            </Button>
          </>
        )}
      </div>
    </Card>
  );
}
