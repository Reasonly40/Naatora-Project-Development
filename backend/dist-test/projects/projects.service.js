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
exports.ProjectsService = void 0;
const common_1 = require("@nestjs/common");
const business_exception_1 = require("../common/exceptions/business.exception");
const paginated_1 = require("../common/dto/paginated");
const date_only_1 = require("../common/utils/date-only");
const enums_1 = require("../generated/prisma/enums");
const prisma_service_1 = require("../prisma/prisma.service");
const project_policy_1 = require("./policies/project.policy");
const task_summary_1 = require("./policies/task-summary");
const project_mapper_1 = require("./project.mapper");
function resolveDate(input, existing) {
    if (input === undefined)
        return existing;
    return input === null ? null : (0, date_only_1.parseDateOnly)(input);
}
let ProjectsService = class ProjectsService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async create(userId, dto) {
        const startDate = dto.startDate ? (0, date_only_1.parseDateOnly)(dto.startDate) : null;
        const targetEndDate = dto.targetEndDate ? (0, date_only_1.parseDateOnly)(dto.targetEndDate) : null;
        (0, project_policy_1.assertDatesConsistent)(startDate, targetEndDate);
        const project = await this.prisma.project.create({
            data: {
                name: dto.name,
                description: dto.description ?? null,
                startDate,
                targetEndDate,
                createdById: userId,
                members: { create: { userId, role: enums_1.ProjectRole.OWNER } },
            },
            select: project_mapper_1.PROJECT_SELECT,
        });
        return (0, project_mapper_1.toProjectDetail)(project, enums_1.ProjectRole.OWNER, 1, (0, task_summary_1.summarizeTasks)([]));
    }
    async list(userId, query) {
        const where = {
            members: { some: { userId, status: 'ACTIVE' } },
            status: query.archived ? enums_1.ProjectStatus.ARCHIVED : (query.status ?? { not: enums_1.ProjectStatus.ARCHIVED }),
            ...(query.search ? { name: { contains: query.search, mode: 'insensitive' } } : {}),
        };
        const [total, rows] = await this.prisma.$transaction([
            this.prisma.project.count({ where }),
            this.prisma.project.findMany({
                where,
                select: {
                    ...project_mapper_1.PROJECT_SELECT,
                    members: { where: { userId, status: 'ACTIVE' }, select: { role: true }, take: 1 },
                    _count: { select: { members: { where: { status: 'ACTIVE' } } } },
                },
                orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
                skip: query.skip,
                take: query.limit,
            }),
        ]);
        const items = rows.map((row) => (0, project_mapper_1.toProjectListItem)(row, row.members[0].role, row._count.members));
        return paginated_1.Paginated.of(items, total, query.page, query.limit);
    }
    async getDetail(projectId, myRole) {
        const [project, memberCount, taskGroups] = await Promise.all([
            this.prisma.project.findUniqueOrThrow({ where: { id: projectId }, select: project_mapper_1.PROJECT_SELECT }),
            this.prisma.projectMember.count({ where: { projectId, status: 'ACTIVE' } }),
            this.prisma.task.groupBy({
                by: ['status'],
                where: { projectId, deletedAt: null },
                _count: { _all: true },
            }),
        ]);
        const taskSummary = (0, task_summary_1.summarizeTasks)(taskGroups.map((g) => ({ status: g.status, count: g._count._all })));
        return (0, project_mapper_1.toProjectDetail)(project, myRole, memberCount, taskSummary);
    }
    async update(projectId, dto) {
        const current = await this.prisma.project.findUniqueOrThrow({
            where: { id: projectId },
            select: { startDate: true, targetEndDate: true },
        });
        const startDate = resolveDate(dto.startDate, current.startDate);
        const targetEndDate = resolveDate(dto.targetEndDate, current.targetEndDate);
        const data = {};
        if (dto.name !== undefined)
            data.name = dto.name;
        if (dto.description !== undefined)
            data.description = dto.description;
        if (dto.startDate !== undefined)
            data.startDate = startDate;
        if (dto.targetEndDate !== undefined)
            data.targetEndDate = targetEndDate;
        if (Object.keys(data).length === 0) {
            throw new business_exception_1.BusinessException('VALIDATION_ERROR', 'Provide at least one field to update', 400);
        }
        (0, project_policy_1.assertDatesConsistent)(startDate, targetEndDate);
        const project = await this.prisma.project.update({
            where: { id: projectId },
            data,
            select: project_mapper_1.PROJECT_SELECT,
        });
        return (0, project_mapper_1.toProjectResponse)(project);
    }
    async changeStatus(projectId, dto) {
        const current = await this.prisma.project.findUniqueOrThrow({
            where: { id: projectId },
            select: { status: true },
        });
        if (current.status === dto.status) {
            return this.getProjectResponse(projectId);
        }
        if (dto.status === enums_1.ProjectStatus.COMPLETED && !dto.force) {
            const openTasks = await this.prisma.task.count({
                where: { projectId, deletedAt: null, status: { in: project_policy_1.OPEN_TASK_STATUSES } },
            });
            if (openTasks > 0) {
                throw new business_exception_1.BusinessException('PROJECT_HAS_OPEN_TASKS', `Project still has ${openTasks} unfinished task(s). Send force=true to complete it anyway`, 422, { openTasks });
            }
        }
        const project = await this.prisma.project.update({
            where: { id: projectId },
            data: { status: dto.status },
            select: project_mapper_1.PROJECT_SELECT,
        });
        return (0, project_mapper_1.toProjectResponse)(project);
    }
    async archive(projectId, userId) {
        const current = await this.prisma.project.findUniqueOrThrow({
            where: { id: projectId },
            select: { status: true },
        });
        const result = await this.prisma.project.updateMany({
            where: { id: projectId, status: current.status, NOT: { status: enums_1.ProjectStatus.ARCHIVED } },
            data: {
                status: enums_1.ProjectStatus.ARCHIVED,
                statusBeforeArchive: current.status,
                archivedAt: new Date(),
                archivedById: userId,
            },
        });
        if (result.count === 0) {
            throw new business_exception_1.BusinessException('PROJECT_ARCHIVED', 'Project is already archived', 422);
        }
        return this.getProjectResponse(projectId);
    }
    async restore(projectId) {
        const current = await this.prisma.project.findUniqueOrThrow({
            where: { id: projectId },
            select: { status: true, statusBeforeArchive: true },
        });
        if (current.status !== enums_1.ProjectStatus.ARCHIVED) {
            throw new business_exception_1.BusinessException('PROJECT_NOT_ARCHIVED', 'Project is not archived', 422);
        }
        await this.prisma.project.updateMany({
            where: { id: projectId, status: enums_1.ProjectStatus.ARCHIVED },
            data: {
                status: current.statusBeforeArchive ?? enums_1.ProjectStatus.ACTIVE,
                statusBeforeArchive: null,
                archivedAt: null,
                archivedById: null,
            },
        });
        return this.getProjectResponse(projectId);
    }
    async getProjectResponse(projectId) {
        const project = await this.prisma.project.findUniqueOrThrow({
            where: { id: projectId },
            select: project_mapper_1.PROJECT_SELECT,
        });
        return (0, project_mapper_1.toProjectResponse)(project);
    }
};
exports.ProjectsService = ProjectsService;
exports.ProjectsService = ProjectsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], ProjectsService);
//# sourceMappingURL=projects.service.js.map