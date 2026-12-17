import { z } from 'zod';

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export const PASSWORD_REQUIREMENT_HINT =
  'Minimal 8 karakter dan harus mengandung minimal 1 angka.';

export const newPasswordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, 'Kata sandi minimal 8 karakter.')
  .max(PASSWORD_MAX_LENGTH, 'Kata sandi maksimal 128 karakter.')
  .regex(/\d/, 'Kata sandi harus mengandung minimal 1 angka.');

export interface PasswordRequirementCheck {
  id: 'minLength' | 'hasNumber';
  label: string;
  met: boolean;
}

export function evaluatePasswordRequirements(
  password: string,
): PasswordRequirementCheck[] {
  return [
    {
      id: 'minLength',
      label: 'Minimal 8 karakter',
      met: password.length >= PASSWORD_MIN_LENGTH,
    },
    {
      id: 'hasNumber',
      label: 'Mengandung angka (0–9)',
      met: /\d/.test(password),
    },
  ];
}
