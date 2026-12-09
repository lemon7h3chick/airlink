import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateAirlineDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(3)
  code!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  logoUrl?: string;
}
