"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.todayInTimezone = todayInTimezone;
function todayInTimezone(timeZone, now = new Date()) {
    return new Intl.DateTimeFormat('en-CA', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).format(now);
}
//# sourceMappingURL=timezone.js.map