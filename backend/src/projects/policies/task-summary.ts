import { TaskStatus } from '../../generated/prisma/enums';

export interface TaskSummary {
  total: number;
  byStatus: Record<TaskStatus, number>;
  /** Jumlah tugas yang diperhitungkan dalam progres (total dikurangi Cancelled). */
  countable: number;
  /** Persentase dengan dua desimal, mis. 33.33 (sesuai contoh BP-006). */
  progressPercent: number;
}

/**
 * Rumus progres (BP-006): Done / (Total - Cancelled) x 100, dibulatkan ke dua desimal.
 * Tugas Cancelled tidak dihitung. Jika penyebut 0, progres = 0.
 */
export function summarizeTasks(rows: { status: TaskStatus; count: number }[]): TaskSummary {
  const byStatus: Record<TaskStatus, number> = {
    TODO: 0,
    IN_PROGRESS: 0,
    IN_REVIEW: 0,
    DONE: 0,
    CANCELLED: 0,
  };
  for (const row of rows) {
    byStatus[row.status] += row.count;
  }

  const total = Object.values(byStatus).reduce((sum, n) => sum + n, 0);
  const countable = total - byStatus.CANCELLED;
  const progressPercent = countable === 0 ? 0 : Math.round((byStatus.DONE / countable) * 10000) / 100;

  return { total, byStatus, countable, progressPercent };
}