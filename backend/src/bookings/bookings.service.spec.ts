import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import {
  BookingStatus,
  IdType,
  PaymentMethod,
  PaymentStatus,
} from '../generated/prisma/enums';
import { PrismaService } from '../prisma/prisma.service';
import { BookingsService } from './bookings.service';

describe('BookingsService', () => {
  const tx = {
    flight: { findUnique: jest.fn() },
    booking: {
      findMany: jest.fn(),
      updateMany: jest.fn(),
      create: jest.fn(),
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      update: jest.fn(),
    },
    passenger: { create: jest.fn(), update: jest.fn() },
    flightSeat: {
      updateMany: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
    },
    ticket: { create: jest.fn(), findMany: jest.fn(), updateMany: jest.fn() },
    payment: { create: jest.fn(), update: jest.fn() },
  };
  const prismaBookingFindUnique = jest.fn();
  const transaction = jest.fn();
  const prisma = {
    $transaction: transaction,
    booking: { findUnique: prismaBookingFindUnique },
  } as unknown as PrismaService;
  let service: BookingsService;
  const booking = {
    id: 5,
    userId: 42,
    status: BookingStatus.PENDING,
    totalAmount: new Prisma.Decimal('2499.00'),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prismaBookingFindUnique.mockResolvedValue(booking);
    transaction.mockImplementation((callback: (value: typeof tx) => unknown) =>
      callback(tx),
    );
    tx.booking.findMany.mockResolvedValue([]);
    tx.booking.updateMany.mockResolvedValue({ count: 0 });
    tx.ticket.findMany.mockResolvedValue([]);
    tx.flight.findUnique.mockResolvedValue({
      id: 7,
      status: 'SCHEDULED',
      basePrice: new Prisma.Decimal('2499.00'),
    });
    tx.booking.create.mockResolvedValue(booking);
    tx.passenger.create.mockResolvedValue({ id: 11 });
    tx.passenger.update.mockResolvedValue({
      id: 11,
      guardianPassengerId: 12,
    });
    tx.flightSeat.updateMany.mockResolvedValue({ count: 1 });
    tx.flightSeat.findUnique.mockResolvedValue({ id: 48, seatNumber: '12A' });
    tx.flightSeat.findMany.mockResolvedValue([
      { id: 48, seatNumber: '12A', isPromo: false, travelClass: 'ECONOMY' },
    ]);
    tx.ticket.create.mockResolvedValue({ id: 20 });
    tx.booking.findUniqueOrThrow.mockResolvedValue(booking);
    tx.booking.findUnique.mockResolvedValue(booking);
    tx.payment.create.mockResolvedValue({
      id: 12,
      amount: booking.totalAmount,
      status: PaymentStatus.COMPLETED,
    });
    tx.booking.update.mockResolvedValue({
      ...booking,
      status: BookingStatus.CONFIRMED,
    });
    service = new BookingsService(prisma);
  });

  it('prices and creates tickets from the flight while claiming its seats in one serializable transaction', async () => {
    await service.create(42, {
      flightId: 7,
      passengers: [
        {
          firstName: ' Alex ',
          lastName: 'Reyes',
          dateOfBirth: new Date('2004-03-21'),
          idType: IdType.PASSPORT,
          idNumber: 'P12345',
          seatId: 48,
        },
      ],
    });

    expect(tx.booking.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 42,
        status: BookingStatus.PENDING,
        totalAmount: new Prisma.Decimal('2499'),
      }),
    });
    expect(tx.flightSeat.updateMany).toHaveBeenCalledWith({
      where: { id: { in: [48] }, flightId: 7, isAvailable: true },
      data: { isAvailable: false },
    });
    expect(tx.ticket.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        bookingId: 5,
        passengerId: 11,
        flightId: 7,
        seatId: 48,
        seatNumber: '12A',
        fare: new Prisma.Decimal('2499'),
      }),
    });
    expect(transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  });

  it('calculates a promoted Business fare from the selected seat on the server', async () => {
    tx.flightSeat.findMany.mockResolvedValueOnce([
      { id: 48, seatNumber: '12A', isPromo: true, travelClass: 'BUSINESS' },
    ]);
    await service.create(42, {
      flightId: 7,
      passengers: [
        {
          firstName: 'Alex',
          lastName: 'Reyes',
          dateOfBirth: new Date('2004-03-21'),
          idType: IdType.PASSPORT,
          idNumber: 'P12345',
          seatId: 48,
        },
      ],
    });
    expect(tx.booking.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        totalAmount: new Prisma.Decimal('4498.2'),
      }),
    });
    expect(tx.ticket.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        travelClass: 'BUSINESS',
        fare: new Prisma.Decimal('4498.2'),
      }),
    });
  });

  it('rejects a seat that another booking claimed', async () => {
    tx.flightSeat.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      service.create(42, {
        flightId: 7,
        passengers: [
          {
            firstName: 'Alex',
            lastName: 'Reyes',
            dateOfBirth: new Date('2004-03-21'),
            idType: IdType.PASSPORT,
            idNumber: 'P12345',
            seatId: 48,
          },
        ],
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.ticket.create).not.toHaveBeenCalled();
  });

  it('requires an ID for an adult traveler', async () => {
    await expect(
      service.create(42, {
        flightId: 7,
        passengers: [
          {
            firstName: 'Alex',
            lastName: 'Reyes',
            dateOfBirth: new Date('2004-03-21'),
            seatId: 48,
          },
        ],
      }),
    ).rejects.toThrow(
      'Travelers aged 18 or older must provide an ID type and number',
    );
  });

  it('allows a 12–17 year old to travel alone without an ID', async () => {
    await service.create(42, {
      flightId: 7,
      passengers: [
        {
          firstName: 'Sam',
          lastName: 'Reyes',
          dateOfBirth: new Date('2010-03-21'),
          seatId: 48,
        },
      ],
    });
    expect(tx.booking.create).toHaveBeenCalled();
  });

  it('requires an adult companion for a child aged 2–11', async () => {
    await expect(
      service.create(42, {
        flightId: 7,
        passengers: [
          {
            firstName: 'Sam',
            lastName: 'Reyes',
            dateOfBirth: new Date('2018-03-21'),
            seatId: 48,
          },
        ],
      }),
    ).rejects.toThrow('Choose an adult traveler as this traveler’s guardian');
  });

  it('requires a lap infant to name an adult companion and charges no fare', async () => {
    await expect(
      service.create(42, {
        flightId: 7,
        passengers: [
          {
            firstName: 'Baby',
            lastName: 'Reyes',
            dateOfBirth: new Date('2026-06-21'),
            isLapInfant: true,
            guardianPassengerNumber: 2,
          },
        ],
      }),
    ).rejects.toThrow('Choose an adult traveler as this traveler’s guardian');

    tx.passenger.create
      .mockResolvedValueOnce({ id: 11 })
      .mockResolvedValueOnce({ id: 12 });
    tx.passenger.update.mockResolvedValue({
      id: 11,
      guardianPassengerId: 12,
    });
    tx.flightSeat.updateMany.mockResolvedValueOnce({ count: 1 });
    tx.ticket.create
      .mockResolvedValueOnce({ id: 20 })
      .mockResolvedValueOnce({ id: 21 });
    await service.create(42, {
      flightId: 7,
      passengers: [
        {
          firstName: 'Baby',
          lastName: 'Reyes',
          dateOfBirth: new Date('2026-06-21'),
          isLapInfant: true,
          guardianPassengerNumber: 2,
        },
        {
          firstName: 'Alex',
          lastName: 'Reyes',
          dateOfBirth: new Date('2004-03-21'),
          idType: IdType.PASSPORT,
          idNumber: 'P123',
          seatId: 48,
        },
      ],
    });
    expect(tx.passenger.update).toHaveBeenCalledWith({
      where: { id: 11 },
      data: { guardianPassengerId: 12 },
    });
    expect(tx.ticket.create).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        data: expect.objectContaining({
          isLapInfant: true,
          fare: new Prisma.Decimal(0),
          seatId: undefined,
        }),
      }),
    );
  });

  it('requires every child aged 2–11 to name an adult in this booking', async () => {
    await expect(
      service.create(42, {
        flightId: 7,
        passengers: [
          {
            firstName: 'Sam',
            lastName: 'Reyes',
            dateOfBirth: new Date('2018-03-21'),
            seatId: 48,
          },
        ],
      }),
    ).rejects.toThrow('Choose an adult traveler as this traveler’s guardian');
  });

  it('stores a selected adult guardian for a child traveler', async () => {
    tx.flightSeat.findMany.mockResolvedValueOnce([
      { id: 48, seatNumber: '12A', isPromo: false, travelClass: 'ECONOMY' },
      { id: 49, seatNumber: '12B', isPromo: false, travelClass: 'ECONOMY' },
    ]);
    tx.flightSeat.updateMany.mockResolvedValueOnce({ count: 2 });
    tx.passenger.create
      .mockResolvedValueOnce({ id: 11, firstName: 'Sam', lastName: 'Reyes' })
      .mockResolvedValueOnce({ id: 12, firstName: 'Alex', lastName: 'Reyes' });
    await service.create(42, {
      flightId: 7,
      passengers: [
        {
          firstName: 'Sam',
          lastName: 'Reyes',
          dateOfBirth: new Date('2018-03-21'),
          guardianPassengerNumber: 2,
          seatId: 48,
        },
        {
          firstName: 'Alex',
          lastName: 'Reyes',
          dateOfBirth: new Date('2004-03-21'),
          idType: IdType.PASSPORT,
          idNumber: 'P123',
          seatId: 49,
        },
      ],
    });
    expect(tx.passenger.update).toHaveBeenCalledWith({
      where: { id: 11 },
      data: { guardianPassengerId: 12 },
    });
  });

  it('prevents one adult from holding two lap infants', async () => {
    await expect(
      service.create(42, {
        flightId: 7,
        passengers: [
          {
            firstName: 'Baby',
            lastName: 'One',
            dateOfBirth: new Date('2026-06-21'),
            isLapInfant: true,
            guardianPassengerNumber: 3,
          },
          {
            firstName: 'Baby',
            lastName: 'Two',
            dateOfBirth: new Date('2026-07-21'),
            isLapInfant: true,
            guardianPassengerNumber: 3,
          },
          {
            firstName: 'Alex',
            lastName: 'Reyes',
            dateOfBirth: new Date('2004-03-21'),
            idType: IdType.PASSPORT,
            idNumber: 'P123',
            seatId: 48,
          },
        ],
      }),
    ).rejects.toThrow('An adult can hold only one lap infant');
  });

  it('releases an expired reservation and marks its booking cancelled', async () => {
    tx.ticket.findMany
      .mockResolvedValueOnce([{ bookingId: 5 }])
      .mockResolvedValueOnce([{ seatId: 48 }]);
    tx.booking.findMany.mockResolvedValue([{ id: 5 }]);
    await service.releaseExpiredReservations(7);
    expect(tx.flightSeat.updateMany).toHaveBeenCalledWith({
      where: { id: { in: [48] } },
      data: { isAvailable: true },
    });
    expect(tx.ticket.updateMany).toHaveBeenCalledWith({
      where: { bookingId: { in: [5] } },
      data: { seatId: null },
    });
    expect(tx.booking.updateMany).toHaveBeenCalledWith({
      where: { id: { in: [5] } },
      data: { status: BookingStatus.CANCELLED, expiresAt: null },
    });
  });

  it('hides another account’s booking as not found', async () => {
    prismaBookingFindUnique.mockResolvedValue({ ...booking, userId: 99 });
    await expect(service.findOneForOwner(5, 42)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('records the server-side booking total and confirms only an owned pending booking', async () => {
    await service.pay(42, { bookingId: 5, method: PaymentMethod.CARD });
    expect(tx.payment.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        bookingId: 5,
        method: PaymentMethod.CARD,
        amount: booking.totalAmount,
        status: PaymentStatus.COMPLETED,
      }),
    });
    expect(tx.booking.update).toHaveBeenCalledWith({
      where: { id: 5 },
      data: { status: BookingStatus.CONFIRMED, expiresAt: null },
    });
  });
});
