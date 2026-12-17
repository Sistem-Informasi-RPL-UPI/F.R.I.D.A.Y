import {
  ChevronDown,
  Download,
  FileCode2,
  FileSpreadsheet,
  Moon,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  exportMatrixImage,
  useJadwalCourses,
  useJadwalTime,
  useJadwalHistory,
  useJadwalGenerator,
} from '../../../shared/jadwal';
import type { MatrixFilterState } from '../hooks/useMatrixFilters';
import type { MatrixOccupancy } from '../hooks/useMatrixOccupancy';
import { useMatrixExport } from '../hooks/useMatrixExport';

interface MatrixToolbarProps {
  filters: MatrixFilterState;
  occupancy: MatrixOccupancy;
}
export function MatrixToolbar({ filters, occupancy }: MatrixToolbarProps) {
  const { readyCourses } = useJadwalCourses();
  const { pengaturanWaktu } = useJadwalTime();
  const { canUndo, undoLastScheduleAction } = useJadwalHistory();
  const { generateSchedule } = useJadwalGenerator();
  const { kbkScheduledCount } = occupancy;
  const { visibleRooms, visibleDays } = filters;
  const exportsMenu = useMatrixExport(filters.matrixRooms);
  const {
    exportMenuOpen,
    setExportMenuOpen,
    exportMenuRef,
    handleExportXlsx,
    handleExportCsv,
    handleExportOfflineHtml,
  } = exportsMenu;
  return (
    <header className="mx-card mx-header-card">
      <div className="mx-header-card__top">
        <div className="mx-header-card__info">
          <span className="mx-eyebrow-pill">
            Penjadwalan • 6.5, 6.6 &amp; 6.9
          </span>
          <h4 className="mx-header-card__title">
            Matriks Mind Mapping (48 Ruangan)
          </h4>
          <p className="mx-header-card__desc">
            Drag &amp; drop ke slot kosong, swap antar kartu, parkir, undo
            (Ctrl+Z), pemecahan di jam istirahat, dan ekspor offline.
          </p>
        </div>

        <div className="mx-header-card__primary-actions">
          <button
            type="button"
            className="mx-btn mx-btn--outline"
            onClick={undoLastScheduleAction}
            disabled={!canUndo}
          >
            <RotateCcw size={14} strokeWidth={2} aria-hidden="true" />
            <span>Undo (Ctrl+Z)</span>
          </button>

          <button
            type="button"
            className="mx-chip-btn mx-chip-btn--kbk"
            onClick={() =>
              document
                .getElementById('kbk-malam-section')
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }
          >
            <Moon size={14} strokeWidth={2} aria-hidden="true" />
            <span>KBK Malam ({kbkScheduledCount})</span>
          </button>

          {/* FR-E1..FR-E3: Dropdown Ekspor Ringkas */}
          <div className="mx-export-dropdown" ref={exportMenuRef}>
            <button
              type="button"
              className={`mx-btn mx-btn--outline ${
                exportMenuOpen ? 'mx-btn--active' : ''
              }`}
              aria-haspopup="menu"
              aria-expanded={exportMenuOpen}
              onClick={() => setExportMenuOpen((prev) => !prev)}
            >
              <Download size={14} strokeWidth={2} aria-hidden="true" />
              <span>Ekspor</span>
              <ChevronDown size={14} strokeWidth={2} aria-hidden="true" />
            </button>

            {exportMenuOpen && (
              <div
                className="mx-export-menu"
                role="menu"
                aria-label="Pilihan format ekspor matriks"
              >
                <button
                  type="button"
                  role="menuitem"
                  className="mx-export-menu__item"
                  onClick={() => {
                    handleExportXlsx();
                    setExportMenuOpen(false);
                  }}
                >
                  <FileSpreadsheet
                    size={15}
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  <span>Excel (.xlsx)</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  className="mx-export-menu__item"
                  onClick={() => {
                    handleExportCsv();
                    setExportMenuOpen(false);
                  }}
                >
                  <Download size={15} strokeWidth={2} aria-hidden="true" />
                  <span>CSV (.csv)</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  className="mx-export-menu__item"
                  onClick={() => {
                    exportMatrixImage(
                      'png',
                      visibleRooms,
                      visibleDays,
                      readyCourses,
                      pengaturanWaktu,
                    );
                    setExportMenuOpen(false);
                  }}
                >
                  <Download size={15} strokeWidth={2} aria-hidden="true" />
                  <span>Gambar PNG HD</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  className="mx-export-menu__item"
                  onClick={() => {
                    exportMatrixImage(
                      'jpeg',
                      visibleRooms,
                      visibleDays,
                      readyCourses,
                      pengaturanWaktu,
                    );
                    setExportMenuOpen(false);
                  }}
                >
                  <Download size={15} strokeWidth={2} aria-hidden="true" />
                  <span>Gambar JPG HD</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  className="mx-export-menu__item"
                  onClick={() => {
                    handleExportOfflineHtml();
                    setExportMenuOpen(false);
                  }}
                >
                  <FileCode2 size={15} strokeWidth={2} aria-hidden="true" />
                  <span>HTML Offline</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            className="mx-btn mx-btn--primary"
            onClick={() => {
              const audit = generateSchedule();
              toast.success('Generate Jadwal Selesai', {
                description: `${audit.scheduled_count} MK terjadwal otomatis di Ruang 1–22, ${audit.parked_count} MK diparkir, ${audit.conflicts_count} bentrok.`,
              });
            }}
            disabled={readyCourses.length === 0}
          >
            <Sparkles size={15} strokeWidth={2} aria-hidden="true" />
            <span>Generate Jadwal Otomatis</span>
          </button>
        </div>
      </div>

      {/* FR-E1..FR-E3: Bar Ekspor & Akses KBK */}
      <div className="mx-header-card__toolbar">
        <div className="mx-export-group">
          <span className="mx-export-group__label">
            <Download size={13} strokeWidth={2.2} aria-hidden="true" />
            <span>Ekspor:</span>
          </span>

          <button
            type="button"
            className="mx-chip-btn mx-chip-btn--soft"
            onClick={handleExportXlsx}
          >
            <FileSpreadsheet size={14} strokeWidth={2} aria-hidden="true" />
            <span>Excel (.xlsx)</span>
          </button>

          <button
            type="button"
            className="mx-chip-btn"
            onClick={handleExportCsv}
          >
            <span>CSV</span>
          </button>

          <button
            type="button"
            className="mx-chip-btn"
            onClick={() =>
              exportMatrixImage(
                'png',
                visibleRooms,
                visibleDays,
                readyCourses,
                pengaturanWaktu,
              )
            }
          >
            <span>PNG HD</span>
          </button>

          <button
            type="button"
            className="mx-chip-btn"
            onClick={() =>
              exportMatrixImage(
                'jpeg',
                visibleRooms,
                visibleDays,
                readyCourses,
                pengaturanWaktu,
              )
            }
          >
            <span>JPG HD</span>
          </button>

          <button
            type="button"
            className="mx-chip-btn"
            onClick={handleExportOfflineHtml}
          >
            <FileCode2 size={14} strokeWidth={2} aria-hidden="true" />
            <span>HTML Offline</span>
          </button>
        </div>

        <button
          type="button"
          className="mx-chip-btn mx-chip-btn--kbk"
          onClick={() =>
            document
              .getElementById('kbk-malam-section')
              ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
          }
        >
          <Moon size={14} strokeWidth={2} aria-hidden="true" />
          <span>KBK Malam Online ({kbkScheduledCount})</span>
        </button>
      </div>
    </header>
  );
}
