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
import { classFare } from '../flights/seat-layout';

@Injectable()
export class FlightSeatsService {
  constructor(private readonly prisma: PrismaService) {}

  async findByFlight(flightId: number) {
    await this.prisma.$transaction(async (tx) => {
      const expired = await tx.booking.findMany({
        where: {
          status: 'PENDING',
          expiresAt: { lte: new Date() },
          tickets: { some: { flightId } },
        },
        select: { id: true, tickets: { select: { seatId: true } } },
      });
      const bookingIds = expired.map(({ id }) => id);
      if (!bookingIds.length) return;

      const seatIds = expired.flatMap(({ tickets }) =>
        tickets.flatMap(({ seatId }) => (seatId === null ? [] : [seatId])),
      );
      if (seatIds.length) {
        await tx.flightSeat.updateMany({
          where: { id: { in: seatIds } },
          data: { isAvailable: true },
        });
        await tx.ticket.updateMany({
          where: { bookingId: { in: bookingIds } },
          data: { seatId: null },
        });
      }
      await tx.booking.updateMany({
        where: { id: { in: bookingIds } },
        data: { status: 'CANCELLED', expiresAt: null },
      });
    });
    const flight = await this.prisma.flight.findUnique({
      where: { id: flightId },
      select: { basePrice: true },
    });
    if (!flight)
      throw new NotFoundException(`Flight with ID "${flightId}" was not found`);
    const seats = await this.prisma.flightSeat.findMany({
      where: { flightId },
      orderBy: { seatNumber: 'asc' },
    });
    return seats.map((seat) => ({
      ...seat,
      originalFare: classFare(flight.basePrice, seat.travelClass).toNumber(),
      fare: classFare(
        flight.basePrice,
        seat.travelClass,
        seat.isPromo,
      ).toNumber(),
    }));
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
