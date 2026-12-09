import { Module } from '@nestjs/common';
import { AircraftsService } from './aircrafts.service';

@Module({
  providers: [AircraftsService],
})
export class AircraftsModule {}
