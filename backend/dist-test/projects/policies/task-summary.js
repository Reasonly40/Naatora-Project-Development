"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.summarizeTasks = summarizeTasks;
function summarizeTasks(rows) {
    const byStatus = {
        TODO: 0,
        IN_PROGRESS: 0,
        IN_REVIEW: 0,
        DONE: 0,
        CANCELLED: 0,
    };
    for (const row of rows) {
        byStatus[row.status] += row.count;
    }
    const total = Object.values(byStatus).reduce((sum, n) => sum + n, 0);
    const countable = total - byStatus.CANCELLED;
    const progressPercent = countable === 0 ? 0 : Math.round((byStatus.DONE / countable) * 10000) / 100;
    return { total, byStatus, countable, progressPercent };
}
//# sourceMappingURL=task-summary.js.map