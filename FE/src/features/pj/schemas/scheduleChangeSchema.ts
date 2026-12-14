import { z } from 'zod';

function parseHhmmToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getCurrentLocalHhmm(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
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
    skip_break: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.change_type === 'temporary' && !data.target_date?.trim()) {
      ctx.addIssue({
        code: 'custom',
        message: 'Tanggal pindah sementara wajib dipilih.',
        path: ['target_date'],
      });
    }

    if (data.change_type === 'temporary' && data.target_date?.trim()) {
      const parsed = new Date(`${data.target_date}T00:00:00`);
      if (!Number.isNaN(parsed.getTime()) && parsed.getDay() === 0) {
        ctx.addIssue({
          code: 'custom',
          message:
            'Perpindahan jadwal PJ hanya dapat diajukan untuk hari Senin sampai Sabtu.',
          path: ['target_date'],
        });
      }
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
    } else if (
      data.change_type === 'temporary' &&
      data.target_date === getLocalTodayIso() &&
      data.target_start_time <= getCurrentLocalHhmm()
    ) {
      ctx.addIssue({
        code: 'custom',
        message:
          'Jam mulai pindah sementara untuk hari ini sudah terlewat.',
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
  breakWindow: { start: string; end: string } = {
    start: '12:00',
    end: '13:00',
  },
) {
  const safeSks = Math.max(1, requiredSks);
  const expectedMinutes = safeSks * minutesPerSks;
  const breakStartMin = parseHhmmToMinutes(breakWindow.start);
  const breakEndMin = parseHhmmToMinutes(breakWindow.end);

  return scheduleChangeFormSchema.superRefine((data, ctx) => {
    if (data.time_input_mode !== 'manual') return;
    if (
      data.target_start_time < '07:00' ||
      data.target_end_time > '18:00' ||
      data.target_end_time <= data.target_start_time
    ) {
      return;
    }

    const startMin = parseHhmmToMinutes(data.target_start_time);
    const endMin = parseHhmmToMinutes(data.target_end_time);
    const rawMinutes = endMin - startMin;
    const overlapMin = Math.max(
      0,
      Math.min(endMin, breakEndMin) - Math.max(startMin, breakStartMin),
    );
    const actualMinutes =
      data.skip_break && overlapMin > 0
        ? Math.max(0, rawMinutes - overlapMin)
        : rawMinutes;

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
