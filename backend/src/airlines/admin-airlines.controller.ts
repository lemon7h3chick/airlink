import {
  Body,
  Controller,
  Delete,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '../generated/prisma/enums';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { AirlinesService } from './airlines.service';
import { CreateAirlineDto } from './dto/create-airline.dto';
import { UpdateAirlineDto } from './dto/update-airline.dto';

@Controller('admin/airlines')
@ApiTags('Admin Airlines')
@ApiBearerAuth('bearer')
@Roles([UserRole.ADMIN])
@UseGuards(AuthGuard, RolesGuard)
export class AdminAirlinesController {
  constructor(private readonly airlinesService: AirlinesService) {}

  @Post()
  create(@Body() data: CreateAirlineDto) {
    return this.airlinesService.create(data);
  }

  @Patch(':code')
  update(@Param('code') code: string, @Body() data: UpdateAirlineDto) {
    return this.airlinesService.update(code, data);
  }

  @Delete(':code')
  delete(@Param('code') code: string) {
    return this.airlinesService.delete(code);
  }
}
