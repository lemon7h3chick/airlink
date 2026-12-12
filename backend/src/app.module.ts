import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { AirportsModule } from './airports/airports.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { AirlinesModule } from './airlines/airlines.module';
import { AircraftsModule } from './aircrafts/aircrafts.module';
import { FlightsModule } from './flights/flights.module';
import { FlightSeatsModule } from './flight-seats/flight-seats.module';
import { BookingsModule } from './bookings/bookings.module';

@Module({
  imports: [
    PrismaModule,
    AirportsModule,
    AirlinesModule,
    AuthModule,
    UsersModule,
    AircraftsModule,
    FlightsModule,
    FlightSeatsModule,
    BookingsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
