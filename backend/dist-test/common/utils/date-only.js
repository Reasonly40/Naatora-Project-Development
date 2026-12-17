"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isValidDateOnly = isValidDateOnly;
exports.parseDateOnly = parseDateOnly;
exports.formatDateOnly = formatDateOnly;
const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
function isValidDateOnly(value) {
    if (typeof value !== 'string' || !DATE_ONLY_REGEX.test(value))
        return false;
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
function parseDateOnly(value) {
    return new Date(`${value}T00:00:00.000Z`);
}
function formatDateOnly(date) {
    return date ? date.toISOString().slice(0, 10) : null;
}
//# sourceMappingURL=date-only.js.map