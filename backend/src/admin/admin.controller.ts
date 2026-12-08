import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Req,
  UseGuards,
} from '@nestjs/common';

import { AdminService } from './admin.service';
import { AdminGuard } from './admin.guard';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

import { CreateUserDto } from './dto/create-user.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { UpdateSuspensionDto } from './dto/update-suspension.dto';

@Controller('admin')
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
  ) {}

  @Post('users')
  createUser(
    @Req() req: { user: { userId: string } },
    @Body() dto: CreateUserDto,
  ) {
    return this.adminService.createUser(
      req.user.userId,
      dto,
    );
  }

  @Get('users')
  getUsers() {
    return this.adminService.getUsers();
  }

  @Get('stats')
  getStats() {
    return this.adminService.getStats();
  }

  @Patch('users/:id/role')
  updateRole(
    @Req() req: { user: { userId: string } },
    @Param('id') id: string,
    @Body() dto: UpdateRoleDto,
  ) {
    return this.adminService.updateRole(
      req.user.userId,
      id,
      dto.role,
    );
  }

  @Patch('users/:id/suspension')
  updateSuspension(
    @Req() req: { user: { userId: string } },
    @Param('id') id: string,
    @Body() dto: UpdateSuspensionDto,
  ) {
    return this.adminService.updateSuspension(
      req.user.userId,
      id,
      dto.isSuspended,
    );
  }
}