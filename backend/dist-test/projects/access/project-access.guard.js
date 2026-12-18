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
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProjectAccessGuard = void 0;
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const class_validator_1 = require("class-validator");
const business_exception_1 = require("../../common/exceptions/business.exception");
const enums_1 = require("../../generated/prisma/enums");
const prisma_service_1 = require("../../prisma/prisma.service");
const project_access_decorators_1 = require("./project-access.decorators");
let ProjectAccessGuard = class ProjectAccessGuard {
    reflector;
    prisma;
    constructor(reflector, prisma) {
        this.reflector = reflector;
        this.prisma = prisma;
    }
    async canActivate(context) {
        const request = context.switchToHttp().getRequest();
        const params = (request.params ?? {});
        if (!params.projectId && !params.taskId)
            return true;
        const user = request.user;
        if (!user) {
            throw new common_1.ForbiddenException('You do not have permission to access this project');
        }
        const allowedRoles = this.reflector.get(project_access_decorators_1.PROJECT_ROLES_KEY, context.getHandler());
        if (!allowedRoles || allowedRoles.length === 0) {
            throw new common_1.InternalServerErrorException('Route is missing @ProjectRoles()');
        }
        const projectId = params.projectId ?? (await this.resolveProjectIdFromTask(params.taskId));
        if (!(0, class_validator_1.isUUID)(projectId)) {
            throw new business_exception_1.BusinessException('VALIDATION_ERROR', 'Invalid project id', 400);
        }
        const membership = await this.prisma.projectMember.findFirst({
            where: { projectId, userId: user.id, status: 'ACTIVE' },
            select: { role: true, project: { select: { status: true } } },
        });
        if (!membership) {
            throw new common_1.ForbiddenException('You do not have permission to access this project');
        }
        if (!allowedRoles.includes(membership.role)) {
            throw new common_1.ForbiddenException('Your role does not allow this action');
        }
        const allowArchived = this.reflector.get(project_access_decorators_1.ALLOW_ARCHIVED_KEY, context.getHandler());
        const isWrite = request.method !== 'GET' && request.method !== 'HEAD';
        if (isWrite && !allowArchived && membership.project.status === enums_1.ProjectStatus.ARCHIVED) {
            throw new business_exception_1.BusinessException('PROJECT_ARCHIVED', 'Project is archived and read-only', 422);
        }
        request.projectAccess = {
            projectId,
            role: membership.role,
            projectStatus: membership.project.status,
        };
        return true;
    }
    async resolveProjectIdFromTask(taskId) {
        if (!(0, class_validator_1.isUUID)(taskId)) {
            throw new business_exception_1.BusinessException('VALIDATION_ERROR', 'Invalid task id', 400);
        }
        const task = await this.prisma.task.findUnique({ where: { id: taskId }, select: { projectId: true } });
        if (!task) {
            throw new common_1.ForbiddenException('You do not have permission to access this project');
        }
        return task.projectId;
    }
};
exports.ProjectAccessGuard = ProjectAccessGuard;
exports.ProjectAccessGuard = ProjectAccessGuard = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [core_1.Reflector,
        prisma_service_1.PrismaService])
], ProjectAccessGuard);
//# sourceMappingURL=project-access.guard.js.map