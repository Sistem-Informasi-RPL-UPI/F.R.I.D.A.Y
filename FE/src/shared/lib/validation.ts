export const PHONE_ERROR_MESSAGE =
  'Format nomor telepon/WhatsApp tidak valid (contoh: 081234567890 atau +6281234567890).';

export const NIM_ERROR_MESSAGE = 'NIM harus terdiri dari 5–20 digit angka.';

const INDONESIAN_PHONE_REGEX = /^(\+62|62|0)[0-9]{8,14}$/;
const NIM_REGEX = /^[0-9]{5,20}$/;
const DOMAIN_REGEX =
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*\.[a-z]{2,}$/;
const LECTURER_CODE_REGEX = /^[A-Za-z0-9][A-Za-z0-9_-]{1,19}$/;
const COURSE_CODE_REGEX = /^[A-Za-z0-9][A-Za-z0-9\- ]{1,19}$/;
const INVENTORY_CODE_REGEX = /^[A-Za-z0-9][A-Za-z0-9\-_/]{1,29}$/;
const TIME_HHMM_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
const LETTERS_REGEX = /[A-Za-z]/;

export function normalizePhoneNumber(value: string): string {
  return value.replace(/[\s\-().]/g, '');
}

export function isValidIndonesianPhone(value: string): boolean {
  const normalized = normalizePhoneNumber(value.trim());
  return INDONESIAN_PHONE_REGEX.test(normalized);
}

export function isValidNim(value: string): boolean {
  return NIM_REGEX.test(value.trim());
}

export function isValidUniversityDomain(value: string): boolean {
  const normalized = value.toLowerCase().trim();
  if (!normalized || normalized.length > 253) {
    return false;
  }
  return DOMAIN_REGEX.test(normalized);
}

export function isValidLecturerCode(value: string): boolean {
  return LECTURER_CODE_REGEX.test(value.trim());
}

export function isValidCourseCode(value: string): boolean {
  return COURSE_CODE_REGEX.test(value.trim());
}

export function isValidInventoryCode(value: string): boolean {
  return INVENTORY_CODE_REGEX.test(value.trim());
}

export function isValidTimeHHMM(value: string): boolean {
  return TIME_HHMM_REGEX.test(value.trim());
}

export function hasLetters(value: string): boolean {
  return LETTERS_REGEX.test(value);
}
