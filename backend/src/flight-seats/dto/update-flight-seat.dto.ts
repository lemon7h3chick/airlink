import { OmitType, PartialType } from '@nestjs/mapped-types';
import { CreateFlightSeatDto } from './create-flight-seat.dto';

export class UpdateFlightSeatDto extends PartialType(
  OmitType(CreateFlightSeatDto, ['flightId'] as const),
) {}
