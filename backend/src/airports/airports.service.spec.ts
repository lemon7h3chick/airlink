import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAirportDto } from './dto/create-airport.dto';
import { UpdateAirportDto } from './dto/update-airport.dto';
import { AirportsService } from './airports.service';

describe('AirportsService', () => {
  const findMany = jest.fn();
  const create = jest.fn();
  const update = jest.fn();
  const deleteAirport = jest.fn();
  const prisma = {
    airport: { findMany, create, update, delete: deleteAirport },
  } as unknown as PrismaService;
  let service: AirportsService;

  const airport = {
    id: 1,
    code: 'MNL',
    city: 'Manila',
    name: 'Ninoy Aquino International Airport',
    timezone: 'Asia/Manila',
  };

  const duplicateError = () =>
    new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: 'test',
    });

  const missingError = () =>
    new Prisma.PrismaClientKnownRequestError('Record not found', {
      code: 'P2025',
      clientVersion: 'test',
    });

  beforeEach(() => {
    findMany.mockReset();
    create.mockReset();
    update.mockReset();
    deleteAirport.mockReset();
    service = new AirportsService(prisma);
  });

  it('lists airports ordered by name', async () => {
    findMany.mockResolvedValue([airport]);

    await expect(service.findAll()).resolves.toEqual([airport]);
    expect(findMany).toHaveBeenCalledWith({ orderBy: { name: 'asc' } });
  });

  it('creates an airport and lets Prisma provide its defaults', async () => {
    const data: CreateAirportDto = {
      code: 'MNL',
      city: 'Manila',
      name: 'Ninoy Aquino International Airport',
    };
    create.mockResolvedValue(airport);

    await expect(service.create(data)).resolves.toBe(airport);
    expect(create).toHaveBeenCalledWith({ data });
  });

  it('maps a duplicate airport code to a conflict', async () => {
    create.mockRejectedValue(duplicateError());

    await expect(
      service.create({ code: 'MNL', city: 'Manila', name: 'Airport' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('updates an airport selected by its current code', async () => {
    const data: UpdateAirportDto = { code: 'CEB', city: 'Cebu' };
    const updatedAirport = { ...airport, ...data };
    update.mockResolvedValue(updatedAirport);

    await expect(service.update('MNL', data)).resolves.toEqual(updatedAirport);
    expect(update).toHaveBeenCalledWith({ where: { code: 'MNL' }, data });
  });

  it('rejects an empty update without calling Prisma', async () => {
    await expect(service.update('MNL', {})).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(update).not.toHaveBeenCalled();
  });

  it('maps a missing airport during update to not found', async () => {
    update.mockRejectedValue(missingError());

    await expect(service.update('MNL', { city: 'Manila' })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('maps a duplicate new code during update to conflict', async () => {
    update.mockRejectedValue(duplicateError());

    await expect(service.update('MNL', { code: 'CEB' })).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('deletes an airport selected by its code', async () => {
    deleteAirport.mockResolvedValue(airport);

    await expect(service.delete('MNL')).resolves.toBe(airport);
    expect(deleteAirport).toHaveBeenCalledWith({ where: { code: 'MNL' } });
  });

  it('maps a missing airport during delete to not found', async () => {
    deleteAirport.mockRejectedValue(missingError());

    await expect(service.delete('MNL')).rejects.toBeInstanceOf(NotFoundException);
  });
});
