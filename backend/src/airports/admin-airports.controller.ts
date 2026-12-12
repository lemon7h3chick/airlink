import {
  Body,
  Controller,
  Delete,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { AirportsService } from './airports.service';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UserRole } from '../generated/prisma/enums';
import { CreateAirportDto } from './dto/create-airport.dto';
import { UpdateAirportDto } from './dto/update-airport.dto';

@Controller('admin/airports')
@ApiTags('Admin Airports')
@ApiBearerAuth('bearer')
@Roles([UserRole.ADMIN])
@UseGuards(AuthGuard, RolesGuard)
export class AdminAirportsController {
  constructor(private readonly airportsService: AirportsService) {}

  @Post()
  create(@Body() data: CreateAirportDto) {
    return this.airportsService.create(data);
  }

  @Patch(':code')
  update(@Param('code') code: string, @Body() data: UpdateAirportDto) {
    return this.airportsService.update(code, data);
  }

  @Delete(':code')
  delete(@Param('code') code: string) {
    return this.airportsService.delete(code);
  }
}
