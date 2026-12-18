import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import {
  CalendarClock,
  Info,
  Loader2,
  Package,
  Plus,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { ApiError } from '../../../shared/api/client';
import { EmptyState, ErrorState } from '../../../shared/components';
import {
  deriveTimeRangeFromSlots,
  findBlockConflicts,
  formatIsoDateId,
  getIndonesianDayNameFromDate,
  getTodayIsoDate,
  type AvailabilityTimeSlot,
  type BookableRoom,
  type RoomScheduleBlock,
} from '../../../shared/campus-map';
import {
  Alert,
  Badge,
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  FormField,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  TimePicker,
} from '../../../shared/ui';
import type { AuthUser } from '../../auth';
import {
  ORGANISASI_QUERY_KEYS,
  fetchItemAvailability,
  type ItemAvailabilityEntry,
  type SubmitOrgRoomLoanItemInput,
  type SubmitOrgRoomLoanPayload,
} from '../api/organisasiApi';
import {
  ORG_ROOM_BOOKING_MAX_TIME,
  ORG_ROOM_BOOKING_MIN_TIME,
  createOrganizationBookingSchema,
  type OrganizationBookingFormValues,
} from '../schemas/organisasiRoomLoanSchema';
import { resolveOrgProfileIdentity } from '../utils/orgProfileIdentity';

export interface OrganizationBookingModalProps {
  open: boolean;
  onClose: () => void;
  user: AuthUser;
  room: BookableRoom | null;
  bookingDate: string;
  timeSlots: readonly AvailabilityTimeSlot[];
  blocks: readonly RoomScheduleBlock[];
  initialSlotId?: number | null;
  onSubmitBooking: (payload: SubmitOrgRoomLoanPayload) => Promise<void>;
}

type ModalContentProps = Omit<OrganizationBookingModalProps, 'open'>;

interface SelectedLoanItemState {
  item_id: number;
  quantity: number;
}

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
  const identity = useMemo(() => resolveOrgProfileIdentity(user), [user]);
  const roomCapacity = room ? room.capacity : null;
  const schema = useMemo(
    () => createOrganizationBookingSchema(roomCapacity),
    [roomCapacity],
  );

  const initialMode: 'slot' | 'manual' =
    room && timeSlots.length > 0 && initialSlotId ? 'slot' : 'manual';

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
      organization_name: identity.organizationName,
      pic_name: identity.picName,
      pic_phone: identity.picPhone,
      event_description: '',
      booking_date: bookingDate,
      time_input_mode: initialMode,
      time_slot_ids: initialSlotId ? [initialSlotId] : [],
      start_time: initialSlotObj?.start_time ?? '09:00',
      end_time: initialSlotObj?.end_time ?? '11:00',
      attendee_count: room ? Math.min(30, room.capacity) : null,
      notes: '',
    },
  });

  const watchedDate = useWatch({ control, name: 'booking_date' });
  const watchedMode = useWatch({ control, name: 'time_input_mode' });
  const watchedSlotIds = useWatch({ control, name: 'time_slot_ids' });
  const watchedStart = useWatch({ control, name: 'start_time' });
  const watchedEnd = useWatch({ control, name: 'end_time' });

  const [selectedItems, setSelectedItems] = useState<SelectedLoanItemState[]>(
    [],
  );
  const [pickerItemId, setPickerItemId] = useState<string>('');
  const [pickerQty, setPickerQty] = useState<number>(1);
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

  const hasValidRange =
    /^\d{4}-\d{2}-\d{2}$/.test(watchedDate ?? '') &&
    /^\d{2}:\d{2}$/.test(effectiveTimeRange.start) &&
    /^\d{2}:\d{2}$/.test(effectiveTimeRange.end) &&
    effectiveTimeRange.end > effectiveTimeRange.start &&
    (!room ||
      (effectiveTimeRange.start >= ORG_ROOM_BOOKING_MIN_TIME &&
        effectiveTimeRange.end <= ORG_ROOM_BOOKING_MAX_TIME));

  const itemAvailabilityQuery = useQuery({
    queryKey: ORGANISASI_QUERY_KEYS.itemAvailability(
      watchedDate,
      effectiveTimeRange.start,
      effectiveTimeRange.end,
    ),
    queryFn: () =>
      fetchItemAvailability({
        booking_date: watchedDate,
        start_time: effectiveTimeRange.start,
        end_time: effectiveTimeRange.end,
      }),
    enabled: hasValidRange,
  });

  const itemAvailabilityMap = useMemo(() => {
    const map = new Map<number, ItemAvailabilityEntry>();
    for (const entry of itemAvailabilityQuery.data ?? []) {
      map.set(entry.id, entry);
    }
    return map;
  }, [itemAvailabilityQuery.data]);

  const availableOptionsToAdd = useMemo(() => {
    const chosenIds = new Set(selectedItems.map((i) => i.item_id));
    return (itemAvailabilityQuery.data ?? []).filter(
      (entry) => !chosenIds.has(entry.id),
    );
  }, [itemAvailabilityQuery.data, selectedItems]);

  const clientConflicts = useMemo(() => {
    if (!room || !hasValidRange) {
      return [];
    }
    return findBlockConflicts(
      effectiveTimeRange.start,
      effectiveTimeRange.end,
      blocks,
    );
  }, [room, hasValidRange, effectiveTimeRange, blocks]);

  function toggleSlotId(slotId: number) {
    const current = watchedSlotIds ?? [];
    const next = current.includes(slotId)
      ? current.filter((id) => id !== slotId)
      : [...current, slotId];
    setValue('time_slot_ids', next, { shouldValidate: true });
    setServerError(null);
  }

  function handleAddItem() {
    const id = Number(pickerItemId);
    if (!id) return;
    const entry = itemAvailabilityMap.get(id);
    const maxAvail = entry ? entry.available_quantity : 99;
    if (maxAvail < 1) {
      setServerError(
        `Stok "${entry?.name ?? 'Barang'}" pada rentang waktu ini sedang kosong.`,
      );
      return;
    }
    const clampedQty = Math.max(1, Math.min(pickerQty || 1, maxAvail));
    setSelectedItems((prev) => [
      ...prev,
      { item_id: id, quantity: clampedQty },
    ]);
    setPickerItemId('');
    setPickerQty(1);
    setServerError(null);
  }

  function handleUpdateItemQty(itemId: number, qty: number) {
    const entry = itemAvailabilityMap.get(itemId);
    const maxAvail = entry ? entry.available_quantity : 999;
    const clamped = Math.max(1, Math.min(qty || 1, Math.max(1, maxAvail)));
    setSelectedItems((prev) =>
      prev.map((item) =>
        item.item_id === itemId ? { ...item, quantity: clamped } : item,
      ),
    );
    setServerError(null);
  }

  function handleRemoveItem(itemId: number) {
    setSelectedItems((prev) => prev.filter((item) => item.item_id !== itemId));
    setServerError(null);
  }

  async function onFormSubmit(values: OrganizationBookingFormValues) {
    setServerError(null);

    if (!room && selectedItems.length === 0) {
      setServerError(
        'Pilih minimal satu barang karena pengajuan ini tidak menyertakan ruangan.',
      );
      return;
    }

    if (values.time_input_mode === 'slot') {
      const derived = deriveTimeRangeFromSlots(values.time_slot_ids, timeSlots);
      if (!derived.valid) {
        setServerError(derived.error);
        return;
      }
    }

    if (room && clientConflicts.length > 0) {
      setServerError(
        'Slot waktu ruangan yang dipilih bertabrakan dengan jadwal yang sudah terisi.',
      );
      return;
    }

    for (const sel of selectedItems) {
      const avail = itemAvailabilityMap.get(sel.item_id);
      if (avail && sel.quantity > avail.available_quantity) {
        setServerError(
          `Jumlah "${avail.name}" (${sel.quantity}) melebihi stok tersedia pada waktu ini (${avail.available_quantity} unit).`,
        );
        return;
      }
    }

    const itemsPayload: SubmitOrgRoomLoanItemInput[] = selectedItems.map(
      (sel) => {
        const meta = itemAvailabilityMap.get(sel.item_id);
        return {
          item_id: sel.item_id,
          quantity: sel.quantity,
          item_code: meta?.code,
          item_name: meta?.name,
          item_category: meta?.category,
        };
      },
    );

    try {
      await onSubmitBooking({
        room_id: room ? (room.backendRoomId ?? Number(room.id)) : null,
        event_name: values.event_name,
        organization_name: identity.organizationName,
        pic_name: identity.picName,
        pic_phone: identity.picPhone,
        event_description: values.event_description || undefined,
        booking_date: values.booking_date,
        time_input_mode: values.time_input_mode,
        time_slot_ids:
          values.time_input_mode === 'slot' ? values.time_slot_ids : undefined,
        start_time:
          values.time_input_mode === 'manual' ? values.start_time : undefined,
        end_time:
          values.time_input_mode === 'manual' ? values.end_time : undefined,
        attendee_count: room ? (values.attendee_count ?? 1) : null,
        notes: values.notes || undefined,
        items: itemsPayload,
        room_summary: room
          ? {
              id: room.backendRoomId ?? Number(room.id),
              code: room.code,
              short_code: room.shortCode ?? null,
              name: room.name,
              floor: room.floor,
              capacity: room.capacity,
              room_type: room.category,
              building_name: `Gedung ${room.buildingId}`,
            }
          : null,
      });
      onClose();
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : 'Terjadi kesalahan saat menyimpan pengajuan peminjaman.';
      setServerError(message);
      toast.error(message);
    }
  }

  return (
    <DialogContent
      className="max-w-2xl"
      aria-describedby="org-booking-modal-desc"
    >
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <CalendarClock
            size={18}
            className="text-primary shrink-0"
            aria-hidden="true"
          />
          <span>
            {room
              ? 'Ajukan Peminjaman Ruangan & Barang'
              : 'Ajukan Peminjaman Barang Ormawa'}
          </span>
        </DialogTitle>
        <DialogDescription id="org-booking-modal-desc">
          Data pengajuan akan langsung disimpan dan menahan slot/stok sebelum
          Anda mengurus dokumen bertanda tangan basah di luar aplikasi.
        </DialogDescription>
      </DialogHeader>

      <div className="pj-locked-box">
        <div>
          <span className="pj-meta-item__label">Jenis Fasilitas</span>
          {room ? (
            <>
              <div className="pj-meta-item__value">
                <span className="org-mono">{room.shortCode ?? room.code}</span>{' '}
                • {room.name}
              </div>
              <div
                style={{
                  fontSize: 'var(--text-body-sm-size)',
                  color: 'var(--color-ink-secondary)',
                }}
              >
                Kapasitas maksimal: {room.capacity} orang (dapat ditambah
                barang)
              </div>
            </>
          ) : (
            <div className="pj-meta-item__value">
              Peminjaman Barang Saja (Tanpa Ruangan)
            </div>
          )}
        </div>

        <div>
          <span className="pj-meta-item__label">Tanggal Kegiatan</span>
          <div className="pj-meta-item__value">
            {(() => {
              const dayLabel = getIndonesianDayNameFromDate(watchedDate);
              const formattedDate = formatIsoDateId(watchedDate);
              return dayLabel ? `${dayLabel}, ${formattedDate}` : formattedDate;
            })()}
          </div>
        </div>
      </div>

      <Alert tone="info">
        <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
          <Info size={16} className="shrink-0" aria-hidden="true" />
          <span>
            Pembuatan proposal, surat peminjaman, tanda tangan basah
            Kemahasiswaan Prodi/Wadir/Sapras, SIK Arsip, dan cap Akademik tetap
            dilakukan secara manual di luar aplikasi. Unggah dokumen final pada
            pengajuan yang sama setelah seluruh cap &amp; tanda tangan lengkap.
          </span>
        </div>
      </Alert>

      {serverError && <Alert tone="danger">{serverError}</Alert>}

      {room && clientConflicts.length > 0 && (
        <Alert tone="warning">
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
        <div className="org-profile-identity-card">
          <div className="org-profile-identity-card__head">
            <strong>Identitas Peminjam (Otomatis dari Profil)</strong>
            <Link
              to="/organisasi/pengaturan-akun"
              className="org-profile-identity-card__link"
            >
              Ubah di Pengaturan Profil
            </Link>
          </div>
          <div className="org-profile-identity-grid">
            <div>
              <span className="org-meta-item__label">Organisasi</span>
              <div className="org-meta-item__value">
                {identity.organizationName} ({identity.organizationCode})
              </div>
            </div>
            <div>
              <span className="org-meta-item__label">Penanggung Jawab</span>
              <div className="org-meta-item__value">{identity.picName}</div>
            </div>
            <div>
              <span className="org-meta-item__label">No. WhatsApp PIC</span>
              <div className="org-meta-item__value">
                {identity.picPhone || 'Belum diisi'}
              </div>
            </div>
          </div>
        </div>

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

          {room ? (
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
          ) : (
            <FormField
              id="org-modal-date"
              label="Tanggal Peminjaman"
              error={errors.booking_date?.message}
            >
              <Input
                id="org-modal-date"
                type="date"
                min={getTodayIsoDate()}
                {...register('booking_date')}
              />
            </FormField>
          )}
        </div>

        {room && (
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
        )}

        {room && watchedMode === 'slot' ? (
          <div>
            {selectableSlots.length === 0 ? (
              <EmptyState
                title="Tidak ada blok waktu kuliah pada hari ini"
                description="Gunakan Input Jam Manual untuk memilih jam kegiatan."
                className="py-4"
              />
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
                  <p role="alert" className="org-file-hint--error">
                    {errors.time_slot_ids.message}
                  </p>
                )}
                {effectiveTimeRange.error &&
                  (watchedSlotIds ?? []).length > 0 && (
                    <p role="alert" className="org-file-hint--error">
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
              <TimePicker
                id="org-start-time"
                ariaLabel="Jam Mulai (HH:MM)"
                minTime={room ? ORG_ROOM_BOOKING_MIN_TIME : undefined}
                maxTime={room ? ORG_ROOM_BOOKING_MAX_TIME : undefined}
                value={watchedStart ?? '09:00'}
                minuteStep={1}
                hasError={Boolean(errors.start_time)}
                onChange={(val) =>
                  setValue('start_time', val, {
                    shouldDirty: true,
                    shouldValidate: true,
                  })
                }
              />
            </FormField>

            <FormField
              id="org-end-time"
              label="Jam Selesai (HH:MM)"
              error={errors.end_time?.message}
            >
              <TimePicker
                id="org-end-time"
                ariaLabel="Jam Selesai (HH:MM)"
                minTime={room ? ORG_ROOM_BOOKING_MIN_TIME : undefined}
                maxTime={room ? ORG_ROOM_BOOKING_MAX_TIME : undefined}
                value={watchedEnd ?? '11:00'}
                minuteStep={1}
                hasError={Boolean(errors.end_time)}
                onChange={(val) =>
                  setValue('end_time', val, {
                    shouldDirty: true,
                    shouldValidate: true,
                  })
                }
              />
            </FormField>
          </div>
        )}

        {/* Peminjaman Barang berdasarkan ketersediaan rentang waktu */}
        <section
          className="org-item-picker-box"
          aria-label="Pemilihan Barang dan Jumlah"
        >
          <div className="org-item-picker-box__head">
            <span className="org-item-picker-box__title">
              <Package size={16} aria-hidden="true" />
              <span>
                Barang yang Dipinjam {room ? '(Opsional)' : '(Wajib min. 1)'}
              </span>
            </span>
            {hasValidRange && itemAvailabilityQuery.isLoading && (
              <span className="org-muted-text">Mengecek stok waktu ini...</span>
            )}
          </div>

          {!hasValidRange ? (
            <p className="org-muted-text">
              Pilih tanggal dan rentang jam yang valid untuk melihat
              ketersediaan stok barang.
            </p>
          ) : itemAvailabilityQuery.isError ? (
            <ErrorState
              title="Stok barang gagal dimuat"
              onRetry={() => void itemAvailabilityQuery.refetch()}
              isRetrying={itemAvailabilityQuery.isFetching}
            />
          ) : !itemAvailabilityQuery.isLoading &&
            itemAvailabilityQuery.data?.length === 0 ? (
            <EmptyState
              title="Belum ada barang untuk jadwal ini"
              description="Pilih tanggal atau jam lain untuk memeriksa ketersediaan."
            />
          ) : (
            <>
              <div className="org-item-picker-controls">
                <Select
                  value={pickerItemId || null}
                  onValueChange={(val) => {
                    setPickerItemId(val ?? '');
                    setPickerQty(1);
                  }}
                >
                  <SelectTrigger aria-label="Pilih barang">
                    <SelectValue placeholder="Pilih barang tersedia">
                      {(val: string | null) => {
                        if (!val) return 'Pilih barang tersedia';
                        const entry = availableOptionsToAdd.find(
                          (item) => String(item.id) === val,
                        );
                        return entry
                          ? `${entry.name} (${entry.code}) — Tersedia: ${entry.available_quantity}/${entry.total_stock}`
                          : 'Pilih barang tersedia';
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {availableOptionsToAdd.map((entry) => (
                      <SelectItem
                        key={entry.id}
                        value={String(entry.id)}
                        disabled={entry.available_quantity < 1}
                      >
                        {entry.name} ({entry.code}) — Tersedia:{' '}
                        {entry.available_quantity}/{entry.total_stock}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Input
                  type="number"
                  aria-label="Jumlah barang"
                  min={1}
                  max={
                    pickerItemId
                      ? Math.max(
                          1,
                          itemAvailabilityMap.get(Number(pickerItemId))
                            ?.available_quantity ?? 1,
                        )
                      : 100
                  }
                  value={pickerQty}
                  onChange={(e) => setPickerQty(Number(e.target.value))}
                  style={{ width: '92px' }}
                />

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!pickerItemId}
                  onClick={handleAddItem}
                >
                  <Plus size={14} aria-hidden="true" />
                  <span>Tambah</span>
                </Button>
              </div>

              {selectedItems.length > 0 && (
                <div className="org-selected-items-list">
                  {selectedItems.map((sel) => {
                    const meta = itemAvailabilityMap.get(sel.item_id);
                    const availQty = meta?.available_quantity ?? sel.quantity;
                    return (
                      <div key={sel.item_id} className="org-selected-item-row">
                        <div className="org-selected-item-row__info">
                          <strong>
                            {meta?.name ?? `Barang #${sel.item_id}`}
                          </strong>
                          <span className="org-muted-text">
                            Stok waktu ini: {availQty} unit
                          </span>
                        </div>
                        <div className="org-selected-item-row__actions">
                          <Input
                            type="number"
                            aria-label={`Jumlah ${meta?.name ?? 'barang'}`}
                            min={1}
                            max={Math.max(1, availQty)}
                            value={sel.quantity}
                            onChange={(e) =>
                              handleUpdateItemQty(
                                sel.item_id,
                                Number(e.target.value),
                              )
                            }
                            style={{ width: '80px' }}
                          />
                          <Badge
                            tone={
                              sel.quantity <= availQty ? 'success' : 'danger'
                            }
                          >
                            {sel.quantity} unit
                          </Badge>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label={`Hapus ${meta?.name ?? 'barang'}`}
                            onClick={() => handleRemoveItem(sel.item_id)}
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </section>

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
            placeholder="Jelaskan susunan singkat atau keterangan kegiatan..."
            {...register('event_description')}
          />
        </FormField>

        <div className="org-action-box__footer">
          <DialogClose
            render={
              <Button type="button" variant="outline" disabled={isSubmitting} />
            }
          >
            Batal
          </DialogClose>
          <Button
            type="submit"
            variant="primary"
            disabled={isSubmitting || !identity.isCompleteForBooking}
          >
            {isSubmitting ? (
              <>
                <Loader2 size={15} className="pj-spin" aria-hidden="true" />
                <span>Menyimpan Pengajuan...</span>
              </>
            ) : (
              <span>Simpan Pengajuan</span>
            )}
          </Button>
        </div>
      </form>
    </DialogContent>
  );
}

export function OrganizationBookingModal({
  open,
  onClose,
  user,
  room,
  bookingDate,
  timeSlots,
  blocks,
  initialSlotId,
  onSubmitBooking,
}: OrganizationBookingModalProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      {open && (
        <OrganizationBookingModalContent
          key={`${room?.id ?? 'items-only'}-${bookingDate}-${initialSlotId ?? 'manual'}`}
          onClose={onClose}
          user={user}
          room={room}
          bookingDate={bookingDate}
          timeSlots={timeSlots}
          blocks={blocks}
          initialSlotId={initialSlotId}
          onSubmitBooking={onSubmitBooking}
        />
      )}
    </Dialog>
  );
}
