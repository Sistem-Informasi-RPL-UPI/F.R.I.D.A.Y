import { z } from 'zod';

export const pjClaimSchema = z.object({
  schedule_requirement_id: z
    .number()
    .int()
    .positive('Pilih mata kuliah dan kelas terlebih dahulu.'),
  notes: z.string().max(500, 'Catatan maksimal 500 karakter.').optional(),
});

export type PjClaimFormValues = z.infer<typeof pjClaimSchema>;

export const scheduleChangeFormSchema = z
  .object({
    change_type: z.enum(['temporary', 'permanent']),
    target_date: z.string().optional(),
    target_day_of_week: z.number().int().min(1).max(6).optional(),
    time_input_mode: z.enum(['slot', 'manual']),
    time_slot_ids: z.array(z.number().int().positive()).optional(),
    target_start_time: z
      .string()
      .regex(/^\d{2}:\d{2}$/, 'Format jam mulai harus HH:MM.'),
    target_end_time: z
      .string()
      .regex(/^\d{2}:\d{2}$/, 'Format jam selesai harus HH:MM.'),
    reason: z
      .string()
      .trim()
      .min(5, 'Alasan pengajuan wajib diisi minimal 5 karakter.')
      .max(1000, 'Alasan maksimal 1000 karakter.'),
    notes: z
      .string()
      .max(1000, 'Catatan tambahan maksimal 1000 karakter.')
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.change_type === 'temporary' && !data.target_date?.trim()) {
      ctx.addIssue({
        code: 'custom',
        message: 'Tanggal pindah sementara wajib dipilih.',
        path: ['target_date'],
      });
    }

    if (
      data.change_type === 'permanent' &&
      data.target_day_of_week === undefined
    ) {
      ctx.addIssue({
        code: 'custom',
        message: 'Hari tujuan pindah permanen wajib dipilih.',
        path: ['target_day_of_week'],
      });
    }

    if (
      data.time_input_mode === 'slot' &&
      (!data.time_slot_ids || data.time_slot_ids.length === 0)
    ) {
      ctx.addIssue({
        code: 'custom',
        message: 'Pilih minimal 1 blok waktu yang tersedia.',
        path: ['time_slot_ids'],
      });
    }

    if (data.target_end_time <= data.target_start_time) {
      ctx.addIssue({
        code: 'custom',
        message: 'Jam selesai harus lebih akhir daripada jam mulai.',
        path: ['target_end_time'],
      });
    }
  });

export type ScheduleChangeFormValues = z.infer<typeof scheduleChangeFormSchema>;

export const rejectionReasonSchema = z.object({
  rejection_reason: z
    .string()
    .trim()
    .min(5, 'Alasan penolakan wajib diisi minimal 5 karakter.')
    .max(1000, 'Alasan penolakan maksimal 1000 karakter.'),
});

export type RejectionReasonFormValues = z.infer<typeof rejectionReasonSchema>;
