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
exports.DashboardService = void 0;
const common_1 = require("@nestjs/common");
const paginated_1 = require("../common/dto/paginated");
const date_math_1 = require("../common/utils/date-math");
const date_only_1 = require("../common/utils/date-only");
const enums_1 = require("../generated/prisma/enums");
const prisma_service_1 = require("../prisma/prisma.service");
const deadline_filters_1 = require("../progress/deadline-filters");
const progress_service_1 = require("../progress/progress.service");
const task_summary_1 = require("../projects/policies/task-summary");
const DASHBOARD_PROJECT_LIMIT = 10;
const DASHBOARD_DEADLINE_LIMIT = 10;
const TASK_BRIEF_SELECT = {
    id: true,
    title: true,
    status: true,
    priority: true,
    dueDate: true,
    project: { select: { id: true, name: true } },
};
let DashboardService = class DashboardService {
    prisma;
    progress;
    constructor(prisma, progress) {
        this.prisma = prisma;
        this.progress = progress;
    }
    myTasksWhere(userId) {
        return {
            deletedAt: null,
            assignees: { some: { userId, unassignedAt: null } },
            project: {
                status: { not: enums_1.ProjectStatus.ARCHIVED },
                members: { some: { userId, status: 'ACTIVE' } },
            },
        };
    }
    toBrief(row, today) {
        const due = (0, date_only_1.formatDateOnly)(row.dueDate);
        const daysUntilDue = due ? (0, date_math_1.daysBetweenDateOnly)(today, due) : null;
        const open = row.status === 'TODO' || row.status === 'IN_PROGRESS' || row.status === 'IN_REVIEW';
        return {
            id: row.id,
            title: row.title,
            status: row.status,
            priority: row.priority,
            dueDate: due,
            isOverdue: open && daysUntilDue !== null && daysUntilDue < 0,
            daysUntilDue,
            project: row.project,
        };
    }
    async getDashboard(userId) {
        const today = this.progress.today();
        const myTasks = this.myTasksWhere(userId);
        const myProjects = {
            members: { some: { userId, status: 'ACTIVE' } },
            status: { not: enums_1.ProjectStatus.ARCHIVED },
        };
        const [projectCount, projectGroups, recentProjects, taskGroups, overdueCount, dueSoonCount, deadlineRows] = await this.prisma.$transaction([
            this.prisma.project.count({ where: myProjects }),
            this.prisma.project.groupBy({ by: ['status'], where: myProjects, _count: { _all: true } }),
            this.prisma.project.findMany({
                where: myProjects,
                orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
                take: DASHBOARD_PROJECT_LIMIT,
                select: {
                    id: true,
                    name: true,
                    status: true,
                    targetEndDate: true,
                    members: { where: { userId, status: 'ACTIVE' }, select: { role: true }, take: 1 },
                },
            }),
            this.prisma.task.groupBy({ by: ['status'], where: myTasks, _count: { _all: true } }),
            this.prisma.task.count({ where: { AND: [myTasks, (0, deadline_filters_1.overdueFilter)(today)] } }),
            this.prisma.task.count({ where: { AND: [myTasks, (0, deadline_filters_1.dueSoonFilter)(today)] } }),
            this.prisma.task.findMany({
                where: { AND: [myTasks, (0, deadline_filters_1.needsAttentionFilter)(today)] },
                orderBy: [{ dueDate: 'asc' }, { id: 'asc' }],
                take: DASHBOARD_DEADLINE_LIMIT,
                select: TASK_BRIEF_SELECT,
            }),
        ]);
        const progressByProject = await this.progress.getProgressForProjects(recentProjects.map((p) => p.id));
        const projectsByStatus = { PLANNING: 0, ACTIVE: 0, ON_HOLD: 0, COMPLETED: 0 };
        for (const g of projectGroups)
            projectsByStatus[g.status] = g._count._all;
        const taskSummary = (0, task_summary_1.summarizeTasks)(taskGroups.map((g) => ({ status: g.status, count: g._count._all })));
        return {
            projects: {
                total: projectCount,
                byStatus: projectsByStatus,
                items: recentProjects.map((p) => {
                    const prog = progressByProject.get(p.id);
                    return {
                        id: p.id,
                        name: p.name,
                        status: p.status,
                        myRole: p.members[0].role,
                        targetEndDate: (0, date_only_1.formatDateOnly)(p.targetEndDate),
                        taskTotal: prog.summary.total,
                        progressPercent: prog.summary.progressPercent,
                        overdueCount: prog.overdueCount,
                    };
                }),
                hasMore: projectCount > recentProjects.length,
            },
            myTasks: {
                total: taskSummary.total,
                byStatus: taskSummary.byStatus,
                overdueCount,
                dueSoonCount,
                dueSoonDays: deadline_filters_1.DUE_SOON_DAYS,
            },
            upcomingDeadlines: deadlineRows.map((row) => this.toBrief(row, today)),
        };
    }
    async getMyTasks(userId, query) {
        const today = this.progress.today();
        const and = [this.myTasksWhere(userId)];
        if (query.status)
            and.push({ status: query.status });
        if (query.projectId)
            and.push({ projectId: query.projectId });
        if (query.overdue)
            and.push((0, deadline_filters_1.overdueFilter)(today));
        const where = { AND: and };
        const [total, rows] = await this.prisma.$transaction([
            this.prisma.task.count({ where }),
            this.prisma.task.findMany({
                where,
                orderBy: [{ dueDate: { sort: 'asc', nulls: 'last' } }, { id: 'asc' }],
                skip: query.skip,
                take: query.limit,
                select: TASK_BRIEF_SELECT,
            }),
        ]);
        return paginated_1.Paginated.of(rows.map((row) => this.toBrief(row, today)), total, query.page, query.limit);
    }
};
exports.DashboardService = DashboardService;
exports.DashboardService = DashboardService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        progress_service_1.ProgressService])
], DashboardService);
//# sourceMappingURL=dashboard.service.js.map