import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AirlinesService } from './airlines.service';
import { CreateAirlineDto } from './dto/create-airline.dto';
import { UpdateAirlineDto } from './dto/update-airline.dto';

describe('AirlinesService', () => {
  const findMany = jest.fn();
  const create = jest.fn();
  const update = jest.fn();
  const deleteAirline = jest.fn();
  const prisma = {
    airline: { findMany, create, update, delete: deleteAirline },
  } as unknown as PrismaService;
  let service: AirlinesService;

  const airline = {
    id: 1,
    code: 'PR',
    name: 'Philippine Airlines',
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
    deleteAirline.mockReset();
    service = new AirlinesService(prisma);
  });

  it('lists airlines ordered by name', async () => {
    findMany.mockResolvedValue([airline]);

    await expect(service.findAll()).resolves.toEqual([airline]);
    expect(findMany).toHaveBeenCalledWith({ orderBy: { name: 'asc' } });
  });

  it('creates an airline with the supplied code and name', async () => {
    const data: CreateAirlineDto = {
      code: 'PR',
      name: 'Philippine Airlines',
    };
    create.mockResolvedValue(airline);

    await expect(service.create(data)).resolves.toBe(airline);
    expect(create).toHaveBeenCalledWith({ data });
  });

  it('maps a duplicate airline code to a conflict', async () => {
    create.mockRejectedValue(duplicateError());

    await expect(
      service.create({ code: 'PR', name: 'Philippine Airlines' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('updates an airline by its current code', async () => {
    const data: UpdateAirlineDto = { code: '5J', name: 'Cebu Pacific' };
    const updatedAirline = { ...airline, ...data };
    update.mockResolvedValue(updatedAirline);

    await expect(service.update('PR', data)).resolves.toEqual(updatedAirline);
    expect(update).toHaveBeenCalledWith({ where: { code: 'PR' }, data });
  });

  it('rejects an empty update without calling Prisma', async () => {
    await expect(service.update('PR', {})).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(update).not.toHaveBeenCalled();
  });

  it('maps a missing airline during update to not found', async () => {
    update.mockRejectedValue(missingError());

    await expect(
      service.update('PR', { name: 'Updated name' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('maps a duplicate replacement code during update to conflict', async () => {
    update.mockRejectedValue(duplicateError());

    await expect(service.update('PR', { code: '5J' })).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('deletes an airline by its code', async () => {
    deleteAirline.mockResolvedValue(airline);

    await expect(service.delete('PR')).resolves.toBe(airline);
    expect(deleteAirline).toHaveBeenCalledWith({ where: { code: 'PR' } });
  });

  it('maps a missing airline during delete to not found', async () => {
    deleteAirline.mockRejectedValue(missingError());

    await expect(service.delete('PR')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
