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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MembersController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const throttler_1 = require("@nestjs/throttler");
const current_user_decorator_1 = require("../../auth/decorators/current-user.decorator");
const response_message_decorator_1 = require("../../common/decorators/response-message.decorator");
const project_access_decorators_1 = require("../access/project-access.decorators");
const project_access_guard_1 = require("../access/project-access.guard");
const add_member_dto_1 = require("./dto/add-member.dto");
const remove_member_query_dto_1 = require("./dto/remove-member-query.dto");
const update_member_role_dto_1 = require("./dto/update-member-role.dto");
const members_service_1 = require("./members.service");
let MembersController = class MembersController {
    members;
    constructor(members) {
        this.members = members;
    }
    list(projectId) {
        return this.members.list(projectId);
    }
    add(projectId, access, dto) {
        return this.members.add(projectId, access.role, dto);
    }
    changeRole(projectId, userId, dto) {
        return this.members.changeRole(projectId, userId, dto);
    }
    async remove(projectId, userId, query, user, access) {
        await this.members.remove(projectId, access.role, user.id, userId, query.reassignTo);
        return null;
    }
    async leave(projectId, user) {
        await this.members.leave(projectId, user.id);
        return null;
    }
};
exports.MembersController = MembersController;
__decorate([
    (0, common_1.Get)('members'),
    (0, project_access_decorators_1.ProjectRoles)(...project_access_decorators_1.ALL_ROLES),
    (0, swagger_1.ApiOperation)({ summary: 'Daftar anggota aktif proyek' }),
    (0, response_message_decorator_1.ResponseMessage)('Members retrieved successfully'),
    __param(0, (0, common_1.Param)('projectId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], MembersController.prototype, "list", null);
__decorate([
    (0, common_1.Post)('members'),
    (0, project_access_decorators_1.ProjectRoles)(...project_access_decorators_1.MANAGEMENT_ROLES),
    (0, throttler_1.Throttle)({ default: { limit: 20, ttl: 60_000 } }),
    (0, swagger_1.ApiOperation)({ summary: 'Tambah anggota lewat email (Owner, Manager). Manager tidak bisa memberi role OWNER' }),
    (0, response_message_decorator_1.ResponseMessage)('Member added successfully'),
    __param(0, (0, common_1.Param)('projectId')),
    __param(1, (0, project_access_decorators_1.CurrentProjectAccess)()),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, add_member_dto_1.AddMemberDto]),
    __metadata("design:returntype", void 0)
], MembersController.prototype, "add", null);
__decorate([
    (0, common_1.Patch)('members/:userId'),
    (0, project_access_decorators_1.ProjectRoles)(...project_access_decorators_1.OWNER_ONLY),
    (0, swagger_1.ApiOperation)({ summary: 'Ubah role anggota (Owner). Tidak boleh menghilangkan Owner terakhir' }),
    (0, response_message_decorator_1.ResponseMessage)('Member role updated successfully'),
    __param(0, (0, common_1.Param)('projectId')),
    __param(1, (0, common_1.Param)('userId', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, update_member_role_dto_1.UpdateMemberRoleDto]),
    __metadata("design:returntype", void 0)
], MembersController.prototype, "changeRole", null);
__decorate([
    (0, common_1.Delete)('members/:userId'),
    (0, common_1.HttpCode)(200),
    (0, project_access_decorators_1.ProjectRoles)(...project_access_decorators_1.MANAGEMENT_ROLES),
    (0, swagger_1.ApiOperation)({
        summary: 'Keluarkan anggota (Owner; Manager untuk non-Owner). Tugas belum selesai wajib dipindahkan lewat reassignTo',
    }),
    (0, response_message_decorator_1.ResponseMessage)('Member removed successfully'),
    __param(0, (0, common_1.Param)('projectId')),
    __param(1, (0, common_1.Param)('userId', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Query)()),
    __param(3, (0, current_user_decorator_1.CurrentUser)()),
    __param(4, (0, project_access_decorators_1.CurrentProjectAccess)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, remove_member_query_dto_1.RemoveMemberQueryDto, Object, Object]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "remove", null);
__decorate([
    (0, common_1.Post)('leave'),
    (0, common_1.HttpCode)(200),
    (0, project_access_decorators_1.AllowArchived)(),
    (0, project_access_decorators_1.ProjectRoles)(...project_access_decorators_1.ALL_ROLES),
    (0, swagger_1.ApiOperation)({ summary: 'Keluar dari proyek' }),
    (0, response_message_decorator_1.ResponseMessage)('You have left the project'),
    __param(0, (0, common_1.Param)('projectId')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "leave", null);
exports.MembersController = MembersController = __decorate([
    (0, swagger_1.ApiTags)('Project Members'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.UseGuards)(project_access_guard_1.ProjectAccessGuard),
    (0, common_1.Controller)('projects/:projectId'),
    __metadata("design:paramtypes", [members_service_1.MembersService])
], MembersController);
//# sourceMappingURL=members.controller.js.map