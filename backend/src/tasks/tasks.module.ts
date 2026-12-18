import { Module } from '@nestjs/common';
import { ProjectAccessGuard } from '../projects/access/project-access.guard';
import { ProjectTasksController, TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';

@Module({
  controllers: [ProjectTasksController, TasksController],
  providers: [TasksService, ProjectAccessGuard],
})
export class TasksModule {}