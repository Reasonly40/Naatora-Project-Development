import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthUser } from '../../auth/auth.types';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { ResponseMessage } from '../../common/decorators/response-message.decorator';
import {
  ALL_ROLES,
  AllowArchived,
  CurrentProjectAccess,
  MANAGEMENT_ROLES,
  OWNER_ONLY,
  ProjectAccessInfo,
  ProjectRoles,
} from '../access/project-access.decorators';
import { ProjectAccessGuard } from '../access/project-access.guard';
import { AddMemberDto } from './dto/add-member.dto';
import { RemoveMemberQueryDto } from './dto/remove-member-query.dto';
import { UpdateMemberRoleDto } from './dto/update-member-role.dto';
import { MembersService } from './members.service';

@ApiTags('Project Members')
@ApiBearerAuth()
@UseGuards(ProjectAccessGuard)
@Controller('projects/:projectId')
export class MembersController {
  constructor(private readonly members: MembersService) {}

  @Get('members')
  @ProjectRoles(...ALL_ROLES)
  @ApiOperation({ summary: 'Daftar anggota aktif proyek' })
  @ResponseMessage('Members retrieved successfully')
  list(@Param('projectId') projectId: string) {
    return this.members.list(projectId);
  }

  @Post('members')
  @ProjectRoles(...MANAGEMENT_ROLES)
  @Throttle({ default: { limit: 20, ttl: 60_000 } }) // mencegah penebakan email terdaftar
  @ApiOperation({ summary: 'Tambah anggota lewat email (Owner, Manager). Manager tidak bisa memberi role OWNER' })
  @ResponseMessage('Member added successfully')
  add(
    @Param('projectId') projectId: string,
    @CurrentProjectAccess() access: ProjectAccessInfo,
    @Body() dto: AddMemberDto,
  ) {
    return this.members.add(projectId, access.role, dto);
  }

  @Patch('members/:userId')
  @ProjectRoles(...OWNER_ONLY)
  @ApiOperation({ summary: 'Ubah role anggota (Owner). Tidak boleh menghilangkan Owner terakhir' })
  @ResponseMessage('Member role updated successfully')
  changeRole(
    @Param('projectId') projectId: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: UpdateMemberRoleDto,
  ) {
    return this.members.changeRole(projectId, userId, dto);
  }

  @Delete('members/:userId')
  @HttpCode(200)
  @ProjectRoles(...MANAGEMENT_ROLES)
  @ApiOperation({
    summary: 'Keluarkan anggota (Owner; Manager untuk non-Owner). Tugas belum selesai wajib dipindahkan lewat reassignTo',
  })
  @ResponseMessage('Member removed successfully')
  async remove(
    @Param('projectId') projectId: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Query() query: RemoveMemberQueryDto,
    @CurrentUser() user: AuthUser,
    @CurrentProjectAccess() access: ProjectAccessInfo,
  ) {
    await this.members.remove(projectId, access.role, user.id, userId, query.reassignTo);
    return null;
  }

  @Post('leave')
  @HttpCode(200)
  @AllowArchived()
  @ProjectRoles(...ALL_ROLES)
  @ApiOperation({ summary: 'Keluar dari proyek' })
  @ResponseMessage('You have left the project')
  async leave(@Param('projectId') projectId: string, @CurrentUser() user: AuthUser) {
    await this.members.leave(projectId, user.id);
    return null;
  }
}