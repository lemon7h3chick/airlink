import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { UserRole } from '../generated/prisma/enums';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { FlightsModule } from './flights.module';
import { FlightsService } from './flights.service';

describe('Flights routes', () => {
  let app: INestApplication;

  const findAll = jest.fn();
  const findAllForAdmin = jest.fn();
  const findOne = jest.fn();
  const create = jest.fn();
  const update = jest.fn();
  const deleteFlight = jest.fn();
  const verify = jest.fn();

  const flight = {
    id: 1,
    flightNumber: 'PR123',
  };

  const createData = {
    flightNumber: 'PR123',
    airlineId: 1,
    aircraftId: 1,
    originId: 1,
    destId: 2,
    departureAt: '2027-01-15T02:00:00.000Z',
    arrivalAt: '2027-01-15T04:00:00.000Z',
    basePrice: 5499.5,
  };

  beforeEach(async () => {
    findAll.mockReset().mockResolvedValue([flight]);
    findAllForAdmin.mockReset().mockResolvedValue([flight]);
    findOne.mockReset().mockResolvedValue(flight);
    create.mockReset().mockResolvedValue(flight);
    update.mockReset().mockResolvedValue(flight);
    deleteFlight.mockReset().mockResolvedValue(flight);
    verify.mockReset().mockImplementation((token: string) => {
      if (token === 'admin-token') return { sub: 1, role: UserRole.ADMIN };
      if (token === 'passenger-token')
        return { sub: 2, role: UserRole.PASSENGER };
      throw new Error('Invalid test token');
    });

    const moduleRef = await Test.createTestingModule({
      imports: [PrismaModule, AuthModule, FlightsModule],
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(FlightsService)
      .useValue({
        findAll,
        findAllForAdmin,
        findOne,
        create,
        update,
        delete: deleteFlight,
      })
      .overrideProvider(JwtService)
      .useValue({ verify })
      .compile();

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

  it('returns flights from the public route', async () => {
    await request(app.getHttpServer())
      .get('/api/flights')
      .expect(200)
      .expect([flight]);

    expect(findAll).toHaveBeenCalledTimes(1);
  });

  it('returns all flight records from the admin route', async () => {
    await request(app.getHttpServer())
      .get('/api/admin/flights')
      .set('Authorization', 'Bearer admin-token')
      .expect(200)
      .expect([flight]);

    expect(findAllForAdmin).toHaveBeenCalledTimes(1);
  });

  it('denies non-admin users from the admin flight list', async () => {
    await request(app.getHttpServer())
      .get('/api/admin/flights')
      .set('Authorization', 'Bearer passenger-token')
      .expect(403);

    expect(findAllForAdmin).not.toHaveBeenCalled();
  });

  it('passes validated search filters to the service', async () => {
    await request(app.getHttpServer())
      .get(
        '/api/flights?origin=MNL&destination=CEB&date=2027-01-15&passengers=2',
      )
      .expect(200);
    expect(findAll).toHaveBeenCalledWith({
      origin: 'MNL',
      destination: 'CEB',
      date: '2027-01-15',
      passengers: 2,
    });
  });

  it('returns flight details by numeric id', async () => {
    await request(app.getHttpServer())
      .get('/api/flights/1')
      .expect(200)
      .expect(flight);
    expect(findOne).toHaveBeenCalledWith(1);
  });

  it('requires authentication for admin routes', async () => {
    await request(app.getHttpServer())
      .post('/api/admin/flights')
      .send(createData)
      .expect(401);

    expect(create).not.toHaveBeenCalled();
  });

  it('denies passengers from admin routes', async () => {
    await request(app.getHttpServer())
      .post('/api/admin/flights')
      .set('Authorization', 'Bearer passenger-token')
      .send(createData)
      .expect(403);

    expect(create).not.toHaveBeenCalled();
  });

  it('allows an admin to create a flight', async () => {
    await request(app.getHttpServer())
      .post('/api/admin/flights')
      .set('Authorization', 'Bearer admin-token')
      .send(createData)
      .expect(201)
      .expect(flight);

    expect(create).toHaveBeenCalledWith({
      ...createData,
      departureAt: new Date(createData.departureAt),
      arrivalAt: new Date(createData.arrivalAt),
    });
  });

  it('rejects invalid flight data before calling the service', async () => {
    await request(app.getHttpServer())
      .post('/api/admin/flights')
      .set('Authorization', 'Bearer admin-token')
      .send({ ...createData, airlineId: 0 })
      .expect(400);

    expect(create).not.toHaveBeenCalled();
  });

  it('passes the numeric id and update body to the service', async () => {
    const data = { basePrice: 5999.5, status: 'BOARDING' };

    await request(app.getHttpServer())
      .patch('/api/admin/flights/1')
      .set('Authorization', 'Bearer admin-token')
      .send(data)
      .expect(200)
      .expect(flight);

    expect(update).toHaveBeenCalledWith(1, data);
  });

  it('rejects a nonnumeric flight id before calling the service', async () => {
    await request(app.getHttpServer())
      .patch('/api/admin/flights/not-a-number')
      .set('Authorization', 'Bearer admin-token')
      .send({ basePrice: 5999.5 })
      .expect(400);

    expect(update).not.toHaveBeenCalled();
  });

  it('passes the numeric id to the service for deletion', async () => {
    await request(app.getHttpServer())
      .delete('/api/admin/flights/1')
      .set('Authorization', 'Bearer admin-token')
      .expect(200)
      .expect(flight);

    expect(deleteFlight).toHaveBeenCalledWith(1);
  });
});
