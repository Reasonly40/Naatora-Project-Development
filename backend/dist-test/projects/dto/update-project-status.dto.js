"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.UpdateProjectStatusDto = void 0;
const swagger_1 = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const enums_1 = require("../../generated/prisma/enums");
const project_policy_1 = require("../policies/project.policy");
class UpdateProjectStatusDto {
    status;
    force;
}
exports.UpdateProjectStatusDto = UpdateProjectStatusDto;
__decorate([
    (0, swagger_1.ApiProperty)({ enum: project_policy_1.SETTABLE_PROJECT_STATUSES, example: 'ACTIVE' }),
    (0, class_validator_1.IsIn)(project_policy_1.SETTABLE_PROJECT_STATUSES),
    __metadata("design:type", String)
], UpdateProjectStatusDto.prototype, "status", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({
        description: 'Wajib true untuk menyelesaikan proyek yang masih punya tugas belum selesai',
    }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], UpdateProjectStatusDto.prototype, "force", void 0);
//# sourceMappingURL=update-project-status.dto.js.map