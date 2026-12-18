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
exports.TasksService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const paginated_1 = require("../common/dto/paginated");
const business_exception_1 = require("../common/exceptions/business.exception");
const date_only_1 = require("../common/utils/date-only");
const timezone_1 = require("../common/utils/timezone");
const enums_1 = require("../generated/prisma/enums");
const prisma_service_1 = require("../prisma/prisma.service");
const project_lock_1 = require("../projects/project-lock");
const project_policy_1 = require("../projects/policies/project.policy");
const task_dates_policy_1 = require("./policies/task-dates.policy");
const task_status_policy_1 = require("./policies/task-status.policy");
const task_mapper_1 = require("./task.mapper");
function resolveDate(input, existing) {
    if (input === undefined)
        return existing;
    return input === null ? null : (0, date_only_1.parseDateOnly)(input);
}
let TasksService = class TasksService {
    prisma;
    timeZone;
    constructor(prisma, config) {
        this.prisma = prisma;
        this.timeZone = config.get('APP_TIMEZONE', 'Asia/Makassar');
        (0, timezone_1.todayInTimezone)(this.timeZone);
    }
    today() {
        return (0, timezone_1.todayInTimezone)(this.timeZone);
    }
    async create(projectId, actor, dto) {
        const startDate = dto.startDate ? (0, date_only_1.parseDateOnly)(dto.startDate) : null;
        const dueDate = dto.dueDate ? (0, date_only_1.parseDateOnly)(dto.dueDate) : null;
        (0, task_dates_policy_1.assertTaskDatesConsistent)(startDate, dueDate);
        const assigneeIds = dto.assigneeIds ?? [];
        const task = await this.prisma.$transaction(async (tx) => {
            if (assigneeIds.length > 0) {
                await (0, project_lock_1.lockProject)(tx, projectId);
                await this.assertAssignable(tx, projectId, assigneeIds);
            }
            return tx.task.create({
                data: {
                    projectId,
                    createdById: actor.userId,
                    title: dto.title,
                    description: dto.description ?? null,
                    priority: dto.priority ?? enums_1.TaskPriority.MEDIUM,
                    startDate,
                    dueDate,
                    assignees: { create: assigneeIds.map((userId) => ({ userId, assignedById: actor.userId })) },
                },
                select: task_mapper_1.TASK_SELECT,
            });
        });
        return (0, task_mapper_1.toTaskResponse)(task, this.today());
    }
    async list(projectId, query) {
        const today = this.today();
        const and = [];
        if (query.status)
            and.push({ status: query.status });
        if (query.priority)
            and.push({ priority: query.priority });
        if (query.search)
            and.push({ title: { contains: query.search, mode: 'insensitive' } });
        if (query.assigneeId) {
            and.push({ assignees: { some: { userId: query.assigneeId, unassignedAt: null } } });
        }
        if (query.overdue) {
            and.push({ dueDate: { lt: (0, date_only_1.parseDateOnly)(today) }, status: { in: project_policy_1.OPEN_TASK_STATUSES } });
        }
        const where = { projectId, deletedAt: null, AND: and };
        const direction = query.order;
        const primaryOrder = query.sortBy === 'dueDate' ? { dueDate: { sort: direction, nulls: 'last' } } : { [query.sortBy]: direction };
        const [total, rows] = await this.prisma.$transaction([
            this.prisma.task.count({ where }),
            this.prisma.task.findMany({
                where,
                select: task_mapper_1.TASK_SELECT,
                orderBy: [primaryOrder, { id: 'asc' }],
                skip: query.skip,
                take: query.limit,
            }),
        ]);
        return paginated_1.Paginated.of(rows.map((row) => (0, task_mapper_1.toTaskResponse)(row, today)), total, query.page, query.limit);
    }
    async getOne(taskId) {
        const task = await this.findTaskOrThrow(this.prisma, taskId);
        return (0, task_mapper_1.toTaskResponse)(task, this.today());
    }
    async update(taskId, dto) {
        const current = await this.findTaskOrThrow(this.prisma, taskId);
        const startDate = resolveDate(dto.startDate, current.startDate);
        const dueDate = resolveDate(dto.dueDate, current.dueDate);
        const data = {};
        if (dto.title !== undefined)
            data.title = dto.title;
        if (dto.description !== undefined)
            data.description = dto.description;
        if (dto.priority !== undefined)
            data.priority = dto.priority;
        if (dto.startDate !== undefined)
            data.startDate = startDate;
        if (dto.dueDate !== undefined)
            data.dueDate = dueDate;
        if (Object.keys(data).length === 0) {
            throw new business_exception_1.BusinessException('VALIDATION_ERROR', 'Provide at least one field to update', 400);
        }
        (0, task_dates_policy_1.assertTaskDatesConsistent)(startDate, dueDate);
        const task = await this.prisma.task.update({ where: { id: taskId }, data, select: task_mapper_1.TASK_SELECT });
        return (0, task_mapper_1.toTaskResponse)(task, this.today());
    }
    async changeStatus(taskId, actor, dto) {
        const task = await this.findTaskOrThrow(this.prisma, taskId);
        if (task.status === dto.status) {
            return (0, task_mapper_1.toTaskResponse)(task, this.today());
        }
        const isAssignee = task.assignees.some((a) => a.user.id === actor.userId);
        (0, task_status_policy_1.assertStatusChangeAllowed)({ from: task.status, to: dto.status, role: actor.role, isAssignee });
        const result = await this.prisma.task.updateMany({
            where: { id: taskId, status: task.status, deletedAt: null },
            data: {
                status: dto.status,
                completedAt: dto.status === enums_1.TaskStatus.DONE ? new Date() : task.status === enums_1.TaskStatus.DONE ? null : undefined,
            },
        });
        if (result.count === 0) {
            throw new common_1.ConflictException('The task status was changed by someone else. Refresh and try again');
        }
        return this.getOne(taskId);
    }
    async setAssignees(taskId, actor, dto) {
        await this.prisma.$transaction(async (tx) => {
            const task = await this.findTaskOrThrow(tx, taskId);
            await (0, project_lock_1.lockProject)(tx, task.projectId);
            await this.assertAssignable(tx, task.projectId, dto.userIds);
            const existing = await tx.taskAssignee.findMany({ where: { taskId } });
            const desired = new Set(dto.userIds);
            const now = new Date();
            const toRemove = existing.filter((row) => row.unassignedAt === null && !desired.has(row.userId));
            if (toRemove.length > 0) {
                await tx.taskAssignee.updateMany({
                    where: { taskId, userId: { in: toRemove.map((r) => r.userId) }, unassignedAt: null },
                    data: { unassignedAt: now },
                });
            }
            for (const userId of dto.userIds) {
                const row = existing.find((r) => r.userId === userId);
                if (!row) {
                    await tx.taskAssignee.create({ data: { taskId, userId, assignedById: actor.userId } });
                }
                else if (row.unassignedAt !== null) {
                    await tx.taskAssignee.update({
                        where: { taskId_userId: { taskId, userId } },
                        data: { unassignedAt: null, assignedAt: now, assignedById: actor.userId },
                    });
                }
            }
        });
        return this.getOne(taskId);
    }
    async remove(taskId) {
        const result = await this.prisma.task.updateMany({
            where: { id: taskId, deletedAt: null },
            data: { deletedAt: new Date() },
        });
        if (result.count === 0) {
            throw new common_1.NotFoundException('Task not found');
        }
    }
    async findTaskOrThrow(db, taskId) {
        const task = await db.task.findFirst({ where: { id: taskId, deletedAt: null }, select: task_mapper_1.TASK_SELECT });
        if (!task)
            throw new common_1.NotFoundException('Task not found');
        return task;
    }
    async assertAssignable(tx, projectId, userIds) {
        if (userIds.length === 0)
            return;
        const members = await tx.projectMember.findMany({
            where: { projectId, userId: { in: userIds }, status: 'ACTIVE' },
            select: { userId: true, role: true },
        });
        const memberIds = new Set(members.map((m) => m.userId));
        const notMembers = userIds.filter((id) => !memberIds.has(id));
        if (notMembers.length > 0) {
            throw new business_exception_1.BusinessException('ASSIGNEE_NOT_MEMBER', 'Assignee must be an active member of the project', 422, {
                userIds: notMembers,
            });
        }
        const viewers = members.filter((m) => m.role === enums_1.ProjectRole.VIEWER).map((m) => m.userId);
        if (viewers.length > 0) {
            throw new business_exception_1.BusinessException('ASSIGNEE_NOT_MEMBER', 'Viewers cannot be assigned to tasks', 422, {
                userIds: viewers,
            });
        }
    }
};
exports.TasksService = TasksService;
exports.TasksService = TasksService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        config_1.ConfigService])
], TasksService);
//# sourceMappingURL=tasks.service.js.map