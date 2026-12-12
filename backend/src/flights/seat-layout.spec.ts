import { BadRequestException } from '@nestjs/common';
import { AircraftCabinLayout, TravelClass } from '../generated/prisma/enums';
import { classFare, createSeatLayout } from './seat-layout';

describe('flight seat layout and fare rules', () => {
  it('creates a numbered six-seat row with an aisle after seat C', () => {
    expect(
      createSeatLayout(120, AircraftCabinLayout.ECONOMY_ONLY).slice(0, 6),
    ).toEqual([
      { seatNumber: '1A', travelClass: TravelClass.ECONOMY },
      { seatNumber: '1B', travelClass: TravelClass.ECONOMY },
      { seatNumber: '1C', travelClass: TravelClass.ECONOMY },
      { seatNumber: '1D', travelClass: TravelClass.ECONOMY },
      { seatNumber: '1E', travelClass: TravelClass.ECONOMY },
      { seatNumber: '1F', travelClass: TravelClass.ECONOMY },
    ]);
  });

  it('splits a 120-seat full cabin into 90 Economy, 24 Business, and 6 First seats', () => {
    const seats = createSeatLayout(120, AircraftCabinLayout.ALL_CLASSES);
    expect(seats).toHaveLength(120);
    expect(
      seats.filter((seat) => seat.travelClass === TravelClass.ECONOMY),
    ).toHaveLength(90);
    expect(
      seats.filter((seat) => seat.travelClass === TravelClass.BUSINESS),
    ).toHaveLength(24);
    expect(
      seats.filter((seat) => seat.travelClass === TravelClass.FIRST),
    ).toHaveLength(6);
  });

  it('applies class multipliers, then the 10 percent promo discount', () => {
    expect(classFare(2499, TravelClass.ECONOMY).toNumber()).toBe(2499);
    expect(classFare(2499, TravelClass.BUSINESS).toNumber()).toBe(4998);
    expect(classFare(2499, TravelClass.FIRST).toNumber()).toBe(7497);
    expect(classFare(2499, TravelClass.BUSINESS, true).toNumber()).toBe(4498.2);
  });

  it('rejects aircraft capacities that cannot form complete six-seat rows', () => {
    expect(() =>
      createSeatLayout(121, AircraftCabinLayout.ECONOMY_ONLY),
    ).toThrow(BadRequestException);
  });
});
