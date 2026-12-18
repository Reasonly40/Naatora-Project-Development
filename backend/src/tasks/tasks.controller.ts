import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { ResponseMessage } from '../common/decorators/response-message.decorator';
import {
  ALL_ROLES,
  CurrentProjectAccess,
  MANAGEMENT_ROLES,
  ProjectAccessInfo,
  ProjectRoles,
} from '../projects/access/project-access.decorators';
import { ProjectAccessGuard } from '../projects/access/project-access.guard';
import { ProjectRole } from '../generated/prisma/enums';
import { CreateTaskDto } from './dto/create-task.dto';
import { ListTasksQueryDto } from './dto/list-tasks-query.dto';
import { SetAssigneesDto } from './dto/set-assignees.dto';
import { UpdateTaskStatusDto } from './dto/update-task-status.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { TasksService } from './tasks.service';

/** Endpoint tugas yang berada di bawah sebuah proyek: /projects/:projectId/tasks */
@ApiTags('Tasks')
@ApiBearerAuth()
@UseGuards(ProjectAccessGuard)
@Controller('projects/:projectId/tasks')
export class ProjectTasksController {
  constructor(private readonly tasks: TasksService) {}

  @Get()
  @ProjectRoles(...ALL_ROLES)
  @ApiOperation({ summary: 'Daftar tugas proyek (filter, cari, urutkan, pagination)' })
  @ResponseMessage('Tasks retrieved successfully')
  list(@Param('projectId') projectId: string, @Query() query: ListTasksQueryDto) {
    return this.tasks.list(projectId, query);
  }

  @Post()
  @ProjectRoles(...MANAGEMENT_ROLES)
  @ApiOperation({ summary: 'Buat tugas (Owner, Manager). Status awal TODO' })
  @ResponseMessage('Task created successfully')
  create(
    @Param('projectId') projectId: string,
    @CurrentUser() user: AuthUser,
    @CurrentProjectAccess() access: ProjectAccessInfo,
    @Body() dto: CreateTaskDto,
  ) {
    return this.tasks.create(projectId, { userId: user.id, role: access.role }, dto);
  }
}

/** Endpoint tugas tunggal: /tasks/:taskId. Guard mencari proyeknya dari id tugas. */
@ApiTags('Tasks')
@ApiBearerAuth()
@UseGuards(ProjectAccessGuard)
@Controller('tasks/:taskId')
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Get()
  @ProjectRoles(...ALL_ROLES)
  @ApiOperation({ summary: 'Detail tugas' })
  @ResponseMessage('Task retrieved successfully')
  detail(@Param('taskId') taskId: string) {
    return this.tasks.getOne(taskId);
  }

  @Patch()
  @ProjectRoles(...MANAGEMENT_ROLES)
  @ApiOperation({ summary: 'Ubah informasi tugas (Owner, Manager)' })
  @ResponseMessage('Task updated successfully')
  update(@Param('taskId') taskId: string, @Body() dto: UpdateTaskDto) {
    return this.tasks.update(taskId, dto);
  }

  @Patch('status')
  @ProjectRoles(ProjectRole.OWNER, ProjectRole.MANAGER, ProjectRole.MEMBER)
  @ApiOperation({ summary: 'Ubah status tugas. Member hanya untuk tugas miliknya, dan tidak bisa membatalkan' })
  @ResponseMessage('Task status updated successfully')
  changeStatus(
    @Param('taskId') taskId: string,
    @CurrentUser() user: AuthUser,
    @CurrentProjectAccess() access: ProjectAccessInfo,
    @Body() dto: UpdateTaskStatusDto,
  ) {
    return this.tasks.changeStatus(taskId, { userId: user.id, role: access.role }, dto);
  }

  @Put('assignees')
  @ProjectRoles(...MANAGEMENT_ROLES)
  @ApiOperation({ summary: 'Tetapkan daftar assignee (mengganti seluruh daftar)' })
  @ResponseMessage('Task assignees updated successfully')
  setAssignees(
    @Param('taskId') taskId: string,
    @CurrentUser() user: AuthUser,
    @CurrentProjectAccess() access: ProjectAccessInfo,
    @Body() dto: SetAssigneesDto,
  ) {
    return this.tasks.setAssignees(taskId, { userId: user.id, role: access.role }, dto);
  }

  @Delete()
  @HttpCode(200)
  @ProjectRoles(...MANAGEMENT_ROLES)
  @ApiOperation({ summary: 'Hapus tugas (soft delete)' })
  @ResponseMessage('Task deleted successfully')
  async remove(@Param('taskId') taskId: string) {
    await this.tasks.remove(taskId);
    return null;
  }
}