import { zodResolver } from '@hookform/resolvers/zod';
import * as Dialog from '@radix-ui/react-dialog';
import clsx from 'clsx';
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  Loader2,
  Plus,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { ApiError } from '../../../shared/api/client';
import {
  deriveTimeRangeFromSlots,
  findBlockConflicts,
  formatIsoDateId,
  getBreakTimeOverlap,
  getDayNameFromDate,
  type AvailabilityTimeSlot,
  type BookableRoom,
  type RoomScheduleBlock,
} from '../../../shared/campus-map';
import {
  Alert,
  Badge,
  Button,
  Card,
  FormField,
  Input,
} from '../../../shared/ui';
import type { AuthUser } from '../../auth';
import type { SubmitOrgRoomLoanPayload } from '../api/organisasiApi';
import {
  createOrganizationBookingSchema,
  type OrganizationBookingFormValues,
} from '../schemas/organisasiRoomLoanSchema';
import { formatFileSize, validateUploadFile } from '../utils/roomLoanHelpers';

export interface OrganizationBookingPanelProps {
  user: AuthUser;
  selectedRooms: BookableRoom[];
  allBookableRooms: BookableRoom[];
  onAddRoom: (room: BookableRoom) => void;
  onRemoveRoom: (roomId: string) => void;
  bookingDate: string;
  timeSlots: readonly AvailabilityTimeSlot[];
  blocks: readonly RoomScheduleBlock[];
  selectedSlotId?: number | null;
  onClearSelectedSlot?: () => void;
  onSubmitBooking: (payload: SubmitOrgRoomLoanPayload) => Promise<void>;
}

function resolveNumericRoomId(room: BookableRoom): number {
  if (room.backendRoomId) return room.backendRoomId;
  const match = room.id.match(/(\d+)$/);
  const parsed = match ? Number(match[1]) : 1;
  return parsed > 0 ? parsed : 1;
}

