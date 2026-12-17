import { formatDateOnly } from '../common/utils/date-only';
import { ProjectRole, ProjectStatus } from '../generated/prisma/enums';
import { TaskSummary } from './policies/task-summary';

/** Kolom proyek yang dikirim ke klien. */
export const PROJECT_SELECT = {
  id: true,
  name: true,
  description: true,
  status: true,
  startDate: true,
  targetEndDate: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

interface ProjectRow {
  id: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  startDate: Date | null;
  targetEndDate: Date | null;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export function toProjectResponse(project: ProjectRow) {
  return {
    id: project.id,
    name: project.name,
    description: project.description,
    status: project.status,
    startDate: formatDateOnly(project.startDate),
    targetEndDate: formatDateOnly(project.targetEndDate),
    archivedAt: project.archivedAt,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
  };
}

export function toProjectListItem(project: ProjectRow, myRole: ProjectRole, memberCount: number) {
  return { ...toProjectResponse(project), myRole, memberCount };
}

export function toProjectDetail(
  project: ProjectRow,
  myRole: ProjectRole,
  memberCount: number,
  taskSummary: TaskSummary,
) {
  return { ...toProjectResponse(project), myRole, memberCount, taskSummary };
}