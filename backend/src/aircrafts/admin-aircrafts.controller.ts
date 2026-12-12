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
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UserRole } from '../generated/prisma/enums';
import { AircraftsService } from './aircrafts.service';
import { CreateAircraftDto } from './dto/create-aircraft.dto';
import { UpdateAircraftDto } from './dto/update-aircraft.dto';

@Controller('admin/aircrafts')
@ApiTags('Admin Aircraft')
@ApiBearerAuth('bearer')
@Roles([UserRole.ADMIN])
@UseGuards(AuthGuard, RolesGuard)
export class AdminAircraftsController {
  constructor(private readonly aircraftsService: AircraftsService) {}

  @Post()
  create(@Body() data: CreateAircraftDto) {
    return this.aircraftsService.create(data);
  }

  @Patch(':registration')
  update(
    @Param('registration') registration: string,
    @Body() data: UpdateAircraftDto,
  ) {
    return this.aircraftsService.update(registration, data);
  }

  @Delete(':registration')
  delete(@Param('registration') registration: string) {
    return this.aircraftsService.delete(registration);
  }
}
