import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Paginated } from '../common/dto/paginated';
import { BusinessException } from '../common/exceptions/business.exception';
import { parseDateOnly } from '../common/utils/date-only';
import { todayInTimezone } from '../common/utils/timezone';
import { Prisma } from '../generated/prisma/client';
import { ProjectRole, TaskPriority, TaskStatus } from '../generated/prisma/enums';
import { PrismaService } from '../prisma/prisma.service';
import { lockProject } from '../projects/project-lock';
import { OPEN_TASK_STATUSES } from '../projects/policies/project.policy';
import { CreateTaskDto } from './dto/create-task.dto';
import { ListTasksQueryDto } from './dto/list-tasks-query.dto';
import { SetAssigneesDto } from './dto/set-assignees.dto';
import { UpdateTaskStatusDto } from './dto/update-task-status.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { assertTaskDatesConsistent } from './policies/task-dates.policy';
import { assertStatusChangeAllowed } from './policies/task-status.policy';
import { TASK_SELECT, toTaskResponse } from './task.mapper';

interface Actor {
  userId: string;
  role: ProjectRole;
}

/** undefined -> pakai nilai lama, null -> kosongkan, string -> tanggal baru. */
function resolveDate(input: string | null | undefined, existing: Date | null): Date | null {
  if (input === undefined) return existing;
  return input === null ? null : parseDateOnly(input);
}

