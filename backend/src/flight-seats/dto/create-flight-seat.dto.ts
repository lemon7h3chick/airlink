import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateFlightSeatDto {
  @IsInt()
  @Min(1)
  flightId!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(4)
  seatNumber!: string;

  @IsOptional()
  @IsBoolean()
  isPromo?: boolean;

  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;
}
