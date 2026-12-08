import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAirportDto } from './dto/create-airport.dto';
import { Prisma } from '../generated/prisma/client';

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
}
