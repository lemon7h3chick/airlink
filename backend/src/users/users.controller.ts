import { Body, Controller, Get, Patch, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '../auth/guards/auth.guard';
import { UserRole } from '../generated/prisma/enums';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UsersService } from './users.service';
type AuthenticatedRequest = Request & { user: { sub: number; role: UserRole } };
@Controller('users/me')
@ApiTags('Profile')
@ApiBearerAuth('bearer')
@UseGuards(AuthGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}
  @Get() getProfile(@Req() request: AuthenticatedRequest) {
    return this.usersService.getProfile(request.user.sub);
  }
  @Patch() updateProfile(
    @Req() request: AuthenticatedRequest,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.usersService.updateProfile(request.user.sub, dto);
  }
}
