import { TaskStatus } from '../../generated/prisma/enums';

export interface TaskSummary {
  total: number;
  byStatus: Record<TaskStatus, number>;
  progressPercent: number;
}

/**
 * Rumus progres (BP-006): Done / (Total - Cancelled) x 100.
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
  const progressPercent = countable === 0 ? 0 : Math.round((byStatus.DONE / countable) * 100);

  return { total, byStatus, progressPercent };
}