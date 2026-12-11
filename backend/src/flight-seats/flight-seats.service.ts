import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateFlightSeatDto } from './dto/create-flight-seat.dto';
import { Prisma } from '../generated/prisma/client';
import { UpdateFlightSeatDto } from './dto/update-flight-seat.dto';

@Injectable()
export class FlightSeatsService {
  constructor(private readonly prisma: PrismaService) {}

  findByFlight(flightId: number) {
    return this.prisma.flightSeat.findMany({ where: { flightId } });
  }

  async create(data: CreateFlightSeatDto) {
    try {
      return await this.prisma.flightSeat.create({ data });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002')
          throw new ConflictException(
            `Seat number "${data.seatNumber}" already exists`,
          );
        if (error.code === 'P2003')
          throw new BadRequestException(
            `Flight ID "${data.flightId}" was not found`,
          );
      }
      throw error;
    }
  }

  async update(id: number, data: UpdateFlightSeatDto) {
    if (!data || !Object.values(data).some((value) => value !== undefined)) {
      throw new BadRequestException('Provide at least one field to update');
    }

    try {
      return await this.prisma.flightSeat.update({ where: { id }, data: data });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002')
          throw new ConflictException(
            `Seat number "${data.seatNumber}" already exists`,
          );
        if (error.code === 'P2025')
          throw new NotFoundException(
            `Flight seat with ID "${id}" does not exist`,
          );
      }
      throw error;
    }
  }

  async delete(id: number) {
    try {
      return await this.prisma.flightSeat.delete({ where: { id } });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025')
          throw new NotFoundException(
            `Flight seat with ID "${id}" does not exist`,
          );
        if (error.code === 'P2003')
          throw new ConflictException(
            `Flight seat with ID "${id}" cannot be deleted because it is associated with a booking`,
          );
      }

      throw error;
    }
  }
}
