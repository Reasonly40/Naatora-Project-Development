import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { normalizeEmail } from '../../auth/auth.service';
import { BusinessException } from '../../common/exceptions/business.exception';
import { Prisma } from '../../generated/prisma/client';
import { ProjectRole } from '../../generated/prisma/enums';
import { PrismaService } from '../../prisma/prisma.service';
import { lockProject } from '../project-lock';
import { OPEN_TASK_STATUSES } from '../policies/project.policy';
import { assertCanGrantRole, assertCanRemoveMember, assertNotLastOwner } from '../policies/member.policy';
import { AddMemberDto } from './dto/add-member.dto';
import { UpdateMemberRoleDto } from './dto/update-member-role.dto';
import { sortMembers, toMemberResponse } from './member.mapper';

const MEMBER_INCLUDE = { user: { select: { name: true, email: true } } } as const;

@Injectable()
export class MembersService {
  constructor(private readonly prisma: PrismaService) {}

  // Daftar anggota aktif proyek.
  async list(projectId: string) {
    const members = await this.prisma.projectMember.findMany({
      where: { projectId, status: 'ACTIVE' },
      include: MEMBER_INCLUDE,
    });
    return sortMembers(members).map(toMemberResponse);
  }

  // UC-009: tambah anggota. Akun yang pernah keluar diaktifkan kembali (baris lama dipakai ulang).
  async add(projectId: string, actorRole: ProjectRole, dto: AddMemberDto) {
    assertCanGrantRole(actorRole, dto.role);

    const user = await this.prisma.user.findUnique({
      where: { email: normalizeEmail(dto.email) },
      select: { id: true, isActive: true },
    });
    if (!user || !user.isActive) {
      throw new NotFoundException('No registered user found with that email');
    }

    return this.prisma.$transaction(async (tx) => {
      await lockProject(tx, projectId);

      const existing = await tx.projectMember.findUnique({
        where: { projectId_userId: { projectId, userId: user.id } },
      });
      if (existing?.status === 'ACTIVE') {
        throw new ConflictException('User is already a member of this project');
      }

      const member = existing
        ? await tx.projectMember.update({
            where: { id: existing.id },
            data: { role: dto.role, status: 'ACTIVE', joinedAt: new Date(), leftAt: null },
            include: MEMBER_INCLUDE,
          })
        : await tx.projectMember.create({
            data: { projectId, userId: user.id, role: dto.role },
            include: MEMBER_INCLUDE,
          });
      return toMemberResponse(member);
    });
  }

  // UC-010: ubah role (Owner). Tidak boleh menghilangkan Owner terakhir.
  async changeRole(projectId: string, targetUserId: string, dto: UpdateMemberRoleDto) {
    return this.prisma.$transaction(async (tx) => {
      await lockProject(tx, projectId);

      const target = await this.findActiveMember(tx, projectId, targetUserId);
      if (target.role === dto.role) {
        return toMemberResponse(target);
      }

      if (target.role === ProjectRole.OWNER) {
        assertNotLastOwner({
          targetRole: target.role,
          nextRole: dto.role,
          activeOwnerCount: await this.countActiveOwners(tx, projectId),
        });
      }

      // Viewer tidak bisa mengerjakan tugas, jadi tidak boleh masih memegang tugas yang belum selesai.
      if (dto.role === ProjectRole.VIEWER) {
        const activeTasks = (await this.findOpenAssignedTaskIds(tx, projectId, target.userId)).length;
        if (activeTasks > 0) {
          throw new BusinessException(
            'MEMBER_HAS_ACTIVE_TASKS',
            `Member still has ${activeTasks} unfinished task(s) assigned. Reassign them before making the member a Viewer`,
            422,
            { activeTasks },
          );
        }
      }

      const updated = await tx.projectMember.update({
        where: { id: target.id },
        data: { role: dto.role },
        include: MEMBER_INCLUDE,
      });
      return toMemberResponse(updated);
    });
  }

  // UC-011: keluarkan anggota (Owner, atau Manager untuk non-Owner).
  // reassignTo (opsional): anggota yang menerima tugas-tugas belum selesai milik target.
  async remove(projectId: string, actorRole: ProjectRole, actorUserId: string, targetUserId: string, reassignTo?: string) {
    await this.prisma.$transaction(async (tx) => {
      await lockProject(tx, projectId);
      const target = await this.findActiveMember(tx, projectId, targetUserId);
      assertCanRemoveMember(actorRole, target.role);
      await this.deactivate(tx, projectId, target, { reassignTo, actorUserId });
    });
  }

