import { describe, expect, it } from 'vitest';
import {
  hasLetters,
  isValidCourseCode,
  isValidIndonesianPhone,
  isValidInventoryCode,
  isValidLecturerCode,
  isValidNim,
  isValidTimeHHMM,
  isValidUniversityDomain,
  normalizePhoneNumber,
} from './validation';

describe('shared validation helpers', () => {
  it('validates and normalizes Indonesian phone numbers', () => {
    expect(normalizePhoneNumber('0812-3456 7890')).toBe('081234567890');
    expect(isValidIndonesianPhone('081234567890')).toBe(true);
    expect(isValidIndonesianPhone('+62 812-3456-7890')).toBe(true);
    expect(isValidIndonesianPhone('628123456789')).toBe(true);
    expect(isValidIndonesianPhone('0812')).toBe(false);
    expect(isValidIndonesianPhone('1234567890')).toBe(false);
    expect(isValidIndonesianPhone('0812abc5678')).toBe(false);
  });

  it('validates NIMs (5-20 digits)', () => {
    expect(isValidNim('2301099')).toBe(true);
    expect(isValidNim('199001012020121001')).toBe(true);
    expect(isValidNim('1234')).toBe(false);
    expect(isValidNim('2301099A')).toBe(false);
    expect(isValidNim('')).toBe(false);
  });

  it('validates university domains', () => {
    expect(isValidUniversityDomain('upi.edu')).toBe(true);
    expect(isValidUniversityDomain('student.upi.edu')).toBe(true);
    expect(isValidUniversityDomain('sub-1.kampus.ac.id')).toBe(true);
    expect(isValidUniversityDomain('@upi.edu')).toBe(false);
    expect(isValidUniversityDomain('https://upi.edu')).toBe(false);
    expect(isValidUniversityDomain('localhost')).toBe(false);
    expect(isValidUniversityDomain('upi .edu')).toBe(false);
  });

  it('validates lecturer, course, and inventory codes', () => {
    expect(isValidLecturerCode('DSN005')).toBe(true);
    expect(isValidLecturerCode('DS-01_A')).toBe(true);
    expect(isValidLecturerCode('A')).toBe(false);
    expect(isValidLecturerCode('DS 01')).toBe(false);

    expect(isValidCourseCode('RL405')).toBe(true);
    expect(isValidCourseCode('IF-101 A')).toBe(true);
    expect(isValidCourseCode('X')).toBe(false);

    expect(isValidInventoryCode('INV-HDMI-01')).toBe(true);
    expect(isValidInventoryCode('LAB/RPL_02')).toBe(true);
    expect(isValidInventoryCode('A')).toBe(false);
  });

  it('validates HH:MM time strings and letter presence', () => {
    expect(isValidTimeHHMM('07:00')).toBe(true);
    expect(isValidTimeHHMM('23:59')).toBe(true);
    expect(isValidTimeHHMM('24:00')).toBe(false);
    expect(isValidTimeHHMM('7:00')).toBe(false);

    expect(hasLetters('Dr. Ahmad')).toBe(true);
    expect(hasLetters('123456')).toBe(false);
  });
});
