import { Module } from '@nestjs/common';
import { AircraftsService } from './aircrafts.service';
import { AircraftsController } from './aircrafts.controller';
import { AdminAircraftsController } from './admin-aircrafts.controller';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  providers: [AircraftsService],
  controllers: [AircraftsController, AdminAircraftsController],
})
export class AircraftsModule {}
