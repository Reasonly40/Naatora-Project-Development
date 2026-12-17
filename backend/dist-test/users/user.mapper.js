"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.USER_PUBLIC_SELECT = void 0;
exports.toUserResponse = toUserResponse;
exports.USER_PUBLIC_SELECT = {
    id: true,
    name: true,
    email: true,
    systemRole: true,
    createdAt: true,
};
function toUserResponse(user) {
    return {
        id: user.id,
        name: user.name,
        email: user.email,
        systemRole: user.systemRole,
        createdAt: user.createdAt,
    };
}
//# sourceMappingURL=user.mapper.js.map