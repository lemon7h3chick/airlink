import { Type } from 'class-transformer';
import {
  IsDate,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateFlightDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(10)
  flightNumber!: string;

  @IsInt()
  @Min(1)
  airlineId!: number;

  @IsInt()
  @Min(1)
  aircraftId!: number;

  @IsInt()
  @Min(1)
  originId!: number;

  @IsInt()
  @Min(1)
  destId!: number;

  @Type(() => Date)
  @IsDate()
  departureAt!: Date;

  @Type(() => Date)
  @IsDate()
  arrivalAt!: Date;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  basePrice!: number;
}
