import { z } from 'zod';

export const adminPjRejectionSchema = z.object({
  rejection_reason: z
    .string()
    .trim()
    .min(5, 'Alasan penolakan wajib diisi minimal 5 karakter.')
    .max(500, 'Alasan penolakan maksimal 500 karakter.'),
});

export type AdminPjRejectionFormValues = z.infer<typeof adminPjRejectionSchema>;

export const adminScheduleRejectionSchema = z.object({
  rejection_reason: z
    .string()
    .trim()
    .min(5, 'Alasan penolakan wajib diisi minimal 5 karakter.')
    .max(1000, 'Alasan penolakan maksimal 1000 karakter.'),
});

export type AdminScheduleRejectionFormValues = z.infer<
  typeof adminScheduleRejectionSchema
>;

export const deadlineSettingsSchema = z.object({
  approval_deadline_business_days: z
    .number({
      error: 'Masukkan bilangan bulat antara 1 sampai 30 hari kerja.',
    })
    .int('Batas hari harus berupa bilangan bulat.')
    .min(1, 'Batas hari minimal 1 hari kerja.')
    .max(30, 'Batas hari maksimal 30 hari kerja.'),
});

export type DeadlineSettingsFormValues = z.infer<typeof deadlineSettingsSchema>;
