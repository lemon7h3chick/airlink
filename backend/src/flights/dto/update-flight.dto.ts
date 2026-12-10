import { PartialType } from '@nestjs/mapped-types';
import { IsEnum, IsOptional } from 'class-validator';
import { FlightStatus } from '../../generated/prisma/enums';
import { CreateFlightDto } from './create-flight.dto';

export class UpdateFlightDto extends PartialType(CreateFlightDto) {
  @IsOptional()
  @IsEnum(FlightStatus)
  status?: FlightStatus;
}
