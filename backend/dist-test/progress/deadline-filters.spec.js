"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = require("node:test");
const deadline_filters_1 = require("./deadline-filters");
const iso = (d) => d.toISOString().slice(0, 10);
(0, node_test_1.describe)('deadline-filters', () => {
    const TODAY = '2026-12-17';
    (0, node_test_1.it)('overdue: deadline SEBELUM hari ini (hari ini belum terlambat), hanya status terbuka', () => {
        const f = (0, deadline_filters_1.overdueFilter)(TODAY);
        strict_1.default.equal(iso(f.dueDate.lt), '2026-12-17');
        strict_1.default.equal(f.dueDate.gte, undefined);
        strict_1.default.deepEqual(f.status.in, ['TODO', 'IN_PROGRESS', 'IN_REVIEW']);
    });
    (0, node_test_1.it)('overdue tidak pernah menyertakan Done dan Cancelled (BR-014)', () => {
        const f = (0, deadline_filters_1.overdueFilter)(TODAY);
        strict_1.default.ok(!f.status.in.includes('DONE'));
        strict_1.default.ok(!f.status.in.includes('CANCELLED'));
    });
    (0, node_test_1.it)('dueSoon: dari hari ini sampai 7 hari ke depan, keduanya termasuk', () => {
        const f = (0, deadline_filters_1.dueSoonFilter)(TODAY);
        strict_1.default.equal(iso(f.dueDate.gte), '2026-12-17');
        strict_1.default.equal(iso(f.dueDate.lte), '2026-12-24');
        strict_1.default.equal(deadline_filters_1.DUE_SOON_DAYS, 7);
    });
    (0, node_test_1.it)('dueSoon: jumlah hari bisa diatur dan melewati pergantian tahun', () => {
        const f = (0, deadline_filters_1.dueSoonFilter)('2026-12-30', 5);
        strict_1.default.equal(iso(f.dueDate.lte), '2027-01-04');
    });
    (0, node_test_1.it)('overdue dan dueSoon tidak saling tumpang tindih', () => {
        const o = (0, deadline_filters_1.overdueFilter)(TODAY);
        const s = (0, deadline_filters_1.dueSoonFilter)(TODAY);
        strict_1.default.equal(iso(o.dueDate.lt), iso(s.dueDate.gte));
    });
    (0, node_test_1.it)('needsAttention: semua yang jatuh tempo sampai batas "segera" (terlambat + segera), tanpa batas bawah', () => {
        const f = (0, deadline_filters_1.needsAttentionFilter)(TODAY);
        strict_1.default.equal(iso(f.dueDate.lte), '2026-12-24');
        strict_1.default.equal(f.dueDate.gte, undefined);
        strict_1.default.deepEqual(f.status.in, ['TODO', 'IN_PROGRESS', 'IN_REVIEW']);
    });
});
//# sourceMappingURL=deadline-filters.spec.js.map