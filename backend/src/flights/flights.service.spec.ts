import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { FlightStatus } from '../generated/prisma/enums';
import { PrismaService } from '../prisma/prisma.service';
import { FlightsService } from './flights.service';
import { CreateFlightDto } from './dto/create-flight.dto';
import { UpdateFlightDto } from './dto/update-flight.dto';

describe('FlightsService', () => {
  const findMany = jest.fn();
  const create = jest.fn();
  const update = jest.fn();
  const deleteFlight = jest.fn();
  const prisma = {
    flight: { findMany, create, update, delete: deleteFlight },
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
    create.mockReset();
    update.mockReset();
    deleteFlight.mockReset();
    service = new FlightsService(prisma);
  });

  it('returns the flight list from Prisma', async () => {
    findMany.mockResolvedValue([flight]);

    await expect(service.findAll()).resolves.toEqual([flight]);
    expect(findMany).toHaveBeenCalledTimes(1);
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
    create.mockResolvedValue(flight);

    await expect(service.create(data)).resolves.toBe(flight);
    expect(create).toHaveBeenCalledWith({ data });
  });

  it('maps an invalid airline, aircraft, or airport reference to a bad request', async () => {
    create.mockRejectedValue(knownError('P2003'));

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
});
