import { ProjectRole } from '../../generated/prisma/enums';

export interface MemberRow {
  userId: string;
  role: ProjectRole;
  joinedAt: Date;
  user: { name: string; email: string };
}

export function toMemberResponse(member: MemberRow) {
  return {
    userId: member.userId,
    name: member.user.name,
    email: member.user.email,
    role: member.role,
    joinedAt: member.joinedAt,
  };
}

const ROLE_ORDER: Record<ProjectRole, number> = { OWNER: 0, MANAGER: 1, MEMBER: 2, VIEWER: 3 };

/** Urutan tampilan: Owner, Manager, Member, Viewer, lalu nama. */
export function sortMembers<T extends { role: ProjectRole; user: { name: string } }>(members: T[]): T[] {
  return [...members].sort(
    (a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || a.user.name.localeCompare(b.user.name),
  );
}