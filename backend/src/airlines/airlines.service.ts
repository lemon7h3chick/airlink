import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAirlineDto } from './dto/create-airline.dto';
import { UpdateAirlineDto } from './dto/update-airline.dto';
import { Prisma } from '../generated/prisma/client';

@Injectable()
export class AirlinesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.airline.findMany({ orderBy: { name: 'asc' } });
  }

  async create(data: CreateAirlineDto) {
    try {
      return await this.prisma.airline.create({ data });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          `Airline code "${data.code}" already exists`,
        );
      }

      throw error;
    }
  }

  async update(code: string, data: UpdateAirlineDto) {
    if (!data || Object.keys(data).length === 0)
      throw new BadRequestException('Provide at least one field to update');

    const attemptedCode = data.code ?? code;

    try {
      return await this.prisma.airline.update({ where: { code }, data: data });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025')
          throw new NotFoundException(
            `Airline with code "${code}" was not found`,
          );
        if (error.code === 'P2002')
          throw new ConflictException(
            `Airline code "${attemptedCode}" already exists`,
          );
      }

      throw error;
    }
  }

  async delete(code: string) {
    try {
      return await this.prisma.airline.delete({ where: { code } });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025')
          throw new NotFoundException(
            `Airline with code "${code}" was not found`,
          );
        if (error.code === 'P2003')
          throw new ConflictException(
            'Cannot delete airline while aircraft are assigned to it',
          );
      }

      throw error;
    }
  }
}
