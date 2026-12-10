import { Module } from '@nestjs/common';
import { FlightsController } from './flights.controller';
import { FlightsService } from './flights.service';
import { AuthModule } from '../auth/auth.module';
import { AdminFlightsController } from './admin-flights.controller';

@Module({
  imports: [AuthModule],
  controllers: [FlightsController, AdminFlightsController],
  providers: [FlightsService],
})
export class FlightsModule {}
