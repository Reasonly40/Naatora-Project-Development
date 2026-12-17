import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { ResponseMessage } from '../common/decorators/response-message.decorator';
import {
  ALL_ROLES,
  AllowArchived,
  CurrentProjectAccess,
  MANAGEMENT_ROLES,
  OWNER_ONLY,
  ProjectAccessInfo,
  ProjectRoles,
} from './access/project-access.decorators';
import { ProjectAccessGuard } from './access/project-access.guard';
import { CreateProjectDto } from './dto/create-project.dto';
import { ListProjectsQueryDto } from './dto/list-projects-query.dto';
import { UpdateProjectStatusDto } from './dto/update-project-status.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { ProjectsService } from './projects.service';

@ApiTags('Projects')
@ApiBearerAuth()
@UseGuards(ProjectAccessGuard) // aktif hanya pada route ber-:projectId
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Post()
  @ApiOperation({ summary: 'Buat proyek. Pembuat otomatis menjadi Owner' })
  @ResponseMessage('Project created successfully')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateProjectDto) {
    return this.projects.create(user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Daftar proyek yang saya ikuti (cari, filter, pagination)' })
  @ResponseMessage('Projects retrieved successfully')
  list(@CurrentUser() user: AuthUser, @Query() query: ListProjectsQueryDto) {
    return this.projects.list(user.id, query);
  }

  @Get(':projectId')
  @ProjectRoles(...ALL_ROLES)
  @ApiOperation({ summary: 'Detail proyek beserta ringkasan tugas' })
  @ResponseMessage('Project retrieved successfully')
  detail(@Param('projectId') projectId: string, @CurrentProjectAccess() access: ProjectAccessInfo) {
    return this.projects.getDetail(projectId, access.role);
  }

  @Patch(':projectId')
  @ProjectRoles(...MANAGEMENT_ROLES)
  @ApiOperation({ summary: 'Ubah informasi proyek (Owner, Manager)' })
  @ResponseMessage('Project updated successfully')
  update(@Param('projectId') projectId: string, @Body() dto: UpdateProjectDto) {
    return this.projects.update(projectId, dto);
  }

  @Patch(':projectId/status')
  @ProjectRoles(...OWNER_ONLY)
  @ApiOperation({ summary: 'Ubah status proyek (Owner)' })
  @ResponseMessage('Project status updated successfully')
  changeStatus(@Param('projectId') projectId: string, @Body() dto: UpdateProjectStatusDto) {
    return this.projects.changeStatus(projectId, dto);
  }

  @Post(':projectId/archive')
  @HttpCode(200)
  @ProjectRoles(...OWNER_ONLY)
  @ApiOperation({ summary: 'Arsipkan proyek (Owner)' })
  @ResponseMessage('Project archived successfully')
  archive(@Param('projectId') projectId: string, @CurrentUser() user: AuthUser) {
    return this.projects.archive(projectId, user.id);
  }

  @Post(':projectId/restore')
  @HttpCode(200)
  @AllowArchived()
  @ProjectRoles(...OWNER_ONLY)
  @ApiOperation({ summary: 'Pulihkan proyek yang diarsipkan (Owner)' })
  @ResponseMessage('Project restored successfully')
  restore(@Param('projectId') projectId: string) {
    return this.projects.restore(projectId);
  }
}