  // UC-011 A2: keluar sendiri.
  async leave(projectId: string, userId: string) {
    await this.prisma.$transaction(async (tx) => {
      await lockProject(tx, projectId);
      const self = await this.findActiveMember(tx, projectId, userId);
      await this.deactivate(tx, projectId, self);
    });
  }

  /** Menonaktifkan keanggotaan. Riwayat tetap ada (baris tidak dihapus). */
  private async deactivate(
    tx: Prisma.TransactionClient,
    projectId: string,
    target: { id: string; userId: string; role: ProjectRole },
    reassign?: { reassignTo?: string; actorUserId: string },
  ) {
    if (target.role === ProjectRole.OWNER) {
      assertNotLastOwner({
        targetRole: target.role,
        nextRole: null,
        activeOwnerCount: await this.countActiveOwners(tx, projectId),
      });
    }

    const openTaskIds = await this.findOpenAssignedTaskIds(tx, projectId, target.userId);
    if (openTaskIds.length > 0) {
      if (!reassign?.reassignTo) {
        throw new BusinessException(
          'MEMBER_HAS_ACTIVE_TASKS',
          `Member still has ${openTaskIds.length} unfinished task(s) assigned. Reassign them first`,
          422,
          { activeTasks: openTaskIds.length },
        );
      }
      await this.moveAssignments(tx, projectId, openTaskIds, target.userId, reassign.reassignTo, reassign.actorUserId);
    }

    await tx.projectMember.update({
      where: { id: target.id },
      data: { status: 'INACTIVE', leftAt: new Date() },
    });
  }

  /** Id tugas belum selesai (dan belum dihapus) yang saat ini ditugaskan kepada pengguna di proyek ini. */
  private async findOpenAssignedTaskIds(tx: Prisma.TransactionClient, projectId: string, userId: string) {
    const rows = await tx.taskAssignee.findMany({
      where: {
        userId,
        unassignedAt: null,
        task: { projectId, deletedAt: null, status: { in: OPEN_TASK_STATUSES } },
      },
      select: { taskId: true },
    });
    return rows.map((r) => r.taskId);
  }

  /** Memindahkan penugasan dari satu anggota ke anggota lain pada tugas-tugas tertentu. */
  private async moveAssignments(
    tx: Prisma.TransactionClient,
    projectId: string,
    taskIds: string[],
    fromUserId: string,
    toUserId: string,
    byUserId: string,
  ) {
    if (toUserId === fromUserId) {
      throw new BusinessException('ASSIGNEE_NOT_MEMBER', 'reassignTo must be a different member', 422);
    }
    const receiver = await tx.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: toUserId } },
      select: { role: true, status: true },
    });
    if (!receiver || receiver.status !== 'ACTIVE') {
      throw new BusinessException('ASSIGNEE_NOT_MEMBER', 'reassignTo must be an active member of the project', 422);
    }
    if (receiver.role === ProjectRole.VIEWER) {
      throw new BusinessException('ASSIGNEE_NOT_MEMBER', 'Viewers cannot be assigned to tasks', 422);
    }

    const now = new Date();
    await tx.taskAssignee.updateMany({
      where: { taskId: { in: taskIds }, userId: fromUserId, unassignedAt: null },
      data: { unassignedAt: now },
    });

    const existing = await tx.taskAssignee.findMany({
      where: { taskId: { in: taskIds }, userId: toUserId },
      select: { taskId: true, unassignedAt: true },
    });
    const existingByTask = new Map(existing.map((r) => [r.taskId, r]));
    for (const taskId of taskIds) {
      const row = existingByTask.get(taskId);
      if (!row) {
        await tx.taskAssignee.create({ data: { taskId, userId: toUserId, assignedById: byUserId } });
      } else if (row.unassignedAt !== null) {
        await tx.taskAssignee.update({
          where: { taskId_userId: { taskId, userId: toUserId } },
          data: { unassignedAt: null, assignedAt: now, assignedById: byUserId },
        });
      } // sudah menjadi assignee aktif: tidak ada yang perlu dilakukan
    }
  }

  private async findActiveMember(tx: Prisma.TransactionClient, projectId: string, userId: string) {
    const member = await tx.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId } },
      include: MEMBER_INCLUDE,
    });
    if (!member || member.status !== 'ACTIVE') {
      throw new NotFoundException('Member not found in this project');
    }
    return member;
  }

  private countActiveOwners(tx: Prisma.TransactionClient, projectId: string): Promise<number> {
    return tx.projectMember.count({ where: { projectId, role: ProjectRole.OWNER, status: 'ACTIVE' } });
  }
}