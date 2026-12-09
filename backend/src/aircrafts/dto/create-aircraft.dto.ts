import {
  IsInt,
  IsNotEmpty,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateAircraftDto {
  @IsInt()
  @Min(1)
  airlineId!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  model!: string;

  @IsInt()
  @Min(1)
  seatCapacity!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  registration!: string;
}
