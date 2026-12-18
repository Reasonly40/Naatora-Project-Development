"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = require("node:test");
const timezone_1 = require("./timezone");
(0, node_test_1.describe)('todayInTimezone', () => {
    (0, node_test_1.it)('pukul 00:30 WITA sudah hari berikutnya, padahal di UTC masih kemarin', () => {
        const now = new Date('2026-12-17T16:30:00Z');
        strict_1.default.equal((0, timezone_1.todayInTimezone)('Asia/Makassar', now), '2026-12-18');
        strict_1.default.equal((0, timezone_1.todayInTimezone)('UTC', now), '2026-12-17');
    });
    (0, node_test_1.it)('pukul 23:30 WITA masih hari yang sama', () => {
        const now = new Date('2026-12-17T15:30:00Z');
        strict_1.default.equal((0, timezone_1.todayInTimezone)('Asia/Makassar', now), '2026-12-17');
    });
    (0, node_test_1.it)('berformat YYYY-MM-DD dengan nol di depan', () => {
        strict_1.default.equal((0, timezone_1.todayInTimezone)('Asia/Makassar', new Date('2027-01-05T04:00:00Z')), '2027-01-05');
    });
    (0, node_test_1.it)('nama zona waktu yang salah melempar error (agar ketahuan saat startup)', () => {
        strict_1.default.throws(() => (0, timezone_1.todayInTimezone)('Bukan/ZonaWaktu'), RangeError);
    });
});
//# sourceMappingURL=timezone.spec.js.map