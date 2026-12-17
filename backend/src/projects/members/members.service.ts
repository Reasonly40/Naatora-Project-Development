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

      const updated = await tx.projectMember.update({
        where: { id: target.id },
        data: { role: dto.role },
        include: MEMBER_INCLUDE,
      });
      return toMemberResponse(updated);
    });
  }

  // UC-011: keluarkan anggota (Owner, atau Manager untuk non-Owner).
  async remove(projectId: string, actorRole: ProjectRole, targetUserId: string) {
    await this.prisma.$transaction(async (tx) => {
      await lockProject(tx, projectId);
      const target = await this.findActiveMember(tx, projectId, targetUserId);
      assertCanRemoveMember(actorRole, target.role);
      await this.deactivate(tx, projectId, target);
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
  ) {
    if (target.role === ProjectRole.OWNER) {
      assertNotLastOwner({
        targetRole: target.role,
        nextRole: null,
        activeOwnerCount: await this.countActiveOwners(tx, projectId),
      });
    }

    const activeTasks = await tx.taskAssignee.count({
      where: {
        userId: target.userId,
        unassignedAt: null,
        task: { projectId, deletedAt: null, status: { in: OPEN_TASK_STATUSES } },
      },
    });
    if (activeTasks > 0) {
      throw new BusinessException(
        'MEMBER_HAS_ACTIVE_TASKS',
        `Member still has ${activeTasks} unfinished task(s) assigned. Reassign them first`,
        422,
        { activeTasks },
      );
    }

    await tx.projectMember.update({
      where: { id: target.id },
      data: { status: 'INACTIVE', leftAt: new Date() },
    });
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