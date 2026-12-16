import type { Release, ReleaseChangeType } from '../content/releases';
import type { Locale } from './i18n';

/** Última versión cuyas novedades ha visto el usuario en este navegador. */
export const RELEASE_SEEN_KEY = 'synthdojo.release-seen.v1';

export const RELEASE_CHANGE_TYPES: readonly ReleaseChangeType[] = ['feature', 'improvement', 'fix'];

export type ReleaseChangeFilter = 'all' | ReleaseChangeType;

const CHANGE_TYPE_LABELS: Record<ReleaseChangeType, Record<Locale, string>> = {
  feature: { es: 'Nueva función', en: 'New feature' },
  improvement: { es: 'Mejora', en: 'Improvement' },
  fix: { es: 'Fix', en: 'Fix' },
};

export function releaseChangeTypeLabel(type: ReleaseChangeType, locale: Locale): string {
  return CHANGE_TYPE_LABELS[type][locale];
}

export function filterReleasesByType(
  releases: readonly Release[],
  filter: ReleaseChangeFilter,
): readonly Release[] {
  if (filter === 'all') return releases;
  const result: Release[] = [];
  for (const release of releases) {
    const changes = release.changes.filter((c) => c.type === filter);
    if (changes.length > 0) result.push({ ...release, changes });
  }
  return result;
}

export function isValidSemver(version: string): boolean {
  return /^\d+\.\d+\.\d+$/.test(version);
}

/** Compara versiones «x.y.z». Negativo si a < b, 0 si iguales, positivo si a > b. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

/**
 * Decide si mostrar el pop-up de novedades para `current`:
 * - Si nunca ha visto esta versión (`seen === null`): sí.
 * - Si vio una versión anterior (`seen < current`): sí.
 * - Si ya vio esta versión o una posterior: no.
 */
export function shouldShowReleaseNotes(input: {
  current: string;
  seen: string | null;
}): boolean {
  const { current, seen } = input;
  if (!seen) return true;
  return compareVersions(seen, current) < 0;
}

const MONTHS: Record<Locale, readonly string[]> = {
  es: [
    'enero',
    'febrero',
    'marzo',
    'abril',
    'mayo',
    'junio',
    'julio',
    'agosto',
    'septiembre',
    'octubre',
    'noviembre',
    'diciembre',
  ],
  en: [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ],
};

/** «16 de diciembre de 2026» / «December 16, 2026», sin depender de Intl. */
export function formatReleaseDate(date: string, locale: Locale): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return date;
  const year = Number(m[1]);
  const month = MONTHS[locale][Number(m[2]) - 1];
  const day = Number(m[3]);
  if (!month) return date;
  return locale === 'en' ? `${month} ${day}, ${year}` : `${day} de ${month} de ${year}`;
}

export function latestRelease(releases: readonly Release[]): Release | null {
  return releases[0] ?? null;
}
