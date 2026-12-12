import { z } from 'zod';

export const verifyArchiveRevisionSchema = z.object({
  revision_note: z
    .string()
    .trim()
    .min(3, 'Catatan revisi minimal 3 karakter.')
    .max(1000, 'Catatan revisi maksimal 1000 karakter.'),
});

export type VerifyArchiveRevisionValues = z.infer<
  typeof verifyArchiveRevisionSchema
>;
