"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.lockProject = lockProject;
async function lockProject(tx, projectId) {
    await tx.$queryRaw `SELECT id FROM projects WHERE id = ${projectId}::uuid FOR UPDATE`;
}
//# sourceMappingURL=project-lock.js.map