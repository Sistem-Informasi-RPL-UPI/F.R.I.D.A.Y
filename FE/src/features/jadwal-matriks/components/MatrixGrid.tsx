import { memo } from 'react';
import { Calendar } from 'lucide-react';
import { buildDayTimeSlots, getTotalPosForDay } from '../../../shared/jadwal';
import { MatrixCell, type MatrixGridProps } from './MatrixCell';

export const MatrixGrid = memo(function MatrixGrid(props: MatrixGridProps) {
  const { visibleRooms, visibleDays, pengaturanWaktu } = props;
  return (
    <div className="ds-matrix-scroll mx-main-grid" data-tour="matrix-grid">
      <table
        className="ds-matrix-table"
        style={{
          minWidth: `calc(var(--mx-rail-width) + ${visibleRooms.length} * var(--mx-room-width))`,
        }}
      >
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
              Pos
            </th>
            {visibleRooms.map((r) => (
              <th
                key={`lbl-${r.id}`}
                title={r.label}
                className="ds-matrix-sticky-top-1"
              >
                {r.label}
              </th>
            ))}
          </tr>
          <tr>
            {visibleRooms.map((r) => (
              <th key={`kode-${r.id}`} className="ds-matrix-sticky-top-2">
                <strong>{r.kode}</strong>
              </th>
            ))}
          </tr>
          <tr>
            {visibleRooms.map((r) => (
              <th key={`urut-${r.id}`} className="ds-matrix-sticky-top-3">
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
              <tr key={`${day}-banner`} className="ds-matrix-day-banner">
                <td
                  colSpan={3}
                  className="ds-matrix-sticky-col-1 ds-matrix-day-banner__sticky"
                >
                  <Calendar
                    size={14}
                    strokeWidth={2}
                    style={{ verticalAlign: '-2px', marginRight: '6px' }}
                    aria-hidden="true"
                  />
                  HARI {day}
                </td>
                <td colSpan={visibleRooms.length}>
                  <strong>HARI {day}</strong> • Pos 1–
                  {getTotalPosForDay(day)} ({slots[0]?.startTime ?? '07:00'} –{' '}
                  {slots[slots.length - 1]?.endTime ?? '18:00'})
                </td>
              </tr>,
              ...slots.map((slot, sIdx) => {
                const pos = slot.isBreak ? 0 : (slot.pos ?? 1);
                const rowClass = slot.isBreak
                  ? 'ds-matrix-break-row'
                  : isAltDay
                    ? 'ds-matrix-day-row--alt'
                    : 'ds-matrix-day-row';
                return (
                  <tr key={`${day}-pos-${pos}`} className={rowClass}>
                    <th scope="row" colSpan={3} className="mx-row-label">
                      <div>
                        <span className="ds-matrix-sticky-col-1">
                          <span
                            className={`ds-matrix-day-pill ${sIdx === 0 ? 'ds-matrix-day-pill--primary' : 'ds-matrix-day-pill--sub'}`}
                          >
                            {day}
                          </span>
                        </span>
                        <span className="ds-matrix-sticky-col-2">
                          {slot.label}
                        </span>
                        <span className="ds-matrix-sticky-col-3">
                          {slot.isBreak ? '-' : pos}
                        </span>
                      </div>
                    </th>
                    {visibleRooms.map((room) => (
                      <MatrixCell
                        {...props}
                        key={room.id}
                        day={day}
                        roomId={room.id}
                        pos={pos}
                      />
                    ))}
                  </tr>
                );
              }),
            ];
          })}
        </tbody>
      </table>
    </div>
  );
});
