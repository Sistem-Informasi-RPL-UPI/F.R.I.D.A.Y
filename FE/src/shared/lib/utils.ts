import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Merge Tailwind CSS utility classes with clsx conditional class composition. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
