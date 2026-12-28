import { ALL_DAYS, type DayName } from '../../../shared/jadwal';
import { Badge, Button, Card, Input } from '../../../shared/ui';
import type { BuildingFilter } from '../types';
import { PRODI_LEGEND_BY_KEY } from './ProdiColorLegend';

const PRODI_FILTERS = [
  'ALL',
  'PGSD',
  'PGPAUD',
  'TEKKOM',
  'RPL',
  'PMM',
  'MKDU',
] as const;

const BUILDING_OPTIONS: ReadonlyArray<readonly [BuildingFilter, string]> = [
  ['ALL', 'Semua 47'],
  ['Gedung B', 'Gedung B (1–18)'],
  ['Gedung E', 'Gedung E (19–22)'],
  ['Smart Class & Lab', 'Smart Class & Lab (23–37)'],
  ['Ruang Peminjaman', 'Ruang Peminjaman (38–47)'],
];

export function PublicScheduleFilters({
  dayFilter,
  setDayFilter,
  buildingFilter,
  setBuildingFilter,
  prodiFilter,
  setProdiFilter,
  prodiScheduledCount,
  searchQuery,
  setSearchQuery,
  normalizedQuery,
  matchedCount,
}: {
  dayFilter: 'ALL' | DayName;
  setDayFilter: (day: 'ALL' | DayName) => void;
  buildingFilter: BuildingFilter;
  setBuildingFilter: (building: BuildingFilter) => void;
  prodiFilter: string;
  setProdiFilter: (prodi: string) => void;
  prodiScheduledCount: number;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  normalizedQuery: string;
  matchedCount: number;
}) {
  return (
    <Card style={{ padding: 'var(--space-4)' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 'var(--space-3)',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 'var(--space-1)',
          }}
        >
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

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 'var(--space-1)',
          }}
        >
          {BUILDING_OPTIONS.map(([val, label]) => (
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
      </div>

      <div className="mx-prodi-filter-row">
        <div
          className="mx-prodi-tabs"
          role="group"
          aria-label="Filter Program Studi di Peta Jadwal Publik"
        >
          {PRODI_FILTERS.map((p) => {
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
          })}
        </div>

        {prodiFilter !== 'ALL' ? (
          <span className="mx-prodi-count-pill">
            {prodiScheduledCount} MK {prodiFilter} terjadwal
          </span>
        ) : null}
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 'var(--space-3)',
          marginTop: 'var(--space-3)',
          paddingTop: 'var(--space-3)',
          borderTop: '1px solid var(--color-border)',
        }}
      >
        <div style={{ flex: '1 1 280px', maxWidth: '420px' }}>
          <Input
            aria-label="Cari jadwal di peta publik"
            placeholder="Cari mata kuliah, kode, dosen, kelas, atau ruang..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {normalizedQuery ? (
          <>
            <Badge tone={matchedCount > 0 ? 'primary' : 'danger'}>
              {matchedCount} MK ditemukan
            </Badge>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setSearchQuery('')}
            >
              Reset Pencarian
            </Button>
          </>
        ) : null}
      </div>
    </Card>
  );
}
