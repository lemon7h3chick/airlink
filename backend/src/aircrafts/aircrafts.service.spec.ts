import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AircraftsService } from './aircrafts.service';
import { CreateAircraftDto } from './dto/create-aircraft.dto';
import { UpdateAircraftDto } from './dto/update-aircraft.dto';

describe('AircraftService', () => {
  const findMany = jest.fn();
  const create = jest.fn();
  const update = jest.fn();
  const deleteAircraft = jest.fn();
  const prisma = {
    aircraft: { findMany, create, update, delete: deleteAircraft },
  } as unknown as PrismaService;
  let service: AircraftsService;

  const aircraft = {
    id: 1,
    airlineId: 1,
    model: 'Airbus A320',
    seatCapacity: 180,
    registration: 'RP-C1234',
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
    deleteAircraft.mockReset();
    service = new AircraftsService(prisma);
  });

  it('returns the aircraft list from Prisma', async () => {
    findMany.mockResolvedValue([aircraft]);

    await expect(service.findAll()).resolves.toEqual([aircraft]);
    expect(findMany).toHaveBeenCalledTimes(1);
  });

  it('creates an aircraft with the supplied details', async () => {
    const data: CreateAircraftDto = {
      airlineId: 1,
      model: 'Airbus A320',
      seatCapacity: 180,
      registration: 'RP-C1234',
    };
    create.mockResolvedValue(aircraft);

    await expect(service.create(data)).resolves.toBe(aircraft);
    expect(create).toHaveBeenCalledWith({ data });
  });

  it('maps a duplicate registration to a conflict', async () => {
    create.mockRejectedValue(knownError('P2002'));

    await expect(
      service.create({
        airlineId: 1,
        model: 'Airbus A320',
        seatCapacity: 180,
        registration: 'RP-C1234',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('maps an invalid airline reference to a bad request', async () => {
    create.mockRejectedValue(knownError('P2003'));

    await expect(
      service.create({
        airlineId: 999,
        model: 'Airbus A320',
        seatCapacity: 180,
        registration: 'RP-C1234',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('updates an aircraft selected by its current registration', async () => {
    const data: UpdateAircraftDto = {
      registration: 'RP-C4321',
      seatCapacity: 186,
    };
    const updatedAircraft = { ...aircraft, ...data };
    update.mockResolvedValue(updatedAircraft);

    await expect(service.update('RP-C1234', data)).resolves.toEqual(
      updatedAircraft,
    );
    expect(update).toHaveBeenCalledWith({
      where: { registration: 'RP-C1234' },
      data,
    });
  });

  it('rejects an empty update without calling Prisma', async () => {
    await expect(service.update('RP-C1234', {})).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(update).not.toHaveBeenCalled();
  });

  it('maps a missing aircraft during update to not found', async () => {
    update.mockRejectedValue(knownError('P2025'));

    await expect(
      service.update('RP-C1234', { model: 'Updated model' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('maps a duplicate replacement registration to a conflict', async () => {
    update.mockRejectedValue(knownError('P2002'));

    await expect(
      service.update('RP-C1234', { registration: 'RP-C5678' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('maps an invalid airline reference during update to a bad request', async () => {
    update.mockRejectedValue(knownError('P2003'));

    await expect(
      service.update('RP-C1234', { airlineId: 999 }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('deletes an aircraft by its registration', async () => {
    deleteAircraft.mockResolvedValue(aircraft);

    await expect(service.delete('RP-C1234')).resolves.toBe(aircraft);
    expect(deleteAircraft).toHaveBeenCalledWith({
      where: { registration: 'RP-C1234' },
    });
  });

  it('maps a missing aircraft during delete to not found', async () => {
    deleteAircraft.mockRejectedValue(knownError('P2025'));

    await expect(service.delete('RP-C1234')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
