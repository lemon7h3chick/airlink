import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { UserRole } from '../generated/prisma/enums';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { BookingsController } from './bookings.controller';
import { PaymentsController } from './payments.controller';
import { BookingsService } from './bookings.service';

describe('Booking routes', () => {
  let app: INestApplication;
  const create = jest.fn();
  const findMine = jest.fn();
  const findOneForOwner = jest.fn();
  const cancel = jest.fn();
  const pay = jest.fn();
  const verify = jest.fn();

  beforeEach(async () => {
    create.mockReset().mockResolvedValue({ id: 1, bookingRef: 'AL1234' });
    findMine.mockReset().mockResolvedValue([]);
    findOneForOwner.mockReset().mockResolvedValue({ id: 1 });
    cancel.mockReset().mockResolvedValue({ id: 1 });
    pay.mockReset().mockResolvedValue({ id: 1, status: 'COMPLETED' });
    verify.mockReset().mockImplementation((token: string) => {
      if (token === 'admin-token') return { sub: 1, role: UserRole.ADMIN };
      if (token === 'passenger-token')
        return { sub: 42, role: UserRole.PASSENGER };
      throw new Error('Invalid test token');
    });
    const moduleRef = await Test.createTestingModule({
      controllers: [BookingsController, PaymentsController],
      providers: [
        AuthGuard,
        RolesGuard,
        Reflector,
        { provide: JwtService, useValue: { verify } },
        {
          provide: BookingsService,
          useValue: { create, findMine, findOneForOwner, cancel, pay },
        },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterEach(async () => app.close());

  it('requires a signed-in account to create a booking', async () => {
    await request(app.getHttpServer())
      .post('/api/bookings')
      .send({ flightId: 1, passengers: [] })
      .expect(401);
    expect(create).not.toHaveBeenCalled();
  });

  it('blocks admins from passenger booking and payment routes', async () => {
    await request(app.getHttpServer())
      .get('/api/bookings/me')
      .set('Authorization', 'Bearer admin-token')
      .expect(403);
    await request(app.getHttpServer())
      .post('/api/bookings')
      .set('Authorization', 'Bearer admin-token')
      .send({ flightId: 7, passengers: [] })
      .expect(403);
    await request(app.getHttpServer())
      .post('/api/payments')
      .set('Authorization', 'Bearer admin-token')
      .send({ bookingId: 5, method: 'CARD' })
      .expect(403);

    expect(findMine).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
    expect(pay).not.toHaveBeenCalled();
  });

  it('takes the booking owner from JWT sub and validates passenger input', async () => {
    const body = {
      flightId: 7,
      passengers: [
        {
          firstName: 'Alex',
          lastName: 'Reyes',
          dateOfBirth: '2004-03-21',
          idType: 'PASSPORT',
          idNumber: 'P12345',
          seatId: 48,
        },
      ],
    };
    await request(app.getHttpServer())
      .post('/api/bookings')
      .set('Authorization', 'Bearer passenger-token')
      .send(body)
      .expect(201);
    expect(create).toHaveBeenCalledWith(42, {
      ...body,
      passengers: [
        { ...body.passengers[0], dateOfBirth: new Date('2004-03-21') },
      ],
    });
  });

  it('rejects client-supplied owner and fare fields', async () => {
    await request(app.getHttpServer())
      .post('/api/bookings')
      .set('Authorization', 'Bearer passenger-token')
      .send({ flightId: 7, userId: 99, passengers: [] })
      .expect(400);
    expect(create).not.toHaveBeenCalled();
  });

  it('passes the authenticated owner to booking reads and cancellation', async () => {
    await request(app.getHttpServer())
      .get('/api/bookings')
      .set('Authorization', 'Bearer passenger-token')
      .expect(200);
    await request(app.getHttpServer())
      .get('/api/bookings/5')
      .set('Authorization', 'Bearer passenger-token')
      .expect(200);
    await request(app.getHttpServer())
      .patch('/api/bookings/5/cancel')
      .set('Authorization', 'Bearer passenger-token')
      .expect(200);
    expect(findMine).toHaveBeenCalledWith(42);
    expect(findOneForOwner).toHaveBeenCalledWith(5, 42);
    expect(cancel).toHaveBeenCalledWith(5, 42);
  });

  it('rejects a client-supplied payment amount', async () => {
    await request(app.getHttpServer())
      .post('/api/payments')
      .set('Authorization', 'Bearer passenger-token')
      .send({ bookingId: 5, method: 'CARD', amount: 1 })
      .expect(400);
    expect(pay).not.toHaveBeenCalled();
  });
});
