/**
 * Tanggal "hari ini" di zona waktu tertentu, berformat YYYY-MM-DD.
 * Penting untuk deadline: pukul 00:30 WITA sudah hari berikutnya, padahal di UTC masih kemarin.
 * Melempar RangeError jika nama zona waktu tidak dikenal.
 */
export function todayInTimezone(timeZone: string, now: Date = new Date()): string {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
  }