import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { AirportsModule } from './airports/airports.module';

@Module({
  imports: [PrismaModule, AirportsModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
