import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAirportDto } from './dto/create-airport.dto';
import { Prisma } from '../generated/prisma/client';
import { UpdateAirportDto } from './dto/update-airport.dto';

@Injectable()
export class AirportsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.airport.findMany({ orderBy: { name: 'asc' } });
  }

  async create(data: CreateAirportDto) {
    try {
      return await this.prisma.airport.create({ data });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          `Airport code "${data.code}" already exists`,
        );
      }

      throw error;
    }
  }

  async update(code: string, data: UpdateAirportDto) {
    if (!data || Object.keys(data).length === 0)
      throw new BadRequestException('Provide at least one field to update');

    const attemptedCode = data.code ?? code;

    try {
      return await this.prisma.airport.update({
        where: { code },
        data: data,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025')
          throw new NotFoundException(
            `Airport with code "${code}" was not found`,
          );
        if (error.code === 'P2002')
          throw new ConflictException(
            `Airport code "${attemptedCode}" already exists`,
          );
      }

      throw error;
    }
  }

  async delete(code: string) {
    try {
      return await this.prisma.airport.delete({ where: { code } });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException(
          `Airport with code "${code}" was not found`,
        );
      }

      throw error;
    }
  }
}
