import { Module } from '@nestjs/common';
import { AirportsController } from './airports.controller';
import { AirportsService } from './airports.service';
import { AdminAirportsController } from './admin-airports.controller';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [AirportsController, AdminAirportsController],
  providers: [AirportsService],
})
export class AirportsModule {}
