import { Controller, Get } from '@nestjs/common';
import { AircraftsService } from './aircrafts.service';

@Controller('aircrafts')
export class AircraftsController {
  constructor(private readonly aircraftsService: AircraftsService) {}

  @Get()
  findAll() {
    return this.aircraftsService.findAll();
  }
}
