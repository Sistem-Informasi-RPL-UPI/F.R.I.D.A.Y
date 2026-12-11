import { z } from 'zod';

export const adminRoomLoanSettingsSchema = z.object({
  admin_review_deadline_business_days: z
    .number({
      error: 'Batas verifikasi admin wajib berupa angka.',
    })
    .int('Harus berupa bilangan bulat.')
    .min(1, 'Minimal 1 hari kerja.')
    .max(30, 'Maksimal 30 hari kerja.'),
  revision_deadline_business_days: z
    .number({
      error: 'Batas perbaikan revisi wajib berupa angka.',
    })
    .int('Harus berupa bilangan bulat.')
    .min(1, 'Minimal 1 hari kerja.')
    .max(30, 'Maksimal 30 hari kerja.'),
  sik_upload_deadline_business_days: z
    .number({
      error: 'Batas unggah SIK wajib berupa angka.',
    })
    .int('Harus berupa bilangan bulat.')
    .min(1, 'Minimal 1 hari kerja.')
    .max(60, 'Maksimal 60 hari kerja.'),
});

export type AdminRoomLoanSettingsFormValues = z.infer<
  typeof adminRoomLoanSettingsSchema
>;
