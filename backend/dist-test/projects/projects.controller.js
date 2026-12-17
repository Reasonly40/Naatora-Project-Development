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
exports.ProjectsController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const current_user_decorator_1 = require("../auth/decorators/current-user.decorator");
const response_message_decorator_1 = require("../common/decorators/response-message.decorator");
const project_access_decorators_1 = require("./access/project-access.decorators");
const project_access_guard_1 = require("./access/project-access.guard");
const create_project_dto_1 = require("./dto/create-project.dto");
const list_projects_query_dto_1 = require("./dto/list-projects-query.dto");
const update_project_status_dto_1 = require("./dto/update-project-status.dto");
const update_project_dto_1 = require("./dto/update-project.dto");
const projects_service_1 = require("./projects.service");
let ProjectsController = class ProjectsController {
    projects;
    constructor(projects) {
        this.projects = projects;
    }
    create(user, dto) {
        return this.projects.create(user.id, dto);
    }
    list(user, query) {
        return this.projects.list(user.id, query);
    }
    detail(projectId, access) {
        return this.projects.getDetail(projectId, access.role);
    }
    update(projectId, dto) {
        return this.projects.update(projectId, dto);
    }
    changeStatus(projectId, dto) {
        return this.projects.changeStatus(projectId, dto);
    }
    archive(projectId, user) {
        return this.projects.archive(projectId, user.id);
    }
    restore(projectId) {
        return this.projects.restore(projectId);
    }
};
exports.ProjectsController = ProjectsController;
__decorate([
    (0, common_1.Post)(),
    (0, swagger_1.ApiOperation)({ summary: 'Buat proyek. Pembuat otomatis menjadi Owner' }),
    (0, response_message_decorator_1.ResponseMessage)('Project created successfully'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, create_project_dto_1.CreateProjectDto]),
    __metadata("design:returntype", void 0)
], ProjectsController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(),
    (0, swagger_1.ApiOperation)({ summary: 'Daftar proyek yang saya ikuti (cari, filter, pagination)' }),
    (0, response_message_decorator_1.ResponseMessage)('Projects retrieved successfully'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, list_projects_query_dto_1.ListProjectsQueryDto]),
    __metadata("design:returntype", void 0)
], ProjectsController.prototype, "list", null);
__decorate([
    (0, common_1.Get)(':projectId'),
    (0, project_access_decorators_1.ProjectRoles)(...project_access_decorators_1.ALL_ROLES),
    (0, swagger_1.ApiOperation)({ summary: 'Detail proyek beserta ringkasan tugas' }),
    (0, response_message_decorator_1.ResponseMessage)('Project retrieved successfully'),
    __param(0, (0, common_1.Param)('projectId')),
    __param(1, (0, project_access_decorators_1.CurrentProjectAccess)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], ProjectsController.prototype, "detail", null);
__decorate([
    (0, common_1.Patch)(':projectId'),
    (0, project_access_decorators_1.ProjectRoles)(...project_access_decorators_1.MANAGEMENT_ROLES),
    (0, swagger_1.ApiOperation)({ summary: 'Ubah informasi proyek (Owner, Manager)' }),
    (0, response_message_decorator_1.ResponseMessage)('Project updated successfully'),
    __param(0, (0, common_1.Param)('projectId')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, update_project_dto_1.UpdateProjectDto]),
    __metadata("design:returntype", void 0)
], ProjectsController.prototype, "update", null);
__decorate([
    (0, common_1.Patch)(':projectId/status'),
    (0, project_access_decorators_1.ProjectRoles)(...project_access_decorators_1.OWNER_ONLY),
    (0, swagger_1.ApiOperation)({ summary: 'Ubah status proyek (Owner)' }),
    (0, response_message_decorator_1.ResponseMessage)('Project status updated successfully'),
    __param(0, (0, common_1.Param)('projectId')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, update_project_status_dto_1.UpdateProjectStatusDto]),
    __metadata("design:returntype", void 0)
], ProjectsController.prototype, "changeStatus", null);
__decorate([
    (0, common_1.Post)(':projectId/archive'),
    (0, common_1.HttpCode)(200),
    (0, project_access_decorators_1.ProjectRoles)(...project_access_decorators_1.OWNER_ONLY),
    (0, swagger_1.ApiOperation)({ summary: 'Arsipkan proyek (Owner)' }),
    (0, response_message_decorator_1.ResponseMessage)('Project archived successfully'),
    __param(0, (0, common_1.Param)('projectId')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], ProjectsController.prototype, "archive", null);
__decorate([
    (0, common_1.Post)(':projectId/restore'),
    (0, common_1.HttpCode)(200),
    (0, project_access_decorators_1.AllowArchived)(),
    (0, project_access_decorators_1.ProjectRoles)(...project_access_decorators_1.OWNER_ONLY),
    (0, swagger_1.ApiOperation)({ summary: 'Pulihkan proyek yang diarsipkan (Owner)' }),
    (0, response_message_decorator_1.ResponseMessage)('Project restored successfully'),
    __param(0, (0, common_1.Param)('projectId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], ProjectsController.prototype, "restore", null);
exports.ProjectsController = ProjectsController = __decorate([
    (0, swagger_1.ApiTags)('Projects'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.UseGuards)(project_access_guard_1.ProjectAccessGuard),
    (0, common_1.Controller)('projects'),
    __metadata("design:paramtypes", [projects_service_1.ProjectsService])
], ProjectsController);
//# sourceMappingURL=projects.controller.js.map