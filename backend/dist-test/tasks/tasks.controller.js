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
exports.TasksController = exports.ProjectTasksController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const current_user_decorator_1 = require("../auth/decorators/current-user.decorator");
const response_message_decorator_1 = require("../common/decorators/response-message.decorator");
const project_access_decorators_1 = require("../projects/access/project-access.decorators");
const project_access_guard_1 = require("../projects/access/project-access.guard");
const enums_1 = require("../generated/prisma/enums");
const create_task_dto_1 = require("./dto/create-task.dto");
const list_tasks_query_dto_1 = require("./dto/list-tasks-query.dto");
const set_assignees_dto_1 = require("./dto/set-assignees.dto");
const update_task_status_dto_1 = require("./dto/update-task-status.dto");
const update_task_dto_1 = require("./dto/update-task.dto");
const tasks_service_1 = require("./tasks.service");
let ProjectTasksController = class ProjectTasksController {
    tasks;
    constructor(tasks) {
        this.tasks = tasks;
    }
    list(projectId, query) {
        return this.tasks.list(projectId, query);
    }
    create(projectId, user, access, dto) {
        return this.tasks.create(projectId, { userId: user.id, role: access.role }, dto);
    }
};
exports.ProjectTasksController = ProjectTasksController;
__decorate([
    (0, common_1.Get)(),
    (0, project_access_decorators_1.ProjectRoles)(...project_access_decorators_1.ALL_ROLES),
    (0, swagger_1.ApiOperation)({ summary: 'Daftar tugas proyek (filter, cari, urutkan, pagination)' }),
    (0, response_message_decorator_1.ResponseMessage)('Tasks retrieved successfully'),
    __param(0, (0, common_1.Param)('projectId')),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, list_tasks_query_dto_1.ListTasksQueryDto]),
    __metadata("design:returntype", void 0)
], ProjectTasksController.prototype, "list", null);
__decorate([
    (0, common_1.Post)(),
    (0, project_access_decorators_1.ProjectRoles)(...project_access_decorators_1.MANAGEMENT_ROLES),
    (0, swagger_1.ApiOperation)({ summary: 'Buat tugas (Owner, Manager). Status awal TODO' }),
    (0, response_message_decorator_1.ResponseMessage)('Task created successfully'),
    __param(0, (0, common_1.Param)('projectId')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, project_access_decorators_1.CurrentProjectAccess)()),
    __param(3, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, create_task_dto_1.CreateTaskDto]),
    __metadata("design:returntype", void 0)
], ProjectTasksController.prototype, "create", null);
exports.ProjectTasksController = ProjectTasksController = __decorate([
    (0, swagger_1.ApiTags)('Tasks'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.UseGuards)(project_access_guard_1.ProjectAccessGuard),
    (0, common_1.Controller)('projects/:projectId/tasks'),
    __metadata("design:paramtypes", [tasks_service_1.TasksService])
], ProjectTasksController);
let TasksController = class TasksController {
    tasks;
    constructor(tasks) {
        this.tasks = tasks;
    }
    detail(taskId) {
        return this.tasks.getOne(taskId);
    }
    update(taskId, dto) {
        return this.tasks.update(taskId, dto);
    }
    changeStatus(taskId, user, access, dto) {
        return this.tasks.changeStatus(taskId, { userId: user.id, role: access.role }, dto);
    }
    setAssignees(taskId, user, access, dto) {
        return this.tasks.setAssignees(taskId, { userId: user.id, role: access.role }, dto);
    }
    async remove(taskId) {
        await this.tasks.remove(taskId);
        return null;
    }
};
exports.TasksController = TasksController;
__decorate([
    (0, common_1.Get)(),
    (0, project_access_decorators_1.ProjectRoles)(...project_access_decorators_1.ALL_ROLES),
    (0, swagger_1.ApiOperation)({ summary: 'Detail tugas' }),
    (0, response_message_decorator_1.ResponseMessage)('Task retrieved successfully'),
    __param(0, (0, common_1.Param)('taskId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], TasksController.prototype, "detail", null);
__decorate([
    (0, common_1.Patch)(),
    (0, project_access_decorators_1.ProjectRoles)(...project_access_decorators_1.MANAGEMENT_ROLES),
    (0, swagger_1.ApiOperation)({ summary: 'Ubah informasi tugas (Owner, Manager)' }),
    (0, response_message_decorator_1.ResponseMessage)('Task updated successfully'),
    __param(0, (0, common_1.Param)('taskId')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, update_task_dto_1.UpdateTaskDto]),
    __metadata("design:returntype", void 0)
], TasksController.prototype, "update", null);
__decorate([
    (0, common_1.Patch)('status'),
    (0, project_access_decorators_1.ProjectRoles)(enums_1.ProjectRole.OWNER, enums_1.ProjectRole.MANAGER, enums_1.ProjectRole.MEMBER),
    (0, swagger_1.ApiOperation)({ summary: 'Ubah status tugas. Member hanya untuk tugas miliknya, dan tidak bisa membatalkan' }),
    (0, response_message_decorator_1.ResponseMessage)('Task status updated successfully'),
    __param(0, (0, common_1.Param)('taskId')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, project_access_decorators_1.CurrentProjectAccess)()),
    __param(3, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, update_task_status_dto_1.UpdateTaskStatusDto]),
    __metadata("design:returntype", void 0)
], TasksController.prototype, "changeStatus", null);
__decorate([
    (0, common_1.Put)('assignees'),
    (0, project_access_decorators_1.ProjectRoles)(...project_access_decorators_1.MANAGEMENT_ROLES),
    (0, swagger_1.ApiOperation)({ summary: 'Tetapkan daftar assignee (mengganti seluruh daftar)' }),
    (0, response_message_decorator_1.ResponseMessage)('Task assignees updated successfully'),
    __param(0, (0, common_1.Param)('taskId')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, project_access_decorators_1.CurrentProjectAccess)()),
    __param(3, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, set_assignees_dto_1.SetAssigneesDto]),
    __metadata("design:returntype", void 0)
], TasksController.prototype, "setAssignees", null);
__decorate([
    (0, common_1.Delete)(),
    (0, common_1.HttpCode)(200),
    (0, project_access_decorators_1.ProjectRoles)(...project_access_decorators_1.MANAGEMENT_ROLES),
    (0, swagger_1.ApiOperation)({ summary: 'Hapus tugas (soft delete)' }),
    (0, response_message_decorator_1.ResponseMessage)('Task deleted successfully'),
    __param(0, (0, common_1.Param)('taskId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], TasksController.prototype, "remove", null);
exports.TasksController = TasksController = __decorate([
    (0, swagger_1.ApiTags)('Tasks'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.UseGuards)(project_access_guard_1.ProjectAccessGuard),
    (0, common_1.Controller)('tasks/:taskId'),
    __metadata("design:paramtypes", [tasks_service_1.TasksService])
], TasksController);
//# sourceMappingURL=tasks.controller.js.map