export function OrganizationBookingPanel({
  user,
  selectedRooms,
  allBookableRooms,
  onAddRoom,
  onRemoveRoom,
  bookingDate,
  timeSlots,
  blocks,
  selectedSlotId,
  onClearSelectedSlot,
  onSubmitBooking,
}: OrganizationBookingPanelProps) {
  const minCapacity = useMemo(() => {
    if (selectedRooms.length === 0) return 1;
    return Math.min(...selectedRooms.map((r) => r.capacity));
  }, [selectedRooms]);

  const schema = useMemo(
    () => createOrganizationBookingSchema(minCapacity),
    [minCapacity],
  );

  const initialMode: 'slot' | 'manual' =
    timeSlots.length > 0 ? 'slot' : 'manual';

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    control,
    formState: { errors, isSubmitting },
  } = useForm<OrganizationBookingFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      event_name: '',
      organization_name: user.name,
      pic_name: '',
      pic_phone: user.phone ?? '',
      event_description: '',
      booking_date: bookingDate,
      time_input_mode: initialMode,
      time_slot_ids: selectedSlotId ? [selectedSlotId] : [],
      start_time: '09:00',
      end_time: '11:00',
      attendee_count: Math.min(30, minCapacity),
      notes: '',
    },
  });

  const watchedMode = useWatch({ control, name: 'time_input_mode' });
  const watchedSlotIds = useWatch({ control, name: 'time_slot_ids' });
  const watchedStart = useWatch({ control, name: 'start_time' });
  const watchedEnd = useWatch({ control, name: 'end_time' });

  const [spmFile, setSpmFile] = useState<File | null>(null);
  const [spmFileError, setSpmFileError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [roomPickerValue, setRoomPickerValue] = useState('');
  const [pendingBreakSubmit, setPendingBreakSubmit] =
    useState<OrganizationBookingFormValues | null>(null);

  useEffect(() => {
    setValue('booking_date', bookingDate, { shouldValidate: false });
  }, [bookingDate, setValue]);

  useEffect(() => {
    if (timeSlots.length === 0 && watchedMode === 'slot') {
      setValue('time_input_mode', 'manual', { shouldValidate: false });
    }
  }, [timeSlots.length, watchedMode, setValue]);

  useEffect(() => {
    if (!selectedSlotId) return;
    const matched = timeSlots.find((s) => s.id === selectedSlotId);
    if (!matched) return;
    setValue('time_input_mode', 'slot', { shouldValidate: false });
    setValue('time_slot_ids', [selectedSlotId], { shouldValidate: true });
    setValue('start_time', matched.start_time.slice(0, 5), {
      shouldValidate: false,
    });
    setValue('end_time', matched.end_time.slice(0, 5), {
      shouldValidate: false,
    });
    onClearSelectedSlot?.();
  }, [selectedSlotId, timeSlots, setValue, onClearSelectedSlot]);

  const availableAdditionalRooms = useMemo(() => {
    const selectedIdSet = new Set(selectedRooms.map((r) => r.id));
    return allBookableRooms.filter(
      (room) => !room.learningOnly && !selectedIdSet.has(room.id),
    );
  }, [allBookableRooms, selectedRooms]);

  const occupiedSlotIds = useMemo(() => {
    const taken = new Set<number>();
    for (const slot of timeSlots) {
      if (slot.is_break) continue;
      if (
        findBlockConflicts(slot.start_time, slot.end_time, blocks).length > 0
      ) {
        taken.add(slot.id);
      }
    }
    return taken;
  }, [timeSlots, blocks]);

  const effectiveTimeRange = useMemo(() => {
    if (watchedMode === 'slot') {
      const derived = deriveTimeRangeFromSlots(watchedSlotIds ?? [], timeSlots, {
        allowBreak: true,
      });
      return derived.valid
        ? { start: derived.startTime, end: derived.endTime, error: null }
        : { start: '', end: '', error: derived.error };
    }
    return { start: watchedStart, end: watchedEnd, error: null };
  }, [watchedMode, watchedSlotIds, watchedStart, watchedEnd, timeSlots]);

  const clientConflicts = useMemo(() => {
    if (!effectiveTimeRange.start || !effectiveTimeRange.end) {
      return [];
    }
    if (effectiveTimeRange.end <= effectiveTimeRange.start) {
      return [];
    }
    return findBlockConflicts(
      effectiveTimeRange.start,
      effectiveTimeRange.end,
      blocks,
    );
  }, [effectiveTimeRange, blocks]);

  const breakOverlap = useMemo(
    () =>
      getBreakTimeOverlap(
        effectiveTimeRange.start,
        effectiveTimeRange.end,
        timeSlots,
      ),
    [effectiveTimeRange, timeSlots],
  );

  function toggleSlotId(slotId: number) {
    const current = watchedSlotIds ?? [];
    const next = current.includes(slotId)
      ? current.filter((id) => id !== slotId)
      : [...current, slotId];
    setValue('time_slot_ids', next, { shouldValidate: true });
    setServerError(null);
  }

  function handleSpmFileChange(file: File | null) {
    setSpmFile(file);
    setSpmFileError(validateUploadFile(file, true));
    setServerError(null);
  }

  async function executeSubmit(values: OrganizationBookingFormValues) {
    if (!spmFile) {
      setSpmFileError('File SPM wajib diunggah.');
      return;
    }

    const derived =
      values.time_input_mode === 'slot'
        ? deriveTimeRangeFromSlots(values.time_slot_ids, timeSlots, {
            allowBreak: true,
          })
        : null;

    if (values.time_input_mode === 'slot' && derived && !derived.valid) {
      setServerError(derived.error);
      return;
    }

    const resolvedStart =
      values.time_input_mode === 'slot' && derived?.valid
        ? derived.startTime
        : values.start_time;
    const resolvedEnd =
      values.time_input_mode === 'slot' && derived?.valid
        ? derived.endTime
        : values.end_time;

    const roomIds = selectedRooms.map(resolveNumericRoomId);
    const roomSummaries = selectedRooms.map((r) => ({
      id: resolveNumericRoomId(r),
      code: r.code,
      short_code: r.shortCode ?? null,
      name: r.name,
      floor: r.floor,
      capacity: r.capacity,
      room_type: r.category,
      building_name: `Gedung ${r.buildingId}`,
    }));

    try {
      await onSubmitBooking({
        room_id: roomIds[0],
        room_ids: roomIds,
        event_name: values.event_name,
        organization_name: values.organization_name || user.name,
        pic_name: values.pic_name,
        pic_phone: values.pic_phone,
        event_description: values.event_description || undefined,
        booking_date: values.booking_date,
        time_input_mode: values.time_input_mode,
        time_slot_ids:
          values.time_input_mode === 'slot' ? values.time_slot_ids : undefined,
        start_time: resolvedStart,
        end_time: resolvedEnd,
        attendee_count: values.attendee_count,
        notes: values.notes || undefined,
        spm_file: spmFile,
        room_summary: roomSummaries[0],
        room_summaries: roomSummaries,
      });
      reset({
        event_name: '',
        organization_name: user.name,
        pic_name: '',
        pic_phone: user.phone ?? '',
        event_description: '',
        booking_date: bookingDate,
        time_input_mode: timeSlots.length > 0 ? 'slot' : 'manual',
        time_slot_ids: [],
        start_time: '09:00',
        end_time: '11:00',
        attendee_count: Math.min(30, minCapacity),
        notes: '',
      });
      setSpmFile(null);
      setSpmFileError(null);
      setServerError(null);
    } catch (err) {
      if (err instanceof ApiError) {
        const fieldErrors = err.errors ? Object.values(err.errors).flat() : [];
        const rawSpmErr = err.errors?.spm_file?.[0];
        if (rawSpmErr) {
          const spmHint = /failed to upload/i.test(rawSpmErr)
            ? `${rawSpmErr} (Ukuran file melebihi batas upload PHP server — coba perkecil file atau restart server backend dengan limit upload >= 16 MB).`
            : rawSpmErr;
          setSpmFileError(spmHint);
        }
        const detailText =
          fieldErrors.length > 0
            ? `${err.message} (${fieldErrors.join(' ')})`
            : err.message;
        setServerError(detailText);
        toast.error(detailText);
      } else {
        setServerError('Terjadi kesalahan saat mengirim pengajuan peminjaman.');
        toast.error('Gagal mengirim pengajuan.');
      }
    }
  }

  async function onFormSubmit(values: OrganizationBookingFormValues) {
    setServerError(null);

    const fileErr = validateUploadFile(spmFile, true);
    if (fileErr || !spmFile) {
      setSpmFileError(fileErr ?? 'File SPM wajib diunggah.');
      return;
    }

    if (values.time_input_mode === 'slot') {
      const derived = deriveTimeRangeFromSlots(
        values.time_slot_ids,
        timeSlots,
        { allowBreak: true },
      );
      if (!derived.valid) {
        setServerError(derived.error);
        return;
      }
    }

    if (clientConflicts.length > 0) {
      setServerError(
        'Slot waktu yang dipilih bertabrakan dengan jadwal yang sudah terisi. Silakan pilih slot kosong lain.',
      );
      return;
    }

    if (breakOverlap.overlaps) {
      setPendingBreakSubmit(values);
      return;
    }

    await executeSubmit(values);
  }

  return (
    <Card className="org-booking-panel">
      <div className="org-booking-panel__header">
        <div>
          <h4 className="org-booking-panel__title">
            <CalendarClock
              size={18}
              style={{
                display: 'inline',
                verticalAlign: '-3px',
                marginRight: '8px',
                color: 'var(--color-primary)',
              }}
              aria-hidden="true"
            />
            Ajukan Peminjaman Ruangan Organisasi
          </h4>
          <p className="org-booking-panel__desc">
            Isi form di bawah sambil memantau Timeline Jam Nyata (24 jam). Anda
            juga dapat menambah beberapa ruangan sekaligus dalam satu pengajuan.
          </p>
        </div>
        <Badge tone="secondary">
          {getDayNameFromDate(bookingDate)}, {formatIsoDateId(bookingDate)}
        </Badge>
      </div>

      {/* Multi-Room Selector */}
      <div className="org-multiroom-box">
        <div className="org-multiroom-box__head">
          <span className="org-multiroom-box__label">
            <Building2 size={14} aria-hidden="true" />
            <span>Ruangan Dipilih ({selectedRooms.length})</span>
          </span>
          <span className="org-multiroom-box__cap">
            Kapasitas acuan: maks. {minCapacity} orang
          </span>
        </div>

        <div className="org-multiroom-chips">
          {selectedRooms.map((r) => (
            <div
              key={r.id}
              data-testid={`selected-room-chip-${r.code}`}
              className="org-multiroom-chip"
            >
              <span>
                <strong className="org-mono">{r.shortCode ?? r.code}</strong> •{' '}
                {r.name} (Kap. {r.capacity})
              </span>
              {selectedRooms.length > 1 && (
                <button
                  type="button"
                  className="org-multiroom-chip__remove"
                  aria-label={`Hapus ruangan ${r.name}`}
                  onClick={() => onRemoveRoom(r.id)}
                >
                  <X size={13} aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
        </div>

        {availableAdditionalRooms.length > 0 && (
          <div className="org-multiroom-add">
            <label
              htmlFor="org-add-room-select"
              className="org-multiroom-add__label"
            >
              <Plus size={14} aria-hidden="true" />
              <span>Tambah Ruangan Lain (Multi-Ruangan):</span>
            </label>
            <select
              id="org-add-room-select"
              aria-label="Tambah ruangan lain untuk pengajuan"
              className="pj-select"
              value={roomPickerValue}
              onChange={(e) => {
                const chosenId = e.target.value;
                if (!chosenId) return;
                const found = availableAdditionalRooms.find(
                  (r) => r.id === chosenId,
                );
                if (found) {
                  onAddRoom(found);
                }
                setRoomPickerValue('');
              }}
            >
              <option value="">
                + Pilih ruangan tambahan untuk dipinjam bersamaan...
              </option>
              {availableAdditionalRooms.map((r) => (
                <option key={r.id} value={r.id}>
                  Gedung {r.buildingId} Lt.{r.floor} — {r.shortCode ?? r.code} •{' '}
                  {r.name} (Kap. {r.capacity})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {serverError && (
        <Alert tone="danger" style={{ marginBottom: 'var(--space-3)' }}>
          {serverError}
        </Alert>
      )}

      {clientConflicts.length > 0 && (
        <Alert tone="warning" style={{ marginBottom: 'var(--space-3)' }}>
          Rentang jam yang dipilih bertabrakan dengan jadwal{' '}
          <strong>
            {clientConflicts[0].organization_booking?.event_name ??
              clientConflicts[0].course?.name ??
              'terdaftar'}
          </strong>{' '}
          ({clientConflicts[0].start_time}–{clientConflicts[0].end_time}).
        </Alert>
      )}

      {breakOverlap.overlaps && (
        <Alert tone="warning" style={{ marginBottom: 'var(--space-3)' }}>
          Waktu yang dipilih melewati jam istirahat (
          <strong className="org-mono">{breakOverlap.breakLabel}</strong>). Anda
          tetap dapat melanjutkan setelah konfirmasi.
        </Alert>
      )}

      <form
        onSubmit={handleSubmit(onFormSubmit)}
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--space-4)',
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
            gap: 'var(--space-3)',
          }}
        >
          <FormField
            id="org-event-name"
            label="Nama Kegiatan"
            error={errors.event_name?.message}
          >
            <Input
              id="org-event-name"
              placeholder="Contoh: Musyawarah Kerja HIMARPL"
              {...register('event_name')}
            />
          </FormField>

          <FormField
            id="org-name"
            label="Nama Organisasi / UKM"
            error={errors.organization_name?.message}
          >
            <Input
              id="org-name"
              placeholder="Contoh: Himpunan Mahasiswa RPL"
              {...register('organization_name')}
            />
          </FormField>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
            gap: 'var(--space-3)',
          }}
        >
          <FormField
            id="org-pic-name"
            label="Penanggung Jawab Kegiatan (PIC)"
            error={errors.pic_name?.message}
          >
            <Input
              id="org-pic-name"
              placeholder="Nama lengkap penanggung jawab"
              {...register('pic_name')}
            />
          </FormField>

          <FormField
            id="org-pic-phone"
            label="No. WhatsApp / Telepon PIC"
            error={errors.pic_phone?.message}
          >
            <Input
              id="org-pic-phone"
              placeholder="08xxxxxxxxxx"
              {...register('pic_phone')}
            />
          </FormField>

          <FormField
            id="org-attendee-count"
            label={`Jumlah Peserta (Maks ${minCapacity})`}
            error={errors.attendee_count?.message}
          >
            <Input
              id="org-attendee-count"
              type="number"
              min={1}
              max={minCapacity}
              {...register('attendee_count', { valueAsNumber: true })}
            />
          </FormField>
        </div>

        {/* Pilihan Waktu Blok / Manual */}
        <div>
          <span
            style={{
              display: 'block',
              fontSize: 'var(--text-body-sm-size)',
              fontWeight: 600,
              marginBottom: 'var(--space-2)',
            }}
          >
            Mode Input Waktu
          </span>
          <div className="pj-type-toggle">
            <button
              type="button"
              className={clsx(
                'pj-type-toggle__btn',
                watchedMode === 'slot' && 'pj-type-toggle__btn--active',
              )}
              onClick={() => {
                setValue('time_input_mode', 'slot');
                setServerError(null);
              }}
            >
              {watchedMode === 'slot' && (
                <span className="pj-type-toggle__pill" aria-hidden="true" />
              )}
              Pilih Blok Slot
            </button>
            <button
              type="button"
              className={clsx(
                'pj-type-toggle__btn',
                watchedMode === 'manual' && 'pj-type-toggle__btn--active',
              )}
              onClick={() => {
                setValue('time_input_mode', 'manual');
                setServerError(null);
              }}
            >
              {watchedMode === 'manual' && (
                <span className="pj-type-toggle__pill" aria-hidden="true" />
              )}
              Input Jam Manual
            </button>
          </div>
        </div>

        {watchedMode === 'slot' ? (
          <div>
            {timeSlots.length === 0 ? (
              <Alert tone="info">
                Tidak ada blok waktu kuliah pada hari ini. Gunakan mode{' '}
                <strong>Input Jam Manual</strong> (mendukung rentang 24 jam).
              </Alert>
            ) : (
              <>
                <div className="pj-slot-picker-grid">
                  {timeSlots.map((slot) => {
                    const isTaken =
                      !slot.is_break && occupiedSlotIds.has(slot.id);
                    const isSelected = (watchedSlotIds ?? []).includes(slot.id);
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        disabled={isTaken}
                        className={clsx(
                          'pj-slot-chip',
                          isSelected && 'pj-slot-chip--selected',
                          isTaken && 'pj-slot-chip--disabled',
                        )}
                        onClick={() => toggleSlotId(slot.id)}
                      >
                        {slot.start_time} – {slot.end_time}
                        {slot.is_break ? ' (Istirahat)' : ''}
                      </button>
                    );
                  })}
                </div>
                {errors.time_slot_ids?.message && (
                  <p
                    role="alert"
                    style={{
                      color: 'var(--color-danger)',
                      fontSize: 'var(--text-body-sm-size)',
                      marginTop: 'var(--space-2)',
                    }}
                  >
                    {errors.time_slot_ids.message}
                  </p>
                )}
                {effectiveTimeRange.error &&
                  (watchedSlotIds ?? []).length > 0 && (
                    <p
                      role="alert"
                      style={{
                        color: 'var(--color-danger)',
                        fontSize: 'var(--text-body-sm-size)',
                        marginTop: 'var(--space-2)',
                      }}
                    >
                      {effectiveTimeRange.error}
                    </p>
                  )}
              </>
            )}
          </div>
        ) : (
          <div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: 'var(--space-3)',
              }}
            >
              <FormField
                id="org-start-time"
                label="Jam Mulai (HH:MM)"
                error={errors.start_time?.message}
              >
                <Input
                  id="org-start-time"
                  type="time"
                  {...register('start_time')}
                />
              </FormField>

              <FormField
                id="org-end-time"
                label="Jam Selesai (HH:MM)"
                error={errors.end_time?.message}
              >
                <Input
                  id="org-end-time"
                  type="time"
                  {...register('end_time')}
                />
              </FormField>
            </div>
            <p
              style={{
                margin: 'var(--space-2) 0 0',
                fontSize: '0.75rem',
                color: 'var(--color-ink-muted)',
              }}
            >
              Mode 24 jam aktif sementara (00:00–23:59). Tetap perhatikan
              kebijakan jam operasional ruangan kampus.
            </p>
          </div>
        )}

        <FormField
          id="org-event-description"
          label="Data / Deskripsi Acara (Opsional)"
          error={errors.event_description?.message}
        >
          <textarea
            id="org-event-description"
            className={clsx(
              'pj-textarea',
              errors.event_description && 'pj-textarea--error',
            )}
            placeholder="Jelaskan susunan singkat atau kebutuhan ruangan..."
            {...register('event_description')}
          />
        </FormField>

        {/* Upload SPM */}
        <div>
          <label
            htmlFor="org-spm-file"
            style={{
              display: 'block',
              fontSize: 'var(--text-body-sm-size)',
              fontWeight: 600,
              marginBottom: 'var(--space-2)',
            }}
          >
            <Upload
              size={14}
              style={{
                display: 'inline',
                verticalAlign: '-2px',
                marginRight: '6px',
              }}
              aria-hidden="true"
            />
            Upload Surat Permohonan / SPM (PDF, JPG, atau PNG — Maks. 10 MB)
          </label>
          <input
            id="org-spm-file"
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
            className="org-file-input"
            onChange={(e) => handleSpmFileChange(e.target.files?.[0] ?? null)}
          />
          {spmFile && !spmFileError && (
            <p
              style={{
                fontSize: 'var(--text-body-sm-size)',
                color: 'var(--color-success)',
                margin: 'var(--space-1) 0 0',
              }}
            >
              File dipilih: <strong>{spmFile.name}</strong> (
              {formatFileSize(spmFile.size)})
            </p>
          )}
          {spmFileError && (
            <p
              role="alert"
              style={{
                color: 'var(--color-danger)',
                fontSize: 'var(--text-body-sm-size)',
                margin: 'var(--space-1) 0 0',
              }}
            >
              {spmFileError}
            </p>
          )}
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: 'var(--space-2)',
          }}
        >
          <Button
            type="submit"
            variant="primary"
            disabled={isSubmitting || clientConflicts.length > 0}
          >
            {isSubmitting ? (
              <>
                <Loader2 size={16} className="org-spin" aria-hidden="true" />
                <span>Mengajukan...</span>
              </>
            ) : (
              <span>
                {selectedRooms.length > 1
                  ? `Ajukan Peminjaman (${selectedRooms.length} Ruangan)`
                  : 'Ajukan Peminjaman'}
              </span>
            )}
          </Button>
        </div>
      </form>

      <Dialog.Root
        open={Boolean(pendingBreakSubmit)}
        onOpenChange={(open) => {
          if (!open) setPendingBreakSubmit(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="pj-dialog-overlay" />
          <Dialog.Content
            className="pj-dialog-content"
            style={{ width: 'min(460px, calc(100vw - var(--space-6)))' }}
          >
            <div className="pj-dialog-header">
              <div>
                <Dialog.Title
                  style={{
                    margin: 0,
                    fontSize: '1.125rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 'var(--space-2)',
                  }}
                >
                  <AlertTriangle
                    size={18}
                    style={{ color: 'var(--color-warning)' }}
                    aria-hidden="true"
                  />
                  <span>Konfirmasi Penggunaan Jam Istirahat</span>
                </Dialog.Title>
              </div>
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="pj-dialog-close"
                  aria-label="Tutup dialog"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </Dialog.Close>
            </div>

            <Alert tone="warning" style={{ marginBottom: 'var(--space-4)' }}>
              Rentang waktu yang Anda pilih melewati jam istirahat (
              <strong className="org-mono">{breakOverlap.breakLabel}</strong>).
              Apakah Anda yakin ingin tetap memakai ruangan pada jam istirahat?
            </Alert>

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: 'var(--space-2)',
              }}
            >
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPendingBreakSubmit(null)}
              >
                Batal
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => {
                  const values = pendingBreakSubmit;
                  setPendingBreakSubmit(null);
                  if (values) {
                    void executeSubmit(values);
                  }
                }}
              >
                Ya, Tetap Ajukan
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </Card>
  );
}
