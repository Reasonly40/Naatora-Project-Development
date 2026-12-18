import { formatDateOnly } from '../common/utils/date-only';
import { TaskPriority, TaskStatus } from '../generated/prisma/enums';
import { isOverdue } from './policies/task-overdue';

/** Kolom tugas yang dikirim ke klien, termasuk assignee aktif. */
export const TASK_SELECT = {
  id: true,
  projectId: true,
  title: true,
  description: true,
  status: true,
  priority: true,
  startDate: true,
  dueDate: true,
  completedAt: true,
  createdAt: true,
  updatedAt: true,
  createdBy: { select: { id: true, name: true } },
  assignees: {
    where: { unassignedAt: null },
    orderBy: { assignedAt: 'asc' },
    select: { user: { select: { id: true, name: true, email: true } } },
  },
} as const;

interface TaskRow {
  id: string;
  projectId: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  startDate: Date | null;
  dueDate: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  createdBy: { id: string; name: string };
  assignees: { user: { id: string; name: string; email: string } }[];
}

/** `today` = tanggal hari ini (YYYY-MM-DD) di zona waktu aplikasi, untuk menentukan isOverdue. */
export function toTaskResponse(task: TaskRow, today: string) {
  return {
    id: task.id,
    projectId: task.projectId,
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    startDate: formatDateOnly(task.startDate),
    dueDate: formatDateOnly(task.dueDate),
    completedAt: task.completedAt,
    isOverdue: isOverdue(task, today),
    assignees: task.assignees.map((a) => ({ userId: a.user.id, name: a.user.name, email: a.user.email })),
    createdBy: task.createdBy,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
  };
}