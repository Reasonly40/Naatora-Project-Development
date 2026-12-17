import { ForbiddenException } from '@nestjs/common';
import { BusinessException } from '../../common/exceptions/business.exception';
import { ProjectRole } from '../../generated/prisma/enums';

/** Hanya Owner yang boleh memberi role Owner. */
export function assertCanGrantRole(actorRole: ProjectRole, newRole: ProjectRole): void {
  if (newRole === ProjectRole.OWNER && actorRole !== ProjectRole.OWNER) {
    throw new ForbiddenException('Only an Owner can assign the Owner role');
  }
}

/** Manager tidak boleh mengeluarkan Owner. */
export function assertCanRemoveMember(actorRole: ProjectRole, targetRole: ProjectRole): void {
  if (targetRole === ProjectRole.OWNER && actorRole !== ProjectRole.OWNER) {
    throw new ForbiddenException('Only an Owner can remove an Owner');
  }
}

/**
 * Proyek harus selalu punya minimal satu Owner aktif (BR-002, BR-007).
 * nextRole = null artinya target keluar dari proyek.
 */
export function assertNotLastOwner(params: {
  targetRole: ProjectRole;
  nextRole: ProjectRole | null;
  activeOwnerCount: number;
}): void {
  const losesOwnership = params.targetRole === ProjectRole.OWNER && params.nextRole !== ProjectRole.OWNER;
  if (losesOwnership && params.activeOwnerCount <= 1) {
    throw new BusinessException(
      'LAST_OWNER_REQUIRED',
      'A project must keep at least one Owner. Promote another member to Owner first',
    );
  }
}