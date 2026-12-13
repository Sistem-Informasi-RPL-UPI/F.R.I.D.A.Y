import { ChevronDown, Clock } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

const HOURS = Array.from({ length: 24 }, (_, index) =>
  String(index).padStart(2, '0'),
);
const MINUTES = Array.from({ length: 12 }, (_, index) =>
  String(index * 5).padStart(2, '0'),
);

function parseTimeParts(value: string): { hour: string; minute: string } {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) {
    return { hour: '08', minute: '00' };
  }

  return { hour: match[1], minute: match[2] };
}

export interface TimePickerProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  ariaLabel?: string;
  minHour?: number;
  maxHour?: number;
  hasError?: boolean;
  disabled?: boolean;
  className?: string;
}

/** App-styled custom time selector replacing native browser time inputs. */
export function TimePicker({
  id,
  value,
  onChange,
  ariaLabel,
  minHour = 0,
  maxHour = 23,
  hasError = false,
  disabled = false,
  className = '',
}: TimePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const { hour: selectedHour, minute: selectedMinute } = parseTimeParts(value);
  const hourOptions = HOURS.filter((hour) => {
    const num = Number(hour);
    return num >= minHour && num <= maxHour;
  });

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

  const triggerClasses = [
    'ds-input',
    'ds-time-picker__trigger',
    hasError ? 'ds-input--error' : '',
    isOpen ? 'ds-time-picker__trigger--open' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div ref={rootRef} className="ds-time-picker">
      <button
        id={id}
        type="button"
        className={triggerClasses}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((previous) => !previous)}
      >
        <Clock
          size={16}
          strokeWidth={1.9}
          className="ds-time-picker__icon"
          aria-hidden="true"
        />
        <span className="ds-time-picker__value">
          {selectedHour}:{selectedMinute}
        </span>
        <span className="ds-time-picker__suffix">WIB</span>
        <ChevronDown
          size={14}
          strokeWidth={2}
          className="ds-time-picker__chevron"
          aria-hidden="true"
        />
      </button>

      {isOpen ? (
        <div
          className="ds-time-picker__popover"
          role="dialog"
          aria-label="Pilih waktu"
        >
          <div className="ds-time-picker__columns">
            <div className="ds-time-picker__col">
              <span className="ds-time-picker__col-title">Jam</span>
              <div
                className="ds-time-picker__list"
                role="group"
                aria-label="Pilih jam"
              >
                {hourOptions.map((hour) => {
                  const isActive = hour === selectedHour;
                  return (
                    <button
                      key={hour}
                      type="button"
                      className={`ds-time-picker__option ${
                        isActive ? 'ds-time-picker__option--active' : ''
                      }`.trim()}
                      aria-pressed={isActive}
                      onClick={() => onChange(`${hour}:${selectedMinute}`)}
                    >
                      {hour}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="ds-time-picker__col">
              <span className="ds-time-picker__col-title">Menit</span>
              <div
                className="ds-time-picker__list"
                role="group"
                aria-label="Pilih menit"
              >
                {MINUTES.map((minute) => {
                  const isActive = minute === selectedMinute;
                  return (
                    <button
                      key={minute}
                      type="button"
                      className={`ds-time-picker__option ${
                        isActive ? 'ds-time-picker__option--active' : ''
                      }`.trim()}
                      aria-pressed={isActive}
                      onClick={() => onChange(`${selectedHour}:${minute}`)}
                    >
                      {minute}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
