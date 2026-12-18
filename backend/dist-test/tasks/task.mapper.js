"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TASK_SELECT = void 0;
exports.toTaskResponse = toTaskResponse;
const date_only_1 = require("../common/utils/date-only");
const task_overdue_1 = require("./policies/task-overdue");
exports.TASK_SELECT = {
    id: true,
    projectId: true,
    title: true,
    description: true,
    status: true,
    priority: true,
    startDate: true,
    dueDate: true,
    completedAt: true,
    createdAt: true,
    updatedAt: true,
    createdBy: { select: { id: true, name: true } },
    assignees: {
        where: { unassignedAt: null },
        orderBy: { assignedAt: 'asc' },
        select: { user: { select: { id: true, name: true, email: true } } },
    },
};
function toTaskResponse(task, today) {
    return {
        id: task.id,
        projectId: task.projectId,
        title: task.title,
        description: task.description,
        status: task.status,
        priority: task.priority,
        startDate: (0, date_only_1.formatDateOnly)(task.startDate),
        dueDate: (0, date_only_1.formatDateOnly)(task.dueDate),
        completedAt: task.completedAt,
        isOverdue: (0, task_overdue_1.isOverdue)(task, today),
        assignees: task.assignees.map((a) => ({ userId: a.user.id, name: a.user.name, email: a.user.email })),
        createdBy: task.createdBy,
        createdAt: task.createdAt,
        updatedAt: task.updatedAt,
    };
}
//# sourceMappingURL=task.mapper.js.map