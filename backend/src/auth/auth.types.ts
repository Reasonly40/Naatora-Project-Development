import type { SystemRole } from '../generated/prisma/client';

/** Isi access token (JWT). */
export interface JwtPayload {
  sub: string; // id pengguna
  role: SystemRole;
}

/** Pengguna yang sudah terautentikasi, tersedia di request.user. */
export interface AuthUser {
  id: string;
  systemRole: SystemRole;
}

declare module 'fastify' {
  interface FastifyRequest {
    user?: AuthUser;
  }
}