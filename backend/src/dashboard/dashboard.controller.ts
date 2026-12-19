import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { ResponseMessage } from '../common/decorators/response-message.decorator';
import { DashboardService } from './dashboard.service';
import { MyTasksQueryDto } from './dto/my-tasks-query.dto';

// Dashboard selalu milik pengguna yang login (identitas dari token), jadi tidak butuh guard tingkat proyek.
@ApiTags('Dashboard')
@ApiBearerAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get()
  @ApiOperation({ summary: 'Ringkasan dashboard: proyek saya, tugas saya, dan tenggat yang perlu perhatian' })
  @ResponseMessage('Dashboard retrieved successfully')
  get(@CurrentUser() user: AuthUser) {
    return this.dashboard.getDashboard(user.id);
  }

  @Get('my-tasks')
  @ApiOperation({ summary: 'Daftar tugas yang ditugaskan kepada saya (filter, pagination)' })
  @ResponseMessage('Tasks retrieved successfully')
  myTasks(@CurrentUser() user: AuthUser, @Query() query: MyTasksQueryDto) {
    return this.dashboard.getMyTasks(user.id, query);
  }
}