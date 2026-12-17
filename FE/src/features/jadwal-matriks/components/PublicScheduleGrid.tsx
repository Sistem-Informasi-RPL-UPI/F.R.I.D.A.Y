import { Calendar } from 'lucide-react';
import {
  buildDayTimeSlots,
  type DayName,
  type PengaturanWaktu,
  type Ruangan,
} from '../../../shared/jadwal';
import type {
  useMatrixOverlay,
  MatrixOverlayItem,
} from '../hooks/useMatrixOverlay';
import type { ReactNode } from 'react';
import type { OccupiedSlot } from '../types';

export function PublicScheduleGrid({
  visibleDays,
  visibleRooms,
  pengaturanWaktu,
  slotOccupancy,
  tempOccupancy,
  renderCourseCard,
  renderOverlayCards,
}: {
  visibleDays: DayName[];
  visibleRooms: Ruangan[];
  pengaturanWaktu: PengaturanWaktu;
  slotOccupancy: Map<string, OccupiedSlot>;
  tempOccupancy: ReturnType<typeof useMatrixOverlay>;
  renderCourseCard: (occ: OccupiedSlot) => ReactNode;
  renderOverlayCards: (items: MatrixOverlayItem[]) => ReactNode;
}) {
  return (
    <div className="ds-matrix-scroll">
      <table className="ds-matrix-table">
        <thead>
          <tr>
            <th
              rowSpan={3}
              className="ds-matrix-sticky-top-1 ds-matrix-sticky-col-1 ds-matrix-corner"
            >
              HARI
            </th>
            <th
              rowSpan={3}
              className="ds-matrix-sticky-top-1 ds-matrix-sticky-col-2 ds-matrix-corner"
            >
              JAM
            </th>
            <th
              rowSpan={3}
              className="ds-matrix-sticky-top-1 ds-matrix-sticky-col-3 ds-matrix-corner"
            >
              POS
            </th>
            {visibleRooms.map((r) => (
              <th
                key={`cat-${r.id}`}
                className="ds-matrix-sticky-top-1 ds-matrix-room-cat"
              >
                {r.label}
              </th>
            ))}
          </tr>
          <tr>
            {visibleRooms.map((r) => (
              <th
                key={`code-${r.id}`}
                className="ds-matrix-sticky-top-2 ds-matrix-room-code"
              >
                {r.kode}
              </th>
            ))}
          </tr>
          <tr>
            {visibleRooms.map((r) => (
              <th
                key={`num-${r.id}`}
                className="ds-matrix-sticky-top-3 ds-matrix-room-num"
              >
                {r.urutan}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {visibleDays.flatMap((day, dIdx) => {
            const slots = buildDayTimeSlots(day, pengaturanWaktu);
            const isAltDay = dIdx % 2 === 1;
            return [
              <tr key={`banner-${day}`} className="ds-matrix-day-banner">
                <td
                  colSpan={3}
                  className="ds-matrix-day-banner__sticky ds-matrix-sticky-col-1"
                >
                  <Calendar
                    size={13}
                    style={{
                      display: 'inline',
                      verticalAlign: '-2px',
                      marginRight: '6px',
                    }}
                    aria-hidden="true"
                  />
                  <span>HARI {day}</span>
                </td>
                <td
                  colSpan={visibleRooms.length}
                  className="ds-matrix-day-banner__spacer"
                >
                  HARI {day}
                </td>
              </tr>,
              ...slots.map((slot, sIdx) => {
                if (slot.isBreak) {
                  return (
                    <tr key={`${day}-break`} className="ds-matrix-break-row">
                      <td className="ds-matrix-sticky-col-1">
                        <span className="ds-matrix-day-pill">{day}</span>
                      </td>
                      <td className="ds-matrix-sticky-col-2">{slot.label}</td>
                      <td className="ds-matrix-sticky-col-3">-</td>
                      {visibleRooms.map((room) => {
                        const slotKey = `${day}|${room.id}|BREAK`;
                        const occ = slotOccupancy.get(slotKey);
                        const tempOcc = tempOccupancy.get(slotKey);
                        if (occ && !occ.isStart) return null;
                        if (
                          !occ &&
                          tempOcc &&
                          tempOcc.startItems.length === 0 &&
                          tempOcc.coveredByStart
                        ) {
                          return null;
                        }
                        const hasTempStart =
                          (tempOcc?.startItems.length ?? 0) > 0;
                        const cellRowSpan = occ
                          ? occ.segment.len
                          : hasTempStart
                            ? tempOcc?.maxSpanLen
                            : undefined;

                        return (
                          <td
                            key={slotKey}
                            rowSpan={cellRowSpan}
                            className="ds-matrix-slot ds-matrix-break-cell"
                          >
                            {occ ? renderCourseCard(occ) : null}
                            {hasTempStart && tempOcc
                              ? renderOverlayCards(tempOcc.startItems)
                              : null}
                            {!occ && !hasTempStart ? (
                              <span className="ds-matrix-break-label">
                                ISTIRAHAT
                              </span>
                            ) : null}
                          </td>
                        );
                      })}
                    </tr>
                  );
                }

                const pos = slot.pos ?? 1;
                return (
                  <tr
                    key={`${day}-pos-${pos}`}
                    className={
                      isAltDay ? 'ds-matrix-day-row--alt' : 'ds-matrix-day-row'
                    }
                  >
                    <td
                      className={`ds-matrix-sticky-col-1 ${
                        sIdx === 0 ? 'ds-matrix-sticky-col-1--start' : ''
                      }`.trim()}
                    >
                      <span
                        className={`ds-matrix-day-pill ${
                          sIdx === 0
                            ? 'ds-matrix-day-pill--primary'
                            : 'ds-matrix-day-pill--sub'
                        }`}
                      >
                        {day}
                      </span>
                    </td>
                    <td className="ds-matrix-sticky-col-2">{slot.label}</td>
                    <td className="ds-matrix-sticky-col-3">{pos}</td>
                    {visibleRooms.map((room) => {
                      const slotKey = `${day}|${room.id}|${pos}`;
                      const occ = slotOccupancy.get(slotKey);
                      const tempOcc = tempOccupancy.get(slotKey);
                      if (occ && !occ.isStart) return null;
                      if (
                        !occ &&
                        tempOcc &&
                        tempOcc.startItems.length === 0 &&
                        tempOcc.coveredByStart
                      ) {
                        return null;
                      }
                      const hasTempStart =
                        (tempOcc?.startItems.length ?? 0) > 0;
                      const cellRowSpan = occ
                        ? occ.segment.len
                        : hasTempStart
                          ? tempOcc?.maxSpanLen
                          : undefined;

                      return (
                        <td
                          key={slotKey}
                          rowSpan={cellRowSpan}
                          className="ds-matrix-slot"
                        >
                          {occ ? renderCourseCard(occ) : null}
                          {hasTempStart && tempOcc
                            ? renderOverlayCards(tempOcc.startItems)
                            : null}
                        </td>
                      );
                    })}
                  </tr>
                );
              }),
            ];
          })}
        </tbody>
      </table>
    </div>
  );
}
