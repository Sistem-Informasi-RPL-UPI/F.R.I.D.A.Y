import { zodResolver } from '@hookform/resolvers/zod';
import * as Dialog from '@radix-ui/react-dialog';
import clsx from 'clsx';
import { CalendarClock, GitMerge, Loader2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { ApiError } from '../../../shared/api/client';
import type { BookableRoom } from '../../../shared/campus-map';
import { Alert, Badge, Button, FormField, Input } from '../../../shared/ui';
import type { AuthUser } from '../../auth';
import type {
  AvailabilityTimeSlot,
  MergeCandidate,
  MyEffectiveScheduleItem,
  RoomScheduleBlock,
  SubmitScheduleChangePayload,
} from '../api/pjApi';
import {
  scheduleChangeFormSchema,
  type ScheduleChangeFormValues,
} from '../schemas/scheduleChangeSchema';
import {
  DAY_OPTIONS,
  deriveTimeRangeFromSlots,
  findBlockConflicts,
} from '../utils/scheduleSlotHelpers';

export interface ScheduleChangeFormModalProps {
  open: boolean;
  onClose: () => void;
  user: AuthUser;
  scheduleItem: MyEffectiveScheduleItem;
  room: BookableRoom;
  changeType: 'temporary' | 'permanent';
  targetDate: string;
  targetDayOfWeek: number;
  timeSlots: readonly AvailabilityTimeSlot[];
  blocks: readonly RoomScheduleBlock[];
  initialSlotId?: number | null;
  initialMergeBlock?: RoomScheduleBlock | null;
  onSubmitChange: (payload: SubmitScheduleChangePayload) => Promise<void>;
  onSubmitMerge: (payload: SubmitScheduleChangePayload) => Promise<void>;
}

function buildMergeCandidateFromBlock(
  block: RoomScheduleBlock,
  scheduleItem: MyEffectiveScheduleItem,
  roomCapacity: number,
): MergeCandidate {
  const guestCount = scheduleItem.student_class?.student_count ?? 0;
  return {
    host_schedule_entry_id: block.schedule_entry_id ?? 0,
    host_schedule_change_id: block.schedule_change_id,
    host_class_name: block.student_class?.name ?? null,
    course_code: block.course?.code ?? null,
    course_name: block.course?.name ?? null,
    lecturer_name: block.lecturer?.name ?? null,
    lecturer_nip: block.lecturer?.nip ?? null,
    combined_student_count: block.total_student_count + guestCount,
    room_capacity: roomCapacity,
    has_host_pj: true,
    host_pj_name: null,
  };
}

type ModalContentProps = Omit<ScheduleChangeFormModalProps, 'open'>;

function ScheduleChangeFormModalContent({
  onClose,
  user,
  scheduleItem,
  room,
  changeType,
  targetDate,
  targetDayOfWeek,
  timeSlots,
  blocks,
  initialSlotId = null,
  initialMergeBlock = null,
  onSubmitChange,
  onSubmitMerge,
}: ModalContentProps) {
  const selectableSlots = useMemo(
    () => timeSlots.filter((s) => !s.is_break),
    [timeSlots],
  );

  const defaultSelectedIds = useMemo(() => {
    if (initialMergeBlock) {
      return selectableSlots
        .filter(
          (slot) =>
            slot.start_time >= initialMergeBlock.start_time &&
            slot.end_time <= initialMergeBlock.end_time,
        )
        .map((slot) => slot.id);
    }
    if (initialSlotId) {
      return [initialSlotId];
    }
    const firstEmpty = selectableSlots.find(
      (slot) =>
        findBlockConflicts(slot.start_time, slot.end_time, blocks).length === 0,
    );
    return firstEmpty ? [firstEmpty.id] : [];
  }, [initialMergeBlock, initialSlotId, selectableSlots, blocks]);

  const defaultTimes = useMemo(() => {
    if (initialMergeBlock) {
      return {
        start: initialMergeBlock.start_time,
        end: initialMergeBlock.end_time,
      };
    }
    if (defaultSelectedIds.length > 0) {
      const derived = deriveTimeRangeFromSlots(
        defaultSelectedIds,
        selectableSlots,
      );
      if (derived.valid) {
        return { start: derived.startTime, end: derived.endTime };
      }
    }
    return { start: '07:00', end: '08:40' };
  }, [initialMergeBlock, defaultSelectedIds, selectableSlots]);

  const [selectedSlotIds, setSelectedSlotIds] =
    useState<number[]>(defaultSelectedIds);
  const [slotError, setSlotError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [mergeOffer, setMergeOffer] = useState<MergeCandidate | null>(() =>
    initialMergeBlock
      ? buildMergeCandidateFromBlock(
          initialMergeBlock,
          scheduleItem,
          room.capacity,
        )
      : null,
  );
  const [isSubmittingMerge, setIsSubmittingMerge] = useState(false);

  const {
    control,
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ScheduleChangeFormValues>({
    resolver: zodResolver(scheduleChangeFormSchema),
    defaultValues: {
      change_type: changeType,
      target_date: targetDate,
      target_day_of_week: targetDayOfWeek,
      time_input_mode:
        initialMergeBlock && defaultSelectedIds.length === 0
          ? 'manual'
          : 'slot',
      time_slot_ids: defaultSelectedIds,
      target_start_time: defaultTimes.start,
      target_end_time: defaultTimes.end,
      reason: '',
      notes: '',
    },
  });

  const timeInputMode = useWatch({ control, name: 'time_input_mode' });
  const startTimeValue = useWatch({ control, name: 'target_start_time' });
  const endTimeValue = useWatch({ control, name: 'target_end_time' });
  const reasonValue = useWatch({ control, name: 'reason' });
  const notesValue = useWatch({ control, name: 'notes' });

  const dayLabel =
    DAY_OPTIONS.find((d) => d.value === targetDayOfWeek)?.label ?? 'Senin';

  function handleModeSwitch(mode: 'slot' | 'manual') {
    setValue('time_input_mode', mode, { shouldValidate: true });
    setSlotError(null);
    setServerError(null);
    if (mode === 'slot' && selectedSlotIds.length > 0) {
      const derived = deriveTimeRangeFromSlots(
        selectedSlotIds,
        selectableSlots,
      );
      if (derived.valid) {
        setValue('target_start_time', derived.startTime, {
          shouldValidate: true,
        });
        setValue('target_end_time', derived.endTime, { shouldValidate: true });
      }
    }
  }

  function handleToggleSlot(slotId: number) {
    const nextIds = selectedSlotIds.includes(slotId)
      ? selectedSlotIds.filter((id) => id !== slotId)
      : [...selectedSlotIds, slotId];

    setSelectedSlotIds(nextIds);
    setValue('time_slot_ids', nextIds, { shouldValidate: true });
    setServerError(null);

    if (nextIds.length === 0) {
      setSlotError('Pilih minimal 1 blok waktu yang tersedia.');
      return;
    }

    const derived = deriveTimeRangeFromSlots(nextIds, selectableSlots);
    if (!derived.valid) {
      setSlotError(derived.error);
      return;
    }

    setSlotError(null);
    setValue('target_start_time', derived.startTime, { shouldValidate: true });
    setValue('target_end_time', derived.endTime, { shouldValidate: true });
  }

  function buildPayload(
    values: ScheduleChangeFormValues,
  ): SubmitScheduleChangePayload {
    return {
      schedule_entry_id: scheduleItem.schedule_entry_id,
      change_type: values.change_type,
      target_room_id: room.backendRoomId ?? 1,
      target_date:
        values.change_type === 'temporary'
          ? (values.target_date ?? targetDate)
          : null,
      target_day_of_week:
        values.change_type === 'permanent' ? targetDayOfWeek : null,
      time_input_mode: values.time_input_mode,
      time_slot_ids:
        values.time_input_mode === 'slot' ? selectedSlotIds : undefined,
      target_start_time: values.target_start_time,
      target_end_time: values.target_end_time,
      reason: values.reason.trim(),
      notes: values.notes?.trim() ? values.notes.trim() : null,
    };
  }

  async function onFormSubmit(values: ScheduleChangeFormValues) {
    setServerError(null);
    if (values.time_input_mode === 'slot') {
      const derived = deriveTimeRangeFromSlots(
        selectedSlotIds,
        selectableSlots,
      );
      if (!derived.valid) {
        setSlotError(derived.error);
        return;
      }
    }

    const payload = buildPayload(values);

    if (initialMergeBlock) {
      await handleMergeSubmit(payload);
      return;
    }

    try {
      await onSubmitChange(payload);
      toast.success('Pengajuan perubahan jadwal berhasil dikirim.');
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 409 && err.code === 'merge_available') {
          const candidate = err.details?.merge_candidate as
            MergeCandidate | undefined;
          if (candidate) {
            setMergeOffer(candidate);
          }
          setServerError(err.message);
          return;
        }
        setServerError(err.message);
        toast.error(err.message);
        return;
      }
      setServerError('Gagal mengirim pengajuan ke server.');
      toast.error('Gagal mengirim pengajuan ke server.');
    }
  }

  async function handleMergeSubmit(
    explicitPayload?: SubmitScheduleChangePayload,
  ) {
    if (!reasonValue || reasonValue.trim().length < 5) {
      setServerError(
        'Isi alasan perubahan minimal 5 karakter sebelum mengajukan gabung kelas.',
      );
      return;
    }

    const payload: SubmitScheduleChangePayload = explicitPayload ?? {
      schedule_entry_id: scheduleItem.schedule_entry_id,
      change_type: changeType,
      target_room_id: room.backendRoomId ?? 1,
      target_date: changeType === 'temporary' ? targetDate : null,
      target_day_of_week: changeType === 'permanent' ? targetDayOfWeek : null,
      time_input_mode: timeInputMode,
      time_slot_ids: timeInputMode === 'slot' ? selectedSlotIds : undefined,
      target_start_time: startTimeValue,
      target_end_time: endTimeValue,
      reason: reasonValue.trim(),
      notes: notesValue?.trim() ? notesValue.trim() : null,
    };

    setIsSubmittingMerge(true);
    setServerError(null);
    try {
      await onSubmitMerge(payload);
      toast.success('Pengajuan gabung kelas berhasil dikirim.');
      onClose();
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Gagal mengirim pengajuan gabung kelas.';
      setServerError(msg);
      toast.error(msg);
    } finally {
      setIsSubmittingMerge(false);
    }
  }

  return (
    <>
      <div className="pj-dialog-header">
        <div>
          <div
            style={{
              display: 'flex',
              gap: 'var(--space-2)',
              marginBottom: 'var(--space-2)',
              flexWrap: 'wrap',
            }}
          >
            <Badge tone="primary">
              {changeType === 'temporary'
                ? 'Pindah Sementara'
                : 'Pindah Permanen'}
            </Badge>
            <Badge tone="secondary">
              <span className="pj-mono">{room.shortCode ?? room.code}</span>
            </Badge>
          </div>
          <Dialog.Title asChild>
            <h4 style={{ margin: 0, fontSize: 'var(--text-h6-size)' }}>
              <CalendarClock
                size={18}
                style={{
                  display: 'inline',
                  verticalAlign: '-3px',
                  marginRight: '8px',
                }}
                aria-hidden="true"
              />
              {initialMergeBlock
                ? 'Ajukan Gabung Kelas'
                : 'Ajukan Perubahan Jadwal Ruangan'}
            </h4>
          </Dialog.Title>
          <Dialog.Description
            style={{
              margin: '4px 0 0',
              fontSize: '0.875rem',
              color: 'var(--color-ink-secondary)',
            }}
          >
            Data mata kuliah, dosen, kelas, dan identitas PJ terisi otomatis dan
            terkunci dari sistem.
          </Dialog.Description>
        </div>

        <button
          type="button"
          className="pj-dialog-close"
          aria-label="Tutup modal"
          onClick={onClose}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      {/* Data Terkunci / Otomatis */}
      <div className="pj-locked-box" aria-label="Data jadwal terkunci">
        <div className="pj-meta-item">
          <span className="pj-meta-item__label">PJ Mata Kuliah</span>
          <span className="pj-meta-item__value">{user.name}</span>
          <span
            className="pj-mono"
            style={{ fontSize: '0.8rem', color: 'var(--color-ink-secondary)' }}
          >
            {user.nim_nip ?? '-'} • {user.study_program?.code ?? '-'}
          </span>
        </div>

        <div className="pj-meta-item">
          <span className="pj-meta-item__label">Mata Kuliah &amp; Kelas</span>
          <span className="pj-meta-item__value">
            <span className="pj-mono">{scheduleItem.course?.code}</span> —{' '}
            {scheduleItem.course?.name}
          </span>
          <span
            style={{ fontSize: '0.8rem', color: 'var(--color-ink-secondary)' }}
          >
            Kelas {scheduleItem.student_class?.name} (
            {scheduleItem.student_class?.student_count ?? 0} mhs)
          </span>
        </div>

        <div className="pj-meta-item">
          <span className="pj-meta-item__label">Dosen &amp; NIP</span>
          <span className="pj-meta-item__value">
            {scheduleItem.lecturer?.name ?? '-'}
          </span>
          <span
            className="pj-mono"
            style={{ fontSize: '0.8rem', color: 'var(--color-ink-secondary)' }}
          >
            NIP: {scheduleItem.lecturer?.nip ?? '-'}
          </span>
        </div>

        <div className="pj-meta-item">
          <span className="pj-meta-item__label">Slot Asal &amp; Tujuan</span>
          <span
            style={{
              fontSize: '0.8125rem',
              color: 'var(--color-ink-primary)',
              fontWeight: 600,
            }}
          >
            Asal:{' '}
            {scheduleItem.effective_slot.room?.short_code ??
              scheduleItem.effective_slot.room?.code}
            , {scheduleItem.effective_slot.day_name}{' '}
            <span className="pj-mono">
              {scheduleItem.effective_slot.start_time}–
              {scheduleItem.effective_slot.end_time}
            </span>
          </span>
          <span
            style={{
              fontSize: '0.8125rem',
              color: 'var(--color-primary)',
              fontWeight: 600,
            }}
          >
            Tujuan: {room.shortCode ?? room.code} ({room.capacity} kursi) •{' '}
            {changeType === 'temporary' ? targetDate : `Setiap ${dayLabel}`}
          </span>
        </div>
      </div>

      {serverError && (
        <Alert
          tone={mergeOffer ? 'info' : 'danger'}
          style={{ marginBottom: 'var(--space-4)' }}
        >
          {serverError}
        </Alert>
      )}

      {mergeOffer && (
        <div
          data-testid="merge-offer-panel"
          style={{
            padding: 'var(--space-4)',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--color-prodi-pmm-border)',
            background: 'var(--color-prodi-pmm-soft)',
            marginBottom: 'var(--space-4)',
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-2)',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 'var(--space-2)',
            }}
          >
            <strong>
              <GitMerge
                size={16}
                style={{
                  display: 'inline',
                  verticalAlign: '-2px',
                  marginRight: '6px',
                }}
                aria-hidden="true"
              />
              Tersedia Opsi Gabung Kelas ({mergeOffer.course_code})
            </strong>
            <Badge tone="primary">
              {mergeOffer.combined_student_count}/{mergeOffer.room_capacity} mhs
            </Badge>
          </div>
          <p
            style={{
              margin: 0,
              fontSize: '0.875rem',
              color: 'var(--color-ink-secondary)',
            }}
          >
            Kelas penghuni: <strong>{mergeOffer.host_class_name ?? '-'}</strong>{' '}
            • Dosen: {mergeOffer.lecturer_name ?? '-'} (NIP{' '}
            {mergeOffer.lecturer_nip ?? '-'}).{' '}
            {mergeOffer.has_host_pj
              ? `Persetujuan akan diteruskan ke PJ kelas penghuni${mergeOffer.host_pj_name ? ` (${mergeOffer.host_pj_name})` : ''} lalu admin.`
              : 'Kelas penghuni belum memiliki PJ aktif sehingga pengajuan langsung ditinjau admin.'}
          </p>
          {!initialMergeBlock && (
            <div>
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={isSubmittingMerge}
                onClick={() => void handleMergeSubmit()}
              >
                {isSubmittingMerge && (
                  <Loader2 size={15} className="pj-spin" aria-hidden="true" />
                )}
                <span>Ajukan Gabung Kelas</span>
              </Button>
            </div>
          )}
        </div>
      )}

      <form
        onSubmit={handleSubmit(onFormSubmit)}
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--space-4)',
        }}
      >
        <div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 'var(--space-2)',
              flexWrap: 'wrap',
              gap: 'var(--space-2)',
            }}
          >
            <span className="ds-field__label">Mode Input Waktu</span>
            <div
              className="pj-type-toggle"
              role="group"
              aria-label="Pilih mode input waktu"
            >
              <button
                type="button"
                className={clsx(
                  'pj-type-toggle__btn',
                  timeInputMode === 'slot' && 'pj-type-toggle__btn--active',
                )}
                onClick={() => handleModeSwitch('slot')}
              >
                Pilih Blok Baku
              </button>
              <button
                type="button"
                className={clsx(
                  'pj-type-toggle__btn',
                  timeInputMode === 'manual' && 'pj-type-toggle__btn--active',
                )}
                onClick={() => handleModeSwitch('manual')}
              >
                Isi Jam Manual
              </button>
            </div>
          </div>

          {timeInputMode === 'slot' && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-2)',
              }}
            >
              <div className="pj-slot-picker-grid">
                {selectableSlots.map((slot) => {
                  const isOccupied =
                    !initialMergeBlock &&
                    findBlockConflicts(slot.start_time, slot.end_time, blocks)
                      .length > 0;
                  const isSelected = selectedSlotIds.includes(slot.id);
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      disabled={isOccupied}
                      aria-pressed={isSelected}
                      className={clsx(
                        'pj-slot-chip',
                        isSelected && 'pj-slot-chip--selected',
                        isOccupied && 'pj-slot-chip--disabled',
                      )}
                      onClick={() => handleToggleSlot(slot.id)}
                    >
                      {slot.start_time}–{slot.end_time}
                    </button>
                  );
                })}
              </div>
              {(slotError || errors.time_slot_ids?.message) && (
                <span className="ds-field__error" role="alert">
                  {slotError ?? errors.time_slot_ids?.message}
                </span>
              )}
              <span
                style={{
                  fontSize: '0.8125rem',
                  color: 'var(--color-ink-secondary)',
                }}
              >
                Rentang jam terpilih:{' '}
                <strong className="pj-mono">
                  {startTimeValue} – {endTimeValue}
                </strong>
              </span>
            </div>
          )}

          {timeInputMode === 'manual' && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: 'var(--space-3)',
              }}
            >
              <FormField
                id="pj-manual-start"
                label="Jam Mulai"
                error={errors.target_start_time?.message}
              >
                <Input
                  id="pj-manual-start"
                  type="time"
                  hasError={Boolean(errors.target_start_time)}
                  {...register('target_start_time')}
                />
              </FormField>

              <FormField
                id="pj-manual-end"
                label="Jam Selesai"
                error={errors.target_end_time?.message}
              >
                <Input
                  id="pj-manual-end"
                  type="time"
                  hasError={Boolean(errors.target_end_time)}
                  {...register('target_end_time')}
                />
              </FormField>
            </div>
          )}
        </div>

        <FormField
          id="pj-change-reason"
          label="Alasan Pengajuan Perubahan"
          error={errors.reason?.message}
        >
          <textarea
            id="pj-change-reason"
            className={clsx(
              'pj-textarea',
              errors.reason && 'pj-textarea--error',
            )}
            placeholder="Contoh: Penyesuaian jadwal UAS / ruangan laboratorium membutuhkan kapasitas lebih besar."
            {...register('reason')}
          />
        </FormField>

        <FormField
          id="pj-change-notes"
          label="Catatan Tambahan (Opsional)"
          error={errors.notes?.message}
        >
          <Input
            id="pj-change-notes"
            placeholder="Informasi tambahan untuk admin atau PJ kelas terkait"
            hasError={Boolean(errors.notes)}
            {...register('notes')}
          />
        </FormField>

        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: 'var(--space-2)',
            paddingTop: 'var(--space-2)',
          }}
        >
          <Button variant="outline" size="md" onClick={onClose}>
            Batal
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="md"
            disabled={isSubmitting || isSubmittingMerge}
          >
            {(isSubmitting || isSubmittingMerge) && (
              <Loader2 size={16} className="pj-spin" aria-hidden="true" />
            )}
            <span>
              {initialMergeBlock ? 'Ajukan Gabung Kelas' : 'Kirim Pengajuan'}
            </span>
          </Button>
        </div>
      </form>
    </>
  );
}

export function ScheduleChangeFormModal({
  open,
  onClose,
  ...rest
}: ScheduleChangeFormModalProps) {
  const modalKey = `${rest.room.id}-${rest.changeType}-${rest.targetDate}-${rest.targetDayOfWeek}-${rest.initialSlotId ?? 'manual'}-${rest.initialMergeBlock?.schedule_entry_id ?? 'none'}`;

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => (!next ? onClose() : undefined)}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="pj-dialog-overlay" />
        <Dialog.Content className="pj-dialog-content">
          {open && (
            <ScheduleChangeFormModalContent
              key={modalKey}
              onClose={onClose}
              {...rest}
            />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
