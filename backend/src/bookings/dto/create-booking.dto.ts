import { Transform, Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsBoolean,
  IsArray,
  IsDate,
  IsEnum,
  Equals,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { IdType, TravelClass } from '../../generated/prisma/enums';

export class CreateBookingPassengerDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  firstName!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  lastName!: string;

  @Type(() => Date)
  @IsDate()
  dateOfBirth!: Date;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.toUpperCase() : value,
  )
  @IsEnum(IdType)
  idType?: IdType;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  idNumber?: string;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.toUpperCase() : value,
  )
  @IsEnum(TravelClass)
  @Equals(TravelClass.ECONOMY, {
    message: 'Only Economy fares are configured for this flight',
  })
  travelClass?: TravelClass;

  @IsOptional()
  @IsBoolean()
  isLapInfant?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  seatId?: number;
}

export class CreateBookingDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  flightId!: number;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateBookingPassengerDto)
  passengers!: CreateBookingPassengerDto[];
}
