import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '../auth/guards/auth.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UserRole } from '../generated/prisma/enums';
import { AdminBookingsQueryDto } from './dto/admin-bookings-query.dto';
import { BookingsService } from './bookings.service';

@Controller('admin/bookings')
@ApiTags('Admin Bookings')
@ApiBearerAuth('bearer')
@UseGuards(AuthGuard, RolesGuard)
@Roles([UserRole.ADMIN])
export class AdminBookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Get()
  findAll(@Query() query: AdminBookingsQueryDto) {
    return this.bookingsService.findAllForAdmin(query.status);
  }

  @Patch(':id/cancel')
  cancel(@Param('id', ParseIntPipe) id: number) {
    return this.bookingsService.cancelBooking(id);
  }
}

@Controller('admin/dashboard')
@ApiTags('Admin Dashboard')
@ApiBearerAuth('bearer')
@UseGuards(AuthGuard, RolesGuard)
@Roles([UserRole.ADMIN])
export class AdminDashboardController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Get()
  summary() {
    return this.bookingsService.getDashboardSummary();
  }
}
