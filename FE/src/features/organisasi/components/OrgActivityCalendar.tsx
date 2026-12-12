import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  MapPin,
  Package,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatIsoDateId, getTodayIsoDate } from '../../../shared/campus-map';
import { Badge, Button, Card } from '../../../shared/ui';
import {
  ORGANISASI_QUERY_KEYS,
  fetchOrgCalendar,
  type RoomLoanItem,
} from '../api/organisasiApi';
import { getRoomLoanStatusMeta } from '../utils/roomLoanHelpers';

export interface OrgActivityCalendarProps {
  selectedDate: string;
  onSelectDate: (date: string) => void;
}

const WEEKDAY_LABELS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

function getMonthKey(dateString: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(dateString)
    ? dateString.slice(0, 7)
    : new Date().toISOString().slice(0, 7);
}

function shiftMonth(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, (m || 1) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, (m || 1) - 1, 1);
  return new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(d);
}

function buildCalendarCells(monthKey: string): Array<string | null> {
  const [y, m] = monthKey.split('-').map(Number);
  const firstDay = new Date(y, (m || 1) - 1, 1);
  const daysInMonth = new Date(y, m || 1, 0).getDate();
  const jsDay = firstDay.getDay(); // 0=Sun..6=Sat
  const leadingBlanks = jsDay === 0 ? 6 : jsDay - 1; // Monday-first

  const cells: Array<string | null> = [];
  for (let i = 0; i < leadingBlanks; i++) {
    cells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(`${monthKey}-${String(day).padStart(2, '0')}`);
  }
  return cells;
}

export function OrgActivityCalendar({
  selectedDate,
  onSelectDate,
}: OrgActivityCalendarProps) {
  const todayIso = getTodayIsoDate();
  const [monthOffsetKey, setMonthOffsetKey] = useState<string>(() =>
    getMonthKey(selectedDate),
  );
  const [expanded, setExpanded] = useState(true);

  const calendarQuery = useQuery({
    queryKey: ORGANISASI_QUERY_KEYS.calendar(monthOffsetKey),
    queryFn: () => fetchOrgCalendar(monthOffsetKey),
  });

  const eventsByDate = useMemo(() => {
    const map = new Map<string, RoomLoanItem[]>();
    for (const ev of calendarQuery.data ?? []) {
      const list = map.get(ev.booking_date) ?? [];
      list.push(ev);
      map.set(ev.booking_date, list);
    }
    return map;
  }, [calendarQuery.data]);

  const cells = useMemo(
    () => buildCalendarCells(monthOffsetKey),
    [monthOffsetKey],
  );
  const selectedDayEvents = eventsByDate.get(selectedDate) ?? [];

  return (
    <Card className="org-calendar-card">
      <div className="org-calendar-header">
        <div className="org-calendar-header__title-wrap">
          <span className="org-calendar-header__icon" aria-hidden="true">
            <CalendarDays size={18} />
          </span>
          <div>
            <h3 className="org-calendar-header__title">
              Kalender Kegiatan Ormawa
            </h3>
            <p className="org-calendar-header__sub">
              Cek jadwal kegiatan terdaftar sebelum memilih tanggal, ruangan,
              atau barang.
            </p>
          </div>
        </div>

        <div className="org-calendar-header__actions">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setMonthOffsetKey(getMonthKey(todayIso));
              onSelectDate(todayIso);
            }}
          >
            Hari Ini
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label="Bulan sebelumnya"
            onClick={() => setMonthOffsetKey((prev) => shiftMonth(prev, -1))}
          >
            <ChevronLeft size={14} aria-hidden="true" />
          </Button>
          <span className="org-calendar-month-label">
            {formatMonthLabel(monthOffsetKey)}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label="Bulan berikutnya"
            onClick={() => setMonthOffsetKey((prev) => shiftMonth(prev, 1))}
          >
            <ChevronRight size={14} aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setExpanded((prev) => !prev)}
          >
            {expanded ? 'Sembunyikan Kalender' : 'Tampilkan Kalender'}
          </Button>
        </div>
      </div>

      {expanded && (
        <div className="org-calendar-body">
          <div className="org-calendar-grid-wrap">
            <div className="org-calendar-weekdays" aria-hidden="true">
              {WEEKDAY_LABELS.map((day) => (
                <div key={day} className="org-calendar-weekday">
                  {day}
                </div>
              ))}
            </div>

            <div className="org-calendar-grid" role="grid">
              {cells.map((isoDate, index) => {
                if (!isoDate) {
                  return (
                    <div
                      key={`blank-${index}`}
                      className="org-calendar-cell org-calendar-cell--blank"
                      aria-hidden="true"
                    />
                  );
                }

                const dayNum = Number(isoDate.slice(-2));
                const events = eventsByDate.get(isoDate) ?? [];
                const isSelected = isoDate === selectedDate;
                const isToday = isoDate === todayIso;
                const isPast = isoDate < todayIso;

                return (
                  <button
                    key={isoDate}
                    type="button"
                    disabled={isPast}
                    className={clsx(
                      'org-calendar-cell',
                      isSelected && 'org-calendar-cell--selected',
                      isToday && 'org-calendar-cell--today',
                      isPast && 'org-calendar-cell--past',
                      events.length > 0 && 'org-calendar-cell--has-events',
                    )}
                    onClick={() => onSelectDate(isoDate)}
                    aria-label={`${formatIsoDateId(isoDate)}${isToday ? ', Hari ini' : ''}${events.length > 0 ? `, ${events.length} kegiatan` : ''}`}
                    aria-pressed={isSelected}
                  >
                    <span className="org-calendar-cell__day-row">
                      <span className="org-calendar-cell__day">{dayNum}</span>
                      {isToday && !isSelected && (
                        <span
                          className="org-calendar-cell__today-dot"
                          aria-hidden="true"
                        />
                      )}
                    </span>
                    {events.length > 0 && (
                      <span className="org-calendar-cell__count">
                        {events.length} keg.
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="org-calendar-agenda">
            <div className="org-calendar-agenda__head">
              <strong>Agenda {formatIsoDateId(selectedDate)}</strong>
              {calendarQuery.isLoading && (
                <Loader2 size={14} className="pj-spin" aria-hidden="true" />
              )}
            </div>

            {selectedDayEvents.length === 0 ? (
              <div className="org-calendar-agenda__empty">
                <CalendarDays size={20} aria-hidden="true" />
                <p className="org-muted-text">
                  Tanggal ini tersedia — belum ada kegiatan Ormawa terjadwal.
                </p>
              </div>
            ) : (
              <ul className="org-calendar-agenda__list">
                {selectedDayEvents.map((ev) => {
                  const statusMeta = getRoomLoanStatusMeta(ev.status);
                  return (
                    <li key={ev.id} className="org-calendar-agenda__item">
                      <div className="org-calendar-agenda__top">
                        <strong>{ev.event_name}</strong>
                        <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                      </div>
                      <div className="org-calendar-agenda__meta">
                        <span>{ev.organization_name}</span>
                        <span>
                          <Clock size={12} aria-hidden="true" />
                          {ev.start_time ?? '-'}–{ev.end_time ?? '-'}
                        </span>
                        {ev.room && (
                          <span>
                            <MapPin size={12} aria-hidden="true" />
                            {ev.room.short_code ?? ev.room.code}
                          </span>
                        )}
                        {ev.items.length > 0 && (
                          <span>
                            <Package size={12} aria-hidden="true" />
                            {ev.items.length} jenis barang
                          </span>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}
