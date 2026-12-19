const MS_PER_DAY = 86_400_000;

function toUtcMs(date: string): number {
  return Date.parse(`${date}T00:00:00.000Z`);
}

/** "2026-12-30" + 5 hari -> "2027-01-04". Bekerja pada tanggal kalender murni, tanpa pengaruh zona waktu. */
export function addDaysToDateOnly(date: string, days: number): string {
  return new Date(toUtcMs(date) + days * MS_PER_DAY).toISOString().slice(0, 10);
}

/** Selisih hari dari `from` ke `to`. Positif jika `to` setelah `from`, negatif jika sebelumnya. */
export function daysBetweenDateOnly(from: string, to: string): number {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / MS_PER_DAY);
}