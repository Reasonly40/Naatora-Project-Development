import type { SystemRole } from '../generated/prisma/client';

/** Kolom pengguna yang boleh dikirim ke klien. passwordHash TIDAK pernah ikut. */
export const USER_PUBLIC_SELECT = {
  id: true,
  name: true,
  email: true,
  systemRole: true,
  createdAt: true,
} as const;

export interface UserResponse {
  id: string;
  name: string;
  email: string;
  systemRole: SystemRole;
  createdAt: Date;
}

export function toUserResponse(user: UserResponse): UserResponse {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    systemRole: user.systemRole,
    createdAt: user.createdAt,
  };
}