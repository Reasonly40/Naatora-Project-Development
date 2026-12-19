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
exports.ProgressController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const response_message_decorator_1 = require("../common/decorators/response-message.decorator");
const project_access_decorators_1 = require("../projects/access/project-access.decorators");
const project_access_guard_1 = require("../projects/access/project-access.guard");
const progress_service_1 = require("./progress.service");
let ProgressController = class ProgressController {
    progress;
    constructor(progress) {
        this.progress = progress;
    }
    get(projectId) {
        return this.progress.getProjectProgress(projectId);
    }
};
exports.ProgressController = ProgressController;
__decorate([
    (0, common_1.Get)(),
    (0, project_access_decorators_1.ProjectRoles)(...project_access_decorators_1.ALL_ROLES),
    (0, swagger_1.ApiOperation)({ summary: 'Progres proyek: persentase, distribusi status, dan daftar tugas terlambat' }),
    (0, response_message_decorator_1.ResponseMessage)('Project progress retrieved successfully'),
    __param(0, (0, common_1.Param)('projectId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], ProgressController.prototype, "get", null);
exports.ProgressController = ProgressController = __decorate([
    (0, swagger_1.ApiTags)('Progress'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.UseGuards)(project_access_guard_1.ProjectAccessGuard),
    (0, common_1.Controller)('projects/:projectId/progress'),
    __metadata("design:paramtypes", [progress_service_1.ProgressService])
], ProgressController);
//# sourceMappingURL=progress.controller.js.map