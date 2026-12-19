"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OVERDUE_LIST_LIMIT = exports.DUE_SOON_DAYS = void 0;
exports.overdueFilter = overdueFilter;
exports.dueSoonFilter = dueSoonFilter;
exports.needsAttentionFilter = needsAttentionFilter;
const date_math_1 = require("../common/utils/date-math");
const date_only_1 = require("../common/utils/date-only");
const project_policy_1 = require("../projects/policies/project.policy");
exports.DUE_SOON_DAYS = 7;
exports.OVERDUE_LIST_LIMIT = 20;
function overdueFilter(today) {
    return { dueDate: { lt: (0, date_only_1.parseDateOnly)(today) }, status: { in: project_policy_1.OPEN_TASK_STATUSES } };
}
function dueSoonFilter(today, days = exports.DUE_SOON_DAYS) {
    return {
        dueDate: { gte: (0, date_only_1.parseDateOnly)(today), lte: (0, date_only_1.parseDateOnly)((0, date_math_1.addDaysToDateOnly)(today, days)) },
        status: { in: project_policy_1.OPEN_TASK_STATUSES },
    };
}
function needsAttentionFilter(today, days = exports.DUE_SOON_DAYS) {
    return {
        dueDate: { lte: (0, date_only_1.parseDateOnly)((0, date_math_1.addDaysToDateOnly)(today, days)) },
        status: { in: project_policy_1.OPEN_TASK_STATUSES },
    };
}
//# sourceMappingURL=deadline-filters.js.map