import type { CompatibilityStatus } from '../types/compatibility';

export interface StatusPresentation {
  label: string;
  description: string;
  badgeClass: string;
  dotClass: string;
}

export const STATUS_META: Record<CompatibilityStatus, StatusPresentation> = {
  VERIFIED_FIT: {
    label: 'VERIFIED FIT',
    description: 'Physical testing evidence confirms the accessory fits both models.',
    badgeClass:
      'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
    dotClass: 'bg-emerald-600 dark:bg-emerald-400',
  },
  SUPPLIER_CONFIRMED: {
    label: 'SUPPLIER CONFIRMED',
    description: 'Accessory manufacturer or wholesale listing explicitly pairs both models.',
    badgeClass:
      'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800',
    dotClass: 'bg-blue-600 dark:bg-blue-400',
  },
  POSSIBLE_FIT: {
    label: 'POSSIBLE FIT',
    description: 'Specifications appear aligned, but direct fitting evidence is unavailable.',
    badgeClass:
      'bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800',
    dotClass: 'bg-orange-600 dark:bg-orange-400',
  },
  NOT_COMPATIBLE: {
    label: 'NOT COMPATIBLE',
    description: 'Reliable evidence shows physical layout or dimension differences.',
    badgeClass:
      'bg-red-50 text-red-800 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800',
    dotClass: 'bg-red-600 dark:bg-red-400',
  },
  INSUFFICIENT_EVIDENCE: {
    label: 'INSUFFICIENT EVIDENCE',
    description: 'Available web documentation is inadequate to confirm or rule out fit.',
    badgeClass:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    dotClass: 'bg-slate-500 dark:bg-slate-400',
  },
};

export function isSafeHref(url: string | null | undefined): boolean {
  if (!url) return false;
  if (url.startsWith('/api/image-proxy?')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function compareSpecValues(a: string, b: string): 'match' | 'diff' | 'unknown' {
  const norm = (v: string) =>
    v
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .replace(/approx\.?/g, '')
      .trim();

  const na = norm(a);
  const nb = norm(b);

  if (!na || !nb || na === 'unknown' || nb === 'unknown') {
    return 'unknown';
  }

  if (na === nb) return 'match';

  // Extract numeric mm / inch values if present for small tolerance check
  const numA = parseFloat(na);
  const numB = parseFloat(nb);
  if (!Number.isNaN(numA) && !Number.isNaN(numB) && (na.includes('mm') || na.includes('inch'))) {
    if (Math.abs(numA - numB) <= 0.15) return 'match';
    return 'diff';
  }

  return 'diff';
}
