import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AircraftsService } from './aircrafts.service';

@Controller('aircrafts')
@ApiTags('Aircraft')
export class AircraftsController {
  constructor(private readonly aircraftsService: AircraftsService) {}

  @Get()
  findAll() {
    return this.aircraftsService.findAll();
  }
}
