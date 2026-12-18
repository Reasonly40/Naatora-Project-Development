"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isOverdue = isOverdue;
const date_only_1 = require("../../common/utils/date-only");
const project_policy_1 = require("../../projects/policies/project.policy");
function isOverdue(task, today) {
    const due = (0, date_only_1.formatDateOnly)(task.dueDate);
    return due !== null && due < today && project_policy_1.OPEN_TASK_STATUSES.includes(task.status);
}
//# sourceMappingURL=task-overdue.js.map