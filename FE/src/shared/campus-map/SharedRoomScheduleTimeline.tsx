import clsx from 'clsx';
import {
  Calendar,
  Clock,
  Coffee,
  Info,
  Plus,
  Users,
} from 'lucide-react';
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

export function SharedRoomScheduleTimeline({
  availability,
  onSelectEmptySlot,
  renderOccupiedAction,
  legendTypes = DEFAULT_LEGEND_ORDER,
  emptySlotHint = 'Klik untuk pilih blok waktu ini',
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

  const slotBlockInfos = availability.time_slots.map((slot) => {
    if (slot.is_break) {
      return { overlapping: [] as RoomScheduleBlock[], key: null as string | null };
    }
    const overlapping = findBlockConflicts(
      slot.start_time,
      slot.end_time,
      availability.blocks,
    );
    const key =
      overlapping.length > 0 ? getBlockIdentityKey(overlapping[0]) : null;
    return { overlapping, key };
  });

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--space-4)',
      }}
    >
      {/* Legenda Penanda Slot */}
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

      <div className="pj-schedule-split">
        {/* Panel Kiri: Slot Baku atau Form Pengajuan */}
        {leftSlot ? (
          leftSlot
        ) : (
          <div className="pj-slot-list" aria-label="Daftar blok waktu ruangan">
            {availability.time_slots.length === 0 ? (
              <div className="pj-slot-row pj-slot--empty">
                <div className="pj-slot-row__main">
                  <span className="pj-slot-row__title">
                    Belum ada konfigurasi blok waktu pada hari{' '}
                    {availability.day_name}
                  </span>
                  <span className="pj-slot-row__sub">
                    Anda tetap dapat mengajukan menggunakan mode input jam
                    manual.
                  </span>
                </div>
              </div>
            ) : (
              availability.time_slots.map((slot, slotIdx) => {
                if (slot.is_break) {
                  if (allowBreakSelection) {
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        data-testid={`slot-row-break-${slot.slot_order}`}
                        className="pj-slot-row pj-slot--break pj-slot--empty-clickable"
                        onClick={() => onSelectEmptySlot(slot)}
                      >
                        <div className="pj-slot-row__rail">
                          <span className="pj-slot-row__time">
                            {slot.start_time}
                          </span>
                          <span className="pj-slot-row__time-end">
                            {slot.end_time}
                          </span>
                        </div>
                        <div className="pj-slot-row__main">
                          <span className="pj-slot-row__title">
                            <Coffee
                              size={14}
                              style={{
                                display: 'inline',
                                verticalAlign: '-2px',
                                marginRight: '6px',
                              }}
                              aria-hidden="true"
                            />
                            Jam Istirahat
                          </span>
                          <span className="pj-slot-row__sub">
                            Bisa digunakan dengan konfirmasi
                          </span>
                        </div>
                        <div className="pj-slot-row__right">
                          <Badge tone="accent">Istirahat</Badge>
                          <span className="pj-slot-cta" aria-hidden="true">
                            <Plus size={14} />
                          </span>
                        </div>
                      </button>
                    );
                  }

                  return (
                    <div
                      key={slot.id}
                      className="pj-slot-row pj-slot--break"
                      data-testid={`slot-row-break-${slot.slot_order}`}
                    >
                      <div className="pj-slot-row__rail">
                        <span className="pj-slot-row__time">
                          {slot.start_time}
                        </span>
                        <span className="pj-slot-row__time-end">
                          {slot.end_time}
                        </span>
                      </div>
                      <div className="pj-slot-row__main">
                        <span className="pj-slot-row__title">
                          <Coffee
                            size={14}
                            style={{
                              display: 'inline',
                              verticalAlign: '-2px',
                              marginRight: '6px',
                            }}
                            aria-hidden="true"
                          />
                          Jam Istirahat
                        </span>
                        <span className="pj-slot-row__sub">
                          Jeda perkuliahan reguler
                        </span>
                      </div>
                      <div className="pj-slot-row__right">
                        <Badge tone="secondary">Istirahat</Badge>
                      </div>
                    </div>
                  );
                }

                const { overlapping, key: currentKey } = slotBlockInfos[slotIdx];

                if (overlapping.length === 0) {
                  const emptyMeta = getSlotVisualMeta('empty');
                  const slotMinutes = Math.max(
                    0,
                    timeToMinutes(slot.end_time) -
                      timeToMinutes(slot.start_time),
                  );
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      data-testid={`slot-empty-${slot.slot_order}`}
                      className={clsx(
                        'pj-slot-row',
                        emptyMeta.cssModifier,
                        'pj-slot--empty-clickable',
                      )}
                      onClick={() => onSelectEmptySlot(slot)}
                    >
                      <div className="pj-slot-row__rail">
                        <span className="pj-slot-row__time">
                          {slot.start_time}
                        </span>
                        <span className="pj-slot-row__time-end">
                          {slot.end_time}
                        </span>
                      </div>
                      <div className="pj-slot-row__main">
                        <span className="pj-slot-row__title">
                          Slot Tersedia
                        </span>
                        <span className="pj-slot-row__sub">
                          {emptySlotHint}
                          {slotMinutes > 0 ? ` • ${slotMinutes} mnt` : ''}
                        </span>
                      </div>
                      <div className="pj-slot-row__right">
                        <Badge tone={emptyMeta.badgeTone}>
                          {emptyMeta.label}
                        </Badge>
                        <span className="pj-slot-cta" aria-hidden="true">
                          <Plus size={14} />
                        </span>
                      </div>
                    </button>
                  );
                }

                const primaryBlock = overlapping[0];
                const meta = getSlotVisualMeta(primaryBlock.slot_type);
                const prevKey =
                  slotIdx > 0 ? slotBlockInfos[slotIdx - 1].key : null;
                const nextKey =
                  slotIdx + 1 < slotBlockInfos.length
                    ? slotBlockInfos[slotIdx + 1].key
                    : null;
                const isSameAsPrev =
                  currentKey !== null && prevKey === currentKey;
                const isSameAsNext =
                  currentKey !== null && nextKey === currentKey;

                const groupClass =
                  !isSameAsPrev && isSameAsNext
                    ? 'pj-slot-row--group-start'
                    : isSameAsPrev && isSameAsNext
                      ? 'pj-slot-row--group-mid'
                      : isSameAsPrev && !isSameAsNext
                        ? 'pj-slot-row--group-end'
                        : undefined;

                if (isSameAsPrev) {
                  return (
                    <div
                      key={slot.id}
                      data-testid={`slot-occupied-${slot.slot_order}`}
                      aria-disabled="true"
                      className={clsx(
                        'pj-slot-row',
                        meta.cssModifier,
                        'pj-slot-row--continuation',
                        groupClass,
                      )}
                    >
                      <div className="pj-slot-row__rail pj-slot-row__rail--compact">
                        <span className="pj-slot-row__time">
                          {slot.start_time} – {slot.end_time}
                        </span>
                      </div>
                      <div className="pj-slot-row__main">
                        <span className="pj-slot-row__cont-label">
                          Lanjutan sesi •{' '}
                          {isOrganizationBlock(primaryBlock)
                            ? (primaryBlock.organization_booking?.event_name ??
                              'Kegiatan Organisasi')
                            : (primaryBlock.course?.code ?? '-')}
                        </span>
                      </div>
                      <div className="pj-slot-row__right">
                        <span className="pj-slot-row__cont-tag">
                          {meta.label}
                        </span>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={slot.id}
                    data-testid={`slot-occupied-${slot.slot_order}`}
                    aria-disabled="true"
                    className={clsx('pj-slot-row', meta.cssModifier, groupClass)}
                  >
                    <div className="pj-slot-row__rail">
                      <span className="pj-slot-row__time">
                        {slot.start_time}
                      </span>
                      <span className="pj-slot-row__time-end">
                        {slot.end_time}
                      </span>
                    </div>

                    <div className="pj-slot-row__main">
                      <div className="pj-slot-row__title-wrap">
                        <span className="pj-slot-row__title">
                          {getBlockPrimaryTitle(primaryBlock)}
                        </span>
                        {isSameAsNext && (
                          <span className="pj-slot-row__span-pill">
                            {primaryBlock.start_time}–{primaryBlock.end_time}
                          </span>
                        )}
                      </div>
                      <span className="pj-slot-row__sub">
                        {getBlockSecondaryMeta(primaryBlock)}
                        {overlapping.length > 1
                          ? ` • ${overlapping.length} agenda`
                          : ''}
                      </span>
                      {primaryBlock.slot_type === 'temporary' && (
                        <span className="pj-slot-row__meta-note">
                          <Calendar size={12} aria-hidden="true" />
                          <span>
                            {primaryBlock.target_date ?? availability.date} •{' '}
                            {primaryBlock.origin_label ?? 'Pindahan sementara'}
                          </span>
                        </span>
                      )}
                      {primaryBlock.slot_type === 'pending' &&
                        primaryBlock.origin_label && (
                          <span className="pj-slot-row__meta-note">
                            <Info size={12} aria-hidden="true" />
                            <span>{primaryBlock.origin_label}</span>
                          </span>
                        )}
                      {isOrganizationBlock(primaryBlock) &&
                        primaryBlock.organization_booking?.status_label && (
                          <span className="pj-slot-row__meta-note">
                            <Info size={12} aria-hidden="true" />
                            <span>
                              Status:{' '}
                              {primaryBlock.organization_booking.status_label}
                            </span>
                          </span>
                        )}
                    </div>

                    <div className="pj-slot-row__right">
                      <Badge tone={meta.badgeTone}>{meta.label}</Badge>
                      {renderOccupiedAction?.(primaryBlock)}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Timeline Proporsional Jam Nyata (termasuk booking manual) */}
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
                <h5 className="pj-timeline-head__title">
                  Timeline Jam Nyata ({availability.day_name})
                </h5>
                {availability.date && (
                  <span className="pj-timeline-head__sub pj-mono">
                    {availability.date} • {dayStart}–{dayEnd}
                  </span>
                )}
              </div>
            </div>
            <Badge tone="secondary">{availability.blocks.length} Blok</Badge>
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
            <div className={clsx(is24h && 'pj-timeline-scroll')}>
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
                          top: `${bPos.topPercent}%`,
                          height: `${bPos.heightPercent}%`,
                        }}
                        aria-hidden="true"
                      >
                        <Coffee size={11} />
                        <span>
                          Istirahat ({brk.start_time}–{brk.end_time})
                        </span>
                      </div>
                    );
                  })}

                {availability.blocks.length === 0 && (
                  <div className="pj-timeline-empty">
                    <span>
                      Belum ada jadwal terisi pada hari {availability.day_name}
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
                  const meta = getSlotVisualMeta(block.slot_type);
                  const barTitle = isOrganizationBlock(block)
                    ? (block.organization_booking?.event_name ??
                      'Kegiatan Ormawa')
                    : `${block.course?.code ?? '-'} (${formatAcademicBlockClasses(block)})`;
                  const barSub = isOrganizationBlock(block)
                    ? `${block.organization_booking?.organization_name ?? 'Organisasi'} • ${block.organization_booking?.status_label ?? meta.label}`
                    : `${block.lecturer?.name ?? '-'}${block.origin_label ? ` • ${block.origin_label}` : ''}`;

                  return (
                    <div
                      key={`${block.schedule_entry_id ?? 'org'}-${block.room_loan_id ?? block.schedule_change_id ?? index}`}
                      data-testid={`timeline-bar-${block.slot_type}-${index}`}
                      className={clsx('pj-timeline-bar', meta.cssModifier)}
                      style={{
                        top: `${pos.topPercent}%`,
                        height: `${pos.heightPercent}%`,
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
                      <div className="pj-timeline-bar__meta">
                        <Users size={11} aria-hidden="true" />
                        <span>{barSub}</span>
                      </div>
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
