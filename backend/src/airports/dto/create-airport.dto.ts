import { IsNotEmpty, IsString, Length, MaxLength } from 'class-validator';

export class CreateAirportDto {
  @IsString()
  @IsNotEmpty()
  @Length(3, 3)
  code!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  city!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name!: string;
}
