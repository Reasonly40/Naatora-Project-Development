import { formatDateOnly } from '../../common/utils/date-only';
import { TaskStatus } from '../../generated/prisma/enums';
import { OPEN_TASK_STATUSES } from '../../projects/policies/project.policy';

/**
 * BR-014 & BR-015: tugas terlambat = punya deadline yang sudah lewat DAN belum selesai.
 * Tugas Done dan Cancelled tidak pernah dianggap terlambat. Deadline hari ini belum terlambat.
 * `today` berformat YYYY-MM-DD di zona waktu aplikasi.
 */
export function isOverdue(task: { dueDate: Date | null; status: TaskStatus }, today: string): boolean {
  const due = formatDateOnly(task.dueDate);
  return due !== null && due < today && OPEN_TASK_STATUSES.includes(task.status);
}