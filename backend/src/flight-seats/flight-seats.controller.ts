import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { FlightSeatsService } from './flight-seats.service';

@Controller('flights/:flightId/seats')
@ApiTags('Flight Seats')
export class FlightSeatsController {
  constructor(private readonly flightSeatsService: FlightSeatsService) {}

  @Get()
  findByFlight(@Param('flightId', ParseIntPipe) flightId: number) {
    return this.flightSeatsService.findByFlight(flightId);
  }
}
