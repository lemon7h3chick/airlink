import { Module } from '@nestjs/common';
import { FlightSeatsService } from './flight-seats.service';

@Module({
  providers: [FlightSeatsService],
})
export class FlightSeatsModule {}
