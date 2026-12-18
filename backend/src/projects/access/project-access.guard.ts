import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { isUUID } from 'class-validator';
import type { FastifyRequest } from 'fastify';
import { BusinessException } from '../../common/exceptions/business.exception';
import { ProjectRole, ProjectStatus } from '../../generated/prisma/enums';
import { PrismaService } from '../../prisma/prisma.service';
import { ALLOW_ARCHIVED_KEY, PROJECT_ROLES_KEY } from './project-access.decorators';

/**
 * Penjaga akses tingkat proyek (BR-005, BR-006). Berlaku pada route yang memiliki :projectId atau :taskId
 * (untuk :taskId, proyeknya dicari dari tugas tersebut).
 * Urutan pemeriksaan: UUID valid -> anggota aktif -> role cukup -> proyek tidak diarsipkan (untuk aksi tulis).
 * Pengguna yang bukan anggota selalu mendapat 403, termasuk untuk proyek yang tidak ada,
 * supaya keberadaan proyek tidak bisa ditebak.
 */
@Injectable()
export class ProjectAccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<FastifyRequest>();
    const params = (request.params ?? {}) as Record<string, string | undefined>;

    // Route tanpa :projectId maupun :taskId (buat proyek, daftar proyek) bukan urusan guard ini.
    if (!params.projectId && !params.taskId) return true;

    const user = request.user;
    if (!user) {
      // Seharusnya mustahil: JwtAuthGuard berjalan lebih dulu. Gagal dengan aman.
      throw new ForbiddenException('You do not have permission to access this project');
    }

    // Gagal tertutup: endpoint ber-:projectId tanpa @ProjectRoles dianggap kesalahan pemrograman.
    const allowedRoles = this.reflector.get<ProjectRole[] | undefined>(PROJECT_ROLES_KEY, context.getHandler());
    if (!allowedRoles || allowedRoles.length === 0) {
      throw new InternalServerErrorException('Route is missing @ProjectRoles()');
    }

    const projectId = params.projectId ?? (await this.resolveProjectIdFromTask(params.taskId as string));
    if (!isUUID(projectId)) {
      throw new BusinessException('VALIDATION_ERROR', 'Invalid project id', 400);
    }

    const membership = await this.prisma.projectMember.findFirst({
      where: { projectId, userId: user.id, status: 'ACTIVE' },
      select: { role: true, project: { select: { status: true } } },
    });
    if (!membership) {
      throw new ForbiddenException('You do not have permission to access this project');
    }
    if (!allowedRoles.includes(membership.role)) {
      throw new ForbiddenException('Your role does not allow this action');
    }

    const allowArchived = this.reflector.get<boolean | undefined>(ALLOW_ARCHIVED_KEY, context.getHandler());
    const isWrite = request.method !== 'GET' && request.method !== 'HEAD';
    if (isWrite && !allowArchived && membership.project.status === ProjectStatus.ARCHIVED) {
      throw new BusinessException('PROJECT_ARCHIVED', 'Project is archived and read-only', 422);
    }

    request.projectAccess = {
      projectId,
      role: membership.role,
      projectStatus: membership.project.status,
    };
    return true;
  }

  /**
   * Route /tasks/:taskId tidak membawa id proyek, jadi dicari dari tugasnya.
   * Tugas yang tidak ada diperlakukan sama seperti non-anggota (403) agar keberadaannya tidak bocor.
   * Tugas yang sudah dihapus (soft delete) tetap ditemukan di sini; 404-nya dijawab oleh service.
   */
  private async resolveProjectIdFromTask(taskId: string): Promise<string> {
    if (!isUUID(taskId)) {
      throw new BusinessException('VALIDATION_ERROR', 'Invalid task id', 400);
    }
    const task = await this.prisma.task.findUnique({ where: { id: taskId }, select: { projectId: true } });
    if (!task) {
      throw new ForbiddenException('You do not have permission to access this project');
    }
    return task.projectId;
  }
}