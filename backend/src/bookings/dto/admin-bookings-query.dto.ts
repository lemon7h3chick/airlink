import { IsEnum, IsOptional } from 'class-validator';
import { BookingStatus } from '../../generated/prisma/enums';
export class AdminBookingsQueryDto {
  @IsOptional() @IsEnum(BookingStatus) status?: BookingStatus;
}
