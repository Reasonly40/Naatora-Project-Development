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
exports.ProgressService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const date_math_1 = require("../common/utils/date-math");
const date_only_1 = require("../common/utils/date-only");
const timezone_1 = require("../common/utils/timezone");
const prisma_service_1 = require("../prisma/prisma.service");
const task_summary_1 = require("../projects/policies/task-summary");
const deadline_filters_1 = require("./deadline-filters");
let ProgressService = class ProgressService {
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
    async getProjectProgress(projectId) {
        const today = this.today();
        const base = { projectId, deletedAt: null };
        const [groups, overdueCount, dueSoonCount, overdueRows] = await this.prisma.$transaction([
            this.prisma.task.groupBy({ by: ['status'], where: base, _count: { _all: true } }),
            this.prisma.task.count({ where: { ...base, ...(0, deadline_filters_1.overdueFilter)(today) } }),
            this.prisma.task.count({ where: { ...base, ...(0, deadline_filters_1.dueSoonFilter)(today) } }),
            this.prisma.task.findMany({
                where: { ...base, ...(0, deadline_filters_1.overdueFilter)(today) },
                orderBy: [{ dueDate: 'asc' }, { id: 'asc' }],
                take: deadline_filters_1.OVERDUE_LIST_LIMIT,
                select: {
                    id: true,
                    title: true,
                    status: true,
                    priority: true,
                    dueDate: true,
                    assignees: {
                        where: { unassignedAt: null },
                        orderBy: { assignedAt: 'asc' },
                        select: { user: { select: { id: true, name: true } } },
                    },
                },
            }),
        ]);
        const summary = (0, task_summary_1.summarizeTasks)(groups.map((g) => ({ status: g.status, count: g._count._all })));
        return {
            projectId,
            total: summary.total,
            countable: summary.countable,
            doneCount: summary.byStatus.DONE,
            progressPercent: summary.progressPercent,
            byStatus: summary.byStatus,
            overdueCount,
            dueSoonCount,
            dueSoonDays: deadline_filters_1.DUE_SOON_DAYS,
            overdueTasks: overdueRows.map((t) => ({
                id: t.id,
                title: t.title,
                status: t.status,
                priority: t.priority,
                dueDate: (0, date_only_1.formatDateOnly)(t.dueDate),
                daysOverdue: (0, date_math_1.daysBetweenDateOnly)((0, date_only_1.formatDateOnly)(t.dueDate), today),
                assignees: t.assignees.map((a) => ({ userId: a.user.id, name: a.user.name })),
            })),
            hasMoreOverdue: overdueCount > overdueRows.length,
        };
    }
    async getProgressForProjects(projectIds) {
        const result = new Map();
        if (projectIds.length === 0)
            return result;
        const today = this.today();
        const base = { projectId: { in: projectIds }, deletedAt: null };
        const [statusGroups, overdueGroups] = await this.prisma.$transaction([
            this.prisma.task.groupBy({ by: ['projectId', 'status'], where: base, _count: { _all: true } }),
            this.prisma.task.groupBy({ by: ['projectId'], where: { ...base, ...(0, deadline_filters_1.overdueFilter)(today) }, _count: { _all: true } }),
        ]);
        const rowsByProject = new Map();
        for (const g of statusGroups) {
            const rows = rowsByProject.get(g.projectId) ?? [];
            rows.push({ status: g.status, count: g._count._all });
            rowsByProject.set(g.projectId, rows);
        }
        const overdueByProject = new Map(overdueGroups.map((g) => [g.projectId, g._count._all]));
        for (const id of projectIds) {
            result.set(id, {
                summary: (0, task_summary_1.summarizeTasks)(rowsByProject.get(id) ?? []),
                overdueCount: overdueByProject.get(id) ?? 0,
            });
        }
        return result;
    }
};
exports.ProgressService = ProgressService;
exports.ProgressService = ProgressService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        config_1.ConfigService])
], ProgressService);
//# sourceMappingURL=progress.service.js.map