import { Module } from '@nestjs/common';
import { ProjectAccessGuard } from '../projects/access/project-access.guard';
import { ProgressController } from './progress.controller';
import { ProgressService } from './progress.service';

@Module({
  controllers: [ProgressController],
  providers: [ProgressService, ProjectAccessGuard],
  exports: [ProgressService],
})
export class ProgressModule {}