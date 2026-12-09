import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { UserRole } from '../generated/prisma/enums';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AdminAirlinesController } from './admin-airlines.controller';
import { AirlinesController } from './airlines.controller';
import { AirlinesService } from './airlines.service';

describe('Airlines routes', () => {
  let app: INestApplication;

  const findAll = jest.fn();
  const create = jest.fn();
  const update = jest.fn();
  const deleteAirline = jest.fn();
  const verify = jest.fn();

  const airline = {
    id: 1,
    code: 'PR',
    name: 'Philippine Airlines',
  };

  beforeEach(async () => {
    findAll.mockReset().mockResolvedValue([airline]);
    create.mockReset().mockResolvedValue(airline);
    update.mockReset().mockResolvedValue(airline);
    deleteAirline.mockReset().mockResolvedValue(airline);
    verify.mockReset().mockImplementation((token: string) => {
      if (token === 'admin-token') return { sub: 1, role: UserRole.ADMIN };
      if (token === 'passenger-token')
        return { sub: 2, role: UserRole.PASSENGER };
      throw new Error('Invalid test token');
    });

    const moduleRef = await Test.createTestingModule({
      controllers: [AirlinesController, AdminAirlinesController],
      providers: [
        {
          provide: AirlinesService,
          useValue: { findAll, create, update, delete: deleteAirline },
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

  it('returns the airline list from the public route', async () => {
    await request(app.getHttpServer())
      .get('/api/airlines')
      .expect(200)
      .expect([airline]);

    expect(findAll).toHaveBeenCalledTimes(1);
  });

  it('requires authentication for admin routes', async () => {
    await request(app.getHttpServer())
      .post('/api/admin/airlines')
      .send({ code: 'PR', name: 'Philippine Airlines' })
      .expect(401);

    expect(create).not.toHaveBeenCalled();
  });

  it('denies passengers from admin routes', async () => {
    await request(app.getHttpServer())
      .post('/api/admin/airlines')
      .set('Authorization', 'Bearer passenger-token')
      .send({ code: 'PR', name: 'Philippine Airlines' })
      .expect(403);

    expect(create).not.toHaveBeenCalled();
  });

  it('allows an admin to create an airline', async () => {
    await request(app.getHttpServer())
      .post('/api/admin/airlines')
      .set('Authorization', 'Bearer admin-token')
      .send({ code: 'PR', name: 'Philippine Airlines' })
      .expect(201)
      .expect(airline);

    expect(create).toHaveBeenCalledWith({
      code: 'PR',
      name: 'Philippine Airlines',
    });
  });

  it('rejects an invalid create body before calling the service', async () => {
    await request(app.getHttpServer())
      .post('/api/admin/airlines')
      .set('Authorization', 'Bearer admin-token')
      .send({ code: 'PR' })
      .expect(400);

    expect(create).not.toHaveBeenCalled();
  });

  it('passes the current code and update body to the service', async () => {
    await request(app.getHttpServer())
      .patch('/api/admin/airlines/PR')
      .set('Authorization', 'Bearer admin-token')
      .send({ name: 'Updated airline' })
      .expect(200)
      .expect(airline);

    expect(update).toHaveBeenCalledWith('PR', {
      name: 'Updated airline',
    });
  });

  it('passes the airline code to the service for deletion', async () => {
    await request(app.getHttpServer())
      .delete('/api/admin/airlines/PR')
      .set('Authorization', 'Bearer admin-token')
      .expect(200)
      .expect(airline);

    expect(deleteAirline).toHaveBeenCalledWith('PR');
  });
});
