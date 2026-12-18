import { ForbiddenException } from '@nestjs/common';
import { BusinessException } from '../../common/exceptions/business.exception';
import { ProjectRole, TaskStatus } from '../../generated/prisma/enums';

/** Perpindahan status yang diizinkan (BR-017): dari status X boleh ke status mana saja. */
export const ALLOWED_TRANSITIONS: Record<TaskStatus, TaskStatus[]> = {
  TODO: [TaskStatus.IN_PROGRESS, TaskStatus.CANCELLED],
  IN_PROGRESS: [TaskStatus.IN_REVIEW, TaskStatus.DONE, TaskStatus.TODO, TaskStatus.CANCELLED],
  IN_REVIEW: [TaskStatus.DONE, TaskStatus.IN_PROGRESS, TaskStatus.CANCELLED],
  DONE: [TaskStatus.IN_PROGRESS], // dibuka kembali
  CANCELLED: [TaskStatus.TODO], // diaktifkan kembali
};

/**
 * Pemeriksaan berurutan:
 * 1. Siapa yang boleh mengubah status? Owner/Manager untuk semua tugas; Member hanya tugas miliknya; Viewer tidak.
 * 2. Membatalkan atau mengaktifkan kembali tugas Cancelled hanya untuk Owner/Manager.
 * 3. Apakah perpindahan statusnya valid?
 */
export function assertStatusChangeAllowed(params: {
  from: TaskStatus;
  to: TaskStatus;
  role: ProjectRole;
  isAssignee: boolean;
}): void {
  const { from, to, role, isAssignee } = params;
  const isManagement = role === ProjectRole.OWNER || role === ProjectRole.MANAGER;

  if (!isManagement) {
    if (role !== ProjectRole.MEMBER) {
      throw new ForbiddenException('Your role does not allow this action');
    }
    if (!isAssignee) {
      throw new ForbiddenException('You can only change the status of tasks assigned to you');
    }
    if (from === TaskStatus.CANCELLED || to === TaskStatus.CANCELLED) {
      throw new ForbiddenException('Only an Owner or Manager can cancel a task or reactivate a cancelled one');
    }
  }

  if (!ALLOWED_TRANSITIONS[from].includes(to)) {
    throw new BusinessException('INVALID_STATUS_TRANSITION', `Cannot change task status from ${from} to ${to}`, 422, {
      from,
      to,
      allowed: ALLOWED_TRANSITIONS[from],
    });
  }
}