import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  IsEnum,
} from 'class-validator';

import { TravelClass } from '../../generated/prisma/enums';

export class CreateFlightSeatDto {
  @IsInt()
  @Min(1)
  flightId!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(4)
  seatNumber!: string;

  @IsOptional()
  @IsEnum(TravelClass)
  travelClass?: TravelClass;

  @IsOptional()
  @IsBoolean()
  isPromo?: boolean;

  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;
}
