import {
  Body,
  Controller,
  Delete,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { FlightSeatsService } from './flight-seats.service';
import { UpdateFlightSeatDto } from './dto/update-flight-seat.dto';
import { CreateFlightSeatDto } from './dto/create-flight-seat.dto';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../generated/prisma/enums';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';

@Controller('admin/flight-seats')
@ApiTags('Admin Flight Seats')
@ApiBearerAuth('bearer')
@Roles([UserRole.ADMIN])
@UseGuards(AuthGuard, RolesGuard)
export class AdminFlightSeatsController {
  constructor(private readonly flightSeatsService: FlightSeatsService) {}

  @Post()
  create(@Body() data: CreateFlightSeatDto) {
    return this.flightSeatsService.create(data);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() data: UpdateFlightSeatDto,
  ) {
    return this.flightSeatsService.update(id, data);
  }

  @Delete(':id')
  delete(@Param('id', ParseIntPipe) id: number) {
    return this.flightSeatsService.delete(id);
  }
}
