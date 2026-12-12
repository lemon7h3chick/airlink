import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsDateString,
  Matches,
  Max,
  Min,
  IsString,
  Length,
} from 'class-validator';
export class SearchFlightsDto {
  @IsOptional() @IsString() @Length(3, 3) origin?: string;
  @IsOptional() @IsString() @Length(3, 3) destination?: string;
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date?: string;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(120)
  passengers?: number;
}
