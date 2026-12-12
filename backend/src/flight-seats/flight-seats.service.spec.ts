import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { TravelClass } from '../generated/prisma/enums';
import { PrismaService } from '../prisma/prisma.service';
import { CreateFlightSeatDto } from './dto/create-flight-seat.dto';
import { UpdateFlightSeatDto } from './dto/update-flight-seat.dto';
import { FlightSeatsService } from './flight-seats.service';

describe('FlightSeatsService', () => {
  const findMany = jest.fn();
  const expiredBookings = jest.fn();
  const transaction = jest.fn();
  const tx = {
    booking: { findMany: expiredBookings, updateMany: jest.fn() },
    flightSeat: { updateMany: jest.fn() },
    ticket: { updateMany: jest.fn() },
  };
  const findFlight = jest.fn();
  const create = jest.fn();
  const update = jest.fn();
  const deleteSeat = jest.fn();
  const prisma = {
    flightSeat: { findMany, create, update, delete: deleteSeat },
    flight: { findUnique: findFlight },
    booking: { findMany: expiredBookings },
    $transaction: transaction,
  } as unknown as PrismaService;
  let service: FlightSeatsService;

  const flightSeat = {
    id: 1,
    flightId: 10,
    seatNumber: '12A',
    isPromo: false,
    isAvailable: true,
    travelClass: TravelClass.ECONOMY,
  };

  const knownError = (code: string) =>
    new Prisma.PrismaClientKnownRequestError('Database constraint failed', {
      code,
      clientVersion: 'test',
    });

  beforeEach(() => {
    findMany.mockReset();
    findFlight
      .mockReset()
      .mockResolvedValue({ basePrice: new Prisma.Decimal('2500') });
    expiredBookings.mockReset().mockResolvedValue([]);
    transaction
      .mockReset()
      .mockImplementation((callback: (value: typeof tx) => unknown) =>
        callback(tx),
      );
    tx.flightSeat.updateMany.mockReset();
    tx.ticket.updateMany.mockReset();
    create.mockReset();
    update.mockReset();
    deleteSeat.mockReset();
    service = new FlightSeatsService(prisma);
  });

  it('returns seats for the requested flight', async () => {
    findMany.mockResolvedValue([flightSeat]);

    await expect(service.findByFlight(10)).resolves.toEqual([
      { ...flightSeat, originalFare: 2500, fare: 2500 },
    ]);
    expect(findMany).toHaveBeenCalledWith({
      where: { flightId: 10 },
      orderBy: { seatNumber: 'asc' },
    });
    expect(expiredBookings).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: 'PENDING',
          tickets: { some: { flightId: 10 } },
        }),
      }),
    );
  });

  it('releases seats for expired pending reservations before returning the seat map', async () => {
    expiredBookings.mockResolvedValue([{ id: 3, tickets: [{ seatId: 9 }] }]);
    findMany.mockResolvedValue([flightSeat]);

    await service.findByFlight(10);

    expect(tx.flightSeat.updateMany).toHaveBeenCalledWith({
      where: { id: { in: [9] } },
      data: { isAvailable: true },
    });
    expect(tx.ticket.updateMany).toHaveBeenCalledWith({
      where: { bookingId: { in: [3] } },
      data: { seatId: null },
    });
    expect(tx.booking.updateMany).toHaveBeenCalledWith({
      where: { id: { in: [3] } },
      data: { status: 'CANCELLED', expiresAt: null },
    });
  });

  it('creates a seat with the supplied details', async () => {
    const data: CreateFlightSeatDto = {
      flightId: 10,
      seatNumber: '12A',
      isPromo: false,
    };
    create.mockResolvedValue(flightSeat);

    await expect(service.create(data)).resolves.toBe(flightSeat);
    expect(create).toHaveBeenCalledWith({ data });
  });

  it('maps a duplicate seat number on the same flight to a conflict', async () => {
    create.mockRejectedValue(knownError('P2002'));

    await expect(
      service.create({ flightId: 10, seatNumber: '12A' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('maps a missing flight reference to a bad request', async () => {
    create.mockRejectedValue(knownError('P2003'));

    await expect(
      service.create({ flightId: 999, seatNumber: '12A' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('updates a seat selected by its id', async () => {
    const data: UpdateFlightSeatDto = { seatNumber: '12B', isPromo: true };
    const updatedFlightSeat = { ...flightSeat, ...data };
    update.mockResolvedValue(updatedFlightSeat);

    await expect(service.update(1, data)).resolves.toEqual(updatedFlightSeat);
    expect(update).toHaveBeenCalledWith({ where: { id: 1 }, data });
  });

  it('rejects an empty update without calling Prisma', async () => {
    await expect(service.update(1, {})).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(update).not.toHaveBeenCalled();
  });

  it('maps a duplicate replacement seat number to a conflict', async () => {
    update.mockRejectedValue(knownError('P2002'));

    await expect(
      service.update(1, { seatNumber: '13A' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('maps a missing seat during update to not found', async () => {
    update.mockRejectedValue(knownError('P2025'));

    await expect(
      service.update(1, { isAvailable: false }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('deletes a seat by its id', async () => {
    deleteSeat.mockResolvedValue(flightSeat);

    await expect(service.delete(1)).resolves.toBe(flightSeat);
    expect(deleteSeat).toHaveBeenCalledWith({ where: { id: 1 } });
  });

  it('maps a missing seat during delete to not found', async () => {
    deleteSeat.mockRejectedValue(knownError('P2025'));

    await expect(service.delete(1)).rejects.toBeInstanceOf(NotFoundException);
  });
});
