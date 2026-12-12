import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { UserRole } from '../generated/prisma/enums';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AdminFlightSeatsController } from './admin-flight-seats.controller';
import { FlightSeatsController } from './flight-seats.controller';
import { FlightSeatsService } from './flight-seats.service';

describe('Flight seats routes', () => {
  let app: INestApplication;

  const findByFlight = jest.fn();
  const create = jest.fn();
  const update = jest.fn();
  const deleteSeat = jest.fn();
  const verify = jest.fn();

  const flightSeat = {
    id: 1,
    flightId: 10,
    seatNumber: '12A',
    isPromo: false,
    isAvailable: true,
  };

  const createData = {
    flightId: 10,
    seatNumber: '12A',
    isPromo: true,
  };

  beforeEach(async () => {
    findByFlight.mockReset().mockResolvedValue([flightSeat]);
    create.mockReset().mockResolvedValue(flightSeat);
    update.mockReset().mockResolvedValue(flightSeat);
    deleteSeat.mockReset().mockResolvedValue(flightSeat);
    verify.mockReset().mockImplementation((token: string) => {
      if (token === 'admin-token') return { sub: 1, role: UserRole.ADMIN };
      if (token === 'passenger-token')
        return { sub: 2, role: UserRole.PASSENGER };
      throw new Error('Invalid test token');
    });

    const moduleRef = await Test.createTestingModule({
      controllers: [FlightSeatsController, AdminFlightSeatsController],
      providers: [
        {
          provide: FlightSeatsService,
          useValue: { findByFlight, create, update, delete: deleteSeat },
        },
        AuthGuard,
        RolesGuard,
        Reflector,
        { provide: JwtService, useValue: { verify } },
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

  afterEach(async () => {
    await app.close();
  });

  it('returns seats for a flight from the public route', async () => {
    await request(app.getHttpServer())
      .get('/api/flights/10/seats')
      .expect(200)
      .expect([flightSeat]);

    expect(findByFlight).toHaveBeenCalledWith(10);
  });

  it('requires authentication for admin routes', async () => {
    await request(app.getHttpServer())
      .post('/api/admin/flight-seats')
      .send(createData)
      .expect(401);

    expect(create).not.toHaveBeenCalled();
  });

  it('denies passengers from admin routes', async () => {
    await request(app.getHttpServer())
      .post('/api/admin/flight-seats')
      .set('Authorization', 'Bearer passenger-token')
      .send(createData)
      .expect(403);

    expect(create).not.toHaveBeenCalled();
  });

  it('allows an admin to create a flight seat', async () => {
    await request(app.getHttpServer())
      .post('/api/admin/flight-seats')
      .set('Authorization', 'Bearer admin-token')
      .send(createData)
      .expect(201)
      .expect(flightSeat);

    expect(create).toHaveBeenCalledWith(createData);
  });

  it('rejects an invalid create body before calling the service', async () => {
    await request(app.getHttpServer())
      .post('/api/admin/flight-seats')
      .set('Authorization', 'Bearer admin-token')
      .send({ ...createData, flightId: 0 })
      .expect(400);

    expect(create).not.toHaveBeenCalled();
  });

  it('passes the numeric id and update body to the service', async () => {
    const data = { isAvailable: false };

    await request(app.getHttpServer())
      .patch('/api/admin/flight-seats/1')
      .set('Authorization', 'Bearer admin-token')
      .send(data)
      .expect(200)
      .expect(flightSeat);

    expect(update).toHaveBeenCalledWith(1, data);
  });

  it('rejects a nonnumeric seat id before calling the service', async () => {
    await request(app.getHttpServer())
      .patch('/api/admin/flight-seats/not-a-number')
      .set('Authorization', 'Bearer admin-token')
      .send({ isPromo: true })
      .expect(400);

    expect(update).not.toHaveBeenCalled();
  });

  it('passes the numeric id to the service for deletion', async () => {
    await request(app.getHttpServer())
      .delete('/api/admin/flight-seats/1')
      .set('Authorization', 'Bearer admin-token')
      .expect(200)
      .expect(flightSeat);

    expect(deleteSeat).toHaveBeenCalledWith(1);
  });
});
