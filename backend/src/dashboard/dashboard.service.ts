import { Injectable } from '@nestjs/common';
import { Paginated } from '../common/dto/paginated';
import { daysBetweenDateOnly } from '../common/utils/date-math';
import { formatDateOnly } from '../common/utils/date-only';
import { Prisma } from '../generated/prisma/client';
import { ProjectStatus, TaskStatus } from '../generated/prisma/enums';
import { PrismaService } from '../prisma/prisma.service';
import { DUE_SOON_DAYS, dueSoonFilter, needsAttentionFilter, overdueFilter } from '../progress/deadline-filters';
import { ProgressService } from '../progress/progress.service';
import { summarizeTasks } from '../projects/policies/task-summary';
import { MyTasksQueryDto } from './dto/my-tasks-query.dto';

/** Berapa proyek dan tenggat yang ditampilkan di ringkasan dashboard (UC-017 A3). Sisanya lewat halaman daftar. */
const DASHBOARD_PROJECT_LIMIT = 10;
const DASHBOARD_DEADLINE_LIMIT = 10;

/** Kolom tugas yang dikirim ke dashboard. Sengaja tanpa deskripsi dan assignee (NFR-PERF-004). */
const TASK_BRIEF_SELECT = {
  id: true,
  title: true,
  status: true,
  priority: true,
  dueDate: true,
  project: { select: { id: true, name: true } },
} as const;

interface TaskBriefRow {
  id: string;
  title: string;
  status: TaskStatus;
  priority: string;
  dueDate: Date | null;
  project: { id: string; name: string };
}

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly progress: ProgressService,
  ) {}

  /** Tugas yang "milik saya": assignee aktif, di proyek yang masih aktif, dan saya masih anggota aktifnya. */
  private myTasksWhere(userId: string): Prisma.TaskWhereInput {
    return {
      deletedAt: null,
      assignees: { some: { userId, unassignedAt: null } },
      project: {
        status: { not: ProjectStatus.ARCHIVED },
        members: { some: { userId, status: 'ACTIVE' } },
      },
    };
  }

  private toBrief(row: TaskBriefRow, today: string) {
    const due = formatDateOnly(row.dueDate);
    const daysUntilDue = due ? daysBetweenDateOnly(today, due) : null;
    const open = row.status === 'TODO' || row.status === 'IN_PROGRESS' || row.status === 'IN_REVIEW';
    return {
      id: row.id,
      title: row.title,
      status: row.status,
      priority: row.priority,
      dueDate: due,
      isOverdue: open && daysUntilDue !== null && daysUntilDue < 0,
      daysUntilDue,
      project: row.project,
    };
  }

  // UC-017: ringkasan dashboard.
  async getDashboard(userId: string) {
    const today = this.progress.today();
    const myTasks = this.myTasksWhere(userId);
    const myProjects: Prisma.ProjectWhereInput = {
      members: { some: { userId, status: 'ACTIVE' } },
      status: { not: ProjectStatus.ARCHIVED },
    };

    const [projectCount, projectGroups, recentProjects, taskGroups, overdueCount, dueSoonCount, deadlineRows] =
      await this.prisma.$transaction([
        this.prisma.project.count({ where: myProjects }),
        this.prisma.project.groupBy({ by: ['status'], where: myProjects, _count: { _all: true } }),
        this.prisma.project.findMany({
          where: myProjects,
          orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
          take: DASHBOARD_PROJECT_LIMIT,
          select: {
            id: true,
            name: true,
            status: true,
            targetEndDate: true,
            members: { where: { userId, status: 'ACTIVE' }, select: { role: true }, take: 1 },
          },
        }),
        this.prisma.task.groupBy({ by: ['status'], where: myTasks, _count: { _all: true } }),
        this.prisma.task.count({ where: { AND: [myTasks, overdueFilter(today)] } }),
        this.prisma.task.count({ where: { AND: [myTasks, dueSoonFilter(today)] } }),
        this.prisma.task.findMany({
          where: { AND: [myTasks, needsAttentionFilter(today)] },
          orderBy: [{ dueDate: 'asc' }, { id: 'asc' }], // yang paling mendesak (terlama terlambat) di atas
          take: DASHBOARD_DEADLINE_LIMIT,
          select: TASK_BRIEF_SELECT,
        }),
      ]);

    // Progres per proyek: 2 query agregat untuk seluruh proyek yang ditampilkan.
    const progressByProject = await this.progress.getProgressForProjects(recentProjects.map((p) => p.id));

    const projectsByStatus: Record<string, number> = { PLANNING: 0, ACTIVE: 0, ON_HOLD: 0, COMPLETED: 0 };
    for (const g of projectGroups) projectsByStatus[g.status] = g._count._all;

    const taskSummary = summarizeTasks(taskGroups.map((g) => ({ status: g.status as TaskStatus, count: g._count._all })));

    return {
      projects: {
        total: projectCount,
        byStatus: projectsByStatus,
        items: recentProjects.map((p) => {
          const prog = progressByProject.get(p.id)!;
          return {
            id: p.id,
            name: p.name,
            status: p.status,
            myRole: p.members[0].role,
            targetEndDate: formatDateOnly(p.targetEndDate),
            taskTotal: prog.summary.total,
            progressPercent: prog.summary.progressPercent,
            overdueCount: prog.overdueCount,
          };
        }),
        hasMore: projectCount > recentProjects.length,
      },
      myTasks: {
        total: taskSummary.total,
        byStatus: taskSummary.byStatus,
        overdueCount,
        dueSoonCount,
        dueSoonDays: DUE_SOON_DAYS,
      },
      upcomingDeadlines: deadlineRows.map((row) => this.toBrief(row, today)),
    };
  }

  // FR-DASH-004: daftar tugas yang ditugaskan kepada saya (dengan filter dan pagination).
  async getMyTasks(userId: string, query: MyTasksQueryDto) {
    const today = this.progress.today();
    const and: Prisma.TaskWhereInput[] = [this.myTasksWhere(userId)];
    if (query.status) and.push({ status: query.status });
    if (query.projectId) and.push({ projectId: query.projectId });
    if (query.overdue) and.push(overdueFilter(today));
    const where: Prisma.TaskWhereInput = { AND: and };

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.task.count({ where }),
      this.prisma.task.findMany({
        where,
        orderBy: [{ dueDate: { sort: 'asc', nulls: 'last' } }, { id: 'asc' }],
        skip: query.skip,
        take: query.limit,
        select: TASK_BRIEF_SELECT,
      }),
    ]);

    return Paginated.of(
      rows.map((row) => this.toBrief(row, today)),
      total,
      query.page,
      query.limit,
    );
  }
}