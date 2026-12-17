"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = require("node:test");
const business_exception_1 = require("../../common/exceptions/business.exception");
const project_access_decorators_1 = require("./project-access.decorators");
const project_access_guard_1 = require("./project-access.guard");
const PROJECT_ID = '11111111-1111-4111-8111-111111111111';
class FakeController {
    read() { }
    manage() { }
    restore() { }
    noRoleDeclared() { }
}
__decorate([
    (0, project_access_decorators_1.ProjectRoles)(...project_access_decorators_1.ALL_ROLES),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], FakeController.prototype, "read", null);
__decorate([
    (0, project_access_decorators_1.ProjectRoles)(...project_access_decorators_1.MANAGEMENT_ROLES),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], FakeController.prototype, "manage", null);
__decorate([
    (0, project_access_decorators_1.ProjectRoles)(...project_access_decorators_1.OWNER_ONLY),
    (0, project_access_decorators_1.AllowArchived)(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], FakeController.prototype, "restore", null);
function build(membership) {
    const prisma = { projectMember: { findFirst: async () => membership } };
    return new project_access_guard_1.ProjectAccessGuard(new core_1.Reflector(), prisma);
}
function context(handler, opts) {
    const request = {
        method: opts.method ?? 'GET',
        params: opts.params ?? { projectId: PROJECT_ID },
        user: opts.user === undefined ? { id: 'u1' } : opts.user,
    };
    return { request, ctx: { getHandler: () => handler, getClass: () => FakeController, switchToHttp: () => ({ getRequest: () => request }) } };
}
const member = (role, status = 'ACTIVE') => ({ role, project: { status } });
(0, node_test_1.describe)('ProjectAccessGuard', () => {
    (0, node_test_1.it)('route tanpa :projectId dilewati (buat proyek, daftar proyek)', async () => {
        const { ctx } = context(FakeController.prototype.read, { params: {} });
        strict_1.default.equal(await build(null).canActivate(ctx), true);
    });
    (0, node_test_1.it)('anggota dengan role yang cukup diizinkan, dan info akses disimpan di request', async () => {
        const { ctx, request } = context(FakeController.prototype.manage, { method: 'PATCH' });
        strict_1.default.equal(await build(member('MANAGER')).canActivate(ctx), true);
        strict_1.default.deepEqual(request.projectAccess, { projectId: PROJECT_ID, role: 'MANAGER', projectStatus: 'ACTIVE' });
    });
    (0, node_test_1.it)('bukan anggota (atau proyek tidak ada) → 403', async () => {
        const { ctx } = context(FakeController.prototype.read, {});
        await strict_1.default.rejects(() => build(null).canActivate(ctx), common_1.ForbiddenException);
    });
    (0, node_test_1.it)('role tidak cukup → 403', async () => {
        const { ctx } = context(FakeController.prototype.manage, { method: 'PATCH' });
        await strict_1.default.rejects(() => build(member('MEMBER')).canActivate(ctx), common_1.ForbiddenException);
        await strict_1.default.rejects(() => build(member('VIEWER')).canActivate(ctx), common_1.ForbiddenException);
    });
    (0, node_test_1.it)('proyek diarsipkan: aksi baca tetap boleh', async () => {
        const { ctx } = context(FakeController.prototype.read, { method: 'GET' });
        strict_1.default.equal(await build(member('VIEWER', 'ARCHIVED')).canActivate(ctx), true);
    });
    (0, node_test_1.it)('proyek diarsipkan: aksi tulis ditolak 422 PROJECT_ARCHIVED', async () => {
        const { ctx } = context(FakeController.prototype.manage, { method: 'PATCH' });
        await strict_1.default.rejects(() => build(member('OWNER', 'ARCHIVED')).canActivate(ctx), (e) => e instanceof business_exception_1.BusinessException && e.code === 'PROJECT_ARCHIVED' && e.getStatus() === 422);
    });
    (0, node_test_1.it)('@AllowArchived: aksi tulis pada proyek arsip diizinkan (restore)', async () => {
        const { ctx } = context(FakeController.prototype.restore, { method: 'POST' });
        strict_1.default.equal(await build(member('OWNER', 'ARCHIVED')).canActivate(ctx), true);
    });
    (0, node_test_1.it)('@AllowArchived tidak melewati pemeriksaan role', async () => {
        const { ctx } = context(FakeController.prototype.restore, { method: 'POST' });
        await strict_1.default.rejects(() => build(member('MANAGER', 'ARCHIVED')).canActivate(ctx), common_1.ForbiddenException);
    });
    (0, node_test_1.it)('gagal tertutup: route ber-:projectId tanpa @ProjectRoles ditolak', async () => {
        const { ctx } = context(FakeController.prototype.noRoleDeclared, {});
        await strict_1.default.rejects(() => build(member('OWNER')).canActivate(ctx), common_1.InternalServerErrorException);
    });
    (0, node_test_1.it)('projectId bukan UUID → 400 tanpa menyentuh database', async () => {
        let queried = false;
        const prisma = { projectMember: { findFirst: async () => ((queried = true), null) } };
        const guard = new project_access_guard_1.ProjectAccessGuard(new core_1.Reflector(), prisma);
        const { ctx } = context(FakeController.prototype.read, { params: { projectId: 'abc' } });
        await strict_1.default.rejects(() => guard.canActivate(ctx), (e) => e instanceof business_exception_1.BusinessException && e.getStatus() === 400);
        strict_1.default.equal(queried, false);
    });
    (0, node_test_1.it)('tanpa pengguna login di request → 403 (gagal dengan aman)', async () => {
        const { ctx } = context(FakeController.prototype.read, { user: null });
        await strict_1.default.rejects(() => build(member('OWNER')).canActivate(ctx), common_1.ForbiddenException);
    });
});
//# sourceMappingURL=project-access.guard.spec.js.map