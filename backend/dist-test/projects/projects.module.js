"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProjectsModule = void 0;
const common_1 = require("@nestjs/common");
const project_access_guard_1 = require("./access/project-access.guard");
const members_controller_1 = require("./members/members.controller");
const members_service_1 = require("./members/members.service");
const projects_controller_1 = require("./projects.controller");
const projects_service_1 = require("./projects.service");
let ProjectsModule = class ProjectsModule {
};
exports.ProjectsModule = ProjectsModule;
exports.ProjectsModule = ProjectsModule = __decorate([
    (0, common_1.Module)({
        controllers: [projects_controller_1.ProjectsController, members_controller_1.MembersController],
        providers: [projects_service_1.ProjectsService, members_service_1.MembersService, project_access_guard_1.ProjectAccessGuard],
    })
], ProjectsModule);
//# sourceMappingURL=projects.module.js.map