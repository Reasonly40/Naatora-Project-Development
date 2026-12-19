"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = require("node:test");
const task_summary_1 = require("./task-summary");
(0, node_test_1.describe)('summarizeTasks (rumus progres BP-006)', () => {
    (0, node_test_1.it)('proyek tanpa tugas: total 0 dan progres 0 (tidak error karena bagi nol)', () => {
        const s = (0, task_summary_1.summarizeTasks)([]);
        strict_1.default.equal(s.total, 0);
        strict_1.default.equal(s.progressPercent, 0);
    });
    (0, node_test_1.it)('progres = Done / total', () => {
        const s = (0, task_summary_1.summarizeTasks)([
            { status: 'DONE', count: 1 },
            { status: 'TODO', count: 3 },
        ]);
        strict_1.default.equal(s.total, 4);
        strict_1.default.equal(s.progressPercent, 25);
    });
    (0, node_test_1.it)('tugas Cancelled tidak dihitung dalam penyebut', () => {
        const s = (0, task_summary_1.summarizeTasks)([
            { status: 'DONE', count: 2 },
            { status: 'TODO', count: 2 },
            { status: 'CANCELLED', count: 4 },
        ]);
        strict_1.default.equal(s.total, 8);
        strict_1.default.equal(s.progressPercent, 50);
    });
    (0, node_test_1.it)('semua tugas Cancelled: progres 0, bukan error', () => {
        strict_1.default.equal((0, task_summary_1.summarizeTasks)([{ status: 'CANCELLED', count: 3 }]).progressPercent, 0);
    });
    (0, node_test_1.it)('semua Done: 100', () => {
        strict_1.default.equal((0, task_summary_1.summarizeTasks)([{ status: 'DONE', count: 5 }]).progressPercent, 100);
    });
    (0, node_test_1.it)('membulatkan ke dua desimal', () => {
        const one = (0, task_summary_1.summarizeTasks)([
            { status: 'DONE', count: 1 },
            { status: 'TODO', count: 2 },
        ]);
        strict_1.default.equal(one.progressPercent, 33.33);
        const two = (0, task_summary_1.summarizeTasks)([
            { status: 'DONE', count: 2 },
            { status: 'TODO', count: 1 },
        ]);
        strict_1.default.equal(two.progressPercent, 66.67);
    });
    (0, node_test_1.it)('contoh resmi BP-006: 2 Todo, 3 In Progress, 1 In Review, 3 Done, 1 Cancelled → 33.33%', () => {
        const s = (0, task_summary_1.summarizeTasks)([
            { status: 'TODO', count: 2 },
            { status: 'IN_PROGRESS', count: 3 },
            { status: 'IN_REVIEW', count: 1 },
            { status: 'DONE', count: 3 },
            { status: 'CANCELLED', count: 1 },
        ]);
        strict_1.default.equal(s.total, 10);
        strict_1.default.equal(s.countable, 9);
        strict_1.default.equal(s.progressPercent, 33.33);
    });
    (0, node_test_1.it)('countable = total dikurangi Cancelled', () => {
        const s = (0, task_summary_1.summarizeTasks)([
            { status: 'DONE', count: 2 },
            { status: 'CANCELLED', count: 3 },
        ]);
        strict_1.default.equal(s.countable, 2);
    });
    (0, node_test_1.it)('menjumlahkan beberapa baris dengan status sama', () => {
        const s = (0, task_summary_1.summarizeTasks)([
            { status: 'IN_PROGRESS', count: 1 },
            { status: 'IN_PROGRESS', count: 2 },
        ]);
        strict_1.default.equal(s.byStatus.IN_PROGRESS, 3);
    });
});
//# sourceMappingURL=task-summary.spec.js.map