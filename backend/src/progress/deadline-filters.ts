import { addDaysToDateOnly } from '../common/utils/date-math';
import { parseDateOnly } from '../common/utils/date-only';
import { Prisma } from '../generated/prisma/client';
import { OPEN_TASK_STATUSES } from '../projects/policies/project.policy';

/** Tugas dianggap "mendekati deadline" jika jatuh tempo dalam sekian hari ke depan (termasuk hari ini). */
export const DUE_SOON_DAYS = 7;

/** Berapa tugas terlambat yang ditampilkan pada ringkasan progres satu proyek. */
export const OVERDUE_LIST_LIMIT = 20;

/** BR-014 & BR-015: deadline sudah lewat DAN belum selesai. Deadline hari ini belum terlambat. */
export function overdueFilter(today: string): Prisma.TaskWhereInput {
  return { dueDate: { lt: parseDateOnly(today) }, status: { in: OPEN_TASK_STATUSES } };
}

/** Belum selesai dan jatuh tempo antara hari ini sampai `days` hari ke depan. */
export function dueSoonFilter(today: string, days: number = DUE_SOON_DAYS): Prisma.TaskWhereInput {
  return {
    dueDate: { gte: parseDateOnly(today), lte: parseDateOnly(addDaysToDateOnly(today, days)) },
    status: { in: OPEN_TASK_STATUSES },
  };
}

/** Terlambat ATAU mendekati deadline (untuk daftar "perlu perhatian" di dashboard). */
export function needsAttentionFilter(today: string, days: number = DUE_SOON_DAYS): Prisma.TaskWhereInput {
  return {
    dueDate: { lte: parseDateOnly(addDaysToDateOnly(today, days)) }, // tugas tanpa deadline (null) otomatis tidak ikut
    status: { in: OPEN_TASK_STATUSES },
  };
}