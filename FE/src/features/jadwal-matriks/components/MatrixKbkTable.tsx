import { memo } from 'react';
import { Moon } from 'lucide-react';
import { KBK_ONLINE_ROOMS, KBK_POS_START } from '../../../shared/jadwal';
import { Badge } from '../../../shared/ui';
import { MatrixCell, type MatrixGridProps } from './MatrixCell';

export const MatrixKbkTable = memo(function MatrixKbkTable(
  props: MatrixGridProps,
) {
  const { visibleDays, pengaturanWaktu, kbkNightSlots, kbkScheduledCount } =
    props;
  return (
    <section
      id="kbk-malam-section"
      aria-label="Tabel Khusus Jadwal KBK Malam Hari Online"
      className="ds-kbk-section"
    >
      <div className="ds-kbk-section__header">
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              flexWrap: 'wrap',
            }}
          >
            <Badge tone="accent">
              <Moon
                size={12}
                strokeWidth={2}
                style={{ verticalAlign: '-2px', marginRight: '4px' }}
                aria-hidden="true"
              />
              Jadwal Khusus KBK • Malam Hari Online
            </Badge>
            <Badge tone="primary">{kbkScheduledCount} MK Terjadwal</Badge>
          </div>
          <h5 style={{ margin: '0.35rem 0 0.15rem' }}>
            Pemetaan Jadwal KBK Malam Online (
            {kbkNightSlots[0]?.startTime ?? '19:00'} –{' '}
            {kbkNightSlots[kbkNightSlots.length - 1]?.endTime ?? '21:30'})
          </h5>
          <p
            style={{
              margin: 0,
              fontSize: 'var(--text-body-sm-size)',
              color: 'var(--color-ink-secondary)',
            }}
          >
            Seret mata kuliah Online maupun reguler dari Panel Parkir ke Ruang
            KBK Online 1–5 (3 Pos malam M1–M3, mengikuti durasi{' '}
            {pengaturanWaktu.durasiSks} menit/SKS).
          </p>
        </div>
      </div>

      <div className="ds-matrix-scroll ds-kbk-matrix-wrap">
        <table className="ds-matrix-table ds-matrix-table--kbk">
          <thead>
            <tr className="ds-matrix-sticky-top-1 ds-matrix-head-row--kbk">
              <th
                rowSpan={3}
                className="ds-matrix-sticky-col-1 ds-matrix-corner"
              >
                HARI
              </th>
              <th
                rowSpan={3}
                className="ds-matrix-sticky-col-2 ds-matrix-corner"
              >
                JAM MALAM
              </th>
              <th
                rowSpan={3}
                className="ds-matrix-sticky-col-3 ds-matrix-corner"
              >
                Pos
              </th>
              {KBK_ONLINE_ROOMS.map((r) => (
                <th key={`kbk-l-${r.id}`}>{r.label}</th>
              ))}
            </tr>
            <tr className="ds-matrix-sticky-top-2">
              {KBK_ONLINE_ROOMS.map((r) => (
                <th key={`kbk-k-${r.id}`}>{r.kode}</th>
              ))}
            </tr>
            <tr className="ds-matrix-sticky-top-3">
              {KBK_ONLINE_ROOMS.map((r) => (
                <th key={`kbk-u-${r.id}`}>Online #{r.urutan - 48}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibleDays.map((day, dIdx) => {
              const isAltDay = dIdx % 2 === 1;
              return [
                <tr
                  key={`kbk-${day}-banner`}
                  className="ds-matrix-day-banner ds-matrix-day-banner--kbk"
                >
                  <td
                    colSpan={3}
                    className="ds-matrix-sticky-col-1 ds-matrix-day-banner__sticky"
                  >
                    <Moon
                      size={14}
                      strokeWidth={2}
                      style={{ verticalAlign: '-2px', marginRight: '6px' }}
                      aria-hidden="true"
                    />
                    {day} MALAM
                  </td>
                  <td colSpan={KBK_ONLINE_ROOMS.length}>
                    <strong>HARI {day} • KBK MALAM ONLINE</strong> • Pos M1–M3 (
                    {kbkNightSlots[0]?.startTime ?? '19:00'} –{' '}
                    {kbkNightSlots[kbkNightSlots.length - 1]?.endTime ??
                      '21:30'}
                    )
                  </td>
                </tr>,
                ...kbkNightSlots.map((slot, sIdx) => {
                  const pos = slot.pos ?? KBK_POS_START;
                  const nightLabel = `M${pos - KBK_POS_START + 1}`;
                  return (
                    <tr
                      key={`kbk-${day}-pos-${pos}`}
                      className={
                        isAltDay
                          ? 'ds-matrix-day-row--alt'
                          : 'ds-matrix-day-row'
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
                      <td className="ds-matrix-sticky-col-3">{nightLabel}</td>
                      {KBK_ONLINE_ROOMS.map((room) => (
                        <MatrixCell
                          {...props}
                          key={room.id}
                          day={day}
                          roomId={room.id}
                          pos={pos}
                          night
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
    </section>
  );
});
