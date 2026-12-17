import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateFlightDto } from './dto/create-flight.dto';
import { UpdateFlightDto } from './dto/update-flight.dto';
import { SearchFlightsDto } from './dto/search-flights.dto';
import { createSeatLayout, classFare } from './seat-layout';
import { Prisma } from '../generated/prisma/client';
import {
  BookingStatus,
  FlightStatus,
  PaymentStatus,
} from '../generated/prisma/enums';

@Injectable()
export class FlightsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllForAdmin() {
    return this.prisma.flight.findMany({
      orderBy: { departureAt: 'asc' },
    });
  }

  async findAll(query: SearchFlightsDto = {}) {
    const where: Prisma.FlightWhereInput = {};
    if (query.origin) where.origin = { code: query.origin.toUpperCase() };
    if (query.destination)
      where.destination = { code: query.destination.toUpperCase() };
    const now = new Date();
    where.departureAt = { gt: now };
    if (query.date) {
      // Search dates are calendar dates in Asia/Manila (UTC+8).
      const start = new Date(`${query.date}T00:00:00+08:00`);
      const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
      if (end <= now) return [];
      where.departureAt = { gte: start > now ? start : now, lt: end };
    }
    const flights = await this.prisma.flight.findMany({
      where,
      include: {
        airline: true,
        aircraft: true,
        origin: true,
        destination: true,
        flightSeats: {
          where: { isAvailable: true },
          select: { id: true, isPromo: true, travelClass: true },
        },
      },
      orderBy: { departureAt: 'asc' },
    });
    return flights
      .map(({ flightSeats, ...flight }) => {
        const availableSeatsByClass = {
          ECONOMY: flightSeats.filter((seat) => seat.travelClass === 'ECONOMY')
            .length,
          BUSINESS: flightSeats.filter(
            (seat) => seat.travelClass === 'BUSINESS',
          ).length,
          FIRST: flightSeats.filter((seat) => seat.travelClass === 'FIRST')
            .length,
        };
        const fares = flightSeats.map((seat) =>
          classFare(
            flight.basePrice,
            seat.travelClass,
            seat.isPromo,
          ).toNumber(),
        );
        return {
          ...flight,
          seatsAvailable: flightSeats.length,
          availableSeatsByClass,
          lowestFare: fares.length ? Math.min(...fares) : null,
        };
      })
      .filter(
        (flight) =>
          query.passengers === undefined ||
          flight.seatsAvailable >= query.passengers,
      );
  }

  async findOne(id: number) {
    const flight = await this.prisma.flight.findUnique({
      where: { id },
      include: {
        airline: true,
        aircraft: true,
        origin: true,
        destination: true,
        flightSeats: { orderBy: { seatNumber: 'asc' } },
      },
    });
    if (!flight)
      throw new NotFoundException(`Flight with ID "${id}" was not found`);
    return flight;
  }

  async create(data: CreateFlightDto) {
    try {
      const aircraft = await this.prisma.aircraft.findUnique({
        where: { id: data.aircraftId },
        select: { seatCapacity: true, cabinLayout: true },
      });
      if (!aircraft)
        throw new BadRequestException('The selected aircraft does not exist.');
      const seats = createSeatLayout(
        aircraft.seatCapacity,
        aircraft.cabinLayout,
      );
      return await this.prisma.$transaction(async (tx) => {
        const flight = await tx.flight.create({ data });
        await tx.flightSeat.createMany({
          data: seats.map((seat) => ({ ...seat, flightId: flight.id })),
        });
        return flight;
      });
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

    if (data.status !== undefined) {
      const flight = await this.prisma.flight.findUnique({
        where: { id },
        select: { status: true },
      });
      if (!flight)
        throw new NotFoundException(`Flight with ID "${id}" was not found`);

      const allowedNextStatuses: Record<FlightStatus, FlightStatus[]> = {
        [FlightStatus.SCHEDULED]: [
          FlightStatus.BOARDING,
          FlightStatus.CANCELLED,
        ],
        [FlightStatus.BOARDING]: [
          FlightStatus.DEPARTED,
          FlightStatus.CANCELLED,
        ],
        [FlightStatus.DEPARTED]: [FlightStatus.ARRIVED],
        [FlightStatus.ARRIVED]: [],
        [FlightStatus.CANCELLED]: [],
      };
      if (
        flight.status !== data.status &&
        !allowedNextStatuses[flight.status].includes(data.status)
      ) {
        throw new BadRequestException(
          `Flight status cannot change from ${flight.status} to ${data.status}`,
        );
      }
    }

    try {
      if (data.status !== FlightStatus.CANCELLED)
        return await this.prisma.flight.update({ where: { id }, data });

      return await this.prisma.$transaction(async (tx) => {
        const flight = await tx.flight.update({ where: { id }, data });
        const bookings = await tx.booking.findMany({
          where: {
            status: { not: BookingStatus.CANCELLED },
            tickets: { some: { flightId: id } },
          },
          select: { id: true },
        });
        const bookingIds = bookings.map(({ id: bookingId }) => bookingId);
        if (bookingIds.length) {
          const tickets = await tx.ticket.findMany({
            where: { bookingId: { in: bookingIds } },
            select: { seatId: true },
          });
          const seatIds = tickets.flatMap(({ seatId }) =>
            seatId === null ? [] : [seatId],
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
          await tx.payment.updateMany({
            where: {
              bookingId: { in: bookingIds },
              status: PaymentStatus.COMPLETED,
            },
            data: { status: PaymentStatus.REFUNDED },
          });
          await tx.booking.updateMany({
            where: { id: { in: bookingIds } },
            data: { status: BookingStatus.CANCELLED, expiresAt: null },
          });
        }
        return flight;
      });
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
