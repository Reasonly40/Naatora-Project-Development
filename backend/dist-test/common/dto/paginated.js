"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Paginated = void 0;
class Paginated {
    items;
    meta;
    constructor(items, meta) {
        this.items = items;
        this.meta = meta;
    }
    static of(items, total, page, limit) {
        return new Paginated(items, {
            page,
            limit,
            total,
            totalPages: Math.max(1, Math.ceil(total / limit)),
        });
    }
}
exports.Paginated = Paginated;
//# sourceMappingURL=paginated.js.map