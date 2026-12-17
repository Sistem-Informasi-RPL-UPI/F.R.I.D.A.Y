import { z } from 'zod';
import {
  isValidIndonesianPhone,
  PHONE_ERROR_MESSAGE,
} from '../../../shared/lib/validation';
import { timeToMinutes } from '../../../shared/campus-map';

export const ORG_ROOM_BOOKING_MIN_TIME = '06:00';
export const ORG_ROOM_BOOKING_MAX_TIME = '18:00';

const ORG_ROOM_MIN_MINUTES = timeToMinutes(ORG_ROOM_BOOKING_MIN_TIME);
const ORG_ROOM_MAX_MINUTES = timeToMinutes(ORG_ROOM_BOOKING_MAX_TIME);

export function createOrganizationBookingSchema(roomCapacity: number | null) {
  return z
    .object({
      event_name: z
        .string()
        .trim()
        .min(3, 'Nama kegiatan minimal 3 karakter.')
        .max(180, 'Nama kegiatan maksimal 180 karakter.'),
      organization_name: z
        .string()
        .trim()
        .max(150, 'Nama organisasi maksimal 150 karakter.')
        .optional()
        .or(z.literal('')),
      pic_name: z
        .string()
        .trim()
        .max(120, 'Nama penanggung jawab maksimal 120 karakter.')
        .optional()
        .or(z.literal('')),
      pic_phone: z
        .string()
        .trim()
        .max(32, 'Nomor telepon maksimal 32 karakter.')
        .refine((val) => val === '' || isValidIndonesianPhone(val), {
          message: PHONE_ERROR_MESSAGE,
        })
        .optional()
        .or(z.literal('')),
      event_description: z
        .string()
        .trim()
        .max(2000, 'Deskripsi acara maksimal 2000 karakter.')
        .optional()
        .or(z.literal('')),
      booking_date: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal kegiatan tidak valid.'),
      time_input_mode: z.enum(['slot', 'manual']),
      time_slot_ids: z.array(z.number()),
      start_time: z.string(),
      end_time: z.string(),
      attendee_count: z.number().nullable().optional(),
      notes: z
        .string()
        .trim()
        .max(1000, 'Catatan maksimal 1000 karakter.')
        .optional()
        .or(z.literal('')),
    })
    .superRefine((values, ctx) => {
      if (roomCapacity !== null) {
        const count = values.attendee_count;
        if (
          count === null ||
          count === undefined ||
          Number.isNaN(count) ||
          !Number.isInteger(count)
        ) {
          ctx.addIssue({
            code: 'custom',
            path: ['attendee_count'],
            message: 'Jumlah peserta wajib diisi.',
          });
        } else if (count < 1) {
          ctx.addIssue({
            code: 'custom',
            path: ['attendee_count'],
            message: 'Jumlah peserta minimal 1 orang.',
          });
        } else if (count > roomCapacity) {
          ctx.addIssue({
            code: 'custom',
            path: ['attendee_count'],
            message: `Jumlah peserta melebihi kapasitas ruangan (${roomCapacity} orang).`,
          });
        }
      }

      if (values.time_input_mode === 'slot') {
        if (values.time_slot_ids.length === 0) {
          ctx.addIssue({
            code: 'custom',
            path: ['time_slot_ids'],
            message: 'Pilih minimal 1 blok waktu.',
          });
        }
      } else {
        const startValid = /^\d{2}:\d{2}$/.test(values.start_time);
        const endValid = /^\d{2}:\d{2}$/.test(values.end_time);
        if (!startValid) {
          ctx.addIssue({
            code: 'custom',
            path: ['start_time'],
            message: 'Format jam mulai harus HH:MM.',
          });
        }
        if (!endValid) {
          ctx.addIssue({
            code: 'custom',
            path: ['end_time'],
            message: 'Format jam selesai harus HH:MM.',
          });
        }
        if (startValid && roomCapacity !== null) {
          const startMinutes = timeToMinutes(values.start_time);
          if (
            startMinutes < ORG_ROOM_MIN_MINUTES ||
            startMinutes > ORG_ROOM_MAX_MINUTES
          ) {
            ctx.addIssue({
              code: 'custom',
              path: ['start_time'],
              message: `Jam mulai peminjaman ruangan harus antara ${ORG_ROOM_BOOKING_MIN_TIME} hingga ${ORG_ROOM_BOOKING_MAX_TIME} WIB.`,
            });
          }
        }
        if (endValid && roomCapacity !== null) {
          const endMinutes = timeToMinutes(values.end_time);
          if (
            endMinutes < ORG_ROOM_MIN_MINUTES ||
            endMinutes > ORG_ROOM_MAX_MINUTES
          ) {
            ctx.addIssue({
              code: 'custom',
              path: ['end_time'],
              message: `Jam selesai peminjaman ruangan harus antara ${ORG_ROOM_BOOKING_MIN_TIME} hingga ${ORG_ROOM_BOOKING_MAX_TIME} WIB.`,
            });
          }
        }
        if (
          startValid &&
          endValid &&
          timeToMinutes(values.end_time) <= timeToMinutes(values.start_time)
        ) {
          ctx.addIssue({
            code: 'custom',
            path: ['end_time'],
            message: 'Jam selesai harus lebih besar dari jam mulai.',
          });
        }
      }
    });
}

export type OrganizationBookingFormValues = z.infer<
  ReturnType<typeof createOrganizationBookingSchema>
>;
