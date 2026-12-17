import { Module } from '@nestjs/common';
import { ProjectAccessGuard } from './access/project-access.guard';
import { MembersController } from './members/members.controller';
import { MembersService } from './members/members.service';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';

@Module({
  controllers: [ProjectsController, MembersController],
  providers: [ProjectsService, MembersService, ProjectAccessGuard],
})
export class ProjectsModule {}