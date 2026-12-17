import { Injectable } from '@nestjs/common';
import { BusinessException } from '../common/exceptions/business.exception';
import { Paginated } from '../common/dto/paginated';
import { parseDateOnly } from '../common/utils/date-only';
import { Prisma } from '../generated/prisma/client';
import { ProjectRole, ProjectStatus } from '../generated/prisma/enums';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { ListProjectsQueryDto } from './dto/list-projects-query.dto';
import { UpdateProjectStatusDto } from './dto/update-project-status.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { OPEN_TASK_STATUSES, assertDatesConsistent } from './policies/project.policy';
import { summarizeTasks } from './policies/task-summary';
import { PROJECT_SELECT, toProjectDetail, toProjectListItem, toProjectResponse } from './project.mapper';

/** undefined -> pakai nilai lama, null -> kosongkan, string -> tanggal baru. */
function resolveDate(input: string | null | undefined, existing: Date | null): Date | null {
  if (input === undefined) return existing;
  return input === null ? null : parseDateOnly(input);
}

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  // UC-005: Buat proyek. Proyek dan keanggotaan Owner dibuat dalam satu operasi atomik.
  async create(userId: string, dto: CreateProjectDto) {
    const startDate = dto.startDate ? parseDateOnly(dto.startDate) : null;
    const targetEndDate = dto.targetEndDate ? parseDateOnly(dto.targetEndDate) : null;
    assertDatesConsistent(startDate, targetEndDate);

    const project = await this.prisma.project.create({
      data: {
        name: dto.name,
        description: dto.description ?? null,
        startDate,
        targetEndDate,
        createdById: userId,
        // Nested write: Prisma menjalankan proyek + membership dalam satu transaksi.
        members: { create: { userId, role: ProjectRole.OWNER } },
      },
      select: PROJECT_SELECT,
    });

    return toProjectDetail(project, ProjectRole.OWNER, 1, summarizeTasks([]));
  }

  // FR-PROJ-004 & FR-PROJ-010: daftar proyek yang saya ikuti, dengan pencarian, filter, dan pagination.
  async list(userId: string, query: ListProjectsQueryDto) {
    const where: Prisma.ProjectWhereInput = {
      members: { some: { userId, status: 'ACTIVE' } },
      status: query.archived ? ProjectStatus.ARCHIVED : (query.status ?? { not: ProjectStatus.ARCHIVED }),
      ...(query.search ? { name: { contains: query.search, mode: 'insensitive' } } : {}),
    };

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.project.count({ where }),
      this.prisma.project.findMany({
        where,
        select: {
          ...PROJECT_SELECT,
          members: { where: { userId, status: 'ACTIVE' }, select: { role: true }, take: 1 },
          _count: { select: { members: { where: { status: 'ACTIVE' } } } },
        },
        orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
        skip: query.skip,
        take: query.limit,
      }),
    ]);

    const items = rows.map((row) => toProjectListItem(row, row.members[0].role, row._count.members));
    return Paginated.of(items, total, query.page, query.limit);
  }

  // UC-006 & FR-PROJ-009: detail proyek beserta ringkasan tugas.
  async getDetail(projectId: string, myRole: ProjectRole) {
    const [project, memberCount, taskGroups] = await Promise.all([
      this.prisma.project.findUniqueOrThrow({ where: { id: projectId }, select: PROJECT_SELECT }),
      this.prisma.projectMember.count({ where: { projectId, status: 'ACTIVE' } }),
      this.prisma.task.groupBy({
        by: ['status'],
        where: { projectId, deletedAt: null },
        _count: { _all: true },
      }),
    ]);

    const taskSummary = summarizeTasks(taskGroups.map((g) => ({ status: g.status, count: g._count._all })));
    return toProjectDetail(project, myRole, memberCount, taskSummary);
  }

  // UC-007: ubah informasi proyek (sebagian atau semua field).
  // Aturan nilai: undefined = jangan diubah, null = kosongkan, selain itu = nilai baru.
  async update(projectId: string, dto: UpdateProjectDto) {
    const current = await this.prisma.project.findUniqueOrThrow({
      where: { id: projectId },
      select: { startDate: true, targetEndDate: true },
    });

    const startDate = resolveDate(dto.startDate, current.startDate);
    const targetEndDate = resolveDate(dto.targetEndDate, current.targetEndDate);

    const data: Prisma.ProjectUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.startDate !== undefined) data.startDate = startDate;
    if (dto.targetEndDate !== undefined) data.targetEndDate = targetEndDate;

    if (Object.keys(data).length === 0) {
      throw new BusinessException('VALIDATION_ERROR', 'Provide at least one field to update', 400);
    }

    // Validasi memakai tanggal AKHIR (gabungan data lama dan perubahan).
    assertDatesConsistent(startDate, targetEndDate);

    const project = await this.prisma.project.update({
      where: { id: projectId },
      data,
      select: PROJECT_SELECT,
    });
    return toProjectResponse(project);
  }

  // Ubah status proyek (Owner). Menyelesaikan proyek yang masih punya tugas terbuka butuh konfirmasi (force).
  async changeStatus(projectId: string, dto: UpdateProjectStatusDto) {
    const current = await this.prisma.project.findUniqueOrThrow({
      where: { id: projectId },
      select: { status: true },
    });
    if (current.status === dto.status) {
      return this.getProjectResponse(projectId);
    }

    if (dto.status === ProjectStatus.COMPLETED && !dto.force) {
      const openTasks = await this.prisma.task.count({
        where: { projectId, deletedAt: null, status: { in: OPEN_TASK_STATUSES } },
      });
      if (openTasks > 0) {
        throw new BusinessException(
          'PROJECT_HAS_OPEN_TASKS',
          `Project still has ${openTasks} unfinished task(s). Send force=true to complete it anyway`,
          422,
          { openTasks },
        );
      }
    }

    const project = await this.prisma.project.update({
      where: { id: projectId },
      data: { status: dto.status },
      select: PROJECT_SELECT,
    });
    return toProjectResponse(project);
  }

  // UC-008: arsipkan. Data tugas dan keanggotaan tetap utuh.
  async archive(projectId: string, userId: string) {
    const current = await this.prisma.project.findUniqueOrThrow({
      where: { id: projectId },
      select: { status: true },
    });

    // "Compare-and-set": hanya berhasil jika status belum berubah sejak dibaca.
    const result = await this.prisma.project.updateMany({
      where: { id: projectId, status: current.status, NOT: { status: ProjectStatus.ARCHIVED } },
      data: {
        status: ProjectStatus.ARCHIVED,
        statusBeforeArchive: current.status,
        archivedAt: new Date(),
        archivedById: userId,
      },
    });
    if (result.count === 0) {
      throw new BusinessException('PROJECT_ARCHIVED', 'Project is already archived', 422);
    }
    return this.getProjectResponse(projectId);
  }

  // Restore: kembali ke status sebelum diarsipkan.
  async restore(projectId: string) {
    const current = await this.prisma.project.findUniqueOrThrow({
      where: { id: projectId },
      select: { status: true, statusBeforeArchive: true },
    });
    if (current.status !== ProjectStatus.ARCHIVED) {
      throw new BusinessException('PROJECT_NOT_ARCHIVED', 'Project is not archived', 422);
    }

    await this.prisma.project.updateMany({
      where: { id: projectId, status: ProjectStatus.ARCHIVED },
      data: {
        status: current.statusBeforeArchive ?? ProjectStatus.ACTIVE,
        statusBeforeArchive: null,
        archivedAt: null,
        archivedById: null,
      },
    });
    return this.getProjectResponse(projectId);
  }

  private async getProjectResponse(projectId: string) {
    const project = await this.prisma.project.findUniqueOrThrow({
      where: { id: projectId },
      select: PROJECT_SELECT,
    });
    return toProjectResponse(project);
  }
}