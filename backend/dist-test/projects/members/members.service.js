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
exports.MembersService = void 0;
const common_1 = require("@nestjs/common");
const auth_service_1 = require("../../auth/auth.service");
const business_exception_1 = require("../../common/exceptions/business.exception");
const enums_1 = require("../../generated/prisma/enums");
const prisma_service_1 = require("../../prisma/prisma.service");
const project_lock_1 = require("../project-lock");
const project_policy_1 = require("../policies/project.policy");
const member_policy_1 = require("../policies/member.policy");
const member_mapper_1 = require("./member.mapper");
const MEMBER_INCLUDE = { user: { select: { name: true, email: true } } };
let MembersService = class MembersService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async list(projectId) {
        const members = await this.prisma.projectMember.findMany({
            where: { projectId, status: 'ACTIVE' },
            include: MEMBER_INCLUDE,
        });
        return (0, member_mapper_1.sortMembers)(members).map(member_mapper_1.toMemberResponse);
    }
    async add(projectId, actorRole, dto) {
        (0, member_policy_1.assertCanGrantRole)(actorRole, dto.role);
        const user = await this.prisma.user.findUnique({
            where: { email: (0, auth_service_1.normalizeEmail)(dto.email) },
            select: { id: true, isActive: true },
        });
        if (!user || !user.isActive) {
            throw new common_1.NotFoundException('No registered user found with that email');
        }
        return this.prisma.$transaction(async (tx) => {
            await (0, project_lock_1.lockProject)(tx, projectId);
            const existing = await tx.projectMember.findUnique({
                where: { projectId_userId: { projectId, userId: user.id } },
            });
            if (existing?.status === 'ACTIVE') {
                throw new common_1.ConflictException('User is already a member of this project');
            }
            const member = existing
                ? await tx.projectMember.update({
                    where: { id: existing.id },
                    data: { role: dto.role, status: 'ACTIVE', joinedAt: new Date(), leftAt: null },
                    include: MEMBER_INCLUDE,
                })
                : await tx.projectMember.create({
                    data: { projectId, userId: user.id, role: dto.role },
                    include: MEMBER_INCLUDE,
                });
            return (0, member_mapper_1.toMemberResponse)(member);
        });
    }
    async changeRole(projectId, targetUserId, dto) {
        return this.prisma.$transaction(async (tx) => {
            await (0, project_lock_1.lockProject)(tx, projectId);
            const target = await this.findActiveMember(tx, projectId, targetUserId);
            if (target.role === dto.role) {
                return (0, member_mapper_1.toMemberResponse)(target);
            }
            if (target.role === enums_1.ProjectRole.OWNER) {
                (0, member_policy_1.assertNotLastOwner)({
                    targetRole: target.role,
                    nextRole: dto.role,
                    activeOwnerCount: await this.countActiveOwners(tx, projectId),
                });
            }
            if (dto.role === enums_1.ProjectRole.VIEWER) {
                const activeTasks = (await this.findOpenAssignedTaskIds(tx, projectId, target.userId)).length;
                if (activeTasks > 0) {
                    throw new business_exception_1.BusinessException('MEMBER_HAS_ACTIVE_TASKS', `Member still has ${activeTasks} unfinished task(s) assigned. Reassign them before making the member a Viewer`, 422, { activeTasks });
                }
            }
            const updated = await tx.projectMember.update({
                where: { id: target.id },
                data: { role: dto.role },
                include: MEMBER_INCLUDE,
            });
            return (0, member_mapper_1.toMemberResponse)(updated);
        });
    }
    async remove(projectId, actorRole, actorUserId, targetUserId, reassignTo) {
        await this.prisma.$transaction(async (tx) => {
            await (0, project_lock_1.lockProject)(tx, projectId);
            const target = await this.findActiveMember(tx, projectId, targetUserId);
            (0, member_policy_1.assertCanRemoveMember)(actorRole, target.role);
            await this.deactivate(tx, projectId, target, { reassignTo, actorUserId });
        });
    }
    async leave(projectId, userId) {
        await this.prisma.$transaction(async (tx) => {
            await (0, project_lock_1.lockProject)(tx, projectId);
            const self = await this.findActiveMember(tx, projectId, userId);
            await this.deactivate(tx, projectId, self);
        });
    }
    async deactivate(tx, projectId, target, reassign) {
        if (target.role === enums_1.ProjectRole.OWNER) {
            (0, member_policy_1.assertNotLastOwner)({
                targetRole: target.role,
                nextRole: null,
                activeOwnerCount: await this.countActiveOwners(tx, projectId),
            });
        }
        const openTaskIds = await this.findOpenAssignedTaskIds(tx, projectId, target.userId);
        if (openTaskIds.length > 0) {
            if (!reassign?.reassignTo) {
                throw new business_exception_1.BusinessException('MEMBER_HAS_ACTIVE_TASKS', `Member still has ${openTaskIds.length} unfinished task(s) assigned. Reassign them first`, 422, { activeTasks: openTaskIds.length });
            }
            await this.moveAssignments(tx, projectId, openTaskIds, target.userId, reassign.reassignTo, reassign.actorUserId);
        }
        await tx.projectMember.update({
            where: { id: target.id },
            data: { status: 'INACTIVE', leftAt: new Date() },
        });
    }
    async findOpenAssignedTaskIds(tx, projectId, userId) {
        const rows = await tx.taskAssignee.findMany({
            where: {
                userId,
                unassignedAt: null,
                task: { projectId, deletedAt: null, status: { in: project_policy_1.OPEN_TASK_STATUSES } },
            },
            select: { taskId: true },
        });
        return rows.map((r) => r.taskId);
    }
    async moveAssignments(tx, projectId, taskIds, fromUserId, toUserId, byUserId) {
        if (toUserId === fromUserId) {
            throw new business_exception_1.BusinessException('ASSIGNEE_NOT_MEMBER', 'reassignTo must be a different member', 422);
        }
        const receiver = await tx.projectMember.findUnique({
            where: { projectId_userId: { projectId, userId: toUserId } },
            select: { role: true, status: true },
        });
        if (!receiver || receiver.status !== 'ACTIVE') {
            throw new business_exception_1.BusinessException('ASSIGNEE_NOT_MEMBER', 'reassignTo must be an active member of the project', 422);
        }
        if (receiver.role === enums_1.ProjectRole.VIEWER) {
            throw new business_exception_1.BusinessException('ASSIGNEE_NOT_MEMBER', 'Viewers cannot be assigned to tasks', 422);
        }
        const now = new Date();
        await tx.taskAssignee.updateMany({
            where: { taskId: { in: taskIds }, userId: fromUserId, unassignedAt: null },
            data: { unassignedAt: now },
        });
        const existing = await tx.taskAssignee.findMany({
            where: { taskId: { in: taskIds }, userId: toUserId },
            select: { taskId: true, unassignedAt: true },
        });
        const existingByTask = new Map(existing.map((r) => [r.taskId, r]));
        for (const taskId of taskIds) {
            const row = existingByTask.get(taskId);
            if (!row) {
                await tx.taskAssignee.create({ data: { taskId, userId: toUserId, assignedById: byUserId } });
            }
            else if (row.unassignedAt !== null) {
                await tx.taskAssignee.update({
                    where: { taskId_userId: { taskId, userId: toUserId } },
                    data: { unassignedAt: null, assignedAt: now, assignedById: byUserId },
                });
            }
        }
    }
    async findActiveMember(tx, projectId, userId) {
        const member = await tx.projectMember.findUnique({
            where: { projectId_userId: { projectId, userId } },
            include: MEMBER_INCLUDE,
        });
        if (!member || member.status !== 'ACTIVE') {
            throw new common_1.NotFoundException('Member not found in this project');
        }
        return member;
    }
    countActiveOwners(tx, projectId) {
        return tx.projectMember.count({ where: { projectId, role: enums_1.ProjectRole.OWNER, status: 'ACTIVE' } });
    }
};
exports.MembersService = MembersService;
exports.MembersService = MembersService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], MembersService);
//# sourceMappingURL=members.service.js.map