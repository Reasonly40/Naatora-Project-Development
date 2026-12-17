"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.toMemberResponse = toMemberResponse;
exports.sortMembers = sortMembers;
function toMemberResponse(member) {
    return {
        userId: member.userId,
        name: member.user.name,
        email: member.user.email,
        role: member.role,
        joinedAt: member.joinedAt,
    };
}
const ROLE_ORDER = { OWNER: 0, MANAGER: 1, MEMBER: 2, VIEWER: 3 };
function sortMembers(members) {
    return [...members].sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || a.user.name.localeCompare(b.user.name));
}
//# sourceMappingURL=member.mapper.js.map