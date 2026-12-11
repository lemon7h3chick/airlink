import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { FlightSeatsService } from './flight-seats.service';

@Controller('flights/:flightId/seats')
export class FlightSeatsController {
  constructor(private readonly flightSeatsService: FlightSeatsService) {}

  @Get()
  findByFlight(@Param('flightId', ParseIntPipe) flightId: number) {
    return this.flightSeatsService.findByFlight(flightId);
  }
}
