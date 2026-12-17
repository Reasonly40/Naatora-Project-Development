import { ForbiddenException, InternalServerErrorException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BusinessException } from '../../common/exceptions/business.exception';
import { ALL_ROLES, AllowArchived, MANAGEMENT_ROLES, OWNER_ONLY, ProjectRoles } from './project-access.decorators';
import { ProjectAccessGuard } from './project-access.guard';

const PROJECT_ID = '11111111-1111-4111-8111-111111111111';

/** Controller palsu: hanya untuk membawa metadata decorator yang dibaca guard. */
class FakeController {
  @ProjectRoles(...ALL_ROLES)
  read() {}

  @ProjectRoles(...MANAGEMENT_ROLES)
  manage() {}

  @ProjectRoles(...OWNER_ONLY)
  @AllowArchived()
  restore() {}

  noRoleDeclared() {}
}

type Membership = { role: string; project: { status: string } } | null;

function build(membership: Membership) {
  const prisma = { projectMember: { findFirst: async () => membership } };
  return new ProjectAccessGuard(new Reflector(), prisma as any);
}

function context(handler: Function, opts: { method?: string; params?: Record<string, string>; user?: object | null }) {
  const request: any = {
    method: opts.method ?? 'GET',
    params: opts.params ?? { projectId: PROJECT_ID },
    user: opts.user === undefined ? { id: 'u1' } : opts.user,
  };
  return { request, ctx: { getHandler: () => handler, getClass: () => FakeController, switchToHttp: () => ({ getRequest: () => request }) } as any };
}

const member = (role: string, status = 'ACTIVE'): Membership => ({ role, project: { status } });

describe('ProjectAccessGuard', () => {
  it('route tanpa :projectId dilewati (buat proyek, daftar proyek)', async () => {
    const { ctx } = context(FakeController.prototype.read, { params: {} });
    assert.equal(await build(null).canActivate(ctx), true);
  });

  it('anggota dengan role yang cukup diizinkan, dan info akses disimpan di request', async () => {
    const { ctx, request } = context(FakeController.prototype.manage, { method: 'PATCH' });
    assert.equal(await build(member('MANAGER')).canActivate(ctx), true);
    assert.deepEqual(request.projectAccess, { projectId: PROJECT_ID, role: 'MANAGER', projectStatus: 'ACTIVE' });
  });

  it('bukan anggota (atau proyek tidak ada) → 403', async () => {
    const { ctx } = context(FakeController.prototype.read, {});
    await assert.rejects(() => build(null).canActivate(ctx), ForbiddenException);
  });

  it('role tidak cukup → 403', async () => {
    const { ctx } = context(FakeController.prototype.manage, { method: 'PATCH' });
    await assert.rejects(() => build(member('MEMBER')).canActivate(ctx), ForbiddenException);
    await assert.rejects(() => build(member('VIEWER')).canActivate(ctx), ForbiddenException);
  });

  it('proyek diarsipkan: aksi baca tetap boleh', async () => {
    const { ctx } = context(FakeController.prototype.read, { method: 'GET' });
    assert.equal(await build(member('VIEWER', 'ARCHIVED')).canActivate(ctx), true);
  });

  it('proyek diarsipkan: aksi tulis ditolak 422 PROJECT_ARCHIVED', async () => {
    const { ctx } = context(FakeController.prototype.manage, { method: 'PATCH' });
    await assert.rejects(
      () => build(member('OWNER', 'ARCHIVED')).canActivate(ctx),
      (e: unknown) => e instanceof BusinessException && e.code === 'PROJECT_ARCHIVED' && e.getStatus() === 422,
    );
  });

  it('@AllowArchived: aksi tulis pada proyek arsip diizinkan (restore)', async () => {
    const { ctx } = context(FakeController.prototype.restore, { method: 'POST' });
    assert.equal(await build(member('OWNER', 'ARCHIVED')).canActivate(ctx), true);
  });

  it('@AllowArchived tidak melewati pemeriksaan role', async () => {
    const { ctx } = context(FakeController.prototype.restore, { method: 'POST' });
    await assert.rejects(() => build(member('MANAGER', 'ARCHIVED')).canActivate(ctx), ForbiddenException);
  });

  it('gagal tertutup: route ber-:projectId tanpa @ProjectRoles ditolak', async () => {
    const { ctx } = context(FakeController.prototype.noRoleDeclared, {});
    await assert.rejects(() => build(member('OWNER')).canActivate(ctx), InternalServerErrorException);
  });

  it('projectId bukan UUID → 400 tanpa menyentuh database', async () => {
    let queried = false;
    const prisma = { projectMember: { findFirst: async () => ((queried = true), null) } };
    const guard = new ProjectAccessGuard(new Reflector(), prisma as any);
    const { ctx } = context(FakeController.prototype.read, { params: { projectId: 'abc' } });
    await assert.rejects(
      () => guard.canActivate(ctx),
      (e: unknown) => e instanceof BusinessException && e.getStatus() === 400,
    );
    assert.equal(queried, false);
  });

  it('tanpa pengguna login di request → 403 (gagal dengan aman)', async () => {
    const { ctx } = context(FakeController.prototype.read, { user: null });
    await assert.rejects(() => build(member('OWNER')).canActivate(ctx), ForbiddenException);
  });
});