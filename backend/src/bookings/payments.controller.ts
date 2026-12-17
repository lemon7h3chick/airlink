import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '../generated/prisma/enums';
import { AuthGuard } from '../auth/guards/auth.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { BookingRequestUser } from './booking-user.type';
import { BookingsService } from './bookings.service';
import { CreatePaymentDto } from './dto/create-payment.dto';

type AuthenticatedRequest = Request & { user: BookingRequestUser };

@Controller('payments')
@ApiTags('Payments')
@ApiBearerAuth('bearer')
@Roles([UserRole.PASSENGER])
@UseGuards(AuthGuard, RolesGuard)
export class PaymentsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post()
  create(@Req() request: AuthenticatedRequest, @Body() dto: CreatePaymentDto) {
    return this.bookingsService.pay(request.user.sub, dto);
  }
}
