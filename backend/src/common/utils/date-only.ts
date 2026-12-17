const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/** True hanya untuk tanggal kalender yang valid berformat YYYY-MM-DD (menolak 2026-02-30). */
export function isValidDateOnly(value: unknown): value is string {
  if (typeof value !== 'string' || !DATE_ONLY_REGEX.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** "2026-12-20" -> Date pada 00:00 UTC. Cocok untuk kolom DATE di database. */
export function parseDateOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

/** Date dari kolom DATE -> "2026-12-20". API tidak pernah mengirim jam untuk tanggal proyek/tugas. */
export function formatDateOnly(date: Date | null | undefined): string | null {
  return date ? date.toISOString().slice(0, 10) : null;
}