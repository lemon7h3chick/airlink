import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../generated/prisma/enums';
import { AdminUsersQueryDto } from './dto/admin-users-query.dto';
import { UpdateAdminUserDto } from './dto/update-admin-user.dto';
import { UsersService } from './users.service';
type AuthenticatedRequest = Request & { user: { sub: number; role: UserRole } };
@Controller('admin/users')
@ApiTags('Admin Users')
@ApiBearerAuth('bearer')
@UseGuards(AuthGuard, RolesGuard)
@Roles([UserRole.ADMIN])
export class AdminUsersController {
  constructor(private readonly usersService: UsersService) {}
  @Get() findAll(@Query() query: AdminUsersQueryDto) {
    return this.usersService.findAllForAdmin(query);
  }
  @Patch(':id') update(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
    @Body() dto: UpdateAdminUserDto,
  ) {
    return this.usersService.updateForAdmin(id, request.user.sub, dto);
  }
}
