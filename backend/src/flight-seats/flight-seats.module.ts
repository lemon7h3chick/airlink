import { Module } from '@nestjs/common';
import { FlightSeatsService } from './flight-seats.service';
import { AdminFlightSeatsController } from './admin-flight-seats.controller';
import { AuthModule } from '../auth/auth.module';
import { FlightSeatsController } from './flight-seats.controller';

@Module({
  imports: [AuthModule],
  providers: [FlightSeatsService],
  controllers: [FlightSeatsController, AdminFlightSeatsController],
})
export class FlightSeatsModule {}
