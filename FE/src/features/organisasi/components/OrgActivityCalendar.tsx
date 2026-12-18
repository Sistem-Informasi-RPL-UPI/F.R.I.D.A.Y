import { EmptyState, ErrorState } from '@/shared/components';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import {
  Building2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  MapPin,
  X,
  Package,
} from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { formatIsoDateId, getTodayIsoDate } from '../../../shared/campus-map';
import {
  Badge,
  Button,
  Card,
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
} from '../../../shared/ui';
import {
  MAX_ORG_BOOKING_DATES,
  ORGANISASI_QUERY_KEYS,
  fetchOrgCalendar,
  type RoomLoanItem,
} from '../api/organisasiApi';
import { getRoomLoanStatusMeta } from '../utils/roomLoanHelpers';

export interface OrgActivityCalendarProps {
  selectedDates: readonly string[];
  onSelectDate: (date: string) => void;
  facilityField: ReactNode;
  continueAction: ReactNode;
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

function buildCalendarCells(monthKey: string): string[] {
  const [year, month] = monthKey.split('-').map(Number);
  const firstDay = new Date(year, month - 1, 1);
  const daysInMonth = new Date(year, month, 0).getDate();
  const leadingDays = (firstDay.getDay() + 6) % 7;
  const totalDays = Math.ceil((leadingDays + daysInMonth) / 7) * 7;

  return Array.from({ length: totalDays }, (_, index) => {
    const date = new Date(year, month - 1, index - leadingDays + 1);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  });
}

export function OrgActivityCalendar({
  selectedDates,
  onSelectDate,
  facilityField,
  continueAction,
}: OrgActivityCalendarProps) {
  const todayIso = getTodayIsoDate();
  const [agendaDate, setAgendaDate] = useState(selectedDates[0] ?? todayIso);
  const selectedMonth = getMonthKey(agendaDate);
  const [monthOffsetKey, setMonthOffsetKey] = useState(selectedMonth);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [pickerMonth, setPickerMonth] = useState(selectedMonth);
  const calendarQuery = useQuery({
    queryKey: ORGANISASI_QUERY_KEYS.calendar(monthOffsetKey),
    queryFn: () => fetchOrgCalendar(monthOffsetKey),
  });
  const selectedMonthQuery = useQuery({
    queryKey: ORGANISASI_QUERY_KEYS.calendar(selectedMonth),
    queryFn: () => fetchOrgCalendar(selectedMonth),
    enabled: selectedMonth !== monthOffsetKey,
  });
  const agendaQuery =
    selectedMonth === monthOffsetKey ? calendarQuery : selectedMonthQuery;

  const eventsByDate = useMemo(() => {
    const map = new Map<string, RoomLoanItem[]>();
    for (const event of calendarQuery.data ?? []) {
      for (const date of event.booking_dates ?? [event.booking_date]) {
        const list = map.get(date) ?? [];
        list.push(event);
        map.set(date, list);
      }
    }
    return map;
  }, [calendarQuery.data]);

  const selectedDayEvents =
    agendaQuery.data?.filter((event) =>
      (event.booking_dates ?? [event.booking_date]).includes(agendaDate),
    ) ?? [];

  function handleDateClick(date: string) {
    setAgendaDate(date);
    onSelectDate(date);
  }

  function renderCalendarGrid(
    monthKey: string,
    onPick: (date: string) => void,
    eventCounts?: Map<string, RoomLoanItem[]>,
  ) {
    return (
      <div className="org-calendar-grid-wrap">
        <div className="org-calendar-weekdays" aria-hidden="true">
          {WEEKDAY_LABELS.map((day) => (
            <div key={day} className="org-calendar-weekday">
              {day}
            </div>
          ))}
        </div>

        <div className="org-calendar-grid" role="grid">
          {buildCalendarCells(monthKey).map((isoDate) => {
            const dayNum = Number(isoDate.slice(-2));
            if (!isoDate.startsWith(monthKey)) {
              return (
                <span
                  key={isoDate}
                  className="org-calendar-cell org-calendar-cell--blank"
                  aria-hidden="true"
                >
                  {dayNum}
                </span>
              );
            }
            const eventCount = eventCounts?.get(isoDate)?.length ?? 0;
            const isSelected = selectedDates.includes(isoDate);
            const isToday = isoDate === todayIso;
            const isPast = isoDate < todayIso;

            return (
              <button
                key={isoDate}
                type="button"
                disabled={
                  isPast ||
                  (!isSelected && selectedDates.length >= MAX_ORG_BOOKING_DATES)
                }
                className={clsx(
                  'org-calendar-cell',
                  isSelected && 'org-calendar-cell--selected',
                  isToday && 'org-calendar-cell--today',
                  isPast && 'org-calendar-cell--past',
                  eventCount > 0 && 'org-calendar-cell--has-events',
                )}
                onClick={() => onPick(isoDate)}
                aria-label={`${formatIsoDateId(isoDate)}${isToday ? ', Hari ini' : ''}${eventCount > 0 ? `, ${eventCount} kegiatan` : ''}`}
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
                {eventCount > 0 && (
                  <span className="org-calendar-cell__count">
                    {eventCount}
                    <span className="org-calendar-cell__count-label">
                      {' '}
                      kegiatan
                    </span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="org-calendar-layout">
      <Card
        className="org-calendar-section"
        role="region"
        aria-labelledby="org-booking-calendar-title"
      >
        <div className="org-calendar-header">
          <div className="org-calendar-header__title-wrap">
            <Popover
              open={datePickerOpen}
              onOpenChange={(open) => {
                if (open) setPickerMonth(selectedMonth);
                setDatePickerOpen(open);
              }}
            >
              <PopoverTrigger
                aria-label="Pilih tanggal kegiatan"
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="org-calendar-header__icon"
                  />
                }
              >
                <CalendarDays size={18} aria-hidden="true" />
              </PopoverTrigger>
              <PopoverContent
                align="start"
                className="org-date-picker w-[min(23rem,calc(100vw-2rem))] rounded-[var(--radius-lg)]"
              >
                <div className="org-date-picker__header">
                  <PopoverTitle>Pilih tanggal kegiatan</PopoverTitle>
                  <PopoverClose
                    render={<Button type="button" variant="ghost" size="sm" />}
                  >
                    Tutup
                  </PopoverClose>
                </div>
                <div className="org-date-picker__month">
                  <span aria-live="polite">
                    {formatMonthLabel(pickerMonth)}
                  </span>
                  <div>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label="Bulan sebelumnya di pemilih tanggal"
                      disabled={pickerMonth <= getMonthKey(todayIso)}
                      onClick={() =>
                        setPickerMonth(shiftMonth(pickerMonth, -1))
                      }
                    >
                      <ChevronLeft size={14} aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label="Bulan berikutnya di pemilih tanggal"
                      onClick={() => setPickerMonth(shiftMonth(pickerMonth, 1))}
                    >
                      <ChevronRight size={14} aria-hidden="true" />
                    </Button>
                  </div>
                </div>
                {renderCalendarGrid(pickerMonth, (date) => {
                  handleDateClick(date);
                  setMonthOffsetKey(getMonthKey(date));
                })}
                <PopoverDescription className="org-date-picker__hint">
                  Tanggal sebelum {formatIsoDateId(todayIso)} tidak dapat
                  dipilih.
                </PopoverDescription>
              </PopoverContent>
            </Popover>
            <div>
              <h3
                id="org-booking-calendar-title"
                className="org-calendar-header__title"
                aria-live="polite"
              >
                <span className="sr-only">Kalender Kegiatan Ormawa — </span>
                {formatMonthLabel(monthOffsetKey)}
              </h3>
              <p className="org-calendar-header__sub">
                {calendarQuery.isPending
                  ? 'Memuat kegiatan…'
                  : calendarQuery.isError
                    ? 'Kalender gagal dimuat.'
                    : `${calendarQuery.data?.length ?? 0} kegiatan terjadwal`}
              </p>
            </div>
          </div>

          <div className="org-calendar-header__actions">
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label="Bulan sebelumnya"
              onClick={() => setMonthOffsetKey((prev) => shiftMonth(prev, -1))}
            >
              <ChevronLeft size={14} aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setMonthOffsetKey(getMonthKey(todayIso));
                setAgendaDate(todayIso);
              }}
            >
              Hari Ini
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label="Bulan berikutnya"
              onClick={() => setMonthOffsetKey((prev) => shiftMonth(prev, 1))}
            >
              <ChevronRight size={14} aria-hidden="true" />
            </Button>
          </div>
        </div>

        <div className="org-calendar-controls">
          <ul className="org-calendar-legend" aria-label="Legenda kalender">
            <li>Tanggal dipilih</li>
            <li>Ada kegiatan</li>
          </ul>
        </div>

        {calendarQuery.isError ? (
          <ErrorState
            title="Kalender gagal dimuat"
            onRetry={() => void calendarQuery.refetch()}
            isRetrying={calendarQuery.isFetching}
          />
        ) : (
          renderCalendarGrid(monthOffsetKey, handleDateClick, eventsByDate)
        )}
      </Card>

      <div className="org-calendar-sidebar">
        <Card className="org-calendar-facility">
          <div className="org-calendar-header__title-wrap">
            <span className="org-calendar-header__icon" aria-hidden="true">
              <Building2 size={18} />
            </span>
            <h3 className="org-calendar-header__title">Kebutuhan fasilitas</h3>
          </div>
          <div className="org-booking-dates">
            <strong>{selectedDates.length} tanggal dipilih</strong>
            <p className="org-muted-text">
              Klik tanggal untuk menambah atau menghapusnya. Maksimal{' '}
              {MAX_ORG_BOOKING_DATES} tanggal.
            </p>
            {selectedDates.length > 0 && (
              <ul className="org-booking-dates__list">
                {selectedDates.map((date) => (
                  <li key={date}>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-label={`Hapus tanggal ${formatIsoDateId(date)}`}
                      onClick={() => onSelectDate(date)}
                    >
                      {formatIsoDateId(date)}
                      <X size={12} aria-hidden="true" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {facilityField}
        </Card>

        <Card
          className="org-calendar-agenda"
          role="region"
          aria-label="Agenda kegiatan"
        >
          <div className="org-calendar-agenda__head">
            <div>
              <p className="org-calendar-agenda__caption">
                Agenda tanggal terpilih
              </p>
              <h3 className="org-calendar-header__title">
                {agendaDate ? formatIsoDateId(agendaDate) : 'Pilih tanggal'}
              </h3>
            </div>
            {selectedDayEvents.length > 0 && (
              <Badge tone="primary">{selectedDayEvents.length} kegiatan</Badge>
            )}
            {agendaQuery.isLoading && (
              <Loader2 size={14} className="pj-spin" aria-hidden="true" />
            )}
          </div>

          <div
            className="org-calendar-agenda__entries"
            role="region"
            aria-label="Daftar kegiatan pada tanggal terpilih"
            tabIndex={0}
          >
            {!agendaDate ? (
              <p className="org-muted-text">
                Pilih tanggal untuk melihat agenda.
              </p>
            ) : agendaQuery.isLoading ? (
              <p role="status">Memuat agenda…</p>
            ) : agendaQuery.isError ? (
              <ErrorState
                title="Agenda gagal dimuat"
                onRetry={() => void agendaQuery.refetch()}
                isRetrying={agendaQuery.isFetching}
              />
            ) : selectedDayEvents.length === 0 ? (
              <EmptyState
                title="Belum ada kegiatan pada tanggal ini"
                description="Pilih tanggal lain untuk melihat agenda Ormawa."
              />
            ) : (
              <ul className="org-calendar-agenda__list">
                {selectedDayEvents.map((ev) => {
                  const statusMeta = getRoomLoanStatusMeta(ev.status);
                  return (
                    <li key={ev.id} className="org-calendar-agenda__item">
                      <div className="org-calendar-agenda__top">
                        <strong>{ev.event_name}</strong>
                        <span className="org-muted-text">
                          {ev.organization_name}
                        </span>
                      </div>
                      <div className="org-calendar-agenda__meta">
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
                      <div>
                        <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <div className="org-step1-footer">{continueAction}</div>
        </Card>
      </div>
    </div>
  );
}
