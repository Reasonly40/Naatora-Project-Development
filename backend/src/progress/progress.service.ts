import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { daysBetweenDateOnly } from '../common/utils/date-math';
import { formatDateOnly } from '../common/utils/date-only';
import { todayInTimezone } from '../common/utils/timezone';
import { TaskStatus } from '../generated/prisma/enums';
import { PrismaService } from '../prisma/prisma.service';
import { TaskSummary, summarizeTasks } from '../projects/policies/task-summary';
import { DUE_SOON_DAYS, OVERDUE_LIST_LIMIT, dueSoonFilter, overdueFilter } from './deadline-filters';

export interface ProjectProgressLite {
  summary: TaskSummary;
  overdueCount: number;
}

@Injectable()
export class ProgressService {
  private readonly timeZone: string;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    this.timeZone = config.get<string>('APP_TIMEZONE', 'Asia/Makassar');
    todayInTimezone(this.timeZone); // gagal cepat saat startup jika nama zona waktu salah
  }

  /** Tanggal hari ini (YYYY-MM-DD) di zona waktu aplikasi. */
  today(): string {
    return todayInTimezone(this.timeZone);
  }

  // UC-018 & BP-006: informasi progres, distribusi status, dan daftar keterlambatan satu proyek.
  async getProjectProgress(projectId: string) {
    const today = this.today();
    const base = { projectId, deletedAt: null };

    const [groups, overdueCount, dueSoonCount, overdueRows] = await this.prisma.$transaction([
      this.prisma.task.groupBy({ by: ['status'], where: base, _count: { _all: true } }),
      this.prisma.task.count({ where: { ...base, ...overdueFilter(today) } }),
      this.prisma.task.count({ where: { ...base, ...dueSoonFilter(today) } }),
      this.prisma.task.findMany({
        where: { ...base, ...overdueFilter(today) },
        orderBy: [{ dueDate: 'asc' }, { id: 'asc' }], // yang paling lama terlambat di atas
        take: OVERDUE_LIST_LIMIT,
        select: {
          id: true,
          title: true,
          status: true,
          priority: true,
          dueDate: true,
          assignees: {
            where: { unassignedAt: null },
            orderBy: { assignedAt: 'asc' },
            select: { user: { select: { id: true, name: true } } },
          },
        },
      }),
    ]);

    const summary = summarizeTasks(groups.map((g) => ({ status: g.status as TaskStatus, count: g._count._all })));

    return {
      projectId,
      total: summary.total,
      countable: summary.countable,
      doneCount: summary.byStatus.DONE,
      progressPercent: summary.progressPercent,
      byStatus: summary.byStatus,
      overdueCount,
      dueSoonCount,
      dueSoonDays: DUE_SOON_DAYS,
      overdueTasks: overdueRows.map((t) => ({
        id: t.id,
        title: t.title,
        status: t.status,
        priority: t.priority,
        dueDate: formatDateOnly(t.dueDate),
        daysOverdue: daysBetweenDateOnly(formatDateOnly(t.dueDate) as string, today),
        assignees: t.assignees.map((a) => ({ userId: a.user.id, name: a.user.name })),
      })),
      hasMoreOverdue: overdueCount > overdueRows.length,
    };
  }

  /** Ringkasan progres banyak proyek sekaligus dengan 2 query agregat (tanpa memuat tugas satu per satu). */
  async getProgressForProjects(projectIds: string[]): Promise<Map<string, ProjectProgressLite>> {
    const result = new Map<string, ProjectProgressLite>();
    if (projectIds.length === 0) return result;

    const today = this.today();
    const base = { projectId: { in: projectIds }, deletedAt: null };

    const [statusGroups, overdueGroups] = await this.prisma.$transaction([
      this.prisma.task.groupBy({ by: ['projectId', 'status'], where: base, _count: { _all: true } }),
      this.prisma.task.groupBy({ by: ['projectId'], where: { ...base, ...overdueFilter(today) }, _count: { _all: true } }),
    ]);

    const rowsByProject = new Map<string, { status: TaskStatus; count: number }[]>();
    for (const g of statusGroups) {
      const rows = rowsByProject.get(g.projectId) ?? [];
      rows.push({ status: g.status as TaskStatus, count: g._count._all });
      rowsByProject.set(g.projectId, rows);
    }
    const overdueByProject = new Map(overdueGroups.map((g) => [g.projectId, g._count._all]));

    for (const id of projectIds) {
      result.set(id, {
        summary: summarizeTasks(rowsByProject.get(id) ?? []),
        overdueCount: overdueByProject.get(id) ?? 0,
      });
    }
    return result;
  }
}