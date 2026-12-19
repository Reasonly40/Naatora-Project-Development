"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = require("node:test");
const date_math_1 = require("./date-math");
(0, node_test_1.describe)('date-math', () => {
    (0, node_test_1.describe)('addDaysToDateOnly', () => {
        (0, node_test_1.it)('menambah hari dalam bulan yang sama', () => {
            strict_1.default.equal((0, date_math_1.addDaysToDateOnly)('2026-12-10', 7), '2026-12-17');
        });
        (0, node_test_1.it)('melewati pergantian bulan dan tahun', () => {
            strict_1.default.equal((0, date_math_1.addDaysToDateOnly)('2026-12-30', 5), '2027-01-04');
            strict_1.default.equal((0, date_math_1.addDaysToDateOnly)('2026-01-28', 5), '2026-02-02');
        });
        (0, node_test_1.it)('memperhitungkan tahun kabisat', () => {
            strict_1.default.equal((0, date_math_1.addDaysToDateOnly)('2028-02-27', 2), '2028-02-29');
            strict_1.default.equal((0, date_math_1.addDaysToDateOnly)('2027-02-27', 2), '2027-03-01');
        });
        (0, node_test_1.it)('bisa mundur dengan angka negatif, dan 0 tidak mengubah apa pun', () => {
            strict_1.default.equal((0, date_math_1.addDaysToDateOnly)('2027-01-03', -5), '2026-12-29');
            strict_1.default.equal((0, date_math_1.addDaysToDateOnly)('2026-12-17', 0), '2026-12-17');
        });
    });
    (0, node_test_1.describe)('daysBetweenDateOnly', () => {
        (0, node_test_1.it)('positif jika tujuan setelah asal', () => {
            strict_1.default.equal((0, date_math_1.daysBetweenDateOnly)('2026-12-17', '2026-12-24'), 7);
        });
        (0, node_test_1.it)('negatif jika tujuan sebelum asal (tugas terlambat)', () => {
            strict_1.default.equal((0, date_math_1.daysBetweenDateOnly)('2026-12-17', '2026-12-12'), -5);
        });
        (0, node_test_1.it)('nol untuk tanggal yang sama', () => {
            strict_1.default.equal((0, date_math_1.daysBetweenDateOnly)('2026-12-17', '2026-12-17'), 0);
        });
        (0, node_test_1.it)('lintas tahun dan tahun kabisat', () => {
            strict_1.default.equal((0, date_math_1.daysBetweenDateOnly)('2026-12-30', '2027-01-02'), 3);
            strict_1.default.equal((0, date_math_1.daysBetweenDateOnly)('2028-02-28', '2028-03-01'), 2);
        });
    });
});
//# sourceMappingURL=date-math.spec.js.map