import clsx from 'clsx';
import { Calendar, Clock, Info, PlusCircle, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { Badge } from '../ui';
import {
  buildTimelineBarPosition,
  findBlockConflicts,
  getSlotVisualMeta,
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

const TIMELINE_HOURS = [
  '07:00',
  '08:00',
  '09:00',
  '10:00',
  '11:00',
  '12:00',
  '13:00',
  '14:00',
  '15:00',
  '16:00',
  '17:00',
];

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
}: SharedRoomScheduleTimelineProps) {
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
        {/* Daftar Slot Blok Baku */}
        <div className="pj-slot-list" aria-label="Daftar blok waktu ruangan">
          {availability.time_slots.length === 0 ? (
            <div className="pj-slot-row pj-slot--empty">
              <div className="pj-slot-row__main">
                <span className="pj-slot-row__title">
                  Belum ada konfigurasi blok waktu pada hari{' '}
                  {availability.day_name}
                </span>
                <span className="pj-slot-row__sub">
                  Anda tetap dapat mengajukan menggunakan mode input jam manual.
                </span>
              </div>
            </div>
          ) : (
            availability.time_slots.map((slot) => {
              if (slot.is_break) {
                return (
                  <div
                    key={slot.id}
                    className="pj-slot-row pj-slot--break"
                    data-testid={`slot-row-break-${slot.slot_order}`}
                  >
                    <div className="pj-slot-row__main">
                      <span className="pj-slot-row__time">
                        {slot.start_time} – {slot.end_time}
                      </span>
                      <span className="pj-slot-row__sub">Jam Istirahat</span>
                    </div>
                    <Badge tone="secondary">Istirahat</Badge>
                  </div>
                );
              }

              const overlapping = findBlockConflicts(
                slot.start_time,
                slot.end_time,
                availability.blocks,
              );

              if (overlapping.length === 0) {
                const emptyMeta = getSlotVisualMeta('empty');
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
                    <div className="pj-slot-row__main">
                      <span className="pj-slot-row__time">
                        {slot.start_time} – {slot.end_time}
                      </span>
                      <span className="pj-slot-row__title">Slot Tersedia</span>
                      <span className="pj-slot-row__sub">{emptySlotHint}</span>
                    </div>
                    <div className="pj-slot-row__right">
                      <Badge tone={emptyMeta.badgeTone}>
                        {emptyMeta.label}
                      </Badge>
                      <PlusCircle size={16} aria-hidden="true" />
                    </div>
                  </button>
                );
              }

              const primaryBlock = overlapping[0];
              const meta = getSlotVisualMeta(primaryBlock.slot_type);

              return (
                <div
                  key={slot.id}
                  data-testid={`slot-occupied-${slot.slot_order}`}
                  aria-disabled="true"
                  className={clsx('pj-slot-row', meta.cssModifier)}
                >
                  <div className="pj-slot-row__main">
                    <span className="pj-slot-row__time">
                      {slot.start_time} – {slot.end_time}
                      {overlapping.length > 1
                        ? ` (${overlapping.length} agenda)`
                        : ''}
                    </span>
                    <span className="pj-slot-row__title">
                      {getBlockPrimaryTitle(primaryBlock)}
                    </span>
                    <span className="pj-slot-row__sub">
                      {getBlockSecondaryMeta(primaryBlock)}
                    </span>
                    {primaryBlock.slot_type === 'temporary' && (
                      <span className="pj-slot-row__sub">
                        <Calendar
                          size={12}
                          style={{
                            display: 'inline',
                            verticalAlign: '-2px',
                            marginRight: '4px',
                          }}
                          aria-hidden="true"
                        />
                        {primaryBlock.target_date ?? availability.date} •{' '}
                        {primaryBlock.origin_label ?? 'Pindahan sementara'}
                      </span>
                    )}
                    {primaryBlock.slot_type === 'pending' &&
                      primaryBlock.origin_label && (
                        <span className="pj-slot-row__sub">
                          <Info
                            size={12}
                            style={{
                              display: 'inline',
                              verticalAlign: '-2px',
                              marginRight: '4px',
                            }}
                            aria-hidden="true"
                          />
                          {primaryBlock.origin_label}
                        </span>
                      )}
                    {isOrganizationBlock(primaryBlock) &&
                      primaryBlock.organization_booking?.status_label && (
                        <span className="pj-slot-row__sub">
                          <Info
                            size={12}
                            style={{
                              display: 'inline',
                              verticalAlign: '-2px',
                              marginRight: '4px',
                            }}
                            aria-hidden="true"
                          />
                          Status:{' '}
                          {primaryBlock.organization_booking.status_label}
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

        {/* Timeline Proporsional Jam Nyata (termasuk booking manual) */}
        <div className="pj-timeline-card">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 'var(--space-3)',
              gap: 'var(--space-2)',
            }}
          >
            <h5 style={{ margin: 0, fontSize: '1rem' }}>
              <Clock
                size={16}
                style={{
                  display: 'inline',
                  verticalAlign: '-2px',
                  marginRight: '6px',
                }}
                aria-hidden="true"
              />
              Timeline Jam Nyata ({availability.day_name})
            </h5>
            <Badge tone="secondary">{availability.blocks.length} Blok</Badge>
          </div>

          <div
            className="pj-timeline-track"
            aria-label="Timeline proporsional jadwal ruangan"
          >
            {TIMELINE_HOURS.map((hourLabel) => {
              const pos = buildTimelineBarPosition(hourLabel, hourLabel);
              return (
                <div
                  key={hourLabel}
                  className="pj-timeline-hour"
                  style={{ top: `${pos.topPercent}%` }}
                >
                  {hourLabel}
                </div>
              );
            })}

            {availability.blocks.map((block, index) => {
              const pos = buildTimelineBarPosition(
                block.start_time,
                block.end_time,
              );
              const meta = getSlotVisualMeta(block.slot_type);
              const barTitle = isOrganizationBlock(block)
                ? (block.organization_booking?.event_name ?? 'Kegiatan Ormawa')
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
                  <div className="pj-timeline-bar__title">
                    <span className="pj-mono">
                      {block.start_time}–{block.end_time}
                    </span>{' '}
                    • {meta.label}: {barTitle}
                  </div>
                  <div className="pj-timeline-bar__meta">
                    <Users
                      size={11}
                      style={{
                        display: 'inline',
                        verticalAlign: '-1px',
                        marginRight: '4px',
                      }}
                      aria-hidden="true"
                    />
                    {barSub}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
