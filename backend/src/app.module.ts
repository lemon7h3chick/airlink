import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { AirportsModule } from './airports/airports.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { AirlinesModule } from './airlines/airlines.module';
import { AircraftsModule } from './aircrafts/aircrafts.module';

@Module({
  imports: [
    PrismaModule,
    AirportsModule,
    AirlinesModule,
    AuthModule,
    UsersModule,
    AircraftsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
