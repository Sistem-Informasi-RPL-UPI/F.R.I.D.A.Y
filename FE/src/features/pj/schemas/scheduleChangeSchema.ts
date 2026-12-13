import { z } from 'zod';

function parseHhmmToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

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
      .max(1000, 'Alasan maksimal 1000 karakter.')
      .optional(),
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
      data.change_type === 'temporary' &&
      (data.reason?.trim().length ?? 0) < 5
    ) {
      ctx.addIssue({
        code: 'custom',
        message: 'Alasan pengajuan wajib diisi minimal 5 karakter.',
        path: ['reason'],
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

    if (data.target_start_time < '07:00') {
      ctx.addIssue({
        code: 'custom',
        message: 'Jam mulai perubahan jadwal PJ minimal pukul 07:00.',
        path: ['target_start_time'],
      });
    }

    if (data.target_end_time > '18:00') {
      ctx.addIssue({
        code: 'custom',
        message: 'Jam selesai perubahan jadwal PJ maksimal pukul 18:00.',
        path: ['target_end_time'],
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

export function createScheduleChangeFormSchema(
  requiredSks: number,
  minutesPerSks = 50,
) {
  const safeSks = Math.max(1, requiredSks);
  const expectedMinutes = safeSks * minutesPerSks;

  return scheduleChangeFormSchema.superRefine((data, ctx) => {
    if (data.time_input_mode !== 'manual') return;
    if (
      data.target_start_time < '07:00' ||
      data.target_end_time > '18:00' ||
      data.target_end_time <= data.target_start_time
    ) {
      return;
    }

    const actualMinutes =
      parseHhmmToMinutes(data.target_end_time) -
      parseHhmmToMinutes(data.target_start_time);

    if (actualMinutes !== expectedMinutes) {
      ctx.addIssue({
        code: 'custom',
        message: `Durasi wajib tepat ${safeSks} SKS (${expectedMinutes} menit; 1 SKS = ${minutesPerSks} menit), saat ini ${actualMinutes} menit.`,
        path: ['target_end_time'],
      });
    }
  });
}

export type ScheduleChangeFormValues = z.infer<typeof scheduleChangeFormSchema>;

export const rejectionReasonSchema = z.object({
  rejection_reason: z
    .string()
    .trim()
    .min(5, 'Alasan penolakan wajib diisi minimal 5 karakter.')
    .max(1000, 'Alasan penolakan maksimal 1000 karakter.'),
});

export type RejectionReasonFormValues = z.infer<typeof rejectionReasonSchema>;
