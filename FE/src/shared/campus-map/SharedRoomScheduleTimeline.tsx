import clsx from 'clsx';
import { Calendar, CalendarDays, Clock, Coffee, Info } from 'lucide-react';
import type { ReactNode } from 'react';
import { Badge } from '../ui';
import {
  buildTimelineBarPosition,
  findBlockConflicts,
  getSlotVisualMeta,
  timeToMinutes,
  type AvailabilityTimeSlot,
  type RoomAvailabilityResponse,
  type RoomScheduleBlock,
  type SlotVisualType,
} from './roomAvailability';

export interface SharedRoomScheduleTimelineProps {
  availability: RoomAvailabilityResponse;
  onSelectEmptySlot: (slot: AvailabilityTimeSlot) => void;
  renderOccupiedAction?: (block: RoomScheduleBlock) => ReactNode;
  legendTypes?: readonly SlotVisualType[];
  emptySlotHint?: string;
  dayStart?: string;
  dayEnd?: string;
  leftSlot?: ReactNode;
  timelineHeaderExtra?: ReactNode;
  allowBreakSelection?: boolean;
  isLoading?: boolean;
  errorMessage?: string | null;
}

const DEFAULT_LEGEND_ORDER: readonly SlotVisualType[] = [
  'permanent',
  'temporary',
  'pending',
  'merged',
  'organization',
  'organization_pending',
  'empty',
];

function buildTimelineHours(dayStart: string, dayEnd: string): string[] {
  const startH = Math.floor(timeToMinutes(dayStart) / 60);
  const endH = Math.ceil(timeToMinutes(dayEnd) / 60);
  const hours: string[] = [];
  for (let h = startH; h <= endH; h++) {
    hours.push(`${String(h).padStart(2, '0')}:00`);
  }
  return hours;
}

