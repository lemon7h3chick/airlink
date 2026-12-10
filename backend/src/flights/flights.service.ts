import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateFlightDto } from './dto/create-flight.dto';
import { UpdateFlightDto } from './dto/update-flight.dto';
import { Prisma } from '../generated/prisma/client';

@Injectable()
export class FlightsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.flight.findMany();
  }

  async create(data: CreateFlightDto) {
    try {
      return await this.prisma.flight.create({ data });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw new BadRequestException(
          'One or more referenced airline, aircraft, or airport records do not exist.',
        );
      }

      throw error;
    }
  }

  async update(id: number, data: UpdateFlightDto) {
    if (!data || !Object.values(data).some((value) => value !== undefined))
      throw new BadRequestException('Provide at least one field to update');

    try {
      return await this.prisma.flight.update({ where: { id }, data });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025')
          throw new NotFoundException(`Flight with ID "${id}" was not found`);
        if (error.code === 'P2003')
          throw new BadRequestException(
            'One or more referenced airline, aircraft, or airport records do not exist.',
          );
      }

      throw error;
    }
  }

  async delete(id: number) {
    try {
      return await this.prisma.flight.delete({ where: { id } });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025')
          throw new NotFoundException(`Flight with ID "${id}" was not found`);
        if (error.code === 'P2003')
          throw new ConflictException(
            `Flight with ID "${id}" cannot be deleted because it has associated seats or bookings`,
          );
      }
      throw error;
    }
  }
}
