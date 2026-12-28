import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDateInTimezone(isoDate: string, locale: 'fr' | 'en' | 'ar', timeZone: string): string {
  const loc = locale === 'ar' ? 'ar-MA' : locale === 'en' ? 'en-US' : 'fr-FR';
  return new Intl.DateTimeFormat(loc, {
    dateStyle: 'medium',
    timeZone,
  }).format(new Date(isoDate));
}
