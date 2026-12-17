import { ExecutionContext, SetMetadata, createParamDecorator } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { ProjectRole, ProjectStatus } from '../../generated/prisma/enums';

export const PROJECT_ROLES_KEY = 'project_roles';
export const ALLOW_ARCHIVED_KEY = 'project_allow_archived';

/** Kelompok role yang sering dipakai. */
export const ALL_ROLES: ProjectRole[] = [
  ProjectRole.OWNER,
  ProjectRole.MANAGER,
  ProjectRole.MEMBER,
  ProjectRole.VIEWER,
];
export const MANAGEMENT_ROLES: ProjectRole[] = [ProjectRole.OWNER, ProjectRole.MANAGER];
export const OWNER_ONLY: ProjectRole[] = [ProjectRole.OWNER];

/** Role proyek yang boleh memanggil endpoint ini. WAJIB ada di setiap endpoint ber-:projectId. */
export const ProjectRoles = (...roles: ProjectRole[]) => SetMetadata(PROJECT_ROLES_KEY, roles);

/** Izinkan aksi tulis walau proyek berstatus ARCHIVED (mis. restore, leave). */
export const AllowArchived = () => SetMetadata(ALLOW_ARCHIVED_KEY, true);

/** Hasil pemeriksaan akses, disimpan guard di request. */
export interface ProjectAccessInfo {
  projectId: string;
  role: ProjectRole;
  projectStatus: ProjectStatus;
}

declare module 'fastify' {
  interface FastifyRequest {
    projectAccess?: ProjectAccessInfo;
  }
}

/** Mengambil info akses proyek milik pengguna yang sedang login. */
export const CurrentProjectAccess = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): ProjectAccessInfo => {
    const request = ctx.switchToHttp().getRequest<FastifyRequest>();
    return request.projectAccess as ProjectAccessInfo;
  },
);