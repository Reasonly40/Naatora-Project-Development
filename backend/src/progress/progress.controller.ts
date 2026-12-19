import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ResponseMessage } from '../common/decorators/response-message.decorator';
import { ALL_ROLES, ProjectRoles } from '../projects/access/project-access.decorators';
import { ProjectAccessGuard } from '../projects/access/project-access.guard';
import { ProgressService } from './progress.service';

@ApiTags('Progress')
@ApiBearerAuth()
@UseGuards(ProjectAccessGuard)
@Controller('projects/:projectId/progress')
export class ProgressController {
  constructor(private readonly progress: ProgressService) {}

  @Get()
  @ProjectRoles(...ALL_ROLES)
  @ApiOperation({ summary: 'Progres proyek: persentase, distribusi status, dan daftar tugas terlambat' })
  @ResponseMessage('Project progress retrieved successfully')
  get(@Param('projectId') projectId: string) {
    return this.progress.getProjectProgress(projectId);
  }
}