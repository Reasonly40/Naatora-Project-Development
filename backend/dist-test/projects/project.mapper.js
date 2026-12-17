"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PROJECT_SELECT = void 0;
exports.toProjectResponse = toProjectResponse;
exports.toProjectListItem = toProjectListItem;
exports.toProjectDetail = toProjectDetail;
const date_only_1 = require("../common/utils/date-only");
exports.PROJECT_SELECT = {
    id: true,
    name: true,
    description: true,
    status: true,
    startDate: true,
    targetEndDate: true,
    archivedAt: true,
    createdAt: true,
    updatedAt: true,
};
function toProjectResponse(project) {
    return {
        id: project.id,
        name: project.name,
        description: project.description,
        status: project.status,
        startDate: (0, date_only_1.formatDateOnly)(project.startDate),
        targetEndDate: (0, date_only_1.formatDateOnly)(project.targetEndDate),
        archivedAt: project.archivedAt,
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
    };
}
function toProjectListItem(project, myRole, memberCount) {
    return { ...toProjectResponse(project), myRole, memberCount };
}
function toProjectDetail(project, myRole, memberCount, taskSummary) {
    return { ...toProjectResponse(project), myRole, memberCount, taskSummary };
}
//# sourceMappingURL=project.mapper.js.map