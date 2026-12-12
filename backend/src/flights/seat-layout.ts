import { BadRequestException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { AircraftCabinLayout, TravelClass } from '../generated/prisma/enums';

export type SeatLayoutRow = { seatNumber: string; travelClass: TravelClass };
const letters = ['A', 'B', 'C', 'D', 'E', 'F'];

export function createSeatLayout(
  capacity: number,
  layout: AircraftCabinLayout,
): SeatLayoutRow[] {
  if (!Number.isInteger(capacity) || capacity < 6 || capacity % 6 !== 0)
    throw new BadRequestException(
      'Aircraft capacity must be a multiple of six',
    );

  const rows = capacity / 6;
  let firstRows = 0;
  let businessRows = 0;
  if (layout === AircraftCabinLayout.ECONOMY_BUSINESS) {
    businessRows = Math.max(1, Math.round(rows * 0.2));
  } else if (layout === AircraftCabinLayout.ALL_CLASSES) {
    firstRows = Math.max(1, Math.round(rows * 0.05));
    businessRows = Math.max(1, Math.round(rows * 0.2));
  }
  if (firstRows + businessRows >= rows)
    throw new BadRequestException(
      'Aircraft capacity is too small for this cabin layout',
    );

  return Array.from({ length: capacity }, (_, index) => {
    const row = Math.floor(index / 6) + 1;
    const seatLetter = letters[index % 6];
    let travelClass: TravelClass = TravelClass.ECONOMY;
    if (row <= firstRows) travelClass = TravelClass.FIRST;
    else if (row <= firstRows + businessRows)
      travelClass = TravelClass.BUSINESS;
    return { seatNumber: `${row}${seatLetter}`, travelClass };
  });
}

export function classFare(
  basePrice: Prisma.Decimal | number | string,
  travelClass: TravelClass,
  isPromo = false,
) {
  const multiplier =
    travelClass === TravelClass.FIRST
      ? '3'
      : travelClass === TravelClass.BUSINESS
        ? '2'
        : '1';
  const fare = new Prisma.Decimal(basePrice).mul(multiplier);
  return (isPromo ? fare.mul('0.9') : fare).toDecimalPlaces(2);
}
