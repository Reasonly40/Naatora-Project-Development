import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import type { AuthUser } from '../auth.types';

/** Mengambil pengguna yang sedang login. Contoh: me(@CurrentUser() user: AuthUser) */
export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): AuthUser => {
  const request = ctx.switchToHttp().getRequest<FastifyRequest>();
  return request.user as AuthUser;
});