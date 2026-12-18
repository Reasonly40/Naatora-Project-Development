"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = require("node:test");
const date_only_1 = require("../../common/utils/date-only");
const task_overdue_1 = require("./task-overdue");
const task = (due, status) => ({ dueDate: due ? (0, date_only_1.parseDateOnly)(due) : null, status });
const TODAY = '2026-12-17';
(0, node_test_1.describe)('isOverdue (BR-014, BR-015)', () => {
    (0, node_test_1.it)('belum selesai dan deadline sudah lewat → terlambat', () => {
        for (const status of ['TODO', 'IN_PROGRESS', 'IN_REVIEW']) {
            strict_1.default.equal((0, task_overdue_1.isOverdue)(task('2026-12-16', status), TODAY), true, status);
        }
    });
    (0, node_test_1.it)('deadline hari ini belum terlambat', () => {
        strict_1.default.equal((0, task_overdue_1.isOverdue)(task('2026-12-17', 'TODO'), TODAY), false);
    });
    (0, node_test_1.it)('deadline di masa depan tidak terlambat', () => {
        strict_1.default.equal((0, task_overdue_1.isOverdue)(task('2026-12-18', 'TODO'), TODAY), false);
    });
    (0, node_test_1.it)('tugas Done tidak pernah terlambat walau deadline lewat (BR-014)', () => {
        strict_1.default.equal((0, task_overdue_1.isOverdue)(task('2020-01-01', 'DONE'), TODAY), false);
    });
    (0, node_test_1.it)('tugas Cancelled tidak dianggap terlambat', () => {
        strict_1.default.equal((0, task_overdue_1.isOverdue)(task('2020-01-01', 'CANCELLED'), TODAY), false);
    });
    (0, node_test_1.it)('tanpa deadline tidak pernah terlambat', () => {
        strict_1.default.equal((0, task_overdue_1.isOverdue)(task(null, 'TODO'), TODAY), false);
    });
    (0, node_test_1.it)('membandingkan lintas bulan dan tahun dengan benar', () => {
        strict_1.default.equal((0, task_overdue_1.isOverdue)(task('2026-11-30', 'TODO'), '2026-12-01'), true);
        strict_1.default.equal((0, task_overdue_1.isOverdue)(task('2025-12-31', 'TODO'), '2026-01-01'), true);
    });
});
//# sourceMappingURL=task-overdua.spec.js.map