import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { Prisma } from '../generated/prisma/client';
import {
  BookingStatus,
  PaymentStatus,
  TravelClass,
} from '../generated/prisma/enums';
import { classFare } from '../flights/seat-layout';
import { ageAtBooking, manilaDateKey } from './booking-age';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { CreatePaymentDto } from './dto/create-payment.dto';

const passengerInclude = {
  include: {
    lapGuardianPassenger: {
      select: { id: true, firstName: true, lastName: true },
    },
  },
} satisfies Prisma.PassengerDefaultArgs;

const bookingInclude = {
  passengers: passengerInclude,
  tickets: {
    include: { flight: true, flightSeat: true, passenger: passengerInclude },
  },
  payment: true,
} satisfies Prisma.BookingInclude;

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

  private async expireReservations(
    tx: Prisma.TransactionClient,
    flightId: number,
  ) {
    const flightTickets = await tx.ticket.findMany({
      where: { flightId },
      select: { bookingId: true },
    });
    const candidateBookingIds = Array.from(
      new Set(flightTickets.map(({ bookingId }) => bookingId)),
    );
    if (!candidateBookingIds.length) return;

    const expired = await tx.booking.findMany({
      where: {
        id: { in: candidateBookingIds },
        status: BookingStatus.PENDING,
        expiresAt: { lte: new Date() },
      },
      select: { id: true },
    });
    const bookingIds = expired.map(({ id }) => id);
    if (!bookingIds.length) return;

    const expiredTickets = await tx.ticket.findMany({
      where: { bookingId: { in: bookingIds } },
      select: { seatId: true },
    });
    const seatIds = expiredTickets.flatMap(({ seatId }) =>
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
    await tx.booking.updateMany({
      where: { id: { in: bookingIds } },
      data: { status: BookingStatus.CANCELLED, expiresAt: null },
    });
  }

  async releaseExpiredReservations(flightId: number) {
    await this.prisma.$transaction((tx) =>
      this.expireReservations(tx, flightId),
    );
  }

  async create(userId: number, dto: CreateBookingDto) {
    if (!Number.isInteger(userId) || userId < 1)
      throw new BadRequestException('Authenticated user is invalid');

    const ages = dto.passengers.map((passenger) => {
      const birthDate = passenger.dateOfBirth.toISOString().slice(0, 10);
      if (birthDate > manilaDateKey(new Date()))
        throw new BadRequestException(
          'A traveler birth date cannot be in the future',
        );
      return ageAtBooking(passenger.dateOfBirth);
    });
    const adultNumbers = ages.flatMap((age, index) =>
      age >= 18 ? [index + 1] : [],
    );
    const seatIds: number[] = [];

    dto.passengers.forEach((passenger, index) => {
      const age = ages[index]!;
      const isInfant = age < 2;
      if (age < 0)
        throw new BadRequestException(
          'A traveler birth date cannot be in the future',
        );
      if (age >= 18) {
        if (!passenger.idType || !passenger.idNumber?.trim())
          throw new BadRequestException(
            'Travelers aged 18 or older must provide an ID type and number',
          );
      } else if (Boolean(passenger.idType) !== Boolean(passenger.idNumber)) {
        throw new BadRequestException(
          'Provide both ID type and ID number, or neither',
        );
      }

      if (isInfant) {
        if (passenger.isLapInfant === undefined)
          throw new BadRequestException(
            'Choose whether each infant travels on a lap or in their own seat',
          );
        if (!adultNumbers.length)
          throw new BadRequestException(
            'Every infant must travel with an adult aged 18 or older',
          );
        if (passenger.isLapInfant) {
          if (passenger.seatId !== undefined)
            throw new BadRequestException('A lap infant cannot have a seat');
          const guardianNumber = passenger.lapGuardianPassengerNumber;
          if (
            !guardianNumber ||
            guardianNumber === index + 1 ||
            !adultNumbers.includes(guardianNumber)
          )
            throw new BadRequestException(
              'Choose an adult traveler as the lap infant guardian',
            );
        } else {
          if (!passenger.seatId)
            throw new BadRequestException(
              'An infant with their own seat must select a seat',
            );
          if (passenger.lapGuardianPassengerNumber !== undefined)
            throw new BadRequestException(
              'Only lap infants can have a lap guardian',
            );
          seatIds.push(passenger.seatId);
        }
      } else {
        if (passenger.isLapInfant)
          throw new BadRequestException(
            'Only travelers under 2 may travel on a lap',
          );
        if (!passenger.seatId)
          throw new BadRequestException(
            'Every traveler without a lap must choose a seat',
          );
        if (passenger.lapGuardianPassengerNumber !== undefined)
          throw new BadRequestException(
            'Only lap infants can have a lap guardian',
          );
        seatIds.push(passenger.seatId);
      }
    });

    if (ages.some((age) => age >= 2 && age < 12) && !adultNumbers.length)
      throw new BadRequestException(
        'Travelers aged 2–11 must travel with an adult aged 18 or older',
      );
    if (new Set(seatIds).size !== seatIds.length)
      throw new BadRequestException(
        'Each seated traveler must have a different seat',
      );

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          await this.expireReservations(tx, dto.flightId);
          const flight = await tx.flight.findUnique({
            where: { id: dto.flightId },
          });
          if (!flight)
            throw new NotFoundException(`Flight ${dto.flightId} was not found`);
          if (flight.status === 'CANCELLED')
            throw new ConflictException('This flight is cancelled');

          const selectedSeats = seatIds.length
            ? await tx.flightSeat.findMany({
                where: {
                  id: { in: seatIds },
                  flightId: dto.flightId,
                  isAvailable: true,
                },
              })
            : [];
          if (selectedSeats.length !== seatIds.length)
            throw new ConflictException(
              'One or more selected seats are unavailable',
            );
          const seatById = new Map(
            selectedSeats.map((seat) => [seat.id, seat]),
          );
          const fares = dto.passengers.map((passenger) => {
            if (passenger.isLapInfant) return new Prisma.Decimal(0);
            const seat = passenger.seatId
              ? seatById.get(passenger.seatId)
              : undefined;
            if (!seat)
              throw new ConflictException('A traveler seat is unavailable');
            return classFare(flight.basePrice, seat.travelClass, seat.isPromo);
          });
          const totalAmount = fares.reduce(
            (sum, fare) => sum.add(fare),
            new Prisma.Decimal(0),
          );
          const booking = await tx.booking.create({
            data: {
              userId,
              bookingRef: `AL${Array.from(randomBytes(4).subarray(0, 4), (byte) => '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'[byte % 36]).join('')}`,
              status: BookingStatus.PENDING,
              expiresAt: new Date(Date.now() + 15 * 60 * 1000),
              totalAmount,
            },
          });

          const passengers: Array<{
            id: number;
            firstName: string;
            lastName: string;
            lapGuardianPassenger?: {
              id: number;
              firstName: string;
              lastName: string;
            };
          }> = [];
          for (const passenger of dto.passengers) {
            passengers.push(
              await tx.passenger.create({
                data: {
                  firstName: passenger.firstName.trim(),
                  lastName: passenger.lastName.trim(),
                  dateOfBirth: passenger.dateOfBirth,
                  idType: passenger.idType,
                  idNumber: passenger.idNumber?.trim(),
                  bookingId: booking.id,
                },
              }),
            );
          }
          for (let index = 0; index < dto.passengers.length; index += 1) {
            const passenger = dto.passengers[index]!;
            if (passenger.isLapInfant && passenger.lapGuardianPassengerNumber) {
              const guardian =
                passengers[passenger.lapGuardianPassengerNumber - 1]!;
              await tx.passenger.update({
                where: { id: passengers[index]!.id },
                data: { lapGuardianPassengerId: guardian.id },
              });
              passengers[index] = {
                ...passengers[index],
                lapGuardianPassenger: guardian,
              };
            }
          }

          if (seatIds.length) {
            const claimed = await tx.flightSeat.updateMany({
              where: {
                id: { in: seatIds },
                flightId: dto.flightId,
                isAvailable: true,
              },
              data: { isAvailable: false },
            });
            if (claimed.count !== seatIds.length)
              throw new ConflictException(
                'One or more selected seats are unavailable',
              );
          }

          const tickets = [];
          for (let index = 0; index < passengers.length; index += 1) {
            const passenger = dto.passengers[index];
            const seat = passenger.seatId
              ? (seatById.get(passenger.seatId) ?? null)
              : null;
            const ticket = await tx.ticket.create({
              data: {
                bookingId: booking.id,
                passengerId: passengers[index].id,
                flightId: flight.id,
                seatId: passenger.seatId,
                seatNumber: seat?.seatNumber,
                travelClass: seat?.travelClass ?? TravelClass.ECONOMY,
                isLapInfant: passenger.isLapInfant ?? false,
                fare: fares[index],
              },
            });
            tickets.push({
              ...ticket,
              flight,
              flightSeat: seat,
              passenger: passengers[index],
            });
          }

          return { ...booking, passengers, tickets, payment: null };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002')
          throw new ConflictException(
            'A booking or seat assignment conflicts with an existing record',
          );
        if (error.code === 'P2034')
          throw new ConflictException(
            'The selected seats changed during booking; please try again',
          );
        if (error.code === 'P2003')
          throw new BadRequestException(
            'A selected seat or flight no longer exists',
          );
      }
      throw error;
    }
  }

  findMine(userId: number) {
    return this.prisma.booking.findMany({
      where: { userId },
      include: bookingInclude,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOneForOwner(id: number, userId: number) {
    const booking = await this.prisma.booking.findUnique({
      where: { id },
      include: bookingInclude,
    });
    if (!booking) throw new NotFoundException(`Booking ${id} was not found`);
    if (booking.userId !== userId)
      throw new NotFoundException(`Booking ${id} was not found`);
    return booking;
  }

  async cancel(id: number, userId: number) {
    return this.cancelBooking(id, userId);
  }

  async cancelBooking(id: number, ownerId?: number) {
    return this.prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id },
        include: { tickets: true, payment: true },
      });
      if (!booking || (ownerId !== undefined && booking.userId !== ownerId))
        throw new NotFoundException(`Booking ${id} was not found`);
      if (booking.status === BookingStatus.CANCELLED)
        throw new ConflictException('Booking is already cancelled');

      const seatIds = booking.tickets.flatMap((ticket) =>
        ticket.seatId ? [ticket.seatId] : [],
      );
      if (seatIds.length) {
        await tx.flightSeat.updateMany({
          where: { id: { in: seatIds } },
          data: { isAvailable: true },
        });
        await tx.ticket.updateMany({
          where: { bookingId: id },
          data: { seatId: null },
        });
      }
      if (booking.payment?.status === PaymentStatus.COMPLETED)
        await tx.payment.update({
          where: { bookingId: id },
          data: { status: PaymentStatus.REFUNDED },
        });
      return tx.booking.update({
        where: { id },
        data: { status: BookingStatus.CANCELLED, expiresAt: null },
        include: bookingInclude,
      });
    });
  }

  async pay(userId: number, dto: CreatePaymentDto) {
    const pending = await this.prisma.booking.findUnique({
      where: { id: dto.bookingId },
      select: {
        userId: true,
        status: true,
        expiresAt: true,
        tickets: { select: { flightId: true } },
      },
    });
    if (!pending || pending.userId !== userId)
      throw new NotFoundException(`Booking ${dto.bookingId} was not found`);
    if (
      pending.status === BookingStatus.PENDING &&
      pending.expiresAt &&
      pending.expiresAt <= new Date()
    ) {
      const flightId = pending.tickets[0]?.flightId;
      if (flightId !== undefined)
        await this.releaseExpiredReservations(flightId);
      throw new ConflictException(
        'The seat hold expired; please start a new booking',
      );
    }

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const booking = await tx.booking.findUnique({
            where: { id: dto.bookingId },
          });
          if (!booking || booking.userId !== userId)
            throw new NotFoundException(
              `Booking ${dto.bookingId} was not found`,
            );
          if (booking.status !== BookingStatus.PENDING)
            throw new ConflictException('Only pending bookings can be paid');
          if (booking.expiresAt && booking.expiresAt <= new Date())
            throw new ConflictException(
              'The seat hold expired; please start a new booking',
            );
          const payment = await tx.payment.create({
            data: {
              bookingId: booking.id,
              method: dto.method,
              amount: booking.totalAmount,
              status: PaymentStatus.COMPLETED,
              reference: `PAY-${randomBytes(8).toString('hex').toUpperCase()}`,
              paidAt: new Date(),
            },
          });
          await tx.booking.update({
            where: { id: booking.id },
            data: { status: BookingStatus.CONFIRMED, expiresAt: null },
          });
          return payment;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2034'
      )
        throw new ConflictException(
          'The booking changed while payment was processing; please retry',
        );
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      )
        throw new ConflictException('This booking already has a payment');
      throw error;
    }
  }

  async getDashboardSummary() {
    const [users, flights, bookings, pendingBookings, confirmedBookings, paid] =
      await Promise.all([
        this.prisma.user.count(),
        this.prisma.flight.count(),
        this.prisma.booking.count(),
        this.prisma.booking.count({ where: { status: BookingStatus.PENDING } }),
        this.prisma.booking.count({
          where: { status: BookingStatus.CONFIRMED },
        }),
        this.prisma.payment.aggregate({
          where: { status: PaymentStatus.COMPLETED },
          _sum: { amount: true },
        }),
      ]);
    return {
      users,
      flights,
      bookings,
      pendingBookings,
      confirmedBookings,
      paidAmount: paid._sum.amount ?? new Prisma.Decimal(0),
    };
  }
  findAllForAdmin(status?: BookingStatus) {
    return this.prisma.booking.findMany({
      where: status ? { status } : undefined,
      include: {
        ...bookingInclude,
        user: { select: { id: true, email: true, fullName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
