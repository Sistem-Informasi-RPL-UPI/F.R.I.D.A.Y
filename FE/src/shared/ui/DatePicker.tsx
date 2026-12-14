import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/shared/lib/utils';
import { Button } from './Button';
import { Popover, PopoverContent, PopoverTrigger } from './Popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './Select';
import { Separator } from './Separator';

const WEEKDAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const;

const MONTHS = Array.from({ length: 12 }, (_, index) => ({
  index,
  label: new Intl.DateTimeFormat('id-ID', { month: 'long' }).format(
    new Date(2024, index, 1),
  ),
  shortLabel: new Intl.DateTimeFormat('id-ID', { month: 'short' }).format(
    new Date(2024, index, 1),
  ),
}));

function parseIsoDate(isoDate: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return null;
  }

  const parsed = new Date(`${isoDate}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function toIsoDate(year: number, monthIndex: number, day: number): string {
  const month = String(monthIndex + 1).padStart(2, '0');
  const dayStr = String(day).padStart(2, '0');
  return `${year}-${month}-${dayStr}`;
}

function formatDisplayDate(isoDate: string): string {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) {
    return '';
  }

  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

function formatMonthTitle(year: number, monthIndex: number): string {
  return new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(year, monthIndex, 1));
}

function getInitialViewMonth(
  value: string,
  minDate?: string,
  maxDate?: string,
): { year: number; month: number } {
  const today = new Date();
  const todayIso = toIsoDate(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );
  const anchor =
    parseIsoDate(value) ??
    (minDate ? parseIsoDate(minDate) : null) ??
    (maxDate && todayIso > maxDate ? parseIsoDate(maxDate) : null) ??
    today;

  return { year: anchor.getFullYear(), month: anchor.getMonth() };
}

export interface DatePickerProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  minDate?: string;
  maxDate?: string;
  captionLayout?: 'label' | 'dropdown';
  fromYear?: number;
  toYear?: number;
  clearable?: boolean;
  disabledDaysOfWeek?: number[];
  placeholder?: string;
  hasError?: boolean;
  disabled?: boolean;
  className?: string;
}

/** Shadcn/Base UI calendar date picker replacing native browser date inputs. */
export function DatePicker({
  id,
  value,
  onChange,
  minDate,
  maxDate,
  captionLayout = 'label',
  fromYear = 1950,
  toYear,
  clearable = false,
  disabledDaysOfWeek,
  placeholder = 'Pilih tanggal',
  hasError = false,
  disabled = false,
  className,
}: DatePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState(() =>
    getInitialViewMonth(value, minDate, maxDate),
  );
  const displayValue = formatDisplayDate(value);

  const today = new Date();
  const todayIso = toIsoDate(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );

  const resolvedToYear =
    toYear ?? (maxDate ? Number(maxDate.slice(0, 4)) : today.getFullYear() + 5);
  const years = Array.from(
    { length: Math.max(1, resolvedToYear - fromYear + 1) },
    (_, index) => resolvedToYear - index,
  );

  function handleOpenChange(nextOpen: boolean): void {
    if (nextOpen) {
      setViewMonth(getInitialViewMonth(value, minDate, maxDate));
    }
    setIsOpen(nextOpen);
  }

  function handlePrevMonth(): void {
    setViewMonth((previous) => {
      if (previous.month === 0) {
        return { year: previous.year - 1, month: 11 };
      }
      return { year: previous.year, month: previous.month - 1 };
    });
  }

  function handleNextMonth(): void {
    setViewMonth((previous) => {
      if (previous.month === 11) {
        return { year: previous.year + 1, month: 0 };
      }
      return { year: previous.year, month: previous.month + 1 };
    });
  }

  const firstWeekday = new Date(viewMonth.year, viewMonth.month, 1).getDay();
  const daysInMonth = new Date(
    viewMonth.year,
    viewMonth.month + 1,
    0,
  ).getDate();

  const calendarCells: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];

  return (
    <Popover open={isOpen} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        id={id}
        type="button"
        disabled={disabled}
        aria-invalid={hasError || undefined}
        className={cn(
          'ds-input ds-date-picker__trigger flex min-h-11 w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-input bg-surface px-3.5 py-2.5 text-left font-sans text-[length:var(--text-body-md-size)] text-ink-primary transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary-soft data-[popup-open]:border-primary data-[popup-open]:ring-3 data-[popup-open]:ring-primary-soft disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-ink-muted disabled:opacity-70',
          hasError &&
            'ds-input--error border-danger focus-visible:border-danger focus-visible:ring-danger-soft',
          className,
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          <Calendar
            size={16}
            strokeWidth={1.9}
            className="shrink-0 text-ink-muted"
            aria-hidden="true"
          />
          <span
            className={cn(
              'truncate',
              displayValue ? 'text-ink-primary' : 'text-ink-muted',
            )}
          >
            {displayValue || placeholder}
          </span>
        </span>
        <ChevronDown
          size={14}
          strokeWidth={2}
          className="shrink-0 text-ink-muted"
          aria-hidden="true"
        />
      </PopoverTrigger>

      <PopoverContent
        align="start"
        sideOffset={6}
        role="dialog"
        aria-label="Pilih tanggal"
        className="w-[19.5rem] rounded-[var(--radius-lg)] border-border p-3.5 shadow-[var(--shadow-lg)]"
      >
        <div className="mb-2.5 flex items-center justify-between gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="size-8 shrink-0 p-0"
            aria-label="Bulan sebelumnya"
            onClick={handlePrevMonth}
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </Button>

          {captionLayout === 'dropdown' ? (
            <div className="flex min-w-0 flex-1 items-center justify-center gap-1.5">
              <Select
                value={String(viewMonth.month)}
                onValueChange={(val) => {
                  if (val !== null) {
                    setViewMonth((prev) => ({
                      ...prev,
                      month: Number(val),
                    }));
                  }
                }}
              >
                <SelectTrigger
                  aria-label="Pilih bulan"
                  className="min-h-8 flex-1 px-2 py-1 text-[length:var(--text-body-sm-size)] font-semibold"
                >
                  <SelectValue>
                    {(val: string | null) =>
                      MONTHS[Number(val ?? viewMonth.month)]?.shortLabel ??
                      'Bulan'
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {MONTHS.map((month) => (
                    <SelectItem key={month.index} value={String(month.index)}>
                      {month.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={String(viewMonth.year)}
                onValueChange={(val) => {
                  if (val !== null) {
                    setViewMonth((prev) => ({
                      ...prev,
                      year: Number(val),
                    }));
                  }
                }}
              >
                <SelectTrigger
                  aria-label="Pilih tahun"
                  className="min-h-8 w-[5.25rem] shrink-0 px-2 py-1 text-[length:var(--text-body-sm-size)] font-semibold"
                >
                  <SelectValue>
                    {(val: string | null) => val ?? String(viewMonth.year)}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {years.map((year) => (
                    <SelectItem key={year} value={String(year)}>
                      {year}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : (
            <span className="font-heading text-[length:var(--text-body-sm-size)] font-bold capitalize text-ink-primary">
              {formatMonthTitle(viewMonth.year, viewMonth.month)}
            </span>
          )}

          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="size-8 shrink-0 p-0"
            aria-label="Bulan berikutnya"
            onClick={handleNextMonth}
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </Button>
        </div>

        <div
          className="mb-1.5 grid grid-cols-7 gap-1 border-b border-border/60 pb-1.5 text-center"
          aria-hidden="true"
        >
          {WEEKDAYS.map((dayName, idx) => (
            <span
              key={dayName}
              className={cn(
                'py-1 text-[length:var(--text-caption-size)] font-semibold',
                idx === 0 || idx === 6 ? 'text-warning' : 'text-ink-muted',
              )}
            >
              {dayName}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {calendarCells.map((dayNumber, index) => {
            if (dayNumber === null) {
              return (
                <span
                  key={`empty-${index}`}
                  className="size-9"
                  aria-hidden="true"
                />
              );
            }

            const iso = toIsoDate(viewMonth.year, viewMonth.month, dayNumber);
            const weekday = (firstWeekday + dayNumber - 1) % 7;
            const isWeekend = weekday === 0 || weekday === 6;
            const isDisabled =
              Boolean(minDate && iso < minDate) ||
              Boolean(maxDate && iso > maxDate) ||
              Boolean(disabledDaysOfWeek?.includes(weekday));
            const isSelected = iso === value;
            const isToday = iso === todayIso;

            return (
              <button
                key={iso}
                type="button"
                className={cn(
                  'inline-flex size-9 items-center justify-center rounded-[var(--radius-md)] text-[length:var(--text-body-sm-size)] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1 disabled:cursor-not-allowed disabled:opacity-35',
                  isSelected
                    ? 'bg-primary font-bold text-ink-inverse shadow-[var(--shadow-xs)] hover:bg-primary'
                    : isToday
                      ? 'bg-primary-tint font-bold text-primary ring-1 ring-primary/45 hover:bg-primary-soft'
                      : isWeekend
                        ? 'text-ink-secondary hover:bg-primary-tint hover:text-primary'
                        : 'text-ink-primary hover:bg-primary-tint hover:text-primary',
                )}
                disabled={isDisabled}
                aria-label={formatDisplayDate(iso)}
                aria-pressed={isSelected}
                onClick={() => {
                  onChange(iso);
                  setIsOpen(false);
                }}
              >
                {dayNumber}
              </button>
            );
          })}
        </div>

        {(() => {
          const isTodayAllowed =
            !(minDate && todayIso < minDate) &&
            !(maxDate && todayIso > maxDate) &&
            !disabledDaysOfWeek?.includes(today.getDay());
          const showClear = clearable && Boolean(value);
          if (!isTodayAllowed && !showClear) return null;

          return (
            <>
              <Separator className="my-2.5" />
              <div className="flex items-center justify-between gap-2">
                {isTodayAllowed ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="flex-1 text-primary hover:bg-primary-tint"
                    onClick={() => {
                      onChange(todayIso);
                      setViewMonth({
                        year: today.getFullYear(),
                        month: today.getMonth(),
                      });
                      setIsOpen(false);
                    }}
                  >
                    Hari Ini
                  </Button>
                ) : null}
                {showClear ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="flex-1"
                    onClick={() => {
                      onChange('');
                      setIsOpen(false);
                    }}
                  >
                    Hapus tanggal
                  </Button>
                ) : null}
              </div>
            </>
          );
        })()}
      </PopoverContent>
    </Popover>
  );
}
