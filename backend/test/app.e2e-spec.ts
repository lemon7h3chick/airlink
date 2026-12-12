import 'dotenv/config';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';

/**
 * End-to-end tests for the real application, wiring, and database.
 *
 * They need a running PostgreSQL database configured through DATABASE_URL,
 * with the migrations applied and the demo seed loaded (`npm run db:setup`).
 * Records they create use the `e2e-` email prefix and are removed afterwards.
 */
jest.setTimeout(30_000);

const EMAIL_PREFIX = 'e2e-';
const PASSWORD = 'StrongPass123!';

describe('AirLink API (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let server: App;

  const email = `${EMAIL_PREFIX}${Date.now()}@example.com`;
  const otherEmail = `${EMAIL_PREFIX}other-${Date.now()}@example.com`;
  let token = '';
  let userId = 0;
  let flightId = 0;
  let seatId = 0;
  let seatNumber = '';
  let bookingId = 0;

  async function removeTestData() {
    const users = await prisma.user.findMany({
      where: { email: { startsWith: EMAIL_PREFIX } },
      select: { id: true },
    });
    const userIds = users.map(({ id }) => id);
    if (!userIds.length) return;

    const bookings = await prisma.booking.findMany({
      where: { userId: { in: userIds } },
      select: { id: true },
    });
    const bookingIds = bookings.map(({ id }) => id);

    if (bookingIds.length) {
      const tickets = await prisma.ticket.findMany({
        where: { bookingId: { in: bookingIds } },
        select: { seatId: true },
      });
      const seatIds = tickets.flatMap(({ seatId: id }) =>
        id === null ? [] : [id],
      );
      if (seatIds.length) {
        await prisma.flightSeat.updateMany({
          where: { id: { in: seatIds } },
          data: { isAvailable: true },
        });
      }

      await prisma.payment.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await prisma.ticket.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await prisma.passenger.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await prisma.booking.deleteMany({ where: { id: { in: bookingIds } } });
    }

    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    server = app.getHttpServer();
    prisma = app.get(PrismaService);
    await removeTestData();
  });

  afterAll(async () => {
    await removeTestData();
    await app.close();
  });

  it('reports that the API is running', async () => {
    await request(server)
      .get('/api/health')
      .expect(200)
      .expect('The server is still running.');
  });

  it('registers a passenger, logs in, and reads the profile', async () => {
    const registered = await request(server)
      .post('/api/auth/register')
      .send({
        email,
        password: PASSWORD,
        fullName: 'E2E Passenger',
        phone: '+639171234567',
      })
      .expect(201);

    expect(registered.body).toMatchObject({ email, status: 'ACTIVE' });
    expect(registered.body).not.toHaveProperty('passwordHash');

    const loggedIn = await request(server)
      .post('/api/auth/login')
      .send({ email, password: PASSWORD })
      .expect(201);
    token = loggedIn.body.accessToken;
    expect(typeof token).toBe('string');

    const payload = JSON.parse(
      Buffer.from(token.split('.')[1], 'base64url').toString(),
    );
    expect(payload).toMatchObject({ role: 'PASSENGER' });

    const profile = await request(server)
      .get('/api/users/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    userId = profile.body.id;
    expect(profile.body).toMatchObject({
      email,
      fullName: 'E2E Passenger',
      role: 'PASSENGER',
    });

    await request(server)
      .patch('/api/users/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ fullName: 'E2E Passenger Updated' })
      .expect(200)
      .expect(({ body }) => {
        expect(body.fullName).toBe('E2E Passenger Updated');
      });
  });

  it('books a seat, pays, and cancels with a simulated refund', async () => {
    const flights = await request(server)
      .get('/api/flights')
      .query({ passengers: 1 })
      .expect(200);
    const flight = flights.body.find(
      (candidate: { seatsAvailable: number }) => candidate.seatsAvailable > 0,
    );
    expect(flight).toBeDefined();
    flightId = flight.id;

    const seats = await request(server)
      .get(`/api/flights/${flightId}/seats`)
      .expect(200);
    const seat = seats.body.find((candidate: { isAvailable: boolean }) => {
      return candidate.isAvailable;
    });
    expect(seat).toBeDefined();
    seatId = seat.id;
    seatNumber = seat.seatNumber;

    const created = await request(server)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${token}`)
      .send({
        flightId,
        passengers: [
          {
            firstName: 'Juana',
            lastName: 'Cruz',
            dateOfBirth: '1990-01-01',
            seatId,
          },
        ],
      })
      .expect(201);

    bookingId = created.body.id;
    expect(created.body).toMatchObject({ status: 'PENDING' });
    expect(Number(created.body.totalAmount)).toBe(Number(flight.basePrice));
    expect(created.body.tickets[0]).toMatchObject({
      seatId,
      seatNumber,
      travelClass: 'ECONOMY',
    });

    // The same seat cannot be sold twice.
    await request(server)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${token}`)
      .send({
        flightId,
        passengers: [
          {
            firstName: 'Pedro',
            lastName: 'Santos',
            dateOfBirth: '1985-05-05',
            seatId,
          },
        ],
      })
      .expect(409);

    const seatsAfterBooking = await request(server)
      .get(`/api/flights/${flightId}/seats`)
      .expect(200);
    expect(
      seatsAfterBooking.body.find(
        (candidate: { id: number }) => candidate.id === seatId,
      ).isAvailable,
    ).toBe(false);

    const paid = await request(server)
      .post('/api/payments')
      .set('Authorization', `Bearer ${token}`)
      .send({ bookingId, method: 'CARD' })
      .expect(201);
    expect(paid.body).toMatchObject({
      bookingId,
      status: 'COMPLETED',
      method: 'CARD',
    });

    const confirmed = await request(server)
      .get(`/api/bookings/${bookingId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(confirmed.body.status).toBe('CONFIRMED');
    expect(confirmed.body.payment.status).toBe('COMPLETED');

    const mine = await request(server)
      .get('/api/bookings')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(mine.body.map(({ id }: { id: number }) => id)).toContain(bookingId);

    const cancelled = await request(server)
      .patch(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(cancelled.body.status).toBe('CANCELLED');
    expect(cancelled.body.payment.status).toBe('REFUNDED');
    expect(cancelled.body.tickets[0].seatId).toBeNull();

    const seatsAfterCancellation = await request(server)
      .get(`/api/flights/${flightId}/seats`)
      .expect(200);
    expect(
      seatsAfterCancellation.body.find(
        (candidate: { id: number }) => candidate.id === seatId,
      ).isAvailable,
    ).toBe(true);
  });

  it('enforces admin roles and booking ownership', async () => {
    await prisma.user.update({
      where: { id: userId },
      data: { role: 'ADMIN' },
    });
    const adminLogin = await request(server)
      .post('/api/auth/login')
      .send({ email, password: PASSWORD })
      .expect(201);
    const adminToken = adminLogin.body.accessToken;

    const dashboard = await request(server)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(dashboard.body).toMatchObject({
      users: expect.any(Number),
      flights: expect.any(Number),
      bookings: expect.any(Number),
    });

    const users = await request(server)
      .get('/api/admin/users')
      .query({ role: 'ADMIN' })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(users.body.map(({ id }: { id: number }) => id)).toContain(userId);

    // The passenger token was issued before the promotion, so it stays a passenger.
    await request(server)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${token}`)
      .expect(403);

    // A different passenger must not read someone else's booking.
    await request(server)
      .post('/api/auth/register')
      .send({
        email: otherEmail,
        password: PASSWORD,
        fullName: 'E2E Other Passenger',
        phone: '+639171234568',
      })
      .expect(201);
    const otherLogin = await request(server)
      .post('/api/auth/login')
      .send({ email: otherEmail, password: PASSWORD })
      .expect(201);

    await request(server)
      .get(`/api/bookings/${bookingId}`)
      .set('Authorization', `Bearer ${otherLogin.body.accessToken}`)
      .expect(404);
  });

  it('rejects unknown fields in request bodies', async () => {
    const response = await request(server)
      .post('/api/auth/login')
      .send({ email, password: PASSWORD, isAdmin: true })
      .expect(400);
    expect(response.body.message).toEqual(
      expect.arrayContaining([expect.stringContaining('isAdmin')]),
    );
  });
});
