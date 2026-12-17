import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import {
  AircraftCabinLayout,
  FlightStatus,
  TravelClass,
} from '../generated/prisma/enums';
import { PrismaService } from '../prisma/prisma.service';
import { FlightsService } from './flights.service';
import { CreateFlightDto } from './dto/create-flight.dto';
import { UpdateFlightDto } from './dto/update-flight.dto';

describe('FlightsService', () => {
  const findMany = jest.fn();
  const findFlight = jest.fn();
  const findAircraft = jest.fn();
  const createFlight = jest.fn();
  const createSeats = jest.fn();
  const transaction = jest.fn();
  const tx = {
    flight: { create: createFlight },
    flightSeat: { createMany: createSeats },
  };
  const update = jest.fn();
  const deleteFlight = jest.fn();
  const prisma = {
    flight: { findMany, findUnique: findFlight, update, delete: deleteFlight },
    aircraft: { findUnique: findAircraft },
    $transaction: transaction,
  } as unknown as PrismaService;
  let service: FlightsService;

  const flight = {
    id: 1,
    flightNumber: 'PR123',
    airlineId: 1,
    aircraftId: 1,
    originId: 1,
    destId: 2,
    departureAt: new Date('2027-01-15T02:00:00.000Z'),
    arrivalAt: new Date('2027-01-15T04:00:00.000Z'),
    basePrice: 5499.5,
    status: 'SCHEDULED',
  };

  const knownError = (code: string) =>
    new Prisma.PrismaClientKnownRequestError('Database constraint failed', {
      code,
      clientVersion: 'test',
    });

  beforeEach(() => {
    findMany.mockReset();
    findFlight
      .mockReset()
      .mockResolvedValue({ status: FlightStatus.SCHEDULED });
    findAircraft.mockReset().mockResolvedValue({
      seatCapacity: 120,
      cabinLayout: AircraftCabinLayout.ECONOMY_ONLY,
    });
    createFlight.mockReset().mockResolvedValue(flight);
    createSeats.mockReset().mockResolvedValue({ count: 120 });
    update.mockReset();
    deleteFlight.mockReset();
    transaction
      .mockReset()
      .mockImplementation((callback: (value: typeof tx) => unknown) =>
        callback(tx),
      );
    service = new FlightsService(prisma);
  });

  it('returns the flight list from Prisma', async () => {
    findMany.mockResolvedValue([
      {
        ...flight,
        flightSeats: [
          { id: 1, travelClass: TravelClass.ECONOMY, isPromo: false },
          { id: 2, travelClass: TravelClass.ECONOMY, isPromo: false },
        ],
      },
    ]);

    await expect(service.findAll()).resolves.toEqual([
      {
        ...flight,
        availableSeatsByClass: { ECONOMY: 2, BUSINESS: 0, FIRST: 0 },
        lowestFare: 5499.5,
        seatsAvailable: 2,
      },
    ]);
    expect(findMany).toHaveBeenCalledTimes(1);
  });

  it('returns every flight for admin management, including past and cancelled records', async () => {
    const records = [
      { ...flight, departureAt: new Date('2020-01-01T00:00:00.000Z') },
      { ...flight, id: 2, status: FlightStatus.CANCELLED },
    ];
    findMany.mockResolvedValue(records);

    await expect(service.findAllForAdmin()).resolves.toBe(records);
    expect(findMany).toHaveBeenCalledWith({
      orderBy: { departureAt: 'asc' },
    });
  });

  it('filters by airport codes and Manila departure date, and applies passenger seat counts', async () => {
    findMany.mockResolvedValue([
      {
        ...flight,
        flightSeats: [
          { id: 1, travelClass: TravelClass.ECONOMY, isPromo: false },
          { id: 2, travelClass: TravelClass.ECONOMY, isPromo: false },
        ],
      },
      { ...flight, id: 2, flightSeats: [{ id: 3 }] },
    ]);
    const result = await service.findAll({
      origin: 'mnl',
      destination: 'ceb',
      date: '2027-01-15',
      passengers: 2,
    });
    expect(result).toEqual([
      {
        ...flight,
        availableSeatsByClass: { ECONOMY: 2, BUSINESS: 0, FIRST: 0 },
        lowestFare: 5499.5,
        seatsAvailable: 2,
      },
    ]);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          origin: { code: 'MNL' },
          destination: { code: 'CEB' },
          departureAt: {
            gte: new Date('2027-01-14T16:00:00.000Z'),
            lt: new Date('2027-01-15T16:00:00.000Z'),
          },
        },
      }),
    );
  });

  it('creates a flight with the supplied details', async () => {
    const data: CreateFlightDto = {
      flightNumber: 'PR123',
      airlineId: 1,
      aircraftId: 1,
      originId: 1,
      destId: 2,
      departureAt: new Date('2027-01-15T02:00:00.000Z'),
      arrivalAt: new Date('2027-01-15T04:00:00.000Z'),
      basePrice: 5499.5,
    };
    await expect(service.create(data)).resolves.toBe(flight);
    expect(findAircraft).toHaveBeenCalledWith({
      where: { id: 1 },
      select: { seatCapacity: true, cabinLayout: true },
    });
    expect(createFlight).toHaveBeenCalledWith({ data });
    expect(createSeats).toHaveBeenCalledWith({
      data: expect.arrayContaining([
        expect.objectContaining({
          flightId: 1,
          seatNumber: '1A',
          travelClass: TravelClass.ECONOMY,
        }),
      ]),
    });
    expect(createSeats.mock.calls[0][0].data).toHaveLength(120);
  });

  it('maps an invalid airline, aircraft, or airport reference to a bad request', async () => {
    createFlight.mockRejectedValue(knownError('P2003'));

    await expect(
      service.create({
        flightNumber: 'PR123',
        airlineId: 1,
        aircraftId: 999,
        originId: 1,
        destId: 2,
        departureAt: new Date('2027-01-15T02:00:00.000Z'),
        arrivalAt: new Date('2027-01-15T04:00:00.000Z'),
        basePrice: 5499.5,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('updates a flight selected by its id', async () => {
    const data: UpdateFlightDto = {
      flightNumber: 'PR124',
      basePrice: 5999.5,
      status: FlightStatus.BOARDING,
    };
    const updatedFlight = { ...flight, ...data };
    update.mockResolvedValue(updatedFlight);

    await expect(service.update(1, data)).resolves.toEqual(updatedFlight);
    expect(update).toHaveBeenCalledWith({
      where: { id: 1 },
      data,
    });
  });

  it.each([
    [FlightStatus.SCHEDULED, FlightStatus.BOARDING],
    [FlightStatus.BOARDING, FlightStatus.DEPARTED],
    [FlightStatus.DEPARTED, FlightStatus.ARRIVED],
  ])('allows flight status to advance from %s to %s', async (current, next) => {
    findFlight.mockResolvedValue({ status: current });
    update.mockResolvedValue({ ...flight, status: next });

    await expect(service.update(1, { status: next })).resolves.toEqual({
      ...flight,
      status: next,
    });
  });

  it.each([
    [FlightStatus.SCHEDULED, FlightStatus.DEPARTED],
    [FlightStatus.BOARDING, FlightStatus.SCHEDULED],
    [FlightStatus.DEPARTED, FlightStatus.CANCELLED],
    [FlightStatus.ARRIVED, FlightStatus.BOARDING],
    [FlightStatus.CANCELLED, FlightStatus.SCHEDULED],
  ])('rejects flight status change from %s to %s', async (current, next) => {
    findFlight.mockResolvedValue({ status: current });

    await expect(service.update(1, { status: next })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(update).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
  });

  it('maps a missing flight during status change to not found', async () => {
    findFlight.mockResolvedValue(null);

    await expect(
      service.update(1, { status: FlightStatus.BOARDING }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(update).not.toHaveBeenCalled();
  });

  it('rejects an empty update without calling Prisma', async () => {
    await expect(service.update(1, {})).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(update).not.toHaveBeenCalled();
  });

  it('maps a missing flight during update to not found', async () => {
    update.mockRejectedValue(knownError('P2025'));

    await expect(
      service.update(1, { basePrice: 5999.5 }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('maps an invalid reference during update to a bad request', async () => {
    update.mockRejectedValue(knownError('P2003'));

    await expect(service.update(1, { aircraftId: 999 })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('deletes a flight by its id', async () => {
    deleteFlight.mockResolvedValue(flight);

    await expect(service.delete(1)).resolves.toBe(flight);
    expect(deleteFlight).toHaveBeenCalledWith({
      where: { id: 1 },
    });
  });

  it('maps a missing flight during delete to not found', async () => {
    deleteFlight.mockRejectedValue(knownError('P2025'));

    await expect(service.delete(1)).rejects.toBeInstanceOf(NotFoundException);
  });
  it('cancels linked bookings and refunds demo payments with the flight in one transaction', async () => {
    findFlight.mockResolvedValue({ status: FlightStatus.BOARDING });
    const tx = {
      flight: {
        update: jest
          .fn()
          .mockResolvedValue({ ...flight, status: FlightStatus.CANCELLED }),
      },
      booking: {
        findMany: jest.fn().mockResolvedValue([{ id: 8 }]),
        updateMany: jest.fn(),
      },
      ticket: {
        findMany: jest.fn().mockResolvedValue([{ seatId: 21 }]),
        updateMany: jest.fn(),
      },
      flightSeat: { updateMany: jest.fn() },
      payment: { updateMany: jest.fn() },
    };
    (prisma.$transaction as jest.Mock).mockImplementation(
      (callback: (value: typeof tx) => unknown) => callback(tx),
    );

    await service.update(1, { status: FlightStatus.CANCELLED });

    expect(tx.flightSeat.updateMany).toHaveBeenCalledWith({
      where: { id: { in: [21] } },
      data: { isAvailable: true },
    });
    expect(tx.ticket.updateMany).toHaveBeenCalledWith({
      where: { bookingId: { in: [8] } },
      data: { seatId: null },
    });
    expect(tx.payment.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: 'REFUNDED' } }),
    );
    expect(tx.booking.updateMany).toHaveBeenCalledWith({
      where: { id: { in: [8] } },
      data: { status: 'CANCELLED', expiresAt: null },
    });
  });
});
