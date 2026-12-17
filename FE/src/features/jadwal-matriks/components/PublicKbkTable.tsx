import { Moon } from 'lucide-react';
import {
  KBK_ONLINE_ROOMS,
  KBK_POS_START,
  type DayName,
} from '../../../shared/jadwal';
import type { ReactNode } from 'react';
import type { OccupiedSlot } from '../types';
import type { TimeSlotRow } from '../../../shared/jadwal';

export function PublicKbkTable({
  visibleDays,
  kbkNightSlots,
  kbkSlotOccupancy,
  renderCourseCard,
}: {
  visibleDays: DayName[];
  kbkNightSlots: TimeSlotRow[];
  kbkSlotOccupancy: Map<string, OccupiedSlot>;
  renderCourseCard: (occ: OccupiedSlot) => ReactNode;
}) {
  return kbkSlotOccupancy.size > 0 ? (
    <section
      id="pub-kbk-malam-section"
      aria-label="Tabel Khusus Jadwal KBK Malam Hari Online"
      className="ds-kbk-section"
    >
      <div className="ds-kbk-section__header">
        <div className="ds-kbk-section__title-wrap">
          <span className="ds-kbk-section__icon" aria-hidden="true">
            <Moon size={16} />
          </span>
          <div>
            <h4 style={{ margin: 0 }}>
              Jadwal KBK — Malam Hari Online (19:00 – 21:30)
            </h4>
          </div>
        </div>
      </div>

      <div className="ds-matrix-scroll ds-kbk-scroll">
        <table className="ds-matrix-table ds-kbk-table">
          <thead>
            <tr>
              <th className="ds-matrix-sticky-top-1 ds-matrix-sticky-col-1 ds-matrix-corner">
                HARI
              </th>
              <th className="ds-matrix-sticky-top-1 ds-matrix-sticky-col-2 ds-matrix-corner">
                JAM MALAM
              </th>
              <th className="ds-matrix-sticky-top-1 ds-matrix-sticky-col-3 ds-matrix-corner">
                POS
              </th>
              {KBK_ONLINE_ROOMS.map((r) => (
                <th
                  key={`kbk-${r.id}`}
                  className="ds-matrix-sticky-top-1 ds-matrix-room-code"
                >
                  {r.kode}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibleDays.flatMap((day) =>
              kbkNightSlots.map((ns, nIdx) => {
                const pos = ns.pos ?? KBK_POS_START;
                return (
                  <tr key={`pub-kbk-${day}-${pos}`}>
                    <td className="ds-matrix-sticky-col-1">
                      <span
                        className={`ds-matrix-day-pill ${
                          nIdx === 0
                            ? 'ds-matrix-day-pill--primary'
                            : 'ds-matrix-day-pill--sub'
                        }`}
                      >
                        {day}
                      </span>
                    </td>
                    <td className="ds-matrix-sticky-col-2">{ns.label}</td>
                    <td className="ds-matrix-sticky-col-3">
                      M{pos - KBK_POS_START + 1}
                    </td>
                    {KBK_ONLINE_ROOMS.map((room) => {
                      const key = `${day}|${room.id}|${pos}`;
                      const occ = kbkSlotOccupancy.get(key);
                      if (occ && !occ.isStart) return null;
                      return (
                        <td
                          key={key}
                          rowSpan={occ ? occ.segment.len : undefined}
                          className="ds-matrix-slot"
                        >
                          {occ ? renderCourseCard(occ) : null}
                        </td>
                      );
                    })}
                  </tr>
                );
              }),
            )}
          </tbody>
        </table>
      </div>
    </section>
  ) : null;
}
