import clsx from 'clsx';
import {
  Calendar,
  Clock,
  GitMerge,
  Info,
  PlusCircle,
  Users,
} from 'lucide-react';
import { Badge, Button } from '../../../shared/ui';
import type {
  AvailabilityTimeSlot,
  MyEffectiveScheduleItem,
  RoomAvailabilityResponse,
  RoomScheduleBlock,
} from '../api/pjApi';
import {
  buildTimelineBarPosition,
  detectClientMergeCandidate,
  findBlockConflicts,
  getSlotVisualMeta,
  type SlotVisualType,
} from '../utils/scheduleSlotHelpers';

export interface RoomScheduleTimelineProps {
  availability: RoomAvailabilityResponse;
  selectedSchedule: MyEffectiveScheduleItem | null;
  roomCapacity: number;
  onSelectEmptySlot: (slot: AvailabilityTimeSlot) => void;
  onRequestMergeFromBlock: (block: RoomScheduleBlock) => void;
}

const LEGEND_ORDER: readonly SlotVisualType[] = [
  'permanent',
  'temporary',
  'pending',
  'merged',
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

function formatBlockClasses(block: RoomScheduleBlock): string {
  if (block.merged_classes.length > 1) {
    return block.merged_classes
      .map((item) => item.student_class?.name ?? '-')
      .join(' & ');
  }
  return block.student_class?.name ?? '-';
}

export function RoomScheduleTimeline({
  availability,
  selectedSchedule,
  roomCapacity,
  onSelectEmptySlot,
  onRequestMergeFromBlock,
}: RoomScheduleTimelineProps) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--space-4)',
      }}
    >
      {/* Legenda 5 Penanda Slot */}
      <div
        className="pj-legend"
        role="list"
        aria-label="Legenda penanda slot ruangan"
      >
        {LEGEND_ORDER.map((type) => {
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
                  Anda tetap dapat mengajukan perubahan menggunakan mode input
                  jam manual.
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
                      <span className="pj-slot-row__sub">
                        Klik untuk pilih blok waktu ini
                      </span>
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
              const mergeOffer = detectClientMergeCandidate(
                selectedSchedule,
                roomCapacity,
                primaryBlock.start_time,
                primaryBlock.end_time,
                availability.blocks,
              );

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
                        ? ` (${overlapping.length} jadwal)`
                        : ''}
                    </span>
                    <span className="pj-slot-row__title">
                      {primaryBlock.course?.code ?? '-'} —{' '}
                      {primaryBlock.course?.name ?? 'Terisi'}
                    </span>
                    <span className="pj-slot-row__sub">
                      Kelas {formatBlockClasses(primaryBlock)} •{' '}
                      {primaryBlock.lecturer?.name ?? '-'}
                      {primaryBlock.total_student_count > 0
                        ? ` (${primaryBlock.total_student_count} mhs)`
                        : ''}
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
                  </div>

                  <div className="pj-slot-row__right">
                    <Badge tone={meta.badgeTone}>{meta.label}</Badge>
                    {mergeOffer && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          onRequestMergeFromBlock(mergeOffer.block)
                        }
                      >
                        <GitMerge size={14} aria-hidden="true" />
                        <span>Ajukan Gabung Kelas</span>
                      </Button>
                    )}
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
              return (
                <div
                  key={`${block.schedule_entry_id}-${block.schedule_change_id ?? index}`}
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
                    • {meta.label}: {block.course?.code ?? '-'} (
                    {formatBlockClasses(block)})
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
                    {block.lecturer?.name ?? '-'}
                    {block.origin_label ? ` • ${block.origin_label}` : ''}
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
