import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import {
  AdminBookingsController,
  AdminDashboardController,
} from './admin-bookings.controller';
import { BookingsController } from './bookings.controller';
import { PaymentsController } from './payments.controller';
import { BookingsService } from './bookings.service';

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [
    BookingsController,
    PaymentsController,
    AdminBookingsController,
    AdminDashboardController,
  ],
  providers: [BookingsService],
})
export class BookingsModule {}