@Injectable()
export class TasksService {
  private readonly timeZone: string;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    this.timeZone = config.get<string>('APP_TIMEZONE', 'Asia/Makassar');
    todayInTimezone(this.timeZone); // gagal cepat saat startup jika nama zona waktu salah
  }

  private today(): string {
    return todayInTimezone(this.timeZone);
  }

  // UC-012: buat tugas. Status awal selalu TODO.
  async create(projectId: string, actor: Actor, dto: CreateTaskDto) {
    const startDate = dto.startDate ? parseDateOnly(dto.startDate) : null;
    const dueDate = dto.dueDate ? parseDateOnly(dto.dueDate) : null;
    assertTaskDatesConsistent(startDate, dueDate);
    const assigneeIds = dto.assigneeIds ?? [];

    const task = await this.prisma.$transaction(async (tx) => {
      if (assigneeIds.length > 0) {
        await lockProject(tx, projectId); // anggota tidak boleh dikeluarkan di tengah penugasan
        await this.assertAssignable(tx, projectId, assigneeIds);
      }
      return tx.task.create({
        data: {
          projectId,
          createdById: actor.userId,
          title: dto.title,
          description: dto.description ?? null,
          priority: dto.priority ?? TaskPriority.MEDIUM,
          startDate,
          dueDate,
          assignees: { create: assigneeIds.map((userId) => ({ userId, assignedById: actor.userId })) },
        },
        select: TASK_SELECT,
      });
    });
    return toTaskResponse(task, this.today());
  }

  // FR-TASK-009 & FR-TASK-010: daftar tugas per proyek dengan filter, pencarian, urutan, dan pagination.
  async list(projectId: string, query: ListTasksQueryDto) {
    const today = this.today();
    const and: Prisma.TaskWhereInput[] = [];
    if (query.status) and.push({ status: query.status });
    if (query.priority) and.push({ priority: query.priority });
    if (query.search) and.push({ title: { contains: query.search, mode: 'insensitive' } });
    if (query.assigneeId) {
      and.push({ assignees: { some: { userId: query.assigneeId, unassignedAt: null } } });
    }
    if (query.overdue) {
      and.push({ dueDate: { lt: parseDateOnly(today) }, status: { in: OPEN_TASK_STATUSES } });
    }
    const where: Prisma.TaskWhereInput = { projectId, deletedAt: null, AND: and };

    const direction = query.order;
    const primaryOrder: Prisma.TaskOrderByWithRelationInput =
      query.sortBy === 'dueDate' ? { dueDate: { sort: direction, nulls: 'last' } } : { [query.sortBy]: direction };

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.task.count({ where }),
      this.prisma.task.findMany({
        where,
        select: TASK_SELECT,
        orderBy: [primaryOrder, { id: 'asc' }], // id sebagai pembeda agar halaman stabil
        skip: query.skip,
        take: query.limit,
      }),
    ]);

    return Paginated.of(
      rows.map((row) => toTaskResponse(row, today)),
      total,
      query.page,
      query.limit,
    );
  }

  async getOne(taskId: string) {
    const task = await this.findTaskOrThrow(this.prisma, taskId);
    return toTaskResponse(task, this.today());
  }

  // UC-013: ubah informasi tugas (Owner, Manager). Status diubah lewat changeStatus.
  async update(taskId: string, dto: UpdateTaskDto) {
    const current = await this.findTaskOrThrow(this.prisma, taskId);

    const startDate = resolveDate(dto.startDate, current.startDate);
    const dueDate = resolveDate(dto.dueDate, current.dueDate);

    const data: Prisma.TaskUpdateInput = {};
    if (dto.title !== undefined) data.title = dto.title;
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.priority !== undefined) data.priority = dto.priority;
    if (dto.startDate !== undefined) data.startDate = startDate;
    if (dto.dueDate !== undefined) data.dueDate = dueDate;

    if (Object.keys(data).length === 0) {
      throw new BusinessException('VALIDATION_ERROR', 'Provide at least one field to update', 400);
    }
    assertTaskDatesConsistent(startDate, dueDate);

    const task = await this.prisma.task.update({ where: { id: taskId }, data, select: TASK_SELECT });
    return toTaskResponse(task, this.today());
  }

  // UC-016: ubah status. Hak akses dan transisi diperiksa oleh policy.
  async changeStatus(taskId: string, actor: Actor, dto: UpdateTaskStatusDto) {
    const task = await this.findTaskOrThrow(this.prisma, taskId);
    if (task.status === dto.status) {
      return toTaskResponse(task, this.today()); // sudah di status itu: idempoten
    }

    const isAssignee = task.assignees.some((a) => a.user.id === actor.userId);
    assertStatusChangeAllowed({ from: task.status, to: dto.status, role: actor.role, isAssignee });

    // "Compare-and-set": hanya berhasil jika status belum berubah sejak dibaca (UC-016 E4).
    const result = await this.prisma.task.updateMany({
      where: { id: taskId, status: task.status, deletedAt: null },
      data: {
        status: dto.status,
        // Waktu selesai dicatat saat masuk Done, dan dikosongkan saat dibuka kembali.
        completedAt: dto.status === TaskStatus.DONE ? new Date() : task.status === TaskStatus.DONE ? null : undefined,
      },
    });
    if (result.count === 0) {
      throw new ConflictException('The task status was changed by someone else. Refresh and try again');
    }
    return this.getOne(taskId);
  }

  // UC-015: tetapkan daftar assignee (mengganti seluruh daftar). Idempoten.
  async setAssignees(taskId: string, actor: Actor, dto: SetAssigneesDto) {
    await this.prisma.$transaction(async (tx) => {
      const task = await this.findTaskOrThrow(tx, taskId);
      await lockProject(tx, task.projectId);
      await this.assertAssignable(tx, task.projectId, dto.userIds);

      const existing = await tx.taskAssignee.findMany({ where: { taskId } });
      const desired = new Set(dto.userIds);
      const now = new Date();

      const toRemove = existing.filter((row) => row.unassignedAt === null && !desired.has(row.userId));
      if (toRemove.length > 0) {
        await tx.taskAssignee.updateMany({
          where: { taskId, userId: { in: toRemove.map((r) => r.userId) }, unassignedAt: null },
          data: { unassignedAt: now },
        });
      }

      for (const userId of dto.userIds) {
        const row = existing.find((r) => r.userId === userId);
        if (!row) {
          await tx.taskAssignee.create({ data: { taskId, userId, assignedById: actor.userId } });
        } else if (row.unassignedAt !== null) {
          // Pernah ditugaskan lalu dicabut: aktifkan kembali baris yang sama (riwayat tetap satu baris).
          await tx.taskAssignee.update({
            where: { taskId_userId: { taskId, userId } },
            data: { unassignedAt: null, assignedAt: now, assignedById: actor.userId },
          });
        }
      }
    });
    return this.getOne(taskId);
  }

  // UC-014: hapus tugas (soft delete). Progres proyek dihitung dinamis, jadi otomatis ikut berubah.
  async remove(taskId: string) {
    const result = await this.prisma.task.updateMany({
      where: { id: taskId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    if (result.count === 0) {
      throw new NotFoundException('Task not found');
    }
  }

  private async findTaskOrThrow(db: Pick<PrismaService, 'task'>, taskId: string) {
    const task = await db.task.findFirst({ where: { id: taskId, deletedAt: null }, select: TASK_SELECT });
    if (!task) throw new NotFoundException('Task not found');
    return task;
  }

  /** BR-012: assignee harus anggota AKTIF proyek. Viewer tidak bisa mengerjakan tugas, jadi ditolak. */
  private async assertAssignable(tx: Prisma.TransactionClient, projectId: string, userIds: string[]) {
    if (userIds.length === 0) return;
    const members = await tx.projectMember.findMany({
      where: { projectId, userId: { in: userIds }, status: 'ACTIVE' },
      select: { userId: true, role: true },
    });

    const memberIds = new Set(members.map((m) => m.userId));
    const notMembers = userIds.filter((id) => !memberIds.has(id));
    if (notMembers.length > 0) {
      throw new BusinessException('ASSIGNEE_NOT_MEMBER', 'Assignee must be an active member of the project', 422, {
        userIds: notMembers,
      });
    }

    const viewers = members.filter((m) => m.role === ProjectRole.VIEWER).map((m) => m.userId);
    if (viewers.length > 0) {
      throw new BusinessException('ASSIGNEE_NOT_MEMBER', 'Viewers cannot be assigned to tasks', 422, {
        userIds: viewers,
      });
    }
  }
}