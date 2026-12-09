import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AdminAirlinesController } from './admin-airlines.controller';
import { AirlinesController } from './airlines.controller';
import { AirlinesService } from './airlines.service';

@Module({
  imports: [AuthModule],
  controllers: [AirlinesController, AdminAirlinesController],
  providers: [AirlinesService],
})
export class AirlinesModule {}
