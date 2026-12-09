import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAircraftDto } from './dto/create-aircraft.dto';
import { UpdateAircraftDto } from './dto/update-aircraft.dto';
import { Prisma } from '../generated/prisma/client';

@Injectable()
export class AircraftsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.aircraft.findMany();
  }

  async create(data: CreateAircraftDto) {
    try {
      return await this.prisma.aircraft.create({ data });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002')
          throw new ConflictException(
            `Aircraft registration "${data.registration}" already exists`,
          );
        if (error.code === 'P2003')
          throw new BadRequestException(
            `Airline with ID "${data.airlineId} does not exist"`,
          );
      }

      throw error;
    }
  }

  async update(registration: string, data: UpdateAircraftDto) {
    if (!data || Object.keys(data).length === 0)
      throw new BadRequestException('Provide at least one field to update');

    const attemtedRegistration = data.registration ?? registration;

    try {
      return await this.prisma.aircraft.update({
        where: { registration },
        data: data,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025')
          throw new NotFoundException(
            `Aircraft with registration "${registration}" was not found`,
          );
        if (error.code === 'P2002')
          throw new ConflictException(
            `Aircraft registration "${attemtedRegistration}" already exists`,
          );
        if (error.code === 'P2003')
          throw new BadRequestException(
            `Airline with ID "${data.airlineId} does not exist"`,
          );
      }

      throw error;
    }
  }

  async delete(registration: string) {
    try {
      return await this.prisma.aircraft.delete({ where: { registration } });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException(
          `Aircraft with registration "${registration}" was not found`,
        );
      }

      throw error;
    }
  }
}
