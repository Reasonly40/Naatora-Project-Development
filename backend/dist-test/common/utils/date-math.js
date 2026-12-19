"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.addDaysToDateOnly = addDaysToDateOnly;
exports.daysBetweenDateOnly = daysBetweenDateOnly;
const MS_PER_DAY = 86_400_000;
function toUtcMs(date) {
    return Date.parse(`${date}T00:00:00.000Z`);
}
function addDaysToDateOnly(date, days) {
    return new Date(toUtcMs(date) + days * MS_PER_DAY).toISOString().slice(0, 10);
}
function daysBetweenDateOnly(from, to) {
    return Math.round((toUtcMs(to) - toUtcMs(from)) / MS_PER_DAY);
}
//# sourceMappingURL=date-math.js.map