function formatDateHeading(isoDate: string | null): string {
  if (!isoDate) return '';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

function getBlockIdentityKey(block: RoomScheduleBlock): string {
  if (block.room_loan_id != null) {
    return `loan-${block.room_loan_id}`;
  }
  if (block.schedule_change_id != null) {
    return `chg-${block.schedule_change_id}`;
  }
  return `entry-${block.schedule_entry_id ?? 'x'}-${block.start_time}-${block.end_time}`;
}

function isOrganizationBlock(block: RoomScheduleBlock): boolean {
  return (
    block.slot_type === 'organization' ||
    block.slot_type === 'organization_pending'
  );
}

function formatAcademicBlockClasses(block: RoomScheduleBlock): string {
  if (block.merged_classes.length > 1) {
    return block.merged_classes
      .map((item) => item.student_class?.name ?? '-')
      .join(' & ');
  }
  return block.student_class?.name ?? '-';
}

function getBlockPrimaryTitle(block: RoomScheduleBlock): string {
  if (isOrganizationBlock(block)) {
    return block.organization_booking?.event_name ?? 'Kegiatan Organisasi';
  }
  return `${block.course?.code ?? '-'} — ${block.course?.name ?? 'Terisi'}`;
}

function getBlockSecondaryMeta(block: RoomScheduleBlock): string {
  if (isOrganizationBlock(block)) {
    const org = block.organization_booking;
    const orgName = org?.organization_name ?? 'Organisasi';
    const picPart = org?.pic_name ? ` • PJ: ${org.pic_name}` : '';
    const countPart =
      block.total_student_count > 0
        ? ` (${block.total_student_count} peserta)`
        : '';
    return `${orgName}${picPart}${countPart}`;
  }

  const countPart =
    block.total_student_count > 0 ? ` (${block.total_student_count} mhs)` : '';
  return `Kelas ${formatAcademicBlockClasses(block)} • ${block.lecturer?.name ?? '-'}${countPart}`;
}

type TimelineSegment =
  | {
      kind: 'empty_group';
      id: string;
      startTime: string;
      endTime: string;
      slots: AvailabilityTimeSlot[];
    }
  | {
      kind: 'occupied_group';
      id: string;
      block: RoomScheduleBlock;
      extraBlockCount: number;
      slots: AvailabilityTimeSlot[];
    }
  | {
      kind: 'break';
      id: string;
      slot: AvailabilityTimeSlot;
    };

export function SharedRoomScheduleTimeline({
  availability,
  onSelectEmptySlot,
  renderOccupiedAction,
  legendTypes = DEFAULT_LEGEND_ORDER,
  dayStart = '07:00',
  dayEnd = '18:00',
  leftSlot,
  timelineHeaderExtra,
  allowBreakSelection = false,
  isLoading = false,
  errorMessage = null,
}: SharedRoomScheduleTimelineProps) {
  const timelineHours = buildTimelineHours(dayStart, dayEnd);
  const is24h = dayStart === '00:00' && dayEnd === '24:00';
  const breakSlots = availability.time_slots.filter((slot) => slot.is_break);

  const segments: TimelineSegment[] = [];
  let currentEmpty: AvailabilityTimeSlot[] = [];
  let currentOccupied: {
    key: string;
    block: RoomScheduleBlock;
    extraBlockCount: number;
    slots: AvailabilityTimeSlot[];
  } | null = null;

  function flushEmptyGroup() {
    if (currentEmpty.length === 0) return;
    segments.push({
      kind: 'empty_group',
      id: `empty-${currentEmpty[0].id}-${currentEmpty[currentEmpty.length - 1].id}`,
      startTime: currentEmpty[0].start_time,
      endTime: currentEmpty[currentEmpty.length - 1].end_time,
      slots: currentEmpty,
    });
    currentEmpty = [];
  }

  function flushOccupiedGroup() {
    if (!currentOccupied) return;
    segments.push({
      kind: 'occupied_group',
      id: `occ-${currentOccupied.key}-${currentOccupied.slots[0].id}`,
      block: currentOccupied.block,
      extraBlockCount: currentOccupied.extraBlockCount,
      slots: currentOccupied.slots,
    });
    currentOccupied = null;
  }

  for (const slot of availability.time_slots) {
    if (slot.is_break) {
      flushEmptyGroup();
      flushOccupiedGroup();
      segments.push({
        kind: 'break',
        id: `brk-${slot.id}`,
        slot,
      });
      continue;
    }

    const overlapping = findBlockConflicts(
      slot.start_time,
      slot.end_time,
      availability.blocks,
    );

    if (overlapping.length === 0) {
      flushOccupiedGroup();
      currentEmpty.push(slot);
      continue;
    }

    flushEmptyGroup();
    const primary = overlapping[0];
    const key = getBlockIdentityKey(primary);

    if (currentOccupied && currentOccupied.key === key) {
      currentOccupied.slots.push(slot);
      currentOccupied.extraBlockCount = Math.max(
        currentOccupied.extraBlockCount,
        overlapping.length - 1,
      );
    } else {
      flushOccupiedGroup();
      currentOccupied = {
        key,
        block: primary,
        extraBlockCount: Math.max(0, overlapping.length - 1),
        slots: [slot],
      };
    }
  }
  flushEmptyGroup();
  flushOccupiedGroup();

  const emptyBands = segments.filter(
    (s): s is Extract<TimelineSegment, { kind: 'empty_group' }> =>
      s.kind === 'empty_group',
  );

  const formattedDate = formatDateHeading(availability.date);

  return (
    <div className="pj-schedule-section">
      {/* Header Jadwal Ruangan & Legenda */}
      {leftSlot ? (
        <div
          className="pj-legend"
          role="list"
          aria-label="Legenda penanda slot ruangan"
        >
          {legendTypes.map((type) => {
            const meta = getSlotVisualMeta(type);
            return (
              <div key={type} className="pj-legend__item" role="listitem">
                <span
                  className={clsx(
                    'pj-legend__swatch',
                    `pj-legend__swatch--${type}`,
                  )}
                  aria-hidden="true"
                />
                <span>{meta.label}</span>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="pj-schedule-head">
          <div className="pj-schedule-head__left">
            <span className="pj-schedule-head__icon" aria-hidden="true">
              <CalendarDays size={16} />
            </span>
            <div className="pj-schedule-head__text">
              <h4 className="pj-schedule-head__title">Jadwal Ruangan</h4>
              <span className="pj-schedule-head__meta">
                {(availability.room?.short_code ?? availability.room?.code) && (
                  <>
                    <span className="pj-mono">
                      {availability.room?.short_code ?? availability.room?.code}
                    </span>{' '}
                    •{' '}
                  </>
                )}
                {availability.day_name}
                {formattedDate ? `, ${formattedDate}` : ''}
              </span>
            </div>
          </div>
          <div
            className="pj-legend pj-legend--inline"
            role="list"
            aria-label="Legenda penanda slot ruangan"
          >
            {legendTypes.map((type) => {
              const meta = getSlotVisualMeta(type);
              return (
                <div
                  key={type}
                  className="pj-legend__item pj-legend__item--chip"
                  role="listitem"
                >
                  <span
                    className={clsx(
                      'pj-legend__swatch',
                      `pj-legend__swatch--${type}`,
                    )}
                    aria-hidden="true"
                  />
                  <span>{meta.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="pj-schedule-split">
        {/* Panel Kiri: Slot Baku Terkelompok atau Form Organisasi */}
        {leftSlot ? (
          leftSlot
        ) : (
          <div className="pj-slot-list" aria-label="Daftar blok waktu ruangan">
            {availability.time_slots.length === 0 ? (
              <div className="pj-empty-group">
                <div className="pj-empty-group__head">
                  <span className="pj-empty-group__title">
                    Belum ada konfigurasi blok waktu pada hari{' '}
                    {availability.day_name}
                  </span>
                </div>
                <span className="pj-slot-row__sub">
                  Anda tetap dapat mengajukan menggunakan mode input jam manual.
                </span>
              </div>
            ) : (
              segments.map((seg) => {
                if (seg.kind === 'break') {
                  const slot = seg.slot;
                  return (
                    <div
                      key={seg.id}
                      data-testid={`slot-row-break-${slot.slot_order}`}
                      className="pj-break-card"
                    >
                      <span className="pj-break-card__time pj-mono">
                        {slot.start_time}–{slot.end_time}
                      </span>
                      <div className="pj-break-card__main">
                        <span className="pj-break-card__title">
                          Jam Istirahat
                        </span>
                        <span className="pj-break-card__sub">
                          {allowBreakSelection
                            ? 'Bisa digunakan dengan konfirmasi'
                            : 'Jeda perkuliahan reguler'}
                        </span>
                      </div>
                      {allowBreakSelection ? (
                        <button
                          type="button"
                          className="pj-break-card__btn"
                          aria-label={`Pilih jam istirahat ${slot.start_time}–${slot.end_time}`}
                          onClick={() => onSelectEmptySlot(slot)}
                        >
                          Pilih
                        </button>
                      ) : (
                        <Badge tone="secondary">Istirahat</Badge>
                      )}
                    </div>
                  );
                }

                if (seg.kind === 'empty_group') {
                  return (
                    <div key={seg.id} className="pj-empty-group">
                      <div className="pj-empty-group__head">
                        <span className="pj-empty-group__title">
                          Slot Tersedia
                        </span>
                        <span className="pj-empty-group__meta">
                          <span className="pj-mono">
                            {seg.startTime}–{seg.endTime}
                          </span>{' '}
                          • {seg.slots.length} slot kosong
                        </span>
                      </div>

                      <div className="pj-empty-group__grid">
                        {seg.slots.map((slot) => {
                          const slotMinutes = Math.max(
                            0,
                            timeToMinutes(slot.end_time) -
                              timeToMinutes(slot.start_time),
                          );
                          return (
                            <div
                              key={slot.id}
                              className="pj-empty-slot-card"
                            >
                              <div className="pj-empty-slot-card__info">
                                <span className="pj-empty-slot-card__time pj-mono">
                                  {slot.start_time}–{slot.end_time}
                                </span>
                                <span className="pj-empty-slot-card__dur">
                                  {slotMinutes} mnt
                                </span>
                              </div>
                              <button
                                type="button"
                                data-testid={`slot-empty-${slot.slot_order}`}
                                className="pj-empty-slot-card__btn"
                                aria-label={`Pilih slot ${slot.start_time}–${slot.end_time}`}
                                onClick={() => onSelectEmptySlot(slot)}
                              >
                                Pilih
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                }

                const { block, slots, extraBlockCount } = seg;
                const meta = getSlotVisualMeta(block.slot_type);
                const durationMinutes = Math.max(
                  0,
                  timeToMinutes(block.end_time) -
                    timeToMinutes(block.start_time),
                );
                const firstOrder = slots[0].slot_order;

                return (
                  <div
                    key={seg.id}
                    data-testid={`slot-occupied-${firstOrder}`}
                    aria-disabled="true"
                    className={clsx('pj-session-card', meta.cssModifier)}
                  >
                    <div className="pj-session-card__head">
                      <div className="pj-session-card__time-wrap">
                        <span className="pj-session-card__time pj-mono">
                          {block.start_time}–{block.end_time}
                        </span>
                        {durationMinutes > 0 && (
                          <span className="pj-session-card__dur">
                            • {durationMinutes} mnt
                          </span>
                        )}
                      </div>
                      <div className="pj-session-card__badges">
                        <Badge tone={meta.badgeTone}>{meta.label}</Badge>
                        {renderOccupiedAction?.(block)}
                      </div>
                    </div>

                    <div className="pj-session-card__body">
                      <div className="pj-session-card__title">
                        {getBlockPrimaryTitle(block)}
                      </div>
                      <div className="pj-session-card__sub">
                        {getBlockSecondaryMeta(block)}
                        {extraBlockCount > 0
                          ? ` • ${extraBlockCount + 1} agenda`
                          : ''}
                      </div>
                      {block.slot_type === 'temporary' && (
                        <div className="pj-session-card__origin">
                          <Calendar size={12} aria-hidden="true" />
                          <span>
                            {block.origin_label ??
                              `Pindahan sementara${block.target_date ? ` (${block.target_date})` : ''}`}
                          </span>
                        </div>
                      )}
                      {isOrganizationBlock(block) &&
                        block.organization_booking?.status_label && (
                          <div className="pj-slot-row__meta-note">
                            <Info size={12} aria-hidden="true" />
                            <span>
                              Status: {block.organization_booking.status_label}
                            </span>
                          </div>
                        )}
                    </div>

                    <div className="pj-session-card__footer">
                      <span className="pj-session-card__interval-label">
                        Interval sesi
                      </span>
                      <div className="pj-session-card__interval-chips">
                        {slots.map((s) => (
                          <span
                            key={s.id}
                            className="pj-session-card__interval-chip pj-mono"
                          >
                            {s.start_time}–{s.end_time}
                          </span>
                        ))}
                      </div>
                      {slots.length > 1 && !isOrganizationBlock(block) && (
                        <span className="pj-session-card__interval-note">
                          • {slots.length - 1} interval lanjutan sesi{' '}
                          {block.course?.code ?? ''}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Panel Kanan: Timeline Proporsional Jam Nyata */}
        <div className="pj-timeline-card">
          <div
            className="pj-timeline-head"
            style={{
              marginBottom: timelineHeaderExtra
                ? 'var(--space-2)'
                : 'var(--space-3)',
            }}
          >
            <div className="pj-timeline-head__title-group">
              <span className="pj-timeline-head__icon" aria-hidden="true">
                <Clock size={15} />
              </span>
              <div>
                <h5 className="pj-timeline-head__title">Timeline Jam Nyata</h5>
                <span className="pj-timeline-head__sub pj-mono">
                  {availability.day_name}
                  {formattedDate ? `, ${formattedDate}` : ''} • {dayStart}–
                  {dayEnd}
                </span>
              </div>
            </div>
            <Badge tone="secondary">{availability.blocks.length} blok</Badge>
          </div>

          {timelineHeaderExtra && (
            <div style={{ marginBottom: 'var(--space-3)' }}>
              {timelineHeaderExtra}
            </div>
          )}

          {isLoading ? (
            <div className="org-loading-box">
              <span>Memuat jadwal efektif ruangan...</span>
            </div>
          ) : errorMessage ? (
            <div
              role="alert"
              style={{
                padding: 'var(--space-3)',
                color: 'var(--color-danger)',
                fontSize: 'var(--text-body-sm-size)',
              }}
            >
              {errorMessage}
            </div>
          ) : (
            <div
              className={clsx(
                is24h ? 'pj-timeline-scroll' : 'pj-timeline-frame',
              )}
            >
              <div
                className={clsx(
                  'pj-timeline-track',
                  is24h && 'pj-timeline-track--24h',
                )}
                aria-label="Timeline proporsional jadwal ruangan"
              >
                {timelineHours.map((hourLabel, idx) => {
                  const isLast = idx === timelineHours.length - 1;
                  const pos = buildTimelineBarPosition(
                    hourLabel,
                    hourLabel,
                    dayStart,
                    dayEnd,
                  );
                  return (
                    <div
                      key={hourLabel}
                      className={clsx(
                        'pj-timeline-hour',
                        isLast && 'pj-timeline-hour--last',
                      )}
                      style={{ top: `${pos.topPercent}%` }}
                    >
                      <span className="pj-timeline-hour__label">
                        {hourLabel}
                      </span>
                    </div>
                  );
                })}

                {!is24h &&
                  emptyBands.map((band) => {
                    const fPos = buildTimelineBarPosition(
                      band.startTime,
                      band.endTime,
                      dayStart,
                      dayEnd,
                    );
                    return (
                      <div
                        key={`free-${band.id}`}
                        className="pj-timeline-free-band"
                        style={{
                          top: `calc(${fPos.topPercent}% + 2px)`,
                          height: `calc(${fPos.heightPercent}% - 4px)`,
                        }}
                        aria-hidden="true"
                      >
                        <span className="pj-timeline-free-band__dot" />
                        <span>{band.slots.length} slot tersedia</span>
                      </div>
                    );
                  })}

                {!is24h &&
                  breakSlots.map((brk) => {
                    const bPos = buildTimelineBarPosition(
                      brk.start_time,
                      brk.end_time,
                      dayStart,
                      dayEnd,
                    );
                    return (
                      <div
                        key={`brk-${brk.id}`}
                        className="pj-timeline-break-band"
                        style={{
                          top: `calc(${bPos.topPercent}% + 2px)`,
                          height: `calc(${bPos.heightPercent}% - 4px)`,
                        }}
                        aria-hidden="true"
                      >
                        <Coffee size={11} />
                        <span>
                          Istirahat •{' '}
                          <span className="pj-mono">
                            {brk.start_time}–{brk.end_time}
                          </span>
                        </span>
                      </div>
                    );
                  })}

                {availability.blocks.length === 0 &&
                  (is24h || emptyBands.length === 0) && (
                    <div className="pj-timeline-empty">
                      <span>
                        Belum ada jadwal terisi pada hari{' '}
                        {availability.day_name}
                      </span>
                    </div>
                  )}

                {availability.blocks.map((block, index) => {
                  const pos = buildTimelineBarPosition(
                    block.start_time,
                    block.end_time,
                    dayStart,
                    dayEnd,
                  );
                  const durationMinutes =
                    timeToMinutes(block.end_time) -
                    timeToMinutes(block.start_time);
                  const isCompact = !is24h && durationMinutes < 105;
                  const isTight = !is24h && durationMinutes < 75;
                  const meta = getSlotVisualMeta(block.slot_type);
                  const barTitle = isOrganizationBlock(block)
                    ? (block.organization_booking?.event_name ??
                      'Kegiatan Ormawa')
                    : `${block.course?.code ?? '-'} (${formatAcademicBlockClasses(block)})`;
                  const barSub = isOrganizationBlock(block)
                    ? `${block.organization_booking?.organization_name ?? 'Organisasi'} • ${block.organization_booking?.status_label ?? meta.label}`
                    : (block.lecturer?.name ?? '-');

                  return (
                    <div
                      key={`${block.schedule_entry_id ?? 'org'}-${block.room_loan_id ?? block.schedule_change_id ?? index}`}
                      data-testid={`timeline-bar-${block.slot_type}-${index}`}
                      className={clsx(
                        'pj-timeline-bar',
                        meta.cssModifier,
                        isCompact && 'pj-timeline-bar--compact',
                        isTight && 'pj-timeline-bar--tight',
                      )}
                      title={`${block.start_time}–${block.end_time} • ${barTitle} • ${barSub}`}
                      style={{
                        top: `calc(${pos.topPercent}% + 2px)`,
                        height: `calc(${pos.heightPercent}% - 4px)`,
                      }}
                    >
                      <div className="pj-timeline-bar__head">
                        <span className="pj-timeline-bar__time pj-mono">
                          {block.start_time}–{block.end_time}
                        </span>
                        <span className="pj-timeline-bar__tag">
                          {meta.label}
                        </span>
                      </div>
                      <div className="pj-timeline-bar__title">{barTitle}</div>
                      {!isTight && (
                        <div className="pj-timeline-bar__meta">
                          <span>{barSub}</span>
                        </div>
                      )}
                      {!isTight &&
                        !isOrganizationBlock(block) &&
                        block.origin_label && (
                          <div className="pj-timeline-bar__origin">
                            {block.origin_label}
                          </div>
                        )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
