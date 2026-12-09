import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { UserRole } from '../generated/prisma/enums';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { AircraftsModule } from './aircrafts.module';
import { AircraftsService } from './aircrafts.service';

describe('Aircrafts routes', () => {
  let app: INestApplication;

  const findAll = jest.fn();
  const create = jest.fn();
  const update = jest.fn();
  const deleteAircraft = jest.fn();
  const verify = jest.fn();

  const aircraft = {
    id: 1,
    airlineId: 1,
    model: 'Airbus A320',
    seatCapacity: 180,
    registration: 'RP-C1234',
  };

  const createData = {
    airlineId: 1,
    model: 'Airbus A320',
    seatCapacity: 180,
    registration: 'RP-C1234',
  };

  beforeEach(async () => {
    findAll.mockReset().mockResolvedValue([aircraft]);
    create.mockReset().mockResolvedValue(aircraft);
    update.mockReset().mockResolvedValue(aircraft);
    deleteAircraft.mockReset().mockResolvedValue(aircraft);
    verify.mockReset().mockImplementation((token: string) => {
      if (token === 'admin-token') return { sub: 1, role: UserRole.ADMIN };
      if (token === 'passenger-token')
        return { sub: 2, role: UserRole.PASSENGER };
      throw new Error('Invalid test token');
    });

    const moduleRef = await Test.createTestingModule({
      imports: [PrismaModule, AuthModule, AircraftsModule],
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(AircraftsService)
      .useValue({ findAll, create, update, delete: deleteAircraft })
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

  it('returns aircraft from the public route without authentication', async () => {
    await request(app.getHttpServer())
      .get('/api/aircrafts')
      .expect(200)
      .expect([aircraft]);

    expect(findAll).toHaveBeenCalledTimes(1);
  });

  it('requires authentication for admin routes', async () => {
    await request(app.getHttpServer())
      .post('/api/admin/aircrafts')
      .send(createData)
      .expect(401);

    expect(create).not.toHaveBeenCalled();
  });

  it('denies passengers from admin routes', async () => {
    await request(app.getHttpServer())
      .post('/api/admin/aircrafts')
      .set('Authorization', 'Bearer passenger-token')
      .send(createData)
      .expect(403);

    expect(create).not.toHaveBeenCalled();
  });

  it('allows an admin to create an aircraft', async () => {
    await request(app.getHttpServer())
      .post('/api/admin/aircrafts')
      .set('Authorization', 'Bearer admin-token')
      .send(createData)
      .expect(201)
      .expect(aircraft);

    expect(create).toHaveBeenCalledWith(createData);
  });

  it('rejects an empty registration before calling the service', async () => {
    await request(app.getHttpServer())
      .post('/api/admin/aircrafts')
      .set('Authorization', 'Bearer admin-token')
      .send({ ...createData, registration: '' })
      .expect(400);

    expect(create).not.toHaveBeenCalled();
  });

  it('passes the current registration and update body to the service', async () => {
    const data = { seatCapacity: 186 };

    await request(app.getHttpServer())
      .patch('/api/admin/aircrafts/RP-C1234')
      .set('Authorization', 'Bearer admin-token')
      .send(data)
      .expect(200)
      .expect(aircraft);

    expect(update).toHaveBeenCalledWith('RP-C1234', data);
  });

  it('passes the registration to the service for deletion', async () => {
    await request(app.getHttpServer())
      .delete('/api/admin/aircrafts/RP-C1234')
      .set('Authorization', 'Bearer admin-token')
      .expect(200)
      .expect(aircraft);

    expect(deleteAircraft).toHaveBeenCalledWith('RP-C1234');
  });
});
