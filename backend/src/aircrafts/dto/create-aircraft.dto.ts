import {
  IsInt,
  IsNotEmpty,
  IsString,
  IsEnum,
  IsOptional,
  IsDivisibleBy,
  MaxLength,
  Min,
} from 'class-validator';
import { AircraftCabinLayout } from '../../generated/prisma/enums';

export class CreateAircraftDto {
  @IsInt()
  @Min(1)
  airlineId!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  model!: string;

  @IsInt()
  @Min(6)
  @IsDivisibleBy(6, { message: 'Seat capacity must be a multiple of six' })
  seatCapacity!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  registration!: string;

  @IsOptional()
  @IsEnum(AircraftCabinLayout)
  cabinLayout?: AircraftCabinLayout;
}
