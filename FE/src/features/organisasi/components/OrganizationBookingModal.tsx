import { zodResolver } from '@hookform/resolvers/zod';
import * as Dialog from '@radix-ui/react-dialog';
import clsx from 'clsx';
import { CalendarClock, Loader2, Upload, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { ApiError } from '../../../shared/api/client';
import {
  deriveTimeRangeFromSlots,
  findBlockConflicts,
  formatIsoDateId,
  getDayNameFromDate,
  type AvailabilityTimeSlot,
  type BookableRoom,
  type RoomScheduleBlock,
} from '../../../shared/campus-map';
import { Alert, Button, FormField, Input } from '../../../shared/ui';
import type { AuthUser } from '../../auth';
import type { SubmitOrgRoomLoanPayload } from '../api/organisasiApi';
import {
  createOrganizationBookingSchema,
  type OrganizationBookingFormValues,
} from '../schemas/organisasiRoomLoanSchema';
import { formatFileSize, validateUploadFile } from '../utils/roomLoanHelpers';

export interface OrganizationBookingModalProps {
  open: boolean;
  onClose: () => void;
  user: AuthUser;
  room: BookableRoom;
  bookingDate: string;
  timeSlots: readonly AvailabilityTimeSlot[];
  blocks: readonly RoomScheduleBlock[];
  initialSlotId?: number | null;
  onSubmitBooking: (payload: SubmitOrgRoomLoanPayload) => Promise<void>;
}

type ModalContentProps = Omit<OrganizationBookingModalProps, 'open'>;

function OrganizationBookingModalContent({
  onClose,
  user,
  room,
  bookingDate,
  timeSlots,
  blocks,
  initialSlotId,
  onSubmitBooking,
}: ModalContentProps) {
  const schema = useMemo(
    () => createOrganizationBookingSchema(room.capacity),
    [room.capacity],
  );

  const initialMode: 'slot' | 'manual' =
    timeSlots.length > 0 && initialSlotId ? 'slot' : 'manual';

  const initialSlotObj = timeSlots.find((s) => s.id === initialSlotId);

  const {
    register,
    handleSubmit,
    setValue,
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
      time_slot_ids: initialSlotId ? [initialSlotId] : [],
      start_time: initialSlotObj?.start_time ?? '09:00',
      end_time: initialSlotObj?.end_time ?? '11:00',
      attendee_count: Math.min(30, room.capacity),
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

  const selectableSlots = useMemo(
    () => timeSlots.filter((s) => !s.is_break),
    [timeSlots],
  );

  const occupiedSlotIds = useMemo(() => {
    const taken = new Set<number>();
    for (const slot of selectableSlots) {
      if (
        findBlockConflicts(slot.start_time, slot.end_time, blocks).length > 0
      ) {
        taken.add(slot.id);
      }
    }
    return taken;
  }, [selectableSlots, blocks]);

  const effectiveTimeRange = useMemo(() => {
    if (watchedMode === 'slot') {
      const derived = deriveTimeRangeFromSlots(watchedSlotIds ?? [], timeSlots);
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

  async function onFormSubmit(values: OrganizationBookingFormValues) {
    setServerError(null);

    const fileErr = validateUploadFile(spmFile, true);
    if (fileErr || !spmFile) {
      setSpmFileError(fileErr ?? 'File SPM wajib diunggah.');
      return;
    }

    if (values.time_input_mode === 'slot') {
      const derived = deriveTimeRangeFromSlots(values.time_slot_ids, timeSlots);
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

    try {
      await onSubmitBooking({
        room_id: room.backendRoomId ?? Number(room.id),
        event_name: values.event_name,
        organization_name: values.organization_name || user.name,
        pic_name: values.pic_name,
        pic_phone: values.pic_phone,
        event_description: values.event_description || undefined,
        booking_date: values.booking_date,
        time_input_mode: values.time_input_mode,
        time_slot_ids:
          values.time_input_mode === 'slot' ? values.time_slot_ids : undefined,
        start_time:
          values.time_input_mode === 'manual' ? values.start_time : undefined,
        end_time:
          values.time_input_mode === 'manual' ? values.end_time : undefined,
        attendee_count: values.attendee_count,
        notes: values.notes || undefined,
        spm_file: spmFile,
        room_summary: {
          id: room.backendRoomId ?? Number(room.id),
          code: room.code,
          short_code: room.shortCode ?? null,
          name: room.name,
          floor: room.floor,
          capacity: room.capacity,
          room_type: room.category,
          building_name: `Gedung ${room.buildingId}`,
        },
      });
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError('Terjadi kesalahan saat mengirim pengajuan peminjaman.');
      }
      toast.error(
        err instanceof ApiError ? err.message : 'Gagal mengirim pengajuan.',
      );
    }
  }

  return (
    <Dialog.Content
      className="pj-dialog-content"
      aria-describedby="org-booking-modal-desc"
    >
      <div className="pj-dialog-header">
        <div>
          <Dialog.Title
            style={{
              margin: 0,
              fontFamily: 'var(--font-heading)',
              fontSize: 'var(--text-h6-size)',
            }}
          >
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
          </Dialog.Title>
          <Dialog.Description
            id="org-booking-modal-desc"
            style={{
              margin: 'var(--space-1) 0 0',
              fontSize: 'var(--text-body-sm-size)',
              color: 'var(--color-ink-secondary)',
            }}
          >
            Slot langsung ditahan dengan status Menunggu Verifikasi setelah SPM
            berhasil diunggah.
          </Dialog.Description>
        </div>

        <Dialog.Close asChild>
          <button
            type="button"
            className="pj-dialog-close"
            aria-label="Tutup dialog pengajuan"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </Dialog.Close>
      </div>

      {/* Ringkasan Ruangan & Tanggal Terkunci */}
      <div className="pj-locked-box">
        <div>
          <span className="pj-meta-item__label">Ruangan Tujuan</span>
          <div className="pj-meta-item__value">
            <span className="org-mono">{room.shortCode}</span> • {room.name}
          </div>
          <div
            style={{
              fontSize: 'var(--text-body-sm-size)',
              color: 'var(--color-ink-secondary)',
            }}
          >
            Kapasitas maksimal: {room.capacity} orang
          </div>
        </div>

        <div>
          <span className="pj-meta-item__label">Tanggal Kegiatan</span>
          <div className="pj-meta-item__value">
            {getDayNameFromDate(bookingDate)}, {formatIsoDateId(bookingDate)}
          </div>
        </div>
      </div>

      {serverError && (
        <Alert tone="danger" style={{ marginBottom: 'var(--space-4)' }}>
          {serverError}
        </Alert>
      )}

      {clientConflicts.length > 0 && (
        <Alert tone="warning" style={{ marginBottom: 'var(--space-4)' }}>
          Rentang jam yang dipilih bertabrakan dengan jadwal{' '}
          <strong>
            {clientConflicts[0].organization_booking?.event_name ??
              clientConflicts[0].course?.name ??
              'terdaftar'}
          </strong>{' '}
          ({clientConflicts[0].start_time}–{clientConflicts[0].end_time}).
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
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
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
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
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
            label={`Jumlah Peserta (Maks ${room.capacity})`}
            error={errors.attendee_count?.message}
          >
            <Input
              id="org-attendee-count"
              type="number"
              min={1}
              max={room.capacity}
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
              Input Jam Manual
            </button>
          </div>
        </div>

        {watchedMode === 'slot' ? (
          <div>
            {selectableSlots.length === 0 ? (
              <Alert tone="info">
                Tidak ada blok waktu kuliah pada hari ini. Gunakan mode{' '}
                <strong>Input Jam Manual</strong> untuk memilih jam kegiatan.
              </Alert>
            ) : (
              <>
                <div className="pj-slot-picker-grid">
                  {selectableSlots.map((slot) => {
                    const isTaken = occupiedSlotIds.has(slot.id);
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
              <Input id="org-end-time" type="time" {...register('end_time')} />
            </FormField>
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

        <div className="pj-dialog-footer">
          <Dialog.Close asChild>
            <Button type="button" variant="outline">
              Batal
            </Button>
          </Dialog.Close>
          <Button
            type="submit"
            variant="primary"
            disabled={isSubmitting || clientConflicts.length > 0}
          >
            {isSubmitting ? (
              <>
                <Loader2 size={16} className="pj-spin" aria-hidden="true" />
                <span>Mengajukan...</span>
              </>
            ) : (
              <span>Ajukan Peminjaman</span>
            )}
          </Button>
        </div>
      </form>
    </Dialog.Content>
  );
}

export function OrganizationBookingModal({
  open,
  ...rest
}: OrganizationBookingModalProps) {
  if (!open) {
    return null;
  }

  const modalKey = `${rest.room.id}-${rest.bookingDate}-${rest.initialSlotId ?? 'manual'}`;

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          rest.onClose();
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="pj-dialog-overlay" />
        <OrganizationBookingModalContent key={modalKey} {...rest} />
      </Dialog.Portal>
    </Dialog.Root>
  );
}
