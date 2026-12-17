"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = require("node:test");
const date_only_1 = require("./date-only");
(0, node_test_1.describe)('date-only', () => {
    (0, node_test_1.it)('menerima tanggal kalender yang valid', () => {
        strict_1.default.equal((0, date_only_1.isValidDateOnly)('2026-12-20'), true);
        strict_1.default.equal((0, date_only_1.isValidDateOnly)('2028-02-29'), true);
    });
    (0, node_test_1.it)('menolak tanggal yang tidak ada di kalender', () => {
        strict_1.default.equal((0, date_only_1.isValidDateOnly)('2026-02-30'), false);
        strict_1.default.equal((0, date_only_1.isValidDateOnly)('2027-02-29'), false);
        strict_1.default.equal((0, date_only_1.isValidDateOnly)('2026-13-01'), false);
    });
    (0, node_test_1.it)('menolak format selain YYYY-MM-DD dan bukan string', () => {
        for (const bad of ['20-12-2026', '2026-12-20T10:00:00Z', '2026/12/20', '', null, undefined, 20261220]) {
            strict_1.default.equal((0, date_only_1.isValidDateOnly)(bad), false, String(bad));
        }
    });
    (0, node_test_1.it)('parse lalu format menghasilkan tanggal yang sama, tanpa pergeseran zona waktu', () => {
        strict_1.default.equal((0, date_only_1.formatDateOnly)((0, date_only_1.parseDateOnly)('2026-12-20')), '2026-12-20');
        strict_1.default.equal((0, date_only_1.formatDateOnly)((0, date_only_1.parseDateOnly)('2026-01-01')), '2026-01-01');
        strict_1.default.equal((0, date_only_1.formatDateOnly)(null), null);
    });
});
//# sourceMappingURL=date-only.spec.js.map