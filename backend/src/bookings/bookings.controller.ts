import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '../generated/prisma/enums';
import { AuthGuard } from '../auth/guards/auth.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CreateBookingDto } from './dto/create-booking.dto';
import { BookingsService } from './bookings.service';
import { BookingRequestUser } from './booking-user.type';
import { Body } from '@nestjs/common';

type AuthenticatedRequest = Request & { user: BookingRequestUser };

@Controller('bookings')
@ApiTags('Bookings')
@ApiBearerAuth('bearer')
@Roles([UserRole.PASSENGER])
@UseGuards(AuthGuard, RolesGuard)
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post()
  create(@Req() request: AuthenticatedRequest, @Body() dto: CreateBookingDto) {
    return this.bookingsService.create(request.user.sub, dto);
  }

  @Get()
  findMine(@Req() request: AuthenticatedRequest) {
    return this.bookingsService.findMine(request.user.sub);
  }

  @Get('me')
  findMineAlias(@Req() request: AuthenticatedRequest) {
    return this.bookingsService.findMine(request.user.sub);
  }

  @Get(':id')
  findOne(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.bookingsService.findOneForOwner(id, request.user.sub);
  }

  @Patch(':id/cancel')
  cancel(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.bookingsService.cancel(id, request.user.sub);
  }
}
