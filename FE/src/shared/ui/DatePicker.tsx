import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

const WEEKDAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const;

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
): { year: number; month: number } {
  const anchor =
    parseIsoDate(value) ??
    (minDate ? parseIsoDate(minDate) : null) ??
    new Date();
  return { year: anchor.getFullYear(), month: anchor.getMonth() };
}

export interface DatePickerProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  minDate?: string;
  placeholder?: string;
  hasError?: boolean;
  disabled?: boolean;
  className?: string;
}

/** App-styled custom calendar date picker replacing native browser date inputs. */
export function DatePicker({
  id,
  value,
  onChange,
  minDate,
  placeholder = 'Pilih tanggal',
  hasError = false,
  disabled = false,
  className = '',
}: DatePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState(() =>
    getInitialViewMonth(value, minDate),
  );
  const rootRef = useRef<HTMLDivElement>(null);
  const displayValue = formatDisplayDate(value);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    function handlePointerDown(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    }

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  function handleToggleOpen() {
    if (!isOpen) {
      setViewMonth(getInitialViewMonth(value, minDate));
    }
    setIsOpen((previous) => !previous);
  }

  function handlePrevMonth() {
    setViewMonth((previous) => {
      if (previous.month === 0) {
        return { year: previous.year - 1, month: 11 };
      }
      return { year: previous.year, month: previous.month - 1 };
    });
  }

  function handleNextMonth() {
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

  const triggerClasses = [
    'ds-input',
    'ds-date-picker__trigger',
    hasError ? 'ds-input--error' : '',
    isOpen ? 'ds-date-picker__trigger--open' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div ref={rootRef} className="ds-date-picker">
      <button
        id={id}
        type="button"
        className={triggerClasses}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={handleToggleOpen}
      >
        <Calendar
          size={16}
          strokeWidth={1.9}
          className="ds-date-picker__icon"
          aria-hidden="true"
        />
        <span
          className={
            displayValue
              ? 'ds-date-picker__value'
              : 'ds-date-picker__placeholder'
          }
        >
          {displayValue || placeholder}
        </span>
        <ChevronDown
          size={14}
          strokeWidth={2}
          className="ds-date-picker__chevron"
          aria-hidden="true"
        />
      </button>

      {isOpen ? (
        <div
          className="ds-date-picker__popover"
          role="dialog"
          aria-label="Pilih tanggal"
        >
          <div className="ds-date-picker__header">
            <button
              type="button"
              className="ds-date-picker__nav"
              aria-label="Bulan sebelumnya"
              onClick={handlePrevMonth}
            >
              <ChevronLeft size={16} strokeWidth={2} aria-hidden="true" />
            </button>
            <span className="ds-date-picker__month">
              {formatMonthTitle(viewMonth.year, viewMonth.month)}
            </span>
            <button
              type="button"
              className="ds-date-picker__nav"
              aria-label="Bulan berikutnya"
              onClick={handleNextMonth}
            >
              <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>

          <div className="ds-date-picker__weekdays" aria-hidden="true">
            {WEEKDAYS.map((dayName) => (
              <span key={dayName} className="ds-date-picker__weekday">
                {dayName}
              </span>
            ))}
          </div>

          <div className="ds-date-picker__grid">
            {calendarCells.map((dayNumber, index) => {
              if (dayNumber === null) {
                return (
                  <span
                    key={`empty-${index}`}
                    className="ds-date-picker__spacer"
                    aria-hidden="true"
                  />
                );
              }

              const iso = toIsoDate(viewMonth.year, viewMonth.month, dayNumber);
              const isBeforeMin = Boolean(minDate && iso < minDate);
              const isSelected = iso === value;

              return (
                <button
                  key={iso}
                  type="button"
                  className={`ds-date-picker__day ${
                    isSelected ? 'ds-date-picker__day--selected' : ''
                  }`.trim()}
                  disabled={isBeforeMin}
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
        </div>
      ) : null}
    </div>
  );
}
